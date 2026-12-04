import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createGame } from '../../js/core/game.js';
import { readShipConfig } from '../../js/core/ship-config.js';

export const configSource = readFileSync(new URL('../../plane-config.js', import.meta.url), 'utf8');

export function loadConfig(source = configSource) {
    const globals = {};
    vm.runInNewContext(source, globals);
    // Re-create in this realm so deep equality ignores the sandbox prototypes.
    return JSON.parse(JSON.stringify(globals));
}

export const ship = readShipConfig(loadConfig());

/** A game with a scripted random source. 0.99 means "nothing spawns". */
export function setup({ rng = () => 0.99, ...options } = {}) {
    const events = [];
    const game = createGame({ ship, rng, onEvent: (name, data) => events.push([name, data]), ...options });
    const run = (ticks) => {
        for (let i = 0; i < ticks; i++) game.step();
    };
    const sounds = (name) => events.filter(([type, data]) => type === 'sfx' && data === name).length;
    return { game, state: game.state, events, run, sounds };
}

export function obstacle(fields) {
    const base = { id: Math.random(), type: 'normal', x: 100, y: 100, r: 15, vx: 0, vy: 0.0001, lit: false, shots: 0, secondShotAt: 0, scored: false, dead: false, ...fields };
    return { px: base.x, py: base.y, ...base };
}
