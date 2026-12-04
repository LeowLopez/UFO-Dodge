/*
 * End-to-end checks in a real Chromium, emulating a phone with touch.
 * Usage: npm run test:e2e   (CHROME_PATH selects a browser; SHOTS saves screenshots)
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};

const server = http.createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = path.join(root, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    try {
        if (!file.startsWith(root)) throw new Error('outside root');
        const body = await readFile(file);
        response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
        response.end(body);
    } catch {
        response.writeHead(404);
        response.end();
    }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const shots = process.env.SHOTS;
const failures = [];

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

async function open(options, url = 'index.html?debug') {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(base + url);
    await page.evaluate(() => document.fonts.ready);
    return { context, page, errors };
}

async function check(name, options, body, url) {
    const session = await open(options, url);
    try {
        await body(session);
        assert.deepEqual(session.errors, [], 'no page errors or CSP violations');
        console.log(`ok   ${name}`);
    } catch (error) {
        failures.push(name);
        console.log(`FAIL ${name}\n     ${error.message}`);
    } finally {
        await session.context.close();
    }
}

const state = (page, pick) => page.evaluate(`(() => { const s = window.ufoDebug.game.state; return ${pick}; })()`);
const wait = (page, ms) => page.waitForTimeout(ms);
const calm = (page) => page.evaluate(() => {
    // Keeps the ship alive and the sky empty while controls are being measured.
    window.calmTimer = setInterval(() => {
        const s = window.ufoDebug.game.state;
        s.obstacles.length = s.bullets.length = s.pickups.length = 0;
    }, 5);
});

async function touchSession(page) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 1]) => ({ x, y, id })) });
    return {
        start: (...p) => send('touchStart', p),
        move: (...p) => send('touchMove', p),
        end: (...p) => send('touchEnd', p)
    };
}

await check('phone: fits the screen without scrolling', PHONE, async ({ page }) => {
    await wait(page, 400);
    const m = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        return {
            scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
            w: innerWidth, h: innerHeight, canvas: box('#game').toJSON(), status: box('.status-bar').toJSON(),
            buttons: [...document.querySelectorAll('.hud button:not(.menu-btn), #menuBtn')].map((b) => [b.offsetWidth, b.offsetHeight])
        };
    });
    assert.ok(m.scrollW <= m.w && m.scrollH <= m.h, 'no scroll');
    assert.ok(m.canvas.width > m.w * 0.95, 'playfield uses the width');
    assert.ok(m.canvas.height > m.h * 0.8, 'playfield uses the height');
    assert.ok(m.status.bottom <= m.h + 0.5, 'status bar visible');
    assert.ok(await page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Orbitron') && f.status === 'loaded')), 'local fonts load');
    assert.ok(m.buttons.every(([w, h]) => w >= 44 && h >= 44), 'touch targets');
    if (shots) await page.screenshot({ path: `${shots}/phone-idle.png` });
});

await check('phone: tap, hold, drag and two thumbs', PHONE, async ({ page }) => {
    const touch = await touchSession(page);
    await calm(page);
    await touch.start([300, 600]);
    await touch.end();
    await wait(page, 300);
    assert.equal(await state(page, 's.phase'), 'playing');
    assert.equal(await state(page, 'Math.round(s.plane.targetX)'), 310, 'tap nudges 30');

    await touch.start([60, 600]);
    await wait(page, 600);
    await touch.end();
    const held = await state(page, 's.plane.targetX');
    assert.ok(held < 150, `hold keeps moving, got ${held}`);

    await touch.start([100, 600]);
    for (let x = 100; x <= 220; x += 10) await touch.move([x, 600]);
    await wait(page, 200);
    const dragged = await state(page, 's.plane.targetX');
    const expected = held + 120 * (560 / 390) * 1.25;
    assert.ok(Math.abs(dragged - expected) < 25, `drag follows the finger: ${dragged} vs ${expected}`);
    await touch.end();

    const before = await state(page, 's.plane.targetX');
    await touch.start([40, 600, 1]);
    await touch.start([40, 600, 1], [340, 600, 2]);
    await wait(page, 500);
    assert.ok(await state(page, 's.plane.targetX') > before + 40, 'the newest finger steers');
    await touch.end([40, 600, 1]);
    await touch.end();
});

await check('phone: pause, menu and background tab', PHONE, async ({ page }) => {
    await calm(page);
    await page.tap('#stage', { position: { x: 300, y: 500 } });
    await wait(page, 200);
    await page.tap('#pauseBtn');
    await wait(page, 100);
    const score = await state(page, 's.score');
    await wait(page, 300);
    assert.equal(await state(page, 's.score'), score);
    if (shots) await page.screenshot({ path: `${shots}/phone-paused.png` });
    await page.tap('#resumeBtn');
    await wait(page, 200);
    assert.ok(await state(page, 's.score') > score);

    await page.tap('#menuBtn');
    assert.ok(await page.isVisible('#menu .guide'));
    assert.equal(await state(page, 's.paused'), true);
    if (shots) await page.screenshot({ path: `${shots}/phone-menu.png` });
    await page.tap('#menu .menu-head button');
    await page.tap('#resumeBtn');

    await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait(page, 100);
    assert.equal(await state(page, 's.paused'), true, 'auto-pause');
});

await check('phone: a busy mission, bomb button and game over', PHONE, async ({ page }) => {
    await page.tap('#stage', { position: { x: 300, y: 500 } });
    await page.evaluate(() => {
        const { game } = window.ufoDebug;
        game.state.score = 5200;
        game.state.speed = 7;
        game.state.hasSpikes = true;
        window.shielder = setInterval(() => { game.state.hasShield = true; }, 5);
    });
    await wait(page, 4000);
    await page.evaluate(() => { window.ufoDebug.game.state.hasBomb = true; window.ufoDebug.game.state.hasSpikes = true; });
    // Inventory changes made behind the game's back need one real event to repaint.
    await page.tap('#pauseBtn');
    await page.tap('#resumeBtn');
    await wait(page, 150);
    if (shots) await page.screenshot({ path: `${shots}/phone-playing.png` });
    assert.ok(await page.isVisible('#bombBtn'));
    await page.tap('#bombBtn');
    await wait(page, 100);
    assert.equal(await state(page, 's.hasBomb'), false);
    assert.ok(await page.isHidden('#bombBtn'));

    await page.evaluate(() => {
        clearInterval(window.shielder);
        const s = window.ufoDebug.game.state;
        s.hasShield = s.hasSpikes = false;
        s.obstacles.push({ id: -1, type: 'normal', x: s.plane.x, y: s.plane.y, px: s.plane.x, py: s.plane.y, r: 20, vx: 0, vy: 0.01 });
    });
    await wait(page, 2900);
    assert.equal(await state(page, 's.phase'), 'dead');
    if (shots) await page.screenshot({ path: `${shots}/phone-dead.png` });
    await page.tap('#stage', { position: { x: 100, y: 500 } });
    await wait(page, 200);
    assert.equal(await state(page, 's.phase'), 'playing');
});

for (const [name, viewport] of [['small phone', { width: 320, height: 568 }], ['landscape phone', { width: 844, height: 390 }], ['large landscape', { width: 932, height: 430 }]]) {
    await check(`${name}: everything stays on screen`, { ...PHONE, viewport }, async ({ page }) => {
        await wait(page, 300);
        const overflow = await page.evaluate(() => [...document.querySelectorAll('.hud button, .score dd, #game, .status-bar')]
            .filter((e) => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + 0.5 || e.getBoundingClientRect().bottom > innerHeight + 0.5))
            .map((e) => e.id || e.className));
        assert.deepEqual(overflow, []);
        if (shots) await page.screenshot({ path: `${shots}/${name.replace(' ', '-')}.png` });
    });
}

await check('desktop: sidebar and keyboard', { viewport: { width: 1366, height: 800 } }, async ({ page }) => {
    await wait(page, 300);
    assert.ok(await page.isVisible('#sidebar .guide'));
    assert.ok(await page.isHidden('#menuBtn'));
    await calm(page);
    await page.keyboard.down('ArrowLeft');
    await wait(page, 600);
    await page.keyboard.up('ArrowLeft');
    assert.ok(await state(page, 's.plane.targetX') < 160);
    await page.keyboard.press('KeyP');
    await wait(page, 100);
    assert.equal(await state(page, 's.paused'), true);
    if (shots) await page.screenshot({ path: `${shots}/desktop.png` });
});

await check('pwa: manifest, service worker and offline play', PHONE, async ({ page, context, errors }) => {
    const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
    for (const icon of manifest.icons) {
        assert.equal((await context.request.get(base + icon.src)).status(), 200, icon.src);
    }
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.ufoDebug);
    await page.tap('#stage', { position: { x: 300, y: 500 } });
    await wait(page, 300);
    assert.equal(await state(page, 's.phase'), 'playing');
    await page.goto(`${base}plane_editor.html`);
    assert.equal(await page.inputValue('#noseH'), '30');
    assert.deepEqual(errors, []);
});

/* Moves a control the way a finger would: new value plus an input event. */
const adjust = (page, id, value) => page.evaluate(([id, value]) => {
    const control = document.getElementById(id);
    control.value = value;
    control.dispatchEvent(new Event('input', { bubbles: true }));
}, [id, value]);

const savedShip = (page) => page.evaluate(() => localStorage.getItem('ufoDodgeShip'));
const shipInGame = (page) => page.evaluate(() => window.ufoDebug.ship);

await check('editor: opens with the current ship and works on a phone', PHONE, async ({ page }) => {
    await wait(page, 300);
    assert.equal(await page.inputValue('#spikeRot'), '-90');
    assert.equal(await page.inputValue('#spikeH'), '8');
    assert.equal(await savedShip(page), null, 'opening the editor saves nothing');
    assert.equal(await page.locator('textarea, [download], #dlBtn, #copyBtn').count(), 0, 'nothing to download');
    assert.equal(await page.locator('#showHit, #hitR, #hitCX, #hitCY, #spikeTX, #spikeTY, #killR').count(), 0, 'no collision controls');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (shots) await page.screenshot({ path: `${shots}/editor.png` });
}, 'plane_editor.html');

await check('editor: changes are saved, flown in the game and can be restored', PHONE, async ({ page }) => {
    await adjust(page, 'noseH', '40');
    await adjust(page, 'colOff', '#ff0000');
    assert.match(await page.textContent('#saveStatus'), /Salvo/);

    await page.reload();
    assert.equal(await page.inputValue('#noseH'), '40', 'survives a reload');

    await page.goto(`${base}index.html?debug`);
    await page.waitForFunction(() => window.ufoDebug);
    let ship = await shipInGame(page);
    assert.equal(ship.body[0][1], -40);
    assert.equal(ship.colorUnarmed, '#ff0000');

    await page.tap('#menuBtn');
    await page.tap('#menu a[href="plane_editor.html"]');
    await page.waitForSelector('#restoreBtn');
    await page.locator('#restoreBtn').tap();
    assert.notEqual(await savedShip(page), null, 'one tap only asks');
    await page.locator('#restoreBtn').tap();
    assert.equal(await savedShip(page), null);
    assert.equal(await page.inputValue('#noseH'), '30');

    await page.locator('.actions a.play').tap();
    await page.waitForURL(/index\.html$/);
    await page.goto(`${base}index.html?debug`);
    await page.waitForFunction(() => window.ufoDebug);
    ship = await shipInGame(page);
    assert.equal(ship.body[0][1], -30);
}, 'plane_editor.html');

await check('saved data cannot change the collision area', PHONE, async ({ page }) => {
    const hitbox = () => page.evaluate(() => {
        const { bodyRadius, hitCX, hitCY, spikeL, spikeR, killRadius } = window.ufoDebug.ship;
        return { bodyRadius, hitCX, hitCY, spikeL, spikeR, killRadius };
    });
    await page.waitForFunction(() => window.ufoDebug);
    const original = await hitbox();
    await page.evaluate(() => localStorage.setItem('ufoDodgeShip',
        JSON.stringify({ version: 1, params: { noseH: 42, hitR: 6, killR: 14, spikeTX: 40 } })));
    await page.reload();
    await page.waitForFunction(() => window.ufoDebug);
    assert.equal((await shipInGame(page)).body[0][1], -42, 'the look did change');
    assert.deepEqual(await hitbox(), original);
});

await check('a damaged saved ship falls back to the default', PHONE, async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('ufoDodgeShip', '{broken'));
    await page.reload();
    await page.waitForFunction(() => window.ufoDebug);
    assert.equal((await shipInGame(page)).body[0][1], -30);
});

await browser.close();
server.close();
if (failures.length) {
    console.log(`\n${failures.length} failed`);
    process.exit(1);
}
console.log('\nall end-to-end checks passed');
