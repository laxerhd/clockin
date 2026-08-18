/**
 * All timestamps are epoch milliseconds. All "days" are 'YYYY-MM-DD' strings in
 * the server's local timezone (set TZ in docker-compose so the Pi and your phone agree).
 */

export const MIN = 60_000;

export function pad(n: number) {
	return String(n).padStart(2, '0');
}

export function dayOf(ts: number | Date): string {
	const d = typeof ts === 'number' ? new Date(ts) : ts;
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): string {
	return dayOf(new Date());
}

/** Parse 'YYYY-MM-DD' into a local Date at midnight. */
export function dayToDate(day: string): Date {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(y, m - 1, d);
}

/** Combine a day and a 'HH:MM' clock time into an epoch ms timestamp. */
export function atTime(day: string, hhmm: string): number {
	const [y, m, d] = day.split('-').map(Number);
	const [h, min] = hhmm.split(':').map(Number);
	return new Date(y, m - 1, d, h, min, 0, 0).getTime();
}

/** 'HH:MM' clock time of a timestamp. */
export function clock(ts: number): string {
	const d = new Date(ts);
	return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** ISO weekday, 1 = Monday .. 7 = Sunday. */
export function isoWeekday(day: string): number {
	const wd = dayToDate(day).getDay();
	return wd === 0 ? 7 : wd;
}

export function addDays(day: string, n: number): string {
	const d = dayToDate(day);
	d.setDate(d.getDate() + n);
	return dayOf(d);
}

export function startOfMonth(day: string): string {
	return `${day.slice(0, 7)}-01`;
}

export function endOfMonth(day: string): string {
	const d = dayToDate(day);
	return dayOf(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

/** Monday of the week containing `day`. */
export function startOfWeek(day: string): string {
	return addDays(day, -(isoWeekday(day) - 1));
}

/** Minutes -> '7h 30m' (negative values keep the sign on the hours). */
export function fmtDuration(minutes: number): string {
	const sign = minutes < 0 ? '-' : '';
	const abs = Math.abs(Math.round(minutes));
	const h = Math.floor(abs / 60);
	const m = abs % 60;
	return h ? `${sign}${h}h ${pad(m)}m` : `${sign}${m}m`;
}

/** Minutes -> '+1:30' / '-0:15', for balances. */
export function fmtSigned(minutes: number): string {
	const r = Math.round(minutes);
	const sign = r < 0 ? '-' : '+';
	const abs = Math.abs(r);
	return `${sign}${Math.floor(abs / 60)}:${pad(abs % 60)}`;
}

/** Minutes -> 'HH:MM', for <input type="time"> style decimal-free display. */
export function fmtHM(minutes: number): string {
	const abs = Math.abs(Math.round(minutes));
	return `${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Parse '7:30', '7.5', '90m', '7h30' into minutes. Returns null if unparseable. */
export function parseDuration(input: string): number | null {
	const s = input.trim().toLowerCase().replace(',', '.');
	if (!s) return null;
	let m: RegExpMatchArray | null;
	if ((m = s.match(/^(-?\d+):(\d{1,2})$/))) {
		const sign = s.startsWith('-') ? -1 : 1;
		return sign * (Math.abs(Number(m[1])) * 60 + Number(m[2]));
	}
	if ((m = s.match(/^(-?\d+)h\s*(\d{1,2})?m?$/))) {
		const sign = s.startsWith('-') ? -1 : 1;
		return sign * (Math.abs(Number(m[1])) * 60 + Number(m[2] ?? 0));
	}
	if ((m = s.match(/^(-?[\d.]+)\s*m(in)?$/))) return Math.round(Number(m[1]));
	if ((m = s.match(/^(-?[\d.]+)$/))) return Math.round(Number(m[1]) * 60);
	return null;
}

export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MONTH_NAMES = [
	'January', 'February', 'March', 'April', 'May', 'June',
	'July', 'August', 'September', 'October', 'November', 'December'
];

export function monthLabel(month: string): string {
	const [y, m] = month.split('-').map(Number);
	return `${MONTH_NAMES[m - 1]} ${y}`;
}
