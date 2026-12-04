/*
 * Steering. On touch screens the whole stage is the controller:
 *   tap        nudge the ship toward that side (the original control)
 *   hold       keep moving toward that side
 *   drag       the ship follows the finger, from anywhere on the stage
 * The newest finger wins, so two thumbs can alternate.
 */

import { WIDTH } from '../core/constants.js';

const DRAG_THRESHOLD = 8; // CSS pixels
const DRAG_GAIN = 1.25;

const STEER_KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const INTERACTIVE = 'button, a, input, select, textarea, summary, dialog';

export function bindInput({ stage, canvas, game, onGesture, onTogglePause, isBlocked }) {
    const pointers = new Map(); // insertion order: the last entry is steering
    const keys = new Map();

    const newest = (map) => [...map.entries()].at(-1);

    stage.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || event.target.closest('button, a')) return;
        event.preventDefault();
        onGesture();
        const rect = canvas.getBoundingClientRect();
        const side = event.clientX < rect.left + rect.width / 2 ? -1 : 1;
        const before = game.state.plane.targetX;
        const nudged = game.press(side);
        if (game.state.phase !== 'playing' || game.state.paused) return;
        stage.setPointerCapture?.(event.pointerId);
        pointers.set(event.pointerId, {
            side,
            // A tap that restarted the mission did not nudge: drag from the new ship.
            anchor: nudged ? before : game.state.plane.targetX,
            startX: event.clientX,
            lastX: event.clientX,
            dragging: false,
            unitsPerPixel: WIDTH / rect.width * DRAG_GAIN
        });
    });

    stage.addEventListener('pointermove', (event) => {
        const pointer = pointers.get(event.pointerId);
        if (!pointer) return;
        const previousX = pointer.lastX;
        pointer.lastX = event.clientX;
        if (newest(pointers)[0] !== event.pointerId) return;

        if (pointer.dragging) {
            // Incremental, so reversing at a screen edge responds immediately.
            game.dragTo(game.state.plane.targetX + (event.clientX - previousX) * pointer.unitsPerPixel);
        } else if (Math.abs(event.clientX - pointer.startX) > DRAG_THRESHOLD) {
            pointer.dragging = true;
            // Measured from before the tap nudge, which a drag supersedes.
            game.dragTo(pointer.anchor + (event.clientX - pointer.startX) * pointer.unitsPerPixel);
        }
    });

    function endPointer(event) {
        if (!pointers.has(event.pointerId)) return;
        const wasSteering = newest(pointers)[0] === event.pointerId;
        pointers.delete(event.pointerId);
        if (!wasSteering) return;
        game.release();
        const previous = newest(pointers)?.[1];
        if (previous && !previous.dragging) game.hold(previous.side);
    }

    stage.addEventListener('pointerup', (event) => {
        onGesture(); // some browsers only unlock audio on release
        endPointer(event);
    });
    stage.addEventListener('pointercancel', endPointer);
    stage.addEventListener('lostpointercapture', endPointer);
    // A long press must not open the context menu in the middle of a mission.
    stage.addEventListener('contextmenu', (event) => event.preventDefault());

    document.addEventListener('keydown', (event) => {
        if (isBlocked() || event.ctrlKey || event.metaKey || event.altKey) return;
        const onControl = event.target.closest?.(INTERACTIVE);
        const direction = STEER_KEYS[event.code];
        if (direction) {
            event.preventDefault();
            if (event.repeat) return;
            onGesture();
            keys.set(event.code, direction);
            game.press(direction);
        } else if (event.code === 'KeyP' || event.code === 'Escape') {
            if (!event.repeat) onTogglePause();
        } else if (event.code === 'KeyB' || (event.code === 'Space' && !onControl)) {
            event.preventDefault();
            game.useBomb();
        } else if (event.code === 'Enter' && !onControl) {
            onGesture();
            game.start();
        }
    });

    document.addEventListener('keyup', (event) => {
        if (!keys.delete(event.code)) return;
        game.release();
        const previous = newest(keys)?.[1];
        if (previous) game.hold(previous);
    });

    function releaseAll() {
        pointers.clear();
        keys.clear();
        game.release();
    }

    window.addEventListener('blur', releaseAll);

    return { releaseAll };
}
