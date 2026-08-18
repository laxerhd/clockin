import { db } from './db';
import { dayOf } from '$lib/time';
import type { Break, Entry, Kind } from '$lib/types';

type EntryRow = {
	id: number;
	day: string;
	kind: string;
	start_at: number | null;
	end_at: number | null;
	note: string;
};
type BreakRow = { id: number; entry_id: number; start_at: number; end_at: number | null };

const now = () => Date.now();

function hydrate(rows: EntryRow[]): Entry[] {
	if (rows.length === 0) return [];
	const ids = rows.map((r) => r.id);
	const breaks = db
		.prepare(
			`SELECT id, entry_id, start_at, end_at FROM breaks
			 WHERE entry_id IN (${ids.map(() => '?').join(',')}) ORDER BY start_at ASC`
		)
		.all(...ids) as BreakRow[];

	const byEntry = new Map<number, Break[]>();
	for (const b of breaks) {
		const list = byEntry.get(b.entry_id) ?? [];
		list.push({ id: b.id, entryId: b.entry_id, startAt: b.start_at, endAt: b.end_at });
		byEntry.set(b.entry_id, list);
	}

	return rows.map((r) => ({
		id: r.id,
		day: r.day,
		kind: r.kind as Kind,
		startAt: r.start_at,
		endAt: r.end_at,
		note: r.note,
		breaks: byEntry.get(r.id) ?? []
	}));
}

export function listEntries(fromDay: string, toDay: string): Entry[] {
	const rows = db
		.prepare(
			`SELECT id, day, kind, start_at, end_at, note FROM entries
			 WHERE day >= ? AND day <= ? ORDER BY day ASC, start_at ASC, id ASC`
		)
		.all(fromDay, toDay) as EntryRow[];
	return hydrate(rows);
}

export function getEntry(id: number): Entry | null {
	const row = db
		.prepare('SELECT id, day, kind, start_at, end_at, note FROM entries WHERE id = ?')
		.get(id) as EntryRow | undefined;
	return row ? hydrate([row])[0] : null;
}

/** The currently open work entry, if you are clocked in. */
export function runningEntry(): Entry | null {
	const row = db
		.prepare(
			`SELECT id, day, kind, start_at, end_at, note FROM entries
			 WHERE kind = 'work' AND start_at IS NOT NULL AND end_at IS NULL
			 ORDER BY start_at DESC LIMIT 1`
		)
		.get() as EntryRow | undefined;
	return row ? hydrate([row])[0] : null;
}

export function openBreakOf(entry: Entry): Break | null {
	return entry.breaks.find((b) => b.endAt === null) ?? null;
}

/** Every open work shift (there's normally at most one), with its last reminder time. */
export function runningEntriesWithReminderState(): { id: number; startAt: number; lastReminderAt: number | null }[] {
	return (
		db
			.prepare(
				`SELECT id, start_at, last_reminder_at FROM entries
				 WHERE kind = 'work' AND start_at IS NOT NULL AND end_at IS NULL`
			)
			.all() as { id: number; start_at: number; last_reminder_at: number | null }[]
	).map((r) => ({ id: r.id, startAt: r.start_at, lastReminderAt: r.last_reminder_at }));
}

export function markReminderSent(entryId: number, at = now()) {
	db.prepare('UPDATE entries SET last_reminder_at = ? WHERE id = ?').run(at, entryId);
}

export function clockIn(at = now()): Entry {
	const open = runningEntry();
	if (open) return open;
	const info = db
		.prepare(
			`INSERT INTO entries (day, kind, start_at, end_at, note, created_at, updated_at)
			 VALUES (?, 'work', ?, NULL, '', ?, ?)`
		)
		.run(dayOf(at), at, now(), now());
	return getEntry(Number(info.lastInsertRowid))!;
}

export function clockOut(at = now()): Entry | null {
	const open = runningEntry();
	if (!open) return null;
	db.transaction(() => {
		const ob = openBreakOf(open);
		if (ob) db.prepare('UPDATE breaks SET end_at = ?, updated_at = ? WHERE id = ?').run(at, now(), ob.id);
		db.prepare('UPDATE entries SET end_at = ?, updated_at = ? WHERE id = ?').run(
			Math.max(at, open.startAt ?? at),
			now(),
			open.id
		);
	})();
	return getEntry(open.id);
}

export function startBreak(at = now()): Break | null {
	const open = runningEntry();
	if (!open || openBreakOf(open)) return null;
	const info = db
		.prepare('INSERT INTO breaks (entry_id, start_at, end_at, created_at, updated_at) VALUES (?, ?, NULL, ?, ?)')
		.run(open.id, at, now(), now());
	return { id: Number(info.lastInsertRowid), entryId: open.id, startAt: at, endAt: null };
}

export function endBreak(at = now()): boolean {
	const open = runningEntry();
	const ob = open && openBreakOf(open);
	if (!ob) return false;
	db.prepare('UPDATE breaks SET end_at = ?, updated_at = ? WHERE id = ?').run(
		Math.max(at, ob.startAt),
		now(),
		ob.id
	);
	return true;
}

export function createEntry(input: {
	day: string;
	kind: Kind;
	startAt: number | null;
	endAt: number | null;
	note?: string;
}): number {
	const info = db
		.prepare(
			`INSERT INTO entries (day, kind, start_at, end_at, note, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?)`
		)
		.run(input.day, input.kind, input.startAt, input.endAt, input.note ?? '', now(), now());
	return Number(info.lastInsertRowid);
}

export function updateEntry(
	id: number,
	patch: { day?: string; kind?: Kind; startAt?: number | null; endAt?: number | null; note?: string }
) {
	const cur = getEntry(id);
	if (!cur) return;
	const next = { ...cur, ...patch };
	db.prepare(
		'UPDATE entries SET day = ?, kind = ?, start_at = ?, end_at = ?, note = ?, updated_at = ? WHERE id = ?'
	).run(next.day, next.kind, next.startAt, next.endAt, next.note, now(), id);
}

export function deleteEntry(id: number) {
	db.prepare('DELETE FROM entries WHERE id = ?').run(id);
}

export function addBreak(entryId: number, startAt: number, endAt: number | null) {
	db.prepare(
		'INSERT INTO breaks (entry_id, start_at, end_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
	).run(entryId, startAt, endAt, now(), now());
}

export function updateBreak(id: number, startAt: number, endAt: number | null) {
	db.prepare('UPDATE breaks SET start_at = ?, end_at = ?, updated_at = ? WHERE id = ?').run(
		startAt,
		endAt,
		now(),
		id
	);
}

export function deleteBreak(id: number) {
	db.prepare('DELETE FROM breaks WHERE id = ?').run(id);
}

/** Days that have any entry, for calendar dot rendering. */
export function daysWithEntries(fromDay: string, toDay: string): string[] {
	return (
		db
			.prepare('SELECT DISTINCT day FROM entries WHERE day >= ? AND day <= ? ORDER BY day')
			.all(fromDay, toDay) as { day: string }[]
	).map((r) => r.day);
}
