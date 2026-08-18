import { redirect, text, type Handle } from '@sveltejs/kit';
import { isAuthed, pinIsSet } from '$lib/server/auth';
import { getSettings } from '$lib/server/settings';
import { scheduleBackups } from '$lib/server/backup';
import { scheduleReminders } from '$lib/server/reminders';

scheduleBackups();
scheduleReminders();

// /api authenticates with its own token so phone shortcuts can call it.
const PUBLIC = ['/login', '/setup', '/api'];
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Same-origin check for state-changing requests. Compares the Origin header with the
 * Host the request actually arrived on, so http://pi.local:3000 and http://192.168.1.5:3000
 * both work without configuring an ORIGIN up front. Session cookies are SameSite=Lax,
 * so a cross-site form post would not carry credentials anyway.
 */
function crossSite(event: Parameters<Handle>[0]['event']): boolean {
	if (SAFE_METHODS.has(event.request.method)) return false;
	const origin = event.request.headers.get('origin');
	if (!origin) return false;
	try {
		return new URL(origin).host !== event.request.headers.get('host');
	} catch {
		return true;
	}
}

export const handle: Handle = async ({ event, resolve }) => {
	if (crossSite(event)) return text('Cross-site request blocked', { status: 403 });

	event.locals.settings = getSettings();
	event.locals.authed = isAuthed(event.cookies);

	const path = event.url.pathname;

	if (!pinIsSet() && !path.startsWith('/setup')) throw redirect(303, '/setup');
	if (pinIsSet() && path.startsWith('/setup')) throw redirect(303, '/');
	if (!event.locals.authed && !PUBLIC.some((p) => path.startsWith(p))) {
		throw redirect(303, `/login?next=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	}

	return resolve(event);
};
