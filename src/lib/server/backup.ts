import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { db } from './db';
import { today } from '$lib/time';

const enabled = (process.env.BACKUP_ENABLED ?? 'true') !== 'false';
const keep = Number(process.env.BACKUP_KEEP ?? 14);
const dir = resolve(
	process.env.BACKUP_DIR ?? join(dirname(process.env.DATABASE_PATH ?? 'data/clockin.db'), 'backups')
);

async function runBackup() {
	const target = join(dir, `clockin-${today()}.db`);
	if (existsSync(target)) return; // already backed up today
	mkdirSync(dir, { recursive: true });
	try {
		await db.backup(target);
		prune();
		console.log(`[backup] wrote ${target}`);
	} catch (err) {
		console.error('[backup] failed:', err);
	}
}

function prune() {
	const files = readdirSync(dir)
		.filter((f) => f.startsWith('clockin-') && f.endsWith('.db'))
		.map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs }))
		.sort((a, b) => b.t - a.t);
	for (const { f } of files.slice(keep)) rmSync(join(dir, f), { force: true });
}

/**
 * One backup per day, checked hourly — a Pi that gets rebooted or unplugged still
 * ends up with a recent copy, without needing cron on the host.
 */
export function scheduleBackups() {
	if (!enabled) return;
	void runBackup();
	setInterval(() => void runBackup(), 60 * 60 * 1000).unref();
}
