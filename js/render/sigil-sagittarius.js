// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Celestial Archer renderer for the Sagittarius Eight Stars union.
// Reads window._sagUnionView and renders with pre-baked sprites, fixed pools, zero shadowBlur, and zero ctx.filter.

// Teapot asterism layout above the ship during charge and ready phases.
const _SAG_TEAPOT_ARC = [
    [-46, -12], [-30, -34], [-14, -46], [4, -50],
    [22, -44], [38, -32], [48, -14], [14, -26]
];
const _SAG_TEAPOT_EDGES = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6],
    [2, 7], [3, 7], [4, 7], [1, 7], [5, 7]
];

// Constellation skeleton edges connecting the 8 anatomical joint stars on the archer.
const _SAG_SKEL_EDGES = [
    [0, 1], [1, 2], [0, 3], [2, 3],
    [3, 4], [4, 5], [5, 3], [3, 6], [6, 7]
];

// Spirit silk ribbon palette matching reference/spirit-silk.js.
const _SAG_SILK_STRANDS = [
    { src: 0, ox: -6, oy: -25, len: 0.44, w: 3.4, ph: 0.0, ang: 2.60, col: 'rgba(255,255,255,' },
    { src: 0, ox: -8, oy: -22, len: 0.40, w: 2.8, ph: 0.8, ang: 2.74, col: 'rgba(200,255,220,' },
    { src: 0, ox: -9, oy: -18, len: 0.36, w: 2.3, ph: 1.5, ang: 2.88, col: 'rgba(100,255,160,' },
    { src: 1, ox: -11, oy: -11, len: 0.56, w: 3.6, ph: 0.4, ang: 2.46, col: 'rgba(200,255,220,' },
    { src: 1, ox: -12, oy: -7, len: 0.50, w: 3.0, ph: 1.2, ang: 2.60, col: 'rgba(100,255,160,' },
    { src: 1, ox: -12, oy: -2, len: 0.44, w: 2.2, ph: 2.1, ang: 2.75, col: 'rgba(45,255,115,' },
    { src: 2, ox: -34, oy: 15, len: 0.34, w: 2.8, ph: 2.8, ang: 2.32, col: 'rgba(100,255,160,' }
];

const _SAG_BASE_AIM = -68 * Math.PI / 180;
const _SAG_AIM_MIN = -115 * Math.PI / 180;
const _SAG_AIM_MAX = 0;

// Wing ribbons the ship wears while fused.
const _SAG_WING_COLS = ['rgba(255,255,255,', 'rgba(200,255,220,', 'rgba(100,255,160,', 'rgba(255,224,150,'];
// The archer stays whole for this long after the hit, then dissolves over the rest of the outro.
const _SAG_HOLD_MS = 400;

const _SAG_FX_CAP = 64;
const _SAG_PT_CAP = 144;
const _SAG_RIFT_CAP = 48;
const _SAG_ARROW_TRAIL_LEN = 7;

// Fast deterministic PRNG for baking nebula stars and spawning motes without garbage.
let _sagRng = 0x51a7f3c9;
function _sagRand() {
    _sagRng ^= _sagRng << 13;
    _sagRng ^= _sagRng >>> 17;
    _sagRng ^= _sagRng << 5;
    return (_sagRng >>> 0) / 4294967296;
}

function _sagGfx() {
    const raw = typeof _gfxLevel !== 'undefined' ? _gfxLevel : (window._gfxLevel || 0);
    return raw < 0 ? 0 : (raw > 4 ? 4 : raw | 0);
}

function _sagReduced() {
    if (typeof _saGfx === 'function' && _saGfx().reduced) return true;
    const o = window._fxOpts;
    return !!(o && o.reducedMotion);
}

function _sagClamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
}

function _sagEaseOutCubic(t) {
    const u = 1 - _sagClamp(t, 0, 1);
    return 1 - u * u * u;
}

function _sagEaseInOutQuad(t) {
    const x = _sagClamp(t, 0, 1);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) * 0.5;
}

// Pre-allocated renderer state and fixed object pools.
const _sagState = {
    time: 0,
    prevPhase: 'off',
    prevVolley: -1,
    prevArrowCount: 0,
    prevFinisher: false,

    anchorX: 0,
    anchorY: 0,
    anchorInit: false,
    velX: 0,
    velY: 0,

    aimAngle: _SAG_BASE_AIM,
    drawPull: 0,
    volleyTimer: 0,
    bowFlash: 0,
    stringVib: 0,
    recoilDist: 0,
    recoilDirX: 0,
    recoilDirY: 0,
    extendFlash: 0,
    ambientTimer: 0,
    outroDustTimer: 0,

    // Cached world positions of the 8 anatomical joint stars.
    jointX: new Float32Array(8),
    jointY: new Float32Array(8),
    // Cached world positions of the 8 charge stars above the ship.
    arcX: new Float32Array(8),
    arcY: new Float32Array(8),
    starFlash: new Float32Array(8),

    // Key bow, arm, and head points in world coordinates.
    fShX: 0, fShY: 0,
    rShX: 0, rShY: 0,
    gripX: 0, gripY: 0,
    nockX: 0, nockY: 0,
    tipUpX: 0, tipUpY: 0,
    tipDnX: 0, tipDnY: 0,
    eye1X: 0, eye1Y: 0,
    eye2X: 0, eye2Y: 0,
    chestX: 0, chestY: 0,
    archerScale: 5,
    // 1 faces right, -1 mirrors the archer toward a mark on the left.
    face: 1,
    archerOn: false,
    ringX: new Float32Array(8),
    ringY: new Float32Array(8),

    // Dimensional rift polyline left behind the finisher arrow.
    riftX: new Float32Array(_SAG_RIFT_CAP),
    riftY: new Float32Array(_SAG_RIFT_CAP),
    riftJit: new Float32Array(_SAG_RIFT_CAP),
    riftCount: 0,
    riftLife: 0,
    riftMax: 600,
    riftLastX: 0,
    riftLastY: 0,

    // Light lance from the bow to the struck foe, so a point blank shot still reads.
    lanceX: 0, lanceY: 0, lanceTX: 0, lanceTY: 0, lanceMs: 0,

    // Finisher hit mega-constellation burst state.
    hitBurstActive: false,
    hitBurstX: 0,
    hitBurstY: 0,
    hitBurstAge: 0,
    hitBurstR: 200,
    hitBurstStarsX: new Float32Array(8),
    hitBurstStarsY: new Float32Array(8),
    hitBurstShattered: false,

    fxPool: [],
    fxCursor: 0,
    ptPool: [],
    ptCursor: 0,

    // Baked sprite cache keyed by canvas dimensions.
    bakeW: 0,
    bakeH: 0,
    bakeScale: 0,
    sprites: null
};

for (let i = 0; i < _SAG_FX_CAP; i++) {
    _sagState.fxPool.push({
        active: false, kind: 0, x: 0, y: 0, tx: 0, ty: 0,
        cx: 0, cy: 0, life: 0, max: 1, index: 0, r0: 0, r1: 0, angle: 0
    });
}
for (let i = 0; i < _SAG_PT_CAP; i++) {
    _sagState.ptPool.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0,
        life: 0, max: 1, size: 3, kind: 0, tx: 0, ty: 0, homing: false
    });
}

// Transient effect kind codes.
const _SAG_K_STAR_FLY = 1;
const _SAG_K_WAVE = 2;
const _SAG_K_SPARK = 3;
const _SAG_K_EXTEND = 4;
const _SAG_K_CROSS = 5;

function _sagAllocFx(kind, x, y, maxLife) {
    const f = _sagState.fxPool[_sagState.fxCursor];
    _sagState.fxCursor = (_sagState.fxCursor + 1) % _SAG_FX_CAP;
    f.active = true;
    f.kind = kind;
    f.x = x; f.y = y;
    f.tx = x; f.ty = y;
    f.cx = x; f.cy = y;
    f.life = maxLife;
    f.max = maxLife > 0 ? maxLife : 1;
    f.index = 0;
    f.r0 = 10; f.r1 = 100;
    f.angle = 0;
    return f;
}

// Particle kinds: 0 gold dust, 1 blue star, 2 mint silk mote, 3 shatter shard.
function _sagSpawnPt(x, y, vx, vy, life, size, kind, homing, tx, ty) {
    const p = _sagState.ptPool[_sagState.ptCursor];
    _sagState.ptCursor = (_sagState.ptCursor + 1) % _SAG_PT_CAP;
    p.active = true;
    p.x = x; p.y = y;
    p.vx = vx; p.vy = vy;
    p.life = life;
    p.max = life > 0 ? life : 1;
    p.size = size;
    p.kind = kind;
    p.homing = !!homing;
    p.tx = tx || 0;
    p.ty = ty || 0;
    return p;
}

// Compute archer display scale from canvas dimensions.
function _sagComputeScale(W, H) {
    const portrait = H > W * 1.15;
    const targetH = H * (portrait ? 0.40 : 0.55);
    // Normalized archer spans ~98 units tall and ~96 units wide.
    const maxHByWidth = (W * 0.94) / 0.96;
    const archerH = Math.min(targetH, maxHByWidth);
    return archerH / 100;
}

// The archer is posed facing right; this mirrors a posed x when it faces left.
function _sagWorldX(x) {
    return _sagState.face < 0 ? _sagState.chestX * 2 - x : x;
}

// 0..1 pull of the great bow, starting once the archer has formed.
function _sagChargeT(ms) {
    return _sagClamp((ms - 400) / (SAG_DRAW_MS - 400), 0, 1);
}

// Create an offscreen canvas during sprite baking only.
function _sagMakeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.ceil(w));
    c.height = Math.max(2, Math.ceil(h));
    return c;
}

// Anatomical silhouette paths in normalized archer units (100 units = full height, origin at chest).

function _sagPathHorse(ctx) {
    ctx.beginPath();
    // Back waist blending into arched equine croup.
    ctx.moveTo(-7, 8);
    ctx.bezierCurveTo(-18, 7, -30, 7, -36, 14);
    // Muscular hindquarters down to far hind hock and slender tapered hoof.
    ctx.bezierCurveTo(-41, 20, -40, 29, -35, 36);
    ctx.bezierCurveTo(-39, 43, -43, 49, -45, 56);
    ctx.lineTo(-40, 56);
    ctx.bezierCurveTo(-36, 48, -32, 42, -29, 36);
    // Near hind leg descending dynamically.
    ctx.bezierCurveTo(-27, 42, -25, 49, -22, 57);
    ctx.lineTo(-17, 56);
    ctx.bezierCurveTo(-19, 47, -20, 39, -19, 32);
    // Athletic flank and belly sweeping upward into deep equine chest.
    ctx.bezierCurveTo(-10, 29, 2, 28, 12, 23);
    // Near rearing foreleg (raised knee, gracefully tucked hoof).
    ctx.bezierCurveTo(18, 25, 24, 24, 28, 20);
    ctx.bezierCurveTo(25, 27, 21, 33, 17, 38);
    ctx.lineTo(21, 39);
    ctx.bezierCurveTo(27, 33, 33, 25, 34, 18);
    ctx.bezierCurveTo(34, 14, 28, 13, 22, 13);
    // Far rearing foreleg (lifted higher and reaching forward).
    ctx.bezierCurveTo(27, 11, 33, 8, 37, 4);
    ctx.bezierCurveTo(35, 11, 32, 17, 29, 21);
    ctx.lineTo(33, 22);
    ctx.bezierCurveTo(38, 16, 42, 8, 42, 1);
    ctx.bezierCurveTo(41, -3, 33, -1, 23, 4);
    // Broad equine chest curving into front waist.
    ctx.bezierCurveTo(18, 2, 13, 4, 9, 7);
    ctx.closePath();
}

function _sagPathTorso(ctx) {
    ctx.beginPath();
    ctx.moveTo(-7, 9);
    ctx.bezierCurveTo(-9, 1, -12, -5, -13, -12);
    ctx.bezierCurveTo(-11, -16, -6, -17, -2, -18);
    ctx.bezierCurveTo(3, -18, 9, -17, 13, -13);
    ctx.bezierCurveTo(14, -6, 11, 2, 8, 9);
    ctx.bezierCurveTo(3, 12, -2, 12, -7, 9);
    ctx.closePath();
}

function _sagPathHead(ctx) {
    // Pivots around neck (0, 0) mapping to (-1, -18) in archer units.
    ctx.beginPath();
    ctx.moveTo(-2.5, 2);
    // Swept celestial hair crest flowing behind crown.
    ctx.bezierCurveTo(-6, -2, -12, -5, -14.5, -10);
    ctx.bezierCurveTo(-9.5, -12, -6, -13, -3.5, -15.5);
    // Noble crown curve.
    ctx.bezierCurveTo(1, -16.5, 5.5, -14, 7, -10.5);
    // Three-quarter profile facing right: brow, nose, chin.
    ctx.lineTo(8.8, -7.8);
    ctx.lineTo(7.2, -5.8);
    ctx.bezierCurveTo(7.8, -3.2, 6.2, -1.2, 3.8, -0.2);
    ctx.bezierCurveTo(2.8, 1.5, 2.2, 2.8, 2.0, 3.8);
    ctx.closePath();
}

function _sagPathBowArm(ctx) {
    // Oriented along +X axis from front shoulder (0, 0) to bow grip (+31, 0).
    ctx.beginPath();
    ctx.moveTo(-2, -3.8);
    ctx.bezierCurveTo(6, -4.6, 16, -3.2, 30, -2.0);
    ctx.bezierCurveTo(33, -1.6, 33, 2.0, 30, 2.4);
    ctx.bezierCurveTo(16, 3.2, 6, 4.4, -2, 3.6);
    ctx.bezierCurveTo(-4.5, 1.8, -4.5, -1.8, -2, -3.8);
    ctx.closePath();
}

function _sagPathDrawArm(ctx) {
    // Oriented in aim-aligned space from draw hand (0, 0) back to bent elbow (-16, -9) and rear shoulder (-4, -14).
    ctx.beginPath();
    ctx.moveTo(1.5, 2.2);
    // Forearm sweeping back to bent draw elbow behind the shoulder.
    ctx.bezierCurveTo(-5, 1, -12, -1, -17, -6);
    ctx.bezierCurveTo(-19.5, -8.5, -18.5, -12, -15, -12.5);
    // Upper arm connecting elbow into rear shoulder.
    ctx.bezierCurveTo(-10, -13.5, -6, -14, -2, -13);
    ctx.bezierCurveTo(0, -12, 0, -9, -2.5, -8.2);
    ctx.bezierCurveTo(-6, -8, -9.5, -7.8, -11, -7.2);
    ctx.bezierCurveTo(-7, -4.2, -2, -2.2, 2, -1.4);
    ctx.bezierCurveTo(3.5, -0.5, 3.2, 1.8, 1.5, 2.2);
    ctx.closePath();
}

// Fill a silhouette with layered nebula clouds, internal starfield, and dual amber-gold rim light.
function _sagPaintNebulaPart(ctx, pathFn, bounds, scale, rimOnly) {
    ctx.save();

    if (!rimOnly) {
        ctx.save();
        pathFn(ctx);
        ctx.clip();

        // Base deep indigo-violet body fill (total opacity kept <= 0.55).
        const gBase = ctx.createLinearGradient(bounds.x0, bounds.y0, bounds.x1, bounds.y1);
        gBase.addColorStop(0, 'rgba(26, 31, 92, 0.50)');
        gBase.addColorStop(0.55, 'rgba(59, 42, 122, 0.46)');
        gBase.addColorStop(1, 'rgba(18, 52, 88, 0.42)');
        ctx.fillStyle = gBase;
        ctx.fillRect(bounds.x0 - 4, bounds.y0 - 4, (bounds.x1 - bounds.x0) + 8, (bounds.y1 - bounds.y0) + 8);

        // Layered radial nebula patches in indigo, violet, teal, and subtle celestial blue.
        const bw = bounds.x1 - bounds.x0;
        const bh = bounds.y1 - bounds.y0;
        const cloudColors = [
            ['rgba(59, 42, 122, 0.36)', 'rgba(59, 42, 122, 0)'],
            ['rgba(24, 112, 130, 0.30)', 'rgba(24, 112, 130, 0)'],
            ['rgba(26, 31, 92, 0.38)', 'rgba(26, 31, 92, 0)'],
            ['rgba(143, 211, 255, 0.22)', 'rgba(143, 211, 255, 0)'],
            ['rgba(98, 56, 165, 0.28)', 'rgba(98, 56, 165, 0)']
        ];
        for (let i = 0; i < 11; i++) {
            const cx = bounds.x0 + _sagRand() * bw;
            const cy = bounds.y0 + _sagRand() * bh;
            const r = Math.max(bw, bh) * (0.20 + _sagRand() * 0.28);
            const c = cloudColors[i % cloudColors.length];
            const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
            gr.addColorStop(0, c[0]);
            gr.addColorStop(1, c[1]);
            ctx.fillStyle = gr;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
        }

        // Sprinkle tiny stars inside the nebula silhouette.
        const starCount = Math.max(14, Math.floor((bw * bh) * 0.045));
        for (let i = 0; i < starCount; i++) {
            const sx = bounds.x0 + _sagRand() * bw;
            const sy = bounds.y0 + _sagRand() * bh;
            const sr = 0.26 + _sagRand() * 0.50;
            const a = 0.32 + _sagRand() * 0.55;
            ctx.fillStyle = (i % 4 === 0)
                ? 'rgba(255, 246, 220, ' + a.toFixed(2) + ')'
                : 'rgba(180, 225, 255, ' + a.toFixed(2) + ')';
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    // Dual luminous rim light: wide soft amber-gold glow (~14px) + crisp 2px #ffe9b0 contour.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const invS = 1 / scale;

    pathFn(ctx);
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.13)';
    ctx.lineWidth = 14 * invS;
    ctx.stroke();

    pathFn(ctx);
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.24)';
    ctx.lineWidth = 7.5 * invS;
    ctx.stroke();

    pathFn(ctx);
    ctx.strokeStyle = 'rgba(255, 233, 176, 0.92)';
    ctx.lineWidth = 2.0 * invS;
    ctx.stroke();

    ctx.restore();
}

// Paint the massive sweeping starlight recurve bow in aim-aligned local coordinates.
// Bow grip sits at (0, 0); +X points toward the target.
function _sagPaintBow(ctx, scale) {
    const invS = 1 / scale;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Sleek double-curved recurve limbs with outward-flicked tips at (-16, +/-38).
    function traceUpperLimb() {
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.bezierCurveTo(6, -11, 2, -23, -10, -31);
        ctx.bezierCurveTo(-16, -35, -17, -37, -14, -40);
    }
    function traceLowerLimb() {
        ctx.beginPath();
        ctx.moveTo(0, 1);
        ctx.bezierCurveTo(6, 11, 2, 23, -10, 31);
        ctx.bezierCurveTo(-16, 35, -17, 37, -14, 40);
    }

    const passes = [
        { w: 14 * invS, col: 'rgba(255, 200, 87, 0.14)' },
        { w: 8 * invS, col: 'rgba(143, 211, 255, 0.28)' },
        { w: 4.2 * invS, col: 'rgba(255, 200, 87, 0.82)' },
        { w: 1.8 * invS, col: 'rgba(255, 246, 220, 0.98)' }
    ];
    for (let i = 0; i < passes.length; i++) {
        ctx.strokeStyle = passes[i].col;
        ctx.lineWidth = passes[i].w;
        traceUpperLimb();
        ctx.stroke();
        traceLowerLimb();
        ctx.stroke();
    }

    // Inner secondary starlight rib following the recurve contour.
    ctx.strokeStyle = 'rgba(143, 211, 255, 0.58)';
    ctx.lineWidth = 1.4 * invS;
    ctx.beginPath();
    ctx.moveTo(2, -5);
    ctx.bezierCurveTo(6, -13, 2, -22, -9, -29);
    ctx.moveTo(2, 5);
    ctx.bezierCurveTo(6, 13, 2, 22, -9, 29);
    ctx.stroke();

    // Central celestial star-guard at grip.
    ctx.fillStyle = 'rgba(255, 246, 220, 0.92)';
    ctx.beginPath();
    ctx.moveTo(5.2, 0);
    ctx.lineTo(0, -3.6);
    ctx.lineTo(-3.0, 0);
    ctx.lineTo(0, 3.6);
    ctx.closePath();
    ctx.fill();

    // Luminous nock flares at both recurve tips.
    const tipsY = [-38, 38];
    for (let i = 0; i < 2; i++) {
        const ty = tipsY[i];
        const gr = ctx.createRadialGradient(-15, ty, 0, -15, ty, 5.2);
        gr.addColorStop(0, 'rgba(255, 246, 220, 0.95)');
        gr.addColorStop(0.45, 'rgba(255, 200, 87, 0.45)');
        gr.addColorStop(1, 'rgba(255, 200, 87, 0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(-15, ty, 5.2, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

// Bake a single part sprite at half display resolution with margin for rim glow.
function _sagBakePart(pathFn, bounds, displayScale, bakeRatio, rimOnly) {
    const pad = 16 / displayScale;
    const minX = bounds.x0 - pad;
    const minY = bounds.y0 - pad;
    const wUnits = (bounds.x1 - bounds.x0) + pad * 2;
    const hUnits = (bounds.y1 - bounds.y0) + pad * 2;
    const pxScale = displayScale * bakeRatio;
    const c = _sagMakeCanvas(wUnits * pxScale, hUnits * pxScale);
    const g = c.getContext('2d');
    g.save();
    g.scale(pxScale, pxScale);
    g.translate(-minX, -minY);
    _sagPaintNebulaPart(g, pathFn, bounds, displayScale, rimOnly);
    g.restore();
    return {
        canvas: c,
        ox: minX * displayScale,
        oy: minY * displayScale,
        dw: wUnits * displayScale,
        dh: hUnits * displayScale
    };
}

// Bake the recurve bow sprite.
function _sagBakeBow(displayScale, bakeRatio) {
    const minX = -24, maxX = 14, minY = -46, maxY = 46;
    const wU = maxX - minX, hU = maxY - minY;
    const pxScale = displayScale * bakeRatio;
    const c = _sagMakeCanvas(wU * pxScale, hU * pxScale);
    const g = c.getContext('2d');
    g.save();
    g.scale(pxScale, pxScale);
    g.translate(-minX, -minY);
    _sagPaintBow(g, displayScale);
    g.restore();
    return {
        canvas: c,
        ox: minX * displayScale,
        oy: minY * displayScale,
        dw: wU * displayScale,
        dh: hU * displayScale
    };
}

// Bake a composite full-archer sprite (used for GFX 2 static body, GFX 3 rim-only, and Ready ghost).
function _sagBakeComposite(displayScale, bakeRatio, rimOnly) {
    const minX = -54, maxX = 56, minY = -64, maxY = 62;
    const wU = maxX - minX, hU = maxY - minY;
    const pxScale = displayScale * bakeRatio;
    const c = _sagMakeCanvas(wU * pxScale, hU * pxScale);
    const g = c.getContext('2d');
    g.save();
    g.scale(pxScale, pxScale);
    g.translate(-minX, -minY);

    _sagPaintNebulaPart(g, _sagPathHorse, { x0: -48, y0: -3, x1: 44, y1: 58 }, displayScale, rimOnly);
    _sagPaintNebulaPart(g, _sagPathTorso, { x0: -15, y0: -20, x1: 16, y1: 14 }, displayScale, rimOnly);

    g.save();
    g.translate(-1, -18);
    _sagPaintNebulaPart(g, _sagPathHead, { x0: -16, y0: -18, x1: 11, y1: 6 }, displayScale, rimOnly);
    g.restore();

    g.save();
    g.translate(10, -11);
    g.rotate(_SAG_BASE_AIM);
    _sagPaintNebulaPart(g, _sagPathBowArm, { x0: -6, y0: -6, x1: 34, y1: 6 }, displayScale, rimOnly);
    g.translate(31, 0);
    _sagPaintBow(g, displayScale);
    g.restore();

    g.save();
    const cosA = Math.cos(_SAG_BASE_AIM), sinA = Math.sin(_SAG_BASE_AIM);
    const gx = 10 + cosA * 31, gy = -11 + sinA * 31;
    g.translate(gx - cosA * 29, gy - sinA * 29);
    g.rotate(_SAG_BASE_AIM);
    _sagPaintNebulaPart(g, _sagPathDrawArm, { x0: -21, y0: -16, x1: 5, y1: 4 }, displayScale, rimOnly);
    g.restore();

    g.restore();
    return {
        canvas: c,
        ox: minX * displayScale,
        oy: minY * displayScale,
        dw: wU * displayScale,
        dh: hU * displayScale
    };
}

// Bake small reusable glow, star, crescent, arrow, and backdrop sprites once per resize.
function _sagBakeSprites(W, H) {
    const displayScale = _sagComputeScale(W, H);
    const bakeRatio = 0.52;
    _sagRng = 0x51a7f3c9;

    const horse = _sagBakePart(_sagPathHorse, { x0: -48, y0: -3, x1: 44, y1: 58 }, displayScale, bakeRatio, false);
    const torso = _sagBakePart(_sagPathTorso, { x0: -15, y0: -20, x1: 16, y1: 14 }, displayScale, bakeRatio, false);
    const head = _sagBakePart(_sagPathHead, { x0: -16, y0: -18, x1: 11, y1: 6 }, displayScale, bakeRatio, false);
    const bowArm = _sagBakePart(_sagPathBowArm, { x0: -6, y0: -6, x1: 34, y1: 6 }, displayScale, bakeRatio, false);
    const drawArm = _sagBakePart(_sagPathDrawArm, { x0: -21, y0: -16, x1: 5, y1: 4 }, displayScale, bakeRatio, false);
    const bow = _sagBakeBow(displayScale, bakeRatio);
    const compFull = _sagBakeComposite(displayScale, 0.45, false);
    const compRim = _sagBakeComposite(displayScale, 0.45, true);

    // Pre-baked vertical darkening gradient strip for intro/active backdrop (max rgba(4,6,30,0.45)).
    const dimStrip = _sagMakeCanvas(4, 128);
    const gd = dimStrip.getContext('2d');
    const gDim = gd.createLinearGradient(0, 128, 0, 0);
    gDim.addColorStop(0, 'rgba(4, 6, 30, 0.45)');
    gDim.addColorStop(0.65, 'rgba(4, 6, 30, 0.34)');
    gDim.addColorStop(1, 'rgba(4, 6, 30, 0.14)');
    gd.fillStyle = gDim;
    gd.fillRect(0, 0, 4, 128);

    // Pre-baked 4-point celestial star sprite (gold-white).
    const starGold = _sagMakeCanvas(64, 64);
    {
        const g = starGold.getContext('2d');
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
        gr.addColorStop(0, 'rgba(255, 246, 220, 0.95)');
        gr.addColorStop(0.25, 'rgba(255, 200, 87, 0.60)');
        gr.addColorStop(0.65, 'rgba(255, 200, 87, 0.14)');
        gr.addColorStop(1, 'rgba(255, 200, 87, 0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        g.fillStyle = '#fff6dc';
        g.beginPath();
        g.moveTo(32, 4); g.lineTo(35.5, 28.5); g.lineTo(60, 32); g.lineTo(35.5, 35.5);
        g.lineTo(32, 60); g.lineTo(28.5, 35.5); g.lineTo(4, 32); g.lineTo(28.5, 28.5);
        g.closePath();
        g.fill();
    }

    // Pre-baked radial glow discs (gold, blue, mint).
    function makeGlow(r0, r1, r2) {
        const c = _sagMakeCanvas(64, 64);
        const g = c.getContext('2d');
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 31);
        gr.addColorStop(0, r0);
        gr.addColorStop(0.42, r1);
        gr.addColorStop(1, r2);
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        return c;
    }
    const glowGold = makeGlow('rgba(255,246,220,0.92)', 'rgba(255,200,87,0.36)', 'rgba(255,200,87,0)');
    const glowBlue = makeGlow('rgba(255,255,255,0.88)', 'rgba(143,211,255,0.35)', 'rgba(143,211,255,0)');
    const glowMint = makeGlow('rgba(200,255,220,0.85)', 'rgba(100,255,160,0.30)', 'rgba(45,255,115,0)');

    // Upgraded autoshot crescent blade sprite (strictly 1 drawImage per blade, pointing +X).
    const crescent = _sagMakeCanvas(48, 56);
    {
        const g = crescent.getContext('2d');
        g.translate(24, 28);
        g.fillStyle = 'rgba(143, 211, 255, 0.28)';
        g.beginPath();
        g.moveTo(16, 0);
        g.quadraticCurveTo(6, -18, -14, -22);
        g.quadraticCurveTo(4, -9, 3, 0);
        g.quadraticCurveTo(4, 9, -14, 22);
        g.quadraticCurveTo(6, 18, 16, 0);
        g.closePath();
        g.fill();
        const gc = g.createLinearGradient(-12, 0, 15, 0);
        gc.addColorStop(0, 'rgba(100, 255, 160, 0.55)');
        gc.addColorStop(0.55, 'rgba(255, 200, 87, 0.92)');
        gc.addColorStop(1, 'rgba(255, 246, 220, 1.0)');
        g.fillStyle = gc;
        g.beginPath();
        g.moveTo(14, 0);
        g.quadraticCurveTo(5, -14, -11, -18);
        g.quadraticCurveTo(5, -6, 5, 0);
        g.quadraticCurveTo(5, 6, -11, 18);
        g.quadraticCurveTo(5, 14, 14, 0);
        g.closePath();
        g.fill();
        g.strokeStyle = '#fff6dc';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(-7, -14);
        g.quadraticCurveTo(6, -8, 13.5, 0);
        g.quadraticCurveTo(6, 8, -7, 14);
        g.stroke();
    }

    // Sleek star arrow head sprite (oriented along +X).
    const arrowHead = _sagMakeCanvas(48, 28);
    {
        const g = arrowHead.getContext('2d');
        g.translate(26, 14);
        const ga = g.createLinearGradient(-22, 0, 18, 0);
        ga.addColorStop(0, 'rgba(143, 211, 255, 0)');
        ga.addColorStop(0.45, 'rgba(255, 200, 87, 0.85)');
        ga.addColorStop(1, 'rgba(255, 246, 220, 1)');
        g.fillStyle = ga;
        g.beginPath();
        g.moveTo(18, 0);
        g.lineTo(-4, -8);
        g.lineTo(1, -2.2);
        g.lineTo(-22, 0);
        g.lineTo(1, 2.2);
        g.lineTo(-4, 8);
        g.closePath();
        g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(16, 0);
        g.lineTo(2, -2.4);
        g.lineTo(-8, 0);
        g.lineTo(2, 2.4);
        g.closePath();
        g.fill();
    }

    _sagState.bakeW = W;
    _sagState.bakeH = H;
    _sagState.bakeScale = displayScale;
    _sagState.sprites = {
        horse: horse,
        torso: torso,
        head: head,
        bowArm: bowArm,
        drawArm: drawArm,
        bow: bow,
        compFull: compFull,
        compRim: compRim,
        dimStrip: dimStrip,
        starGold: starGold,
        glowGold: glowGold,
        glowBlue: glowBlue,
        glowMint: glowMint,
        crescent: crescent,
        arrowHead: arrowHead
    };
}

function _sagEnsureBake(ctx) {
    const W = (ctx && ctx.canvas) ? ctx.canvas.width : 960;
    const H = (ctx && ctx.canvas) ? ctx.canvas.height : 640;
    if (!_sagState.sprites || _sagState.bakeW !== W || _sagState.bakeH !== H) {
        _sagBakeSprites(W, H);
    }
    return _sagState.sprites;
}

// Compute current screen positions of the archer chest, joints, bow tips, nock, and eyes.
function _sagComputePose(view, W, H) {
    const s = _sagState;
    const sc = _sagComputeScale(W, H);
    s.archerScale = sc;

    const px = view && view.player ? view.player.x : W * 0.5;
    const py = view && view.player ? view.player.y : H * 0.74;
    if (!s.anchorInit) {
        s.anchorX = px;
        s.anchorY = py;
        s.anchorInit = true;
    }

    const reduced = _sagReduced();
    const breathe = reduced ? 0 : Math.sin(s.time * 0.0024) * 3.5;

    const chestOffsetY = H * (H > W * 1.15 ? 0.23 : 0.26);
    const rx = s.recoilDist * s.recoilDirX;
    const ry = s.recoilDist * s.recoilDirY;

    const cx = _sagClamp(s.anchorX, W * 0.24, W * 0.76) + rx;
    const cy = s.anchorY - chestOffsetY + breathe + ry;
    s.chestX = cx;
    s.chestY = cy;

    let leanAngle = 0;
    if (view && view.phase === 'finisher' && !view.finisher && !reduced) {
        leanAngle = -0.14 * _sagEaseOutCubic(_sagChargeT(view.phaseMs));
    }

    const aim = s.aimAngle;
    const cosA = Math.cos(aim), sinA = Math.sin(aim);
    const perpX = -sinA, perpY = cosA;
    const lc = Math.cos(leanAngle), ls = Math.sin(leanAngle);

    // Front and rear shoulders in world coordinates.
    const fShX = cx + (10 * lc - (-11) * ls) * sc;
    const fShY = cy + (10 * ls + (-11) * lc) * sc;
    const rShX = cx + (-10 * lc - (-10) * ls) * sc;
    const rShY = cy + (-10 * ls + (-10) * lc) * sc;
    s.fShX = fShX; s.fShY = fShY;
    s.rShX = rShX; s.rShY = rShY;

    // Bow grip at end of extended bow arm along aim vector.
    const gripDist = 31 * sc;
    const gx = fShX + cosA * gripDist;
    const gy = fShY + sinA * gripDist;
    s.gripX = gx;
    s.gripY = gy;

    // Recurve bow tips in world coordinates ((-15, +/-38) in bow space).
    s.tipUpX = gx + (cosA * -15 + perpX * -38) * sc;
    s.tipUpY = gy + (sinA * -15 + perpY * -38) * sc;
    s.tipDnX = gx + (cosA * -15 + perpX * 38) * sc;
    s.tipDnY = gy + (sinA * -15 + perpY * 38) * sc;

    // Draw hand / arrow nock pulled back along -aim right near the cheek, pulling deeper on volley/finisher.
    const pullUnits = 28 + s.drawPull * 12;
    s.nockX = gx - cosA * (pullUnits * sc);
    s.nockY = gy - sinA * (pullUnits * sc);

    // Draw elbow sits behind nock along drawArm geometry ((-16, -9) in aim space).
    const elbX = s.nockX + (cosA * -16 + perpX * -9) * sc;
    const elbY = s.nockY + (sinA * -16 + perpY * -9) * sc;

    // Head eyes in world space.
    const headAngle = (aim - _SAG_BASE_AIM) * 0.45 + leanAngle;
    const hx = cx + (-1 * lc - (-18) * ls) * sc;
    const hy = cy + (-1 * ls + (-18) * lc) * sc;
    const hc = Math.cos(headAngle), hs = Math.sin(headAngle);
    s.eye1X = hx + (4.2 * hc - (-8.8) * hs) * sc;
    s.eye1Y = hy + (4.2 * hs + (-8.8) * hc) * sc;
    s.eye2X = hx + (6.8 * hc - (-8.4) * hs) * sc;
    s.eye2Y = hy + (6.8 * hs + (-8.4) * hc) * sc;

    // Populate the 8 anatomical joint stars (Teapot skeleton).
    s.jointX[0] = cx - 26 * sc; s.jointY[0] = cy + 14 * sc;
    s.jointX[1] = cx - 8 * sc;  s.jointY[1] = cy + 20 * sc;
    s.jointX[2] = cx + 13 * sc; s.jointY[2] = cy + 13 * sc;
    s.jointX[3] = cx;           s.jointY[3] = cy - 4 * sc;
    s.jointX[4] = rShX;         s.jointY[4] = rShY;
    s.jointX[5] = elbX;         s.jointY[5] = elbY;
    s.jointX[6] = gx;           s.jointY[6] = gy;
    s.jointX[7] = gx + cosA * (14 * sc);
    s.jointY[7] = gy + sinA * (14 * sc);

    // Populate the 8 Teapot arc star slots above the ship for charge/ready phases.
    const arcScale = H > W * 1.15 ? 0.92 : 1.05;
    for (let i = 0; i < 8; i++) {
        s.arcX[i] = px + _SAG_TEAPOT_ARC[i][0] * arcScale;
        s.arcY[i] = py + _SAG_TEAPOT_ARC[i][1] * arcScale - 16;
    }
}

// Where the great arrow leaves the bow, or null before the archer has been posed.
function _sagFxBowPoint() {
    return _sagState.sprites ? { x: _sagWorldX(_sagState.gripX), y: _sagState.gripY } : null;
}

// Public game hook: a blade or boomerang lit a star.
function _sagFxStarLit(fromX, fromY, index) {
    const idx = _sagClamp(index | 0, 0, 7);
    const view = window._sagUnionView;
    const px = view && view.player ? view.player.x : fromX;
    const py = view && view.player ? view.player.y : fromY;
    const tx = px + _SAG_TEAPOT_ARC[idx][0];
    const ty = py + _SAG_TEAPOT_ARC[idx][1] - 16;
    const f = _sagAllocFx(_SAG_K_STAR_FLY, fromX, fromY, 420);
    f.tx = tx; f.ty = ty;
    f.cx = (fromX + tx) * 0.5 + ((idx % 2 === 0) ? -45 : 45);
    f.cy = Math.min(fromY, ty) - 48;
    f.index = idx;
    _sagState.starFlash[idx] = 1;
}

// Public game hook: union intro begins.
function _sagFxStart(x, y) {
    const s = _sagState;
    s.anchorX = x;
    s.anchorY = y;
    s.anchorInit = true;
    s.recoilDist = 0;
    s.drawPull = 0;
    s.volleyTimer = 0;
    s.riftCount = 0;
    s.riftLife = 0;
    s.hitBurstActive = false;

    const w = _sagAllocFx(_SAG_K_WAVE, x, y, 520);
    w.r0 = 18;
    w.r1 = 260;
}

// Public game hook: active union extended on enemy kill.
function _sagFxExtend(x, y) {
    const s = _sagState;
    s.extendFlash = 1;
    const f = _sagAllocFx(_SAG_K_EXTEND, x, y, 360);
    const view = window._sagUnionView;
    f.tx = view ? view.player.x : x;
    f.ty = view ? view.player.y : y;
    f.cx = (x + f.tx) * 0.5 + 35;
    f.cy = (y + f.ty) * 0.5 - 30;
    const w = _sagAllocFx(_SAG_K_WAVE, f.tx, f.ty, 420);
    w.r0 = 14;
    w.r1 = 150;
}

// Public game hook: star arrow hit an enemy.
function _sagFxArrowHit(x, y) {
    const lvl = _sagGfx();
    const f = _sagAllocFx(_SAG_K_SPARK, x, y, 220);
    f.r0 = 8; f.r1 = 28;
    if (lvl >= 3) return;
    const count = lvl === 0 ? 5 : 3;
    for (let i = 0; i < count; i++) {
        const a = _sagRand() * Math.PI * 2;
        const spd = 1.6 + _sagRand() * 3.4;
        _sagSpawnPt(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 220 + _sagRand() * 140, 2.2 + _sagRand() * 1.6, i % 2, false, 0, 0);
    }
}

// Public game hook: colossal finisher arrow hit its target.
function _sagFxFinisherHit(x, y) {
    const s = _sagState;
    const W = s.bakeW || 960;
    const burstR = W * 0.38;

    s.lanceX = _sagWorldX(s.gripX); s.lanceY = s.gripY;
    s.lanceTX = x; s.lanceTY = y;
    s.lanceMs = 280;

    s.hitBurstActive = true;
    s.hitBurstX = x;
    s.hitBurstY = y;
    s.hitBurstAge = 0;
    s.hitBurstR = burstR;
    s.hitBurstShattered = false;

    for (let i = 0; i < 8; i++) {
        const nx = _SAG_TEAPOT_ARC[i][0] / 48;
        const ny = (_SAG_TEAPOT_ARC[i][1] + 30) / 36;
        s.hitBurstStarsX[i] = nx * burstR;
        s.hitBurstStarsY[i] = ny * burstR * 0.72;
    }

    const cf = _sagAllocFx(_SAG_K_CROSS, x, y, 480);
    cf.r0 = 20;
    cf.r1 = Math.min(260, burstR * 0.75);

    const w1 = _sagAllocFx(_SAG_K_WAVE, x, y, 560);
    w1.r0 = 24;
    w1.r1 = burstR * 1.05;
    const w2 = _sagAllocFx(_SAG_K_WAVE, x, y, 720);
    w2.r0 = 14;
    w2.r1 = burstR * 1.35;
}

// Public game hook: reset all transient state.
function _sagFxReset() {
    const s = _sagState;
    s.time = 0;
    s.prevPhase = 'off';
    s.prevVolley = -1;
    s.prevArrowCount = 0;
    s.prevFinisher = false;
    s.anchorInit = false;
    s.face = 1;
    s.archerOn = false;
    s.aimAngle = _SAG_BASE_AIM;
    s.drawPull = 0;
    s.volleyTimer = 0;
    s.bowFlash = 0;
    s.stringVib = 0;
    s.recoilDist = 0;
    s.extendFlash = 0;
    s.riftCount = 0;
    s.riftLife = 0;
    s.hitBurstActive = false;
    s.lanceMs = 0;
    s.starFlash.fill(0);
    for (let i = 0; i < _SAG_FX_CAP; i++) s.fxPool[i].active = false;
    for (let i = 0; i < _SAG_PT_CAP; i++) s.ptPool[i].active = false;
}

// Public game hook: advance all VFX timers and physics using dt (ms).
function _sagFxUpdate(dt) {
    if (!(dt > 0)) return;
    const clampedDt = dt > 60 ? 60 : dt;
    const s = _sagState;
    const view = window._sagUnionView;
    const reduced = _sagReduced();
    const lvl = _sagGfx();

    s.time += clampedDt;
    const phase = view ? view.phase : 'off';
    const px = view && view.player ? view.player.x : s.anchorX;
    const py = view && view.player ? view.player.y : s.anchorY;

    // Weighty lagged anchor follow so the colossal archer carries mass.
    if (!s.anchorInit) {
        s.anchorX = px;
        s.anchorY = py;
        s.anchorInit = true;
    } else {
        const followK = 1 - Math.exp(-clampedDt * 0.0046);
        const dx = (px - s.anchorX) * followK;
        const dy = (py - s.anchorY) * followK;
        s.velX = dx / (clampedDt * 0.06);
        s.velY = dy / (clampedDt * 0.06);
        s.anchorX += dx;
        s.anchorY += dy;
    }

    // The archer turns toward its mark as the last arrow is nocked
    if (phase === 'finisher' && s.prevPhase !== 'finisher') {
        s.face = view.aim && view.aim.x < px ? -1 : 1;
        s.archerOn = true;
        s.anchorX = px;
        s.anchorY = py;
        s.aimAngle = _SAG_BASE_AIM;
    } else if (phase === 'off' || phase === 'intro') {
        s.archerOn = false;
    }

    // Two wide shockwaves leave the ship as the fusion completes
    if (phase === 'intro' && view.phaseMs >= 520 && (view.phaseMs - clampedDt) < 520 && !reduced) {
        const reach = Math.max(s.bakeW || 960, s.bakeH || 640);
        const w1 = _sagAllocFx(_SAG_K_WAVE, px, py, 580);
        w1.r0 = 24; w1.r1 = reach * 0.72;
        const w2 = _sagAllocFx(_SAG_K_WAVE, px, py, 740);
        w2.r0 = 16; w2.r1 = reach * 0.95;
    }
    if (phase === 'finisher' && !view.finisher && view.phaseMs >= 250 && (view.phaseMs - clampedDt) < 250 && !reduced) {
        const w = _sagAllocFx(_SAG_K_WAVE, s.chestX || px, s.chestY || py, 600);
        w.r0 = 20; w.r1 = (s.bakeH || 640) * 0.5;
    }

    // Aim is kept in the archer's own right facing space, clamped to [-115 deg, 0]
    let targetAim = s.aimAngle;
    if (view && phase === 'finisher' && (view.aim || view.finisher)) {
        const world = view.aim
            ? Math.atan2(view.aim.y - s.chestY, view.aim.x - s.chestX)
            : Math.atan2(view.finisher.vy, view.finisher.vx);
        targetAim = s.face > 0 ? world : Math.atan2(Math.sin(world), -Math.cos(world));
    }
    targetAim = _sagClamp(targetAim, _SAG_AIM_MIN, _SAG_AIM_MAX);
    const aimK = 1 - Math.exp(-clampedDt * 0.012);
    s.aimAngle += (targetAim - s.aimAngle) * aimK;

    // Each volley beats the wings (fallback to arrow count jump when view.volley is undefined).
    if (view && phase === 'active') {
        const hasVolley = typeof view.volley === 'number';
        let fired = false;
        if (hasVolley) {
            if (s.prevVolley >= 0 && view.volley > s.prevVolley) fired = true;
            s.prevVolley = view.volley;
        } else {
            const ac = view.arrows ? view.arrows.length : 0;
            if (ac > s.prevArrowCount) fired = true;
            s.prevArrowCount = ac;
        }
        if (fired) s.volleyTimer = 120;
    } else {
        s.prevVolley = view && typeof view.volley === 'number' ? view.volley : -1;
        s.prevArrowCount = view && view.arrows ? view.arrows.length : 0;
    }
    s.volleyTimer = Math.max(0, s.volleyTimer - clampedDt);

    if (phase === 'finisher' && view && !view.finisher) {
        const chargeT = _sagChargeT(view.phaseMs);
        s.drawPull = _sagEaseOutCubic(chargeT);
        if (chargeT > 0 && lvl <= 2 && !reduced) {
            s.ambientTimer += clampedDt;
            const interval = lvl === 0 ? 28 : 55;
            while (s.ambientTimer >= interval) {
                s.ambientTimer -= interval;
                const a = _sagRand() * Math.PI * 2;
                const dist = 70 + _sagRand() * 140;
                const nx = _sagWorldX(s.nockX);
                _sagSpawnPt(nx + Math.cos(a) * dist, s.nockY + Math.sin(a) * dist, 0, 0, 320 + _sagRand() * 140, 2.2 + _sagRand() * 1.8, ((_sagRand() * 2) | 0), true, nx, s.nockY);
            }
        }
    } else {
        s.drawPull *= Math.exp(-clampedDt * 0.015);
    }

    // Detect finisher launch transition: apply 20px recoil opposite aim and start dimensional rift.
    const hasFin = !!(view && view.finisher);
    if (hasFin && !s.prevFinisher) {
        if (!reduced) {
            s.recoilDist = 20;
            s.recoilDirX = -Math.cos(s.aimAngle) * s.face;
            s.recoilDirY = -Math.sin(s.aimAngle);
            s.stringVib = 1.4;
        }
        s.bowFlash = 1.2;
        s.riftCount = 0;
        s.riftLife = s.riftMax;
        s.riftLastX = view.finisher.x;
        s.riftLastY = view.finisher.y;
        s.riftX[0] = view.finisher.x;
        s.riftY[0] = view.finisher.y;
        s.riftJit[0] = 0;
        s.riftCount = 1;
    }
    s.prevFinisher = hasFin;

    // Append points to the dimensional rift while finisher arrow is in flight.
    if (hasFin) {
        const fx = view.finisher.x, fy = view.finisher.y;
        const segD = Math.hypot(fx - s.riftLastX, fy - s.riftLastY);
        if (segD >= 18 && s.riftCount < _SAG_RIFT_CAP) {
            s.riftX[s.riftCount] = fx;
            s.riftY[s.riftCount] = fy;
            s.riftJit[s.riftCount] = ((s.riftCount % 2 === 0) ? 1 : -1) * (4 + _sagRand() * 6);
            s.riftCount++;
            s.riftLastX = fx;
            s.riftLastY = fy;
        }
        s.riftLife = s.riftMax;
    } else if (s.riftLife > 0) {
        s.riftLife = Math.max(0, s.riftLife - clampedDt);
        if (s.riftLife === 0) s.riftCount = 0;
    }

    s.lanceMs = Math.max(0, s.lanceMs - clampedDt);
    s.bowFlash = Math.max(0, s.bowFlash - clampedDt * 0.008);
    s.stringVib = Math.max(0, s.stringVib - clampedDt * 0.006);
    s.recoilDist *= Math.exp(-clampedDt * 0.009);
    s.extendFlash = Math.max(0, s.extendFlash - clampedDt * 0.0028);
    for (let i = 0; i < 8; i++) {
        if (s.starFlash[i] > 0) s.starFlash[i] = Math.max(0, s.starFlash[i] - clampedDt * 0.003);
    }

    // Ambient falling star dust during active phase.
    if (phase === 'active' && lvl <= 1 && !reduced) {
        s.ambientTimer += clampedDt;
        const step = lvl === 0 ? 55 : 110;
        while (s.ambientTimer >= step) {
            s.ambientTimer -= step;
            const mx = px + (_sagRand() - 0.5) * 220;
            const my = py - 20 + (_sagRand() - 0.5) * 80;
            _sagSpawnPt(mx, my, (_sagRand() - 0.5) * 0.5, 0.7 + _sagRand() * 1.2, 450 + _sagRand() * 350, 1.8 + _sagRand() * 1.8, (_sagRand() < 0.35 ? 2 : 0), false, 0, 0);
        }
    }

    // Dissolving dust streaming back to ship during outro.
    if (phase === 'outro' && s.archerOn && view.phaseMs >= _SAG_HOLD_MS && lvl <= 2) {
        s.outroDustTimer += clampedDt;
        const step = lvl === 0 ? 18 : 38;
        const prog = _sagClamp((view.phaseMs - _SAG_HOLD_MS) / (SAG_OUTRO_MS - _SAG_HOLD_MS), 0, 1);
        const wipeY = s.chestY + (55 - prog * 105) * s.archerScale;
        while (s.outroDustTimer >= step) {
            s.outroDustTimer -= step;
            const sx = s.chestX + (_sagRand() - 0.5) * s.archerScale * 70;
            const sy = wipeY + (_sagRand() - 0.5) * 28;
            _sagSpawnPt(sx, sy, 0, 0, 380 + _sagRand() * 160, 2.2 + _sagRand() * 2.0, (_sagRand() < 0.4 ? 2 : 0), true, px, py);
        }
    }

    // Update finisher hit constellation burst and shatter at 280ms.
    if (s.hitBurstActive) {
        s.hitBurstAge += clampedDt;
        if (!s.hitBurstShattered && s.hitBurstAge >= 280) {
            s.hitBurstShattered = true;
            const perStar = lvl === 0 ? 5 : (lvl <= 2 ? 3 : 1);
            for (let i = 0; i < 8; i++) {
                const sx = s.hitBurstX + s.hitBurstStarsX[i];
                const sy = s.hitBurstY + s.hitBurstStarsY[i];
                for (let k = 0; k < perStar; k++) {
                    const a = _sagRand() * Math.PI * 2;
                    const spd = 2.0 + _sagRand() * 4.5;
                    _sagSpawnPt(sx, sy, Math.cos(a) * spd, Math.sin(a) * spd, 360 + _sagRand() * 240, 2.6 + _sagRand() * 2.2, 3, false, 0, 0);
                }
            }
        }
        if (s.hitBurstAge >= 780) s.hitBurstActive = false;
    }

    // Record curved silk trail history directly on each star arrow object.
    if (view && view.arrows && view.arrows.length > 0) {
        for (let i = 0; i < view.arrows.length; i++) {
            const a = view.arrows[i];
            if (!a._tx) {
                a._tx = new Float32Array(_SAG_ARROW_TRAIL_LEN);
                a._ty = new Float32Array(_SAG_ARROW_TRAIL_LEN);
                a._tn = 0;
                a._th = 0;
            }
            a._tx[a._th] = a.x;
            a._ty[a._th] = a.y;
            a._th = (a._th + 1) % _SAG_ARROW_TRAIL_LEN;
            if (a._tn < _SAG_ARROW_TRAIL_LEN) a._tn++;
        }
    }

    // Step transient effects pool.
    for (let i = 0; i < _SAG_FX_CAP; i++) {
        const f = s.fxPool[i];
        if (!f.active) continue;
        f.life -= clampedDt;
        if (f.life <= 0) f.active = false;
    }

    // Step particle pool.
    const dt60 = clampedDt / 16.67;
    for (let i = 0; i < _SAG_PT_CAP; i++) {
        const p = s.ptPool[i];
        if (!p.active) continue;
        p.life -= clampedDt;
        if (p.life <= 0) { p.active = false; continue; }
        if (p.homing) {
            const tx = (phase === 'finisher' && !hasFin) ? _sagWorldX(s.nockX) : px;
            const ty = (phase === 'finisher' && !hasFin) ? s.nockY : py;
            const k = 1 - Math.exp(-clampedDt * 0.011);
            p.x += (tx - p.x) * k;
            p.y += (ty - p.y) * k;
        } else {
            p.x += p.vx * dt60;
            p.y += p.vy * dt60;
            p.vx *= 0.97;
            p.vy *= 0.97;
        }
    }

    s.prevPhase = phase;
}

// Draw flowing Spirit silk ribbons for mane, hair, and cloak.
function _sagDrawSpiritSilk(ctx, alpha, leanAngle) {
    const lvl = _sagGfx();
    if (lvl >= 3 || alpha <= 0.01) return;
    const s = _sagState;
    const sc = s.archerScale;
    const reduced = _sagReduced();
    const t = reduced ? 0 : s.time * 0.001;
    const count = lvl === 0 ? _SAG_SILK_STRANDS.length : (lvl === 1 ? 4 : 3);

    const cx = s.chestX, cy = s.chestY;
    const lc = Math.cos(leanAngle), ls = Math.sin(leanAngle);

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
        const st = _SAG_SILK_STRANDS[i];
        const useLean = st.src < 2;
        const ox = useLean ? (st.ox * lc - st.oy * ls) : st.ox;
        const oy = useLean ? (st.ox * ls + st.oy * lc) : st.oy;
        const sx = cx + ox * sc;
        const sy = cy + oy * sc;

        const len = st.len * sc * 100;
        const bDx = Math.cos(st.ang), bDy = Math.sin(st.ang);
        const pDx = -bDy, pDy = bDx;

        const amp = (13 + i * 2.5) * (sc / 4.5);
        const w1 = Math.sin(t * 3.4 + st.ph) * amp;
        const w2 = Math.sin(t * 2.7 + st.ph + 1.3) * amp * 1.45;
        const w3 = Math.sin(t * 4.1 + st.ph + 2.6) * amp * 0.9;

        const d1 = len * 0.30;
        const d2 = len * 0.65;
        const cp1x = sx + bDx * d1 + pDx * w1;
        const cp1y = sy + bDy * d1 + pDy * w1;
        const cp2x = sx + bDx * d2 + pDx * w2;
        const cp2y = sy + bDy * d2 + pDy * w2;
        const ex = sx + bDx * len + pDx * w3;
        const ey = sy + bDy * len + pDy * w3;

        ctx.strokeStyle = st.col + (0.24 * alpha).toFixed(3) + ')';
        ctx.lineWidth = st.w * 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
        ctx.stroke();

        ctx.strokeStyle = st.col + (0.76 * alpha).toFixed(3) + ')';
        ctx.lineWidth = st.w;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cp1x, cp1y, cp2x, cp2y);
        ctx.stroke();
    }
    ctx.restore();
}

// Draw the articulated or static Celestial Archer body sprites.
function _sagDrawArcherBody(ctx, spr, alpha, bowScale, leanAngle, rimOnly) {
    if (alpha <= 0.01) return;
    const s = _sagState;
    const lvl = _sagGfx();
    const cx = s.chestX, cy = s.chestY;
    const sc = s.archerScale;

    ctx.save();
    ctx.globalAlpha = alpha;

    // GFX 2 uses a single static composite sprite; GFX 3 uses rim-only composite sprite.
    if (rimOnly || lvl >= 2) {
        const comp = rimOnly ? spr.compRim : spr.compFull;
        ctx.drawImage(comp.canvas, cx + comp.ox, cy + comp.oy, comp.dw, comp.dh);
        ctx.restore();
        return;
    }

    // 1. Horse hindquarters and rearing forelegs.
    ctx.drawImage(spr.horse.canvas, cx + spr.horse.ox, cy + spr.horse.oy, spr.horse.dw, spr.horse.dh);

    // 2. Human torso (leans back during finisher charge).
    ctx.save();
    ctx.translate(cx, cy);
    if (leanAngle !== 0) ctx.rotate(leanAngle);
    ctx.drawImage(spr.torso.canvas, spr.torso.ox, spr.torso.oy, spr.torso.dw, spr.torso.dh);

    // 3. Celestial head rotating smoothly with aim.
    ctx.save();
    ctx.translate(-1 * sc, -18 * sc);
    ctx.rotate((s.aimAngle - _SAG_BASE_AIM) * 0.45);
    ctx.drawImage(spr.head.canvas, spr.head.ox, spr.head.oy, spr.head.dw, spr.head.dh);
    ctx.restore();

    // 4. Bow arm and 5. massive recurve bow rotating with world aim (canceling torso lean).
    ctx.save();
    ctx.translate(10 * sc, -11 * sc);
    ctx.rotate(s.aimAngle - leanAngle);
    ctx.drawImage(spr.bowArm.canvas, spr.bowArm.ox, spr.bowArm.oy, spr.bowArm.dw, spr.bowArm.dh);
    if (bowScale > 0.02) {
        ctx.save();
        ctx.translate(31 * sc, 0);
        if (bowScale !== 1) ctx.scale(bowScale, bowScale);
        ctx.drawImage(spr.bow.canvas, spr.bow.ox, spr.bow.oy, spr.bow.dw, spr.bow.dh);
        ctx.restore();
    }
    ctx.restore();
    ctx.restore();

    // 6. Draw arm anchored directly at the bowstring nock point so hand and string stay locked together.
    ctx.save();
    ctx.translate(s.nockX, s.nockY);
    ctx.rotate(s.aimAngle);
    ctx.drawImage(spr.drawArm.canvas, spr.drawArm.ox, spr.drawArm.oy, spr.drawArm.dw, spr.drawArm.dh);
    ctx.restore();

    ctx.restore();
}

// Draw taut glowing bowstring and grip flash.
function _sagDrawBowstring(ctx, spr, alpha, bowScale) {
    if (alpha <= 0.01 || bowScale < 0.2) return;
    const s = _sagState;
    const reduced = _sagReduced();
    const vib = (!reduced && s.stringVib > 0.02)
        ? Math.sin(s.time * 0.09) * 8 * s.stringVib
        : 0;
    const cosA = Math.cos(s.aimAngle), sinA = Math.sin(s.aimAngle);
    const nx = s.nockX + cosA * vib;
    const ny = s.nockY + sinA * vib;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(143, 211, 255, ' + (0.38 * alpha).toFixed(3) + ')';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(s.tipUpX, s.tipUpY);
    ctx.lineTo(nx, ny);
    ctx.lineTo(s.tipDnX, s.tipDnY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 246, 220, ' + (0.94 * alpha).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s.tipUpX, s.tipUpY);
    ctx.lineTo(nx, ny);
    ctx.lineTo(s.tipDnX, s.tipDnY);
    ctx.stroke();

    if (s.bowFlash > 0.04 && !reduced) {
        const r = 18 + s.bowFlash * 22;
        ctx.globalAlpha = s.bowFlash * 0.72 * alpha;
        ctx.drawImage(spr.glowGold, s.gripX - r, s.gripY - r, r * 2, r * 2);
    }
    ctx.restore();
}

// Draw the 8-star anatomical constellation skeleton.
function _sagDrawSkeleton(ctx, spr, lineProg, starAlpha, starScale) {
    const s = _sagState;
    ctx.save();

    if (lineProg > 0.01) {
        ctx.lineCap = 'round';
        const total = _SAG_SKEL_EDGES.length;
        ctx.strokeStyle = 'rgba(255, 224, 150, ' + (0.48 * starAlpha).toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < total; i++) {
            const edgeProg = _sagClamp(lineProg * total - i, 0, 1);
            if (edgeProg <= 0) continue;
            const a = _SAG_SKEL_EDGES[i][0];
            const b = _SAG_SKEL_EDGES[i][1];
            const x0 = s.jointX[a], y0 = s.jointY[a];
            const x1 = x0 + (s.jointX[b] - x0) * edgeProg;
            const y1 = y0 + (s.jointY[b] - y0) * edgeProg;
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
        }
        ctx.stroke();
    }

    if (starAlpha > 0.01) {
        const baseSz = (16 + s.archerScale * 1.4) * starScale;
        for (let i = 0; i < 8; i++) {
            let sz = baseSz * (i === 3 || i === 6 ? 1.25 : 0.92);
            if (i === 3 && s.extendFlash > 0) sz *= (1 + s.extendFlash * 0.9);
            ctx.globalAlpha = _sagClamp(starAlpha, 0, 1);
            ctx.drawImage(spr.starGold, s.jointX[i] - sz * 0.5, s.jointY[i] - sz * 0.5, sz, sz);
        }
    }
    ctx.restore();
}

// Draw glowing celestial eyes flaring during intro climax and finisher charge.
function _sagDrawEyes(ctx, spr, alpha, flare) {
    if (alpha <= 0.01) return;
    const s = _sagState;
    const r = (5.2 + s.archerScale * 0.65) * (1 + flare * 1.3);
    ctx.save();
    ctx.globalAlpha = _sagClamp(alpha, 0, 1);
    ctx.drawImage(spr.glowGold, s.eye1X - r, s.eye1Y - r, r * 2, r * 2);
    ctx.drawImage(spr.glowGold, s.eye2X - r * 0.85, s.eye2Y - r * 0.85, r * 1.7, r * 1.7);
    if (flare > 0.15) {
        const sr = r * (1.1 + flare * 1.0);
        ctx.drawImage(spr.starGold, s.eye1X - sr, s.eye1Y - sr, sr * 2, sr * 2);
    }
    ctx.restore();
}

// Draw the growing starlight arrow, constellation lightning, and aim sightline during finisher charge.
function _sagDrawFinisherCharge(ctx, spr, view, H) {
    const s = _sagState;
    const reduced = _sagReduced();
    const t = _sagChargeT(view.phaseMs);
    const ease = _sagEaseOutCubic(t);
    const cosA = Math.cos(s.aimAngle), sinA = Math.sin(s.aimAngle);
    const perpX = -sinA, perpY = cosA;

    const arrowLen = H * 0.46 * ease;
    const sx = s.nockX, sy = s.nockY;
    const ex = sx + cosA * arrowLen;
    const ey = sy + sinA * arrowLen;

    ctx.save();

    const aimX = view.aim ? _sagWorldX(view.aim.x) : (sx + cosA * H * 0.9);
    const aimY = view.aim ? view.aim.y : (sy + sinA * H * 0.9);
    ctx.strokeStyle = 'rgba(143, 211, 255, ' + (0.28 + 0.25 * ease).toFixed(3) + ')';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(aimX, aimY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.36)';
    ctx.lineWidth = 11 * ease + 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 246, 220, 0.95)';
    ctx.lineWidth = 3.2 * ease + 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    const headR = 14 + ease * 24;
    ctx.drawImage(spr.starGold, ex - headR, ey - headR, headR * 2, headR * 2);

    if (!reduced && _sagGfx() <= 2 && ease > 0.15) {
        const segs = 9;
        ctx.strokeStyle = 'rgba(143, 211, 255, 0.84)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const jitter = (i === 0 || i === segs) ? 0 : Math.sin(s.time * 0.055 + i * 2.7) * (10 + 10 * ease);
            const lx = sx + cosA * (arrowLen * u) + perpX * jitter;
            const ly = sy + sinA * (arrowLen * u) + perpY * jitter;
            if (i === 0) ctx.moveTo(lx, ly);
            else ctx.lineTo(lx, ly);
        }
        ctx.stroke();
    }

    const nR = 16 + ease * 22;
    ctx.drawImage(spr.glowGold, sx - nR, sy - nR, nR * 2, nR * 2);

    ctx.restore();
}

// While fused the ship wears the Spirit: silk wings, an aura and eight orbiting stars that burn down with the time left.
function _sagDrawFusion(ctx, spr, view) {
    const s = _sagState;
    const lvl = _sagGfx();
    const reduced = _sagReduced();
    const px = view.player.x, py = view.player.y;
    const intro = view.phase === 'intro';
    const open = intro ? _sagEaseOutCubic(_sagClamp((view.phaseMs - 150) / 350, 0, 1)) : 1;
    const beat = reduced ? 0 : s.volleyTimer / 120;
    const t = reduced ? 0 : s.time * 0.001;
    const k = ctx.canvas.height > ctx.canvas.width * 1.15 ? 0.9 : 1;

    ctx.save();
    ctx.lineCap = 'round';

    if (lvl <= 3 && open > 0) {
        const r = (70 + beat * 10) * k;
        ctx.globalAlpha = (0.4 + beat * 0.18) * open;
        ctx.drawImage(spr.glowMint, px - r, py - r, r * 2, r * 2);
        ctx.globalAlpha = 1;

        const feathers = lvl <= 1 ? 4 : 2;
        for (let side = -1; side <= 1; side += 2) {
            for (let i = 0; i < feathers; i++) {
                const flap = Math.sin(t * 3.2 + i * 0.7) * 9 + beat * 11;
                const reach = (140 - i * 22) * k * open;
                ctx.beginPath();
                ctx.moveTo(px + side * 12, py + 4 + i * 6);
                ctx.quadraticCurveTo(px + side * reach * 0.5, py - (66 - i * 22) * k - flap,
                    px + side * reach, py + (-34 + i * 30) * k - flap * 0.6);
                ctx.strokeStyle = _SAG_WING_COLS[i] + (0.2 * open).toFixed(3) + ')';
                ctx.lineWidth = 12 - i * 1.6;
                ctx.stroke();
                ctx.strokeStyle = _SAG_WING_COLS[i] + (0.85 * open).toFixed(3) + ')';
                ctx.lineWidth = 2.8 - i * 0.35;
                ctx.stroke();
            }
        }
    }

    const left = intro ? 8 : Math.ceil(_sagClamp(view.remainMs / SAG_UNION_MS, 0, 1) * 8);
    const rad = 68 * k * (1 + s.extendFlash * 0.25);
    const spin = reduced ? 0 : s.time * 0.0018;
    const gather = intro ? _sagEaseOutCubic(_sagClamp(view.phaseMs / 400, 0, 1)) : 1;
    for (let i = 0; i < 8; i++) {
        const a = spin + i * Math.PI / 4;
        const x = px + Math.cos(a) * rad, y = py + 14 + Math.sin(a) * rad * 0.4;
        s.ringX[i] = s.arcX[i] + (x - s.arcX[i]) * gather;
        s.ringY[i] = s.arcY[i] + (y - s.arcY[i]) * gather;
    }
    ctx.strokeStyle = 'rgba(255, 224, 150, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        if (i >= left || j >= left) continue;
        ctx.moveTo(s.ringX[i], s.ringY[i]);
        ctx.lineTo(s.ringX[j], s.ringY[j]);
    }
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
        const lit = i < left;
        const sz = lit ? 24 : 11;
        ctx.globalAlpha = lit ? 1 : 0.35;
        ctx.drawImage(spr.starGold, s.ringX[i] - sz / 2, s.ringY[i] - sz / 2, sz, sz);
    }

    if (beat > 0.05 && !intro) {
        const r = 8 + beat * 11;
        ctx.globalAlpha = beat * 0.85;
        for (let side = -1; side <= 1; side++) {
            ctx.drawImage(spr.glowGold, px + side * 18 - r, py - 36 - r, r * 2, r * 2);
        }
    }
    ctx.restore();
}

// The archer exists only for the last arrow: stars leave the ship, link up, and the nebula floods in behind them.
function _sagDrawArcher(ctx, spr, view, W, H) {
    const s = _sagState;
    const lvl = _sagGfx();
    const reduced = _sagReduced();
    const drawing = view.phase === 'finisher' && !view.finisher;
    const ms = drawing ? view.phaseMs : SAG_DRAW_MS;

    if (ms < 200) {
        const u = _sagEaseOutCubic(ms / 200);
        const tail = Math.max(0, u - 0.35);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 150, 0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
            const x0 = s.ringX[i], y0 = s.ringY[i];
            const dx = _sagWorldX(s.jointX[i]) - x0, dy = s.jointY[i] - y0;
            ctx.beginPath();
            ctx.moveTo(x0 + dx * tail, y0 + dy * tail);
            ctx.lineTo(x0 + dx * u, y0 + dy * u);
            ctx.stroke();
            ctx.drawImage(spr.starGold, x0 + dx * u - 14, y0 + dy * u - 14, 28, 28);
        }
        ctx.restore();
        return;
    }

    const lineProg = _sagClamp((ms - 150) / 200, 0, 1);
    const bodyProg = _sagClamp((ms - 250) / 200, 0, 1);
    const bowSc = 0.2 + 0.8 * _sagEaseOutCubic(_sagClamp((ms - 350) / 100, 0, 1));
    const leanAngle = drawing && !reduced ? -0.14 * _sagEaseOutCubic(_sagChargeT(ms)) : 0;
    let alpha = 1;

    ctx.save();
    if (view.phase === 'outro') {
        const prog = _sagClamp((view.phaseMs - _SAG_HOLD_MS) / (SAG_OUTRO_MS - _SAG_HOLD_MS), 0, 1);
        alpha = 1 - prog;
        if (!reduced) {
            const wipeY = s.chestY + (60 - prog * 120) * s.archerScale;
            ctx.beginPath();
            ctx.rect(0, 0, W, Math.max(0, wipeY));
            ctx.clip();
        }
    }
    if (s.face < 0) {
        ctx.translate(s.chestX * 2, 0);
        ctx.scale(-1, 1);
    }

    if (lvl <= 3 && bodyProg > 0) {
        ctx.save();
        if (bodyProg < 1) {
            ctx.beginPath();
            ctx.arc(s.chestX, s.chestY, Math.max(W, H) * 0.65 * _sagEaseOutCubic(bodyProg), 0, Math.PI * 2);
            ctx.clip();
        }
        _sagDrawSpiritSilk(ctx, alpha * bodyProg * 0.92, leanAngle);
        _sagDrawArcherBody(ctx, spr, alpha * bodyProg, bowSc, leanAngle, lvl === 3);
        if (lvl <= 2) _sagDrawBowstring(ctx, spr, alpha * bodyProg, bowSc);
        _sagDrawEyes(ctx, spr, alpha * bodyProg, reduced ? 0.15 : (drawing ? _sagChargeT(ms) * 0.9 : 0));
        ctx.restore();
    }
    _sagDrawSkeleton(ctx, spr, lineProg, alpha * (lvl === 4 ? 0.95 : 0.78), 1);

    if (drawing && ms > 400) _sagDrawFinisherCharge(ctx, spr, view, H);
    ctx.restore();
}

// Public render hook: drawn beneath enemies and enemy bullets.
function _sagFxDrawUnder(ctx) {
    const view = window._sagUnionView;
    if (!view || (view.phase === 'off' && !view.stars)) return;
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const spr = _sagEnsureBake(ctx);
    _sagComputePose(view, W, H);

    const s = _sagState;
    const phase = view.phase;
    const lvl = _sagGfx();

    if (phase === 'off' || phase === 'ready') return;

    // Subtle darkening backdrop rising from bottom (max rgba(4,6,30,0.45)).
    let dimAlpha = 0;
    if (phase === 'intro') dimAlpha = _sagClamp(view.phaseMs / 150, 0, 1);
    else if (phase === 'active' || phase === 'finisher') dimAlpha = 0.85;
    else if (phase === 'outro') dimAlpha = (1 - _sagClamp(view.phaseMs / SAG_OUTRO_MS, 0, 1)) * 0.85;

    if (dimAlpha > 0.01 && lvl <= 3) {
        ctx.save();
        ctx.globalAlpha = dimAlpha;
        const riseH = phase === 'intro' ? H * _sagEaseOutCubic(view.phaseMs / 150) : H;
        ctx.drawImage(spr.dimStrip, 0, H - riseH, W, riseH);
        ctx.restore();
    }

    if (phase === 'intro' || phase === 'active') _sagDrawFusion(ctx, spr, view);
    else if (s.archerOn) _sagDrawArcher(ctx, spr, view, W, H);

    // Draw dimensional rift left behind the finisher arrow (closes over 600ms).
    if (s.riftCount >= 2 && s.riftLife > 0) {
        const riftA = _sagClamp(s.riftLife / s.riftMax, 0, 1);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(143, 211, 255, ' + (0.42 * riftA).toFixed(3) + ')';
        ctx.lineWidth = 7 * riftA;
        ctx.beginPath();
        for (let i = 0; i < s.riftCount; i++) {
            const rx = s.riftX[i] + s.riftJit[i] * riftA;
            const ry = s.riftY[i] + s.riftJit[i] * 0.4 * riftA;
            if (i === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 246, 220, ' + (0.85 * riftA).toFixed(3) + ')';
        ctx.lineWidth = 2.0 * riftA;
        ctx.stroke();
        ctx.restore();
    }
}

// Public render hook: star arrows with curved silk trails and the colossal finisher arrow.
function _sagFxDrawArrows(ctx) {
    const view = window._sagUnionView;
    if (!view || !(view.arrows.length || view.finisher)) return;
    const spr = _sagEnsureBake(ctx);
    const lvl = _sagGfx();
    const H = ctx.canvas.height;

    const arrows = view.arrows;
    if (arrows && arrows.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < arrows.length; i++) {
            const a = arrows[i];
            if (a._tn && a._tn >= 2 && lvl <= 3) {
                const n = a._tn;
                ctx.strokeStyle = a.shard ? 'rgba(143, 211, 255, 0.55)' : 'rgba(100, 255, 160, 0.42)';
                ctx.lineWidth = a.shard ? 3.5 : 4.5;
                ctx.beginPath();
                for (let k = 0; k < n; k++) {
                    const idx = (a._th - n + k + _SAG_ARROW_TRAIL_LEN) % _SAG_ARROW_TRAIL_LEN;
                    const tx = a._tx[idx], ty = a._ty[idx];
                    if (k === 0) ctx.moveTo(tx, ty);
                    else ctx.lineTo(tx, ty);
                }
                ctx.stroke();

                ctx.strokeStyle = 'rgba(255, 246, 220, 0.85)';
                ctx.lineWidth = 1.6;
                ctx.stroke();
            }

            const ang = Math.atan2(a.vy, a.vx);
            ctx.save();
            ctx.translate(a.x, a.y);
            ctx.rotate(ang);
            const sc = a.shard ? 0.82 : 1.0;
            ctx.drawImage(spr.arrowHead, -26 * sc, -14 * sc, 48 * sc, 28 * sc);
            ctx.restore();
        }
        ctx.restore();
    }

    // Colossal finisher arrow (~40% screen height) with twin helical starlight ribbons.
    const fin = view.finisher;
    if (fin) {
        const ang = Math.atan2(fin.vy, fin.vx);
        const len = H * 0.40;
        const cosA = Math.cos(ang), sinA = Math.sin(ang);
        const perpX = -sinA, perpY = cosA;
        const t = _sagState.time * 0.022;

        ctx.save();
        const tailX = fin.x - cosA * len;
        const tailY = fin.y - sinA * len;

        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255, 200, 87, 0.34)';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(fin.x, fin.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(143, 211, 255, 0.58)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(fin.x, fin.y);
        ctx.stroke();

        ctx.strokeStyle = '#fff6dc';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(fin.x, fin.y);
        ctx.stroke();

        if (lvl <= 2) {
            const steps = 16;
            for (let strand = 0; strand < 2; strand++) {
                ctx.strokeStyle = strand === 0 ? 'rgba(100, 255, 160, 0.82)' : 'rgba(255, 233, 176, 0.88)';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                for (let k = 0; k <= steps; k++) {
                    const u = k / steps;
                    const env = Math.sin(u * Math.PI);
                    const off = Math.sin(u * 10.5 - t + strand * Math.PI) * 16 * env;
                    const px = tailX + cosA * (len * u) + perpX * off;
                    const py = tailY + sinA * (len * u) + perpY * off;
                    if (k === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
        }

        ctx.translate(fin.x, fin.y);
        ctx.rotate(ang);
        ctx.fillStyle = '#fff6dc';
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(-14, -18);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-14, 18);
        ctx.closePath();
        ctx.fill();
        ctx.drawImage(spr.starGold, -28, -28, 56, 56);
        ctx.restore();
    }
}

// Public render hook: drawn right after drawPlayer() without obscuring the ship hull.
function _sagFxDrawShip(ctx) {
    const view = window._sagUnionView;
    if (!view) return;
    const s = _sagState;
    const phase = view.phase;

    if (phase !== 'off' && phase !== 'ready') return;
    const stars = _sagClamp(view.stars | 0, 0, 8);
    if (stars <= 0) return;
    const spr = _sagEnsureBake(ctx);

    const reduced = _sagReduced();
    const pulse = (phase === 'ready' && !reduced) ? (0.86 + 0.22 * Math.sin(s.time * 0.006)) : 1;

    ctx.save();
    if (stars >= 4) {
        const lineA = phase === 'ready' ? 0.58 * pulse : 0.28 + (stars - 4) * 0.06;
        ctx.strokeStyle = 'rgba(255, 224, 150, ' + lineA.toFixed(3) + ')';
        ctx.lineWidth = phase === 'ready' ? 1.8 : 1.3;
        ctx.beginPath();
        for (let i = 0; i < _SAG_TEAPOT_EDGES.length; i++) {
            const a = _SAG_TEAPOT_EDGES[i][0];
            const b = _SAG_TEAPOT_EDGES[i][1];
            if (a < stars && b < stars) {
                ctx.moveTo(s.arcX[a], s.arcY[a]);
                ctx.lineTo(s.arcX[b], s.arcY[b]);
            }
        }
        ctx.stroke();
    }

    for (let i = 0; i < stars; i++) {
        const flash = s.starFlash[i];
        const sz = (26 + flash * 14) * pulse;
        ctx.globalAlpha = _sagClamp(0.92 * pulse + flash * 0.2, 0, 1);
        ctx.drawImage(spr.starGold, s.arcX[i] - sz * 0.5, s.arcY[i] - sz * 0.5, sz, sz);
    }
    ctx.restore();
}

// Public render hook: top layer for shockwaves, particles, star comets, and finisher hit constellation.
function _sagFxDrawOver(ctx) {
    const spr = _sagState.sprites;
    if (!spr) return;
    const s = _sagState;
    const lvl = _sagGfx();

    ctx.save();

    for (let i = 0; i < _SAG_FX_CAP; i++) {
        const f = s.fxPool[i];
        if (!f.active) continue;
        const u = 1 - f.life / f.max;
        const inv = 1 - u;

        if (f.kind === _SAG_K_STAR_FLY || f.kind === _SAG_K_EXTEND) {
            const e = _sagEaseInOutQuad(u);
            const omt = 1 - e;
            const x = omt * omt * f.x + 2 * omt * e * f.cx + e * e * f.tx;
            const y = omt * omt * f.y + 2 * omt * e * f.cy + e * e * f.ty;
            const r = f.kind === _SAG_K_EXTEND ? 26 : 22;
            ctx.globalAlpha = _sagClamp(inv * 1.4, 0, 1);
            ctx.drawImage(f.kind === _SAG_K_EXTEND ? spr.glowMint : spr.starGold, x - r, y - r, r * 2, r * 2);
        } else if (f.kind === _SAG_K_WAVE) {
            const r = f.r0 + (f.r1 - f.r0) * _sagEaseOutCubic(u);
            ctx.globalAlpha = inv * 0.72;
            ctx.strokeStyle = '#ffc857';
            ctx.lineWidth = 1.5 + inv * 4.5;
            ctx.beginPath();
            ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
            ctx.stroke();
        } else if (f.kind === _SAG_K_SPARK) {
            const r = f.r0 + (f.r1 - f.r0) * u;
            ctx.globalAlpha = inv * 0.85;
            ctx.drawImage(spr.starGold, f.x - r, f.y - r, r * 2, r * 2);
        } else if (f.kind === _SAG_K_CROSS) {
            const arm = f.r0 + (f.r1 - f.r0) * _sagEaseOutCubic(u);
            ctx.globalAlpha = inv * 0.92;
            ctx.strokeStyle = '#fff6dc';
            ctx.lineWidth = 2.5 + inv * 5;
            ctx.beginPath();
            ctx.moveTo(f.x - arm, f.y); ctx.lineTo(f.x + arm, f.y);
            ctx.moveTo(f.x, f.y - arm); ctx.lineTo(f.x, f.y + arm);
            ctx.stroke();
            const gr = arm * 0.35;
            ctx.drawImage(spr.glowGold, f.x - gr, f.y - gr, gr * 2, gr * 2);
        }
    }

    if (s.lanceMs > 0) {
        const k = s.lanceMs / 280;
        // Runs on past the target so the shot looks like it punched through
        const ex = s.lanceTX + (s.lanceTX - s.lanceX) * 0.6;
        const ey = s.lanceTY + (s.lanceTY - s.lanceY) * 0.6;
        ctx.globalAlpha = k;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.lanceX, s.lanceY);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = 'rgba(255, 200, 87, 0.35)';
        ctx.lineWidth = 34 * k;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(143, 211, 255, 0.7)';
        ctx.lineWidth = 15 * k;
        ctx.stroke();
        ctx.strokeStyle = '#fff6dc';
        ctx.lineWidth = 5 * k;
        ctx.stroke();
    }

    if (s.hitBurstActive) {
        const age = s.hitBurstAge;
        const expand = _sagEaseOutCubic(_sagClamp(age / 220, 0, 1));
        const fade = age < 280 ? 1 : _sagClamp(1 - (age - 280) / 480, 0, 1);

        if (fade > 0.01) {
            ctx.globalAlpha = fade;
            if (age >= 70) {
                const lineA = fade * _sagClamp((age - 70) / 140, 0, 1) * 0.78;
                ctx.strokeStyle = 'rgba(255, 224, 150, ' + lineA.toFixed(3) + ')';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                for (let i = 0; i < _SAG_TEAPOT_EDGES.length; i++) {
                    const a = _SAG_TEAPOT_EDGES[i][0];
                    const b = _SAG_TEAPOT_EDGES[i][1];
                    ctx.moveTo(s.hitBurstX + s.hitBurstStarsX[a] * expand, s.hitBurstY + s.hitBurstStarsY[a] * expand);
                    ctx.lineTo(s.hitBurstX + s.hitBurstStarsX[b] * expand, s.hitBurstY + s.hitBurstStarsY[b] * expand);
                }
                ctx.stroke();
            }

            const starSz = 34 * (0.65 + 0.55 * fade);
            for (let i = 0; i < 8; i++) {
                const sx = s.hitBurstX + s.hitBurstStarsX[i] * expand;
                const sy = s.hitBurstY + s.hitBurstStarsY[i] * expand;
                ctx.drawImage(spr.starGold, sx - starSz * 0.5, sy - starSz * 0.5, starSz, starSz);
            }
        }
    }

    if (lvl <= 3) {
        for (let i = 0; i < _SAG_PT_CAP; i++) {
            const p = s.ptPool[i];
            if (!p.active) continue;
            const a = _sagClamp(p.life / p.max, 0, 1);
            ctx.globalAlpha = a * 0.85;
            const r = p.size * (0.6 + 0.5 * a);
            const disc = p.kind === 1 ? spr.glowBlue : (p.kind === 2 ? spr.glowMint : spr.glowGold);
            ctx.drawImage(disc, p.x - r * 2, p.y - r * 2, r * 4, r * 4);
        }
    }

    ctx.restore();
}

// Public render hook: autoshot crescent blade (strictly 1 drawImage per blade, caller wraps ctx.save).
function _sagFxDrawCrescent(ctx, shot) {
    const spr = _sagEnsureBake(ctx);
    const ang = Math.atan2(shot.vy, shot.vx);
    ctx.translate(shot.x, shot.y);
    ctx.rotate(ang);
    ctx.drawImage(spr.crescent, -24, -28, 48, 56);
}
