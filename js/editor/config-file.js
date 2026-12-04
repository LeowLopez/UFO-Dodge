/*
 * Both directions between the editor controls and plane-config.js.
 * Pure functions, so the round trip is covered by unit tests.
 */

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',');

function parseRgba(text) {
    const [r, g, b, a = 1] = text.slice(text.indexOf('(') + 1, text.indexOf(')')).split(',').map(Number);
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    return { hex, percent: Math.round(a * 100) };
}

/** Control values that reproduce an existing configuration. */
export function paramsFromConfig(c) {
    const body = c.PLANE_POLYGON;
    const cockpit = c.COCKPIT_POLYGON;
    const glass = parseRgba(c.COCKPIT_GLASS_COLOR);
    const rim = parseRgba(c.COCKPIT_RIM_COLOR);
    const line1 = parseRgba(c.COCKPIT_LINE_COLOR_1);
    const line2 = parseRgba(c.COCKPIT_LINE_COLOR_2);
    return {
        noseH: -body[0][1],
        shouldW: body[1][0], shouldY: body[1][1],
        wingX: body[2][0], wingRY: body[2][1], wingBY: body[3][1],
        tailW: body[4][0], tailD: body[5][1], tailN: body[5][1] - body[6][1],
        ckTopY: cockpit[0][1], ckW: cockpit[1][0], ckBotY: cockpit[2][1],
        colCkGlass: glass.hex,
        colCkRim: rim.hex, ckRimA: rim.percent,
        colCkL1: line1.hex, ckL1A: line1.percent,
        colCkL2: line2.hex, ckL2A: line2.percent,
        spikeShape: c.SPIKE_SHAPE,
        spikeH: c.SPIKE_H, spikeW: c.SPIKE_W,
        spikeRot: Math.round(c.SPIKE_ROT * 180 / Math.PI),
        spikeAX: c.SPIKE_ANCHOR_X, spikeAY: c.SPIKE_ANCHOR_Y,
        colSpike: c.SPIKE_COLOR, colSpikeGlow: c.SPIKE_GLOW_COLOR,
        spikeGlow: c.SPIKE_GLOW_BLUR, colSpikeCore: parseRgba(c.SPIKE_CORE_COLOR).hex,
        colOff: c.PLANE_COLOR_UNARMED, colOn: c.PLANE_COLOR_ARMED,
        colGlow: c.PLANE_GLOW_COLOR, glowBlur: c.PLANE_GLOW_BLUR,
        hitR: c.BODY_RADIUS, hitCX: c.BODY_HIT_CX, hitCY: c.BODY_HIT_CY,
        spikeTX: c.SPIKE_R.x, spikeTY: c.SPIKE_R.y, killR: c.KILL_RADIUS
    };
}

/** The globals plane-config.js declares, computed from the controls. */
export function configFromParams(p) {
    const thrusterBase = p.wingBY + p.noseH * 0.1;
    return {
        BODY_RADIUS: p.hitR,
        BODY_HIT_CX: p.hitCX,
        BODY_HIT_CY: p.hitCY,
        SPIKE_R: { x: p.spikeTX, y: p.spikeTY },
        SPIKE_L: { x: -p.spikeTX, y: p.spikeTY },
        KILL_RADIUS: p.killR,
        PLANE_POLYGON: [
            [0, -p.noseH], [p.shouldW, p.shouldY], [p.wingX, p.wingRY], [p.wingX, p.wingBY],
            [p.tailW, p.wingBY], [Math.round(p.tailW / 2), p.tailD], [0, p.tailD - p.tailN],
            [-Math.round(p.tailW / 2), p.tailD], [-p.tailW, p.wingBY],
            [-p.wingX, p.wingBY], [-p.wingX, p.wingRY], [-p.shouldW, p.shouldY]
        ],
        PLANE_COLOR_UNARMED: p.colOff,
        PLANE_COLOR_ARMED: p.colOn,
        PLANE_GLOW_COLOR: p.colGlow,
        PLANE_GLOW_BLUR: p.glowBlur,
        COCKPIT_POLYGON: [[0, p.ckTopY], [p.ckW, p.ckTopY + 10], [0, p.ckBotY], [-p.ckW, p.ckTopY + 10]],
        COCKPIT_GLASS_COLOR: `rgba(${hexToRgb(p.colCkGlass)},.9)`,
        COCKPIT_RIM_COLOR: `rgba(${hexToRgb(p.colCkRim)},${(p.ckRimA / 100).toFixed(2)})`,
        COCKPIT_LINE_COLOR_1: `rgba(${hexToRgb(p.colCkL1)},${(p.ckL1A / 100).toFixed(2)})`,
        COCKPIT_LINE_COLOR_2: `rgba(${hexToRgb(p.colCkL2)},${(p.ckL2A / 100).toFixed(2)})`,
        COCKPIT_LINE_TOP_Y: -p.noseH + 2,
        COCKPIT_LINE_BOT_Y: p.wingBY,
        COCKPIT_WING_Y: p.wingBY,
        COCKPIT_WING_X: p.wingX,
        SPIKE_SHAPE: p.spikeShape,
        SPIKE_W: p.spikeW,
        SPIKE_H: p.spikeH,
        SPIKE_ROT: Number((p.spikeRot * Math.PI / 180).toFixed(5)),
        SPIKE_ANCHOR_X: p.spikeAX,
        SPIKE_ANCHOR_Y: p.spikeAY,
        SPIKE_COLOR: p.colSpike,
        SPIKE_GLOW_COLOR: p.colSpikeGlow,
        SPIKE_GLOW_BLUR: p.spikeGlow,
        SPIKE_CORE_COLOR: `rgba(${hexToRgb(p.colSpikeCore)},.8)`,
        THRUSTER_CENTER_Y: p.wingBY,
        THRUSTER_INNER_R1: Math.trunc(thrusterBase),
        THRUSTER_INNER_R2: Math.trunc(thrusterBase + 4),
        THRUSTER_OUTER_R1: Math.trunc(thrusterBase),
        THRUSTER_OUTER_R2: Math.trunc(thrusterBase + 6),
        THRUSTER_GLOW_COLOR: '#ff9900',
        THRUSTER_GLOW_BLUR_BASE: 18,
        THRUSTER_GLOW_BLUR_PULSE: 14
    };
}

const SECTIONS = [
    ['HITBOX', ['BODY_RADIUS', 'BODY_HIT_CX', 'BODY_HIT_CY', 'SPIKE_R', 'SPIKE_L', 'KILL_RADIUS']],
    ['CORPO', ['PLANE_POLYGON', 'PLANE_COLOR_UNARMED', 'PLANE_COLOR_ARMED', 'PLANE_GLOW_COLOR', 'PLANE_GLOW_BLUR']],
    ['COCKPIT', ['COCKPIT_POLYGON', 'COCKPIT_GLASS_COLOR', 'COCKPIT_RIM_COLOR', 'COCKPIT_LINE_COLOR_1', 'COCKPIT_LINE_COLOR_2', 'COCKPIT_LINE_TOP_Y', 'COCKPIT_LINE_BOT_Y', 'COCKPIT_WING_Y', 'COCKPIT_WING_X']],
    ['SPIKES', ['SPIKE_SHAPE', 'SPIKE_W', 'SPIKE_H', 'SPIKE_ROT', 'SPIKE_ANCHOR_X', 'SPIKE_ANCHOR_Y', 'SPIKE_COLOR', 'SPIKE_GLOW_COLOR', 'SPIKE_GLOW_BLUR', 'SPIKE_CORE_COLOR']],
    ['THRUSTER (parâmetros do estilo original)', ['THRUSTER_CENTER_Y', 'THRUSTER_INNER_R1', 'THRUSTER_INNER_R2', 'THRUSTER_OUTER_R1', 'THRUSTER_OUTER_R2', 'THRUSTER_GLOW_COLOR', 'THRUSTER_GLOW_BLUR_BASE', 'THRUSTER_GLOW_BLUR_PULSE']]
];

function literal(name, value) {
    if (Array.isArray(value)) return `[\n${value.map(([x, y]) => `  [${x},${y}]`).join(',\n')}\n]`;
    if (typeof value === 'object') return `{ x: ${value.x}, y: ${value.y} }`;
    if (typeof value === 'string') return `'${value}'`;
    return name === 'SPIKE_ROT' ? value.toFixed(5) : String(value);
}

/** The text of plane-config.js. */
export function generateConfigFile(params) {
    const config = configFromParams(params);
    const lines = ['// plane-config.js — Plane Editor v5', '// Gerado automaticamente — não editar manualmente.'];
    for (const [title, names] of SECTIONS) {
        lines.push('', `// ── ${title} ──`);
        for (const name of names) lines.push(`var ${name} = ${literal(name, config[name])};`);
    }
    return `${lines.join('\n')}\n`;
}
