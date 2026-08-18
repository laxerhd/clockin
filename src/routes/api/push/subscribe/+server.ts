import { json } from '@sveltejs/kit';
import { addSubscription } from '$lib/server/push';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.authed) return json({ error: 'unauthorized' }, { status: 401 });

	const sub = await request.json();
	if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
		return json({ error: 'invalid subscription' }, { status: 400 });
	}
	addSubscription(sub);
	return json({ ok: true });
};
