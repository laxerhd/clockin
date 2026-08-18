import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const file = resolve(process.env.DATABASE_PATH ?? 'data/clockin.db');
mkdirSync(dirname(file), { recursive: true });

export const db = new Database(file);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const MIGRATIONS: string[] = [
	`
	CREATE TABLE settings (
		key   TEXT PRIMARY KEY,
		value TEXT NOT NULL
	);

	CREATE TABLE entries (
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		day        TEXT    NOT NULL,
		kind       TEXT    NOT NULL DEFAULT 'work',
		start_at   INTEGER,
		end_at     INTEGER,
		note       TEXT    NOT NULL DEFAULT '',
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	);
	CREATE INDEX idx_entries_day ON entries(day);

	CREATE TABLE breaks (
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		entry_id   INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
		start_at   INTEGER NOT NULL,
		end_at     INTEGER,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	);
	CREATE INDEX idx_breaks_entry ON breaks(entry_id);

	CREATE TABLE break_rules (
		id             INTEGER PRIMARY KEY AUTOINCREMENT,
		after_minutes  INTEGER NOT NULL,
		deduct_minutes INTEGER NOT NULL
	);

	INSERT INTO break_rules (after_minutes, deduct_minutes) VALUES (360, 30), (540, 45);
	`,
	`
	CREATE TABLE push_subscriptions (
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		endpoint   TEXT    NOT NULL UNIQUE,
		p256dh     TEXT    NOT NULL,
		auth       TEXT    NOT NULL,
		created_at INTEGER NOT NULL
	);

	-- Tracks the last "still clocked in" reminder sent for a shift, so reminders
	-- repeat on a schedule instead of firing again on every check.
	ALTER TABLE entries ADD COLUMN last_reminder_at INTEGER;
	`
];

function migrate() {
	const current = db.pragma('user_version', { simple: true }) as number;
	for (let v = current; v < MIGRATIONS.length; v++) {
		db.transaction(() => {
			db.exec(MIGRATIONS[v]);
			db.pragma(`user_version = ${v + 1}`);
		})();
	}
}
migrate();
