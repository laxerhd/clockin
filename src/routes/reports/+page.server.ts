import { summarizeRange } from '$lib/compute';
import { listEntries } from '$lib/server/entries';
import { getBreakRules, getSettings } from '$lib/server/settings';
import { overallBalance } from '$lib/server/stats';
import { resolveRange } from '$lib/server/range';
import { today } from '$lib/time';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const { from, to, preset } = resolveRange(url);
	const settings = getSettings();
	const range = summarizeRange(from, to, listEntries(from, to), settings, getBreakRules());

	return {
		from,
		to,
		preset,
		range,
		balance: overallBalance(),
		settings,
		today: today()
	};
};
