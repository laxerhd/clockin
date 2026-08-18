import { fail } from '@sveltejs/kit';
import { setPin } from '$lib/server/auth';
import { vapidKeys } from '$lib/server/push';
import { getBreakRules, getSettings, replaceBreakRules, saveSettings } from '$lib/server/settings';
import { apiToken, rotateToken } from '$lib/server/token';
import { parseDuration } from '$lib/time';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	settings: getSettings(),
	rules: getBreakRules(),
	token: apiToken(),
	origin: url.origin,
	vapidPublicKey: vapidKeys().publicKey
});

export const actions: Actions = {
	general: async ({ request }) => {
		const form = await request.formData();
		const target = parseDuration(String(form.get('dailyTarget') ?? ''));
		if (target === null || target <= 0) return fail(400, { error: 'Daily target must look like 8:00.' });

		const opening = parseDuration(String(form.get('openingBalance') ?? '0')) ?? 0;
		const workdays = form
			.getAll('workdays')
			.map(Number)
			.filter((n) => n >= 1 && n <= 7);
		const startDay = String(form.get('balanceStartDay') ?? '');

		saveSettings({
			title: String(form.get('title') ?? 'Clock In').slice(0, 40) || 'Clock In',
			dailyTargetMinutes: target,
			workdays,
			autoBreakEnabled: form.get('autoBreak') === 'on',
			openingBalanceMinutes: opening,
			balanceStartDay: /^\d{4}-\d{2}-\d{2}$/.test(startDay) ? startDay : getSettings().balanceStartDay
		});
		return { ok: 'Settings saved' };
	},

	rules: async ({ request }) => {
		const form = await request.formData();
		const afters = form.getAll('after').map((v) => parseDuration(String(v)));
		const deducts = form.getAll('deduct').map((v) => parseDuration(String(v)));

		const rules: { afterMinutes: number; deductMinutes: number }[] = [];
		for (let i = 0; i < afters.length; i++) {
			const a = afters[i];
			const d = deducts[i];
			if (a === null || d === null) continue; // blank row
			if (a <= 0 || d < 0) return fail(400, { error: 'Break rules need positive times.' });
			rules.push({ afterMinutes: a, deductMinutes: d });
		}
		replaceBreakRules(rules.sort((x, y) => x.afterMinutes - y.afterMinutes));
		return { ok: 'Break rules saved' };
	},

	pin: async ({ request }) => {
		const form = await request.formData();
		const pin = String(form.get('pin') ?? '').trim();
		const confirm = String(form.get('confirm') ?? '').trim();
		if (pin.length < 4) return fail(400, { error: 'Use at least 4 characters.' });
		if (pin !== confirm) return fail(400, { error: 'The two entries do not match.' });
		setPin(pin);
		return { ok: 'PIN changed — other devices have to sign in again.' };
	},

	rotate: async () => {
		rotateToken();
		return { ok: 'API token replaced' };
	},

	notifications: async ({ request }) => {
		const form = await request.formData();
		const after = parseDuration(String(form.get('reminderAfter') ?? ''));
		const repeat = parseDuration(String(form.get('reminderRepeat') ?? '0')) ?? 0;
		if (after === null || after <= 0) return fail(400, { error: 'Reminder delay must look like 6:00.' });
		if (repeat < 0) return fail(400, { error: 'Repeat interval must be 0 or positive.' });

		saveSettings({
			pushConfirmEnabled: form.get('pushConfirm') === 'on',
			pushReminderEnabled: form.get('pushReminder') === 'on',
			pushReminderAfterMinutes: after,
			pushReminderRepeatMinutes: repeat
		});
		return { ok: 'Notification settings saved' };
	}
};
