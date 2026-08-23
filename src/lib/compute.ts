import type { BreakRule, DaySummary, Entry, Kind, RangeSummary, Settings } from './types';
import { MIN, addDays, isoWeekday, startOfWeek, today } from './time';

/**
 * A shift that is still open stops counting after this long. Without the cap, one
 * forgotten clock-out would silently add days of "work" to your balance.
 */
export const MAX_OPEN_MINUTES = 16 * 60;

const cappedEnd = (start: number, end: number | null, at: number) =>
	end ?? Math.min(at, start + MAX_OPEN_MINUTES * MIN);

const span = (start: number, end: number | null, at: number) =>
	Math.max(0, cappedEnd(start, end, at) - start);

/**
 * Same worked-time math as summarizeDay, but at second precision and with no
 * rounding — summarizeDay rounds to whole minutes, which is right for stored
 * totals and balances but makes a running seconds display look frozen most of
 * the second.
 */
export function liveWorkedSeconds(
	entries: Entry[],
	settings: Settings,
	rules: BreakRule[],
	at = Date.now()
): number {
	const work = entries.filter((e) => e.kind === 'work' && e.startAt !== null);

	let grossMs = 0;
	let breakMs = 0;
	for (const e of work) {
		grossMs += span(e.startAt!, e.endAt, at);
		for (const b of e.breaks) breakMs += span(b.startAt, b.endAt, at);
	}

	const grossMinutes = grossMs / MIN;
	const breakMinutes = breakMs / MIN;
	const required = settings.autoBreakEnabled ? requiredBreakMinutes(grossMinutes, rules) : 0;
	const autoBreakMinutes = Math.max(0, required - breakMinutes);

	return Math.max(0, Math.round(grossMs / 1000 - breakMs / 1000 - autoBreakMinutes * 60));
}

/** Largest matching rule wins: 6h+ -> 30m, 9h+ -> 45m. */
export function requiredBreakMinutes(grossMinutes: number, rules: BreakRule[]): number {
	let required = 0;
	for (const r of rules) if (grossMinutes >= r.afterMinutes) required = Math.max(required, r.deductMinutes);
	return required;
}

export function summarizeDay(
	day: string,
	entries: Entry[],
	settings: Settings,
	rules: BreakRule[],
	at = Date.now()
): DaySummary {
	const work = entries.filter((e) => e.kind === 'work' && e.startAt !== null);
	const dayType = (entries.find((e) => e.kind !== 'work')?.kind as Kind | undefined) ?? null;

	let grossMs = 0;
	let breakMs = 0;
	let running = false;
	let onBreak = false;
	let stale = false;
	let openSince: number | null = null;
	let firstStart: number | null = null;
	let lastEnd: number | null = null;

	for (const e of work) {
		const start = e.startAt!;
		grossMs += span(start, e.endAt, at);
		if (e.endAt === null) {
			running = true;
			openSince = start;
			if (at - start > MAX_OPEN_MINUTES * MIN) stale = true;
		}
		for (const b of e.breaks) {
			breakMs += span(b.startAt, b.endAt, at);
			if (b.endAt === null) onBreak = true;
		}
		if (firstStart === null || start < firstStart) firstStart = start;
		const end = e.endAt;
		if (end !== null && (lastEnd === null || end > lastEnd)) lastEnd = end;
	}

	const grossMinutes = Math.round(grossMs / MIN);
	const breakMinutes = Math.round(breakMs / MIN);

	const required = settings.autoBreakEnabled ? requiredBreakMinutes(grossMinutes, rules) : 0;
	const autoBreakMinutes = Math.max(0, required - breakMinutes);

	const netMinutes = Math.max(0, grossMinutes - breakMinutes - autoBreakMinutes);

	const weekly = settings.targetMode === 'weekly';
	// In weekly mode there is no fixed workday — the target applies to the whole ISO
	// week, not any single day, so per-day target/balance is handled in summarizeRange.
	const isWorkday = weekly ? false : settings.workdays.includes(isoWeekday(day));
	const targetMinutes = weekly ? 0 : isWorkday ? settings.dailyTargetMinutes : 0;
	const creditedMinutes = dayType
		? weekly
			? Math.round(settings.weeklyTargetMinutes / 7)
			: targetMinutes
		: 0;

	const counts = day >= settings.balanceStartDay && day <= today();
	const balanceMinutes = counts
		? weekly
			? netMinutes + creditedMinutes
			: netMinutes + creditedMinutes - targetMinutes
		: 0;

	return {
		day,
		isWorkday,
		dayType,
		grossMinutes,
		breakMinutes,
		autoBreakMinutes,
		netMinutes,
		creditedMinutes,
		targetMinutes,
		balanceMinutes,
		running,
		onBreak,
		stale,
		openSince,
		firstStart,
		lastEnd,
		entries
	};
}

export function summarizeRange(
	fromDay: string,
	toDay: string,
	entries: Entry[],
	settings: Settings,
	rules: BreakRule[],
	at = Date.now()
): RangeSummary {
	const byDay = new Map<string, Entry[]>();
	for (const e of entries) {
		const list = byDay.get(e.day) ?? [];
		list.push(e);
		byDay.set(e.day, list);
	}

	const days: DaySummary[] = [];
	for (let d = fromDay; d <= toDay; d = addDays(d, 1)) {
		days.push(summarizeDay(d, byDay.get(d) ?? [], settings, rules, at));
	}

	const dayTypeCounts: Record<string, number> = {};
	for (const d of days) if (d.dayType) dayTypeCounts[d.dayType] = (dayTypeCounts[d.dayType] ?? 0) + 1;

	const sum = (pick: (d: DaySummary) => number) => days.reduce((a, d) => a + pick(d), 0);

	const netMinutes = sum((d) => d.netMinutes);
	const grossMinutes = sum((d) => d.grossMinutes);
	const breakMinutes = sum((d) => d.breakMinutes + d.autoBreakMinutes);
	const creditedMinutes = sum((d) => d.creditedMinutes);

	let targetMinutes: number;
	let targetToDateMinutes: number;
	let balanceMinutes: number;

	if (settings.targetMode === 'weekly') {
		// The target is owed once per ISO week (Mon-Sun), not per day, so it is charged
		// once for every week touched by this range rather than summed from the days —
		// that is what lets hours move freely between days within a week. Weeks (and the
		// minutes counted against them) are gated by balanceStartDay exactly like daily
		// mode gates each day, so hours from before "Count overtime from" neither inflate
		// the balance nor get double-counted against a target that was never charged.
		const t = today();
		const weeksInRange = new Set<string>();
		const weeksElapsed = new Set<string>();
		let earnedMinutes = 0;
		for (const d of days) {
			if (d.day < settings.balanceStartDay) continue;
			const week = startOfWeek(d.day);
			weeksInRange.add(week);
			if (d.day <= t) {
				weeksElapsed.add(week);
				earnedMinutes += d.netMinutes + d.creditedMinutes;
			}
		}
		targetMinutes = weeksInRange.size * settings.weeklyTargetMinutes;
		targetToDateMinutes = weeksElapsed.size * settings.weeklyTargetMinutes;
		balanceMinutes = earnedMinutes - weeksElapsed.size * settings.weeklyTargetMinutes;
	} else {
		const t = today();
		targetMinutes = sum((d) => (d.day >= settings.balanceStartDay ? d.targetMinutes : 0));
		targetToDateMinutes = sum((d) =>
			d.day >= settings.balanceStartDay && d.day <= t ? d.targetMinutes : 0
		);
		balanceMinutes = sum((d) => d.balanceMinutes);
	}

	return {
		days,
		netMinutes,
		grossMinutes,
		breakMinutes,
		creditedMinutes,
		targetMinutes,
		targetToDateMinutes,
		balanceMinutes,
		dayTypeCounts
	};
}

/**
 * How much longer you have to stay (in minutes) before net worked time reaches the
 * target, accounting for a break deduction that may kick in while you keep working.
 * Returns 0 once the target is met.
 */
export function minutesUntilTarget(day: DaySummary, settings: Settings, rules: BreakRule[]): number {
	if (day.netMinutes >= day.targetMinutes) return 0;
	const required = (gross: number) =>
		settings.autoBreakEnabled ? requiredBreakMinutes(gross, rules) : 0;

	for (let extra = 0; extra <= 24 * 60; extra++) {
		const gross = day.grossMinutes + extra;
		const auto = Math.max(0, required(gross) - day.breakMinutes);
		const net = Math.max(0, gross - day.breakMinutes - auto);
		if (net >= day.targetMinutes) return extra;
	}
	return 24 * 60;
}
