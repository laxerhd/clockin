import { db } from './db';
import type { BreakRule, Settings } from '$lib/types';

const DEFAULTS: Settings = {
	targetMode: 'weekly',
	dailyTargetMinutes: 8 * 60,
	workdays: [1, 2, 3, 4, 5],
	weeklyTargetMinutes: 8 * 60,
	autoBreakEnabled: true,
	openingBalanceMinutes: 0,
	balanceStartDay: new Date().toISOString().slice(0, 10),
	title: 'Clock In',
	pushConfirmEnabled: true,
	pushReminderEnabled: true,
	pushReminderAfterMinutes: 6 * 60,
	pushReminderRepeatMinutes: 2 * 60
};

const getStmt = db.prepare('SELECT value FROM settings WHERE key = ?');
const setStmt = db.prepare(
	'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
);
const delStmt = db.prepare('DELETE FROM settings WHERE key = ?');

export function getRaw(key: string): string | null {
	return (getStmt.get(key) as { value: string } | undefined)?.value ?? null;
}
export function setRaw(key: string, value: string) {
	setStmt.run(key, value);
}
export function delRaw(key: string) {
	delStmt.run(key);
}

export function getSettings(): Settings {
	const raw = getRaw('app');
	if (!raw) return { ...DEFAULTS };
	try {
		return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
	} catch {
		return { ...DEFAULTS };
	}
}

export function saveSettings(patch: Partial<Settings>) {
	setRaw('app', JSON.stringify({ ...getSettings(), ...patch }));
}

export function getBreakRules(): BreakRule[] {
	const rows = db
		.prepare('SELECT id, after_minutes, deduct_minutes FROM break_rules ORDER BY after_minutes ASC')
		.all() as { id: number; after_minutes: number; deduct_minutes: number }[];
	return rows.map((r) => ({ id: r.id, afterMinutes: r.after_minutes, deductMinutes: r.deduct_minutes }));
}

export function replaceBreakRules(rules: { afterMinutes: number; deductMinutes: number }[]) {
	db.transaction(() => {
		db.prepare('DELETE FROM break_rules').run();
		const ins = db.prepare('INSERT INTO break_rules (after_minutes, deduct_minutes) VALUES (?, ?)');
		for (const r of rules) ins.run(r.afterMinutes, r.deductMinutes);
	})();
}

export type { Settings, BreakRule };
