/* Optional device features. Every one of them degrades to "nothing happens". */

export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches;

export const isStandalone = () =>
    matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;

export function vibrate(pattern) {
    // Browsers reject vibration before the first user interaction.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    navigator.vibrate?.(pattern);
}

/** Keeps the screen from dimming or locking while a mission is running. */
export function createWakeLock() {
    let sentinel = null;
    let wanted = false;
    let pending = false;

    async function sync() {
        if (!('wakeLock' in navigator) || pending) return;
        pending = true;
        try {
            if (wanted && !sentinel && document.visibilityState === 'visible') {
                sentinel = await navigator.wakeLock.request('screen');
                sentinel.addEventListener('release', () => { sentinel = null; });
            } else if (!wanted && sentinel) {
                await sentinel.release();
                sentinel = null;
            }
        } catch {
            sentinel = null; // refused, e.g. low battery
        } finally {
            pending = false;
        }
        if (sentinel && !wanted) sync();
    }

    return {
        set(active) {
            wanted = active;
            sync();
        },
        refresh: sync
    };
}

export function fullscreenSupported() {
    const root = document.documentElement;
    return Boolean(root.requestFullscreen || root.webkitRequestFullscreen);
}

export const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);

export function toggleFullscreen() {
    const root = document.documentElement;
    const action = isFullscreen()
        ? (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)
        : (root.requestFullscreen || root.webkitRequestFullscreen)?.call(root);
    action?.catch?.(() => {});
}
