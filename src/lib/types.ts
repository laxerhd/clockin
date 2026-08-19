export type Kind = 'work' | 'vacation' | 'sick' | 'holiday';
export const KINDS: Kind[] = ['work', 'vacation', 'sick', 'holiday'];

export type Break = { id: number; entryId: number; startAt: number; endAt: number | null };

export type Entry = {
	id: number;
	day: string;
	kind: Kind;
	startAt: number | null;
	endAt: number | null;
	note: string;
	breaks: Break[];
};

export type TargetMode = 'daily' | 'weekly';

export type Settings = {
	targetMode: TargetMode;
	dailyTargetMinutes: number;
	workdays: number[]; // ISO weekday numbers, 1 = Monday .. 7 = Sunday
	weeklyTargetMinutes: number; // used when targetMode === 'weekly' — total for the ISO week, any days
	autoBreakEnabled: boolean;
	openingBalanceMinutes: number;
	balanceStartDay: string; // 'YYYY-MM-DD' — days before this are ignored in the balance
	title: string;
	pushConfirmEnabled: boolean; // notify on clock in/out
	pushReminderEnabled: boolean; // notify if still clocked in after a while
	pushReminderAfterMinutes: number; // delay before the first reminder
	pushReminderRepeatMinutes: number; // repeat interval after that; 0 = don't repeat
};

export type BreakRule = { id: number; afterMinutes: number; deductMinutes: number };

export type DaySummary = {
	day: string;
	isWorkday: boolean;
	dayType: Kind | null;
	grossMinutes: number;
	breakMinutes: number;
	autoBreakMinutes: number;
	netMinutes: number;
	creditedMinutes: number;
	targetMinutes: number;
	balanceMinutes: number;
	running: boolean;
	onBreak: boolean;
	stale: boolean; // an open entry that ran past the safety cap — you forgot to clock out
	openSince: number | null;
	firstStart: number | null;
	lastEnd: number | null;
	entries: Entry[];
};

export type RangeSummary = {
	days: DaySummary[];
	netMinutes: number;
	grossMinutes: number;
	breakMinutes: number;
	creditedMinutes: number;
	targetMinutes: number;
	targetToDateMinutes: number; // target for elapsed days only — comparable with `netMinutes`
	balanceMinutes: number;
	dayTypeCounts: Record<string, number>;
};
