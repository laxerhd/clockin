import { addDays, endOfMonth, startOfMonth, startOfWeek, today } from '$lib/time';

/** Reads from/to (or a range preset) out of the query string, with a sane fallback. */
export function resolveRange(url: URL) {
	const t = today();
	const preset = url.searchParams.get('range') ?? 'month';
	let from = url.searchParams.get('from') ?? '';
	let to = url.searchParams.get('to') ?? '';

	if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
		if (preset === 'week') {
			from = startOfWeek(t);
			to = addDays(from, 6);
		} else if (preset === 'year') {
			from = `${t.slice(0, 4)}-01-01`;
			to = `${t.slice(0, 4)}-12-31`;
		} else {
			from = startOfMonth(t);
			to = endOfMonth(t);
		}
	}
	if (to < from) [from, to] = [to, from];
	return { from, to, preset };
}
