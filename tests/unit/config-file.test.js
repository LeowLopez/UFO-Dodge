import test from 'node:test';
import assert from 'node:assert/strict';
import { generateConfigFile, paramsFromConfig } from '../../js/editor/config-file.js';
import { loadConfig } from './helpers.js';

test('the editor round-trips the current plane-config.js without changing the ship', () => {
    const current = loadConfig();
    const regenerated = loadConfig(generateConfigFile(paramsFromConfig(current)));
    assert.deepEqual(regenerated, current);
});
