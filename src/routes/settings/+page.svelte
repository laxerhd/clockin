<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { DAY_NAMES, fmtHM } from '$lib/time';

	let { data, form } = $props();

	// Inputs here are pre-filled with value={...}, not bind:value, so the default
	// use:enhance behavior (form.reset() on success) would blank them back to their
	// initial HTML state instead of the just-saved values — keep them as-is.
	const keepValues = () => async ({ update }: { update: (opts?: { reset?: boolean }) => Promise<void> }) =>
		update({ reset: false });

	// svelte-ignore state_referenced_locally -- intentional: seeds the radio group once, then the user owns it
	let targetMode = $state(data.settings.targetMode);

	const ruleRows = $derived([
		...data.rules.map((r) => ({ after: fmtHM(r.afterMinutes), deduct: fmtHM(r.deductMinutes) })),
		{ after: '', deduct: '' }
	]);

	const shortcutUrl = $derived(`${data.origin}/api/clock?action=toggle&token=${data.token}&format=text`);

	let copied = $state(false);
	async function copy() {
		await navigator.clipboard?.writeText(shortcutUrl);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}

	// --- Push notifications ---------------------------------------------------
	let pushSupported = $state(false);
	let isStandalone = $state(false);
	let subscribed = $state(false);
	let pushBusy = $state(false);
	let pushMsg = $state('');

	onMount(async () => {
		pushSupported = 'serviceWorker' in navigator && 'PushManager' in window;
		isStandalone =
			window.matchMedia('(display-mode: standalone)').matches ||
			(navigator as { standalone?: boolean }).standalone === true;
		if (pushSupported) {
			const reg = await navigator.serviceWorker.ready;
			subscribed = !!(await reg.pushManager.getSubscription());
		}
	});

	function urlBase64ToUint8Array(base64: string) {
		const padding = '='.repeat((4 - (base64.length % 4)) % 4);
		const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
		return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
	}

	async function enableNotifications() {
		pushBusy = true;
		pushMsg = '';
		try {
			if ((await Notification.requestPermission()) !== 'granted') {
				pushMsg = 'Permission denied — check your iOS notification settings for this app.';
				return;
			}
			const reg = await navigator.serviceWorker.ready;
			const sub = await reg.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: urlBase64ToUint8Array(data.vapidPublicKey)
			});
			await fetch('/api/push/subscribe', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(sub)
			});
			subscribed = true;
			pushMsg = 'Notifications enabled.';
		} catch {
			pushMsg = 'Could not enable notifications.';
		} finally {
			pushBusy = false;
		}
	}

	async function disableNotifications() {
		pushBusy = true;
		try {
			const reg = await navigator.serviceWorker.ready;
			const sub = await reg.pushManager.getSubscription();
			if (sub) {
				await fetch('/api/push/unsubscribe', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ endpoint: sub.endpoint })
				});
				await sub.unsubscribe();
			}
			subscribed = false;
			pushMsg = 'Notifications disabled.';
		} finally {
			pushBusy = false;
		}
	}

	async function sendTestNotification() {
		pushBusy = true;
		pushMsg = '';
		try {
			const res = await fetch('/api/push/test', { method: 'POST' });
			const body = await res.json();
			pushMsg = res.ok ? 'Sent — check your lock screen.' : (body.error ?? 'Failed to send.');
		} finally {
			pushBusy = false;
		}
	}
</script>

<h1>Settings</h1>

{#if form?.error}<div class="flash error">{form.error}</div>{/if}
{#if form?.ok}<div class="flash ok">{form.ok}</div>{/if}

<div class="card">
	<h2>Work schedule</h2>
	<form method="POST" action="?/general" use:enhance={keepValues} class="stack">
		<div>
			<label for="title">App title</label>
			<input id="title" name="title" value={data.settings.title} />
		</div>
		<fieldset>
			<legend>Target</legend>
			<div class="row wrap">
				<label class="row" style="margin:0; gap:6px">
					<input type="radio" name="targetMode" value="weekly" bind:group={targetMode} />
					Weekly total, any days
				</label>
				<label class="row" style="margin:0; gap:6px">
					<input type="radio" name="targetMode" value="daily" bind:group={targetMode} />
					Daily target on fixed workdays
				</label>
			</div>
		</fieldset>
		{#if targetMode === 'weekly'}
			<div>
				<label for="weeklyTarget">Target per week (hours:minutes, not a clock time)</label>
				<input id="weeklyTarget" name="weeklyTarget" value={fmtHM(data.settings.weeklyTargetMinutes)}
					placeholder="e.g. 40:00 for 40 hours" />
			</div>
			<p class="small muted" style="margin:0">
				Spread it across the week however you like — no day is fixed as a workday. Vacation, sick and
				holiday days each credit 1/7 of this.
			</p>
		{:else}
			<div>
				<label for="dailyTarget">Target per workday</label>
				<input id="dailyTarget" name="dailyTarget" type="time" value={fmtHM(data.settings.dailyTargetMinutes)} />
			</div>
			<fieldset>
				<legend>Workdays</legend>
				<div class="row wrap">
					{#each DAY_NAMES as name, i (name)}
						<label class="row" style="margin:0; gap:6px">
							<input type="checkbox" name="workdays" value={i + 1}
								checked={data.settings.workdays.includes(i + 1)} />
							{name}
						</label>
					{/each}
				</div>
			</fieldset>
		{/if}
		<label class="row" style="gap:8px">
			<input type="checkbox" name="autoBreak" checked={data.settings.autoBreakEnabled} />
			Apply automatic break rules
		</label>
		<div class="row">
			<div class="field">
				<label for="balanceStartDay">Count overtime from</label>
				<input id="balanceStartDay" type="date" name="balanceStartDay" value={data.settings.balanceStartDay} />
			</div>
			<div class="field">
				<label for="openingBalance">Starting balance (hours:minutes, can be negative)</label>
				<input id="openingBalance" name="openingBalance"
					value={(data.settings.openingBalanceMinutes < 0 ? '-' : '') + fmtHM(data.settings.openingBalanceMinutes)}
					placeholder="e.g. -3:30" />
			</div>
		</div>
		<button class="btn-primary btn-block" type="submit">Save</button>
	</form>
</div>

<div class="card">
	<h2>Break rules</h2>
	<p class="small muted" style="margin-top:0">
		After the given amount of time at work, this much break is deducted — minus any break you already
		tracked with the pause button. The longest matching rule wins. Leave a row empty to drop it.
	</p>
	<form method="POST" action="?/rules" use:enhance={keepValues} class="stack">
		{#each ruleRows as row, i (i)}
			<div class="row">
				<div class="field">
					<label for="after-{i}">After working</label>
					<input id="after-{i}" name="after" type="time" value={row.after} />
				</div>
				<div class="field">
					<label for="deduct-{i}">Deduct</label>
					<input id="deduct-{i}" name="deduct" type="time" value={row.deduct} />
				</div>
			</div>
		{/each}
		<button class="btn-primary btn-block" type="submit">Save rules</button>
	</form>
</div>

<div class="card">
	<h2>Phone shortcut</h2>
	<p class="small muted" style="margin-top:0">
		Open this URL from an iOS Shortcut, a widget or an NFC tag to toggle the clock without opening the app.
		Swap <code>action=toggle</code> for <code>in</code>, <code>out</code>, <code>break-toggle</code> or
		<code>status</code>.
	</p>
	<input readonly value={shortcutUrl} onclick={(e) => e.currentTarget.select()} />
	<div class="row wrap" style="margin-top:10px">
		<button class="btn-sm" type="button" onclick={copy}>{copied ? 'Copied' : 'Copy URL'}</button>
		<form method="POST" action="?/rotate" use:enhance>
			<button class="btn-sm btn-danger" type="submit">Replace token</button>
		</form>
	</div>
</div>

<div class="card">
	<h2>Notifications</h2>
	{#if !pushSupported}
		<p class="small muted" style="margin-top:0">Your browser doesn't support push notifications.</p>
	{:else if !isStandalone}
		<p class="small muted" style="margin-top:0">
			Open this app from its <strong>Home Screen icon</strong> (not a regular Safari tab) to turn on
			notifications — iOS only grants that permission to installed apps.
		</p>
	{:else}
		<div class="row wrap">
			{#if subscribed}
				<button class="btn-sm btn-danger" type="button" onclick={disableNotifications} disabled={pushBusy}>
					Disable notifications
				</button>
				<button class="btn-sm" type="button" onclick={sendTestNotification} disabled={pushBusy}>
					Send test notification
				</button>
			{:else}
				<button class="btn-sm btn-primary" type="button" onclick={enableNotifications} disabled={pushBusy}>
					Enable notifications
				</button>
			{/if}
		</div>
		{#if pushMsg}<p class="small muted" style="margin:8px 0 0">{pushMsg}</p>{/if}
	{/if}

	<form method="POST" action="?/notifications" use:enhance={keepValues} class="stack" style="margin-top:14px">
		<label class="row" style="gap:8px">
			<input type="checkbox" name="pushConfirm" checked={data.settings.pushConfirmEnabled} />
			Notify me when I clock in or out
		</label>
		<label class="row" style="gap:8px">
			<input type="checkbox" name="pushReminder" checked={data.settings.pushReminderEnabled} />
			Remind me if I'm still clocked in
		</label>
		<div class="row">
			<div class="field">
				<label for="reminderAfter">First reminder after</label>
				<input
					id="reminderAfter"
					name="reminderAfter"
					type="time"
					value={fmtHM(data.settings.pushReminderAfterMinutes)}
				/>
			</div>
			<div class="field">
				<label for="reminderRepeat">Then repeat every (00:00 = off)</label>
				<input
					id="reminderRepeat"
					name="reminderRepeat"
					type="time"
					value={fmtHM(data.settings.pushReminderRepeatMinutes)}
				/>
			</div>
		</div>
		<button class="btn-primary btn-block" type="submit">Save</button>
	</form>
</div>

<div class="card">
	<h2>Change PIN</h2>
	<form method="POST" action="?/pin" use:enhance class="stack">
		<div>
			<label for="pin">New PIN</label>
			<input id="pin" name="pin" type="password" autocomplete="new-password" />
		</div>
		<div>
			<label for="confirm">Repeat</label>
			<input id="confirm" name="confirm" type="password" autocomplete="new-password" />
		</div>
		<button class="btn-block" type="submit">Change PIN</button>
	</form>
</div>

<div class="card">
	<h2>Data</h2>
	<div class="row wrap">
		<a class="btn btn-sm" href="/settings/backup" download>Download backup</a>
		<form method="POST" action="/logout">
			<button class="btn-sm btn-danger" type="submit">Sign out</button>
		</form>
	</div>
	<p class="small muted" style="margin-bottom:0">
		The backup is the full SQLite database. Copy it somewhere safe now and then — SD cards die.
	</p>
</div>
