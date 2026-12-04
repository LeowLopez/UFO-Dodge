/*
 * Glows are by far the most expensive thing a 2D canvas can do on a phone
 * (`shadowBlur` re-blurs on every draw). Everything that glows is painted once
 * into an offscreen canvas here, and the frame loop only copies bitmaps.
 */

import { UFO_COLORS } from '../core/constants.js';
import { fillFanSpines, fillSpike, tracePolygon } from './shapes.js';

export const FLAME_FRAMES = 16;

/**
 * Paints `draw` into a bitmap of `width` x `height` game units whose origin is
 * offset by (cx, cy). `glow` converts blur radii, which ignore the transform.
 */
function makeSprite(scale, width, height, draw, cx = 0, cy = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    draw(ctx, (blur) => blur * scale);
    const w = canvas.width / scale;
    const h = canvas.height / scale;
    return { canvas, w, h, left: cx - w / 2, top: cy - h / 2 };
}

export function blit(ctx, sprite, x, y) {
    ctx.drawImage(sprite.canvas, x + sprite.left, y + sprite.top, sprite.w, sprite.h);
}

function hexToRgba(hex, alpha) {
    const value = parseInt(hex.slice(1), 16);
    return `rgba(${value >> 16 & 255},${value >> 8 & 255},${value & 255},${alpha})`;
}

export function paintBody(ctx, glow, ship, armed) {
    ctx.save();
    ctx.shadowColor = ship.glowColor;
    ctx.shadowBlur = glow(ship.glowBlur);
    ctx.fillStyle = armed ? ship.colorArmed : ship.colorUnarmed;
    tracePolygon(ctx, ship.body);
    ctx.fill();
    ctx.restore();

    const c = ship.cockpit;
    ctx.fillStyle = c.glass;
    tracePolygon(ctx, c.polygon);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = c.rim;
    ctx.stroke();
    ctx.strokeStyle = c.line1;
    ctx.beginPath();
    ctx.moveTo(0, c.lineTopY);
    ctx.lineTo(0, c.lineBottomY);
    ctx.stroke();
    ctx.strokeStyle = c.line2;
    ctx.beginPath();
    ctx.moveTo(-c.wingX, c.wingY);
    ctx.lineTo(c.wingX, c.wingY);
    ctx.stroke();
}

export function paintSpikes(ctx, glow, ship) {
    const s = ship.spikes;
    const eachSide = (paint) => {
        for (const side of [1, -1]) {
            ctx.save();
            ctx.translate(side * s.anchorX, s.anchorY);
            ctx.rotate(side * s.rotation);
            ctx.scale(side, 1);
            paint();
            ctx.restore();
        }
    };
    const spike = () => {
        fillSpike(ctx, s.shape, s.width, s.length);
        if (s.shape === 'fan') fillFanSpines(ctx, s.width, s.length);
    };
    ctx.shadowColor = s.glowColor;
    ctx.shadowBlur = glow(s.glowBlur);
    ctx.fillStyle = s.color;
    eachSide(spike);
    ctx.shadowBlur = glow(s.glowBlur * 1.5);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    eachSide(spike);
    ctx.shadowBlur = 0;
    ctx.fillStyle = s.coreColor;
    eachSide(() => {
        ctx.beginPath();
        ctx.arc(s.length * 0.78, 0, 1.5, 0, Math.PI * 2);
        ctx.fill();
    });
}

export function paintFlame(ctx, glow, ship, index) {
    const t = ship.thruster;
    const phase = Math.PI * 2 * index / FLAME_FRAMES;
    const f = 0.5 + 0.5 * Math.sin(phase);
    const f2 = 0.5 + 0.5 * Math.sin(phase * 2 + 1);
    ctx.shadowColor = t.glowColor;
    ctx.shadowBlur = glow(t.glowBase + f * t.glowPulse);

    const inner = ctx.createRadialGradient(0, t.innerR1, 0, 0, t.innerR2, 6 + f * 3);
    inner.addColorStop(0, `rgba(255,255,180,${0.7 + 0.3 * f})`);
    inner.addColorStop(0.4, `rgba(255,160,0,${0.6 + 0.3 * f})`);
    inner.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.ellipse(0, t.centerY, 4 + f2 * 2, 9 + f * 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const outer = ctx.createRadialGradient(0, t.outerR1, 0, 0, t.outerR2, 8 + f * 4);
    outer.addColorStop(0, `rgba(255,120,0,${0.3 + 0.2 * f})`);
    outer.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.ellipse(0, t.centerY + 2, 6 + f * 2, 11 + f * 5, 0, 0, Math.PI * 2);
    ctx.fill();
}

function paintUFO(ctx, glow, type, r, lit) {
    const color = UFO_COLORS[type];
    const lightColor = { elite: '#ff88ff', mother: '#88ddff', kamikaze: '#ffcc44' }[type] || '#ff4444';
    ctx.shadowColor = color;
    ctx.shadowBlur = glow(type === 'elite' ? 22 : 14);
    ctx.fillStyle = hexToRgba(color, 0.15);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = type === 'elite' || type === 'mother' ? 2 : 1.5;
    ctx.stroke();
    ctx.fillStyle = hexToRgba(color, 0.12);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.25, r * 0.5, r * 0.35, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(color, 0.45);
    ctx.stroke();
    ctx.shadowColor = lightColor;
    ctx.shadowBlur = lit ? glow(8) : 0;
    ctx.fillStyle = lit ? lightColor : 'rgba(50,50,50,.5)';
    for (const x of [-r * 0.5, 0, r * 0.5]) {
        ctx.beginPath();
        ctx.arc(x, r * 0.1, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    if (type === 'mother') {
        ctx.strokeStyle = 'rgba(0,170,255,.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function paintPickup(ctx, glow, type) {
    if (type === 'spikes') {
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = glow(16);
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.rotate(i * Math.PI / 2);
            tracePolygon(ctx, [[0, -10], [2, -3], [-2, -3]]);
            ctx.fill();
            ctx.restore();
        }
        ctx.shadowBlur = glow(8);
        ctx.fillStyle = 'rgba(180,255,220,.6)';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        return;
    }
    const color = type === 'shield' ? '#ffd700' : '#ff4400';
    ctx.shadowColor = color;
    ctx.shadowBlur = glow(12);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(type === 'shield' ? 'S' : 'B', 0, 0.5);
}

/** Lazily built, cached by key; recreated whenever the canvas scale changes. */
export function createSpriteCache(ship, scale) {
    const cache = new Map();
    const measure = document.createElement('canvas').getContext('2d');

    function get(key, build) {
        let sprite = cache.get(key);
        if (!sprite) {
            sprite = build();
            cache.set(key, sprite);
        }
        return sprite;
    }

    return {
        body: (armed) => get(`body:${armed}`, () => makeSprite(scale, 96, 100, (c, g) => paintBody(c, g, ship, armed))),
        spikes: () => get('spikes', () => makeSprite(scale, 160, 112, (c, g) => paintSpikes(c, g, ship), 0, ship.spikes.anchorY)),
        flame: (i) => get(`flame:${i}`, () => makeSprite(scale, 84, 96, (c, g) => paintFlame(c, g, ship, i), 0, ship.thruster.centerY + 2)),
        shield: () => get('shield', () => makeSprite(scale, 96, 96, (c, g) => {
            c.beginPath();
            c.arc(0, 0, 34, 0, Math.PI * 2);
            c.strokeStyle = 'rgba(255,215,0,.5)';
            c.lineWidth = 2;
            c.shadowColor = '#ffd700';
            c.shadowBlur = g(7);
            c.stroke();
        })),
        ufo: (type, r, lit) => get(`ufo:${type}:${r}:${lit}`, () => {
            const size = (r + 38) * 2;
            return makeSprite(scale, size, size, (c, g) => paintUFO(c, g, type, r, lit));
        }),
        bullet: () => get('bullet', () => makeSprite(scale, 30, 38, (c, g) => {
            c.shadowColor = '#ff88ff';
            c.shadowBlur = g(10);
            c.fillStyle = '#ff66ff';
            c.beginPath();
            c.ellipse(0, 0, 3, 7, 0, 0, Math.PI * 2);
            c.fill();
        })),
        pickup: (type) => get(`pickup:${type}`, () => makeSprite(scale, 56, 56, (c, g) => paintPickup(c, g, type))),
        text: (text, { color, font, blur = 0 }) => get(`text:${font}:${color}:${blur}:${text}`, () => {
            measure.font = font;
            const size = parseFloat(font.match(/(\d+(\.\d+)?)px/)[1]);
            const width = measure.measureText(text).width + blur * 2 + 8;
            return makeSprite(scale, width, size + blur * 2 + 8, (c, g) => {
                c.font = font;
                c.textAlign = 'center';
                c.textBaseline = 'middle';
                c.fillStyle = color;
                if (blur) {
                    c.shadowColor = color;
                    c.shadowBlur = g(blur);
                }
                c.fillText(text, 0, 0);
            });
        })
    };
}
