import type { Settings } from '$lib/types';

declare global {
	namespace App {
		interface Locals {
			authed: boolean;
			settings: Settings;
		}
	}
}

export {};
