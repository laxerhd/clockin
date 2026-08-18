<script lang="ts">
	let { form } = $props();
</script>

<h1>Set up Clock In</h1>

<form method="POST" class="card stack">
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}
	<p class="muted small" style="margin:0">
		Pick a PIN or password. You will stay signed in on this device for a year.
	</p>
	<div>
		<label for="pin">PIN or password</label>
		<input id="pin" name="pin" type="password" inputmode="text" autocomplete="new-password" required />
	</div>
	<div>
		<label for="confirm">Repeat it</label>
		<input id="confirm" name="confirm" type="password" autocomplete="new-password" required />
	</div>
	<div>
		<label for="dailyTarget">Target hours per workday</label>
		<input id="dailyTarget" name="dailyTarget" value="8:00" inputmode="text" />
	</div>
	<button class="btn-primary btn-block" type="submit">Start tracking</button>
</form>
