/* Score read-outs, inventory slots and screen-reader announcements. */

const REFRESH_MS = 100;

export const speedLevel = (speed) => Math.floor((speed - 2) / 0.5) + 1;

export function createHud(doc = document) {
    const byId = (id) => doc.getElementById(id);
    const outputs = { score: byId('scoreDisplay'), speed: byId('speedDisplay'), best: byId('highDisplay') };
    const slots = { hasShield: byId('shieldSlot'), hasSpikes: byId('spikesSlot'), hasBomb: byId('bombSlot') };
    const live = byId('live');
    const shown = {};
    let lastPaint = -Infinity;

    return {
        /* DOM text is touched at most ten times a second, and only when it changes:
           rewriting it every frame forces layout work next to the animation. */
        update(state, now, force = false) {
            if (!force && now - lastPaint < REFRESH_MS) return;
            lastPaint = now;
            const next = { score: state.score, speed: speedLevel(state.speed), best: state.highScore };
            for (const [key, value] of Object.entries(next)) {
                if (shown[key] !== value) {
                    outputs[key].textContent = value;
                    shown[key] = value;
                }
            }
        },
        inventory(state) {
            for (const [key, slot] of Object.entries(slots)) slot.classList.toggle('is-empty', !state[key]);
        },
        announce(text) {
            live.textContent = text;
        }
    };
}
