import { json } from '@sveltejs/kit';
import { hasSubscriptions, sendPush } from '$lib/server/push';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.authed) return json({ error: 'unauthorized' }, { status: 401 });
	if (!hasSubscriptions()) return json({ error: 'no subscriptions yet' }, { status: 400 });

	await sendPush({ title: 'Clock In', body: 'Test notification — if you see this, it works.' });
	return json({ ok: true });
};
