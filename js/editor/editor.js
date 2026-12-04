/* Plane editor: live preview drawn with the same painters the game uses. */

import { readShipConfig } from '../core/ship-config.js';
import { FLAME_FRAMES, paintBody, paintFlame, paintSpikes } from '../render/sprites.js';
import { configFromParams, generateConfigFile, paramsFromConfig } from './config-file.js';

const $ = (id) => document.getElementById(id);
const canvas = $('previewCanvas');
const ctx = canvas.getContext('2d');
const output = $('codeOut');
const controls = [...document.querySelectorAll('[data-param], #showSpikes, #showHit')];

let zoom = 8;
let offset = { x: 0, y: 0 };
let drag = null;
let frame = 0;

/* Start from the ship currently in plane-config.js, not from factory defaults. */
const initial = paramsFromConfig(globalThis);
for (const control of controls) {
    if (control.id in initial) control.value = initial[control.id];
}

function readParams() {
    const params = {};
    for (const control of controls) {
        if (control.type === 'checkbox') params[control.id] = control.checked;
        else if (control.type === 'range') params[control.id] = Number(control.value);
        else params[control.id] = control.value;
    }
    return params;
}

let params;
let ship;

function refresh() {
    params = readParams();
    ship = readShipConfig(configFromParams(params));
    output.value = generateConfigFile(params);
    for (const control of controls) {
        const label = $(`${control.id}_v`);
        if (label) label.textContent = control.value;
    }
}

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
    ctx.strokeStyle = 'rgba(0,255,136,.2)';
    ctx.beginPath();
    ctx.moveTo(originX, 0);
    ctx.lineTo(originX, height);
    ctx.moveTo(0, originY);
    ctx.lineTo(width, originY);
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
    if (params.showSpikes) {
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
    const centerX = originX + offset.x * zoom;
    const centerY = originY + offset.y * zoom;
    const glow = (blur) => blur * zoom * 0.5;

    ctx.fillStyle = '#000e08';
    ctx.fillRect(0, 0, width, height);
    drawGrid(originX, originY);

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(zoom, zoom);
    ctx.save();
    paintBody(ctx, glow, ship, params.showSpikes);
    ctx.restore();
    if (params.showSpikes) {
        ctx.save();
        paintSpikes(ctx, glow, ship);
        ctx.restore();
    }
    ctx.save();
    paintFlame(ctx, glow, ship, Math.floor(frame / 2) % FLAME_FRAMES);
    ctx.restore();
    if (params.showHit) drawHitboxes();
    ctx.fillStyle = 'rgba(255,200,0,.85)';
    for (const [x, y] of ship.body) circle(x, y, 0.22, 'fill');
    ctx.restore();

    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = 'rgba(255,200,0,.6)';
    for (const [x, y] of ship.body) {
        ctx.textAlign = x >= 0 ? 'left' : 'right';
        ctx.fillText(`(${x},${y})`, centerX + x * zoom + (x >= 0 ? 5 : -5), centerY + y * zoom - 5);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,255,136,.45)';
    ctx.fillText(`zoom ${zoom}×`, 8, height - 8);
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
canvas.addEventListener('dblclick', () => { offset = { x: 0, y: 0 }; });
$('centerBtn').addEventListener('click', () => { offset = { x: 0, y: 0 }; });

function flash(button, message) {
    const original = button.dataset.label ||= button.textContent;
    button.textContent = message;
    setTimeout(() => { button.textContent = original; }, 2000);
}

$('copyBtn').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    try {
        await navigator.clipboard.writeText(output.value);
        flash(button, '✓ COPIADO!');
    } catch {
        output.select();
        flash(button, 'SELECIONADO');
    }
});

$('dlBtn').addEventListener('click', (event) => {
    const url = URL.createObjectURL(new Blob([output.value], { type: 'text/javascript' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'plane-config.js';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash(event.currentTarget, '✓ SALVO!');
});

for (const control of controls) control.addEventListener('input', refresh);

refresh();
render();
