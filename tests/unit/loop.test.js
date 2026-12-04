import test from 'node:test';
import assert from 'node:assert/strict';
import { createStepper } from '../../js/core/loop.js';

function ticksPerSecond(refreshRate) {
    let ticks = 0;
    const stepper = createStepper(() => ticks++);
    for (let i = 0; i < refreshRate * 10; i++) {
        const alpha = stepper.advance(1000 / refreshRate);
        assert.ok(alpha >= 0 && alpha <= 1);
    }
    return ticks / 10;
}

test('game speed does not depend on the display refresh rate', () => {
    for (const rate of [30, 48, 60, 90, 120, 144]) {
        assert.ok(Math.abs(ticksPerSecond(rate) - 60) <= 0.2, `${rate} Hz`);
    }
});

test('a long stall does not fast-forward the game', () => {
    let ticks = 0;
    const stepper = createStepper(() => ticks++);
    stepper.advance(30_000);
    assert.equal(ticks, 5);
    stepper.advance(1000 / 60);
    assert.ok(ticks <= 7);
});
