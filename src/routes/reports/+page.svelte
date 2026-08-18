<script lang="ts">
	import { clock, DAY_NAMES, fmtDuration, fmtHM, fmtSigned, isoWeekday } from '$lib/time';

	let { data } = $props();

	const rows = $derived(data.range.days.filter((d) => d.netMinutes > 0 || d.dayType || d.isWorkday));
	const qs = $derived(`from=${data.from}&to=${data.to}`);
</script>

<h1>Reports</h1>

<div class="card">
	<form method="GET" class="stack">
		<div class="row">
			<div class="field">
				<label for="from">From</label>
				<input id="from" type="date" name="from" value={data.from} />
			</div>
			<div class="field">
				<label for="to">To</label>
				<input id="to" type="date" name="to" value={data.to} />
			</div>
		</div>
		<div class="row wrap">
			<button class="btn-primary grow" type="submit">Show</button>
			<a class="btn btn-sm" href="/reports?range=week">Week</a>
			<a class="btn btn-sm" href="/reports?range=month">Month</a>
			<a class="btn btn-sm" href="/reports?range=year">Year</a>
		</div>
	</form>
</div>

<div class="card">
	<div class="stats">
		<div class="stat">
			<div class="k">Worked</div>
			<div class="v">{fmtDuration(data.range.netMinutes)}</div>
		</div>
		<div class="stat">
			<div class="k">Breaks</div>
			<div class="v">{fmtDuration(data.range.breakMinutes)}</div>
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
		<div class="stat">
			<div class="k">All-time</div>
			<div class="v" class:pos={data.balance >= 0} class:neg={data.balance < 0}>{fmtSigned(data.balance)}</div>
		</div>
		{#each Object.entries(data.range.dayTypeCounts) as [kind, count] (kind)}
			<div class="stat">
				<div class="k">{kind}</div>
				<div class="v">{count}d</div>
			</div>
		{/each}
	</div>

	<div class="row wrap" style="margin-top:14px">
		<a class="btn btn-sm" href="/reports/export?{qs}" download>Download CSV</a>
		<a class="btn btn-sm" href="/reports/print?{qs}">Printable timesheet</a>
	</div>
</div>

<div class="card">
	<h2>Days</h2>
	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th>Day</th>
					<th>Times</th>
					<th class="num">Worked</th>
					<th class="num">±</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as d (d.day)}
					<tr>
						<td>
							<a href="/day/{d.day}" style="text-decoration:none">
								{DAY_NAMES[isoWeekday(d.day) - 1]} {Number(d.day.slice(8))}.
							</a>
							{#if d.dayType}<span class="badge {d.dayType}">{d.dayType}</span>{/if}
						</td>
						<td>
							{#if d.firstStart}
								{clock(d.firstStart)}–{d.lastEnd ? clock(d.lastEnd) : d.running ? '…' : '?'}
								{#if d.breakMinutes + d.autoBreakMinutes}
									<span class="small muted" style="display:block">
										{d.breakMinutes + d.autoBreakMinutes}m break
									</span>
								{/if}
							{:else}
								–
							{/if}
						</td>
						<td class="num">{d.netMinutes ? fmtHM(d.netMinutes) : '–'}</td>
						<td class="num" class:pos={d.balanceMinutes >= 0} class:neg={d.balanceMinutes < 0}>
							{fmtSigned(d.balanceMinutes)}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
