<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { onMount } from 'svelte';

	let { data, children } = $props();

	onMount(() => {
		// iOS only allows service workers over HTTPS (or localhost). On a plain-HTTP
		// LAN setup the app still installs to the home screen, just without offline cache.
		if ('serviceWorker' in navigator && window.isSecureContext) {
			navigator.serviceWorker.register('/sw.js').catch(() => {});
		}
	});

	const tabs = [
		{ href: '/', label: 'Today', icon: 'clock' },
		{ href: '/calendar', label: 'Calendar', icon: 'calendar' },
		{ href: '/reports', label: 'Reports', icon: 'chart' },
		{ href: '/settings', label: 'Settings', icon: 'gear' }
	];

	const showNav = $derived(!['/login', '/setup'].some((p) => page.url.pathname.startsWith(p)));

	function active(href: string) {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}
</script>

<svelte:head><title>{data.title}</title></svelte:head>

<div class="app">
	{@render children()}
</div>

{#if showNav}
	<nav class="nav">
		{#each tabs as tab (tab.href)}
			<a href={tab.href} class:active={active(tab.href)} data-sveltekit-noscroll>
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
					stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					{#if tab.icon === 'clock'}
						<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
					{:else if tab.icon === 'calendar'}
						<rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" />
					{:else if tab.icon === 'chart'}
						<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
					{:else}
						<circle cx="12" cy="12" r="3" />
						<path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H1a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 2.6 7a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H7a1.7 1.7 0 0 0 1-1.5V1a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V7a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
					{/if}
				</svg>
				{tab.label}
			</a>
		{/each}
	</nav>
{/if}
