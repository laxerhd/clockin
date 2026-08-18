import { listEntries } from './entries';
import { summarizeRange } from '$lib/compute';
import { getBreakRules, getSettings } from './settings';
import { today } from '$lib/time';

/** Overtime balance from the start day through today, including the opening balance. */
export function overallBalance(at = Date.now()): number {
	const settings = getSettings();
	const to = today();
	if (to < settings.balanceStartDay) return settings.openingBalanceMinutes;
	const entries = listEntries(settings.balanceStartDay, to);
	const range = summarizeRange(settings.balanceStartDay, to, entries, settings, getBreakRules(), at);
	return settings.openingBalanceMinutes + range.balanceMinutes;
}
