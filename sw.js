/*
 * Service worker: the whole game works offline.
 *
 * - Pages and plane-config.js: network first, so a new ship or release shows up
 *   as soon as the player is online.
 * - Everything else: cache first; the cache name changes on every release.
 */

const VERSION = 'v2.0.0';
const CACHE = `ufo-dodge-${VERSION}`;

const SHELL = [
    './',
    './index.html',
    './plane_editor.html',
    './plane-config.js',
    './manifest.webmanifest',
    './css/fonts.css',
    './css/styles.css',
    './css/editor.css',
    './js/main.js',
    './js/core/constants.js',
    './js/core/game.js',
    './js/core/loop.js',
    './js/core/ship-config.js',
    './js/render/renderer.js',
    './js/render/shapes.js',
    './js/render/sprites.js',
    './js/platform/audio.js',
    './js/platform/device.js',
    './js/platform/pwa.js',
    './js/platform/storage.js',
    './js/ui/bomb-button.js',
    './js/ui/hud.js',
    './js/ui/input.js',
    './js/ui/panel.js',
    './js/editor/config-file.js',
    './js/editor/editor.js',
    './assets/fonts/orbitron-latin-400-normal.woff2',
    './assets/fonts/orbitron-latin-700-normal.woff2',
    './assets/fonts/orbitron-latin-900-normal.woff2',
    './assets/fonts/share-tech-mono-latin-400-normal.woff2',
    './assets/icons/icon.svg',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/icon-maskable-512.png',
    './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
    // `reload` bypasses the HTTP cache, so a release never installs stale files.
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith('ufo-dodge-') && k !== CACHE).map((k) => caches.delete(k)));
        await self.clients.claim();
    })());
});

self.addEventListener('message', (event) => {
    if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirst(request, key) {
    const cache = await caches.open(CACHE);
    try {
        const fresh = await fetch(request);
        if (fresh.ok) cache.put(key, fresh.clone());
        return fresh;
    } catch {
        return (await cache.match(key)) || cache.match('./index.html');
    }
}

async function cacheFirst(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') cache.put(request, response.clone());
    return response;
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    const changesOften = request.mode === 'navigate' || url.pathname.endsWith('/plane-config.js');
    event.respondWith(changesOften ? networkFirst(request, url.origin + url.pathname) : cacheFirst(request));
});
