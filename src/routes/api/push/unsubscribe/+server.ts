import { json } from '@sveltejs/kit';
import { removeSubscription } from '$lib/server/push';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.authed) return json({ error: 'unauthorized' }, { status: 401 });

	const { endpoint } = await request.json();
	if (!endpoint) return json({ error: 'missing endpoint' }, { status: 400 });
	removeSubscription(endpoint);
	return json({ ok: true });
};
