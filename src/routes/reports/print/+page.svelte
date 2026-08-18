<script lang="ts">
	import { clock, DAY_NAMES, fmtHM, fmtSigned, isoWeekday } from '$lib/time';

	let { data } = $props();
	const rows = $derived(data.range.days.filter((d) => d.netMinutes > 0 || d.dayType));
</script>

<div class="no-print row" style="margin-bottom:12px">
	<a class="btn btn-sm" href="/reports?from={data.from}&to={data.to}">‹ Back</a>
	<button class="btn-sm btn-primary" onclick={() => window.print()}>Print / save as PDF</button>
</div>

<div class="card">
	<h1 style="margin-top:0">Timesheet</h1>
	<p class="muted small">{data.from} – {data.to}</p>

	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th>Date</th>
					<th>Type</th>
					<th>In</th>
					<th>Out</th>
					<th class="num">Break</th>
					<th class="num">Worked</th>
					<th class="num">±</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as d (d.day)}
					<tr>
						<td>{DAY_NAMES[isoWeekday(d.day) - 1]} {d.day}</td>
						<td>{d.dayType ?? ''}</td>
						<td>{d.firstStart ? clock(d.firstStart) : ''}</td>
						<td>{d.lastEnd ? clock(d.lastEnd) : ''}</td>
						<td class="num">{fmtHM(d.breakMinutes + d.autoBreakMinutes)}</td>
						<td class="num">{fmtHM(d.netMinutes)}</td>
						<td class="num">{fmtSigned(d.balanceMinutes)}</td>
					</tr>
				{/each}
			</tbody>
			<tfoot>
				<tr>
					<th colspan="4">Total</th>
					<th class="num">{fmtHM(data.range.breakMinutes)}</th>
					<th class="num">{fmtHM(data.range.netMinutes)}</th>
					<th class="num">{fmtSigned(data.range.balanceMinutes)}</th>
				</tr>
			</tfoot>
		</table>
	</div>

	<p class="small muted" style="margin-top:20px">
		Target for this period: {fmtHM(data.range.targetMinutes)} ·
		Balance: {fmtSigned(data.range.balanceMinutes)}
	</p>

	<div style="margin-top:44px; display:flex; gap:40px">
		<div style="flex:1; border-top:1px solid var(--border); padding-top:6px" class="small muted">Employee</div>
		<div style="flex:1; border-top:1px solid var(--border); padding-top:6px" class="small muted">Date / signature</div>
	</div>
</div>
