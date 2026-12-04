import test from 'node:test';
import assert from 'node:assert/strict';
import { COLLISION_KEYS, configFromParams, NUMBER_LIMITS, paramsFromConfig, parseSavedShip, resolveShipConfig, serializeShip } from '../../js/core/ship-params.js';
import { loadConfig } from './helpers.js';

const base = loadConfig();
const defaults = paramsFromConfig(base);
const plain = (value) => JSON.parse(JSON.stringify(value));

test('the controls reproduce plane-config.js exactly', () => {
    assert.deepEqual(plain(configFromParams(defaults, base)), base);
});

test('the default ship fits inside the editor limits', () => {
    for (const [key, [min, max]] of Object.entries(NUMBER_LIMITS)) {
        assert.ok(defaults[key] >= min && defaults[key] <= max, `${key} = ${defaults[key]}`);
    }
});

test('a saved ship is what the game flies', () => {
    const config = resolveShipConfig(base, serializeShip({ ...defaults, noseH: 40, colOn: '#ff0000' }));
    assert.equal(config.PLANE_POLYGON[0][1], -40);
    assert.equal(config.PLANE_COLOR_ARMED, '#ff0000');
});

test('damaged or hostile saved data cannot break the game', () => {
    for (const text of [null, '', '{', '42', 'null', '{"version":99,"params":{}}']) {
        assert.equal(resolveShipConfig(base, text), base, String(text));
    }
    const params = parseSavedShip(serializeShip({ noseH: 9999, shouldW: -5, spikeH: 'x', colOff: 'url(x)', spikeShape: 'nuke', extra: 1 }), defaults);
    assert.equal(params.noseH, NUMBER_LIMITS.noseH[1]);
    assert.equal(params.shouldW, NUMBER_LIMITS.shouldW[0]);
    assert.equal(params.spikeH, defaults.spikeH);
    assert.equal(params.colOff, defaults.colOff);
    assert.equal(params.spikeShape, defaults.spikeShape);
    assert.equal('extra' in params, false);
});

test('neither the controls nor saved data can change the collision area', () => {
    const tampered = { ...defaults, noseH: 42, wingX: 36, spikeAX: -36, hitR: 6, hitCX: 20, hitCY: -20, spikeTX: 40, spikeTY: 16, killR: 14 };
    const config = resolveShipConfig(base, serializeShip({ ...tampered, BODY_RADIUS: 1, KILL_RADIUS: 99 }));
    assert.equal(config.PLANE_POLYGON[0][1], -42, 'the look did change');
    for (const key of COLLISION_KEYS) assert.deepEqual(config[key], base[key], key);
});
