import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
export default {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter(),
		// SvelteKit's own CSRF check compares Origin against an origin the Node adapter
		// guesses as https://..., which 403s every form post on a plain-HTTP LAN box.
		// hooks.server.ts does the equivalent check against the actual Host header instead.
		csrf: { trustedOrigins: ['*'] }
	}
};
