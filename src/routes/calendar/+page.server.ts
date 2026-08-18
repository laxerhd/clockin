import { summarizeRange } from '$lib/compute';
import { listEntries } from '$lib/server/entries';
import { getBreakRules, getSettings } from '$lib/server/settings';
import { addDays, endOfMonth, isoWeekday, startOfMonth, today } from '$lib/time';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const param = url.searchParams.get('m');
	const month = /^\d{4}-\d{2}$/.test(param ?? '') ? param! : today().slice(0, 7);

	const from = `${month}-01`;
	const to = endOfMonth(from);
	const settings = getSettings();
	const range = summarizeRange(from, to, listEntries(from, to), settings, getBreakRules());

	const [y, m] = month.split('-').map(Number);
	const prevMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
	const nextMonth = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;

	return {
		month,
		prevMonth,
		nextMonth,
		leadingBlanks: isoWeekday(from) - 1, // Monday-first grid
		range,
		today: today(),
		settings
	};
};
