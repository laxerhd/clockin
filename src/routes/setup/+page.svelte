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
		<label for="weeklyTarget">Target hours per week</label>
		<input id="weeklyTarget" name="weeklyTarget" value="40:00" inputmode="text" />
	</div>
	<p class="muted small" style="margin:0">
		Spread freely across the week by default — no fixed workdays. Switch to a fixed daily target anytime in
		Settings.
	</p>
	<button class="btn-primary btn-block" type="submit">Start tracking</button>
</form>
