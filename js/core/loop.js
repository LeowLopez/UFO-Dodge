/*
 * Fixed-timestep accumulator.
 *
 * Phones change refresh rate on the fly (60/90/120 Hz, battery saver, "adaptive"
 * panels that speed up while a finger is on the glass). The simulation therefore
 * advances in constant 60 Hz ticks, and the renderer interpolates between the
 * last two ticks using the returned alpha.
 */

import { TICK_MS } from './constants.js';

export function createStepper(step, { tickMs = TICK_MS, maxSteps = 5, maxElapsed = 250 } = {}) {
    let accumulator = 0;

    return {
        advance(elapsed) {
            accumulator += Math.min(Math.max(elapsed, 0), maxElapsed);
            let steps = 0;
            while (accumulator >= tickMs - 1e-6 && steps < maxSteps) {
                step();
                accumulator -= tickMs;
                steps++;
            }
            // A device too slow to catch up slows the game down instead of spiralling.
            if (steps === maxSteps) accumulator = Math.min(accumulator, tickMs);
            return Math.min(Math.max(accumulator / tickMs, 0), 1);
        },
        reset() {
            accumulator = 0;
        }
    };
}
