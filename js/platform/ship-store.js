/* Where the player's ship lives: this browser only. */

import { sameParams, serializeShip } from '../core/ship-params.js';

export const SHIP_KEY = 'ufoDodgeShip';

export function readSavedShip() {
    try {
        return localStorage.getItem(SHIP_KEY);
    } catch {
        return null;
    }
}

/**
 * Persists the controls and reports whether the browser accepted them. A ship
 * identical to the default is not stored, so it keeps following new releases.
 */
export function saveShip(params, defaults) {
    try {
        if (sameParams(params, defaults)) localStorage.removeItem(SHIP_KEY);
        else localStorage.setItem(SHIP_KEY, serializeShip(params));
        return true;
    } catch {
        return false;
    }
}
