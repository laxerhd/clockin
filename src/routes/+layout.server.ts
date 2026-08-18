import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => ({
	title: locals.settings.title,
	path: url.pathname
});
