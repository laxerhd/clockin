<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { liveWorkedSeconds, minutesUntilTarget, summarizeDay } from '$lib/compute';
	import { clock, dayToDate, MIN } from '$lib/time';

	let { data, form } = $props();

	// The clock keeps running between page loads: recompute the same summary the
	// server computed, but against the current wall clock.
	let now = $state(Date.now());
	onMount(() => {
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});

	const live = $derived(
		summarizeDay(data.today, data.day.entries, data.settings, data.rules, now)
	);
	const liveSeconds = $derived(liveWorkedSeconds(data.day.entries, data.settings, data.rules, now));
	const remaining = $derived(minutesUntilTarget(live, data.settings, data.rules));
	const doneAt = $derived(live.running && remaining > 0 ? clock(now + remaining * MIN) : null);

	const runningEntry = $derived(data.day.entries.find((e) => e.kind === 'work' && e.endAt === null));
	const openBreak = $derived(runningEntry?.breaks.find((b) => b.endAt === null) ?? null);

	function niceDate(day: string) {
		return dayToDate(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
	}

	function hms(totalSeconds: number) {
		const total = Math.max(0, Math.floor(totalSeconds));
		const h = Math.floor(total / 3600);
		const m = Math.floor((total % 3600) / 60);
		const s = total % 60;
		return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	}

	const phase = $derived(live.onBreak ? 'On break' : live.running ? 'Working' : 'Clocked out');
</script>

<div class="today-center">

{#if form?.error}<div class="flash error">{form.error}</div>{/if}

{#if data.strayShift}
	<div class="flash error">
		<strong>Still clocked in</strong> since {niceDate(data.strayShift.day)}, {clock(data.strayShift.startAt)}.
		Looks like a forgotten clock-out.
		<div class="row wrap" style="margin-top:8px">
			<a class="btn btn-sm" href="/day/{data.strayShift.day}">Fix that day</a>
			<form method="POST" action="?/out" use:enhance>
				<button class="btn-sm" type="submit">Clock out now</button>
			</form>
		</div>
	</div>
{:else if live.stale}
	<div class="flash error">
		You have been clocked in for over 16 hours — the clock stopped counting.
		<a href="/day/{data.today}">Correct today's times</a>.
	</div>
{/if}

<div class="card">
	<div class="status">
		<div class="state">
			{#if live.running}<span class="dot {live.onBreak ? 'paused' : 'live'}"></span>{/if}
			{phase}
		</div>
		<div class="timer">{hms(liveSeconds)}</div>
		<div class="since">
			{#if openBreak}
				On break since {clock(openBreak.startAt)}
			{:else if runningEntry}
				Since {clock(runningEntry.startAt ?? now)}{#if doneAt} · done at {doneAt}{/if}
			{:else if live.lastEnd}
				Last stopped at {clock(live.lastEnd)}
			{:else}
				Nothing tracked yet today
			{/if}
		</div>
	</div>

	<div class="stack" style="margin-top:16px">
		{#if !live.running}
			<form method="POST" action="?/in" use:enhance>
				<button class="btn-primary btn-block btn-big" type="submit">Clock in</button>
			</form>
		{:else}
			<form method="POST" action="?/out" use:enhance>
				<button class="btn-primary btn-block btn-big" type="submit">Clock out</button>
			</form>
			{#if live.onBreak}
				<form method="POST" action="?/breakEnd" use:enhance>
					<button class="btn-block" type="submit">End break</button>
				</form>
			{:else}
				<form method="POST" action="?/breakStart" use:enhance>
					<button class="btn-block" type="submit">Start break</button>
				</form>
			{/if}
		{/if}
	</div>
</div>
</div>

<style>
	/* Nothing but the clock on this screen — let it sit in the middle rather
	   than pinned to the top with empty space below. */
	.today-center {
		min-height: calc(100dvh - 220px);
		display: flex;
		flex-direction: column;
		justify-content: center;
	}
</style>
