import { fail, redirect } from '@sveltejs/kit';
import { issueSession, verifyPin } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.authed) throw redirect(303, url.searchParams.get('next') ?? '/');
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const pin = String(form.get('pin') ?? '');
		if (!verifyPin(pin)) {
			await new Promise((r) => setTimeout(r, 400)); // brake on guessing
			return fail(401, { error: 'Wrong PIN.' });
		}
		issueSession(cookies);
		throw redirect(303, url.searchParams.get('next') || '/');
	}
};
