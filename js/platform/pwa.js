/* Service worker registration, update notice and install affordances. */

import { isStandalone } from './device.js';

const isAppleMobile = () =>
    /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function setupInstall({ buttons, appleHint }) {
    let deferred = null;
    const show = (visible) => buttons.forEach((b) => { b.hidden = !visible; });

    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        deferred = event;
        show(true);
    });
    window.addEventListener('appinstalled', () => {
        deferred = null;
        show(false);
        appleHint.hidden = true;
    });
    for (const button of buttons) {
        button.addEventListener('click', async () => {
            if (!deferred) return;
            const prompt = deferred;
            deferred = null;
            show(false);
            await prompt.prompt();
        });
    }
    appleHint.hidden = !(isAppleMobile() && !isStandalone());
}

export function registerServiceWorker({ bar, button }) {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    let waiting = null;
    let reloading = false;

    function offer(worker) {
        waiting = worker;
        bar.hidden = false;
    }

    navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url))
        .then((registration) => {
            if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
            registration.addEventListener('updatefound', () => {
                const worker = registration.installing;
                worker.addEventListener('statechange', () => {
                    if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
                });
            });
        })
        .catch(() => { /* the game works online without it */ });

    button.addEventListener('click', () => {
        reloading = true;
        waiting?.postMessage({ type: 'SKIP_WAITING' });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloading) location.reload();
    });
}
