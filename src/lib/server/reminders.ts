import { markReminderSent, runningEntriesWithReminderState } from './entries';
import { getSettings } from './settings';
import { sendPush } from './push';
import { fmtDuration, MIN } from '$lib/time';

const CHECK_INTERVAL_MS = 2 * 60 * 1000;

async function checkReminders() {
	const settings = getSettings();
	if (!settings.pushReminderEnabled) return;

	const now = Date.now();
	for (const entry of runningEntriesWithReminderState()) {
		const elapsedMinutes = (now - entry.startAt) / MIN;
		const due = entry.lastReminderAt
			? settings.pushReminderRepeatMinutes > 0 &&
				(now - entry.lastReminderAt) / MIN >= settings.pushReminderRepeatMinutes
			: elapsedMinutes >= settings.pushReminderAfterMinutes;

		if (!due) continue;

		await sendPush({
			title: 'Clock In',
			body: `Still clocked in — ${fmtDuration(elapsedMinutes)} so far. Forgot to clock out?`,
			tag: 'reminder',
			url: '/'
		});
		markReminderSent(entry.id, now);
	}
}

/** Checked periodically rather than scheduled per-shift, so a settings change or a
 * Pi restart mid-shift just takes effect at the next tick — nothing to reconcile. */
export function scheduleReminders() {
	void checkReminders();
	setInterval(() => void checkReminders(), CHECK_INTERVAL_MS).unref();
}
