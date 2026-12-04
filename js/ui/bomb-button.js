/* Floating bomb trigger: tap to detonate, drag to park it where your thumb likes. */

import { KEYS, readNumber, write } from '../platform/storage.js';

const DRAG_THRESHOLD = 8;
const EDGE = 4;

export function createBombButton(button, { onUse, onGesture }) {
    let x = readNumber(KEYS.bombX, null);
    let y = readNumber(KEYS.bombY, null);
    let drag = null;

    function place(nextX, nextY) {
        const size = button.offsetWidth;
        if (!size) return; // hidden: positioned when shown
        const px = Math.max(EDGE, Math.min(window.innerWidth - size - EDGE, nextX ?? window.innerWidth - size - 16));
        const py = Math.max(EDGE, Math.min(window.innerHeight - size - EDGE, nextY ?? window.innerHeight - size - 64));
        button.style.transform = `translate3d(${px}px, ${py}px, 0)`;
        return { px, py };
    }

    button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        onGesture();
        button.setPointerCapture(event.pointerId);
        const at = place(x, y);
        drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, fromX: at.px, fromY: at.py, moved: false };
    });

    button.addEventListener('pointermove', (event) => {
        if (drag?.id !== event.pointerId) return;
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        drag.moved ||= Math.hypot(dx, dy) > DRAG_THRESHOLD;
        if (!drag.moved) return;
        const at = place(drag.fromX + dx, drag.fromY + dy);
        x = at.px;
        y = at.py;
    });

    button.addEventListener('pointerup', (event) => {
        if (drag?.id !== event.pointerId) return;
        if (drag.moved) {
            write(KEYS.bombX, x);
            write(KEYS.bombY, y);
        } else {
            onUse();
        }
        drag = null;
    });

    button.addEventListener('pointercancel', () => { drag = null; });
    // Keyboard and switch access arrive as a click without pointer detail.
    button.addEventListener('click', (event) => {
        if (event.detail === 0) onUse();
    });

    return {
        show(visible) {
            if (button.hidden === !visible) return;
            button.hidden = !visible;
            if (visible) place(x, y);
            else drag = null;
        },
        reposition() {
            if (!button.hidden) place(x, y);
        }
    };
}
