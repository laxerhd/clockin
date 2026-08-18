import { summarizeRange } from '$lib/compute';
import { listEntries } from '$lib/server/entries';
import { getBreakRules, getSettings } from '$lib/server/settings';
import { resolveRange } from '$lib/server/range';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const { from, to } = resolveRange(url);
	const settings = getSettings();
	return {
		from,
		to,
		settings,
		range: summarizeRange(from, to, listEntries(from, to), settings, getBreakRules())
	};
};
