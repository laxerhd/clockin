import { fail, redirect } from '@sveltejs/kit';
import { issueSession, setPin } from '$lib/server/auth';
import { saveSettings } from '$lib/server/settings';
import { parseDuration, today } from '$lib/time';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const form = await request.formData();
		const pin = String(form.get('pin') ?? '').trim();
		const confirm = String(form.get('confirm') ?? '').trim();
		const target = parseDuration(String(form.get('dailyTarget') ?? '8:00'));

		if (pin.length < 4) return fail(400, { error: 'Use at least 4 characters.' });
		if (pin !== confirm) return fail(400, { error: 'The two entries do not match.' });
		if (target === null || target <= 0) return fail(400, { error: 'Daily target must look like 8:00.' });

		setPin(pin);
		saveSettings({ dailyTargetMinutes: target, balanceStartDay: today() });
		issueSession(cookies);
		throw redirect(303, '/');
	}
};
