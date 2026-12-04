/* Draws one frame from the game state, interpolated between two ticks. */

import { MAX_HEIGHT, MIN_HEIGHT, WIDTH } from '../core/constants.js';
import { blit, createSpriteCache, FLAME_FRAMES } from './sprites.js';

const MAX_PIXEL_RATIO = 2;
const MAX_PIXELS = 800_000;
/* A flat fill: a full-screen gradient cost about a third of every frame in profiling. */
const SKY = '#000a06';
const STAR_BUCKETS = 5;
const COLOR_LEVELS = 24;

/* Sizes are in game units: a phone shows them at about 0.7x. */
const TITLE_FONT = "bold 20px 'Orbitron', monospace";
const HINT_FONT = "17px 'Share Tech Mono', monospace";
const FAIL_FONT = "900 32px 'Orbitron', monospace";
const STAT_FONT = "21px 'Share Tech Mono', monospace";
const RETRY_FONT = "bold 18px 'Orbitron', monospace";
const FLOAT_FONT = "bold 15px 'Orbitron', monospace";

const lerp = (a, b, t) => a + (b - a) * t;

function colorRamp(build) {
    return Array.from({ length: COLOR_LEVELS }, (_, i) => build((i + 1) / COLOR_LEVELS));
}

const TRAIL_COLORS = colorRamp((life) => `rgba(255,${Math.floor(180 * life + 40 * (1 - life))},0,${life})`);
const FIRE_COLORS = colorRamp((life) => `rgba(255,${Math.floor(70 + 150 * life)},0,${life})`);

function createStars(random = Math.random) {
    const count = Math.ceil(150 * MAX_HEIGHT / MIN_HEIGHT);
    return Array.from({ length: count }, () => ({
        x: random() * WIDTH,
        y: random() * MAX_HEIGHT,
        r: random() * 1.4 + 0.3,
        speed: random() * 0.9 + 0.3,
        bucket: Math.floor(random() * STAR_BUCKETS)
    }));
}

export function createRenderer(canvas, ship, { touch, reducedMotion }) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const stars = createStars();
    const starGroups = Array.from({ length: STAR_BUCKETS }, (_, b) => stars.filter((s) => s.bucket === b));
    let scale = 1;
    let height = MIN_HEIGHT;
    let sprites = createSpriteCache(ship, scale);
    let sized = false;

    function resize(newHeight, cssWidth, pixelRatio = 1) {
        const cssHeight = cssWidth * newHeight / WIDTH;
        const ratio = Math.min(pixelRatio, MAX_PIXEL_RATIO, Math.sqrt(MAX_PIXELS / (cssWidth * cssHeight)) || 1);
        const pixelWidth = Math.max(1, Math.round(cssWidth * ratio));
        const newScale = pixelWidth / WIDTH;
        const pixelHeight = Math.round(newHeight * newScale);
        if (sized && pixelWidth === canvas.width && pixelHeight === canvas.height && newHeight === height) return;

        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        height = newHeight;
        if (!sized || newScale !== scale) sprites = createSpriteCache(ship, newScale);
        scale = newScale;
        sized = true;
    }

    /** Drops cached bitmaps, e.g. once web fonts finish loading. */
    function invalidate() {
        sprites = createSpriteCache(ship, scale);
    }

    function drawStars(scroll, speed) {
        const share = height / MAX_HEIGHT;
        const streak = speed >= 6 ? 6 + (speed - 6) * 4 : 0;
        for (let bucket = 0; bucket < STAR_BUCKETS; bucket++) {
            const alpha = 0.2 + (bucket + 0.5) / STAR_BUCKETS * 0.5;
            ctx.fillStyle = `rgba(255,255,255,${streak ? alpha * 0.7 : alpha})`;
            ctx.beginPath();
            const group = starGroups[bucket];
            const count = Math.ceil(group.length * share);
            for (let i = 0; i < count; i++) {
                const s = group[i];
                const y = (s.y + scroll * s.speed) % height;
                if (streak) {
                    ctx.rect(s.x, y, 1, streak);
                } else {
                    ctx.moveTo(s.x + s.r, y);
                    ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
                }
            }
            ctx.fill();
        }
    }

    function drawPlane(x, y, state, tick) {
        if (state.hasShield) {
            ctx.globalAlpha = 0.6 + 0.4 * Math.sin(tick * 0.08);
            blit(ctx, sprites.shield(), x, y);
            ctx.globalAlpha = 1;
        }
        blit(ctx, sprites.body(state.hasSpikes), x, y);
        if (state.hasSpikes) {
            ctx.globalAlpha = 0.85 + 0.15 * Math.sin(tick * 0.1);
            blit(ctx, sprites.spikes(), x, y);
            ctx.globalAlpha = 1;
        }
        blit(ctx, sprites.flame(Math.floor(tick / 2) % FLAME_FRAMES), x, y);
    }

    function drawBullets(bullets, alpha) {
        const sprite = sprites.bullet();
        for (const b of bullets) {
            const angle = Math.atan2(b.vy, b.vx) - Math.PI / 2;
            const cos = Math.cos(angle) * scale;
            const sin = Math.sin(angle) * scale;
            ctx.setTransform(cos, sin, -sin, cos, lerp(b.px, b.x, alpha) * scale, lerp(b.py, b.y, alpha) * scale);
            blit(ctx, sprite, 0, 0);
        }
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }

    function drawPickups(pickups, alpha, tick) {
        for (const p of pickups) {
            const x = lerp(p.px, p.x, alpha);
            const y = lerp(p.py, p.y, alpha);
            ctx.globalAlpha = 0.82 + 0.18 * Math.sin(tick * 0.1);
            if (p.type === 'spikes') {
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(tick * 0.04);
                blit(ctx, sprites.pickup(p.type), 0, 0);
                ctx.restore();
            } else {
                blit(ctx, sprites.pickup(p.type), x, y);
            }
        }
        ctx.globalAlpha = 1;
    }

    function drawParticles(particles, alpha) {
        for (const p of particles) {
            const level = Math.min(COLOR_LEVELS - 1, Math.max(0, Math.floor(p.life * COLOR_LEVELS)));
            if (p.color) {
                ctx.globalAlpha = Math.min(p.life, 1);
                ctx.fillStyle = p.color;
            } else {
                ctx.fillStyle = (p.trail ? TRAIL_COLORS : FIRE_COLORS)[level];
            }
            ctx.beginPath();
            ctx.arc(lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha), Math.max(0, p.r * p.life), 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
    }

    function drawFloaters(floaters, alpha) {
        for (const f of floaters) {
            const sprite = sprites.text(f.text, { color: f.color, font: FLOAT_FONT, blur: 8 });
            // Keep labels spawned near an edge fully on screen.
            const half = Math.min(sprite.w / 2, WIDTH / 2);
            const x = Math.min(WIDTH - half, Math.max(half, f.x));
            ctx.globalAlpha = Math.max(0, f.life);
            blit(ctx, sprite, x, lerp(f.py, f.y, alpha));
        }
        ctx.globalAlpha = 1;
    }

    function drawText(text, y, style, opacity = 1) {
        ctx.globalAlpha = opacity;
        blit(ctx, sprites.text(text, style), WIDTH / 2, y);
        ctx.globalAlpha = 1;
    }

    function drawIdle(tick) {
        const pulse = 0.55 + 0.45 * Math.sin(tick * 0.05);
        drawText(touch ? 'TAP TO START MISSION' : 'USE ← → TO START MISSION', height / 2 - 20,
            { color: '#00ff88', font: TITLE_FONT, blur: 14 }, pulse);
        if (touch) drawText('drag · hold a side · tap', height / 2 + 18, { color: '#00c26b', font: HINT_FONT });
    }

    function drawGameOver(state, canRestart) {
        const flashing = !reducedMotion?.matches && state.deadTicks < 42 && state.deadTicks % 14 < 7;
        ctx.fillStyle = flashing ? 'rgba(255,0,0,.18)' : 'rgba(0,0,0,.62)';
        ctx.fillRect(0, 0, WIDTH, height);
        const middle = height / 2;
        drawText('MISSION FAILED', middle - 72, { color: '#ff4444', font: FAIL_FONT, blur: 22 });
        drawText(`SCORE  ${state.score}`, middle - 18, { color: '#00ff88', font: STAT_FONT });
        drawText(`BEST   ${state.highScore}`, middle + 16, { color: '#00ff88', font: STAT_FONT });
        if (canRestart) {
            drawText(touch ? 'TAP TO RETRY' : '← → TO RETRY', middle + 78,
                { color: '#00ff88', font: RETRY_FONT, blur: 14 }, 0.55 + 0.45 * Math.sin(state.tick * 0.07));
        } else {
            drawText('STAND BY...', middle + 78, { color: '#ff6464', font: RETRY_FONT }, 0.6);
        }
    }

    function draw(state, alpha, canRestart) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.fillStyle = SKY;
        ctx.fillRect(0, 0, WIDTH, height);

        const tick = state.tick;
        drawStars(lerp(state.prevStarScroll, state.starScroll, alpha), state.speed);
        const planeX = lerp(state.plane.px, state.plane.x, alpha);

        if (state.phase === 'idle') {
            drawPlane(planeX, state.plane.y, state, tick);
            drawIdle(tick);
            return;
        }

        if (state.phase === 'playing') {
            drawBullets(state.bullets, alpha);
            drawPickups(state.pickups, alpha, tick);
            for (const o of state.obstacles) {
                blit(ctx, sprites.ufo(o.type, o.r, o.lit), lerp(o.px, o.x, alpha), lerp(o.py, o.y, alpha));
            }
        }
        drawParticles(state.particles, alpha);
        drawFloaters(state.floaters, alpha);
        if (state.phase === 'playing') drawPlane(planeX, state.plane.y, state, tick);
        else drawGameOver(state, canRestart);
    }

    /** Builds the common bitmaps up front so nothing is painted mid-action. */
    function prewarm() {
        sprites.body(false);
        sprites.body(true);
        sprites.spikes();
        sprites.shield();
        sprites.bullet();
        for (let i = 0; i < FLAME_FRAMES; i++) sprites.flame(i);
        for (const type of ['shield', 'bomb', 'spikes']) sprites.pickup(type);
        for (const lit of [false, true]) {
            for (let r = 14; r <= 25; r++) sprites.ufo('normal', r, lit);
            for (let r = 15; r <= 24; r++) sprites.ufo('zigzag', r, lit);
            sprites.ufo('normal', 12, lit);
            sprites.ufo('kamikaze', 10, lit);
            sprites.ufo('elite', 22, lit);
            sprites.ufo('mother', 28, lit);
        }
    }

    return { resize, draw, invalidate, prewarm };
}
