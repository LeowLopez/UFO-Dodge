/*
 * Game simulation. No DOM, no canvas, no audio: everything the outside world
 * needs to know is read from `state` or announced through `onEvent`.
 */

import {
    BULLET_SPEED, ELITE_SECOND_SHOT_TICKS, FOLLOW_DRAG, FOLLOW_IDLE, FOLLOW_TAP,
    HOLD_DELAY_TICKS, HOLD_RELEASE_GLIDE, HOLD_SPEED, MAX_HEIGHT, MAX_SPEED,
    MILESTONE_SCORE, MIN_HEIGHT, PLANE_MARGIN, RESTART_DELAY_TICKS,
    SPEED_STEP_SCORE, SPIKE_BONUS, TAP_STEP, UFO_COLORS, WIDTH
} from './constants.js';

/** Playfield height for a screen area: tall phones get a taller sky. */
export function logicalHeight(areaWidth, areaHeight) {
    if (!(areaWidth > 0) || !(areaHeight > 0)) return MIN_HEIGHT;
    const wanted = Math.round(WIDTH * areaHeight / areaWidth);
    return Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, wanted));
}

/** Resting height of the ship. Tall playfields leave more room for the thumb. */
export function planeBaseY(height) {
    return height - Math.round(65 + (height - MIN_HEIGHT) * 0.2);
}

const clampX = (x) => Math.min(WIDTH - PLANE_MARGIN, Math.max(PLANE_MARGIN, x));

/* Removes items in place: no new array per tick, so no garbage-collection hitches. */
function compact(list, keep) {
    let write = 0;
    for (let read = 0; read < list.length; read++) {
        if (keep(list[read])) list[write++] = list[read];
    }
    list.length = write;
}

function remember(item) {
    item.px = item.x;
    item.py = item.y;
}

export function createGame({ ship, rng = Math.random, highScore = 0, height = MIN_HEIGHT, onEvent = () => {} }) {
    const state = {
        height,
        phase: 'idle',
        paused: false,
        tick: 0,
        starScroll: 0,
        prevStarScroll: 0,
        highScore,
        score: 0,
        speed: 2,
        deadTicks: 0,
        hasShield: false,
        hasBomb: false,
        hasSpikes: false,
        plane: null,
        obstacles: [],
        bullets: [],
        pickups: [],
        particles: [],
        floaters: []
    };

    let nextId = 1;
    let nearMissCooldown = 0;
    let nextSpeedUp = SPEED_STEP_SCORE;
    let nextMilestone = MILESTONE_SCORE;
    let holdDirection = 0;
    let holdTicks = 0;
    let dragging = false;

    function initPlane() {
        const y = planeBaseY(state.height);
        state.plane = { x: WIDTH / 2, y, px: WIDTH / 2, py: y, targetX: WIDTH / 2 };
    }

    function clearField() {
        state.obstacles.length = 0;
        state.bullets.length = 0;
        state.pickups.length = 0;
    }

    function reset() {
        clearField();
        state.particles.length = 0;
        state.floaters.length = 0;
        state.score = 0;
        state.speed = 2;
        state.deadTicks = 0;
        state.hasShield = state.hasBomb = state.hasSpikes = false;
        nearMissCooldown = 0;
        nextSpeedUp = SPEED_STEP_SCORE;
        nextMilestone = MILESTONE_SCORE;
        holdDirection = 0;
        dragging = false;
        initPlane();
        onEvent('inventory');
    }

    function start() {
        if (state.phase === 'playing') return;
        if (state.phase === 'dead') {
            if (!canRestart()) return;
            reset();
        }
        state.phase = 'playing';
        state.paused = false;
        onEvent('sfx', 'launch');
        onEvent('phase', state.phase);
    }

    const canRestart = () => state.phase !== 'dead' || state.deadTicks >= RESTART_DELAY_TICKS;

    /* ── Spawning ── */

    function addObstacle(fields) {
        const obstacle = { id: nextId++, lit: false, shots: 0, secondShotAt: 0, scored: false, dead: false, vx: 0, ...fields };
        remember(obstacle);
        state.obstacles.push(obstacle);
        return obstacle;
    }

    function addBullet(x, y, speed = BULLET_SPEED) {
        const dx = state.plane.x - x;
        const dy = state.plane.y + ship.hitCY - y;
        const distance = Math.hypot(dx, dy) || 1;
        state.bullets.push({ x, y, px: x, py: y, vx: dx / distance * speed, vy: dy / distance * speed });
        onEvent('sfx', 'bullet');
    }

    function addFloater(x, y, text, color) {
        state.floaters.push({ x, y, px: x, py: y, text, color, life: 1 });
    }

    function addParticle(fields) {
        const particle = { life: 1, trail: false, color: null, ...fields };
        remember(particle);
        state.particles.push(particle);
    }

    function spawnExplosion(x, y, count = 32) {
        for (let i = 0; i < count; i++) {
            const angle = Math.PI * 2 * i / count + rng() * 0.4;
            const velocity = rng() * 5 + 1;
            addParticle({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, decay: rng() * 0.03 + 0.018, r: rng() * 3 + 1 });
        }
    }

    function spawnColorExplosion(x, y, color) {
        for (let i = 0; i < 20; i++) {
            const angle = rng() * Math.PI * 2;
            const velocity = rng() * 4 + 1;
            addParticle({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, decay: rng() * 0.04 + 0.02, r: rng() * 3 + 1, color });
        }
    }

    function spawnTrail() {
        addParticle({
            x: state.plane.x + (rng() - 0.5) * 5,
            y: state.plane.y + 12 + rng() * 3,
            vx: (rng() - 0.5) * 0.4,
            vy: rng() * 2 + 0.6,
            decay: 0.055 + rng() * 0.02,
            r: rng() * 2.5 + 1,
            trail: true
        });
    }

    const countElites = () => state.obstacles.reduce((n, o) => n + (o.type === 'elite' ? 1 : 0), 0);

    function spawnUFO() {
        const roll = rng();
        const x = rng() * (WIDTH - 60) + 30;
        const { score, speed, plane } = state;

        if (score > 3000 && roll < 0.025) {
            addObstacle({ type: 'mother', x, y: -40, r: 28, vy: speed * 0.6 });
        } else if (score > 2000 && roll < 0.055) {
            const dx = plane.x - x;
            const dy = plane.y - 1;
            const distance = Math.hypot(dx, dy) || 1;
            const velocity = speed + 3.5;
            addObstacle({ type: 'kamikaze', x, y: -15, r: 10, vx: dx / distance * velocity, vy: dy / distance * velocity });
        } else if (score > 1500 && roll < 0.13) {
            if (countElites() >= (score > 5000 ? 4 : 2)) return;
            addObstacle({ type: 'elite', x, y: -35, r: 22, vy: speed });
            onEvent('sfx', 'elite');
        } else if (score > 800 && roll < 0.2) {
            addObstacle({ type: 'zigzag', x, y: -25, r: Math.floor(rng() * 10 + 15), vy: speed, vx: (rng() - 0.5) * 3, zigPhase: rng() * Math.PI * 2 });
        } else {
            addObstacle({ type: 'normal', x, y: -25, r: Math.floor(rng() * 12 + 14), vy: speed });
        }
    }

    function spawnPickup() {
        const roll = rng();
        let type = roll < 0.4 ? 'shield' : roll < 0.7 ? 'bomb' : 'spikes';
        if (type === 'spikes' && state.hasSpikes) type = rng() < 0.5 ? 'shield' : 'bomb';
        const x = rng() * (WIDTH - 60) + 30;
        state.pickups.push({ x, y: -15, px: x, py: -15, type, vy: state.speed * 0.6, taken: false });
    }

    /* ── Per-tick updates ── */

    function collect(pickup) {
        const { x, y } = pickup;
        if (pickup.type === 'shield') {
            state.hasShield = true;
            onEvent('sfx', 'shieldUp');
            addFloater(x, y - 10, 'SHIELD UP', '#ffd700');
            onEvent('announce', 'Shield up');
        } else if (pickup.type === 'bomb') {
            state.hasBomb = true;
            onEvent('sfx', 'bombPickup');
            addFloater(x, y - 10, 'BOMB READY!', '#ff4400');
            onEvent('announce', 'Bomb ready');
        } else {
            state.hasSpikes = true;
            onEvent('sfx', 'spikes');
            addFloater(x, y - 10, 'SPIKES ARMED!', '#ffffff');
            onEvent('announce', 'Spikes armed');
        }
        onEvent('inventory');
    }

    function updatePickups() {
        const { plane } = state;
        for (const pickup of state.pickups) {
            pickup.y += pickup.vy;
            if (pickup.y < state.height + 20 && Math.hypot(plane.x - pickup.x, plane.y - 10 - pickup.y) < 22) {
                pickup.taken = true;
                collect(pickup);
            }
        }
        compact(state.pickups, (p) => !p.taken && p.y < state.height + 20);
    }

    function updateElite(o, eliteCount) {
        const inZone = o.y > 0 && o.y < state.height * 0.5;
        if (!inZone) return;
        if (o.shots === 0) {
            o.shots = 1;
            // A lone elite gets a follow-up shot; in a pair or more, each fires once.
            o.secondShotAt = eliteCount > 1 ? 0 : state.tick + ELITE_SECOND_SHOT_TICKS;
            addBullet(o.x, o.y + o.r);
        } else if (o.shots === 1 && o.secondShotAt && state.tick >= o.secondShotAt) {
            o.shots = 2;
            addBullet(o.x, o.y + o.r);
        }
    }

    function killWithSpikes(o) {
        spawnColorExplosion(o.x, o.y, UFO_COLORS[o.type]);
        onEvent('sfx', 'boom');
        if (o.type === 'mother') {
            for (const side of [-1, 1]) {
                addObstacle({ type: 'normal', x: o.x + side * 30, y: o.y, r: 12, vy: state.speed, vx: side });
            }
        }
        const bonus = SPIKE_BONUS[o.type];
        state.score += bonus.points;
        addFloater(o.x, o.y - 20, `⚡ SPIKED +${bonus.points}`, bonus.color);
    }

    function touchesSpike(o) {
        const { plane } = state;
        const reach = o.r + ship.killRadius;
        return Math.hypot(plane.x + ship.spikeL.x - o.x, plane.y + ship.spikeL.y - o.y) < reach ||
            Math.hypot(plane.x + ship.spikeR.x - o.x, plane.y + ship.spikeR.y - o.y) < reach;
    }

    function updateObstacles() {
        const eliteCount = countElites();
        // Fixed length: minions born this tick start moving on the next one.
        const count = state.obstacles.length;
        for (let i = 0; i < count; i++) {
            const o = state.obstacles[i];
            if (o.type === 'kamikaze') {
                o.x += o.vx;
                o.y += o.vy;
            } else if (o.type === 'zigzag') {
                o.zigPhase += 0.06;
                o.x = Math.min(WIDTH - o.r, Math.max(o.r, o.x + Math.sin(o.zigPhase) * 2.5));
                o.y += o.vy;
            } else {
                o.y += o.vy || state.speed;
            }
            if (state.tick % 20 === 0) o.lit = !o.lit;
            if (o.type === 'elite') updateElite(o, eliteCount);

            if (!o.scored && state.hasSpikes && nearMissCooldown === 0 && touchesSpike(o)) {
                o.scored = o.dead = true;
                nearMissCooldown = 30;
                killWithSpikes(o);
            }
            if (!o.scored && o.y > state.plane.y + o.r + 30) o.scored = true;
        }
        compact(state.obstacles, (o) => !o.dead && o.y < state.height + 60);
    }

    function updateEffects() {
        for (const p of state.particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.life -= p.decay;
        }
        // Expired particles leave before anything draws them, so radii are never negative.
        compact(state.particles, (p) => p.life > 0);
        for (const f of state.floaters) {
            f.y -= 1;
            f.life -= 0.015;
        }
        compact(state.floaters, (f) => f.life > 0);
    }

    function die() {
        spawnExplosion(state.plane.x, state.plane.y, 32);
        state.phase = 'dead';
        state.deadTicks = 0;
        holdDirection = 0;
        dragging = false;
        if (state.score >= state.highScore) {
            state.highScore = state.score;
            onEvent('highscore', state.highScore);
        }
        onEvent('sfx', 'die');
        onEvent('phase', state.phase);
        onEvent('announce', `Mission failed. Score ${state.score}. Best ${state.highScore}.`);
    }

    function checkCollisions() {
        const { plane } = state;
        const cx = plane.x + ship.hitCX;
        const cy = plane.y + ship.hitCY;
        const hitsBullet = (b) => Math.hypot(cx - b.x, cy - b.y) < ship.bodyRadius + 5;
        const struck = state.obstacles.find((o) => Math.hypot(cx - o.x, cy - o.y) < o.r + ship.bodyRadius);
        if (!struck && !state.bullets.some(hitsBullet)) return;

        if (!state.hasShield) {
            die();
            return;
        }
        state.hasShield = false;
        onEvent('sfx', 'shieldHit');
        addFloater(plane.x, plane.y - 30, 'SHIELD DESTROYED', '#ffd700');
        onEvent('announce', 'Shield destroyed');
        onEvent('inventory');
        if (struck) {
            spawnColorExplosion(struck.x, struck.y, UFO_COLORS[struck.type]);
            compact(state.obstacles, (o) => o !== struck);
        }
        compact(state.bullets, (b) => !hitsBullet(b));
    }

    function advanceScore() {
        state.score++;
        // Thresholds (not modulo): spike bonuses jump over exact multiples.
        while (state.score >= nextMilestone) {
            onEvent('sfx', 'milestone');
            nextMilestone += MILESTONE_SCORE;
        }
        while (state.score >= nextSpeedUp) {
            state.speed = Math.min(state.speed + 0.5, MAX_SPEED);
            for (const o of state.obstacles) {
                if (o.vy) o.vy = Math.min(o.vy + 0.4, MAX_SPEED);
            }
            nextSpeedUp += SPEED_STEP_SCORE;
        }
    }

    function stepPlaying() {
        const { plane } = state;
        if (holdDirection) {
            holdTicks++;
            if (holdTicks > HOLD_DELAY_TICKS) plane.targetX = clampX(plane.targetX + holdDirection * HOLD_SPEED);
        }
        plane.x += (plane.targetX - plane.x) * (dragging ? FOLLOW_DRAG : FOLLOW_TAP);
        if (nearMissCooldown > 0) nearMissCooldown--;

        if (rng() < 0.022 + state.score * 0.000004) spawnUFO();
        if (rng() < 0.0012) spawnPickup();

        for (const b of state.bullets) {
            b.x += b.vx;
            b.y += b.vy;
        }
        compact(state.bullets, (b) => b.y < state.height + 30 && b.x > -10 && b.x < WIDTH + 10);

        updatePickups();
        updateObstacles();
        if (state.tick % 3 === 0) spawnTrail();
        updateEffects();
        checkCollisions();
        if (state.phase === 'playing') advanceScore();
    }

    function step() {
        if (state.paused) return;
        remember(state.plane);
        state.obstacles.forEach(remember);
        state.bullets.forEach(remember);
        state.pickups.forEach(remember);
        state.particles.forEach(remember);
        state.floaters.forEach(remember);
        state.prevStarScroll = state.starScroll;

        state.tick++;
        state.starScroll += state.phase === 'playing' ? state.speed * 0.5 : 0.4;

        if (state.phase === 'playing') {
            stepPlaying();
        } else if (state.phase === 'dead') {
            state.deadTicks++;
            updateEffects();
        } else {
            state.plane.x += (state.plane.targetX - state.plane.x) * FOLLOW_IDLE;
        }
    }

    /* ── Player actions ── */

    function nudge(direction) {
        state.plane.targetX = clampX(state.plane.targetX + direction * TAP_STEP);
    }

    /** A tap or key press. Returns true when it began steering the ship. */
    function press(direction) {
        if (state.paused) return false;
        if (state.phase === 'dead') {
            start(); // restart only; the same press does not move the new ship
            return false;
        }
        start();
        dragging = false;
        nudge(direction);
        holdDirection = direction;
        holdTicks = 0;
        return true;
    }

    /** Resumes continuous movement for a finger or key that is still down. */
    function hold(direction) {
        if (state.phase !== 'playing' || state.paused) return;
        dragging = false;
        holdDirection = direction;
        holdTicks = HOLD_DELAY_TICKS;
    }

    function release() {
        if (holdDirection && holdTicks > HOLD_DELAY_TICKS) {
            state.plane.targetX = clampX(state.plane.x + holdDirection * HOLD_RELEASE_GLIDE);
        }
        holdDirection = 0;
        dragging = false;
    }

    function dragTo(x) {
        if (state.paused || state.phase === 'dead') return;
        holdDirection = 0;
        dragging = true;
        state.plane.targetX = clampX(x);
    }

    function useBomb() {
        if (state.phase !== 'playing' || state.paused || !state.hasBomb) return false;
        state.hasBomb = false;
        for (const o of state.obstacles) spawnExplosion(o.x, o.y, 8);
        clearField();
        addFloater(WIDTH / 2, state.height / 2 - 40, '💥 BOMB!', '#ff4400');
        onEvent('sfx', 'bombUse');
        onEvent('inventory');
        return true;
    }

    function setPaused(paused) {
        const next = Boolean(paused) && state.phase === 'playing';
        if (next === state.paused) return;
        state.paused = next;
        release();
        // Freeze interpolation so a paused frame does not shimmer between ticks.
        remember(state.plane);
        state.obstacles.forEach(remember);
        state.bullets.forEach(remember);
        state.pickups.forEach(remember);
        state.particles.forEach(remember);
        state.floaters.forEach(remember);
        state.prevStarScroll = state.starScroll;
        onEvent('pause', state.paused);
    }

    function resize(newHeight) {
        if (newHeight === state.height) return;
        state.height = newHeight;
        state.plane.y = state.plane.py = planeBaseY(newHeight);
    }

    initPlane();

    return { state, step, start, press, hold, release, dragTo, useBomb, setPaused, resize, canRestart };
}
