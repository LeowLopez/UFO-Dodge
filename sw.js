/*
 * Service worker: the whole game works offline.
 *
 * - Pages, scripts and styles: network first, revalidated with the server, so
 *   an online player always gets the published release. The precache answers
 *   when the network is missing or too slow.
 * - assets/ (fonts, icons): cache first.
 *
 * The cache is a snapshot of one release and is never patched at run time, so
 * offline play cannot mix files from two releases.
 */

const VERSION = 'v2.1.0';
const CACHE = `ufo-dodge-${VERSION}`;
const SLOW_NETWORK_MS = 3500;

const SHELL = [
    './',
    './index.html',
    './plane_editor.html',
    './plane-config.js',
    './manifest.webmanifest',
    './css/fonts.css',
    './css/game.css',
    './css/customize.css',
    './js/app.js',
    './js/core/constants.js',
    './js/core/game.js',
    './js/core/loop.js',
    './js/core/ship-config.js',
    './js/core/ship-params.js',
    './js/render/renderer.js',
    './js/render/shapes.js',
    './js/render/sprites.js',
    './js/platform/audio.js',
    './js/platform/device.js',
    './js/platform/pwa.js',
    './js/platform/ship-store.js',
    './js/platform/storage.js',
    './js/ui/bomb-button.js',
    './js/ui/hud.js',
    './js/ui/input.js',
    './js/ui/panel.js',
    './js/editor/customize.js',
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

/* Set when a request times out, so the rest of that page load does not wait. */
let slowNetwork = false;

async function networkFirst(request, key) {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(key);
    if (request.mode === 'navigate') slowNetwork = false;
    if (saved && slowNetwork) return saved;

    // `no-cache` asks the server again instead of trusting the browser's HTTP cache.
    const network = fetch(request, { cache: 'no-cache' });
    if (!saved) {
        return network.catch(async (error) => {
            if (request.mode === 'navigate') return cache.match('./index.html');
            throw error;
        });
    }
    let timer;
    const tooSlow = new Promise((resolve) => {
        timer = setTimeout(() => {
            slowNetwork = true;
            resolve(saved);
        }, SLOW_NETWORK_MS);
    });
    const answer = network.then((response) => (response.ok ? response : saved), () => saved);
    return Promise.race([answer, tooSlow]).finally(() => clearTimeout(timer));
}

async function cacheFirst(request, key) {
    const cache = await caches.open(CACHE);
    return (await cache.match(key)) || fetch(request);
}

/*
 * Hosts such as GitHub Pages allow files to be reused for ten minutes without
 * asking, which would pair a new page with old code. Make every load ask here.
 */
function alwaysAsk(response) {
    if (!response.ok) return response;
    const headers = new Headers(response.headers);
    headers.set('cache-control', 'no-cache');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    const key = url.origin + url.pathname;
    event.respondWith(url.pathname.includes('/assets/') ? cacheFirst(request, key) : networkFirst(request, key).then(alwaysAsk));
});
