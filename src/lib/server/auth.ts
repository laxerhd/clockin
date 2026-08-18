import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { delRaw, getRaw, setRaw } from './settings';

const COOKIE = 'clockin_session';
const MAX_AGE = 60 * 60 * 24 * 365; // a year — you should not log in every morning

function secret(): string {
	const existing = getRaw('session_secret');
	if (existing) return existing;
	const fresh = randomBytes(32).toString('hex');
	setRaw('session_secret', fresh);
	return fresh;
}

export function pinIsSet(): boolean {
	return getRaw('pin_hash') !== null;
}

export function setPin(pin: string) {
	const salt = randomBytes(16).toString('hex');
	const hash = scryptSync(pin, salt, 64).toString('hex');
	setRaw('pin_hash', `${salt}:${hash}`);
	// Invalidating the secret logs every other device out after a PIN change.
	delRaw('session_secret');
}

export function verifyPin(pin: string): boolean {
	const stored = getRaw('pin_hash');
	if (!stored) return false;
	const [salt, hash] = stored.split(':');
	const candidate = scryptSync(pin, salt, 64);
	const expected = Buffer.from(hash, 'hex');
	return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

function sign(payload: string): string {
	return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function issueSession(cookies: Cookies) {
	const exp = String(Date.now() + MAX_AGE * 1000);
	cookies.set(COOKIE, `${exp}.${sign(exp)}`, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: false, // plain HTTP on the LAN; set true behind a TLS proxy
		maxAge: MAX_AGE
	});
}

export function clearSession(cookies: Cookies) {
	cookies.delete(COOKIE, { path: '/' });
}

export function isAuthed(cookies: Cookies): boolean {
	if (!pinIsSet()) return true; // nothing to protect until a PIN exists
	const raw = cookies.get(COOKIE);
	if (!raw) return false;
	const [exp, mac] = raw.split('.');
	if (!exp || !mac) return false;
	if (Number(exp) < Date.now()) return false;
	const expected = sign(exp);
	return mac.length === expected.length && timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
}
