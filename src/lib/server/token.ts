import { randomBytes, timingSafeEqual } from 'node:crypto';
import { getRaw, setRaw } from './settings';

/** Token for scripted clock-ins (iOS Shortcuts, an NFC tag, a desk button, ...). */
export function apiToken(): string {
	const existing = getRaw('api_token');
	if (existing) return existing;
	const fresh = randomBytes(18).toString('base64url');
	setRaw('api_token', fresh);
	return fresh;
}

export function rotateToken(): string {
	setRaw('api_token', randomBytes(18).toString('base64url'));
	return apiToken();
}

export function tokenValid(candidate: string | null): boolean {
	if (!candidate) return false;
	const expected = apiToken();
	const a = Buffer.from(candidate);
	const b = Buffer.from(expected);
	return a.length === b.length && timingSafeEqual(a, b);
}
