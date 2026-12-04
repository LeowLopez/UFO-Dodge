/*
 * Ship editor. Every change is applied to the preview and saved for the player
 * right away; the game picks it up the next time it is shown.
 */

import { readShipConfig } from '../core/ship-config.js';
import { configFromParams, NUMBER_LIMITS, paramsFromConfig, parseSavedShip, sameParams } from '../core/ship-params.js';
import { readSavedShip, saveShip } from '../platform/ship-store.js';
import { FLAME_FRAMES, paintBody, paintFlame, paintSpikes } from '../render/sprites.js';

const CONFIRM_MS = 3000;

const $ = (id) => document.getElementById(id);
const canvas = $('previewCanvas');
const ctx = canvas.getContext('2d');
const status = $('saveStatus');
const restoreButton = $('restoreBtn');
const controls = [...document.querySelectorAll('[data-param]')];
const views = { spikes: $('showSpikes'), hitbox: $('showHit') };

const defaults = paramsFromConfig(globalThis);
let params;
let ship;
let zoom = 8;
let offset = { x: 0, y: 0 };
let drag = null;
let frame = 0;
let confirmTimer = 0;

function fill(values) {
    for (const control of controls) control.value = values[control.id];
}

function readControls() {
    const values = { ...defaults };
    for (const control of controls) values[control.id] = control.type === 'range' ? Number(control.value) : control.value;
    return values;
}

function refresh() {
    params = readControls();
    ship = readShipConfig(configFromParams(params));
    for (const control of controls) {
        const label = $(`${control.id}_v`);
        if (label) label.textContent = control.value;
    }
    restoreButton.disabled = sameParams(params, defaults);
}

function report(saved, message) {
    status.textContent = saved ? message : '⚠ Este navegador não deixou salvar a nave.';
    status.classList.toggle('failed', !saved);
}

function applyChange() {
    disarmRestore();
    refresh();
    report(saveShip(params, defaults), '✓ Salvo. Já vale no jogo.');
}

function disarmRestore() {
    clearTimeout(confirmTimer);
    delete restoreButton.dataset.armed;
    restoreButton.textContent = 'RESTAURAR NAVE ORIGINAL';
}

/* Two taps, so a stray thumb cannot throw away someone's design. */
restoreButton.addEventListener('click', () => {
    if (!restoreButton.dataset.armed) {
        restoreButton.dataset.armed = 'true';
        restoreButton.textContent = 'TOQUE DE NOVO PARA CONFIRMAR';
        confirmTimer = setTimeout(disarmRestore, CONFIRM_MS);
        return;
    }
    disarmRestore();
    fill(defaults);
    refresh();
    report(saveShip(params, defaults), '✓ Nave original restaurada.');
});

function circle(x, y, radius, style) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx[style]();
}

function drawGrid(originX, originY) {
    const { width, height } = canvas;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,255,136,.05)';
    ctx.beginPath();
    for (let x = originX % zoom; x <= width; x += zoom) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
    }
    for (let y = originY % zoom; y <= height; y += zoom) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
    }
    ctx.stroke();
}

function drawHitboxes() {
    ctx.save();
    ctx.setLineDash([0.5, 0.5]);
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = 'rgba(0,255,136,.8)';
    circle(params.hitCX, params.hitCY, params.hitR, 'stroke');
    ctx.fillStyle = '#ff4444';
    circle(params.hitCX, params.hitCY, 0.25, 'fill');
    if (views.spikes.checked) {
        ctx.strokeStyle = 'rgba(255,120,0,.9)';
        ctx.fillStyle = 'rgba(255,140,0,.9)';
        for (const side of [1, -1]) {
            circle(side * params.spikeTX, params.spikeTY, params.killR, 'stroke');
            circle(side * params.spikeTX, params.spikeTY, 0.2, 'fill');
        }
    }
    ctx.restore();
}

function render() {
    requestAnimationFrame(render);
    frame++;
    const { width, height } = canvas;
    const originX = width / 2;
    const originY = Math.round(height * 0.55);
    const glow = (blur) => blur * zoom * 0.5;

    ctx.fillStyle = '#000e08';
    ctx.fillRect(0, 0, width, height);
    drawGrid(originX, originY);

    ctx.save();
    ctx.translate(originX + offset.x * zoom, originY + offset.y * zoom);
    ctx.scale(zoom, zoom);
    ctx.save();
    paintBody(ctx, glow, ship, views.spikes.checked);
    ctx.restore();
    if (views.spikes.checked) {
        ctx.save();
        paintSpikes(ctx, glow, ship);
        ctx.restore();
    }
    ctx.save();
    paintFlame(ctx, glow, ship, Math.floor(frame / 2) % FLAME_FRAMES);
    ctx.restore();
    if (views.hitbox.checked) drawHitboxes();
    ctx.restore();
}

function setZoom(value) {
    zoom = Math.max(1, Math.min(30, value));
    $('zoomLabel').textContent = `${zoom}×`;
}

$('zoomOut').addEventListener('click', () => setZoom(zoom - 1));
$('zoomIn').addEventListener('click', () => setZoom(zoom + 1));
canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    setZoom(zoom + (event.deltaY < 0 ? 1 : -1));
}, { passive: false });

canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const unit = canvas.width / canvas.getBoundingClientRect().width / zoom;
    offset = { x: offset.x + (event.clientX - drag.x) * unit, y: offset.y + (event.clientY - drag.y) * unit };
    drag = { x: event.clientX, y: event.clientY };
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });
$('centerBtn').addEventListener('click', () => { offset = { x: 0, y: 0 }; });

for (const control of controls) {
    if (control.type === 'range') [control.min, control.max] = NUMBER_LIMITS[control.id];
    control.addEventListener('input', applyChange);
}

fill(parseSavedShip(readSavedShip(), defaults) || defaults);
refresh();
render();
