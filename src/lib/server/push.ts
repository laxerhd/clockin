import webpush from 'web-push';
import { summarizeDay } from '$lib/compute';
import { clock, fmtDuration, today } from '$lib/time';
import { db } from './db';
import { listEntries } from './entries';
import { getBreakRules, getRaw, getSettings, setRaw } from './settings';

type VapidKeys = { publicKey: string; privateKey: string };

/**
 * VAPID identifies this server to the push services (Apple's, Google's, ...) that
 * relay notifications — generated once and persisted, like the session secret.
 */
export function vapidKeys(): VapidKeys {
	const raw = getRaw('vapid_keys');
	if (raw) return JSON.parse(raw) as VapidKeys;
	const fresh = webpush.generateVAPIDKeys();
	setRaw('vapid_keys', JSON.stringify(fresh));
	return fresh;
}

function configure() {
	const keys = vapidKeys();
	webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? 'mailto:admin@localhost', keys.publicKey, keys.privateKey);
}

export type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };

export function addSubscription(sub: Subscription) {
	db.prepare(
		`INSERT INTO push_subscriptions (endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?)
		 ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth`
	).run(sub.endpoint, sub.keys.p256dh, sub.keys.auth, Date.now());
}

export function removeSubscription(endpoint: string) {
	db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
}

export function hasSubscriptions(): boolean {
	return (db.prepare('SELECT 1 FROM push_subscriptions LIMIT 1').get() as unknown) !== undefined;
}

function listSubscriptions(): Subscription[] {
	return (
		db.prepare('SELECT endpoint, p256dh, auth FROM push_subscriptions').all() as {
			endpoint: string;
			p256dh: string;
			auth: string;
		}[]
	).map((r) => ({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }));
}

export type PushPayload = { title: string; body: string; tag?: string; url?: string };

/** Sends to every subscribed device; drops subscriptions the push service reports as gone. */
export async function sendPush(payload: PushPayload) {
	const subs = listSubscriptions();
	if (subs.length === 0) return;
	configure();

	await Promise.all(
		subs.map(async (sub) => {
			try {
				await webpush.sendNotification(sub, JSON.stringify(payload));
			} catch (err) {
				const status = (err as { statusCode?: number }).statusCode;
				if (status === 404 || status === 410) removeSubscription(sub.endpoint);
				else console.error('[push] failed to send:', err);
			}
		})
	);
}

/** Fired right after a successful clock-in/out, if you've turned confirmations on. */
export async function notifyClockIn() {
	if (!getSettings().pushConfirmEnabled) return;
	await sendPush({ title: 'Clock In', body: `Clocked in at ${clock(Date.now())}`, tag: 'confirm', url: '/' });
}

export async function notifyClockOut() {
	const settings = getSettings();
	if (!settings.pushConfirmEnabled) return;
	const t = today();
	const day = summarizeDay(t, listEntries(t, t), settings, getBreakRules());
	await sendPush({
		title: 'Clock In',
		body: `Clocked out at ${clock(Date.now())} — worked ${fmtDuration(day.netMinutes)} today.`,
		tag: 'confirm',
		url: '/'
	});
}
