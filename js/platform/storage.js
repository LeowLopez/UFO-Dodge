/* localStorage that never throws (private mode, blocked storage, quota). */

export const KEYS = {
    highScore: 'ufoDodgeHS',
    sound: 'ufoDodgeSound',
    bombX: 'ufoBombX',
    bombY: 'ufoBombY'
};

export function readNumber(key, fallback) {
    try {
        const value = Number.parseFloat(localStorage.getItem(key));
        return Number.isFinite(value) ? value : fallback;
    } catch {
        return fallback;
    }
}

export function write(key, value) {
    try {
        localStorage.setItem(key, String(value));
    } catch {
        /* progress is simply not persisted */
    }
}
