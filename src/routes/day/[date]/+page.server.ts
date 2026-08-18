import { error, fail } from '@sveltejs/kit';
import { summarizeDay } from '$lib/compute';
import {
	addBreak,
	createEntry,
	deleteBreak,
	deleteEntry,
	getEntry,
	listEntries,
	updateBreak,
	updateEntry
} from '$lib/server/entries';
import { getBreakRules, getSettings } from '$lib/server/settings';
import { addDays, atTime, today } from '$lib/time';
import { KINDS, type Kind } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

const DAY_MS = 86_400_000;

function assertDay(day: string) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw error(400, 'Bad date');
	return day;
}

/** 'HH:MM' -> timestamp on `day`; if it lands before `after`, it belongs to the next morning. */
function time(day: string, value: FormDataEntryValue | null, after?: number): number | null {
	const s = String(value ?? '').trim();
	if (!/^\d{1,2}:\d{2}$/.test(s)) return null;
	let ts = atTime(day, s);
	if (after !== undefined && ts < after) ts += DAY_MS;
	return ts;
}

export const load: PageServerLoad = ({ params }) => {
	const day = assertDay(params.date);
	const settings = getSettings();
	const rules = getBreakRules();
	const entries = listEntries(day, day);
	return {
		day,
		today: today(),
		prev: addDays(day, -1),
		next: addDays(day, 1),
		summary: summarizeDay(day, entries, settings, rules),
		settings
	};
};

export const actions: Actions = {
	addEntry: async ({ request, params }) => {
		const day = assertDay(params.date);
		const form = await request.formData();
		const start = time(day, form.get('start'));
		if (start === null) return fail(400, { error: 'Enter a start time.' });
		const end = time(day, form.get('end'), start);
		if (end !== null && end <= start) return fail(400, { error: 'End must be after start.' });
		createEntry({ day, kind: 'work', startAt: start, endAt: end, note: String(form.get('note') ?? '') });
		return { ok: 'Entry added' };
	},

	saveEntry: async ({ request, params }) => {
		const day = assertDay(params.date);
		const form = await request.formData();
		const id = Number(form.get('id'));
		const entry = getEntry(id);
		if (!entry) return fail(404, { error: 'Entry is gone.' });

		const start = time(day, form.get('start'));
		if (start === null) return fail(400, { error: 'Enter a start time.' });
		const end = time(day, form.get('end'), start);
		if (end !== null && end <= start) return fail(400, { error: 'End must be after start.' });

		updateEntry(id, { startAt: start, endAt: end, note: String(form.get('note') ?? '') });
		return { ok: 'Saved' };
	},

	deleteEntry: async ({ request }) => {
		const form = await request.formData();
		deleteEntry(Number(form.get('id')));
		return { ok: 'Deleted' };
	},

	addBreak: async ({ request, params }) => {
		const day = assertDay(params.date);
		const form = await request.formData();
		const entryId = Number(form.get('entryId'));
		const entry = getEntry(entryId);
		if (!entry) return fail(404, { error: 'Entry is gone.' });

		const start = time(day, form.get('start'), entry.startAt ?? undefined);
		if (start === null) return fail(400, { error: 'Enter a break start time.' });
		const end = time(day, form.get('end'), start);
		if (end !== null && end <= start) return fail(400, { error: 'Break end must be after its start.' });
		addBreak(entryId, start, end);
		return { ok: 'Break added' };
	},

	saveBreak: async ({ request, params }) => {
		const day = assertDay(params.date);
		const form = await request.formData();
		const start = time(day, form.get('start'));
		if (start === null) return fail(400, { error: 'Enter a break start time.' });
		const end = time(day, form.get('end'), start);
		if (end !== null && end <= start) return fail(400, { error: 'Break end must be after its start.' });
		updateBreak(Number(form.get('id')), start, end);
		return { ok: 'Saved' };
	},

	deleteBreak: async ({ request }) => {
		const form = await request.formData();
		deleteBreak(Number(form.get('id')));
		return { ok: 'Deleted' };
	},

	/** Vacation / sick / holiday marker for the whole day ('work' clears it). */
	setDayType: async ({ request, params }) => {
		const day = assertDay(params.date);
		const form = await request.formData();
		const kind = String(form.get('kind') ?? 'work') as Kind;
		if (!KINDS.includes(kind)) return fail(400, { error: 'Unknown day type.' });

		for (const e of listEntries(day, day)) if (e.kind !== 'work') deleteEntry(e.id);
		if (kind !== 'work') createEntry({ day, kind, startAt: null, endAt: null });
		return { ok: 'Day type updated' };
	}
};
