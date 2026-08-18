// Network-first: the numbers must never be stale. The cache is only a fallback
// so the app still opens when the Pi is briefly unreachable.
const CACHE = 'clockin-v2';
const SHELL = ['/', '/icons/icon-192.png', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
	event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('push', (event) => {
	let payload = { title: 'Clock In', body: '' };
	try {
		if (event.data) payload = { ...payload, ...event.data.json() };
	} catch {
		// ignore malformed payloads rather than crash the push handler
	}

	event.waitUntil(
		self.registration.showNotification(payload.title, {
			body: payload.body,
			icon: '/icons/icon-192.png',
			badge: '/icons/icon-192.png',
			tag: payload.tag,
			data: { url: payload.url ?? '/' }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const url = event.notification.data?.url ?? '/';
	event.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
			const existing = clients.find((c) => new URL(c.url).origin === self.location.origin);
			if (existing) return existing.focus();
			return self.clients.openWindow(url);
		})
	);
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;

	event.respondWith(
		fetch(request)
			.then((response) => {
				if (response.ok && new URL(request.url).origin === self.location.origin) {
					const copy = response.clone();
					caches.open(CACHE).then((c) => c.put(request, copy));
				}
				return response;
			})
			.catch(() => caches.match(request).then((hit) => hit ?? caches.match('/')))
	);
});
