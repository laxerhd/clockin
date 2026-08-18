import { summarizeRange } from '$lib/compute';
import { listEntries } from '$lib/server/entries';
import { getBreakRules, getSettings } from '$lib/server/settings';
import { clock, fmtHM } from '$lib/time';
import { resolveRange } from '$lib/server/range';
import type { RequestHandler } from './$types';

const csvCell = (v: string | number) => {
	const s = String(v);
	return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const GET: RequestHandler = ({ url }) => {
	const { from, to } = resolveRange(url);
	const settings = getSettings();
	const range = summarizeRange(from, to, listEntries(from, to), settings, getBreakRules());

	const lines = [
		['Date', 'Type', 'Start', 'End', 'Break (h:mm)', 'Worked (h:mm)', 'Worked (decimal)', 'Target (h:mm)', 'Balance (h:mm)', 'Notes']
	];

	for (const d of range.days) {
		if (!d.netMinutes && !d.dayType && !d.targetMinutes) continue;
		lines.push([
			d.day,
			d.dayType ?? 'work',
			d.firstStart ? clock(d.firstStart) : '',
			d.lastEnd ? clock(d.lastEnd) : '',
			fmtHM(d.breakMinutes + d.autoBreakMinutes),
			fmtHM(d.netMinutes),
			(d.netMinutes / 60).toFixed(2),
			fmtHM(d.targetMinutes),
			(d.balanceMinutes < 0 ? '-' : '') + fmtHM(d.balanceMinutes),
			d.entries.map((e) => e.note).filter(Boolean).join(' | ')
		]);
	}

	lines.push([]);
	lines.push(['Total', '', '', '', fmtHM(range.breakMinutes), fmtHM(range.netMinutes),
		(range.netMinutes / 60).toFixed(2), fmtHM(range.targetMinutes),
		(range.balanceMinutes < 0 ? '-' : '') + fmtHM(range.balanceMinutes), '']);

	const body = '﻿' + lines.map((row) => row.map(csvCell).join(',')).join('\r\n');

	return new Response(body, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="hours-${from}_to_${to}.csv"`
		}
	});
};
