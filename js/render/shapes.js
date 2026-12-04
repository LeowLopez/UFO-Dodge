/* Path helpers shared by the game and the plane editor. */

export function tracePolygon(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
}

/** Fills one spike in local coordinates; the tip points at +X. */
export function fillSpike(ctx, shape, width, length) {
    const w = width;
    const h = length;
    ctx.beginPath();
    switch (shape) {
        case 'blade':
            ctx.moveTo(h, 0);
            ctx.quadraticCurveTo(h * 0.55, -w * 0.65, 0, -w * 0.3);
            ctx.lineTo(0, w * 0.5);
            ctx.quadraticCurveTo(h * 0.35, w * 0.25, h, 0);
            break;
        case 'claw':
            ctx.moveTo(h, -w * 0.15);
            ctx.quadraticCurveTo(h * 0.5, -w * 0.8, 0, -w * 0.5);
            ctx.lineTo(0, w * 0.45);
            ctx.quadraticCurveTo(h * 0.4, w * 0.3, h * 0.85, w * 0.1);
            break;
        case 'diamond':
            ctx.moveTo(h, 0);
            ctx.lineTo(h * 0.5, -w * 0.5);
            ctx.lineTo(0, 0);
            ctx.lineTo(h * 0.5, w * 0.5);
            break;
        case 'fan':
            ctx.moveTo(h, 0);
            ctx.lineTo(0, -w * 0.3);
            ctx.lineTo(0, w * 0.3);
            break;
        default: // triangle
            ctx.moveTo(h, 0);
            ctx.lineTo(0, -w / 2);
            ctx.lineTo(0, w / 2);
    }
    ctx.closePath();
    ctx.fill();
}

/** The two side spines of the "fan" shape. */
export function fillFanSpines(ctx, width, length) {
    for (const direction of [-1, 1]) {
        ctx.save();
        ctx.rotate(direction * 0.45);
        ctx.globalAlpha *= 0.7;
        ctx.beginPath();
        ctx.moveTo(length * 0.8, 0);
        ctx.lineTo(0, -width * 0.25);
        ctx.lineTo(0, width * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}
