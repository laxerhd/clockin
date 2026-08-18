import { json, redirect } from '@sveltejs/kit';
import { summarizeDay } from '$lib/compute';
import {
	clockIn,
	clockOut,
	endBreak,
	listEntries,
	openBreakOf,
	runningEntry,
	startBreak
} from '$lib/server/entries';
import { notifyClockIn, notifyClockOut } from '$lib/server/push';
import { getBreakRules, getSettings } from '$lib/server/settings';
import { tokenValid } from '$lib/server/token';
import { overallBalance } from '$lib/server/stats';
import { clock, fmtDuration, fmtSigned, today } from '$lib/time';
import type { RequestHandler } from './$types';

function status() {
	const settings = getSettings();
	const t = today();
	const day = summarizeDay(t, listEntries(t, t), settings, getBreakRules());
	const open = runningEntry();
	return {
		clockedIn: !!open,
		onBreak: !!(open && openBreakOf(open)),
		since: open?.startAt ? clock(open.startAt) : null,
		workedToday: fmtDuration(day.netMinutes),
		workedTodayMinutes: day.netMinutes,
		balance: fmtSigned(overallBalance()),
		balanceMinutes: overallBalance()
	};
}

async function handle(event: Parameters<RequestHandler>[0]) {
	const { url, request, locals } = event;

	const token = url.searchParams.get('token') ?? request.headers.get('x-token');
	// A signed-in browser session works too, so the endpoint is usable from the app itself.
	if (!locals.authed && !tokenValid(token)) return json({ error: 'unauthorized' }, { status: 401 });

	const action = (url.searchParams.get('action') ?? 'status').toLowerCase();
	let message = '';

	switch (action) {
		case 'in':
			clockIn();
			await notifyClockIn();
			message = 'Clocked in';
			break;
		case 'out':
			if (clockOut()) {
				await notifyClockOut();
				message = 'Clocked out';
			} else {
				message = 'You were not clocked in';
			}
			break;
		case 'toggle':
			if (runningEntry()) {
				clockOut();
				await notifyClockOut();
				message = 'Clocked out';
			} else {
				clockIn();
				await notifyClockIn();
				message = 'Clocked in';
			}
			break;
		case 'break-start':
			message = startBreak() ? 'Break started' : 'No running shift';
			break;
		case 'break-end':
			message = endBreak() ? 'Break ended' : 'No break running';
			break;
		case 'break-toggle': {
			const open = runningEntry();
			if (open && openBreakOf(open)) {
				endBreak();
				message = 'Break ended';
			} else if (open) {
				startBreak();
				message = 'Break started';
			} else {
				message = 'No running shift';
			}
			break;
		}
		case 'status':
			message = 'Status';
			break;
		default:
			return json({ error: `unknown action: ${action}` }, { status: 400 });
	}

	const body = { message, ...status() };

	if (url.searchParams.get('redirect')) throw redirect(303, '/');
	if (url.searchParams.get('format') === 'text') {
		return new Response(
			`${body.message}. Worked today: ${body.workedToday}. Balance: ${body.balance}.`,
			{ headers: { 'content-type': 'text/plain; charset=utf-8' } }
		);
	}
	return json(body);
}

export const GET: RequestHandler = (event) => handle(event);
export const POST: RequestHandler = (event) => handle(event);
