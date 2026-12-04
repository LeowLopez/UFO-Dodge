/* Composition root: builds the pieces and connects the game to the page. */

import { WIDTH } from './core/constants.js';
import { createGame, logicalHeight } from './core/game.js';
import { createStepper } from './core/loop.js';
import { readShipConfig } from './core/ship-config.js';
import { resolveShipConfig } from './core/ship-params.js';
import { createAudio } from './platform/audio.js';
import { createWakeLock, fullscreenSupported, isFullscreen, isStandalone, isTouchDevice, toggleFullscreen, vibrate } from './platform/device.js';
import { registerServiceWorker, setupInstall } from './platform/pwa.js';
import { readSavedShip } from './platform/ship-store.js';
import { KEYS, readNumber, write } from './platform/storage.js';
import { createRenderer } from './render/renderer.js';
import { createBombButton } from './ui/bomb-button.js';
import { createHud } from './ui/hud.js';
import { bindInput } from './ui/input.js';
import { createPanel } from './ui/panel.js';

const MAX_UPSCALE = 1.4;
const HAPTICS = { die: [60, 40, 120], shieldHit: 40, bombUse: 80 };

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const canvas = $('game');
const pauseButton = $('pauseBtn');
const soundButton = $('soundBtn');
const resumeButton = $('resumeBtn');
const installChip = $('installChip');
const fullscreenButton = $('fsBtn');
const updateBar = $('updateBar');

const savedShip = readSavedShip();
const ship = readShipConfig(resolveShipConfig(globalThis, savedShip));
const touchScreen = isTouchDevice();
const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let soundOn = readNumber(KEYS.sound, 1) !== 0;
const audio = createAudio({ enabled: soundOn });
const wakeLock = createWakeLock();
const hud = createHud();
const game = createGame({ ship, highScore: readNumber(KEYS.highScore, 0), onEvent });
const renderer = createRenderer(canvas, ship, { touch: touchScreen, reducedMotion });
const stepper = createStepper(game.step);
const bomb = createBombButton($('bombBtn'), { onUse: () => game.useBomb(), onGesture: audio.unlock });

let needsPaint = true;
let lastFrame = null;

function syncActivity() {
    const { phase, paused, hasBomb } = game.state;
    const active = phase === 'playing' && !paused;
    audio.setThruster(active);
    wakeLock.set(active);
    bomb.show(hasTouch && active && hasBomb);
    resumeButton.hidden = !paused;
    pauseButton.disabled = phase !== 'playing';
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    document.body.dataset.phase = phase;
    document.body.dataset.active = String(active);
    needsPaint = true;
}

function onEvent(name, data) {
    if (name === 'sfx') {
        audio.play(data);
        if (HAPTICS[data]) vibrate(HAPTICS[data]);
    } else if (name === 'announce') {
        hud.announce(data);
    } else if (name === 'highscore') {
        write(KEYS.highScore, data);
    } else {
        // 'phase', 'pause' and 'inventory' all change what the chrome should show.
        queueMicrotask(() => {
            hud.inventory(game.state);
            hud.update(game.state, performance.now(), true);
            syncActivity();
        });
    }
}

function togglePause() {
    game.setPaused(!game.state.paused);
}

const panel = createPanel({
    guide: $('guide'),
    sidebar: $('sidebar'),
    dialog: $('menu'),
    openButton: $('menuBtn'),
    onOpen: () => game.setPaused(true)
});

const input = bindInput({
    stage,
    canvas,
    game,
    onGesture: audio.unlock,
    onTogglePause: togglePause,
    isBlocked: () => panel.isOpen
});

/* ── Layout ── */

function layout() {
    const area = stage.getBoundingClientRect();
    if (!area.width || !area.height) return;
    const height = logicalHeight(area.width, area.height);
    const fit = Math.min(area.width / WIDTH, area.height / height, MAX_UPSCALE);
    const cssWidth = Math.floor(WIDTH * fit);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${Math.floor(height * fit)}px`;
    // Rotating the phone mid-mission changes the playfield: give the pilot a moment.
    if (Math.abs(height - game.state.height) > 120) game.setPaused(true);
    game.resize(height);
    renderer.resize(height, cssWidth, window.devicePixelRatio || 1);
    bomb.reposition();
    needsPaint = true;
}

new ResizeObserver(layout).observe(stage);
window.addEventListener('resize', () => bomb.reposition());
layout();

/* ── Controls ── */

// A clicked button must not keep focus, or the next Space would press it again
// instead of dropping the bomb. Keyboard activation (detail 0) keeps focus.
document.querySelector('.hud-actions').addEventListener('click', (event) => {
    if (event.detail > 0) event.target.closest('button')?.blur();
});

pauseButton.addEventListener('click', () => {
    audio.unlock();
    togglePause();
});
resumeButton.addEventListener('click', () => {
    audio.unlock();
    game.setPaused(false);
});

function showSound() {
    soundButton.classList.toggle('muted', !soundOn);
    soundButton.setAttribute('aria-pressed', String(!soundOn));
}

soundButton.addEventListener('click', () => {
    soundOn = !soundOn;
    write(KEYS.sound, soundOn ? 1 : 0);
    audio.setEnabled(soundOn);
    showSound();
});

fullscreenButton.hidden = !fullscreenSupported() || isStandalone();
fullscreenButton.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
    fullscreenButton.textContent = isFullscreen() ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
});

setupInstall({ buttons: [$('installBtn'), installChip], appleHint: $('appleHint') });
registerServiceWorker({ bar: updateBar, button: $('updateBtn') });

/* The ship may have been edited while this page waited in history or in another tab. */
function applyEditedShip() {
    if (readSavedShip() !== savedShip) location.reload();
}

window.addEventListener('pageshow', (event) => {
    if (event.persisted) applyEditedShip();
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        input.releaseAll();
        game.setPaused(true);
        audio.suspend();
    } else {
        if (game.state.phase !== 'playing') applyEditedShip(); // never mid-mission
        lastFrame = null;
        stepper.reset();
        audio.resume();
        wakeLock.refresh();
        needsPaint = true;
    }
});

/* ── Frame loop ── */

function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = lastFrame === null ? 0 : now - lastFrame;
    lastFrame = now;
    const alpha = stepper.advance(elapsed);
    if (game.state.paused && !needsPaint) return; // a frozen frame costs no battery
    renderer.draw(game.state, alpha, game.canRestart());
    hud.update(game.state, now);
    needsPaint = false;
}

/* Canvas text never waits for a web font, and its bitmaps are cached: ask for
   every face the playfield uses, then rebuild. */
Promise.all(["900 32px 'Orbitron'", "700 20px 'Orbitron'", "400 17px 'Share Tech Mono'"].map((font) => document.fonts.load(font)))
    .catch(() => {})
    .then(() => {
        renderer.invalidate();
        needsPaint = true;
        (window.requestIdleCallback || setTimeout)(() => renderer.prewarm());
    });

showSound();
hud.inventory(game.state);
hud.update(game.state, 0, true);
syncActivity();
requestAnimationFrame(frame);

// Handle for the automated tests; only on a local server and only on request.
if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('debug')) {
    window.ufoDebug = { game, renderer, ship };
}
