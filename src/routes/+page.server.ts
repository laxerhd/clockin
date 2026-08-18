import { fail } from '@sveltejs/kit';
import { summarizeDay } from '$lib/compute';
import { clockIn, clockOut, endBreak, listEntries, runningEntry, startBreak } from '$lib/server/entries';
import { notifyClockIn, notifyClockOut } from '$lib/server/push';
import { getBreakRules, getSettings } from '$lib/server/settings';
import { today } from '$lib/time';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const settings = getSettings();
	const rules = getBreakRules();
	const now = Date.now();
	const t = today();

	const day = summarizeDay(t, listEntries(t, t), settings, rules, now);

	// A shift left open on an earlier day never shows up in today's numbers, so surface
	// it separately — that is exactly the "I forgot to clock out" case.
	const open = runningEntry();
	const strayShift =
		open && open.day !== t && open.startAt !== null
			? { day: open.day, startAt: open.startAt }
			: null;

	return { settings, rules, day, strayShift, today: t };
};

export const actions: Actions = {
	in: async () => {
		clockIn();
		await notifyClockIn();
		return { ok: 'Clocked in' };
	},
	out: async () => {
		if (!clockOut()) return fail(400, { error: 'You are not clocked in.' });
		await notifyClockOut();
		return { ok: 'Clocked out' };
	},
	breakStart: () => {
		if (!startBreak()) return fail(400, { error: 'No running shift to pause.' });
		return { ok: 'Break started' };
	},
	breakEnd: () => {
		if (!endBreak()) return fail(400, { error: 'No break running.' });
		return { ok: 'Back at work' };
	}
};
