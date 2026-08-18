<script lang="ts">
	let { form } = $props();
</script>

<h1>Clock In</h1>

<form method="POST" class="card stack">
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}
	<div>
		<label for="pin">PIN</label>
		<!-- svelte-ignore a11y_autofocus -->
		<input id="pin" name="pin" type="password" autocomplete="current-password" autofocus required />
	</div>
	<button class="btn-primary btn-block" type="submit">Unlock</button>
</form>
