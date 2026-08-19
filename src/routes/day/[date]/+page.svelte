<script lang="ts">
	import { enhance } from '$app/forms';
	import { clock, dayToDate, fmtDuration, fmtSigned } from '$lib/time';

	let { data, form } = $props();

	const heading = $derived(
		dayToDate(data.day).toLocaleDateString(undefined, {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		})
	);

	const workEntries = $derived(data.summary.entries.filter((e) => e.kind === 'work'));
	const dayType = $derived(data.summary.dayType ?? 'work');

	/** Marks an end time that rolled past midnight. */
	function nextDay(start: number | null, end: number | null) {
		if (start === null || end === null) return false;
		return new Date(start).getDate() !== new Date(end).getDate();
	}

	// Inputs here are pre-filled with value={...}, not bind:value, so the default
	// use:enhance behavior (form.reset() on success) would blank them back to their
	// initial HTML state instead of the just-saved values — keep them as-is.
	const keepValues = () => async ({ update }: { update: (opts?: { reset?: boolean }) => Promise<void> }) =>
		update({ reset: false });
</script>

<div class="spread">
	<a class="btn btn-sm btn-ghost" href="/day/{data.prev}" aria-label="Previous day">‹</a>
	<h1 style="margin:0;font-size:1.05rem;text-align:center">{heading}</h1>
	<a class="btn btn-sm btn-ghost" href="/day/{data.next}" aria-label="Next day">›</a>
</div>

{#if form?.error}<div class="flash error">{form.error}</div>{/if}
{#if form?.ok}<div class="flash ok">{form.ok}</div>{/if}

<div class="card">
	<div class="stats">
		<div class="stat">
			<div class="k">Worked</div>
			<div class="v">{fmtDuration(data.summary.netMinutes)}</div>
		</div>
		<div class="stat">
			<div class="k">Breaks</div>
			<div class="v">{fmtDuration(data.summary.breakMinutes + data.summary.autoBreakMinutes)}</div>
		</div>
		{#if data.settings.targetMode === 'daily'}
			<div class="stat">
				<div class="k">Target</div>
				<div class="v">{fmtDuration(data.summary.targetMinutes)}</div>
			</div>
			<div class="stat">
				<div class="k">Balance</div>
				<div class="v" class:pos={data.summary.balanceMinutes >= 0} class:neg={data.summary.balanceMinutes < 0}>
					{fmtSigned(data.summary.balanceMinutes)}
				</div>
			</div>
		{:else}
			<div class="stat">
				<div class="k">Counted this day</div>
				<div class="v">{fmtDuration(data.summary.netMinutes + data.summary.creditedMinutes)}</div>
			</div>
		{/if}
	</div>
	{#if data.summary.autoBreakMinutes > 0}
		<p class="small muted" style="margin:10px 0 0">
			Includes {fmtDuration(data.summary.autoBreakMinutes)} deducted by your break rules.
		</p>
	{/if}
</div>

{#each workEntries as entry (entry.id)}
	<div class="card">
		<form method="POST" action="?/saveEntry" use:enhance={keepValues} class="stack">
			<input type="hidden" name="id" value={entry.id} />
			<div class="row">
				<div class="field">
					<label for="start-{entry.id}">Start</label>
					<input id="start-{entry.id}" type="time" name="start"
						value={entry.startAt ? clock(entry.startAt) : ''} required />
				</div>
				<div class="field">
					<label for="end-{entry.id}">
						End {#if nextDay(entry.startAt, entry.endAt)}<span class="muted">(+1 day)</span>{/if}
					</label>
					<input id="end-{entry.id}" type="time" name="end"
						value={entry.endAt ? clock(entry.endAt) : ''} />
				</div>
			</div>
			<div>
				<label for="note-{entry.id}">Note</label>
				<input id="note-{entry.id}" name="note" value={entry.note} placeholder="optional" />
			</div>
			<div class="row">
				<button class="btn-primary grow" type="submit">Save</button>
				<button class="btn-danger" type="submit" formaction="?/deleteEntry"
					onclick={(e) => !confirm('Delete this entry?') && e.preventDefault()}>Delete</button>
			</div>
			{#if entry.endAt === null}
				<p class="small muted" style="margin:0">Still running — leave End empty to keep the clock going.</p>
			{/if}
		</form>

		<details style="margin-top:6px">
			<summary>Breaks ({entry.breaks.length})</summary>
			<div class="stack" style="margin-top:8px">
				{#each entry.breaks as brk (brk.id)}
					<form method="POST" action="?/saveBreak" use:enhance={keepValues} class="row">
						<input type="hidden" name="id" value={brk.id} />
						<input class="field" type="time" name="start" value={clock(brk.startAt)}
							aria-label="Break start" required />
						<input class="field" type="time" name="end" value={brk.endAt ? clock(brk.endAt) : ''}
							aria-label="Break end" />
						<button class="btn-sm" type="submit">Save</button>
						<button class="btn-sm btn-danger" type="submit" formaction="?/deleteBreak">✕</button>
					</form>
				{/each}
				<form method="POST" action="?/addBreak" use:enhance class="row">
					<input type="hidden" name="entryId" value={entry.id} />
					<input class="field" type="time" name="start" aria-label="New break start" required />
					<input class="field" type="time" name="end" aria-label="New break end" />
					<button class="btn-sm" type="submit">Add</button>
				</form>
			</div>
		</details>
	</div>
{/each}

<div class="card">
	<h2>Add a time you forgot</h2>
	<form method="POST" action="?/addEntry" use:enhance class="stack">
		<div class="row">
			<div class="field">
				<label for="new-start">Start</label>
				<input id="new-start" type="time" name="start" required />
			</div>
			<div class="field">
				<label for="new-end">End</label>
				<input id="new-end" type="time" name="end" />
			</div>
		</div>
		<div>
			<label for="new-note">Note</label>
			<input id="new-note" name="note" placeholder="optional" />
		</div>
		<button class="btn-primary btn-block" type="submit">Add entry</button>
	</form>
</div>

<div class="card">
	<h2>Day type</h2>
	<form method="POST" action="?/setDayType" use:enhance class="row wrap">
		{#each ['work', 'vacation', 'sick', 'holiday'] as kind (kind)}
			<button
				class="btn-sm"
				class:btn-primary={dayType === kind}
				type="submit"
				name="kind"
				value={kind}>{kind === 'work' ? 'Normal day' : kind}</button>
		{/each}
	</form>
	<p class="small muted" style="margin:10px 0 0">
		{#if data.settings.targetMode === 'weekly'}
			Vacation, sick and holiday days each credit 1/7 of your weekly target, so they do not eat into your
			balance.
		{:else}
			Vacation, sick and holiday days credit your daily target, so they do not eat into overtime.
		{/if}
	</p>
</div>
