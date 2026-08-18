<script lang="ts">
	import { DAY_NAMES, fmtDuration, fmtHM, fmtSigned, monthLabel } from '$lib/time';

	let { data } = $props();

	const days = $derived(data.range.days);
</script>

<div class="spread">
	<a class="btn btn-sm btn-ghost" href="/calendar?m={data.prevMonth}" aria-label="Previous month">‹</a>
	<h1 style="margin:0;font-size:1.1rem">{monthLabel(data.month)}</h1>
	<a class="btn btn-sm btn-ghost" href="/calendar?m={data.nextMonth}" aria-label="Next month">›</a>
</div>

<div class="card">
	<div class="cal">
		{#each DAY_NAMES as name (name)}<div class="head">{name}</div>{/each}
		{#each Array(data.leadingBlanks) as _, i (i)}<div class="cell empty"></div>{/each}

		{#each days as d (d.day)}
			<a
				class="cell"
				class:offday={!d.isWorkday}
				class:today={d.day === data.today}
				class:worked={d.netMinutes > 0 && !d.dayType}
				class:running-day={d.running}
				class:vacation={d.dayType === 'vacation'}
				class:sick={d.dayType === 'sick'}
				class:holiday={d.dayType === 'holiday'}
				href="/day/{d.day}"
				title={d.day}
			>
				<span class="num">{Number(d.day.slice(8))}</span>
				{#if d.dayType}
					<span class="hrs">{d.dayType === 'vacation' ? 'Vac' : d.dayType === 'sick' ? 'Sick' : 'Hol'}</span>
				{:else if d.netMinutes > 0}
					<span class="hrs">{fmtDuration(d.netMinutes).replace(' ', '')}</span>
					<span class="bal" class:pos={d.balanceMinutes >= 0} class:neg={d.balanceMinutes < 0}>
						{fmtSigned(d.balanceMinutes)}
					</span>
				{:else if d.isWorkday && d.day < data.today && d.day >= data.settings.balanceStartDay}
					<span class="bal neg">{fmtSigned(d.balanceMinutes)}</span>
				{/if}
			</a>
		{/each}
	</div>
</div>

<div class="card">
	<h2>{monthLabel(data.month)} totals</h2>
	<div class="stats">
		<div class="stat">
			<div class="k">Worked</div>
			<div class="v">{fmtDuration(data.range.netMinutes)}</div>
		</div>
		<div class="stat">
			<div class="k">Target so far</div>
			<div class="v">{fmtHM(data.range.targetToDateMinutes)}</div>
		</div>
		<div class="stat">
			<div class="k">Balance</div>
			<div class="v" class:pos={data.range.balanceMinutes >= 0} class:neg={data.range.balanceMinutes < 0}>
				{fmtSigned(data.range.balanceMinutes)}
			</div>
		</div>
		{#each Object.entries(data.range.dayTypeCounts) as [kind, count] (kind)}
			<div class="stat">
				<div class="k">{kind}</div>
				<div class="v">{count}d</div>
			</div>
		{/each}
	</div>
	<p class="small muted" style="margin:12px 0 0">Tap any day to add or correct times.</p>
</div>
