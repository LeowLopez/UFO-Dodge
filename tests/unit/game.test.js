import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLD_DELAY_TICKS, MAX_HEIGHT, MIN_HEIGHT, RESTART_DELAY_TICKS, TAP_STEP, WIDTH } from '../../js/core/constants.js';
import { logicalHeight, planeBaseY } from '../../js/core/game.js';
import { obstacle, setup } from './helpers.js';

test('particles are removed before their radius can turn negative', () => {
    const { game, state, run } = setup();
    game.start();
    for (let i = 0; i < 300; i++) {
        run(1);
        assert.ok(state.particles.every((p) => p.life > 0));
    }
    assert.equal(state.score, 300, 'every tick counts');
});

test('speed still rises when a spike bonus jumps over the threshold', () => {
    const { game, state, run } = setup();
    game.start();
    state.score = 450;
    state.hasSpikes = true;
    state.obstacles.push(obstacle({ x: state.plane.x + 21, y: state.plane.y + 5 }));
    run(1);
    assert.equal(state.score, 551);
    assert.equal(state.speed, 2.5);
});

test('a lone elite fires exactly two shots', () => {
    const { game, state, run, sounds } = setup();
    game.start();
    state.obstacles.push(obstacle({ type: 'elite', x: 40, y: 50, r: 22 }));
    run(200);
    assert.equal(sounds('bullet'), 2);
});

test('elites in a pair fire once each', () => {
    const { game, state, run, sounds } = setup();
    game.start();
    state.obstacles.push(obstacle({ type: 'elite', x: 40, y: 50, r: 22 }), obstacle({ type: 'elite', x: 520, y: 50, r: 22 }));
    run(200);
    assert.equal(sounds('bullet'), 2);
});

test('the shield absorbs one hit, the next one ends the mission', () => {
    const { game, state, run } = setup();
    game.start();
    state.hasShield = true;
    const hit = () => state.obstacles.push(obstacle({ x: state.plane.x, y: state.plane.y }));
    hit();
    run(1);
    assert.equal(state.phase, 'playing');
    assert.equal(state.hasShield, false);
    hit();
    run(1);
    assert.equal(state.phase, 'dead');
});

test('restart waits for the stand-by period and keeps the best score', () => {
    const { game, state, run } = setup();
    game.start();
    run(10);
    state.obstacles.push(obstacle({ x: state.plane.x, y: state.plane.y }));
    run(1);
    const best = state.highScore;
    assert.ok(best >= 10);
    game.press(1);
    assert.equal(state.phase, 'dead');
    run(RESTART_DELAY_TICKS);
    game.press(1);
    assert.equal(state.phase, 'playing');
    assert.equal(state.score, 0);
    assert.equal(state.highScore, best);
});

test('the bomb clears the field once', () => {
    const { game, state } = setup();
    game.start();
    state.hasBomb = true;
    state.obstacles.push(obstacle({}), obstacle({ x: 300 }));
    assert.equal(game.useBomb(), true);
    assert.equal(state.obstacles.length, 0);
    assert.equal(game.useBomb(), false);
});

test('tap nudges, hold keeps moving, release stops quickly', () => {
    const { game, state, run } = setup();
    game.press(1);
    assert.equal(state.plane.targetX, WIDTH / 2 + TAP_STEP);
    run(HOLD_DELAY_TICKS);
    assert.equal(state.plane.targetX, WIDTH / 2 + TAP_STEP);
    run(20);
    assert.ok(state.plane.targetX > WIDTH / 2 + 150);
    game.release();
    assert.ok(state.plane.targetX - state.plane.x <= 10);
});

test('dragging is clamped to the playfield', () => {
    const { game, state } = setup();
    game.start();
    game.dragTo(-500);
    assert.equal(state.plane.targetX, 22);
    game.dragTo(5000);
    assert.equal(state.plane.targetX, WIDTH - 22);
});

test('nothing moves while paused', () => {
    const { game, state, run } = setup();
    game.start();
    run(5);
    game.setPaused(true);
    run(100);
    assert.equal(state.score, 5);
    game.setPaused(false);
    run(1);
    assert.equal(state.score, 6);
});

test('tall screens get a taller playfield, within limits', () => {
    assert.equal(logicalHeight(1200, 700), MIN_HEIGHT);
    assert.equal(logicalHeight(390, 760), 1091);
    assert.equal(logicalHeight(390, 900), MAX_HEIGHT);
    assert.equal(logicalHeight(0, 0), MIN_HEIGHT);
    assert.equal(planeBaseY(MIN_HEIGHT), MIN_HEIGHT - 65);
    assert.ok(MAX_HEIGHT - planeBaseY(MAX_HEIGHT) > 100, 'room for the thumb');
});
