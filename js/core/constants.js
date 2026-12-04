/* Game tuning. Speeds and durations are expressed per simulation tick (60 Hz). */

export const WIDTH = 560;
export const MIN_HEIGHT = 620;
export const MAX_HEIGHT = 1140;
export const TICK_MS = 1000 / 60;

export const PLANE_MARGIN = 22;
export const TAP_STEP = 30;
export const HOLD_DELAY_TICKS = 10;
export const HOLD_SPEED = 9;
export const HOLD_RELEASE_GLIDE = 10;
export const FOLLOW_IDLE = 0.12;
export const FOLLOW_TAP = 0.18;
export const FOLLOW_DRAG = 0.4;

export const MAX_SPEED = 10;
export const SPEED_STEP_SCORE = 500;
export const MILESTONE_SCORE = 1000;
export const BULLET_SPEED = 4.5;
export const ELITE_SECOND_SHOT_TICKS = 72;
export const RESTART_DELAY_TICKS = 150;

export const UFO_COLORS = {
    normal: '#ff4444',
    zigzag: '#ff6600',
    elite: '#ff00ff',
    kamikaze: '#ff8800',
    mother: '#00aaff'
};

export const SPIKE_BONUS = {
    normal: { points: 100, color: '#ffffff' },
    zigzag: { points: 150, color: '#ff9944' },
    mother: { points: 200, color: '#88ddff' },
    kamikaze: { points: 350, color: '#ff6600' },
    elite: { points: 500, color: '#ff88ff' }
};
