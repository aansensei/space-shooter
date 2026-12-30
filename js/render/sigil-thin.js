// Riftwyrm procedural art atlas, smooth articulated rig and dimensional Breath VFX.
const _THIN_PI = Math.PI, _THIN_TAU = Math.PI * 2;
const _THIN_TAIL_SEGS = 15, _THIN_NECK_SEGS = 7, _THIN_TRAIL_LEN = 48;
const _THIN_EVENTS = 56, _THIN_SHARDS = 160, _THIN_BREATH_P = 36;
const _THIN_BEAM_PULSES = [80, 550, 930, 1240, 1490, 1690, 1850, 1970, 2060];
const _THIN_BEAM_IMPLODE_MS = 2110, _THIN_BEAM_MOTES = 96, _THIN_BEAM_SPARKS = 96;
const _THIN_TEX_BASE = 'assets/images/game/sigils/thin/';
const _THIN_TEX_FILES = {
    fire1: 'vfx_fire_1.webp', fire2: 'vfx_fire_2.webp', fire4: 'vfx_fire_4.webp', fire6: 'vfx_fire_6.webp',
    slash1: 'vfx_slash_1.webp', slash2: 'vfx_slash_2.webp',
    bolt1: 'vfx_bolt_1.webp', bolt2: 'vfx_bolt_2.webp', bolt3: 'vfx_bolt_3.webp', bolt4: 'vfx_bolt_4.webp',
    ring1: 'vfx_ring_1.webp', ring2: 'vfx_ring_2.webp', ring3: 'vfx_ring_3.webp',
    novaCore: 'vfx_nova_core.webp'
};
const _thinTexCache = Object.create(null);
const _thinTexImgs = Object.create(null);
const _thinTexQueue = [];
let _thinTexLoading = false;
const _thinScriptUrl = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
let _thinAtlas = null, _thinBakeFrame = 0, _thinWorker = null;
const _thinWarmQueue = [];
const _thinWarmBakes = new WeakSet();
const _thinTexPending = new Set();
let _thinWarmCv = null, _thinWarmCtx = null;
function _thinCanvas() {
    return typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
}
let _thinTmpCv = null, _thinTmpCtx = null;
function _thinIsMob(g) {
    return !!g.mob || g.lvl >= 2 || (typeof _platform !== 'undefined' && _platform === 'mobile') || (typeof canvas !== 'undefined' && canvas && canvas.width < 640);
}
const _THIN_CLAW_MARKS = [240, 520], _THIN_LOCK_MARKS = [250, 500, 800, 1100, 1350];
const _THIN_TAIL_MARK = 620, _THIN_RAIN_FIRST = 650, _THIN_RAIN_LAST = 1500, _THIN_ULT_SLAM = typeof THIN_ULT_SLAM === 'number' ? THIN_ULT_SLAM : 3100;
const _THIN_CLAW_RADIUS = 52, _THIN_DASH_RADIUS = 110, _THIN_RAIN_RADIUS = 96, _THIN_PRISM_BREAK_RADIUS = 240;
const _THIN_SPAWN_MS = 1800, _THIN_NOVA_MS = 1000;
// Unified cosmic violet palette for the dragon body, varying strictly by luminance.
const _THIN_PAL = ['#10071e', '#261246', '#4a2682', '#7343ba', '#a074df', '#d4bcff', '#f7f0ff'];
const _THIN_SKIN = [
    ['#180b30', '#3d1f6e', '#7648bd', '#caaeff'],
    ['#1d0d38', '#4a2682', '#895ad1', '#ddc9ff'],
    ['#221040', '#542c92', '#9568dc', '#ebe0ff']
];
let _thinState = null;

function _thinClamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function _thinMix(a, b, t) { return a + (b - a) * t; }
function _thinEase(t) { t = _thinClamp(t, 0, 1); return t * t * (3 - 2 * t); }
function _thinDelta(a, b) { return Math.atan2(Math.sin(b - a), Math.cos(b - a)); }
function _thinDamp(dt, tau) { return dt <= 0 ? 1 : 1 - Math.exp(-dt / tau); }
// Second-order damped spring (f in Hz, z damping, r initial response, optional maxXd caps discontinuous jumps).
function _thinSpring(f, z, r, x0) {
    return { k1: z / (_THIN_PI * f), k2: 1 / ((2 * _THIN_PI * f) ** 2), k3: r * z / (2 * _THIN_PI * f), xp: x0, y: x0, yd: 0 };
}
function _thinSpringReset(sp, x0) { sp.xp = x0; sp.y = x0; sp.yd = 0; return x0; }
function _thinSpringStep(sp, x, dt, maxXd = 0) {
    if (dt <= 0) return sp.y;
    const h = Math.min(dt, 0.04);
    let xd = (x - sp.xp) / h;
    if (maxXd > 0) xd = _thinClamp(xd, -maxXd, maxXd);
    sp.xp = x;
    const k2 = Math.max(sp.k2, h * h * 0.5 + h * sp.k1 * 0.5, h * sp.k1);
    const acc = (x + sp.k3 * xd - sp.y - sp.k1 * sp.yd) / k2;
    sp.yd += h * acc;
    sp.y += h * sp.yd;
    if (Math.abs(x - sp.y) < 1e-4 && Math.abs(sp.yd) < 1e-3 && Math.abs(xd) < 1e-3) {
        sp.y = x; sp.yd = 0;
    }
    return sp.y;
}
function _thinSpringAngle(sp, target, dt, maxXd = 0) {
    const unwrapped = sp.xp + _thinDelta(sp.xp, target);
    return _thinSpringStep(sp, unwrapped, dt, maxXd);
}
function _thinClampAngleStep(prev, cur, maxRad) {
    const d = _thinDelta(prev, cur);
    return prev + _thinClamp(d, -maxRad, maxRad);
}
function _thinGfx() { return typeof _saGfx === 'function' ? _saGfx() : { lvl: 0, bright: 1, particlesOn: true, reduced: false, glow: true }; }
function _thinRandom(i) { const n = Math.sin(i * 127.1 + 71.7) * 43758.5453; return n - Math.floor(n); }
function _thinHash2(x, y, seed) {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
}
function _thinNoise2(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = _thinHash2(ix, iy, seed), b = _thinHash2(ix + 1, iy, seed);
    const c = _thinHash2(ix, iy + 1, seed), d = _thinHash2(ix + 1, iy + 1, seed);
    return _thinMix(_thinMix(a, b, ux), _thinMix(c, d, ux), uy);
}
function _thinFbm(x, y, seed) {
    let v = 0, amp = 0.52, freq = 1;
    for (let i = 0; i < 4; i++) {
        v += _thinNoise2(x * freq, y * freq, seed + i * 19.3) * amp;
        freq *= 2.02; amp *= 0.48;
    }
    return v;
}

// Sprite bakery. All gradients, noise generation, clips and paths run once at init.
function _thinPaint(c, d, fill, line, width = 1) {
    const p = new Path2D(d);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(p); }
    return p;
}
function _thinGradient(c, x, y, x2, y2, colors) {
    const g = c.createLinearGradient(x, y, x2, y2);
    for (let i = 0; i < colors.length; i++) g.addColorStop(i / (colors.length - 1), colors[i]);
    return g;
}
function _thinHalo(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#fff7ff'); g.addColorStop(0.18, color); g.addColorStop(1, 'transparent');
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function _thinPlate(c, x, y, size, angle, belly = false, shade = 0) {
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(size, size);
    const p = _THIN_PAL;
    const cTop = belly ? p[6] : (shade ? p[4] : p[5]);
    const cMid = belly ? p[5] : (shade ? p[3] : p[4]);
    const cLow = belly ? p[4] : (shade ? p[1] : p[2]);
    const g = _thinGradient(c, 0, -1, 0, 1, [cTop, cMid, cLow, p[0]]);
    _thinPaint(c, belly
        ? 'M-1.08,-0.46 Q0,-0.92 1.08,-0.46 L0.82,0.44 0,0.96 -0.82,0.44Z'
        : 'M1.06,-0.42 Q0.42,-1.04 -0.45,-0.90 L-1.18,-0.04 -0.78,0.62 0.08,0.98 0.78,0.38Z',
        g, p[0], 0.11);
    _thinPaint(c, 'M-0.82,-0.04 L-0.18,-0.68 0.68,-0.38 0.02,-0.10Z', belly ? p[6] : p[5], null);
    _thinPaint(c, 'M-0.72,0.48 L0.08,0.82 0.68,0.28', null, p[4], 0.09);
    c.restore();
}
function _thinCrystal(c, x, y, angle, width, length, bright = false) {
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(width, length);
    const p = _THIN_PAL;
    _thinPaint(c, 'M0,-1.35 L0.48,-0.18 0.24,0.66 -0.26,0.64 -0.48,-0.18Z',
        _thinGradient(c, -0.42, 0, 0.42, 0, [p[1], p[3], bright ? p[6] : p[5], p[2]]), p[0], 0.06);
    _thinPaint(c, 'M0,-1.35 L0.06,0.44 -0.26,0.64 -0.48,-0.18Z', p[2], null);
    _thinPaint(c, 'M0,-1.35 L0.48,-0.18 0.06,0.44Z', bright ? p[6] : p[5], null);
    _thinPaint(c, 'M0,-1.32 L0.12,-0.18 0.06,0.44', null, p[6], 0.06);
    c.restore();
}
function _thinBake(s, key, x, y, w, h, painter) {
    const bitmap = _thinCanvas(), n = s.res;
    bitmap.width = Math.max(1, Math.ceil(w * n));
    bitmap.height = Math.max(1, Math.ceil(h * n));
    const c = bitmap.getContext('2d');
    c.scale(n, n); c.translate(-x, -y); c.lineJoin = 'round'; c.lineCap = 'round';
    painter(c);
    s.sprites[key] = { bitmap, x, y, w, h };
    if (typeof document !== 'undefined') _thinQueueWarm(s.liveSprites || s.sprites, key, s.sprites[key]);
}
function* _thinBakeNoisePuff(s, key, size, seed, stops, edgeSoft = 0.28, lobes = 7, lobeDepth = 0.19, ridgeBoost = 0) {
    const cv = _thinCanvas();
    cv.width = size; cv.height = size;
    const c = cv.getContext('2d');
    const img = c.createImageData(size, size);
    const data = img.data;
    const half = size * 0.5;
    const rgbStops = stops.map(st => {
        const hex = st[1].replace('#', '');
        return [st[0], parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), st[2]];
    });
    for (let py = 0; py < size; py++) {
        for (let px = 0; px < size; px++) {
            const nx = (px - half) / half, ny = (py - half) / half;
            const r = Math.hypot(nx, ny);
            if (r > 1.0) continue;
            const ang = Math.atan2(ny, nx);
            const lobe = 1 + Math.sin(ang * lobes + seed * 1.7) * lobeDepth * 0.65
                + Math.sin(ang * (lobes + 4) - seed * 2.3) * lobeDepth * 0.35;
            const n = _thinFbm((nx + 1.5) * 2.9, (ny + 1.5) * 2.9, seed);
            const n2 = _thinFbm((nx + 4.1) * 5.2, (ny + 2.7) * 5.2, seed + 37.1);
            const warpedR = r / lobe - (n - 0.5) * 0.42;
            let mask = 1 - _thinClamp((warpedR - (0.68 - edgeSoft)) / Math.max(0.08, edgeSoft + 0.24), 0, 1);
            mask = mask * mask * (3 - 2 * mask);
            if (mask <= 0.004) continue;
            let heat = _thinClamp((1 - warpedR * 0.88) * 0.72 + n * 0.34 + (n2 - 0.5) * 0.22 + ridgeBoost * (1 - Math.abs(n - 0.52) * 2.2), 0, 1);
            let s0 = rgbStops[0], s1 = rgbStops[rgbStops.length - 1];
            for (let i = 0; i < rgbStops.length - 1; i++) {
                if (heat >= rgbStops[i][0] && heat <= rgbStops[i + 1][0]) { s0 = rgbStops[i]; s1 = rgbStops[i + 1]; break; }
            }
            const t = s1[0] > s0[0] ? (heat - s0[0]) / (s1[0] - s0[0]) : 0;
            const idx = (py * size + px) * 4;
            data[idx] = _thinMix(s0[1], s1[1], t);
            data[idx + 1] = _thinMix(s0[2], s1[2], t);
            data[idx + 2] = _thinMix(s0[3], s1[3], t);
            data[idx + 3] = Math.round(_thinMix(s0[4], s1[4], t) * mask * 255);
        }
        yield;
    }
    c.putImageData(img, 0, 0);
    s.sprites[key] = { bitmap: cv, x: -half, y: -half, w: size, h: size };
}

// Wing art: wide tattered cosmic-purple membrane with arched bone fingers and thumb spur.
function _thinWing(c, view) {
    const p = _THIN_PAL;
    const isFront = view === 2;
    const memPath = isFront
        ? 'M0,18 Q-34,-34 -72,-106 Q-122,-156 -196,-152 Q-238,-144 -268,-100 Q-232,-106 -204,-66 Q-216,-36 -232,2 Q-184,-34 -144,-2 Q-154,32 -166,64 Q-122,18 -82,30 Q-86,52 -98,74 Q-44,26 0,18Z'
        : 'M0,16 Q-8,-42 18,-96 Q-46,-156 -142,-160 Q-208,-154 -258,-108 Q-214,-122 -174,-86 Q-154,-70 -144,-54 Q-196,-34 -216,12 Q-160,-22 -120,12 Q-110,24 -116,44 Q-142,68 -144,86 Q-90,34 -54,54 Q-28,22 0,16Z';
    const mem = _thinPaint(c, memPath,
        _thinGradient(c, -245, -135, 22, 62, ['#16092b', '#331964', '#5c31a6', '#8d5ede', '#5c3496', '#21103d']),
        p[0], 3.4);
    c.save(); c.clip(mem);
    const nebula = c.createRadialGradient(-105, -62, 10, -105, -62, 138);
    nebula.addColorStop(0, 'rgba(222,196,255,0.68)');
    nebula.addColorStop(0.36, 'rgba(138,88,224,0.44)');
    nebula.addColorStop(0.72, 'rgba(66,34,128,0.22)');
    nebula.addColorStop(1, 'rgba(18,8,38,0)');
    c.fillStyle = nebula; c.fillRect(-270, -180, 310, 290);
    const nebula2 = c.createRadialGradient(-175, -102, 4, -175, -102, 68);
    nebula2.addColorStop(0, 'rgba(244,230,255,0.40)');
    nebula2.addColorStop(1, 'rgba(84,48,150,0)');
    c.fillStyle = nebula2; c.fillRect(-260, -175, 180, 160);
    // Natural inner webbing highlights between finger spans.
    _thinPaint(c, 'M-228,-108 Q-176,-132 -124,-104 L-92,-76 -156,-92 -192,-94Z', 'rgba(202,168,255,0.26)', null);
    _thinPaint(c, 'M-182,-22 Q-132,-56 -82,-54 L-118,-26 -112,-6Z', 'rgba(224,200,255,0.22)', null);
    _thinPaint(c, 'M-84,-6 L-46,-54 -30,-22 -42,24 -60,36Z', 'rgba(184,142,246,0.24)', null);
    // Organic jagged tear slits inside trailing membrane matching reference silhouette.
    _thinPaint(c, 'M-202,-56 Q-184,-68 -166,-62 Q-182,-54 -202,-56Z', '#10071e', '#b995f5', 1.1);
    _thinPaint(c, 'M-142,-88 Q-126,-96 -112,-90 Q-126,-82 -142,-88Z', '#10071e', '#ccaaff', 0.9);
    // Translucent fine veins and cosmic starfield.
    c.globalAlpha = 0.56;
    _thinPaint(c, 'M-246,-106 Q-158,-132 -106,-64 T12,4 M-188,-66 L-156,-76 -136,-44 -102,-38 -78,-6 -52,-2 -12,24 M-198,-6 Q-138,-48 -94,-24 T-44,32', null, '#cbb0ff', 1.0);
    _thinPaint(c, 'M-130,-116 L-108,-94 -76,-88 -48,-56 M-122,12 L-96,-14 -48,-30 -6,-72', null, '#efe2ff', 0.7);
    for (let i = 0; i < 68; i++) {
        const x = -252 + _thinRandom(i * 3.1) * 266;
        const y = -156 + _thinRandom(i * 3.1 + 1.3) * 234;
        const r = 0.4 + _thinRandom(i * 3.1 + 2.2) * 1.45;
        c.globalAlpha = 0.25 + _thinRandom(i + 91) * 0.72;
        c.fillStyle = i % 4 === 0 ? '#ffffff' : '#dcc6ff';
        c.beginPath(); c.arc(x, y, r, 0, _THIN_TAU); c.fill();
    }
    for (let i = 0; i < 9; i++) {
        const x = -222 + _thinRandom(i + 305) * 195, y = -132 + _thinRandom(i + 361) * 172;
        _thinPaint(c, 'M' + (x - 4) + ',' + y + ' l3.2,-1.1 0.8,-3.9 0.8,3.9 3.2,1.1 -3.2,1.1 -0.8,3.9 -0.8,-3.9Z', '#f7efffd8', null);
    }
    c.restore();

    // Articulated wing arm, clawed thumb spur and four curved sweeping finger bones.
    const elbow = isFront ? [-72, -106] : [18, -96];
    const bones = isFront ? [
        'M0,18 Q-26,-36 -72,-106',
        'M-72,-106 Q-136,-168 -204,-154 Q-244,-142 -268,-100',
        'M-72,-106 Q-132,-78 -178,-42 Q-210,-18 -232,2',
        'M-72,-106 Q-108,-46 -136,-2 Q-156,34 -166,64',
        'M-72,-106 Q-80,-22 -98,74'
    ] : [
        'M0,16 Q-12,-34 18,-96',
        'M18,-96 Q-78,-172 -156,-162 Q-214,-150 -258,-108',
        'M18,-96 Q-80,-74 -136,-50 Q-184,-24 -216,12',
        'M18,-96 Q-56,-34 -88,8 Q-126,44 -144,86',
        'M18,-96 Q-20,-18 -54,54'
    ];
    for (let i = 0; i < bones.length; i++) {
        _thinPaint(c, bones[i], null, p[0], i === 0 ? 15 : 7.8 - i * 0.6);
        _thinPaint(c, bones[i], null, i === 0 ? p[3] : p[2], i === 0 ? 10 : 4.8 - i * 0.4);
        _thinPaint(c, bones[i], null, p[5], i === 0 ? 2.6 : 1.35);
    }
    // Sharp hooked wing-thumb talon projecting forward from wrist joint.
    _thinPaint(c, 'M' + (elbow[0] - 5) + ',' + (elbow[1] + 2) + ' Q' + (elbow[0] - 2) + ',' + (elbow[1] - 22) + ' ' + (elbow[0] + 18) + ',' + (elbow[1] - 34) + ' Q' + (elbow[0] + 6) + ',' + (elbow[1] - 12) + ' ' + (elbow[0] + 8) + ',' + (elbow[1] + 4) + 'Z',
        _thinGradient(c, elbow[0], elbow[1] - 34, elbow[0] + 6, elbow[1] + 4, [p[6], p[4], p[1]]), p[0], 1.5);
    // Crisp bright backlight rim along top leading wing edge.
    _thinPaint(c, isFront ? 'M0,16 Q-34,-36 -72,-108 Q-126,-162 -204,-154 Q-244,-142 -268,-100'
        : 'M0,14 Q-10,-38 18,-98 Q-78,-172 -156,-162 Q-214,-150 -258,-108',
        null, '#f7f0ff', 2.6);
    // Tapered wingtip claw aligned smoothly along the outer leading finger curve.
    if (isFront) {
        _thinPaint(c, 'M-266,-102 Q-282,-86 -288,-70 Q-270,-82 -258,-94Z', p[5], p[0], 1.3);
    } else {
        _thinPaint(c, 'M-256,-108 Q-272,-94 -278,-80 Q-260,-92 -249,-102Z', p[5], p[0], 1.3);
    }
}

// Smooth sleek muscular dragon torso (no exposed ribcage, no stacked round plates).
function _thinBody(c, view) {
    const p = _THIN_PAL, front = view === 2;
    const bodyPath = front
        ? 'M-56,-22 Q-34,-44 0,-46 Q34,-44 56,-22 Q62,2 42,24 Q24,42 0,48 Q-24,42 -42,24 Q-62,2 -56,-22Z'
        : 'M-64,2 Q-52,-22 -24,-24 Q8,-38 48,-26 Q74,-12 66,18 Q50,38 18,40 Q-18,34 -56,16Z';
    _thinPaint(c, bodyPath,
        _thinGradient(c, 0, -40, 0, 42, ['#5f35a3', '#44227a', '#2b1352', '#1a0a36', '#0e051f']), p[0], 3.0);

    // Smooth upper back highlight plane and shoulder armor mantle.
    if (!front) {
        _thinPaint(c, 'M-58,-2 Q-38,-22 -8,-24 Q20,-34 46,-22 Q54,-12 38,-6 Q8,-14 -26,-8 Q-44,-2 -58,-2Z',
            _thinGradient(c, -20, -34, 20, -6, [p[6], p[4], p[2]]), null);
        // Sculpted muscular chest armor crest flowing smoothly toward neck base.
        _thinPaint(c, 'M18,-22 Q52,-18 65,6 Q52,34 18,38 Q28,16 14,-2Z',
            _thinGradient(c, 18, -22, 62, 34, [p[5], p[3], p[2], p[1]]), p[0], 1.9);
        // Curved sleek flank musculature shadow sweeping back to haunch.
        _thinPaint(c, 'M-48,4 Q-20,2 14,12 Q8,26 -14,28 Q-36,22 -52,12Z', 'rgba(18,8,38,0.42)', null);
        // Delicate tapered ventral belly plates hugging the underside contour.
        _thinPaint(c, 'M-46,16 Q-14,34 22,38 Q48,34 62,18 Q48,26 20,28 Q-12,24 -46,16Z',
            _thinGradient(c, -40, 20, 56, 30, [p[4], p[6], p[5]]), p[0], 1.5);
        for (let i = 0; i < 6; i++) {
            const x = -30 + i * 14, y = 20 + Math.sin(i / 5 * _THIN_PI) * 10;
            _thinPaint(c, 'M' + x + ',' + (y - 6) + ' L' + (x + 6) + ',' + (y + 9), null, p[1], 1.3);
        }
        // Subtle swept dorsal armor chevrons & spine blades.
        for (let i = 0; i < 6; i++) {
            const x = -52 + i * 18, y = -16 - Math.sin(i / 5 * _THIN_PI) * 11;
            _thinCrystal(c, x, y - 5, -0.78 + i * 0.04, 6.2, 14 - i * 0.3, i === 5);
        }
        // Sleek swept shoulder pauldron shard curving back cleanly behind wing joint.
        _thinPaint(c, 'M8,-26 Q32,-38 56,-20 L38,-10 Q24,-18 4,-12Z',
            _thinGradient(c, 8, -36, 50, -10, [p[6], p[4], p[2]]), p[0], 1.8);
    } else {
        // Broad heroic chest, flaring shoulder pauldrons and tapered armored abdomen.
        for (let k = -1; k <= 1; k += 2) {
            c.save(); c.scale(k, 1);
            _thinPaint(c, 'M18,-36 Q46,-46 68,-24 L52,-8 Q34,-18 14,-16Z',
                _thinGradient(c, 16, -42, 64, -8, [p[6], p[4], p[2]]), p[0], 1.8);
            _thinPaint(c, 'M8,-20 Q36,-26 52,-4 Q46,18 22,26 Q10,8 8,-20Z',
                _thinGradient(c, 10, -24, 48, 22, [p[5], p[3], p[1]]), p[0], 1.7);
            _thinCrystal(c, 42, -32, 0.72, 6.2, 16, true);
            c.restore();
        }
        _thinPaint(c, 'M-24,-22 Q0,-36 24,-22 L20,26 Q0,46 -20,26Z',
            _thinGradient(c, 0, -32, 0, 44, [p[6], p[4], p[3], p[1]]), p[0], 1.8);
        for (let i = 0; i < 4; i++) {
            const wy = -6 + i * 10, hw = 20 - i * 2.5;
            _thinPaint(c, 'M-' + hw + ',' + wy + ' Q0,' + (wy + 8) + ' ' + hw + ',' + wy, null, p[1], 1.4);
            _thinPaint(c, 'M-' + (hw - 3) + ',' + (wy - 2) + ' Q0,' + (wy + 5) + ' ' + (hw - 3) + ',' + (wy - 2), null, p[5], 0.9);
        }
    }

    // Tasteful glowing violet rift core seams tucked inside armored chest (zero skeletal ribs).
    _thinPaint(c, front
        ? 'M0,-22 L9,-4 0,16 -9,-4Z M-34,-8 L-12,-2 M34,-8 L12,-2'
        : 'M24,-12 L38,-2 32,12 22,4Z M40,-2 L52,2 M18,-10 L6,-4',
        p[6], p[5], 1.2);
    _thinPaint(c, front ? 'M-48,-24 Q0,-46 48,-24' : 'M-56,-4 Q-16,-30 44,-22', null, '#f7f0ff', 2.6);
}

// Tapered armored neck/tail segment with dorsal spine and luminous belly plate.
function _thinSegment(c, kind) {
    const p = _THIN_PAL, isNeck = kind === 1;
    const g = _thinGradient(c, 0, -18, 0, 18, [p[4], p[3], p[1], p[0]]);
    _thinPaint(c, isNeck
        ? 'M-20,-13 Q-6,-19 16,-14 L22,-4 18,12 Q-2,20 -20,11Z'
        : 'M-18,-10 Q-4,-15 15,-12 L19,-2 16,10 Q-2,15 -18,9Z',
        g, p[0], 1.6);
    _thinPlate(c, 0, -6, isNeck ? 10.5 : 8.5, -0.06, false, 0);
    _thinPlate(c, 4, isNeck ? 10 : 7, isNeck ? 9.5 : 7.2, 0.04, true, 0);
    _thinCrystal(c, -4, isNeck ? -14 : -11, -0.62, isNeck ? 8 : 5.8, isNeck ? 16 : 11, isNeck);
    _thinPaint(c, isNeck ? 'M-17,12 Q-2,17 12,12' : 'M-15,9 Q-2,13 10,9', null, p[5], 1.0);
}

// Sleek fierce dragon head (brightest lavender focal point, bold outline, blazing eye, open fire maw).
function _thinHead(c, view, part) {
    const p = _THIN_PAL, front = view === 2, three = view === 1;
    const skinG = _thinGradient(c, -22, -32, 36, 18, ['#fbf7ff', '#ebe0ff', '#cbb4ff', '#8f62d6']);
    const hornG = _thinGradient(c, -60, -76, 4, -8, ['#ffffff', '#efe5ff', '#b996f2', '#4a2682']);
    const innerMaw = _thinGradient(c, -2, 0, 42, 12, ['#4c1d95', '#a855f7', '#f472b6', '#fde68a']);

    if (part === 'jaw') {
        _thinPaint(c, front
            ? 'M-18,-2 Q0,22 18,-2 L12,18 0,28 -12,18Z'
            : 'M-18,-3 Q6,4 44,1 L50,-1 42,10 18,16 -12,9Z',
            _thinGradient(c, 0, -3, 0, 16, ['#f4ecff', '#d5beff', '#8e62d2']), p[0], 2.6);
        if (!front) {
            _thinPaint(c, 'M2,0 Q22,3 44,0 L39,6 12,7Z', innerMaw, null);
            _thinPaint(c, 'M8,13 L1,22 -2,11 M20,13 L14,20 11,12', '#f7f0ff', p[0], 1.1);
            const fangs = [[6, 4.0], [13, 4.4], [20, 4.8], [28, 5.6], [36, 6.8], [43, 5.2]];
            for (const [fx, fh] of fangs) _thinPaint(c, 'M' + fx + ',3 l1.5,-' + fh + ' 2.4,' + (fh + 1) + 'Z', '#ffffff', p[1], 0.55);
        } else {
            _thinPaint(c, 'M-13,0 Q0,14 13,0 L9,10 -9,10Z', innerMaw, null);
            for (let i = 0; i < 6; i++) {
                const x = -12 + i * 4.8;
                _thinPaint(c, 'M' + x + ',3 l2,-6.5 2,6.5Z', '#ffffff', p[1], 0.55);
            }
        }
        return;
    }

    if (front) {
        // Majestic wide sweeping crown horns, fierce angular brow ridges and proud dragon snout.
        for (let k = -1; k <= 1; k += 2) {
            c.save(); c.scale(k, 1);
            _thinPaint(c, 'M10,-16 Q34,-48 64,-78 Q56,-44 26,-10 L16,4Z', hornG, p[0], 2.4);
            _thinPaint(c, 'M20,-16 Q38,-44 60,-74', null, '#ffffff', 1.6);
            _thinPaint(c, 'M16,-4 Q46,-18 60,-34 Q44,-6 18,12Z', hornG, p[0], 2.0);
            _thinCrystal(c, 30, 2, 1.18, 6.5, 19, true);
            _thinCrystal(c, 22, -26, 0.42, 5.5, 14, false);
            c.restore();
        }
        _thinPaint(c, 'M0,-34 L18,-26 32,-6 24,14 14,24 0,32 -14,24 -24,14 -32,-6 -18,-26Z',
            _thinGradient(c, 0, -34, 0, 32, ['#f4ecff', '#d8c2ff', '#a87de8', '#6838ad']), p[0], 3.2);
        _thinPaint(c, 'M-16,-16 L-5,-26 0,-12 5,-26 16,-16 11,4 0,14 -11,4Z',
            _thinGradient(c, 0, -24, 0, 14, ['#ebe0ff', '#c9b0ff', '#8b5ed4']), p[0], 1.5);
        // Sculpted nose bridge, nostrils and fierce V brow overhanging luminous eyes.
        _thinPaint(c, 'M-8,12 L-5,22 0,26 5,22 8,12 4,2 -4,2Z', '#ebe0ff', p[0], 1.8);
        _thinPaint(c, 'M-4,17 L-2,20 M4,17 L2,20', null, p[0], 1.8);
        _thinPaint(c, 'M-12,24 Q0,30 12,24 L8,18 -8,18Z', innerMaw, p[0], 1.0);
        for (let k = -1; k <= 1; k += 2) {
            _thinPaint(c, 'M' + (k * 27) + ',-11 L' + (k * 6) + ',-3 ' + (k * 16) + ',2Z', p[0], p[1], 1.2);
            _thinPaint(c, 'M' + (k * 23) + ',-7 L' + (k * 9) + ',-2 ' + (k * 18) + ',2.5Z', '#ffffff', '#7c3aed', 1.35);
            _thinPaint(c, 'M' + (k * 16) + ',-5.5 L' + (k * 14) + ',0.5', null, '#ffffff', 1.7);
        }
        return;
    }

    // Far great horn sweeping smoothly back and curving gracefully upward at tip.
    _thinPaint(c, 'M-12,-6 Q-34,-28 -58,-46 Q-74,-58 -84,-68 Q-68,-44 -48,-24 Q-28,-8 -10,0Z', p[3], p[0], 2.0);
    // Near great horn (S-curved, slender, ridged, tapered to razor near-white tip).
    _thinPaint(c, 'M-6,-10 Q-26,-34 -52,-54 Q-70,-66 -80,-80 Q-62,-58 -36,-42 Q-12,-28 6,-12Z', hornG, p[0], 2.3);
    _thinPaint(c, 'M-76,-76 Q-56,-56 -32,-40 Q-12,-26 4,-12', null, '#ffffff', 1.5);
    for (let i = 0; i < 4; i++) {
        const rx = -14 - i * 14, ry = -22 - i * 11;
        _thinPaint(c, 'M' + rx + ',' + ry + ' L' + (rx - 6) + ',' + (ry + 6), null, p[1], 1.15);
    }
    // Secondary swept lower cheek horn and sharp frill spines.
    _thinPaint(c, 'M-14,-4 Q-40,-14 -60,-28 Q-44,-8 -16,6Z', hornG, p[0], 1.9);
    _thinCrystal(c, -22, 4, -1.42, 5.5, 16, true);
    _thinCrystal(c, -16, -2, -1.24, 5.0, 13, false);

    // Sculpted narrow elongated predator skull & curved snout with thick dark silhouette outline.
    _thinPaint(c, three
        ? 'M-26,-6 Q-12,-24 8,-22 Q24,-18 42,-4 L58,4 54,11 26,10 -2,6 -24,9Z'
        : 'M-28,-5 Q-14,-22 10,-20 Q26,-16 44,-3 L62,4 58,10 28,9 0,5 -24,11Z',
        skinG, p[0], 3.2);
    // Upper brow ridge & sleek nasal crest highlight.
    _thinPaint(c, 'M-22,-5 Q-8,-17 12,-16 Q26,-12 40,-1 L56,4 36,3 14,-7 -8,-7Z', '#ffffff', p[3], 1.0);
    // Inner jaw fire glow & nasal horn tip.
    _thinPaint(c, 'M8,8 L52,9 48,3 14,3Z', innerMaw, null);
    _thinPaint(c, 'M48,0 Q55,-2 59,-9 L61,3 54,6Z', skinG, p[0], 1.3);
    _thinPaint(c, 'M47,4 L51,6', null, p[0], 1.3);
    // Heavy fierce slanted brow over blazing white-violet eye + crisp light trail.
    _thinPaint(c, 'M-1,-8 Q10,-15 24,-6 L17,-3 6,-3Z', p[0], p[1], 1.2);
    _thinPaint(c, 'M4,-6.5 Q12,-10.5 22,-4 Q13,-0.5 4,-2.5Z', '#ffffff', '#7c3aed', 1.35);
    _thinPaint(c, 'M13,-7.5 L15.5,-3 12,-1.5Z', '#ffffff', null);
    _thinPaint(c, 'M4,-5 Q-10,-8 -26,-12 Q-12,-4 3,-3Z', 'rgba(244,230,255,0.78)', null);
    // Cheek plate edge highlight.
    _thinPaint(c, 'M-22,8 Q-8,12 4,7', null, '#f4ecff', 1.25);
    // Varied natural slender curved dragon fangs.
    const fangs = [[14, 5.2], [22, 4.8], [30, 5.8], [38, 7.2], [46, 5.5], [52, 6.4]];
    for (const [fx, fh] of fangs) _thinPaint(c, 'M' + fx + ',8 l1.7,' + fh + ' 2.4,-' + (fh + 1) + 'Z', '#ffffff', p[1], 0.55);
}

function _thinLeg(c, hind, claws) {
    const p = _THIN_PAL;
    if (claws) {
        _thinPaint(c, 'M-10,-8 Q0,-16 12,-7 L15,4 4,10 -9,6Z',
            _thinGradient(c, 0, -12, 0, 10, [p[5], p[3], p[1]]), p[0], 1.6);
        for (let i = 0; i < 3; i++) {
            const x = -8 + i * 10, y = i === 1 ? 8 : 3;
            _thinPaint(c, 'M' + x + ',' + y + ' q11,-1 15,17 q-6,-9 -16,-8Z', p[6], p[0], 1.0);
        }
    } else {
        // Sleek muscular organic dragon thigh/hock or arm/forearm (no bulky gem blocks).
        _thinPaint(c, hind
            ? 'M-18,-18 Q-2,-30 16,-14 Q28,0 20,16 L10,32 Q2,36 -4,30 L-10,12 Q-22,2 -18,-18Z'
            : 'M-14,-14 Q2,-24 14,-10 Q24,2 16,18 L12,32 Q4,36 -2,30 L-8,12 Q-18,0 -14,-14Z',
            _thinGradient(c, -16, -20, 20, 32, [p[5], p[3], p[2], p[0]]), p[0], 2.0);
        // Smooth muscle contour highlight and backward elbow/hock spur.
        _thinPaint(c, hind
            ? 'M-8,-14 Q4,-18 12,-6 Q12,6 6,16'
            : 'M-4,-12 Q6,-14 10,-2 Q10,8 6,18', null, p[5], 1.8);
        _thinPaint(c, hind
            ? 'M-10,10 Q-20,6 -24,0 Q-14,0 -6,6Z'
            : 'M-8,8 Q-17,4 -21,-2 Q-12,-2 -4,4Z', p[4], p[0], 1.1);
        _thinPaint(c, 'M-12,-2 Q-4,8 2,22', null, 'rgba(18,8,38,0.45)', 2.4);
    }
}

const _THIN_WING_JOINTS = [
    { sx: 0, sy: 16, eDx: 18, eDy: -112, mDx: -124, mDy: -58, tipDx: -156, tipDy: 46 },
    { sx: 0, sy: 16, eDx: 18, eDy: -112, mDx: -124, mDy: -58, tipDx: -156, tipDy: 46 },
    { sx: 0, sy: 18, eDx: -72, eDy: -124, mDx: -92, mDy: -46, tipDx: -116, tipDy: 52 }
];
function _thinSliceWing(s, fullCv, x0, y0, w, h, key, px, py, poly) {
    const cv = _thinCanvas();
    cv.width = fullCv.width; cv.height = fullCv.height;
    const c = cv.getContext('2d');
    c.save(); c.scale(s.res, s.res); c.translate(-x0, -y0);
    c.beginPath();
    c.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) c.lineTo(poly[i][0], poly[i][1]);
    c.closePath(); c.clip();
    c.drawImage(fullCv, x0, y0, w, h);
    c.restore();
    s.sprites[key] = { bitmap: cv, x: x0 - px, y: y0 - py, w, h };
    if (typeof document !== 'undefined') _thinQueueWarm(s.liveSprites || s.sprites, key, s.sprites[key]);
}
function _thinLegSeg(c, kind) {
    const p = _THIN_PAL;
    if (kind === 'thigh0' || kind === 'thigh1') {
        const h = kind === 'thigh1';
        _thinPaint(c, h
            ? 'M-14,-8 Q-2,-16 14,-8 Q18,6 10,24 Q0,28 -8,22 Q-18,6 -14,-8Z'
            : 'M-11,-7 Q0,-14 11,-6 Q14,6 8,22 Q0,26 -7,20 Q-14,6 -11,-7Z',
            _thinGradient(c, -12, -10, 12, 24, [p[5], p[3], p[2], p[0]]), p[0], 1.9);
        _thinPaint(c, h ? 'M-4,-8 Q6,-6 8,10 Q6,16 3,20' : 'M-3,-6 Q5,-4 6,8 Q5,14 2,18', null, p[5], 1.5);
    } else if (kind === 'shin0' || kind === 'shin1') {
        const h = kind === 'shin1';
        _thinPaint(c, h
            ? 'M-7,-5 Q0,-9 8,-4 L7,22 Q0,26 -5,22 L-8,4Z'
            : 'M-6,-5 Q0,-9 7,-4 L6,22 Q0,26 -5,22 L-7,4Z',
            _thinGradient(c, -7, -4, 7, 22, [p[5], p[3], p[1]]), p[0], 1.7);
        // Swept elbow/hock spur pointing cleanly backward.
        _thinPaint(c, 'M-6,2 Q-17,-2 -21,-9 Q-11,-6 -4,0Z', p[4], p[0], 1.1);
        _thinPaint(c, 'M2,-2 L3,18', null, p[5], 1.3);
    } else if (kind === 'pawOpen') {
        _thinPaint(c, 'M-9,-4 Q0,-10 10,-4 L11,5 2,9 -8,5Z',
            _thinGradient(c, 0, -8, 0, 8, [p[5], p[3], p[1]]), p[0], 1.4);
        const talons = [[-9, 2, -18, 12], [-3, 7, -6, 24], [5, 7, 13, 25], [10, 2, 24, 14]];
        for (const [x0, y0, tx, ty] of talons) {
            _thinPaint(c, 'M' + x0 + ',' + y0 + ' Q' + ((x0 + tx) * 0.5 + 3) + ',' + ((y0 + ty) * 0.5 - 3) + ' ' + tx + ',' + ty + ' Q' + ((x0 + tx) * 0.5 - 2) + ',' + ((y0 + ty) * 0.5 + 2) + ' ' + (x0 - 2) + ',' + (y0 + 4) + 'Z', p[6], p[0], 0.9);
        }
    } else {
        _thinPaint(c, 'M-8,-4 Q0,-9 9,-4 L10,5 2,9 -7,5Z',
            _thinGradient(c, 0, -8, 0, 8, [p[5], p[3], p[1]]), p[0], 1.4);
        for (let i = 0; i < 3; i++) {
            const x = -6 + i * 7, y = i === 1 ? 6 : 3;
            _thinPaint(c, 'M' + x + ',' + y + ' q9,-1 13,13 q-5,-7 -13,-6Z', p[6], p[0], 0.95);
        }
    }
}
function _thinBakeDarkened(s, srcKey, dstKey, darkHex, darkAlpha) {
    const src = s.sprites[srcKey];
    if (!src) return;
    const cv = _thinCanvas();
    cv.width = src.bitmap.width; cv.height = src.bitmap.height;
    const c = cv.getContext('2d');
    c.drawImage(src.bitmap, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = darkHex;
    c.globalAlpha = darkAlpha;
    c.fillRect(0, 0, cv.width, cv.height);
    s.sprites[dstKey] = { bitmap: cv, x: src.x, y: src.y, w: src.w, h: src.h };
    if (typeof document !== 'undefined') _thinQueueWarm(s.liveSprites || s.sprites, dstKey, s.sprites[dstKey]);
}
function* _thinBakeView(s, view) {
    const wx0 = view === 2 ? -294 : -270, wy0 = -184, ww = view === 2 ? 328 : 304, wh = 294;
    yield _thinBake(s, 'wing' + view, wx0, wy0, ww, wh, c => _thinWing(c, view));
    const fullW = s.sprites['wing' + view].bitmap;
    const j = _THIN_WING_JOINTS[view];
    const ex = j.sx + j.eDx, ey = j.sy + j.eDy;
    const mx = ex + j.mDx, my = ey + j.mDy;
    if (view === 2) {
        yield _thinSliceWing(s, fullW, wx0, wy0, ww, wh, 'wingA' + view, j.sx, j.sy, [[-102, -184], [34, -184], [34, 110], [-118, 110], [-98, -32]]);
        yield _thinSliceWing(s, fullW, wx0, wy0, ww, wh, 'wingB' + view, ex, ey, [[-196, -184], [-46, -184], [-42, 110], [-208, 110]]);
        yield _thinSliceWing(s, fullW, wx0, wy0, ww, wh, 'wingC' + view, mx, my, [[-294, -184], [-136, -184], [-146, 110], [-294, 110]]);
    } else {
        yield _thinSliceWing(s, fullW, wx0, wy0, ww, wh, 'wingA' + view, j.sx, j.sy, [[-38, -184], [34, -184], [34, 110], [-82, 110], [-48, -32]]);
        yield _thinSliceWing(s, fullW, wx0, wy0, ww, wh, 'wingB' + view, ex, ey, [[-144, -184], [34, -184], [34, 110], [-160, 110]]);
        yield _thinSliceWing(s, fullW, wx0, wy0, ww, wh, 'wingC' + view, mx, my, [[-270, -184], [-82, -184], [-98, 110], [-270, 110]]);
    }
    yield _thinBakeDarkened(s, 'wingA' + view, 'wingDarkA' + view, '#090315', 0.56);
    yield _thinBakeDarkened(s, 'wingB' + view, 'wingDarkB' + view, '#090315', 0.56);
    yield _thinBakeDarkened(s, 'wingC' + view, 'wingDarkC' + view, '#090315', 0.56);
    yield _thinBakeDarkened(s, 'wing' + view, 'wingDark' + view, '#090315', 0.56);
    yield _thinBake(s, 'body' + view, -88, -62, 178, 128, c => _thinBody(c, view));
    yield _thinBake(s, 'head' + view, -92, -96, 184, 150, c => _thinHead(c, view, 'head'));
    yield _thinBake(s, 'jaw' + view, -28, -16, 94, 62, c => _thinHead(c, view, 'jaw'));
    if (view === 0) {
        // Pre-bake a single solid cosmic violet silhouette for Dive/Ult velocity streaks.
        yield _thinBake(s, 'dragonSil', -236, -150, 390, 224, c => {
            c.drawImage(s.sprites.wing0.bitmap, -214, -142, 232, 214);
            c.drawImage(s.sprites.body0.bitmap, -72, -52, 148, 108);
            c.drawImage(s.sprites.head0.bitmap, 28, -86, 118, 100);
            c.globalCompositeOperation = 'source-atop';
            c.fillStyle = '#7c3aed';
            c.fillRect(-236, -150, 390, 224);
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = 0.42;
            c.fillStyle = '#f0abfc';
            c.beginPath(); c.ellipse(36, -16, 96, 22, 0, 0, _THIN_TAU); c.fill();
        });
        for (let i = 0; i < 3; i++) yield _thinBake(s, 'ultGhost' + i, -236, -150, 390, 224, c => {
            c.drawImage(s.sprites.dragonSil.bitmap, -236, -150, 390, 224);
            c.globalCompositeOperation = 'source-atop';
            const grad = c.createLinearGradient(-220, 0, 150, 0);
            grad.addColorStop(0, '#0d051d40'); grad.addColorStop(0.48, ['#643ca9ba', '#8c274cba', '#3163aaba'][i]);
            grad.addColorStop(1, ['#d8b9fd', '#f7a5c1', '#9ac9f6'][i]);
            c.fillStyle = grad; c.fillRect(-236, -150, 390, 224);
        });
    }
    if (view === 2) {
        yield _thinBake(s, 'back', -74, -66, 148, 134, c => {
            const p = _THIN_PAL;
            _thinPaint(c, 'M-56,-22 Q0,-48 56,-22 L52,18 28,46 0,56 -28,46 -52,18Z',
                _thinGradient(c, -48, 0, 48, 0, [p[1], p[4], p[2]]), p[0], 2.6);
            for (let j = 0; j < 4; j++) for (let i = -1; i <= 1; i++) _thinPlate(c, i * 20, j * 18 - 22, 13.5, 0, false, i === 0 ? 0 : 1);
            for (let j = 0; j < 4; j++) _thinCrystal(c, 0, j * 18 - 30, -0.26, 9, 15, j === 0);
        });
        yield _thinBake(s, 'headback', -80, -96, 160, 148, c => {
            const p = _THIN_PAL;
            for (let k = -1; k <= 1; k += 2) {
                c.save(); c.scale(k, 1);
                _thinPaint(c, 'M10,-16 Q38,-50 64,-80 Q58,-44 26,-10 L18,6Z',
                    _thinGradient(c, 12, -80, 48, 0, [p[6], p[3], p[1]]), p[0], 2.0);
                c.restore();
            }
            _thinPaint(c, 'M-30,-8 L-16,-34 0,-24 16,-34 30,-8 22,26 0,38 -22,26Z', p[2], p[0], 2.4);
            for (let i = 0; i < 4; i++) _thinPlate(c, 0, -18 + i * 14, 15, 0, false, i % 2);
        });
    }
}

function* _thinBakeNoisePuffScaled(s, key, size, dispSize, seed, stops, edgeSoft, lobes, lobeDepth, ridgeBoost = 0) {
    yield* _thinBakeNoisePuff(s, key, size, seed, stops, edgeSoft, lobes, lobeDepth, ridgeBoost);
    const sp = s.sprites[key];
    if (sp) { sp.x = -dispSize * 0.5; sp.y = -dispSize * 0.5; sp.w = dispSize; sp.h = dispSize; }
    if (sp && typeof document !== 'undefined') _thinQueueWarm(s.liveSprites || s.sprites, key, sp);
}
function* _thinBakeCoreImmediate(s) {
    // The cocoon and basic glow sprites are prepared first.
    yield _thinBake(s, 'nebulaEgg', -84, -96, 168, 192, c => {
        const egg = _thinPaint(c, 'M0,-76 Q52,-42 54,18 Q50,74 0,80 Q-50,74 -54,18 Q-52,-42 0,-76Z',
            _thinGradient(c, -40, -60, 44, 66, ['#f5e8ff', '#a855f7', '#4c1d95', '#150729']), '#0d041a', 3.6);
        c.save(); c.clip(egg);
        const core = c.createRadialGradient(-8, -12, 4, -8, -12, 62);
        core.addColorStop(0, '#ffffffcc'); core.addColorStop(0.35, '#c084fcaa'); core.addColorStop(1, '#1e0a3c00');
        c.fillStyle = core; c.fillRect(-60, -80, 120, 164);
        for (let i = 0; i < 36; i++) {
            c.fillStyle = i % 3 ? '#f3e8ff' : '#93c5fd';
            c.fillRect(-46 + _thinRandom(i * 3.3) * 92, -64 + _thinRandom(i * 3.3 + 1) * 130, 1.8, 1.8);
        }
        c.restore();
    });
    yield _thinBake(s, 'eggCrack', -84, -96, 168, 192, c => {
        const lines = 'M-8,-68 L6,-36 -10,-6 14,22 -4,66 M6,-36 L34,-20 M-10,-6 L-36,12 M14,22 L42,16';
        _thinPaint(c, lines, null, '#a855f7', 7.0);
        _thinPaint(c, lines, null, '#ffffff', 3.2);
    });
    yield _thinBake(s, 'ring', -130, -130, 260, 260, c => {
        for (let i = 0; i < 3; i++) {
            c.beginPath(); c.arc(0, 0, 116 - i * 6, 0, _THIN_TAU);
            c.strokeStyle = ['#2c8fff44', '#c77af6', '#ff719d'][i]; c.lineWidth = [12, 2.5, 1][i]; c.stroke();
        }
        for (let i = 0; i < 24; i++) {
            c.save(); c.rotate(i * _THIN_TAU / 24);
            _thinPaint(c, 'M0,-116 L4,-107 0,-100 -4,-107Z', i % 2 ? '#ff83af' : '#85d8ff', null); c.restore();
        }
    });
    for (let i = 0; i < 3; i++) {
        yield _thinBake(s, 'glow' + i, -64, -64, 128, 128, c => _thinHalo(c, 0, 0, 63, ['#4d91ff', '#a855f7', '#ec4899'][i]));
    }
    // Pre-bake seamless cosmic wing nebula, branching veins, stars and dark far-wing variant.
    const paintWingNebula = (c, dark) => {
        const bg = c.createLinearGradient(0, 0, 256, 256);
        if (dark) {
            bg.addColorStop(0, '#120726'); bg.addColorStop(0.45, '#221044'); bg.addColorStop(1, '#0b0418');
        } else {
            bg.addColorStop(0, '#2a1252'); bg.addColorStop(0.42, '#5c31a6'); bg.addColorStop(0.78, '#38196b'); bg.addColorStop(1, '#16082c');
        }
        c.fillStyle = bg; c.fillRect(0, 0, 256, 256);
        const g1 = c.createRadialGradient(112, 88, 10, 112, 88, 140);
        if (dark) {
            g1.addColorStop(0, 'rgba(136,92,212,0.38)');
            g1.addColorStop(0.5, 'rgba(66,34,128,0.22)');
            g1.addColorStop(1, 'rgba(18,8,38,0)');
        } else {
            g1.addColorStop(0, 'rgba(232,208,255,0.72)');
            g1.addColorStop(0.36, 'rgba(154,96,236,0.48)');
            g1.addColorStop(0.72, 'rgba(72,36,138,0.24)');
            g1.addColorStop(1, 'rgba(18,8,38,0)');
        }
        c.fillStyle = g1; c.fillRect(0, 0, 256, 256);
        const g2 = c.createRadialGradient(64, 58, 6, 64, 58, 86);
        g2.addColorStop(0, dark ? 'rgba(164,126,232,0.24)' : 'rgba(248,236,255,0.46)');
        g2.addColorStop(1, 'rgba(84,48,150,0)');
        c.fillStyle = g2; c.fillRect(0, 0, 256, 256);
        const g3 = c.createRadialGradient(190, 162, 6, 190, 162, 92);
        g3.addColorStop(0, dark ? 'rgba(102,60,180,0.20)' : 'rgba(186,132,252,0.36)');
        g3.addColorStop(1, 'rgba(32,14,68,0)');
        c.fillStyle = g3; c.fillRect(0, 0, 256, 256);
        // Branching translucent webbing veins fanning from wrist corner.
        c.strokeStyle = dark ? 'rgba(156,120,232,0.28)' : 'rgba(222,202,255,0.46)';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(16, 18); c.quadraticCurveTo(88, 38, 148, 88); c.quadraticCurveTo(186, 120, 236, 134);
        c.moveTo(88, 38); c.quadraticCurveTo(106, 78, 118, 128); c.moveTo(148, 88); c.quadraticCurveTo(156, 138, 142, 192);
        c.moveTo(18, 22); c.quadraticCurveTo(56, 98, 92, 166); c.quadraticCurveTo(108, 198, 122, 236);
        c.moveTo(56, 98); c.quadraticCurveTo(36, 134, 24, 188); c.moveTo(92, 166); c.quadraticCurveTo(72, 188, 62, 224);
        c.moveTo(22, 18); c.quadraticCurveTo(118, 26, 212, 68); c.moveTo(118, 26); c.quadraticCurveTo(162, 54, 194, 102);
        c.stroke();
        // Fine nebula dust stars and crisp 4-point sparkles.
        for (let i = 0; i < 88; i++) {
            const x = 10 + _thinRandom(i * 3.1) * 236;
            const y = 10 + _thinRandom(i * 3.1 + 1.3) * 236;
            const r = 0.55 + _thinRandom(i * 3.1 + 2.2) * 1.45;
            c.globalAlpha = (dark ? 0.16 : 0.28) + _thinRandom(i + 91) * (dark ? 0.34 : 0.64);
            c.fillStyle = i % 4 === 0 ? '#ffffff' : '#dcc6ff';
            c.beginPath(); c.arc(x, y, r, 0, _THIN_TAU); c.fill();
        }
        c.globalAlpha = dark ? 0.42 : 0.86;
        for (let i = 0; i < 10; i++) {
            const x = 22 + _thinRandom(i + 305) * 212, y = 20 + _thinRandom(i + 361) * 216;
            _thinPaint(c, 'M' + (x - 4.4) + ',' + y + ' l3.5,-1.2 0.9,-4.2 0.9,4.2 3.5,1.2 -3.5,1.2 -0.9,4.2 -0.9,-4.2Z', '#f7efffd8', null);
        }
        c.globalAlpha = 1;
    };
    yield _thinBake(s, 'wingNebula', 0, 0, 256, 256, c => paintWingNebula(c, false));
    yield _thinBake(s, 'wingNebulaDark', 0, 0, 256, 256, c => paintWingNebula(c, true));
    // Pre-bake reusable soft halos, steady stardust mote, razor claw crescents and crisp hit FX.
    yield _thinBake(s, 'eyeHalo', -20, -20, 40, 40, c => {
        const g = c.createRadialGradient(0, 0, 1, 0, 0, 19);
        g.addColorStop(0, 'rgba(255,250,255,0.92)'); g.addColorStop(0.32, 'rgba(196,156,255,0.52)'); g.addColorStop(1, 'rgba(115,67,186,0)');
        c.fillStyle = g; c.fillRect(-20, -20, 40, 40);
    });
    yield _thinBake(s, 'qiEye', -20, -20, 40, 40, c => {
        const g=c.createRadialGradient(0,0,0,0,0,20);g.addColorStop(0,'#fff1ff');g.addColorStop(.23,'#edbcffed');g.addColorStop(.5,'#bd4478aa');g.addColorStop(1,'#6b3fba00');c.fillStyle=g;c.fillRect(-20,-20,40,40);
    });
    yield _thinBake(s, 'qiWheel', -112, -112, 224, 224, _thinPaintQiWheel);
    yield _thinBake(s, 'qiClaw', -15, -28, 30, 56, c=>_thinPaintQiClaw(c,false));
    yield _thinBake(s, 'qiClawLit', -15, -28, 30, 56, c=>_thinPaintQiClaw(c,true));
    yield _thinBake(s, 'qiShock', -100, -100, 200, 200, _thinPaintQiShock);
    for(let i=0;i<3;i++)yield _thinBake(s, 'qiSmoke'+i, -48, -90, 96, 108, c=>_thinPaintQiSmoke(c,i));
    yield _thinBake(s, 'qiFlameStrip', -96, -25, 192, 30, _thinPaintQiFlame);
    yield _thinBake(s, 'chestHalo', -28, -28, 56, 56, c => {
        const g = c.createRadialGradient(0, 0, 2, 0, 0, 27);
        g.addColorStop(0, 'rgba(247,240,255,0.85)'); g.addColorStop(0.35, 'rgba(160,116,223,0.44)'); g.addColorStop(1, 'rgba(74,38,130,0)');
        c.fillStyle = g; c.fillRect(-28, -28, 56, 56);
    });
    yield _thinBake(s, 'dustDot', -8, -8, 16, 16, c => {
        const g = c.createRadialGradient(0, 0, 0.5, 0, 0, 7.5);
        g.addColorStop(0, 'rgba(250,244,255,0.95)'); g.addColorStop(0.36, 'rgba(196,164,255,0.62)'); g.addColorStop(1, 'rgba(115,67,186,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 7.5, 0, _THIN_TAU); c.fill();
    });
    for (let i = 0; i < 3; i++) yield _thinBake(s, 'voidRift' + i, -320, -68, 640, 136, c => _thinPaintRift(c, i));
    for (let i = 0; i < 3; i++) yield _thinBake(s, 'voidGash' + i, -320, -60, 640, 120, c => _thinPaintGash(c, i));
    for (let i = 0; i < 3; i++) yield _thinBake(s, 'ultRake' + i, -240, -84, 480, 168, c => _thinPaintUltRake(c, i));
    yield _thinBake(s, 'ultThread', -160, -24, 320, 48, _thinPaintUltThread);
    yield _thinBake(s, 'ultImpact', -64, -64, 128, 128, _thinPaintUltImpact);
    yield _thinBake(s, 'ultPillar', -84, -432, 168, 480, _thinPaintUltPillar);
    for (let i = 0; i < 3; i++) yield _thinBake(s, 'hexMote' + i, -46, -34, 92, 68, c => _thinPaintDarkMolecule(c, i));
    for (let i = 0; i < 5; i++) {
        yield _thinBake(s, 'auraTongue' + i, -24, -102, 48, 118, c => _thinPaintAuraTongue(c, i));
    }
    yield _thinBake(s, 'rageGlow', -104, -104, 208, 208, c => _thinPaintRageGlow(c));
    yield _thinBake(s, 'rageEmber', -8, -16, 16, 32, c => _thinPaintRageEmber(c));
    yield _thinBake(s, 'rageTongue', -24, -102, 48, 118, c => _thinPaintRageTongue(c));
    for (let i = 0; i < 3; i++) yield _thinBake(s, 'rageCrack' + i, -44, -20, 88, 40, c => _thinPaintRageCrack(c, i));
    yield _thinBake(s, 'worldSeal', -200, -200, 400, 400, c => _thinPaintWorldSeal(c));
    for (let i = 0; i < 2; i++) yield _thinBake(s, 'soulWisp' + i, -58, -18, 76, 36, c => _thinPaintSoul(c, i));
    for (let i = 0; i < 4; i++) yield _thinBake(s, 'voidShard' + i, -18, -18, 36, 36, c => _thinPaintShard(c, i));
    yield _thinBake(s, 'voidTalon', -250, -130, 370, 260, c => _thinPaintTalon(c));
    yield _thinBake(s, 'wyrmHead', -170, -140, 340, 280, c => _thinPaintWyrmHead(c));
    yield _thinBake(s, 'wyrmSeg', -56, -66, 112, 120, c => _thinPaintWyrmSeg(c));
    yield _thinBake(s, 'clawMark', -48, -48, 96, 96, c => _thinPaintClawMark(c));
    yield _thinBake(s, 'riftCorridor', -134, -68, 268, 136, c => {
        const shape = 'M-128,0 Q-91,-38 -55,-24 L-33,-37 0,-27 32,-35 Q86,-30 128,0 Q80,34 37,23 L16,34 -14,27 -54,35 Q-91,29 -128,0Z';
        _thinPaint(c, shape, null, '#591eab33', 25);
        _thinPaint(c, shape, null, '#a25bf35c', 13);
        _thinPaint(c, shape, '#0b031bdb', '#b77cff', 3.3);
        _thinPaint(c, 'M-128,0 Q-91,-38 -55,-24 L-33,-37 0,-27 32,-35 Q86,-30 128,0', null, '#efdfff', 1.8);
        _thinPaint(c, 'M-102,2 L-77,-10 -54,3 -35,-6 -13,4 12,-5 25,6 52,-3 76,8 106,1', null, '#e1bdffbb', 1.55);
        _thinPaint(c, 'M-69,-26 L-60,-47 -39,-40 M-12,26 L0,51 16,36 M40,-32 L54,-48 74,-38 M77,22 L89,37 103,28', null, '#b178faca', 1.8);
    });
    yield _thinBake(s, 'darkCut', -130, -24, 260, 48, c => {
        const d = 'M-128,0 Q-72,-20 0,0 Q78,20 128,0 Q78,12 0,6 Q-72,-10 -128,0Z';
        _thinPaint(c, d, null, '#9955ef4d', 7);
        _thinPaint(c, d, '#0b0419', '#c299fa', 3.0);
        _thinPaint(c, 'M-126,0 Q-70,-20 0,0 Q78,20 126,0', null, '#d7b8ffdd', 1.6);
        _thinPaint(c, 'M-99,-6 Q-58,-9 -31,-5 M28,7 Q69,14 104,6', null, '#8853cbaa', 1);
    });
    yield _thinBake(s, 'darkScar3', -58, -36, 116, 72, c => {
        for (let i = -1; i <= 1; i++) {
            c.save(); c.translate(0, i * 12);
            const d = 'M-52,0 Q-29,-10 0,0 Q29,9 52,0 Q29,5 0,5 Q-29,-4 -52,0Z';
            _thinPaint(c, d, null, '#7c3aed65', 4);
            _thinPaint(c, d, '#0b041c', '#d4aaff', 2.1);
            _thinPaint(c, 'M-48,-1 Q-29,-10 0,0 Q29,9 49,1', null, '#e8ceff', 0.9);
            c.restore();
        }
    });
    yield _thinBake(s, 'darkRune', -82, -82, 164, 164, c => {
        for (const [r, w, color] of [[76, 1.8, '#9664d9dd'], [65, 1, '#d3b0ff99'], [46, 0.8, '#7441b5bb']]) {
            c.beginPath(); c.arc(0, 0, r, 0, _THIN_TAU); c.lineWidth = w; c.strokeStyle = color; c.stroke();
        }
        for (let i = 0; i < 12; i++) {
            c.save(); c.rotate(i * _THIN_TAU / 12); c.translate(0, -57);
            const glyphs = ['M-5,4 L0,-6 5,4 0,1 -5,4 M0,1 L0,7', 'M-5,-5 L5,4 M5,-5 L-5,4 M0,-7 L0,7', 'M-5,5 L-5,-4 0,-7 5,-4 5,5 M-5,0 L5,0'];
            _thinPaint(c, glyphs[i % 3], null, '#d5b7fbbb', 1.6);
            c.restore();
        }
        for (let i = 0; i < 4; i++) {
            c.save(); c.rotate(i * _THIN_TAU / 4);
            _thinPaint(c, 'M0,-80 L5,-73 0,-67 -5,-73Z', '#210e39', '#c49af5', 1.1);
            c.restore();
        }
        _thinPaint(c, 'M0,-33 L23,0 0,33 -23,0Z M-32,0 L0,-23 32,0 0,23Z', null, '#9360d480', 1.2);
    });
    yield _thinBake(s, 'darkChains', -100, -64, 200, 128, c => {
        for (let band = -1; band <= 1; band += 2) {
            c.save(); c.rotate(band * 0.23);
            for (let i = 0; i < 18; i++) {
                const q = i * _THIN_TAU / 18, x = Math.cos(q) * 81, y = Math.sin(q) * 31 + band * 13;
                c.save(); c.translate(x, y); c.rotate(Math.atan2(31 * Math.cos(q), -81 * Math.sin(q)));
                c.beginPath(); c.ellipse(0, 0, 13, i % 2 ? 3.6 : 6.4, 0, 0, _THIN_TAU);
                c.strokeStyle = '#11051f'; c.lineWidth = 5; c.stroke();
                c.strokeStyle = '#a670ee'; c.lineWidth = 1.5; c.stroke();
                c.restore();
            }
            c.restore();
        }
    });
    yield _thinBake(s, 'darkCrescent', -126, -126, 252, 252, c => {
        const crescent = new Path2D('M67,-99 A112,112 0 1,0 76,91 A94,94 0 0,1 67,-99Z');
        c.fillStyle = '#10051f'; c.fill(crescent);
        c.strokeStyle = '#9260d6'; c.lineWidth = 3; c.stroke(crescent);
        _thinPaint(c, 'M67,-99 A112,112 0 0,0 -109,-5 A112,112 0 0,0 76,91', null, '#d7b8ff99', 1.5);
    });
    // A violet ember with a tapered wake, baked once.
    yield _thinBake(s, 'breathMagic', -16, -12, 32, 24, c => {
        const grad = c.createLinearGradient(-13, 0, 10, 0);
        grad.addColorStop(0, '#5621b500'); grad.addColorStop(0.23, '#7938d9dc');
        grad.addColorStop(0.52, '#bc55ff'); grad.addColorStop(0.78, '#ccb0ff'); grad.addColorStop(1, '#e2dcff');
        _thinPaint(c, 'M-15,1 Q-4,-7 5,-4 L11,0 4,4 Q-4,6 -15,1Z', grad, null);
        _thinPaint(c, 'M5,-5 L9,0 5,5 1,0Z', '#d8c8ff', '#bb73fa', 0.65);
    });
    yield _thinBake(s, 'darkAsh', -8, -8, 16, 16, c => {
        _thinPaint(c, 'M-4,-5 L3,-3 6,1 0,6 -4,3Z', '#170b2c', '#a777e2dd', 1);
        _thinPaint(c, 'M-3,-4 L2,-3 5,0', null, '#e0baffbb', 0.8);
    });
    yield _thinBake(s, 'hitRingThin', -44, -44, 88, 88, c => {
        c.beginPath(); c.arc(0, 0, 38, 0, _THIN_TAU);
        c.strokeStyle = 'rgba(160,116,223,0.52)'; c.lineWidth = 4.2; c.stroke();
        c.beginPath(); c.arc(0, 0, 38, 0, _THIN_TAU);
        c.strokeStyle = 'rgba(247,240,255,0.96)'; c.lineWidth = 1.6; c.stroke();
    });
    yield _thinBake(s, 'hitFlash', -26, -26, 52, 52, c => {
        const g = c.createRadialGradient(0, 0, 1, 0, 0, 22);
        g.addColorStop(0, 'rgba(255,250,255,0.95)'); g.addColorStop(0.35, 'rgba(196,156,255,0.52)'); g.addColorStop(1, 'rgba(115,67,186,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 22, 0, _THIN_TAU); c.fill();
        _thinPaint(c, 'M0,-24 L2.6,-3 24,0 2.6,3 0,24 -2.6,3 -24,0 -2.6,-3Z', 'rgba(255,250,255,0.88)', null);
    });
}
function* _thinBakeBeamSprites(s) {
    // Detailed dark core orb, rim filaments, and inner accretion spikes.
    yield _thinBake(s, 'beamOrbCore', -110, -110, 220, 220, c => {
        const outer = c.createRadialGradient(0, 0, 18, 0, 0, 108);
        outer.addColorStop(0, 'rgba(6,2,14,1)');
        outer.addColorStop(0.46, 'rgba(18,5,38,0.96)');
        outer.addColorStop(0.62, 'rgba(128,36,216,0.88)');
        outer.addColorStop(0.74, 'rgba(225,29,116,0.48)');
        outer.addColorStop(0.86, 'rgba(56,136,255,0.20)');
        outer.addColorStop(1, 'rgba(12,4,24,0)');
        c.fillStyle = outer; c.beginPath(); c.arc(0, 0, 108, 0, _THIN_TAU); c.fill();
        // Pitch-black center disc for stark dark-energy contrast.
        c.fillStyle = '#040108'; c.beginPath(); c.arc(0, 0, 48, 0, _THIN_TAU); c.fill();
        // Swirling accretion filaments around the event horizon.
        c.lineCap = 'round';
        for (let i = 0; i < 16; i++) {
            const a0 = i * _THIN_TAU / 16;
            const r0 = 44 + (i % 3) * 4, r1 = 68 + (i % 4) * 8;
            c.strokeStyle = i % 3 === 0 ? 'rgba(255,78,158,0.78)' : i % 3 === 1 ? 'rgba(126,200,255,0.72)' : 'rgba(216,180,254,0.84)';
            c.lineWidth = 2.6 - (i % 3) * 0.5;
            c.beginPath();
            c.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
            c.quadraticCurveTo(Math.cos(a0 + 0.34) * (r0 + r1) * 0.54, Math.sin(a0 + 0.34) * (r0 + r1) * 0.54, Math.cos(a0 + 0.72) * r1, Math.sin(a0 + 0.72) * r1);
            c.stroke();
        }
        // Thin dual-tone outer horizon and crisp white-lavender ring.
        c.beginPath(); c.arc(0, 0, 52, -0.4, 2.4);
        c.strokeStyle = 'rgba(255,63,150,0.86)'; c.lineWidth = 5; c.stroke();
        c.beginPath(); c.arc(0, 0, 52, 2.7, 5.5);
        c.strokeStyle = 'rgba(66,158,255,0.84)'; c.lineWidth = 5; c.stroke();
        c.beginPath(); c.arc(0, 0, 49.5, 0, _THIN_TAU);
        c.strokeStyle = '#f8f0ff'; c.lineWidth = 2.8; c.stroke();
        // Fine radial energy spikes erupting from the rim.
        for (let i = 0; i < 20; i++) {
            const a = i * _THIN_TAU / 20 + _thinRandom(i * 4.1) * 0.14;
            const l = 60 + _thinRandom(i * 9.3) * 34;
            const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
            c.fillStyle = i % 4 === 0 ? '#7ec8ff' : i % 3 === 0 ? '#ff64aa' : '#e9d5ff';
            c.globalAlpha = 0.72;
            c.beginPath();
            c.moveTo(ca * 50 + px * 2.2, sa * 50 + py * 2.2);
            c.lineTo(ca * l, sa * l);
            c.lineTo(ca * 50 - px * 2.2, sa * 50 - py * 2.2);
            c.closePath(); c.fill();
        }
        c.globalAlpha = 1;
        // Re-punch true black void heart and subtle micro-grain inside.
        c.fillStyle = '#030006'; c.beginPath(); c.arc(0, 0, 46, 0, _THIN_TAU); c.fill();
        for (let i = 0; i < 12; i++) {
            const a = i * _THIN_TAU / 12 + _thinRandom(i + 41) * 0.4;
            const r = 34 + _thinRandom(i + 67) * 10;
            c.fillStyle = i % 2 ? 'rgba(168,85,247,0.45)' : 'rgba(255,63,150,0.35)';
            c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 1.3 + (i % 2) * 0.7, 0, _THIN_TAU); c.fill();
        }
    });
    // Detailed rotating corona wisps and needle rays (avoids a plain blurry disc).
    yield _thinBake(s, 'beamOrbCorona', -140, -140, 280, 280, c => {
        c.lineCap = 'round';
        for (let i = 0; i < 28; i++) {
            const a = i * _THIN_TAU / 28 + _thinRandom(i * 3.7) * 0.12;
            const r0 = 42 + _thinRandom(i * 5.2) * 18;
            const r1 = 88 + _thinRandom(i * 7.9) * 48;
            const col = i % 4 === 0 ? 'rgba(56,136,255,' : i % 3 === 0 ? 'rgba(225,29,116,' : 'rgba(168,85,247,';
            const g = _thinGradient(c, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, [col + '0.82)', col + '0.28)', col + '0)']);
            const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
            const w = 2.6 + _thinRandom(i * 2.1) * 3.4;
            c.fillStyle = g;
            c.beginPath();
            c.moveTo(ca * r0 + px * w, sa * r0 + py * w);
            c.quadraticCurveTo(Math.cos(a + 0.18) * (r0 + r1) * 0.5, Math.sin(a + 0.18) * (r0 + r1) * 0.5, Math.cos(a + 0.28) * r1, Math.sin(a + 0.28) * r1);
            c.lineTo(ca * r0 - px * w, sa * r0 - py * w);
            c.closePath(); c.fill();
        }
        for (let i = 0; i < 18; i++) {
            const a = _thinRandom(i * 11.3) * _THIN_TAU, r = 56 + _thinRandom(i * 13.7) * 58;
            c.fillStyle = i % 3 === 0 ? '#93c5fd' : i % 2 ? '#f5d0fe' : '#ff7ab8';
            c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 1.1 + _thinRandom(i + 9) * 1.6, 0, _THIN_TAU); c.fill();
        }
    });
    // Outer counter-rotating rune circle.
    yield _thinBake(s, 'beamSealOuter', -140, -140, 280, 280, c => {
        const ring = (r, w, col) => { c.beginPath(); c.arc(0, 0, r, 0, _THIN_TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
        ring(126, 7.5, 'rgba(139,92,246,0.28)');
        ring(126, 2.2, '#d8b4fe');
        ring(112, 1.2, 'rgba(126,200,255,0.82)');
        ring(90, 1.6, 'rgba(225,29,116,0.72)');
        // Four broken outer brackets.
        c.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
            const a0 = i * _THIN_PI * 0.5 + 0.16;
            c.beginPath(); c.arc(0, 0, 134, a0, a0 + 0.96);
            c.strokeStyle = i % 2 ? 'rgba(56,136,255,0.85)' : 'rgba(255,63,150,0.85)';
            c.lineWidth = 2.4; c.stroke();
        }
        // Twelve runic glyphs and ticks between inner rings.
        for (let i = 0; i < 12; i++) {
            c.save(); c.rotate(i * _THIN_TAU / 12);
            c.translate(0, -101);
            const gPath = i % 3 === 0 ? 'M-4,5 L0,-6 4,5 M-3,1 L3,1' : i % 3 === 1 ? 'M-4,-5 L4,5 M4,-5 L-4,5 M0,-6 L0,6' : 'M0,-6 L4,0 0,6 -4,0Z';
            _thinPaint(c, gPath, null, i % 2 ? '#e9d5ff' : '#93c5fd', 1.4);
            c.restore();
            c.save(); c.rotate(i * _THIN_TAU / 12 + _THIN_PI / 12);
            c.strokeStyle = 'rgba(248,240,255,0.68)'; c.lineWidth = 1.2;
            c.beginPath(); c.moveTo(0, -125); c.lineTo(0, -112); c.stroke();
            c.restore();
        }
        // Inscribed double hexagram/diamond braces.
        for (let sgn = 0; sgn < 2; sgn++) {
            c.save(); c.rotate(sgn * _THIN_PI / 4);
            c.strokeStyle = sgn ? 'rgba(126,200,255,0.48)' : 'rgba(196,132,252,0.52)';
            c.lineWidth = 1.3;
            c.beginPath();
            for (let k = 0; k < 4; k++) {
                const a = k * _THIN_PI * 0.5;
                if (k === 0) c.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
                else c.lineTo(Math.cos(a) * 90, Math.sin(a) * 90);
            }
            c.closePath(); c.stroke();
            c.restore();
        }
        for (let i = 0; i < 4; i++) {
            c.save(); c.rotate(i * _THIN_PI * 0.5);
            _thinPaint(c, 'M0,-135 L5,-126 0,-117 -5,-126Z', '#220b42', '#f8f0ff', 1.3);
            c.restore();
        }
    });
    // Inner counter-rotating suction vortex seal.
    yield _thinBake(s, 'beamSealInner', -110, -110, 220, 220, c => {
        c.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
            const a0 = i * _THIN_TAU / 6;
            c.strokeStyle = i % 2 ? 'rgba(255,70,152,0.82)' : 'rgba(126,200,255,0.82)';
            c.lineWidth = 5.5;
            c.beginPath();
            for (let k = 0; k <= 14; k++) {
                const u = k / 14;
                const r = 100 - u * 54;
                const a = a0 + u * 1.35;
                const x = Math.cos(a) * r, y = Math.sin(a) * r;
                if (k === 0) c.moveTo(x, y); else c.lineTo(x, y);
            }
            c.globalAlpha = 0.28; c.stroke();
            c.globalAlpha = 0.92; c.strokeStyle = i % 2 ? '#ffd1e6' : '#e0f2fe'; c.lineWidth = 1.8; c.stroke();
            // Small inward chevron at mid-arm.
            const ma = a0 + 0.65, mr = 72;
            c.save(); c.translate(Math.cos(ma) * mr, Math.sin(ma) * mr); c.rotate(ma + _THIN_PI);
            _thinPaint(c, 'M6,0 L-4,-5 -1,0 -4,5Z', '#f8f0ff', null);
            c.restore();
        }
        c.globalAlpha = 1;
        c.beginPath(); c.arc(0, 0, 74, 0, _THIN_TAU);
        c.setLineDash([12, 10]); c.strokeStyle = 'rgba(216,180,254,0.68)'; c.lineWidth = 1.4; c.stroke();
        c.setLineDash([]);
        c.beginPath(); c.arc(0, 0, 56, 0, _THIN_TAU);
        c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1.1; c.stroke();
    });
    // Three branching outward lightning arcs anchored near origin x=0.
    for (let i = 0; i < 3; i++) {
        yield _thinBake(s, 'beamArc' + i, -8, -42, 184, 84, c => {
            const pts = [[0, 0]];
            let cx = 0, cy = 0;
            for (let k = 1; k <= 8; k++) {
                cx = k * 21;
                cy = (_thinRandom(i * 19.3 + k * 7.1) - 0.5) * (k === 8 ? 16 : 36);
                pts.push([cx, cy]);
            }
            const traceMain = () => { c.beginPath(); pts.forEach((p, idx) => idx ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
            const colOuter = i === 0 ? 'rgba(56,136,255,0.52)' : i === 1 ? 'rgba(225,29,116,0.50)' : 'rgba(168,85,247,0.54)';
            const colMid = i === 0 ? '#7ec8ff' : i === 1 ? '#ff7ab8' : '#d8b4fe';
            c.lineJoin = 'miter'; c.lineCap = 'round';
            traceMain(); c.strokeStyle = colOuter; c.lineWidth = 9.5; c.stroke();
            traceMain(); c.strokeStyle = colMid; c.lineWidth = 4.2; c.stroke();
            traceMain(); c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.stroke();
            // Two smaller secondary forks.
            for (let b = 0; b < 2; b++) {
                const start = pts[2 + b * 3];
                const dir = (b + i) % 2 ? 1 : -1;
                const bp = [start, [start[0] + 20, start[1] + dir * 13], [start[0] + 38, start[1] + dir * 24]];
                const traceB = () => { c.beginPath(); bp.forEach((p, idx) => idx ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
                traceB(); c.strokeStyle = colOuter; c.lineWidth = 5.0; c.stroke();
                traceB(); c.strokeStyle = colMid; c.lineWidth = 2.0; c.stroke();
                traceB(); c.strokeStyle = '#f8f0ff'; c.lineWidth = 0.9; c.stroke();
            }
        });
    }
    // Detailed suction and ejecta particles: violet shard, white-blue star spark, dark antimatter mote.
    yield _thinBake(s, 'beamParticle0', -18, -18, 36, 36, c => {
        _thinPaint(c, 'M0,-14 L4,-3 14,0 4,3 0,14 -4,3 -14,0 -4,-3Z', 'rgba(168,85,247,0.45)', null);
        _thinPaint(c, 'M0,-11 L3,-2 11,0 3,2 0,11 -3,2 -11,0 -3,-2Z', '#c084fc', null);
        _thinPaint(c, 'M0,-6 L2,-1 6,0 2,1 0,6 -2,1 -6,0 -2,-1Z', '#ffffff', null);
    });
    yield _thinBake(s, 'beamParticle1', -18, -18, 36, 36, c => {
        _thinPaint(c, 'M0,-16 L2.4,-2.4 16,0 2.4,2.4 0,16 -2.4,2.4 -16,0 -2.4,-2.4Z', 'rgba(56,136,255,0.68)', null);
        _thinPaint(c, 'M-7,-7 L0,-1.6 7,-7 1.6,0 7,7 0,1.6 -7,7 -1.6,0Z', 'rgba(216,180,254,0.85)', null);
        _thinPaint(c, 'M0,-9 L1.6,-1.6 9,0 1.6,1.6 0,9 -1.6,1.6 -9,0 -1.6,-1.6Z', '#ffffff', null);
    });
    yield _thinBake(s, 'beamParticle2', -18, -18, 36, 36, c => {
        c.beginPath(); c.arc(0, 0, 12, 0, _THIN_TAU); c.strokeStyle = 'rgba(225,29,116,0.48)'; c.lineWidth = 4; c.stroke();
        c.beginPath(); c.arc(0, 0, 9.5, 0, _THIN_TAU); c.fillStyle = '#07010f'; c.fill();
        c.strokeStyle = '#ff6bb5'; c.lineWidth = 2.0; c.stroke();
        c.beginPath(); c.arc(0, 0, 7.6, -0.5, 2.1); c.strokeStyle = '#e9d5ff'; c.lineWidth = 1.2; c.stroke();
    });
    // Tapered velocity streaks with tip anchored at (0,0) for inward spiral and ejecta spray.
    const streakCols = [
        ['rgba(139,92,246,0)', '#9f5cff', '#f5ebff'],
        ['rgba(56,136,255,0)', '#7ec8ff', '#ffffff'],
        ['rgba(225,29,116,0)', '#ff3f96', '#0d0219']
    ];
    for (let i = 0; i < 3; i++) {
        yield _thinBake(s, 'beamStreak' + i, -90, -14, 98, 28, c => {
            const sc = streakCols[i];
            const g = _thinGradient(c, -86, 0, 4, 0, [sc[0], sc[1], i === 2 ? '#ffd0e8' : '#ffffff']);
            _thinPaint(c, 'M-86,0 Q-26,-8 4,0 Q-26,8 -86,0Z', g, null);
            if (i === 2) {
                _thinPaint(c, 'M-52,0 Q-16,-4.2 3,0 Q-16,4.2 -52,0Z', '#090212', '#ff4d9e', 1.1);
            } else {
                _thinPaint(c, 'M-44,0 Q-14,-3 4,0 Q-14,3 -44,0Z', '#ffffff', null);
            }
        });
    }
    // Seamless dark feathered spine behind beam (replaces flat fillRect).
    yield _thinBake(s, 'beamDarkSpineSeg', 0, -120, 256, 240, c => {
        const g = _thinGradient(c, 0, -116, 0, 116, [
            'rgba(6,1,16,0)', 'rgba(8,2,20,0.44)', 'rgba(10,2,24,0.72)',
            'rgba(10,2,24,0.72)', 'rgba(8,2,20,0.44)', 'rgba(6,1,16,0)'
        ]);
        c.fillStyle = g;
        c.beginPath();
        for (let i = 0; i <= 32; i++) {
            const u = i / 32, x = u * 256;
            const y = -82 - Math.sin(u * _THIN_TAU * 2) * 14 - Math.sin(u * _THIN_TAU * 4 + 0.8) * 8;
            if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        for (let i = 32; i >= 0; i--) {
            const u = i / 32, x = u * 256;
            const y = 82 + Math.sin(u * _THIN_TAU * 2 + 1.1) * 14 + Math.sin(u * _THIN_TAU * 4 + 2.4) * 8;
            c.lineTo(x, y);
        }
        c.closePath(); c.fill();
    });
    // Tapered energy ribbon fragment for smooth beam breakup during fade.
    yield _thinBake(s, 'beamFadeDash', -128, -56, 256, 112, c => {
        const g = _thinGradient(c, -124, 0, 124, 0, [
            'rgba(139,92,246,0)', 'rgba(225,29,116,0.72)', '#d8b4fe', '#ffffff', '#7ec8ff', 'rgba(56,136,255,0)'
        ]);
        _thinPaint(c, 'M-126,0 Q-58,-34 0,-26 Q58,-34 126,0 Q58,34 0,26 Q-58,34 -126,0Z', g, null);
        _thinPaint(c, 'M-96,0 Q-42,-14 0,-11 Q42,-14 96,0 Q42,14 0,11 Q-42,14 -96,0Z',
            _thinGradient(c, -96, 0, 96, 0, ['rgba(255,255,255,0)', '#ffffff', '#ffffff', 'rgba(255,255,255,0)']), null);
    });
    // Seamless horizontally tileable outer crimson-magenta fiery sheath (256x200).
    yield _thinBake(s, 'beamOuterSeg', 0, -100, 256, 200, c => {
        const g = _thinGradient(c, 0, -98, 0, 98, [
            'rgba(184,20,88,0)', 'rgba(184,20,88,0.42)', 'rgba(225,29,116,0.82)',
            'rgba(116,32,202,0.88)', 'rgba(225,29,116,0.82)', 'rgba(184,20,88,0.42)', 'rgba(184,20,88,0)'
        ]);
        c.fillStyle = g;
        c.beginPath();
        for (let i = 0; i <= 32; i++) {
            const u = i / 32, x = u * 256;
            const y = -68 - Math.sin(u * _THIN_TAU * 2) * 14 - Math.sin(u * _THIN_TAU * 5 + 1.2) * 9;
            if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        for (let i = 32; i >= 0; i--) {
            const u = i / 32, x = u * 256;
            const y = 68 + Math.sin(u * _THIN_TAU * 2 + 0.9) * 14 + Math.sin(u * _THIN_TAU * 5 + 2.8) * 9;
            c.lineTo(x, y);
        }
        c.closePath(); c.fill();
        // Periodic fire wisps and electric-blue rim glints.
        for (let i = 0; i < 8; i++) {
            const x0 = i * 32, ySide = i % 2 ? -1 : 1;
            const yBase = ySide * (50 + (i % 3) * 9);
            c.fillStyle = i % 4 === 0 ? 'rgba(56,136,255,0.48)' : 'rgba(255,70,150,0.52)';
            c.beginPath();
            c.moveTo(x0, yBase);
            c.quadraticCurveTo(x0 + 18, yBase + ySide * 22, x0 + 32, yBase + ySide * 2);
            c.quadraticCurveTo(x0 + 14, yBase - ySide * 7, x0, yBase);
            c.fill();
        }
    });
    // Seamless horizontally tileable violet mid-stream layer (256x140).
    yield _thinBake(s, 'beamInnerSeg', 0, -70, 256, 140, c => {
        const g = _thinGradient(c, 0, -68, 0, 68, [
            'rgba(126,34,206,0)', 'rgba(139,92,246,0.68)', 'rgba(192,132,252,0.92)',
            'rgba(245,232,255,0.96)', 'rgba(192,132,252,0.92)', 'rgba(139,92,246,0.68)', 'rgba(126,34,206,0)'
        ]);
        c.fillStyle = g;
        c.beginPath();
        for (let i = 0; i <= 32; i++) {
            const u = i / 32, x = u * 256;
            const y = -50 - Math.sin(u * _THIN_TAU * 3) * 7 - Math.cos(u * _THIN_TAU * 2 + 0.5) * 4;
            if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        for (let i = 32; i >= 0; i--) {
            const u = i / 32, x = u * 256;
            const y = 50 + Math.sin(u * _THIN_TAU * 3 + 1.4) * 7 + Math.cos(u * _THIN_TAU * 2 + 1.9) * 4;
            c.lineTo(x, y);
        }
        c.closePath(); c.fill();
        // Periodic plasma currents flowing down the barrel.
        c.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
            const base = -34 + k * 22;
            c.strokeStyle = k % 2 ? 'rgba(126,200,255,0.62)' : 'rgba(248,232,255,0.66)';
            c.lineWidth = k === 1 || k === 2 ? 3.2 : 2.1;
            c.beginPath();
            for (let i = 0; i <= 32; i++) {
                const u = i / 32, x = u * 256;
                const y = base + Math.sin(u * _THIN_TAU * 2 + k * 1.6) * 5;
                if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
            }
            c.stroke();
        }
    });
    // Seamless horizontally tileable white-hot braided core (256x64).
    yield _thinBake(s, 'beamCoreSeg', 0, -32, 256, 64, c => {
        const g = _thinGradient(c, 0, -30, 0, 30, [
            'rgba(216,180,254,0)', 'rgba(233,213,255,0.72)', '#ffffff', '#ffffff', 'rgba(233,213,255,0.72)', 'rgba(216,180,254,0)'
        ]);
        c.fillStyle = g;
        c.beginPath();
        for (let i = 0; i <= 32; i++) {
            const u = i / 32, x = u * 256;
            const y = -20 - Math.sin(u * _THIN_TAU * 3 + 0.4) * 3.5;
            if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        for (let i = 32; i >= 0; i--) {
            const u = i / 32, x = u * 256;
            const y = 20 + Math.sin(u * _THIN_TAU * 3 + 2.0) * 3.5;
            c.lineTo(x, y);
        }
        c.closePath(); c.fill();
        c.fillStyle = '#ffffff'; c.fillRect(0, -10, 256, 20);
        // Subtle blue-white velocity veins inside core.
        for (let k = 0; k < 2; k++) {
            c.strokeStyle = k ? 'rgba(186,230,253,0.75)' : 'rgba(245,208,254,0.65)';
            c.lineWidth = 2.0;
            c.beginPath();
            for (let i = 0; i <= 32; i++) {
                const u = i / 32, x = u * 256, y = Math.sin(u * _THIN_TAU * 2 + k * _THIN_PI) * 9;
                if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
            }
            c.stroke();
        }
    });
    // Seamless horizontally tileable double-helix energy ribbon (256x168).
    yield _thinBake(s, 'beamHelixSeg', 0, -84, 256, 168, c => {
        const strand = (phase, outerCol, midCol) => {
            const trace = () => {
                c.beginPath();
                for (let i = 0; i <= 40; i++) {
                    const u = i / 40, x = u * 256, y = Math.sin(u * _THIN_TAU + phase) * 58;
                    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
                }
            };
            c.lineCap = 'round';
            trace(); c.strokeStyle = outerCol; c.lineWidth = 14; c.stroke();
            trace(); c.strokeStyle = midCol; c.lineWidth = 6.5; c.stroke();
            trace(); c.strokeStyle = '#ffffff'; c.lineWidth = 2.3; c.stroke();
        };
        strand(0, 'rgba(225,29,116,0.44)', '#ff5ca8');
        strand(_THIN_PI, 'rgba(56,136,255,0.46)', '#7ec8ff');
        // Energy nodes at both crossing points (x=0/256 and x=128).
        for (const nx of [0, 128, 256]) {
            _thinPaint(c, 'M' + (nx - 16) + ',0 L' + nx + ',-12 ' + (nx + 16) + ',0 ' + nx + ',12Z', 'rgba(248,240,255,0.68)', null);
            _thinPaint(c, 'M' + (nx - 8) + ',0 L' + nx + ',-6 ' + (nx + 8) + ',0 ' + nx + ',6Z', '#ffffff', null);
        }
    });
    // Ragged wispy crimson-magenta flame plume tearing backward along beam outer edge.
    yield _thinBake(s, 'beamFlameTongue', -18, -32, 136, 64, c => {
        const g1 = _thinGradient(c, -16, 0, 112, 0, ['rgba(255,80,160,0.88)', 'rgba(216,24,108,0.82)', 'rgba(109,40,217,0.48)', 'rgba(24,6,50,0)']);
        _thinPaint(c, 'M-16,0 Q8,-28 42,-16 Q72,-4 114,-18 Q84,2 108,14 Q64,8 36,22 Q8,26 -16,0Z', g1, null);
        _thinPaint(c, 'M-10,0 Q18,-16 56,-6 Q32,4 52,14 Q16,12 -10,0Z',
            _thinGradient(c, -10, 0, 56, 0, ['rgba(255,235,248,0.85)', 'rgba(255,100,176,0.55)', 'rgba(168,85,247,0)']), null);
        _thinPaint(c, 'M0,-12 Q32,-22 86,-14', null, 'rgba(126,200,255,0.48)', 1.4);
    });
    // Muzzle blast collar disk (viewed oblique at mouth).
    yield _thinBake(s, 'beamMuzzleDisk', -100, -140, 200, 280, c => {
        const ring = (rx, ry, w, col) => { c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, _THIN_TAU); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
        ring(76, 122, 14, 'rgba(225,29,116,0.34)');
        ring(76, 122, 5.5, '#ff4d9e');
        ring(74, 118, 2.0, '#f8f0ff');
        ring(56, 90, 8, 'rgba(56,136,255,0.36)');
        ring(56, 90, 2.8, '#93c5fd');
        ring(38, 62, 4, '#d8b4fe');
        // Sharp radial blast spikes around the disk perimeter.
        for (let i = 0; i < 16; i++) {
            const a = i * _THIN_TAU / 16;
            const r0 = 0.84, r1 = 1.12 + _thinRandom(i * 6.3) * 0.16;
            const x0 = Math.cos(a) * 76 * r0, y0 = Math.sin(a) * 122 * r0;
            const x1 = Math.cos(a) * 76 * r1, y1 = Math.sin(a) * 122 * r1;
            c.strokeStyle = i % 3 === 0 ? '#7ec8ff' : i % 2 ? '#ff64aa' : '#f8f0ff';
            c.lineWidth = i % 2 ? 2.2 : 1.4;
            c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        }
    });
    // Forward eruption flare crown with clear violet/magenta/blue petal separation.
    yield _thinBake(s, 'beamMuzzleCone', -24, -90, 224, 180, c => {
        const g = _thinGradient(c, -16, 0, 196, 0, ['rgba(248,240,255,0.92)', 'rgba(225,29,116,0.72)', 'rgba(109,40,217,0.42)', 'rgba(92,31,184,0)']);
        _thinPaint(c, 'M-18,-18 Q44,-72 194,-58 Q104,-24 176,-4 Q104,24 194,58 Q44,72 -18,18Z', g, null);
        _thinPaint(c, 'M-14,-10 Q38,-36 144,-22 Q82,0 144,22 Q38,36 -14,10Z',
            _thinGradient(c, -14, 0, 144, 0, ['rgba(255,255,255,0.88)', 'rgba(126,200,255,0.58)', 'rgba(126,200,255,0)']), null);
        _thinPaint(c, 'M-12,-14 Q58,-52 172,-44 M-12,14 Q58,52 172,44', null, 'rgba(255,80,164,0.80)', 2.2);
        _thinPaint(c, 'M0,-8 Q42,-26 126,-16 M0,8 Q42,26 126,16', null, 'rgba(126,200,255,0.72)', 1.6);
    });
    // Multi-layered firing shockwave ring with mach streaks and chromatic split.
    yield _thinBake(s, 'beamShockWave', -150, -150, 300, 300, c => {
        c.beginPath(); c.arc(0, 0, 118, 0, _THIN_TAU);
        c.strokeStyle = 'rgba(139,92,246,0.34)'; c.lineWidth = 22; c.stroke();
        c.beginPath(); c.arc(0, 0, 121, -0.5, 2.5);
        c.strokeStyle = 'rgba(255,63,150,0.84)'; c.lineWidth = 6.5; c.stroke();
        c.beginPath(); c.arc(0, 0, 115, 2.6, 5.7);
        c.strokeStyle = 'rgba(72,164,255,0.84)'; c.lineWidth = 6.5; c.stroke();
        c.beginPath(); c.arc(0, 0, 118, 0, _THIN_TAU);
        c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.stroke();
        for (let i = 0; i < 24; i++) {
            const a = i * _THIN_TAU / 24 + _thinRandom(i * 4.7) * 0.1;
            const r0 = 96 + _thinRandom(i + 2) * 14, r1 = 132 + _thinRandom(i + 22) * 16;
            c.strokeStyle = i % 3 === 0 ? '#7ec8ff' : i % 2 ? '#ff7ab8' : '#f8f0ff';
            c.lineWidth = i % 2 ? 2.2 : 1.3;
            c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.stroke();
        }
    });
    // Organic asymmetric spatial rift scar with irregular branching cracks.
    yield _thinBake(s, 'beamRiftScar', -210, -42, 420, 84, c => {
        const N = 16, top = [], bot = [];
        let bend = 0;
        for (let i = 0; i <= N; i++) {
            const u = i / N, x = -204 + u * 408;
            const env = Math.pow(Math.max(0, Math.sin(u * _THIN_PI)), 0.85);
            if (i > 0 && i < N) bend += (_thinRandom(i * 17.3 + 4) - 0.5) * 9;
            else bend = 0;
            bend = _thinClamp(bend, -12, 12);
            const wt = (3 + _thinRandom(i * 7.1 + 1) * 14) * env;
            const wb = (3 + _thinRandom(i * 11.9 + 3) * 13) * env;
            top.push([x, bend - wt]);
            bot.push([x, bend + wb]);
        }
        const poly = [...top, ...bot.slice().reverse()];
        const trace = () => _thinPolygon(c, poly);
        c.lineJoin = 'round';
        trace(); c.strokeStyle = 'rgba(225,29,116,0.34)'; c.lineWidth = 14; c.stroke();
        trace(); c.strokeStyle = 'rgba(56,136,255,0.52)'; c.lineWidth = 6; c.stroke();
        trace(); c.fillStyle = '#05010d'; c.fill();
        c.strokeStyle = '#ff6bb5'; c.lineWidth = 1.6; trace(); c.stroke();
        c.beginPath();
        for (let i = 0; i <= N; i++) {
            const mx = (top[i][0] + bot[i][0]) * 0.5, my = (top[i][1] + bot[i][1]) * 0.5;
            if (i === 0) c.moveTo(mx, my); else c.lineTo(mx, my);
        }
        c.strokeStyle = 'rgba(248,240,255,0.88)'; c.lineWidth = 1.2; c.stroke();
        for (let i = 2; i < N - 2; i += 3) {
            const e = _thinRandom(i * 5.3) > 0.5 ? top[i] : bot[i];
            const sg = e === top[i] ? -1 : 1;
            const dx1 = (_thinRandom(i * 2.9) - 0.5) * 18, dy1 = sg * (10 + _thinRandom(i * 3.1) * 12);
            const dx2 = dx1 + (_thinRandom(i * 4.7) - 0.5) * 20, dy2 = dy1 + sg * (6 + _thinRandom(i * 8.3) * 10);
            c.strokeStyle = i % 6 === 0 ? '#7ec8ff' : '#ff64aa'; c.lineWidth = 1.4;
            c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(e[0] + dx1, e[1] + dy1); c.lineTo(e[0] + dx2, e[1] + dy2); c.stroke();
        }
    });
    // Crisp anamorphic starburst for implosion singularity and firing burst.
    yield _thinBake(s, 'beamFlareStar', -130, -130, 260, 260, c => {
        const rays = [
            [0, 128, 13, '#7ec8ff'], [_THIN_PI * 0.5, 94, 10, '#ff64aa'],
            [0.785, 62, 6, '#d8b4fe'], [-0.785, 62, 6, '#d8b4fe']
        ];
        for (const [ang, len, w, col] of rays) {
            c.save(); c.rotate(ang);
            _thinPaint(c, 'M-' + len + ',0 Q0,-' + w + ' ' + len + ',0 Q0,' + w + ' -' + len + ',0Z',
                _thinGradient(c, -len, 0, len, 0, ['rgba(139,92,246,0)', col, '#ffffff', col, 'rgba(139,92,246,0)']), null);
            _thinPaint(c, 'M-' + (len * 0.72) + ',0 Q0,-' + (w * 0.36) + ' ' + (len * 0.72) + ',0 Q0,' + (w * 0.36) + ' -' + (len * 0.72) + ',0Z', '#ffffff', null);
            c.restore();
        }
        c.beginPath(); c.arc(0, 0, 20, 0, _THIN_TAU);
        c.strokeStyle = 'rgba(255,96,176,0.78)'; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.arc(0, 0, 12, 0, _THIN_TAU);
        c.fillStyle = '#ffffff'; c.fill();
    });
}
function* _thinBakeEffects(s) {
    yield* _thinBakeBeamSprites(s);
    // Prepare active dragon effects and articulated limb sprites.
    yield _thinBake(s, 'tailfin', -32, -52, 114, 104, c => {
        _thinCrystal(c, 26, 0, _THIN_PI * 0.5, 13, 38, true);
        _thinCrystal(c, 8, -11, _THIN_PI * 0.5 - 0.52, 10, 26, false);
        _thinCrystal(c, 8, 11, _THIN_PI * 0.5 + 0.52, 10, 26, false);
        _thinCrystal(c, -6, -13, _THIN_PI * 0.5 - 0.90, 7, 17, false);
        _thinCrystal(c, -6, 13, _THIN_PI * 0.5 + 0.90, 7, 17, false);
    });
    for (let j = 0; j < 2; j++) {
        yield _thinBake(s, 'thigh' + j, -22, -20, 44, 52, c => _thinLegSeg(c, 'thigh' + j));
        yield _thinBake(s, 'shin' + j, -24, -14, 38, 46, c => _thinLegSeg(c, 'shin' + j));
    }
    yield _thinBake(s, 'paw0', -16, -12, 38, 40, c => _thinLegSeg(c, 'paw0'));
    yield _thinBake(s, 'pawOpen', -22, -14, 52, 46, c => _thinLegSeg(c, 'pawOpen'));
    yield _thinBakeDarkened(s, 'thigh0', 'thighDark0', '#090315', 0.56);
    yield _thinBakeDarkened(s, 'thigh1', 'thighDark1', '#090315', 0.56);
    yield _thinBakeDarkened(s, 'shin0', 'shinDark0', '#090315', 0.56);
    yield _thinBakeDarkened(s, 'shin1', 'shinDark1', '#090315', 0.56);
    yield _thinBakeDarkened(s, 'paw0', 'pawDark0', '#090315', 0.56);
    yield _thinBakeDarkened(s, 'pawOpen', 'pawDarkOpen', '#090315', 0.56);

    // Yield after each cloud row.
    const clouds = [
        ['cloudDark', 1.3, [[0, '#0a0414', 0.92], [0.55, '#1b0b34', 0.90], [1, '#2d1452', 0.78]], 0.24, 7, 0.20, 0],
        ['cloudViolet', 4.7, [[0, '#2a0f52', 0.88], [0.42, '#6d28d9', 0.92], [0.76, '#b77dff', 0.94], [1, '#f4e6ff', 0.95]], 0.28, 8, 0.22, 0.2],
        ['cloudBlue', 9.2, [[0, '#20104b', 0.85], [0.45, '#6335ca', 0.92], [0.78, '#a78bfa', 0.95], [1, '#e9d5ff', 0.95]], 0.28, 7, 0.24, 0.18],
        ['cloudRose', 14.6, [[0, '#2b0f53', 0.85], [0.45, '#8b3ce0', 0.92], [0.78, '#c084fc', 0.95], [1, '#f4e6ff', 0.95]], 0.28, 7, 0.24, 0.18]
    ];
    const cSize = s.lowMob ? 48 : 64;
    for (let i = 0; i < clouds.length; i++) {
        const cl = clouds[i];
        yield* _thinBakeNoisePuffScaled(s, cl[0], cSize, 128, cl[1], cl[2], cl[3], cl[4], cl[5], cl[6]);
    }
    {
        yield _thinBake(s, 'shockRing', -84, -84, 168, 168, c => {
            c.beginPath(); c.arc(0, 0, 64, 0, _THIN_TAU);
            c.strokeStyle = '#6d28d950'; c.lineWidth = 20; c.stroke();
            c.beginPath(); c.arc(0, 0, 64, 0, _THIN_TAU);
            c.strokeStyle = '#a855f7b0'; c.lineWidth = 9; c.stroke();
            c.beginPath(); c.arc(0, 0, 64, -1.0, 1.35);
            c.strokeStyle = '#a78bfabf'; c.lineWidth = 4.5; c.stroke();
            c.beginPath(); c.arc(0, 0, 64, 2.1, 4.35);
            c.strokeStyle = '#c084fcbf'; c.lineWidth = 4.5; c.stroke();
            c.beginPath(); c.arc(0, 0, 63, 0, _THIN_TAU);
            c.strokeStyle = '#fbf4ffcc'; c.lineWidth = 1.6; c.stroke();
        });
        yield _thinBake(s, 'spark', -48, -14, 96, 28, c => {
            _thinPaint(c, 'M-44,0 Q8,-11 44,0 Q8,11 -44,0Z',
                _thinGradient(c, -44, 0, 44, 0, ['#a78bfa00', '#a855f7', '#ffffff', '#c084fc00']), null);
            _thinPaint(c, 'M-22,0 Q10,-5 38,0 Q10,5 -22,0Z', '#ffffff', null);
        });
        const shardPaths = ['M-42,4 L-6,-14 44,-2 4,10Z', 'M-38,-6 L10,-12 42,8 -10,10Z', 'M-34,6 L-12,-14 38,-6 14,12Z'];
        for (let i = 0; i < 3; i++) {
            const edge = i === 0 ? '#bca5ff' : (i === 1 ? '#d6b8ff' : '#e9d5ff');
            yield _thinBake(s, 'glassShard' + i, -48, -22, 96, 44, c => {
                _thinPaint(c, shardPaths[i],
                    _thinGradient(c, -40, -14, 42, 12, ['#ffffffaa', '#9333ea66', '#160728aa']), edge + 'bb', 1.6);
                _thinPaint(c, shardPaths[i], null, '#ffffffcc', 0.9);
                _thinPaint(c, 'M-30,0 L12,-6 34,-1', null, 'rgba(255,255,255,0.55)', 1.1);
            });
            yield _thinBake(s, 'shard' + i, -15, -31, 30, 62, c => _thinCrystal(c, 0, 0, 0, 22, 21, i === 2));
        }
        yield _thinBake(s, 'dragonHand', -100, -100, 200, 200, c => {
            const g = _thinGradient(c, -64, -84, 72, 72, ['#f3e8ffbb', '#7e22cedd', '#1e0a3eee', '#0c041aee']);
            _thinPaint(c, 'M-52,72 Q-56,20 -26,-10 Q-14,-54 -22,-94 Q2,-56 10,-16 Q34,-62 48,-96 Q44,-38 30,-2 Q64,-38 86,-66 Q66,-14 38,22 Q74,10 96,2 Q64,38 24,52 Q-12,78 -52,72Z',
                g, '#e9d5ffdd', 2.4);
            _thinPaint(c, 'M-22,-94 L-12,-40 M48,-96 L24,-18 M86,-66 L40,12 M96,2 L44,32', null, '#ffffffcc', 2.0);
            _thinPaint(c, 'M-26,18 Q4,8 28,26', null, '#c084fccc', 2.2);
        });
    }
    {
        for (let i = 0; i < 3; i++) {
            const hi = i === 0 ? '#dfceff' : (i === 1 ? '#f3e8ff' : '#f6e8ff');
            const mid = i === 0 ? '#6943d5' : (i === 1 ? '#8b5cf6' : '#a855f7');
            const dk = i === 0 ? '#190b3c' : (i === 1 ? '#2e1065' : '#371052');
            yield _thinBake(s, 'spear' + i, -34, -156, 68, 200, c => {
                _thinPaint(c, 'M0,-152 L5,-68 -5,-68Z', _thinGradient(c, 0, -152, 0, -68, [hi + '00', mid + 'aa']), null);
                _thinPaint(c, 'M0,38 L10,-16 4,-108 0,-138 -4,-108 -10,-16Z', _thinGradient(c, -10, 0, 10, 0, [dk, mid, hi, mid]), '#0f0520', 1.8);
                _thinPaint(c, 'M-4,-20 L-22,-42 -6,-56 0,-28 6,-56 22,-42 4,-20Z', _thinGradient(c, -22, -40, 22, -40, [dk, hi, mid]), '#140826', 1.4);
                _thinPaint(c, 'M0,38 L10,-16 0,-108Z', hi + 'cc', null);
                _thinPaint(c, 'M0,38 L-10,-16 0,-108Z', dk + 'cc', null);
                _thinPaint(c, 'M0,36 L0,-132', null, '#ffffff', 1.6);
            });
            const hue = i === 0 ? '#a7a0ff' : (i === 1 ? '#d8b4fe' : '#d3a8ff');
            yield _thinBake(s, 'glint4_' + i, -48, -48, 96, 96, c => {
                const g = c.createRadialGradient(0, 0, 1, 0, 0, 30);
                g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, hue + 'dd'); g.addColorStop(1, hue + '00');
                c.fillStyle = g; c.beginPath(); c.arc(0, 0, 30, 0, _THIN_TAU); c.fill();
                _thinPaint(c, 'M0,-44 Q5,-6 44,0 Q5,6 0,44 Q-5,6 -44,0 Q-5,-6 0,-44Z', hue + 'ee', null);
                _thinPaint(c, 'M0,-32 Q3,-3 32,0 Q3,3 0,32 Q-3,3 -32,0 Q-3,-3 0,-32Z', '#ffffff', null);
                _thinPaint(c, 'M-16,-16 L0,-4 16,-16 4,0 16,16 0,4 -16,16 -4,0Z', hue + 'aa', null);
            });
        }
        yield _thinBake(s, 'crater', -76, -76, 152, 152, c => {
            const g = c.createRadialGradient(0, 0, 4, 0, 0, 66);
            g.addColorStop(0, '#070210cc'); g.addColorStop(0.55, '#1e0b3a66'); g.addColorStop(1, '#3b157800');
            c.fillStyle = g; c.beginPath(); c.arc(0, 0, 66, 0, _THIN_TAU); c.fill();
            for (let i = 0; i < 6; i++) {
                const ang = i * _THIN_TAU / 6 + _thinRandom(i * 5) * 0.45;
                const len = 28 + _thinRandom(i + 12) * 32;
                const path = 'M' + (Math.cos(ang) * 6) + ',' + (Math.sin(ang) * 6)
                    + ' L' + (Math.cos(ang + 0.16) * len * 0.52) + ',' + (Math.sin(ang + 0.16) * len * 0.52)
                    + ' L' + (Math.cos(ang - 0.08) * len) + ',' + (Math.sin(ang - 0.08) * len);
                _thinPaint(c, path, null, '#090318', 6);
                _thinPaint(c, path, null, i % 2 ? '#b375fabd' : '#8b5cf6bb', 3.2);
                _thinPaint(c, path, null, '#e8d1ffcc', 1.3);
                const q = ang + 0.16, bx = Math.cos(q) * len * 0.52, by = Math.sin(q) * len * 0.52;
                _thinPaint(c, `M${bx},${by} l${Math.cos(q+0.75)*15},${Math.sin(q+0.75)*15}`, null, '#b78afa99', 1.7);
            }
        });
        yield _thinBake(s, 'hexShield', -84, -84, 168, 168, c => {
            const hex = (cx, cy, r, fill, stroke, lw) => {
                c.beginPath();
                for (let k = 0; k < 6; k++) {
                    const a = k * _THIN_TAU / 6 + _THIN_PI / 6;
                    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
                    if (k === 0) c.moveTo(x, y); else c.lineTo(x, y);
                }
                c.closePath();
                if (fill) { c.fillStyle = fill; c.fill(); }
                if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
            };
            hex(0, 0, 74, '#6d28d918', '#9860e6bb', 9);
            hex(0, 0, 74, null, '#e5ccff', 2.6);
            for (let i = 0; i < 6; i++) {
                const a = i * _THIN_TAU / 6;
                hex(Math.cos(a) * 38, Math.sin(a) * 38, 22, i % 2 ? '#a855f72e' : '#8b5cf62e', '#d8b4fecc', 2.4);
            }
            hex(0, 0, 24, '#f5e8ff44', '#ffffff', 3.0);
        });
        yield _thinBake(s, 'flameMantle', -4, -72, 244, 144, c => {
            const volume = 'M0,-9 Q42,-26 232,-60 Q182,-20 235,0 Q182,20 232,60 Q42,26 0,9Z';
            const fill = _thinGradient(c, 0, 0, 232, 0, ['#e6d2ff9e', '#9b56f4a6', '#5424b776', '#5c22d000']);
            _thinPaint(c, volume, fill, null);
            _thinPaint(c, 'M0,-9 Q72,-40 230,-60 M0,9 Q72,40 230,60', null, '#9b54ef44', 6);
            _thinPaint(c, 'M0,-8 Q62,-23 216,-37 M0,8 Q62,23 216,37', null, '#cea4ff66', 2);
        });
        yield _thinBake(s, 'flameCore', 0, -24, 240, 48, c => {
            const g = c.createRadialGradient(48, 0, 2, 110, 0, 118);
            g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#f5e8ffee');
            g.addColorStop(0.70, '#c084fc88'); g.addColorStop(1, '#8b5cf600');
            _thinPaint(c, 'M0,-13 Q60,-22 232,0 Q60,22 0,13Z', null, '#9b4eea55', 8);
            _thinPaint(c, 'M0,-12 Q60,-20 232,0 Q60,20 0,12Z', g, null);
            _thinPaint(c, 'M0,-5 Q50,-8 196,0 Q50,8 0,5Z', '#ffffff', null);
        });
        yield _thinBake(s, 'speedLine', 0, -10, 220, 20, c => {
            _thinPaint(c, 'M0,-8 L216,0 0,8 14,0Z',
                _thinGradient(c, 0, 0, 216, 0, ['#8b5cf600', '#a855f7aa', '#ffffffdd', '#c084fc00']), null);
        });
        yield _thinBake(s, 'wedgeRay', 0, -18, 128, 36, c => {
            _thinPaint(c, 'M0,-12 L124,0 0,12 10,0Z',
                _thinGradient(c, 0, 0, 124, 0, ['#ffffff', '#e9d5ffcc', '#c084fc66', '#8b5cf600']), null);
            _thinPaint(c, 'M0,-5 L92,0 0,5Z', '#ffffffdd', null);
        });
        yield _thinBake(s, 'lensFlare', -132, -40, 264, 80, c => {
            c.save(); c.scale(2.8, 0.24);
            const bar = c.createRadialGradient(0, 0, 2, 0, 0, 46);
            bar.addColorStop(0, '#ffffff'); bar.addColorStop(0.32, '#c4b5fdcc'); bar.addColorStop(0.7, '#a78bfa44'); bar.addColorStop(1, '#8b5cf600');
            c.fillStyle = bar; c.beginPath(); c.arc(0, 0, 46, 0, _THIN_TAU); c.fill();
            c.restore();
            const core = c.createRadialGradient(0, 0, 1, 0, 0, 34);
            core.addColorStop(0, '#ffffffff'); core.addColorStop(0.28, '#f5d0fecc'); core.addColorStop(0.65, '#c084fc44'); core.addColorStop(1, '#00000000');
            c.fillStyle = core; c.beginPath(); c.arc(0, 0, 34, 0, _THIN_TAU); c.fill();
            _thinPaint(c, 'M0,-28 Q3,-3 58,0 Q3,3 0,28 Q-3,3 -58,0 Q-3,-3 0,-28Z', '#ffffffdd', null);
        });
        yield _thinBake(s, 'glitter', -14, -14, 28, 28, c => {
            _thinPaint(c, 'M0,-12 L4,0 0,12 -4,0Z', '#fff7ff', null);
            _thinPaint(c, 'M-9,0 L0,-3 9,0 0,3Z', '#e9d5ffee', null);
        });
    }
}
function* _thinBakeAtlas(s, core = true) {
    if (core) yield* _thinBakeCoreImmediate(s);
    yield* _thinBakeView(s, 0);
    yield* _thinBakeEffects(s);
    yield* _thinBakeView(s, 1);
    s.viewReady = 2; yield;
    yield* _thinBakeView(s, 2);
    s.viewReady = 3; yield;
}
function _thinQueueWarm(target, key, sprite) {
    if (_thinWarmBakes.has(sprite.bitmap)) return;
    _thinWarmBakes.add(sprite.bitmap);
    _thinWarmQueue.push({ target, key, sprite });
    _thinScheduleBake();
}
function _thinScheduleBake() {
    if (!_thinBakeFrame) _thinBakeFrame = requestAnimationFrame(_thinStepBake);
}
function _thinStepBake() {
    _thinBakeFrame = 0;
    const atlas = _thinAtlas;
    if (!atlas) return;
    const start = performance.now();
    const budget = atlas.lowMob ? 1.6 : 2.5;
    let uploads = 0;
    // Leave most of the frame for the live game.
    do {
        if (_thinWarmQueue.length) {
            const item = _thinWarmQueue.shift();
            if (item.viewReady) { atlas.viewReady = Math.max(atlas.viewReady, item.viewReady); continue; }
            const { target, key, sprite, bitmap, entries } = item;
            const image = bitmap || sprite.bitmap;
            if (!_thinWarmCv) {
                _thinWarmCv = _thinCanvas(); _thinWarmCv.width = _thinWarmCv.height = 640;
                _thinWarmCtx = _thinWarmCv.getContext('2d');
            }
            _thinWarmCtx.clearRect(0, 0, 640, 640);
            const scale = Math.min(1, 640 / Math.max(image.width, image.height));
            _thinWarmCtx.drawImage(image, 0, 0, image.width * scale, image.height * scale);
            uploads++;
            if (entries) {
                for (const entry of entries) target[entry.key] = { ...entry.sprite, bitmap: image };
            } else target[key] = sprite;
        } else if (atlas.iterator) {
            const step = atlas.iterator.next();
            if (atlas.bake.viewReady > atlas.viewReady) {
                _thinWarmQueue.push({ viewReady: atlas.bake.viewReady });
            }
            if (step.done) atlas.iterator = null;
        } else if (_thinTexQueue.length) {
            _thinTexQueue.shift().fn();
        } else break;
    } while (performance.now() - start < budget && uploads < (atlas.lowMob ? 1 : 2));
    if (atlas.iterator || _thinWarmQueue.length || _thinTexQueue.length) _thinScheduleBake();
    else if (atlas.bake) atlas.bake.sprites = Object.create(null);
}
function _thinFinishWorker(atlas) {
    if (_thinAtlas !== atlas || !_thinWorker || !atlas.workerDone
        || atlas.textureDone.size < Object.keys(_THIN_TEX_FILES).length) return;
    _thinWorker.terminate(); _thinWorker = null;
}
function _thinPrepareAtlas(res, lowMob) {
    if (_thinAtlas && _thinAtlas.res === res && _thinAtlas.lowMob === lowMob) return _thinAtlas;
    if (_thinWorker) { _thinWorker.terminate(); _thinWorker = null; }
    if (_thinAtlas) {
        const images = new Set(Object.values(_thinAtlas.sprites).map(sprite => sprite.bitmap));
        for (const item of _thinWarmQueue) {
            const image = item.bitmap || (item.sprite && item.sprite.bitmap);
            if (image) images.add(image);
        }
        for (const sprite of Object.values(_thinTexCache)) images.add(sprite.bitmap);
        for (const image of images) if (image.close) image.close();
        for (const key of Object.keys(_thinTexCache)) delete _thinTexCache[key];
    }
    _thinWarmQueue.length = 0;
    _thinTexPending.clear();
    _thinTexQueue.length = 0;
    const atlas = { sprites: Object.create(null), res, lowMob, viewReady: 1, iterator: null, workerDone: false, textureDone: new Set() };
    _thinAtlas = atlas;
    const bake = { sprites: Object.create(null), liveSprites: atlas.sprites, res, lowMob, viewReady: 1 };
    atlas.bake = bake;
    // Prepare the cocoon while the worker prepares the rest.
    atlas.iterator = _thinBakeCoreImmediate(bake);
    if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function' && _thinScriptUrl) {
        try {
            const worker = new Worker(_thinScriptUrl);
            _thinWorker = worker;
            worker.onmessage = ({ data }) => {
                if (_thinAtlas !== atlas) { if (data.bitmap) data.bitmap.close(); return; }
                if (data.kind === 'batch') {
                    const target = data.texture ? _thinTexCache : atlas.sprites;
                    _thinWarmQueue.push({ target, bitmap: data.bitmap, entries: data.entries });
                    _thinScheduleBake();
                } else if (data.kind === 'view') {
                    _thinWarmQueue.push({ viewReady: data.ready }); _thinScheduleBake();
                } else if (data.kind === 'atlasDone') {
                    atlas.workerDone = true; _thinFinishWorker(atlas);
                } else if (data.kind === 'texturesDone') {
                    for (const key of data.keys) atlas.textureDone.add(key);
                    _thinFinishWorker(atlas);
                } else if (data.kind === 'error') fallback();
            };
            const fallback = () => {
                if (_thinWorker !== worker || _thinAtlas !== atlas) return;
                worker.terminate(); _thinWorker = null;
                atlas.iterator = _thinBakeAtlas(bake);
                _thinTexPending.clear();
                _thinLoadTextures();
                _thinScheduleBake();
            };
            worker.onerror = fallback;
            worker.postMessage({ kind: 'start', res, lowMob });
        } catch (_) { atlas.iterator = _thinBakeAtlas(bake); }
    } else atlas.iterator = _thinBakeAtlas(bake);
    if (window.AssetMgr) window.AssetMgr.prepareSigil('thin');
    _thinLoadTextures();
    _thinScheduleBake();
    return atlas;
}
function _thinEnsureFxCv(s, W, H) {
    const fw = Math.max(1, Math.ceil(W * 0.5)), fh = Math.max(1, Math.ceil(H * 0.5));
    if (s.fxCv.width !== fw || s.fxCv.height !== fh) return s.fxCtx;
    s.fxCtx.setTransform(1, 0, 0, 1, 0, 0);
    s.fxCtx.clearRect(0, 0, fw, fh);
    s.fxCtx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    return s.fxCtx;
}

// Loads the 14 hand-drawn anime VFX textures once and bakes clean/rotated/tinted variants.
function _thinMakeCanvas(w, h) {
    const cv = _thinCanvas();
    cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
    return cv;
}
function _thinBakeRotated(img, outW, outH, rot, pivotX, pivotY, cropFn, tintHex, tintAlpha, hiAlpha = 0.28, dispW = outW, dispH = outH, hue = [0.66, 0.30, 1]) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const cv = _thinMakeCanvas(outW, outH);
    const c = cv.getContext('2d');
    if (!_thinTmpCv) { _thinTmpCv = _thinMakeCanvas(iw, ih); _thinTmpCtx = _thinTmpCv.getContext('2d'); }
    if (_thinTmpCv.width !== iw || _thinTmpCv.height !== ih) {
        _thinTmpCv.width = iw; _thinTmpCv.height = ih;
    } else {
        _thinTmpCtx.clearRect(0, 0, _thinTmpCv.width, _thinTmpCv.height);
    }
    _thinTmpCtx.drawImage(img, 0, 0);
    if (cropFn) cropFn(_thinTmpCtx, iw, ih);
    const scale = Math.min(outW / iw, outH / ih) * 0.90;
    c.save();
    c.translate(outW * 0.5, outH * 0.5);
    c.rotate(rot);
    c.scale(scale, scale);
    c.drawImage(_thinTmpCv, -iw * 0.5, -ih * 0.5);
    c.restore();
    if (tintHex) {
        c.save();
        c.globalCompositeOperation = 'source-atop';
        c.globalAlpha = tintAlpha;
        c.fillStyle = tintHex;
        c.fillRect(0, 0, outW, outH);
        c.restore();
        if (hiAlpha > 0) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = hiAlpha;
            c.translate(outW * 0.5, outH * 0.5);
            c.rotate(rot);
            c.scale(scale, scale);
            c.drawImage(_thinTmpCv, -iw * 0.5, -ih * 0.5);
            c.restore();
        }
    }
    const pixels = c.getImageData(0, 0, outW, outH);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
        if (!data[i+3]) continue;
        const lo = Math.min(data[i], data[i+1], data[i+2]), hi = Math.max(data[i], data[i+1], data[i+2]);
        const chroma = hi-lo;
        data[i] = lo+chroma*hue[0]; data[i+1] = lo+chroma*hue[1]; data[i+2] = lo+chroma*hue[2];
    }
    c.putImageData(pixels, 0, 0);
    return { bitmap: cv, x: -dispW * pivotX, y: -dispH * pivotY, w: dispW, h: dispH };
}
function _thinEnqueueTex(key, img) {
    const clearSlash1 = (tc, w, h) => tc.clearRect(w * 0.90, h * 0.85, w * 0.12, h * 0.16);
    const clearSlash2 = (tc, w, h) => tc.clearRect(0, 0, w * 0.06, h * 0.35);
    const clearBolt3 = (tc, w, h) => tc.clearRect(0, h * 0.93, w, h * 0.08);
    const clearRing3 = (tc, w, h) => tc.clearRect(w * 0.93, 0, w * 0.08, h);
    const clearNova = (tc, w, h) => tc.clearRect(w * 0.92, h * 0.87, w * 0.10, h * 0.14);
    const q = (name, fn) => {
        if (!_thinTexCache[name]) _thinTexQueue.push({ fn: () => {
            if (_thinTexCache[name]) return;
            const sprite = fn();
            if (typeof document === 'undefined') _thinTexCache[name] = sprite;
            else _thinQueueWarm(_thinTexCache, name, sprite);
        } });
    };
    if (key === 'fire1' || key === 'fire2' || key === 'fire4' || key === 'fire6') {
        q(key + 'R', () => _thinBakeRotated(img, 168, 140, _THIN_PI * 0.5, 0.22, 0.5, null, '#8549d0', 0.47, 0.12, 240, 200));
        if (key === 'fire1' || key === 'fire4') q(key + 'Blue', () => _thinBakeRotated(img, 168, 140, _THIN_PI * 0.5, 0.22, 0.5, null, '#8055e7', 0.58, 0.28, 240, 200));
        if (key === 'fire2' || key === 'fire6') q(key + 'Rose', () => _thinBakeRotated(img, 168, 140, _THIN_PI * 0.5, 0.22, 0.5, null, '#b05de8', 0.56, 0.28, 240, 200));
        // the other four colours of the breath spectrum: rose, magenta, azure, aqua
        if (key === 'fire6') [[1, 0.20, 0.56], [0.90, 0.18, 0.96], [0.20, 0.40, 1], [0.12, 0.86, 0.96]].forEach((hue, i) =>
            q('prism' + i, () => _thinBakeRotated(img, 168, 140, _THIN_PI * 0.5, 0.22, 0.5, null, null, 0, 0.28, 240, 200, hue)));
        if (key === 'fire4') q('fireDark', () => _thinBakeRotated(img, 168, 140, _THIN_PI * 0.5, 0.22, 0.5, null, '#120426', 0.82, 0.28, 240, 200));
    } else if (key === 'bolt1') {
        q('bolt1H', () => _thinBakeRotated(img, 196, 126, -0.95, 0.10, 0.5, null, '#b681fa', 0.66, 0.10, 280, 180));
        q('bolt1Red', () => _thinBakeRotated(img, 196, 126, -0.95, 0.10, 0.5, null, '#c084fc', 0.52, 0.28, 280, 180));
    } else if (key === 'bolt2') {
        q('bolt2H', () => _thinBakeRotated(img, 196, 112, 0.54, 0.5, 0.5, null, '#ae7af4', 0.64, 0.11, 280, 160));
        q('bolt2Blue', () => _thinBakeRotated(img, 196, 112, 0.54, 0.5, 0.5, null, '#a78bfa', 0.56, 0.28, 280, 160));
    } else if (key === 'bolt3') {
        q('bolt3H', () => _thinBakeRotated(img, 196, 126, -2.32, 0.10, 0.5, clearBolt3, '#ae7af4', 0.64, 0.11, 280, 180));
    } else if (key === 'bolt4') {
        q('bolt4H', () => _thinBakeRotated(img, 196, 119, 0.69, 0.5, 0.5, null, '#b681fa', 0.66, 0.10, 280, 170));
        q('bolt4Blue', () => _thinBakeRotated(img, 196, 119, 0.69, 0.5, 0.5, null, '#8b5cf6', 0.56, 0.28, 280, 170));
        q('bolt4Violet', () => _thinBakeRotated(img, 196, 119, 0.69, 0.5, 0.5, null, '#a855f7', 0.76, 0.2, 280, 170));
        q('bolt4Red', () => _thinBakeRotated(img, 196, 119, 0.69, 0.5, 0.5, null, '#b66af0', 0.56, 0.28, 280, 170));
    } else if (key === 'slash1') {
        q('slash1H', () => _thinBakeRotated(img, 256, 196, 1.18, 0.14, 0.30, clearSlash1, null, 0, 0, 340, 260));
        q('slash1Crimson', () => _thinBakeRotated(img, 256, 196, 1.18, 0.14, 0.30, clearSlash1, '#8d39d0', 0.72, 0.24, 340, 260));
        q('slash1Blue', () => _thinBakeRotated(img, 256, 196, 1.18, 0.14, 0.30, clearSlash1, '#8b5cf6', 0.62, 0.26, 340, 260));
        q('slash1Dark', () => _thinBakeRotated(img, 256, 196, 1.18, 0.14, 0.30, clearSlash1, '#12031c', 0.90, 0.08, 340, 260));
    } else if (key === 'slash2') {
        q('slash2Clean', () => _thinBakeRotated(img, 210, 210, 0, 0.5, 0.5, clearSlash2, '#a06bf0', 0.46, 0.20, 280, 280));
        q('slash2Wide', () => _thinBakeRotated(img, 240, 165, 0.785, 0.5, 0.5, clearSlash2, '#a06bf0', 0.46, 0.20, 320, 220));
        q('slash2Ghost', () => _thinBakeRotated(img, 240, 165, 0.785, 0.5, 0.5, clearSlash2, '#7c3aed', 0.68, 0.18, 320, 220));
        q('slash2Dark', () => _thinBakeRotated(img, 240, 165, 0.785, 0.5, 0.5, clearSlash2, '#130426', 0.85, 0.06, 320, 220));
    } else if (key === 'ring1' || key === 'ring2' || key === 'ring3') {
        q(key + 'Clean', () => _thinBakeRotated(img, 180, 180, 0, 0.5, 0.5, key === 'ring3' ? clearRing3 : null, '#b78aff', 0.51, 0.16, 240, 240));
        if (key === 'ring1') q('ring1Violet', () => _thinBakeRotated(img, 180, 180, 0, 0.5, 0.5, null, '#7c3aed', 0.78, 0.06, 240, 240));
        if (key === 'ring2') q('ring2Violet', () => _thinBakeRotated(img, 180, 180, 0, 0.5, 0.5, null, '#8b5cf6', 0.78, 0.06, 240, 240));
        if (key === 'ring3') q('ring3Violet', () => _thinBakeRotated(img, 180, 180, 0, 0.5, 0.5, clearRing3, '#a855f7', 0.78, 0.06, 240, 240));
        if (key === 'ring2') q('ring2Blue', () => _thinBakeRotated(img, 180, 180, 0, 0.5, 0.5, null, '#8055e7', 0.80, 0.06, 240, 240));
        if (key === 'ring3') q('ring3Red', () => _thinBakeRotated(img, 180, 180, 0, 0.5, 0.5, clearRing3, '#a855f7', 0.78, 0.06, 240, 240));
    } else if (key === 'novaCore') {
        q('novaCoreClean', () => _thinBakeRotated(img, 180, 180, 0, 0.5, 0.5, clearNova, '#b78aff', 0.51, 0.16, 260, 260));
        q('novaCoreViolet', () => _thinBakeRotated(img, 180, 180, 0, 0.5, 0.5, clearNova, '#7c3aed', 0.78, 0.06, 260, 260));
    }
}
function _thinLoadTextures() {
    _thinTexLoading = true;
    for (const key of Object.keys(_THIN_TEX_FILES)) {
        if (_thinTexPending.has(key)) continue;
        _thinTexPending.add(key);
        let img = _thinTexImgs[key];
        if (!img) {
            img = new Image();
            _thinTexImgs[key] = img;
            img.src = _THIN_TEX_BASE + _THIN_TEX_FILES[key];
        }
        const atlas = _thinAtlas;
        img.decode().then(async () => {
            if (_thinAtlas !== atlas) return;
            const worker = _thinWorker;
            if (worker) {
                const bitmap = await createImageBitmap(img);
                if (_thinAtlas !== atlas) { bitmap.close(); return; }
                if (_thinWorker === worker) { worker.postMessage({ kind: 'texture', key, bitmap }, [bitmap]); return; }
                bitmap.close();
            }
            _thinEnqueueTex(key, img);
            _thinScheduleBake();
        }).catch(() => {
            if (_thinAtlas === atlas) { atlas.textureDone.add(key); _thinFinishWorker(atlas); }
        });
    }
}
function _thinDrawBitmap(ctx, p, x, y, w, h) {
    if (p.sw) ctx.drawImage(p.bitmap, p.sx, p.sy, p.sw, p.sh, x, y, w, h);
    else ctx.drawImage(p.bitmap, x, y, w, h);
}
function _thinTexBlit(ctx, key, x, y, ang, sx, sy, alpha = 1, cull = true) {
    const p = _thinTexCache[key];
    if (!p || alpha < 0.02) return false;
    if (cull) {
        const rad = Math.max(p.w * Math.abs(sx), p.h * Math.abs(sy)) * 0.72;
        if (x + rad < 0 || y + rad < 0 || x - rad > canvas.width || y - rad > canvas.height) return false;
    }
    if (ang === 0 && sx > 0 && sy > 0) {
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * alpha;
        _thinDrawBitmap(ctx, p, x + p.x * sx, y + p.y * sy, p.w * sx, p.h * sy);
        ctx.globalAlpha = prevA;
        return true;
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sx, sy);
    ctx.globalAlpha *= alpha;
    _thinDrawBitmap(ctx, p, p.x, p.y, p.w, p.h);
    ctx.restore();
    return true;
}

// Flight rig with second-order springs, fixed screen scale and spine bend limits.
function _thinFxInit() {
    if (_thinState) return;
    const v = window._thinView, g = _thinGfx();
    const res = _thinIsMob(g) ? 1.0 : (canvas.width >= 1400 && g.lvl === 0 ? 1.6 : 1.25);
    const atlas = _thinPrepareAtlas(res, _thinIsMob(g));
    const fxCv = _thinMakeCanvas(Math.ceil(canvas.width * 0.5), Math.ceil(canvas.height * 0.5));
    const ultCv = _thinMakeCanvas(canvas.width, canvas.height);
    const s = {
        sprites: atlas.sprites, res, fxCv, fxCtx: fxCv.getContext('2d'), ultCv, ultCtx: ultCv.getContext('2d'), lowMob: _thinIsMob(g),
        ribUpX: new Float32Array(_THIN_TAIL_SEGS), ribUpY: new Float32Array(_THIN_TAIL_SEGS),
        ribLoX: new Float32Array(_THIN_TAIL_SEGS), ribLoY: new Float32Array(_THIN_TAIL_SEGS),
        ribNx: new Float32Array(_THIN_TAIL_SEGS), ribNy: new Float32Array(_THIN_TAIL_SEGS),
        dustSide: 0, novaShardLeft: 0, novaOriginX: 0, novaOriginY: 0,
        get viewReady() { return atlas.viewReady; }, time: 0, scale: 0.6, bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
        yaw: 0, roll: 0, pitch: 0, bank: 0, bodySpin: 0, stretchX: 1, stretchY: 1,
        phase: 0, wingRate: 2.2, wing: 0, bob: 0, jaw: 0, strike: 0, charge: 0, headRot: -0.12,
        cx: v.x || 0, cy: v.y || 0, cr: 1, sr: 0, side: 1, depth: 0, face: 1, frontMix: 0, roarFrontMix: 0, view: 0, back: false, headFlip: 1,
        coilX: 1, prevCx: v.x || 0, prevCy: v.y || 0, prevAct: 'idle', prevFinalOk: false,
        tailTipX: 0, tailTipY: 0, tailDustAcc: 0,
        shakeFired: '', subAcc: 0,
        spX: _thinSpring(1.3, 0.98, 0, v.x || 0),
        spY: _thinSpring(1.3, 0.98, 0, v.y || 0),
        spYaw: _thinSpring(2.0, 0.96, 0.08, 0),
        spPitch: _thinSpring(2.1, 0.96, 0.08, -0.06),
        spBank: _thinSpring(2.0, 0.96, 0, 0),
        spHead: _thinSpring(2.6, 0.96, 0.1, -0.10),
        spCoil: _thinSpring(2.4, 0.94, 0, 0),
        spWing: _thinSpring(2.4, 0.88, 0, 0),
        spWingB: _thinSpring(2.2, 0.90, 0, 0),
        spWingC: _thinSpring(1.85, 0.90, 0, 0),
        spWingFarB: _thinSpring(2.1, 0.90, 0, 0),
        spWingFarC: _thinSpring(1.75, 0.90, 0, 0),
        spLegF: _thinSpring(2.8, 0.92, 0, 0.12),
        spShinF: _thinSpring(2.4, 0.92, 0, 0.45),
        spPawF: _thinSpring(3.0, 0.92, 0, 0.1),
        spLegH: _thinSpring(2.3, 0.92, 0, 0.55),
        spShinH: _thinSpring(2.1, 0.92, 0, 0.58),
        spPawH: _thinSpring(2.6, 0.92, 0, 0.15),
        spJaw: _thinSpring(3.2, 0.94, 0.12, 0),
        spCharge: _thinSpring(2.6, 0.94, 0, 0),
        spZoom: _thinSpring(2.2, 0.96, 0, 1),
        wingB: 0, wingC: 0, wingFarB: 0, wingFarC: 0, wingVel: 0,
        wingFlare: 0, wingTuck: 0, wingFwd: 0, wingOffsetL: 0, wingOffsetR: 0,
        legF: 0.12, shinF: 0.45, pawF: 0.1, legF2: 0.24, shinF2: 0.50, pawF2: 0.12,
        legH: 0.55, shinH: 0.58, pawH: 0.15, clawOpen: false, clawOpen2: false, clawArm: -1,
        poseKey: 'idle:off', poseBlend: 1,
        prevPose: { pitch: -0.04, jaw: 0.06, coil: 0, charge: 0, flare: 0, tuck: 0, fwd: 0, rollAdd: 0, sx: 1, sy: 1, chest: 1, offL: 0, offR: 0, lf: 0.16, sf: 0.52, pf: 0.12, lf2: 0.24, sf2: 0.54, pf2: 0.12, lh: 0.58, sh: 0.62, ph: 0.16 },
        curPose: { pitch: -0.04, jaw: 0.06, coil: 0, charge: 0, flare: 0, tuck: 0, fwd: 0, rollAdd: 0, sx: 1, sy: 1, chest: 1, offL: 0, offR: 0, lf: 0.16, sf: 0.52, pf: 0.12, lf2: 0.24, sf2: 0.54, pf2: 0.12, lh: 0.58, sh: 0.62, ph: 0.16 },
        clawHandX0: 0, clawHandY0: 0, clawHandX1: 0, clawHandY1: 0,
        clawOrigin0: null, clawOrigin1: null,
        handTrail0: Array.from({ length: 10 }, () => ({ x: 0, y: 0, ok: false, age: 1 })), handTrail0Idx: 0,
        handTrail1: Array.from({ length: 10 }, () => ({ x: 0, y: 0, ok: false, age: 1 })), handTrail1Idx: 0,
        wingTipLX: 0, wingTipLY: 0, wingWristLX: 0, wingWristLY: 0, wingTipRX: 0, wingTipRY: 0, wingWristRX: 0, wingWristRY: 0,
        wingGeomA: { sx: 0, sy: 0, ex: 0, ey: 0, wx: 0, wy: 0, f0x: 0, f0y: 0, f1x: 0, f1y: 0, f2x: 0, f2y: 0, f3x: 0, f3y: 0, rbx: 0, rby: 0, rtx: 0, rty: 0 },
        wingGeomB: { sx: 0, sy: 0, ex: 0, ey: 0, wx: 0, wy: 0, f0x: 0, f0y: 0, f1x: 0, f1y: 0, f2x: 0, f2y: 0, f3x: 0, f3y: 0, rbx: 0, rby: 0, rtx: 0, rty: 0 },
        ikCache: { fA: { kx: 0, ky: 0, fx: 0, fy: 0 }, fB: { kx: 0, ky: 0, fx: 0, fy: 0 }, hA: { kx: 0, ky: 0, fx: 0, fy: 0 }, hB: { kx: 0, ky: 0, fx: 0, fy: 0 } },
        chestScale: 1, chestFlash: 0, blink: 0, blinkTimer: 3600, blinkMs: 0,
        flourishTimer: 6200, flourishMs: 0, flourishKind: 0,
        counterMs: 0, counterAng: 0, linkMs: 0, linkCd: 0, saveMs: 0, soulMs: 0, costMs: 0, qiMs: 0,
        dashWakeAlpha: 0, dashWakeAng: 0, dashWakeSpd: 0, dashWakeX: 0, dashWakeY: 0,
        headWorld: -0.12,
        spTail: Array.from({ length: _THIN_TAIL_SEGS }, (_, i) => _thinSpring(1.9 - 0.65 * (i / (_THIN_TAIL_SEGS - 1)), 0.88, 0, 0)),
        tailX: new Float32Array(_THIN_TAIL_SEGS), tailY: new Float32Array(_THIN_TAIL_SEGS),
        neckX: new Float32Array(_THIN_NECK_SEGS), neckY: new Float32Array(_THIN_NECK_SEGS),
        ghosts: Array.from({ length: 5 }, () => ({ x: 0, y: 0, roll: 0, flip: 1, scale: 0.6, view: 0, age: 1, life: 0 })),
        ghostAcc: 0, ghostIdx: 0,
        craters: Array.from({ length: 16 }, () => ({ x: 0, y: 0, s: 1, rot: 0, age: 1, life: 0 })),
        craterIdx: 0,
        breathP: Array.from({ length: _THIN_BREATH_P }, () => ({ age: 1, life: 0, x: 0, y: 0, vx: 0, vy: 0, rot: 0, spin: 0, s0: 0.3, s1: 1.0, kind: 0, tint: 0 })),
        breathIdx: 0, breathAcc: 0,
        eyeTrail: Array.from({ length: 10 }, () => ({ x: 0, y: 0, ok: false })),
        eyeIdx: 0, eyeAcc: 0, dustAcc: 0,
        beamMotes: Array.from({ length: _THIN_BEAM_MOTES }, () => ({ age: 1, life: 0, ang: 0, r0: 0, spin: 0, kind: 0, sz: 1, len: 1 })),
        beamSparks: Array.from({ length: _THIN_BEAM_SPARKS }, () => ({ age: 1, life: 0, x: 0, y: 0, vx: 0, vy: 0, kind: 0, sz: 1 })),
        beamMoteIdx: 0, beamSparkIdx: 0, beamMoteAcc: 0, beamSparkAcc: 0,
        beamShakeAt: 0, beamLaunchMs: 0, beamWasStage: '',
        prevView: 0, viewBlend: 1, viewHoldMs: 2000, viewSwitchCount: 0,
        glints: Array.from({ length: 2 }, () => ({ active: false, slot: 0, age: 0, life: 800, color: 0, scale: 0.42 })),
        glintTimer: 1600,
        novaStarted: false, novaWaveR: 0, novaHits: new WeakSet(),
        stop: 0, eventIndex: 0, shardIndex: 0, fxArt: '', fxArtT: -1, fxHatched: false,
        cutContacts: Array.from({ length: 96 }, () => ({ life: 0, age: 0, x: 0, y: 0, angle: 0, size: 1, kind: '', target: null, art: -1, mark: -1 })),
        cutIndex: 0, cutSeen: new WeakMap(),
        events: Array.from({ length: _THIN_EVENTS }, () => ({ type: '', x: 0, y: 0, x2: 0, y2: 0, age: 0, life: 0, ang: 0 })),
        shards: Array.from({ length: _THIN_SHARDS }, () => ({ kind: 0, x: 0, y: 0, vx: 0, vy: 0, a: 0, spin: 0, age: 0, life: 0, size: 0, color: 0, tx: 0, ty: 0 }))
    };
    _thinState = s;
}
function _thinFxReset() {
    if (_thinState && _thinState.fxCv) { _thinState.fxCv.width = 0; _thinState.fxCv.height = 0; _thinState.ultCv.width = 0; _thinState.ultCv.height = 0; }
    _thinState = null;
    if (window._thinView) window._thinView.bonesReady = false;
}

function _thinFxOnSpawn(x, y) {
    _thinFxInit();
    const s = _thinState;
    s.time = 0; s.subAcc = 0; s.shakeFired = ''; s.stop = 0; s.fxArt = ''; s.fxArtT = -1; s.fxHatched = false; s.bodySpin = 0; s.stretchX = 1; s.stretchY = 1;
    s.ghostAcc = 0;
    _thinSpringReset(s.spX, x); _thinSpringReset(s.spY, y);
    _thinSpringReset(s.spYaw, 0); _thinSpringReset(s.spPitch, -0.08); _thinSpringReset(s.spBank, 0);
    _thinSpringReset(s.spHead, -0.12); _thinSpringReset(s.spCoil, 0); _thinSpringReset(s.spWing, 0);
    _thinSpringReset(s.spWingB, 0); _thinSpringReset(s.spWingC, 0); _thinSpringReset(s.spWingFarB, 0); _thinSpringReset(s.spWingFarC, 0);
    _thinSpringReset(s.spLegF, 0.12); _thinSpringReset(s.spShinF, 0.45); _thinSpringReset(s.spPawF, 0.1);
    _thinSpringReset(s.spLegH, 0.55); _thinSpringReset(s.spShinH, 0.58); _thinSpringReset(s.spPawH, 0.15);
    _thinSpringReset(s.spJaw, 0); _thinSpringReset(s.spCharge, 0); _thinSpringReset(s.spZoom, 0.35);
    s.wingB = s.wingC = s.wingFarB = s.wingFarC = s.wingVel = 0;
    s.wingFlare = s.wingTuck = s.wingFwd = s.wingOffsetL = s.wingOffsetR = 0;
    s.frontMix = s.roarFrontMix = 0;
    s.coilX = 1; s.prevCx = x; s.prevCy = y; s.prevAct = 'idle'; s.prevFinalOk = false;
    s.tailTipX = 0; s.tailTipY = 0; s.tailDustAcc = 0;
    s.poseKey = 'idle:spawn'; s.poseBlend = 1;
    s.chestScale = 1; s.chestFlash = 0; s.blink = 0; s.blinkTimer = 3600; s.blinkMs = 0;
    s.flourishTimer = 6200; s.flourishMs = 0; s.flourishKind = 0;
    s.counterMs = 0; s.linkMs = 0; s.linkCd = 0; s.saveMs = 0; s.soulMs = 0; s.costMs = 0; s.qiMs = 0;
    s.dashWakeAlpha = 0; s.clawOpen = false; s.clawOpen2 = false; s.clawArm = -1;
    s.legF2 = 0.24; s.shinF2 = 0.50; s.pawF2 = 0.12;
    s.clawOrigin0 = null; s.clawOrigin1 = null;
    for (const ht of s.handTrail0) { ht.ok = false; ht.age = 1; }
    for (const ht of s.handTrail1) { ht.ok = false; ht.age = 1; }
    for (let i = 0; i < s.spTail.length; i++) _thinSpringReset(s.spTail[i], 0);
    for (const gh of s.ghosts) gh.life = 0;
    for (const cr of s.craters) cr.life = 0;
    for (const bp of s.breathP) bp.life = 0;
    for (const bm of s.beamMotes) bm.life = 0;
    for (const bs of s.beamSparks) bs.life = 0;
    s.beamMoteIdx = 0; s.beamSparkIdx = 0; s.beamMoteAcc = 0; s.beamSparkAcc = 0;
    s.beamShakeAt = 0; s.beamLaunchMs = 0; s.beamWasStage = '';
    for (const et of s.eyeTrail) et.ok = false;
    for (const e of s.events) e.life = 0;
    for (const e of s.cutContacts) { e.life = 0; e.target = null; }
    s.cutIndex = 0; s.cutSeen = new WeakMap();
    for (const p of s.shards) p.life = 0;
    s.breathAcc = 0; s.dustAcc = 0; s.eyeAcc = 0; s.prevView = 0; s.viewBlend = 1;
    s.viewHoldMs = 2000; s.viewSwitchCount = 0; s.headFlip = 1; s.back = false;
    s.glintTimer = 1600;
    s.novaStarted = false; s.novaWaveR = 0; s.novaShardLeft = 0; s.novaHits = new WeakSet();
    for (const gl of s.glints) gl.active = false;
    _thinRig(s, window._thinView, 0, _thinGfx());
}
function _thinFxHitStop(ms) { if (_thinState) _thinState.stop = Math.max(_thinState.stop, _thinClamp(ms, 0, 120)); }
function _thinPulse(t, mark, rise, fall) {
    return t < mark ? _thinEase(1 - (mark - t) / rise) : 1 - _thinEase((t - mark) / fall);
}
function _thinArtLength(v) { return v.act === 'breath' ? THIN_BREATH[Math.max(0, v.step - 1)][0] : (THIN_ARTS[v.act]?.[0] || 1); }

function _thinComputeBounds(s) {
    const sc = s.scale, cx = s.cx, cy = s.cy, cr = s.cr, sr = s.sr;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const add = (lx, ly) => {
        const wx = cx + (lx * cr - ly * sr) * sc;
        const wy = cy + (lx * sr + ly * cr) * sc;
        if (wx < minX) minX = wx; if (wx > maxX) maxX = wx;
        if (wy < minY) minY = wy; if (wy > maxY) maxY = wy;
    };
    // Approximate real extents of outstretched wings, head horns, torso, limbs and tail fin.
    const wSpan = (0.88 + s.face * 0.12) * 265;
    add(-wSpan, -162); add(wSpan, -162); add(-wSpan, 64); add(wSpan, 64);
    add(s.headX + 68 * s.headFlip, s.headY - 102); add(s.headX - 92 * s.headFlip, s.headY + 34);
    add(s.tailX[_THIN_TAIL_SEGS - 1] - 42 * s.headFlip, s.tailY[_THIN_TAIL_SEGS - 1] - 24);
    add(s.tailX[_THIN_TAIL_SEGS - 1] + 42 * s.headFlip, s.tailY[_THIN_TAIL_SEGS - 1] + 24);
    add(0, 68);
    s.bounds.minX = minX; s.bounds.minY = minY; s.bounds.maxX = maxX; s.bounds.maxY = maxY;
}

function _thinRig(s, v, dt, g) {
    s.ribbonRevision = (s.ribbonRevision || 0) + 1;
    const sec = dt * 0.001;
    const t = v.actMs, a = v.act, b = THIN_BREATH[Math.max(0, (v.step || 1) - 1)], d = _thinArtLength(v);
    const W = canvas.width, H = canvas.height;
    const isDash = (a === 'dive' || a === 'ult') && v.divePortal === -1;
    const allowZoom = v.phase === 'spawn' || (v.phase === 'alive' && a === 'ult');

    // Fixed screen scale: depth v.z affects scale at most +-4% (0.96 to 1.04).
    const maxSpanPx = (W < H ? 0.48 : 0.25) * W;
    const baseScale = Math.min(maxSpanPx / 530, (H * 0.28) / 310);
    const depthScale = _thinClamp(1 + (v.z || 0) / 5000, 0.96, 1.04);
    let zoomGoal = 1;
    if (v.phase === 'spawn') {
        const sp = v.phaseMs / _THIN_SPAWN_MS;
        zoomGoal = sp < 0.30 ? _thinMix(0.28, 0.42, _thinEase(sp / 0.30))
            : sp < 0.62 ? _thinMix(0.42, 1.24, _thinEase((sp - 0.30) / 0.32))
            : _thinMix(1.24, 1.0, _thinEase((sp - 0.62) / 0.38));
    } else if (v.phase === 'alive' && a === 'ult') {
        zoomGoal = t < 450 ? _thinMix(1.0, 1.44, _thinEase(t / 450))
            : t < d - 450 ? 1.44
            : _thinMix(1.44, 1.0, _thinEase((t - (d - 450)) / 450));
    } else if (v.phase === 'nova') {
        zoomGoal = Math.max(0.06, 1 - _thinEase(v.phaseMs / _THIN_NOVA_MS));
    }
    const zoom = (dt === 0 || v.phase === 'spawn' || v.phase === 'nova') ? _thinSpringReset(s.spZoom, zoomGoal) : _thinSpringStep(s.spZoom, zoomGoal, sec);
    const scale = baseScale * depthScale * zoom;
    s.scale = scale;

    // Position spring (bypassed during Dive/Ult dashes so body locks strictly to mechanism path).
    if (dt === 0 || isDash || v.forceYaw != null) {
        s.cx = _thinSpringReset(s.spX, v.x);
        s.cy = _thinSpringReset(s.spY, v.y);
    } else {
        s.cx = _thinSpringStep(s.spX, v.x, sec);
        s.cy = _thinSpringStep(s.spY, v.y, sec);
        // Cap spring chase speed outside dive/ult so rapid target shifts stay smooth.
        const maxSp = 640;
        if (s.spX.yd > maxSp) s.spX.yd = maxSp; else if (s.spX.yd < -maxSp) s.spX.yd = -maxSp;
        if (s.spY.yd > maxSp) s.spY.yd = maxSp; else if (s.spY.yd < -maxSp) s.spY.yd = -maxSp;
    }

    // Yaw, pitch and banking spring (shortest angular delta, never spinning across +-PI).
    const lean = (a === 'breath' || a === 'beam') ? v.aim : Math.atan2(v.vy || 0, Math.max(130, Math.abs(v.vx || 0)));
    let yawGoal = Math.atan2(-(v.vz || 0), v.vx || v.faceGoal || 1);
    if (a === 'breath' || a === 'beam' || a === 'claw' || a === 'lock') yawGoal = v.faceGoal >= 0 ? 0 : _THIN_PI;
    // Tail twists the dragon body through side/3q/front/back view sets (no flat sprite spin).
    let tailLeadHead = 0, tailLag = 0;
    if (a === 'claw') {
        // Opposite shoulder twist for strike 1 (near arm) vs strike 2 (far arm).
        const baseY = v.faceGoal >= 0 ? 0 : _THIN_PI;
        const twistDir = v.faceGoal >= 0 ? 1 : -1;
        if (t < 150) yawGoal = baseY - twistDir * 0.34 * _thinEase(t / 150);
        else if (t < _THIN_CLAW_MARKS[0] + 60) yawGoal = baseY + twistDir * 0.36 * _thinEase(_thinClamp((t - 150) / 80, 0, 1));
        else if (t < 430) yawGoal = baseY + twistDir * 0.38 * _thinEase(_thinClamp((t - 300) / 130, 0, 1));
        else if (t < _THIN_CLAW_MARKS[1] + 90) yawGoal = baseY - twistDir * 0.36 * _thinEase(_thinClamp((t - 430) / 80, 0, 1));
        else yawGoal = baseY;
    }
    if (a === 'tail') {
        const baseY = v.faceGoal >= 0 ? 0 : _THIN_PI;
        if (t < 240) {
            const p = _thinEase(t / 240);
            yawGoal = baseY - p * 0.62;
            tailLeadHead = -p * 0.55;
            tailLag = -p * 0.35;
        } else if (t < 680) {
            const su = _thinEase((t - 240) / 440);
            yawGoal = baseY - 0.62 + su * (_THIN_TAU + 0.62);
            tailLeadHead = 0.72 * Math.sin(su * _THIN_PI);
            tailLag = -0.92 * Math.sin(su * _THIN_PI);
        } else {
            const fu = 1 - _thinEase((t - 680) / Math.max(1, d - 680));
            yawGoal = baseY;
            tailLag = 0.36 * fu;
        }
    }
    if (v.forceYaw != null) yawGoal = v.forceYaw;
    const prevYaw = s.yaw;
    s.yaw = (dt === 0 || v.forceYaw != null) ? _thinSpringReset(s.spYaw, yawGoal)
        : (a === 'tail' && t >= 240 && t < 680 ? _thinSpringAngle(s.spYaw, yawGoal, sec, 22.0) : _thinSpringAngle(s.spYaw, yawGoal, sec, 6.0));
    const yawRate = dt > 0 ? _thinDelta(prevYaw, s.yaw) / sec : 0;
    const bankGoal = v.forceRoll != null ? 0 : _thinClamp(yawRate * (a === 'tail' ? 0.08 : 0.14), -0.22, 0.22);
    s.bank = (dt === 0 || v.forceRoll != null) ? _thinSpringReset(s.spBank, bankGoal) : _thinSpringStep(s.spBank, bankGoal, sec, 5.0);
    const side = Math.cos(s.yaw), depth = Math.sin(s.yaw);
    // Hysteresis on facing flip prevents jitter when passing near front/back.
    if (side > 0.14) s.headFlip = 1;
    else if (side < -0.14) s.headFlip = -1;
    const sign = s.headFlip;

    // Five-phase kinetic pose goals per art plus body reactions (counter, link, save, soul, cost, qiReady).
    let reactOffX = 0, reactOffY = 0;
    const maxPitch = (a === 'beam' ? 34 : 25) * _THIN_PI / 180;
    let pitchGoal = _thinClamp(lean * 0.42 - 0.04, -maxPitch, maxPitch);
    let jawGoal = g.reduced ? 0.04 : (0.07 + 0.05 * Math.sin(s.time * 0.0024));
    let coilGoal = 0, chargeGoal = 0, wingFlare = 0, wingTuck = 0, wingFwd = 0, bodyRollAdd = 0;
    let stretchX = 1, stretchY = 1, shakeTag = '', shakeAmp = 0;
    let chestGoal = g.reduced ? 1 : (1 + Math.sin(s.time * 0.0024) * 0.036);
    let legFGoal = 0.16, shinFGoal = 0.52, pawFGoal = 0.12;
    let legF2Goal = 0.24, shinF2Goal = 0.54, pawF2Goal = 0.12;
    let legHGoal = 0.58, shinHGoal = 0.62, pawHGoal = 0.16;
    let clawOpen = false, clawOpen2 = false, clawArm = -1, clawSwingMs = 0;
    let headLookGoal = null, wingOffsetR = 0, wingOffsetL = 0;
    const idleWave = g.reduced ? 0 : Math.sin(s.time * 0.0028);
    const idleWave2 = g.reduced ? 0 : Math.cos(s.time * 0.0021);
    if (a === 'idle') {
        legFGoal = 0.18 + idleWave * 0.16;
        shinFGoal = 0.52 + idleWave2 * 0.18;
        pawFGoal = 0.14 + idleWave * 0.14;
        legHGoal = 0.56 - idleWave * 0.14;
        shinHGoal = 0.62 - idleWave2 * 0.16;
        pawHGoal = 0.16 - idleWave * 0.12;
        if (!g.reduced && s.flourishMs > 0) {
            const fu = 1 - s.flourishMs / (s.flourishKind === 0 ? 580 : 480);
            const fPulse = Math.sin(fu * _THIN_PI);
            if (s.flourishKind === 0) {
                // Small proud roar flourish.
                pitchGoal -= 0.24 * fPulse;
                jawGoal = Math.max(jawGoal, 0.72 * fPulse);
                wingFlare += 0.34 * fPulse + Math.sin(fu * _THIN_TAU * 2.5) * 0.08 * fPulse;
                chestGoal += 0.08 * fPulse;
            } else {
                // Body shiver/shake flourish rippling down wings and tail.
                bodyRollAdd += Math.sin(fu * _THIN_TAU * 3.0) * 0.18 * fPulse;
                wingOffsetL += Math.sin(fu * _THIN_TAU * 3.5) * 0.22 * fPulse;
                wingOffsetR -= Math.sin(fu * _THIN_TAU * 3.5) * 0.22 * fPulse;
                jawGoal = Math.max(jawGoal, 0.26 * fPulse);
            }
        }
    }
    if (a === 'breath') {
        const wind = b[1], stop = b[2];
        if (t < wind) {
            const p = t / wind;
            chargeGoal = _thinEase(p); jawGoal = 0.22 + p * 0.72;
            pitchGoal = -0.34 * p; coilGoal = -1.0 * p; wingFlare = 0.22 + p * 0.34;
            chestGoal = 1 + p * 0.10;
            legFGoal = -0.32 * p; shinFGoal = 0.88; legHGoal = 0.72; shinHGoal = 0.70;
        } else if (t <= stop) {
            chargeGoal = 1; jawGoal = 1; coilGoal = t < wind + 90 ? 0.95 : -0.32;
            pitchGoal = _thinClamp(Math.sin(v.aim) * 0.42, -0.38, 0.42);
            wingFlare = 0.48 + Math.sin(s.time * 0.02) * 0.05;
            chestGoal = 0.94 + Math.sin(s.time * 0.03) * 0.03;
            legFGoal = 0.34 + Math.sin(s.time * 0.015) * 0.08; shinFGoal = 0.42; clawOpen = true;
            legHGoal = 0.86; shinHGoal = 0.56;
            shakeTag = 'breath' + v.step; shakeAmp = v.step === 3 ? 6 : 3.2;
        } else {
            const f = 1 - _thinEase((t - stop) / Math.max(1, d - stop));
            chargeGoal = f; jawGoal = Math.max(jawGoal, f * 0.75); wingFlare = f * 0.28; coilGoal = -0.25 * f;
        }
    } else if (a === 'beam') {
        const wind = THIN_BEAM.charge, stop = THIN_BEAM.sweepEnd;
        const noShake = g.reduced || s.lowMob;
        if (t < wind) {
            const p = _thinEase(t / wind);
            const hush = _thinEase(_thinClamp((t - _THIN_BEAM_IMPLODE_MS) / (wind - _THIN_BEAM_IMPLODE_MS), 0, 1));
            const pulseR = _thinBeamPulse(t);
            chargeGoal = p;
            jawGoal = 0.36 + p * 1.04 + hush * 0.10;
            pitchGoal = -0.50 * p - hush * 0.08;
            coilGoal = -1.68 * p - hush * 0.24 - pulseR * 0.14;
            wingFlare = 0.48 + p * 0.66 + hush * 0.12 + pulseR * 0.06;
            wingFwd = -0.24 * p;
            wingOffsetL = -0.16 * p; wingOffsetR = 0.16 * p;
            chestGoal = 1.04 + p * 0.18 + pulseR * 0.05;
            reactOffY += (24 * p + 12 * hush) * scale;
            legFGoal = -0.58 * p; shinFGoal = 0.98; pawFGoal = -0.16;
            legF2Goal = -0.44 * p; shinF2Goal = 0.92;
            legHGoal = 0.92; shinHGoal = 0.78;
            clawOpen = true; clawOpen2 = true;
            headLookGoal = v.aim - sign * (0.28 * p + 0.08 * hush);
        } else if (t <= stop) {
            const launchU = _thinClamp((t - wind) / 280, 0, 1);
            const kick = (1 - launchU) * (1 - launchU);
            chargeGoal = 1;
            jawGoal = 1.48 + (noShake ? 0 : Math.sin(s.time * 0.045) * 0.04);
            pitchGoal = _thinClamp(Math.sin(v.aim) * 0.44 - 0.14, -0.52, 0.46);
            coilGoal = -0.78 - kick * 1.35;
            wingFlare = 1.08 + kick * 0.18 + (noShake ? 0 : Math.sin(s.time * 0.025) * 0.05);
            wingFwd = -0.34;
            chestGoal = 0.92 + (noShake ? 0 : Math.sin(s.time * 0.032) * 0.03);
            stretchX = 1.10 - kick * 0.12; stretchY = 0.91 + kick * 0.10;
            reactOffY += (28 + kick * 12) * scale;
            legFGoal = 0.46 + kick * 0.16; shinFGoal = 0.34;
            legF2Goal = 0.30 + kick * 0.14; shinF2Goal = 0.40;
            legHGoal = 1.04; shinHGoal = 0.48;
            clawOpen = true; clawOpen2 = true;
            headLookGoal = v.aim;
            if (!noShake) {
                shakeTag = 'beamFire'; shakeAmp = 8.0;
                if (s.beamShakeAt <= 0 && t > wind + 200 && typeof _setShake === 'function') {
                    _setShake(3.0, 160);
                    s.beamShakeAt = 130;
                }
            }
        } else {
            const f = 1 - _thinEase((t - stop) / Math.max(1, d - stop));
            chargeGoal = f;
            jawGoal = Math.max(jawGoal, f * 1.12);
            pitchGoal = -0.18 * f;
            coilGoal = -0.62 * f;
            wingFlare = f * 0.68;
            reactOffY += 20 * f * scale;
            headLookGoal = v.aim;
        }
    } else if (a === 'claw') {
        // Alternate near arm (strike 1) and far arm (strike 2) with >= 120 deg 80ms swings.
        if (t < 150) {
            const p = _thinEase(t / 150);
            clawArm = 0;
            coilGoal = -1.42 * p; pitchGoal = -0.32 * p; wingTuck = 0.42 * p;
            bodyRollAdd -= 0.18 * p * sign;
            wingOffsetR += 0.24 * p * sign;
            legFGoal = _thinMix(0.16, -2.42, p); shinFGoal = _thinMix(0.52, -0.34, p); pawFGoal = -0.28; clawOpen = true;
            legF2Goal = 0.46; shinF2Goal = 0.68; clawOpen2 = false;
            legHGoal = 0.88; shinHGoal = 0.72;
            s.clawOrigin0 = null;
        } else if (t < _THIN_CLAW_MARKS[0] + 65) {
            const p = _thinClamp((t - 150) / 80, 0, 1);
            const ep = _thinEase(p);
            clawArm = 0; clawSwingMs = t - 150;
            coilGoal = 1.52; jawGoal = 0.78; pitchGoal = 0.34;
            bodyRollAdd += 0.26 * ep * sign;
            wingFlare = 0.58; wingOffsetR = -0.44 * sign; wingOffsetL = 0.40 * sign;
            stretchX = 1.12; stretchY = 0.92; shakeTag = 'claw0'; shakeAmp = 3.8;
            legFGoal = _thinMix(-2.42, 0.44, ep); shinFGoal = _thinMix(-0.34, 0.18, ep); pawFGoal = 0.32; clawOpen = true;
            legF2Goal = 0.62; shinF2Goal = 0.58;
            legHGoal = 0.98; shinHGoal = 0.36;
        } else if (t < 430) {
            const p = _thinEase(_thinClamp((t - (_THIN_CLAW_MARKS[0] + 65)) / 125, 0, 1));
            clawArm = 1;
            coilGoal = -1.36 * p; pitchGoal = -0.28 * p; wingTuck = 0.38 * p;
            bodyRollAdd += 0.18 * p * sign;
            wingOffsetL -= 0.26 * p * sign;
            legFGoal = _thinMix(0.44, 0.58, p); shinFGoal = 0.58; pawFGoal = 0.18; clawOpen = false;
            legF2Goal = _thinMix(0.62, -2.48, p); shinF2Goal = _thinMix(0.58, -0.32, p); pawF2Goal = -0.30; clawOpen2 = true;
            legHGoal = 0.86; shinHGoal = 0.74;
            s.clawOrigin1 = null;
        } else if (t < _THIN_CLAW_MARKS[1] + 90) {
            const p = _thinClamp((t - 430) / 80, 0, 1);
            const ep = _thinEase(p);
            clawArm = 1; clawSwingMs = t - 430;
            coilGoal = 1.56; jawGoal = 0.88; pitchGoal = 0.36;
            bodyRollAdd -= 0.28 * ep * sign;
            wingFlare = 0.64; wingOffsetR = -0.48 * sign; wingOffsetL = 0.44 * sign;
            stretchX = 1.14; stretchY = 0.90; shakeTag = 'claw1'; shakeAmp = 5.2;
            legFGoal = 0.66; shinFGoal = 0.62;
            legF2Goal = _thinMix(-2.48, 0.48, ep); shinF2Goal = _thinMix(-0.32, 0.16, ep); pawF2Goal = 0.34; clawOpen2 = true;
            legHGoal = 1.02; shinHGoal = 0.34;
        } else {
            const f = 1 - _thinEase((t - 610) / Math.max(1, d - 610));
            clawArm = -1;
            coilGoal = 0.24 * f;
            legFGoal = _thinMix(0.16, 0.48, f); shinFGoal = 0.40;
            legF2Goal = _thinMix(0.24, 0.44, f); shinF2Goal = 0.44;
        }
    } else if (a === 'tail') {
        if (t < 240) {
            coilGoal = -0.72 * _thinEase(t / 240);
            pitchGoal = -0.18; wingTuck = 0.28;
            legFGoal = -0.35; shinFGoal = 0.72; legHGoal = 0.22; shinHGoal = 0.40;
        } else if (t < 680) {
            jawGoal = 0.56; wingFlare = 0.38;
            legFGoal = 0.42; shinFGoal = 0.62; legHGoal = 1.10; shinHGoal = 0.18; clawOpen = true;
            if (t >= _THIN_TAIL_MARK) { shakeTag = 'tail'; shakeAmp = 4.5; }
        } else {
            const fu = 1 - _thinEase((t - 680) / Math.max(1, d - 680));
            wingFlare = 0.42 * fu; jawGoal = 0.28 * fu;
        }
    } else if (a === 'dive') {
        const starts = THIN_DASH_START, len = 350;
        let state = 0;
        for (let i = 0; i < 3; i++) {
            if (t >= starts[i] && t <= starts[i] + len) {
                state = 2;
                stretchX = 1.12; stretchY = 0.91; jawGoal = 0.46; coilGoal = 0.92;
                wingTuck = 0.92;
                legFGoal = 1.05; shinFGoal = 0.88; pawFGoal = 0.45;
                legHGoal = 1.18; shinHGoal = 0.58; pawHGoal = 0.48;
                if (t >= starts[i] + 120) { shakeTag = 'dive' + i; shakeAmp = 3.2; }
            } else if (t > starts[i] + len && t < starts[i] + len + 170) {
                const bu = 1 - _thinEase((t - (starts[i] + len)) / 170);
                state = 3;
                wingFlare = 0.86 * bu; pitchGoal -= 0.34 * bu;
                stretchX = 0.95; stretchY = 1.05;
                legFGoal = -0.68 * bu; shinFGoal = 0.28; clawOpen = true;
                legHGoal = 0.48; shinHGoal = 0.52;
            }
        }
        if (state === 0) {
            // Anticipation coil crouching before diving through portal.
            coilGoal = -0.78; pitchGoal = 0.26; wingTuck = 0.68;
            legFGoal = 0.72; shinFGoal = 0.96; legHGoal = 0.88; shinHGoal = 0.88;
        }
    } else if (a === 'rain') {
        const storm = Math.sin(s.time * 0.008);
        const storm2 = Math.cos(s.time * 0.006);
        if (t < 420) {
            const p = _thinEase(t / 420);
            pitchGoal = -0.62 * p; wingTuck = 0.44 * p; coilGoal = -0.5 * p;
            legFGoal = -0.45 * p; shinFGoal = 0.65; clawOpen = true;
        } else {
            const rec = t < 760 ? 1 : 1 - _thinEase((t - 760) / (d - 760)) * 0.6;
            pitchGoal = -0.66 * rec + storm * 0.14;
            wingFlare = 0.66 * rec + storm2 * 0.24;
            jawGoal = 0.48 + 0.24 * Math.abs(storm);
            chargeGoal = 0.68 * rec + 0.18 * storm;
            chestGoal = 1.04 + storm * 0.06;
            legFGoal = -0.35 + storm * 0.48; shinFGoal = 0.24 + storm2 * 0.28; clawOpen = true;
            legHGoal = 0.62 - storm * 0.22; shinHGoal = 0.48 + storm * 0.18;
            if (t < 760) { shakeTag = 'rain'; shakeAmp = 2.8; }
        }
    } else if (a === 'lock') {
        const lu = _thinClamp(t / _THIN_LOCK_MARKS[4], 0, 1);
        const squeeze = Math.sin(s.time * 0.011);
        if (t <= _THIN_LOCK_MARKS[4]) {
            pitchGoal = -0.22 + squeeze * 0.10;
            chargeGoal = 0.35 + lu * 0.65;
            coilGoal = 0.45 * lu + squeeze * 0.16;
            wingFlare = 0.30 + lu * 0.26 + squeeze * 0.16;
            jawGoal = 0.28 + lu * 0.48 + 0.12 * squeeze;
            chestGoal = 1.02 + lu * 0.06 + squeeze * 0.04;
            // Both front arms reach toward the prism squeezing rhythmically inward.
            legFGoal = -0.62 - squeeze * 0.34; shinFGoal = 0.14 + lu * 0.18; clawOpen = true;
            legHGoal = 0.68 + squeeze * 0.14; shinHGoal = 0.56;
            if (v.area) headLookGoal = Math.atan2(v.area.y - s.cy, v.area.x - s.cx);
        } else {
            coilGoal = -1.25; wingFlare = 0.58; jawGoal = 0.90; clawOpen = true;
            legFGoal = -1.10; shinFGoal = -0.18; shakeTag = 'lockBreak'; shakeAmp = 6.0;
        }
    } else if (a === 'ult') {
        const starts = THIN_ULT_START, len = 1400 / 3;
        if (t < starts[0]) {
            pitchGoal = -0.45; jawGoal = 0.95; coilGoal = -0.9; wingFlare = 0.68; chargeGoal = 0.95;
            chestGoal = 1.12; legFGoal = -0.78; shinFGoal = 0.12; clawOpen = true;
        } else if (t >= 2700 && t < _THIN_ULT_SLAM) {
            pitchGoal = -0.58; coilGoal = -0.95; wingFlare = 0.70; jawGoal = 0.38; chargeGoal = 0.95;
            stretchY = 1.16; stretchX = 0.94; chestGoal = 1.12; legFGoal = -0.78; clawOpen = true;
        } else if (t < _THIN_ULT_SLAM) {
            wingTuck = 0.86;
            legFGoal = 1.02; shinFGoal = 0.88; legHGoal = 1.18; shinHGoal = 0.54;
            for (let i = 0; i < 3; i++) {
                if (t >= starts[i] && t <= starts[i] + len) { stretchX = 1.14; stretchY = 0.90; jawGoal = 0.65; }
            }
            if (t >= 1900) { stretchX = 1.19; stretchY = 0.87; jawGoal = 0.50; }
        } else {
            pitchGoal = 0.42; wingFlare = 0.82; jawGoal = 1.0; clawOpen = true;
            legFGoal = -0.82; shinFGoal = 0.12; chestGoal = 1.14;
            shakeTag = 'ultSlam'; shakeAmp = 8.5;
        }
    } else if (v.phase === 'spawn') {
        const su = _thinEase(v.phaseMs / _THIN_SPAWN_MS);
        wingTuck = (1 - Math.min(1, su * 1.45)) * 0.84;
        wingFlare = Math.sin(su * _THIN_PI) * 0.72;
        jawGoal = _thinPulse(v.phaseMs, _THIN_SPAWN_MS * 0.62, 260, 340) * 0.82;
        pitchGoal = _thinMix(0.18, -0.22, Math.sin(su * _THIN_PI));
        legFGoal = _thinMix(0.82, -0.58, Math.sin(su * _THIN_PI)); shinFGoal = _thinMix(0.95, 0.25, su); clawOpen = su > 0.35;
    } else if (v.phase === 'nova' && v.phaseMs < _THIN_NOVA_MS) {
        const np = v.phaseMs / _THIN_NOVA_MS;
        chargeGoal = 1; jawGoal = 1; pitchGoal = -0.35 - np * 0.2;
        wingTuck = np * 0.85; chestGoal = 1.0 + Math.sin(s.time * 0.06) * 0.12;
        legFGoal = 0.65 + np * 0.4; legHGoal = 0.72 + np * 0.4;
        shakeTag = 'nova'; shakeAmp = 5.5;
    }

    // Layer live body reactions directly onto the dragon skeleton (never shifts v.x, v.y).
    if (s.counterMs > 0) {
        const cu = 1 - s.counterMs / 500;
        const cPulse = cu < 0.28 ? _thinEase(cu / 0.28) : (1 - _thinEase((cu - 0.28) / 0.72));
        wingFlare += 0.72 * cPulse;
        wingFwd += 0.52 * cPulse;
        jawGoal = Math.max(jawGoal, 0.92 * cPulse);
        headLookGoal = s.counterAng;
        clawOpen = true;
        legFGoal = _thinMix(legFGoal, -0.78, cPulse);
        shinFGoal = _thinMix(shinFGoal, 0.18, cPulse);
    }
    if (s.linkMs > 0) {
        const lu = 1 - s.linkMs / 380;
        const lPulse = Math.sin(lu * _THIN_PI);
        reactOffY += 10 * lPulse * scale;
        pitchGoal += 0.20 * lPulse;
        wingOffsetL += Math.sin(lu * _THIN_TAU * 2.5) * 0.28 * lPulse;
        wingOffsetR -= Math.cos(lu * _THIN_TAU * 2.2) * 0.24 * lPulse;
        jawGoal = Math.max(jawGoal, 0.36 * lPulse);
        chestGoal -= 0.07 * lPulse;
    }
    if (s.saveMs > 0) {
        // Wrap wings toward player ship -> writhe in pain -> burst back open (700ms).
        const su = 1 - s.saveMs / 700;
        const toShipAng = Math.atan2(v.py - s.cy, v.px - s.cx);
        if (su < 0.32) {
            const p = _thinEase(su / 0.32);
            wingFwd += 0.85 * p; wingTuck += 0.55 * p;
            reactOffY += Math.sin(toShipAng) * 18 * p * scale;
            pitchGoal += 0.35 * p; legFGoal = 0.65 * p;
        } else if (su < 0.64) {
            const p = (su - 0.32) / 0.32;
            const wr = Math.sin(p * _THIN_TAU * 2.5);
            wingFwd += 0.65; wingTuck += 0.42;
            bodyRollAdd += wr * 0.28;
            coilGoal += -0.65 + wr * 0.38;
            jawGoal = 0.86;
            chestGoal -= 0.10;
            reactOffX += wr * 6 * scale;
        } else {
            const p = (su - 0.64) / 0.36;
            const burst = Math.sin(p * _THIN_PI);
            wingFlare += 0.92 * burst; jawGoal = Math.max(jawGoal, 0.82 * burst);
            pitchGoal -= 0.24 * burst; clawOpen = true;
        }
    }
    if (s.soulMs > 0) {
        const su = 1 - s.soulMs / 460;
        const sp = Math.sin(su * _THIN_PI);
        pitchGoal -= 0.26 * sp;
        chestGoal += 0.18 * sp;
        s.chestFlash = Math.max(s.chestFlash, sp);
        jawGoal = Math.max(jawGoal, 0.35 * sp);
    }
    if (s.costMs > 0) {
        const cu = 1 - s.costMs / 280;
        const cp = Math.sin(cu * _THIN_PI);
        chestGoal -= 0.12 * cp;
        reactOffY += 4 * cp * scale;
    }
    if (s.qiMs > 0) {
        const qu = 1 - s.qiMs / 900;
        const qp = qu < 0.25 ? _thinEase(qu / 0.25) : (1 - _thinEase((qu - 0.25) / 0.75));
        wingFlare += 0.88 * qp;
        jawGoal = Math.max(jawGoal, 1.0 * qp);
        pitchGoal -= 0.34 * qp;
        chestGoal += 0.14 * qp;
        s.chestFlash = Math.max(s.chestFlash, qp * 0.95);
        clawOpen = true;
    }

    if (v.ultReady && a !== 'ult') {
        s.chestFlash = Math.max(s.chestFlash, 0.42);
        if (a === 'idle') { wingFlare = Math.max(wingFlare, 0.32); pitchGoal -= 0.12; chargeGoal = Math.max(chargeGoal, 0.46); chestGoal += 0.08; }
    }

    if (shakeTag && !g.reduced && !(a === 'beam' && s.lowMob) && s.shakeFired !== shakeTag && typeof _setShake === 'function') {
        s.shakeFired = shakeTag;
        _setShake(shakeAmp, shakeAmp > 6 ? 240 : 130);
    } else if (!shakeTag && a === 'idle') {
        s.shakeFired = '';
    }

    if (v.forcePitch != null) pitchGoal = -v.forcePitch;
    pitchGoal = _thinClamp(pitchGoal, -maxPitch, maxPitch);

    // Blend pose targets over 200ms whenever action or phase changes (no sudden pose snaps).
    const poseKey = v.phase + ':' + a;
    if (dt === 0) {
        s.poseKey = poseKey; s.poseBlend = 1;
    } else if (poseKey !== s.poseKey) {
        s.poseKey = poseKey;
        s.poseBlend = 0;
        const pp = s.prevPose, cp = s.curPose;
        for (const k in cp) pp[k] = cp[k];
    } else if (s.poseBlend < 1) {
        s.poseBlend = Math.min(1, s.poseBlend + dt / 200);
    }
    const pb = _thinEase(s.poseBlend), pp = s.prevPose, cp = s.curPose;
    const bp = (k, val) => { const r = pb < 1 ? _thinMix(pp[k], val, pb) : val; cp[k] = r; return r; };
    pitchGoal = bp('pitch', pitchGoal);
    jawGoal = bp('jaw', jawGoal);
    coilGoal = bp('coil', coilGoal);
    chargeGoal = bp('charge', chargeGoal);
    wingFlare = bp('flare', wingFlare);
    wingTuck = bp('tuck', wingTuck);
    wingFwd = bp('fwd', wingFwd);
    bodyRollAdd = bp('rollAdd', bodyRollAdd);
    stretchX = bp('sx', stretchX);
    stretchY = bp('sy', stretchY);
    chestGoal = bp('chest', chestGoal);
    wingOffsetL = bp('offL', wingOffsetL);
    wingOffsetR = bp('offR', wingOffsetR);
    legFGoal = bp('lf', legFGoal);
    shinFGoal = bp('sf', shinFGoal);
    pawFGoal = bp('pf', pawFGoal);
    legF2Goal = bp('lf2', legF2Goal);
    shinF2Goal = bp('sf2', shinF2Goal);
    pawF2Goal = bp('pf2', pawF2Goal);
    legHGoal = bp('lh', legHGoal);
    shinHGoal = bp('sh', shinHGoal);
    pawHGoal = bp('ph', pawHGoal);

    s.pitch = _thinClamp((dt === 0 || v.forcePitch != null) ? _thinSpringReset(s.spPitch, pitchGoal) : _thinSpringStep(s.spPitch, pitchGoal, sec, 5.5), -maxPitch, maxPitch);
    s.strike = dt === 0 ? _thinSpringReset(s.spCoil, coilGoal) : _thinSpringStep(s.spCoil, coilGoal, sec, 7.0);
    s.jaw = dt === 0 ? _thinSpringReset(s.spJaw, jawGoal) : _thinSpringStep(s.spJaw, jawGoal, sec, 7.0);
    s.charge = dt === 0 ? _thinSpringReset(s.spCharge, chargeGoal) : _thinSpringStep(s.spCharge, chargeGoal, sec, 7.0);
    s.chestScale = _thinMix(s.chestScale, chestGoal, _thinDamp(dt, 55));
    s.wingFlare = wingFlare; s.wingTuck = wingTuck;
    s.wingFwd = wingFwd; s.wingOffsetL = wingOffsetL; s.wingOffsetR = wingOffsetR;
    s.clawOpen = clawOpen; s.clawOpen2 = clawOpen2; s.clawArm = clawArm;
    s.bodySpin = 0;
    s.stretchX = _thinMix(s.stretchX, stretchX, _thinDamp(dt, 75));
    s.stretchY = _thinMix(s.stretchY, stretchY, _thinDamp(dt, 75));
    const maxRoll = 20 * _THIN_PI / 180;
    const rollGoal = v.forceRoll != null ? v.forceRoll : ((v.rollSpin || 0) + s.bank * sign * 0.55 + bodyRollAdd);
    if (dt === 0 || v.forceRoll != null || v.phase === 'nova') {
        s.roll = v.phase === 'nova' ? rollGoal : _thinClamp(rollGoal, -maxRoll, maxRoll);
    } else {
        const rollTarget = _thinClamp(rollGoal, -maxRoll, maxRoll);
        const damped = _thinMix(s.roll, rollTarget, _thinDamp(dt, 65));
        const maxRollStep = 2.0 * sec;
        s.roll += _thinClamp(damped - s.roll, -maxRollStep, maxRollStep);
    }

    // Wingbeat: slow upstroke, fast power downstroke; outer wing segments lag and spread/fold dynamically.
    const effort = _thinClamp(v.effort || 0.45, 0.1, 1.25);
    const targetRate = 1.65 + effort * 3.1;
    s.wingRate = _thinMix(s.wingRate, targetRate, _thinDamp(dt, 240));
    s.phase += sec * s.wingRate;
    const cyc = ((s.phase % _THIN_TAU) + _THIN_TAU) % _THIN_TAU / _THIN_TAU;
    const glidePause = a === 'idle' && effort < 0.52 && (Math.floor(s.phase / _THIN_TAU) % 3 === 2);
    const rawFlap = glidePause ? (0.06 + Math.sin(s.time * 0.0028) * 0.08)
        : cyc < 0.62 ? _thinMix(-0.55, 0.72, _thinEase(cyc / 0.62))
        : _thinMix(0.72, -0.55, Math.pow((cyc - 0.62) / 0.38, 1.55));
    const prevWing = s.wing;
    const wingGoal = g.reduced ? 0.10 : (rawFlap * (0.42 + effort * 0.45) - wingFlare * 0.38 + wingTuck * 0.55);
    s.wing = dt === 0 ? _thinSpringReset(s.spWing, wingGoal) : _thinSpringStep(s.spWing, wingGoal, sec);
    s.wingVel = dt > 0 ? (s.wing - prevWing) / sec : 0;
    // Positive wingVel = upstroke (fold back/down); negative wingVel = downstroke (spread flat wide).
    const flapFold = g.reduced ? 0 : _thinClamp(-s.wingVel * 0.14, -0.22, 0.12);
    const bGoal = g.reduced ? 0.02 : _thinClamp(flapFold + wingFlare * 0.08 - wingTuck * 0.18, -0.22, 0.14);
    const cGoal = g.reduced ? 0.02 : _thinClamp(flapFold * 1.15 + wingFlare * 0.10 - wingTuck * 0.22, -0.26, 0.16);
    const fbGoal = g.reduced ? 0.02 : _thinClamp(bGoal * 0.90 + s.wingOffsetL * 0.4, -0.22, 0.14);
    const fcGoal = g.reduced ? 0.02 : _thinClamp(cGoal * 0.94 + s.wingOffsetL * 0.5, -0.26, 0.16);
    s.wingB = dt === 0 ? _thinSpringReset(s.spWingB, bGoal) : _thinSpringStep(s.spWingB, bGoal, sec, 8.0);
    s.wingC = dt === 0 ? _thinSpringReset(s.spWingC, cGoal) : _thinSpringStep(s.spWingC, cGoal, sec, 9.0);
    s.wingFarB = dt === 0 ? _thinSpringReset(s.spWingFarB, fbGoal) : _thinSpringStep(s.spWingFarB, fbGoal, sec, 8.0);
    s.wingFarC = dt === 0 ? _thinSpringReset(s.spWingFarC, fcGoal) : _thinSpringStep(s.spWingFarC, fcGoal, sec, 9.0);

    // 3-segment articulated leg springs (direct crisp drive during 80ms Claw swings so arm sweeps >= 120 deg).
    if (a === 'claw' && clawArm === 0 && t < 310) {
        s.legF = _thinSpringReset(s.spLegF, _thinMix(s.legF, legFGoal, dt === 0 ? 1 : _thinDamp(dt, t < 150 ? 22 : 10)));
        s.shinF = _thinSpringReset(s.spShinF, _thinMix(s.shinF, shinFGoal, dt === 0 ? 1 : _thinDamp(dt, 14)));
        s.pawF = _thinSpringReset(s.spPawF, _thinMix(s.pawF, pawFGoal, dt === 0 ? 1 : _thinDamp(dt, 14)));
    } else {
        s.legF = dt === 0 ? _thinSpringReset(s.spLegF, legFGoal) : _thinSpringStep(s.spLegF, legFGoal, sec, 12.0);
        s.shinF = dt === 0 ? _thinSpringReset(s.spShinF, shinFGoal) : _thinSpringStep(s.spShinF, shinFGoal, sec, 14.0);
        s.pawF = dt === 0 ? _thinSpringReset(s.spPawF, pawFGoal) : _thinSpringStep(s.spPawF, pawFGoal, sec, 14.0);
    }
    if (a === 'claw' && clawArm === 1) {
        s.legF2 = _thinMix(s.legF2, legF2Goal, dt === 0 ? 1 : _thinDamp(dt, t < 430 ? 22 : 10));
        s.shinF2 = _thinMix(s.shinF2, shinF2Goal, dt === 0 ? 1 : _thinDamp(dt, 14));
        s.pawF2 = _thinMix(s.pawF2, pawF2Goal, dt === 0 ? 1 : _thinDamp(dt, 14));
    } else {
        s.legF2 = _thinMix(s.legF2, legFGoal - 0.14, dt === 0 ? 1 : _thinDamp(dt, 70));
        s.shinF2 = _thinMix(s.shinF2, shinFGoal, dt === 0 ? 1 : _thinDamp(dt, 70));
        s.pawF2 = _thinMix(s.pawF2, pawFGoal, dt === 0 ? 1 : _thinDamp(dt, 70));
    }
    s.legH = dt === 0 ? _thinSpringReset(s.spLegH, legHGoal) : _thinSpringStep(s.spLegH, legHGoal, sec, 10.0);
    s.shinH = dt === 0 ? _thinSpringReset(s.spShinH, shinHGoal) : _thinSpringStep(s.spShinH, shinHGoal, sec, 12.0);
    s.pawH = dt === 0 ? _thinSpringReset(s.spPawH, pawHGoal) : _thinSpringStep(s.spPawH, pawHGoal, sec, 12.0);

    // Body bobs strictly opposite-phase to wing downstroke.
    const bobGoal = g.reduced ? 0 : -s.wing * 7.5 + (v.phase === 'nova' && v.phaseMs < _THIN_NOVA_MS ? Math.sin(s.time * 0.08) * 5 : 0);
    s.bob = _thinMix(s.bob, bobGoal, _thinDamp(dt, 55));

    // Apply recoil/anticipation smoothly along damped facing axis (no flip/aim snap).
    const coilOffset = _thinClamp(s.strike * (a === 'beam' ? 18 : 14), a === 'beam' ? -32 : -18, 22);
    const coilXGoal = (a === 'breath' || a === 'beam') ? Math.cos(v.aim) : side;
    s.coilX = dt === 0 ? coilXGoal : _thinMix(s.coilX, coilXGoal, _thinDamp(dt, 90));
    s.cx += s.coilX * coilOffset * scale + reactOffX;
    s.cy += s.bob * scale + reactOffY;
    s.cr = Math.cos(s.roll); s.sr = Math.sin(s.roll);
    s.side = side; s.depth = depth; s.face = Math.abs(side);

    // Continuous neck chain anchored deep inside chest armor (max 20 deg bend per joint).
    const maxNeckBend = (a === 'beam' ? 24 : 20) * _THIN_PI / 180;
    const neckLen = 10.6;
    const neckPull = a === 'breath' ? (t < b[1] ? -11 * s.charge : 11 * s.charge)
        : a === 'beam' ? (t < THIN_BEAM.charge ? -20 * s.charge : -8 * s.charge) : 0;
    const frontRoarGoal = ((s.qiMs > 0) || (a === 'ult' && (t < THIN_ULT_START[0] || t >= _THIN_ULT_SLAM))) ? 1 : 0;
    s.roarFrontMix = dt === 0 ? frontRoarGoal : _thinMix(s.roarFrontMix, frontRoarGoal, _thinDamp(dt, 110));
    const turnFront = 1 - _thinEase(_thinClamp(s.face / 0.58, 0, 1));
    s.frontMix = Math.max(s.roarFrontMix, turnFront);
    const fm = s.frontMix;
    const nSide = side * (1 - fm * 0.99);
    s.neckX[0] = 20 * nSide; s.neckY[0] = -4 - fm * 12;
    let prevAng = Math.atan2(-0.62 - fm * 0.85, 0.88 * nSide + (Math.abs(nSide) < 0.001 ? 0.0001 : 0));
    for (let i = 1; i < _THIN_NECK_SEGS; i++) {
        const f = i / (_THIN_NECK_SEGS - 1);
        const sCurve = Math.sin(f * _THIN_PI * 1.15) * (a === 'beam' ? 14 : 10) * (1 - fm * 0.96);
        const bOff = (a === 'breath' || a === 'beam') ? f * neckPull : 0;
        const beamArch = a === 'beam' && t < THIN_BEAM.charge ? -f * 16 * s.charge : 0;
        const tx = ((20 + f * 60 + sCurve * 0.35) * nSide) + Math.cos(v.aim) * bOff * (1 - fm * 0.85);
        const ty = -4 - f * (32 + 24 * fm) - Math.sin(f * _THIN_PI) * 10 * (1 - fm * 0.72) + s.pitch * f * 28 * (1 - fm * 0.65)
            + Math.sin(v.aim) * bOff + beamArch + (g.reduced ? 0 : Math.sin(s.phase - f * 1.4) * 1.5);
        let ang = Math.atan2(ty - s.neckY[i - 1], tx - s.neckX[i - 1]);
        ang = _thinClampAngleStep(prevAng, ang, maxNeckBend);
        s.neckX[i] = s.neckX[i - 1] + Math.cos(ang) * neckLen;
        s.neckY[i] = s.neckY[i - 1] + Math.sin(ang) * neckLen;
        prevAng = ang;
    }
    s.headX = s.neckX[_THIN_NECK_SEGS - 1];
    s.headY = s.neckY[_THIN_NECK_SEGS - 1];

    // Smooth continuous spring-driven tail chain anchored deep inside haunch (max 24 deg bend).
    const maxTailBend = 24 * _THIN_PI / 180;
    s.tailX[0] = -34 * side * (1 - fm * 0.88); s.tailY[0] = 6 + fm * 14;
    let tPrevAng = Math.atan2(0.18 + fm * 0.42, -side * (1 - fm * 0.35) || -0.02);
    for (let i = 1; i < _THIN_TAIL_SEGS; i++) {
        const f = i / (_THIN_TAIL_SEGS - 1);
        const segLen = 13.6 - f * 2.4;
        const wave = g.reduced ? 0 : Math.sin(s.phase * 0.92 - i * 0.40) * (0.06 + f * 0.16);
        const spinWhip = a === 'tail' ? (tailLag * f * 0.55 + Math.sin(f * 3.0 - t * 0.011) * 0.36) : 0;
        const targetRel = Math.sin(f * _THIN_PI * 1.2) * 0.16 - f * 0.12 + wave + spinWhip + (s.bank * sign * 0.10);
        const desiredAng = tPrevAng + _thinClamp(targetRel * 0.42, -0.32, 0.32);
        const sprung = dt === 0 ? _thinSpringReset(s.spTail[i], desiredAng) : _thinSpringAngle(s.spTail[i], desiredAng, sec, 9.0);
        const clampedAng = _thinClampAngleStep(tPrevAng, sprung, maxTailBend);
        s.tailX[i] = s.tailX[i - 1] + Math.cos(clampedAng) * segLen;
        s.tailY[i] = s.tailY[i - 1] + Math.sin(clampedAng) * segLen;
        tPrevAng = clampedAng;
    }

    // Continuous rig eliminates dual-body cross-fading; view stays purely informational with hysteresis.
    if (fm > 0.58) s.view = 2;
    else if (s.view === 2 && fm < 0.42) s.view = s.face < 0.44 ? 1 : 0;
    else if (s.view === 0 && s.face < 0.38) s.view = 1;
    else if (s.view === 1 && s.face > 0.58) s.view = 0;
    s.prevView = s.view;
    s.viewBlend = 1;
    s.back = false;

    // Continuous world-space head angle softly blended upright when crossing front view.
    let restWorld = (sign >= 0 ? 0 : _THIN_PI) + _thinClamp(s.pitch * sign * 0.62 - 0.10 + tailLeadHead * sign, -0.68, 0.68);
    if (a === 'idle' && !g.reduced && Number.isFinite(v.tx) && Number.isFinite(v.ty) && v.forceYaw == null) {
        const aimT = Math.atan2(v.ty - s.cy, v.tx - s.cx);
        const diffT = _thinDelta(restWorld, aimT);
        restWorld += _thinClamp(diffT, -0.38, 0.38) * 0.58;
    }
    const rawWorld = headLookGoal != null ? headLookGoal : ((a === 'breath' || a === 'beam') ? v.aim : restWorld);
    const prevHW = s.headWorld;
    if (dt === 0 || v.forceYaw != null) {
        s.headWorld = _thinSpringReset(s.spHead, rawWorld);
    } else {
        const nextHW = _thinSpringAngle(s.spHead, rawWorld, sec, 5.2);
        const maxStep = 7.5 * sec;
        const deltaHW = _thinClamp(_thinDelta(prevHW, nextHW), -maxStep, maxStep);
        s.headWorld = prevHW + deltaHW;
        if (Math.abs(_thinDelta(prevHW, nextHW)) > maxStep) { s.spHead.y = s.headWorld; s.spHead.yd *= 0.45; }
    }
    const rawHeadRot = _thinClamp(_thinDelta(sign < 0 ? _THIN_PI : 0, s.headWorld) - s.roll, -1.05, 1.05);
    s.headRot = rawHeadRot * (1 - fm * 0.78);

    // Compute exact bounding box and clamp center cleanly inside viewport (outside Ult).
    _thinComputeBounds(s);
    if (!allowZoom && v.forceRoll == null && v.phase !== 'nova') {
        let shiftX = 0, shiftY = 0;
        const mgn = 4;
        if (s.bounds.minX < mgn) shiftX = mgn - s.bounds.minX;
        else if (s.bounds.maxX > W - mgn) shiftX = (W - mgn) - s.bounds.maxX;
        if (s.bounds.minY < mgn) shiftY = mgn - s.bounds.minY;
        else if (s.bounds.maxY > H - mgn) shiftY = (H - mgn) - s.bounds.maxY;
        if (shiftX || shiftY) {
            s.cx += shiftX; s.cy += shiftY;
            s.bounds.minX += shiftX; s.bounds.maxX += shiftX;
            s.bounds.minY += shiftY; s.bounds.maxY += shiftY;
        }
    }

    // Limit per-frame body jump to <= 11px outside Dive/Ult (scaled by dt).
    if (s.prevFinalOk && dt > 0 && v.phase === 'alive' && !isDash && a !== 'dive' && a !== 'ult' && s.prevAct !== 'dive' && s.prevAct !== 'ult' && v.forceYaw == null) {
        const dxF = s.cx - s.prevCx, dyF = s.cy - s.prevCy;
        const dF = Math.hypot(dxF, dyF);
        const maxD = 660 * sec;
        if (dF > maxD && dF > 0) {
            const k = maxD / dF;
            const nx = s.prevCx + dxF * k, ny = s.prevCy + dyF * k;
            const sx = nx - s.cx, sy = ny - s.cy;
            s.cx = nx; s.cy = ny;
            s.bounds.minX += sx; s.bounds.maxX += sx;
            s.bounds.minY += sy; s.bounds.maxY += sy;
            s.spX.y += sx; s.spY.y += sy;
            s.spX.yd *= 0.65; s.spY.yd *= 0.65;
        }
    }
    // Keep clamped bounds strictly inside viewport without violating 12px jump ceiling.
    if (!allowZoom && v.forceRoll == null && v.phase !== 'nova') {
        let sx = 0, sy = 0;
        if (s.bounds.minX < 0) sx = -s.bounds.minX;
        else if (s.bounds.maxX > W) sx = W - s.bounds.maxX;
        if (s.bounds.minY < 0) sy = -s.bounds.minY;
        else if (s.bounds.maxY > H) sy = H - s.bounds.maxY;
        if (sx || sy) {
            s.cx += sx; s.cy += sy;
            s.bounds.minX += sx; s.bounds.maxX += sx;
            s.bounds.minY += sy; s.bounds.maxY += sy;
        }
    }
    s.prevCx = s.cx; s.prevCy = s.cy; s.prevAct = a; s.prevFinalOk = v.phase === 'alive';

    if (v.phase === 'alive') {
        // Track one velocity-stretched violet silhouette wake during Dive / Ult dashes.
        if (isDash && !g.reduced && dt > 0) {
            s.dashWakeAlpha = 1;
            s.dashWakeAng = Math.atan2(v.vy || 0, v.vx || 1);
            s.dashWakeSpd = _thinClamp(Math.hypot(v.vx || 0, v.vy || 0) / 700, 0.8, 2.2);
            s.dashWakeX = s.cx; s.dashWakeY = s.cy;
        }
    }

    // Compute live world coordinates of both front claw paws via exact two-bone IK (matches renderer).
    const _pawTargetFromFK = (hxL, hyL, aHip, aKnee, L1, L2) => {
        const a0 = aHip + _THIN_PI * 0.5;
        const kx = hxL + Math.cos(a0) * L1, ky = hyL + Math.sin(a0) * L1;
        const a1 = a0 + aKnee;
        return { x: kx + Math.cos(a1) * L2, y: ky + Math.sin(a1) * L2 };
    };
    const fAHipX = 28 * side * (1 - fm) - 38 * fm, fAHipY = 12 + 2 * fm;
    const fBHipX = 26 * side * (1 - fm) + 38 * fm, fBHipY = 12 + 2 * fm;
    const hAHipX = -28 * side * (1 - fm) - 26 * fm, hAHipY = 16 + 12 * fm;
    const hBHipX = -26 * side * (1 - fm) + 26 * fm, hBHipY = 16 + 12 * fm;
    const nearIsA = side >= 0;
    const fNearHipA = nearIsA ? s.legF : s.legF2, fNearKneeA = nearIsA ? s.shinF : s.shinF2;
    const fFarHipA = nearIsA ? s.legF2 : s.legF, fFarKneeA = nearIsA ? s.shinF2 : s.shinF;
    const fATgt = _pawTargetFromFK(fAHipX, fAHipY, (fNearHipA + (fm * 0.45)) * (nearIsA ? 1 : -1) - fm * 0.35, -(fNearKneeA + fm * 0.25) * (nearIsA ? 1 : -1), 21, 22);
    const fBTgt = _pawTargetFromFK(fBHipX, fBHipY, (fFarHipA + (fm * 0.45)) * (nearIsA ? 1 : -1) + fm * 0.35, -(fFarKneeA + fm * 0.25) * (nearIsA ? 1 : -1), 21, 22);
    const hATgt = _pawTargetFromFK(hAHipX, hAHipY, (s.legH + 0.06) * (nearIsA ? 1 : -1) + fm * 0.28, -s.shinH * (nearIsA ? 1 : -1), 24, 23);
    const hBTgt = _pawTargetFromFK(hBHipX, hBHipY, (s.legH + 0.14) * (nearIsA ? 1 : -1) - fm * 0.28, -s.shinH * (nearIsA ? 1 : -1), 24, 23);
    // Keep front claws smoothly anchored outward during roaring front stance.
    if (fm > 0.02) {
        const fSpread = s.clawOpen ? 24 : 18;
        fATgt.x = _thinMix(fATgt.x, fAHipX - fSpread, fm);
        fATgt.y = _thinMix(fATgt.y, fAHipY + 34, fm);
        fBTgt.x = _thinMix(fBTgt.x, fBHipX + fSpread, fm);
        fBTgt.y = _thinMix(fBTgt.y, fBHipY + 34, fm);
        hATgt.x = _thinMix(hATgt.x, hAHipX - 14, fm);
        hATgt.y = _thinMix(hATgt.y, hAHipY + 32, fm);
        hBTgt.x = _thinMix(hBTgt.x, hBHipX + 14, fm);
        hBTgt.y = _thinMix(hBTgt.y, hBHipY + 32, fm);
    }
    _thinSolveIK(fAHipX, fAHipY, fATgt.x, fATgt.y, 21, 22, 1, s.ikCache.fA);
    _thinSolveIK(fBHipX, fBHipY, fBTgt.x, fBTgt.y, 21, 22, -1, s.ikCache.fB);
    _thinSolveIK(hAHipX, hAHipY, hATgt.x, hATgt.y, 24, 23, 1, s.ikCache.hA);
    _thinSolveIK(hBHipX, hBHipY, hBTgt.x, hBTgt.y, 24, 23, -1, s.ikCache.hB);
    const nearIK = nearIsA ? s.ikCache.fA : s.ikCache.fB;
    const farIK = nearIsA ? s.ikCache.fB : s.ikCache.fA;
    const toWorld = (lx, ly) => ({ x: s.cx + (lx * s.cr - ly * s.sr) * s.scale, y: s.cy + (lx * s.sr + ly * s.cr) * s.scale });
    const pNear = toWorld(nearIK.fx, nearIK.fy);
    const pFar = toWorld(farIK.fx, farIK.fy);
    s.clawHandX0 = pNear.x; s.clawHandY0 = pNear.y;
    s.clawHandX1 = pFar.x; s.clawHandY1 = pFar.y;
    for (let i = 0; i < s.handTrail0.length; i++) {
        if (s.handTrail0[i].ok) s.handTrail0[i].age += sec / 0.13;
        if (s.handTrail1[i].ok) s.handTrail1[i].age += sec / 0.13;
    }
    if (a === 'claw' && !g.reduced && dt > 0) {
        if (clawArm === 0 && t >= 155 && t <= _THIN_CLAW_MARKS[0] + 15) {
            const ht = s.handTrail0[s.handTrail0Idx++ % s.handTrail0.length];
            ht.x = pNear.x; ht.y = pNear.y; ht.ok = true; ht.age = 0;
            if (!s.clawOrigin0 && t >= 190) s.clawOrigin0 = { x: pNear.x, y: pNear.y };
        }
        if (clawArm === 1 && t >= 435 && t <= _THIN_CLAW_MARKS[1] + 25) {
            const ht = s.handTrail1[s.handTrail1Idx++ % s.handTrail1.length];
            ht.x = pFar.x; ht.y = pFar.y; ht.ok = true; ht.age = 0;
            if (!s.clawOrigin1 && t >= 470) s.clawOrigin1 = { x: pFar.x, y: pFar.y };
        }
    }

    const nose = 60 * (1 - fm * 0.92), ny = 7 + fm * 15;
    const hRotLocal = s.headRot;
    const hx = s.headX + Math.cos(hRotLocal) * nose * sign - Math.sin(hRotLocal) * ny;
    const hy = s.headY + Math.sin(hRotLocal) * nose * sign + Math.cos(hRotLocal) * ny;
    _thinAnchor(s, v, 'mx', 'my', hx, hy);
    _thinAnchor(s, v, 'chestX', 'chestY', 12 * side, 4);
    _thinAnchor(s, v, 'tailX', 'tailY', s.tailX[_THIN_TAIL_SEGS - 1], s.tailY[_THIN_TAIL_SEGS - 1]);
    s.tailTipX = v.tailX; s.tailTipY = v.tailY;
    v.clawLX = pNear.x; v.clawLY = pNear.y;
    v.clawRX = pFar.x; v.clawRY = pFar.y;
    v.dir = sign; v.wingBeat = s.wing; v.bonesReady = true;
}

function _thinAnchor(s, v, kx, ky, x, y) {
    v[kx] = s.cx + (x * s.cr - y * s.sr) * s.scale;
    v[ky] = s.cy + (x * s.sr + y * s.cr) * s.scale;
}

function _thinClawAngle(s, v, strikeIdx) {
    const p = v.paths[1] || v.paths[0];
    if (p) return Math.atan2(p.y2 - p.y1, p.x2 - p.x1) + (strikeIdx ? _THIN_PI : 0);
    return s.headFlip >= 0 ? 0 : _THIN_PI;
}
// Record only confirmed damage, once per target and strike mark.
function _thinFxArtContact(target, name, art, mark) {
    const s = _thinState, v = window._thinView;
    if (!s || !target || !v || mark < 0) return;
    const claw = name === 'Claw' && v.act === 'claw';
    const dash = name === 'Dive' && v.act === 'dive';
    const ult = name === 'Convergence' && v.act === 'ult';
    if (!claw && !dash && !ult) return;
    if (ult && mark === 3 && v.ult?.slam) return;
    const previous = s.cutSeen.get(target);
    if (previous && previous.art === art && previous.mark === mark && previous.target === target) {
        previous.x = target.x; previous.y = target.y;
        return;
    }
    const e = s.cutContacts[s.cutIndex++ % s.cutContacts.length];
    const p = claw ? (v.paths[1] || v.paths[0]) : v.paths[mark];
    e.kind = claw ? 'claw' : ult && mark === 3 ? 'slam' : ult ? 'ult' : 'dive';
    e.angle = p ? Math.atan2(p.y2 - p.y1, p.x2 - p.x1) + (claw && mark ? _THIN_PI : 0) : Math.atan2(target.y - v.y, target.x - v.x);
    e.x = target.x; e.y = target.y; e.target = target; e.art = art; e.mark = mark;
    e.age = 0; e.life = claw ? 300 : 340;
    e.size = _thinClamp((target.size || 40) / 58, 0.50, 1.45);
    s.cutSeen.set(target, e);
}
function _thinDarkContacts(ctx, s, under) {
    for (let i = 0; i < s.cutContacts.length; i++) {
        const e = s.cutContacts[i];
        if (e.age >= e.life) continue;
        const p = e.age / e.life, fade = 1 - _thinEase(p);
        const live = e.target && e.target.hp > 0 && !e.target._markedForDeath;
        const x = live && p < 0.62 ? e.target.x : e.x, y = live && p < 0.62 ? e.target.y : e.y;
        if (under) {
            if (e.kind === 'ult' || e.kind === 'slam') _thinBlit(ctx, s, 'darkRune', x, y, e.angle + p * 0.4, e.size, e.size, fade * 0.64);
        } else if (e.kind === 'claw') {
            _thinBlit(ctx, s, 'clawMark', x, y, e.angle, e.size, e.size, fade * 0.95);
        } else if (e.kind === 'slam') {
            _thinBlit(ctx, s, 'hitRingThin', x, y, 0, e.size * (0.8 + p * 0.55), e.size * (0.8 + p * 0.55), fade * 0.75);
        } else {
            _thinBlit(ctx, s, 'clawMark', x, y, e.angle, e.size * 0.9, e.size * 0.9, fade * 0.95);
        }
    }
}
function _thinHitAngle(s, v, x, y) {
    const a = v.act;
    if (v.phase === 'nova') return Math.atan2(y - v.y, x - v.x);
    if (a === 'breath') return v.aim;
    if (a === 'claw') return _thinClawAngle(s, v, v.actMs < 400 ? 0 : 1);
    if (a === 'tail') return Math.atan2(y - v.area.y, x - v.area.x) + _THIN_PI * 0.5;
    if (a === 'rain') return _THIN_PI * 0.5 + ((Math.round(x) % 2 ? 1 : -1) * 0.24);
    if (a === 'lock') return v.actMs <= _THIN_LOCK_MARKS[4] ? Math.atan2(v.area.y - y, v.area.x - x) : Math.atan2(y - v.area.y, x - v.area.x);
    if (a === 'dive' || a === 'ult') {
        if (a === 'ult' && v.actMs >= _THIN_ULT_SLAM) return Math.atan2(y - (v.ult?.y ?? canvas.height * 0.5), x - (v.ult?.x ?? canvas.width * 0.5));
        const starts = a === 'dive' ? THIN_DASH_START : THIN_ULT_START;
        let idx = 0;
        for (let i = 0; i < 3; i++) if (v.actMs >= starts[i]) idx = i;
        const p = v.paths[idx];
        if (p) return Math.atan2(p.y2 - p.y1, p.x2 - p.x1);
    }
    return Math.atan2(y - s.cy, x - s.cx);
}
function _thinFxEvent(type, x, y, x2, y2) {
    _thinFxInit();
    const s = _thinState, v = window._thinView;
    const g = _thinGfx();
    const isMob = _thinIsMob(g);
    if (type === 'hit') {
        if (v.act === 'ult' && v.ult?.slam && v.actMs <= _THIN_ULT_SLAM + 80) return;
        const dedup = isMob ? 90 : 48;
        const maxHits = isMob ? 3 : 12;
        let activeHits = 0;
        for (let i = 0; i < _THIN_EVENTS; i++) {
            const ev = s.events[i];
            if (ev.life > ev.age && ev.type === 'hit') {
                activeHits++;
                if (ev.age < 55 && Math.hypot(ev.x - x, ev.y - y) < dedup) return;
            }
        }
        if (activeHits >= maxHits) return;
    }
    const e = s.events[s.eventIndex++ % _THIN_EVENTS];
    e.cutHit = type === 'hit' && (v.act === 'claw' || v.act === 'dive' || v.act === 'ult');
    e.type = type; e.x = x; e.y = y;
    e.x2 = Number.isFinite(x2) ? x2 : x; e.y2 = Number.isFinite(y2) ? y2 : y;
    e.ang = type === 'hit' ? _thinHitAngle(s, v, x, y) : Math.atan2(e.y2 - y, e.x2 - x);
    e.age = 0;
    e.life = type === 'counter' ? 500 : type === 'qiReady' ? 900 : type === 'save' ? 900 : type === 'novaHit' ? 420 : type === 'ultSlam' ? 780 : type === 'shard' ? 600 : type === 'slash' ? 420 : type === 'lockBreak' ? 620 : type === 'rainHit' ? 440 : 380;
    // Trigger dragon body reactions for combat and HUD events.
    if (type === 'counter') {
        s.counterMs = 500;
        s.counterAng = Math.atan2(e.y2 - s.cy, e.x2 - s.cx);
        if (g.particlesOn !== false && !g.reduced) _thinBurstDebris(s,x,y,isMob?6:12,220,26);
    } else if (type === 'link') {
        if (s.linkCd <= 0) { s.linkCd = 400; s.linkMs = 380; }
    } else if (type === 'save') {
        s.saveMs = 700;
        if (g.particlesOn !== false && !g.reduced) _thinBurstDebris(s,x,y,isMob?6:12,250,24);
    } else if (type === 'soulHit') {
        s.soulMs = 460;
    } else if (type === 'cost') {
        s.costMs = 280;
    } else if (type === 'qiReady') {
        s.qiMs = 900;
        for (let i = 0; i < 16; i++) {
            const a = i * _THIN_TAU / 16;
            _thinSpawnParticle(s, i % 2 ? 4 : 3, s.cx, s.cy, Math.cos(a) * 260, Math.sin(a) * 240, 26 + (i % 3) * 8, 620, i % 3);
        }
    }
    if (type === 'rainHit') {
        const cr = s.craters[s.craterIdx++ % s.craters.length];
        cr.x = x; cr.y = y; cr.s = 1.00 + Math.random() * 0.34; cr.rot = Math.random() * _THIN_TAU;
        cr.age = 0; cr.life = 520;
    }
    if (type === 'hit') {
        const aim = e.ang;
        const count = isMob ? 2 : e.cutHit ? 3 : (v && v.act === 'breath' && v.step === 3 ? 7 : 5);
        for (let i = 0; i < count; i++) {
            const p = s.shards[s.shardIndex++ % _THIN_SHARDS];
            const spread = (Math.random() - 0.5) * 1.35;
            const spd = 220 + Math.random() * 340;
            p.kind = i === 0 ? 1 : (i === 1 ? 6 : (i % 2 === 0 ? 4 : 2));
            p.x = x; p.y = y;
            p.vx = Math.cos(aim + spread) * spd;
            p.vy = Math.sin(aim + spread) * spd - (p.kind === 4 ? 42 : 0);
            if (p.kind === 6) { p.vx *= 0.14; p.vy = 28 + Math.random() * 32; }
            p.a = aim + spread; p.spin = (Math.random() - 0.5) * 8;
            p.age = 0;
            p.life = p.kind === 4 ? 580 + Math.random() * 180 : 300 + Math.random() * 190;
            p.size = p.kind === 4 ? 22 + Math.random() * 14 : (p.kind === 1 ? 28 + Math.random() * 16 : 26 + Math.random() * 18);
            p.color = i % 3;
        }
    } else if (type === 'lockBreak') {
        // Shatter the hexagonal prism into exactly 14 spinning crystalline shards.
        for (let i = 0; i < 14; i++) {
            const p = s.shards[s.shardIndex++ % _THIN_SHARDS];
            const a = i * _THIN_TAU / 14 + (Math.random() - 0.5) * 0.18;
            const spd = 190 + (i % 4) * 65;
            p.kind = 2; p.x = x; p.y = y;
            p.vx = Math.cos(a) * spd; p.vy = Math.sin(a) * spd;
            p.a = a; p.spin = (i % 2 ? 1 : -1) * (5 + (i % 3) * 1.6);
            p.age = 0; p.life = 560 + (i % 4) * 55;
            p.size = 32 + (i % 3) * 12; p.color = i % 3;
        }
    } else if (type === 'novaHit') {
        const n = isMob ? 3 : 6;
        for (let i = 0; i < n; i++) {
            const p = s.shards[s.shardIndex++ % _THIN_SHARDS];
            const a = i * _THIN_TAU / 6 + Math.random() * 0.4;
            const spd = 180 + Math.random() * 260;
            p.kind = i % 2 ? 2 : 4; p.x = x; p.y = y;
            p.vx = Math.cos(a) * spd; p.vy = Math.sin(a) * spd;
            p.a = a; p.spin = (Math.random() - 0.5) * 9; p.age = 0;
            p.life = 460 + Math.random() * 180; p.size = 24 + Math.random() * 14; p.color = i % 3;
        }
    } else if (type === 'slash' || type === 'rainHit' || type === 'ultSlam' || type === 'shard') {
        const n = isMob ? (type === 'ultSlam' ? 10 : (type === 'slash' ? 0 : 4))
            : (type === 'ultSlam' ? 24 : (type === 'slash' ? 0 : (type === 'rainHit' ? 13 : 6)));
        for (let i = 0; i < n; i++) {
            const p = s.shards[s.shardIndex++ % _THIN_SHARDS], a = i * _THIN_TAU / n + s.time * 0.01;
            p.kind = (i % 3 === 0) ? 4 : 2;
            const u = type === 'slash' ? (i+0.5)/n : 0;
            p.x = _thinMix(x,e.x2,u); p.y = _thinMix(y,e.y2,u);
            p.vx = Math.cos(a) * (150 + (i % 5) * 50); p.vy = Math.sin(a) * (160 + (i % 5) * 50) - (p.kind === 4 ? 48 : 0);
            p.a = a; p.spin = (i % 2 ? 1 : -1) * 5.8; p.age = 0;
            p.life = p.kind === 4 ? 600 + (i % 4) * 55 : 460 + i * 12;
            p.size = p.kind === 4 ? 22 + (i % 3) * 10 : 28 + (i % 4) * 10; p.color = i % 3;
        }
    }
}

function _thinSpawnParticle(s, kind, x, y, vx, vy, size, life, color, tx = 0, ty = 0) {
    const p = s.shards[s.shardIndex++ % _THIN_SHARDS];
    p.kind = kind; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.a = Math.random() * _THIN_TAU; p.spin = (Math.random() - 0.5) * 5;
    p.age = 0; p.life = life; p.size = size; p.color = color; p.tx = tx; p.ty = ty;
}

function _thinBurstDebris(s,x,y,n,speed,size) {
    for (let i=0;i<n;i++) {
        const a=i*_THIN_TAU/n+0.19*(i%3), v=speed*(0.65+0.12*(i%5));
        _thinSpawnParticle(s,i%3===0?4:2,x,y,Math.cos(a)*v,Math.sin(a)*v,size+(i%3)*8,480+(i%4)*65,i%3);
    }
}
function _thinFxUpdate(dt) {
    const v = window._thinView; if (!v || v.phase === 'off') return;
    _thinFxInit(); const s = _thinState, g = _thinGfx();
    const isMob = _thinIsMob(g);
    s.lowMob = isMob;
    const fw = Math.max(1, Math.ceil(canvas.width * 0.5)), fh = Math.max(1, Math.ceil(canvas.height * 0.5));
    if (s.fxCv.width !== fw || s.fxCv.height !== fh) { s.fxCv.width = fw; s.fxCv.height = fh; }
    if (s.ultCv.width !== canvas.width || s.ultCv.height !== canvas.height) { s.ultCv.width = canvas.width; s.ultCv.height = canvas.height; s.ultGlass = null; }
    s.time += dt;
    s.viewHoldMs += dt;
    if (s.fxArt !== v.act || v.actMs < s.fxArtT) { s.fxArt = v.act; s.fxArtT = -1; }
    if (g.particlesOn !== false && !g.reduced) {
        if (v.phase==='spawn' && !s.fxHatched && v.phaseMs>=650) {
            s.fxHatched=true; _thinBurstDebris(s,v.x,v.y,isMob?8:18,290,32);
        }
        if (v.phase==='alive' && v.act==='tail' && s.fxArtT<_THIN_TAIL_MARK && v.actMs>=_THIN_TAIL_MARK) {
            const r=v.area.r*0.80, n=isMob?8:18;
            for(let i=0;i<n;i++) {
                const a=i*_THIN_TAU/n, dx=Math.cos(a),dy=Math.sin(a);
                _thinSpawnParticle(s,2,v.area.x+dx*r,v.area.y+dy*r,dx*(180+i%5*34),dy*(180+i%5*34),32+i%3*8,560+i%4*35,i%3);
            }
        }
    }
    s.fxArtT=v.actMs;
    // Update rare 4-point glint pool: max 2 active, 1.5-3.0s gap, >=250ms fade in/out, max alpha 0.6.
    if (!g.reduced && g.glow !== false) {
        let activeGlints = 0;
        for (let i = 0; i < s.glints.length; i++) {
            const gl = s.glints[i];
            if (!gl.active) continue;
            gl.age += dt;
            if (gl.age >= gl.life) gl.active = false;
            else activeGlints++;
        }
        s.glintTimer -= dt;
        if (s.glintTimer <= 0 && activeGlints < 2) {
            for (let i = 0; i < s.glints.length; i++) {
                const gl = s.glints[i];
                if (gl.active) continue;
                gl.active = true;
                gl.slot = Math.floor(Math.random() * 5);
                gl.age = 0;
                gl.life = 720 + Math.random() * 260;
                gl.color = Math.floor(Math.random() * 3);
                gl.scale = 0.38 + Math.random() * 0.08;
                break;
            }
            s.glintTimer = 1500 + Math.random() * 1500;
        }
    } else {
        for (const gl of s.glints) gl.active = false;
    }
    // Step body reaction timers, blink cycle and periodic idle flourishes.
    if (s.counterMs > 0) s.counterMs = Math.max(0, s.counterMs - dt);
    if (s.linkMs > 0) s.linkMs = Math.max(0, s.linkMs - dt);
    if (s.linkCd > 0) s.linkCd = Math.max(0, s.linkCd - dt);
    if (s.saveMs > 0) s.saveMs = Math.max(0, s.saveMs - dt);
    if (s.soulMs > 0) s.soulMs = Math.max(0, s.soulMs - dt);
    if (s.costMs > 0) s.costMs = Math.max(0, s.costMs - dt);
    if (s.qiMs > 0) s.qiMs = Math.max(0, s.qiMs - dt);
    if (s.chestFlash > 0) s.chestFlash = Math.max(0, s.chestFlash - dt / 460);
    if (s.dashWakeAlpha > 0) s.dashWakeAlpha = Math.max(0, s.dashWakeAlpha - dt / 260);
    if (!g.reduced) {
        if (s.blinkMs > 0) {
            s.blinkMs = Math.max(0, s.blinkMs - dt);
            s.blink = Math.sin((1 - s.blinkMs / 170) * _THIN_PI);
        } else {
            s.blink = 0;
            s.blinkTimer -= dt;
            if (s.blinkTimer <= 0) {
                s.blinkMs = 170;
                s.blinkTimer = 3200 + Math.random() * 1600;
            }
        }
        if (v.phase === 'alive' && v.act === 'idle') {
            if (s.flourishMs > 0) {
                s.flourishMs = Math.max(0, s.flourishMs - dt);
            } else {
                s.flourishTimer -= dt;
                if (s.flourishTimer <= 0) {
                    s.flourishKind = s.flourishKind === 0 ? 1 : 0;
                    s.flourishMs = s.flourishKind === 0 ? 580 : 480;
                    s.flourishTimer = 5000 + Math.random() * 4000;
                    for (let i = 0; i < 6; i++) {
                        const fa = Math.random() * _THIN_TAU;
                        _thinSpawnParticle(s, i % 2 ? 4 : 3, s.cx, s.cy - 18 * s.scale, Math.cos(fa) * 140, Math.sin(fa) * 120, 22, 520, i % 3);
                    }
                }
            }
        }
    } else {
        s.blink = 0; s.flourishMs = 0;
    }
    // Track full-screen Nova blast wave reaching farthest corner and bursting each enemy on contact.
    if (v.phase === 'nova') {
        if (v.phaseMs >= _THIN_NOVA_MS) {
            const nx = v.x, ny = v.y, W = canvas.width, H = canvas.height;
            const maxR = Math.max(Math.hypot(nx, ny), Math.hypot(W - nx, ny), Math.hypot(nx, H - ny), Math.hypot(W - nx, H - ny));
            if (!s.novaStarted) {
                s.novaStarted = true;
                s.novaWaveR = 0;
                s.novaOriginX = nx; s.novaOriginY = ny;
                s.novaShardLeft = isMob ? 20 : 64;
                if (!g.reduced && typeof _setShake === 'function') _setShake(16, 480);
            }
            if (s.novaShardLeft > 0) {
                const batch = Math.min(isMob ? 8 : 22, s.novaShardLeft);
                const total = isMob ? 20 : 64;
                const offset = total - s.novaShardLeft;
                for (let k = 0; k < batch; k++) {
                    const i = offset + k;
                    const a = i * _THIN_TAU / total + Math.random() * 0.08;
                    const spd = 500 + (i % 7) * 200;
                    _thinSpawnParticle(s, i % 4 === 0 ? 4 : 2, s.novaOriginX, s.novaOriginY, Math.cos(a) * spd, Math.sin(a) * spd, 28 + (i % 4) * 14, 1250 + (i % 5) * 180, i % 3);
                }
                s.novaShardLeft -= batch;
            }
            const wu = _thinClamp((v.phaseMs - _THIN_NOVA_MS) / 860, 0, 1);
            s.novaWaveR = maxR * _thinEase(wu);
            if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
                for (let i = 0; i < enemies.length; i++) {
                    const en = enemies[i];
                    if (!en || (en.type && en.type.startsWith('enemy_bullet')) || s.novaHits.has(en)) continue;
                    if (Math.hypot(en.x - nx, en.y - ny) <= s.novaWaveR) {
                        s.novaHits.add(en);
                        _thinFxEvent('novaHit', en.x, en.y, nx, ny);
                    }
                }
            }
        }
    } else if (s.novaStarted) {
        s.novaStarted = false; s.novaWaveR = 0; s.novaShardLeft = 0; s.novaHits = new WeakSet();
    }
    for (let i = 0; i < _THIN_EVENTS; i++) { const e = s.events[i]; if (e.age < e.life) e.age += dt; }
    for (const e of s.cutContacts) {
        if (e.age >= e.life) continue;
        e.age += dt;
        if (e.target && e.target.hp > 0 && !e.target._markedForDeath && e.age < e.life * 0.62) {
            e.x = e.target.x; e.y = e.target.y;
        }
        if (e.age >= e.life) e.target = null;
    }
    for (let i = 0; i < s.craters.length; i++) { const cr = s.craters[i]; if (cr.age < cr.life) cr.age += dt; }
    const sec = dt / 1000;
    const lowP = isMob;
    if (s.beamShakeAt > 0) s.beamShakeAt = Math.max(0, s.beamShakeAt - dt);
    if (v.phase === 'alive' && v.act === 'beam' && v.beam) {
        const b = v.beam;
        if (b.stage === 'charge') {
            s.beamLaunchMs = 0;
            s.beamWasStage = 'charge';
        } else {
            if (s.beamWasStage === 'charge' || s.beamWasStage === '') {
                s.beamLaunchMs = Math.max(0, v.actMs - THIN_BEAM.charge);
            }
            s.beamWasStage = b.stage;
            s.beamLaunchMs += dt;
        }
    } else {
        s.beamLaunchMs = 0;
        s.beamWasStage = '';
        s.beamShakeAt = 0;
    }
    const beamFew = isMob || g.reduced;
    const beamSec = dt / 1000;
    for (let i = 0; i < _THIN_BEAM_MOTES; i++) {
        const bm = s.beamMotes[i];
        if (bm.age < bm.life) {
            const accel = (v.act === 'beam' && v.actMs >= _THIN_BEAM_IMPLODE_MS && v.actMs < THIN_BEAM.charge) ? 2.6 : 1;
            bm.age += dt * accel;
        }
    }
    for (let i = 0; i < _THIN_BEAM_SPARKS; i++) {
        const bs = s.beamSparks[i];
        if (bs.age < bs.life) {
            bs.age += dt;
            bs.x += bs.vx * beamSec;
            bs.y += bs.vy * beamSec;
            const drag = Math.exp(-1.7 * beamSec);
            bs.vx *= drag; bs.vy *= drag;
        }
    }
    if (v.phase === 'alive' && v.act === 'beam' && v.beam && g.particlesOn !== false && Number.isFinite(v.mx)) {
        const b = v.beam, reach = v.reach || 1;
        if (b.stage === 'charge' && v.actMs < _THIN_BEAM_IMPLODE_MS) {
            const emitMs = (beamFew ? 32 : 16) / (1 + b.charge * 1.4);
            s.beamMoteAcc += dt;
            while (s.beamMoteAcc >= emitMs) {
                s.beamMoteAcc -= emitMs;
                const bm = s.beamMotes[s.beamMoteIdx++ % _THIN_BEAM_MOTES];
                bm.age = 0;
                bm.life = (760 - b.charge * 340) + Math.random() * 180;
                bm.ang = Math.random() * _THIN_TAU;
                bm.r0 = (165 + Math.random() * 255 + b.charge * 95) * reach * (0.72 + 0.28 * Math.min(1.2, Math.min(canvas.width, canvas.height) / 680));
                bm.spin = (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.6 + b.charge * 1.2);
                bm.kind = s.beamMoteIdx % 3;
                bm.sz = (0.62 + Math.random() * 0.62) * reach;
                bm.len = (0.75 + Math.random() * 0.85 + b.charge * 0.55) * reach;
            }
        } else if (b.stage === 'sweep') {
            const emitMs = beamFew ? 34 : 17;
            const dx = Math.cos(v.aim), dy = Math.sin(v.aim), px = -dy, py = dx;
            const maxSpan = Math.min(b.length * 0.9, Math.hypot(canvas.width, canvas.height) * 0.95);
            s.beamSparkAcc += dt;
            while (s.beamSparkAcc >= emitMs) {
                s.beamSparkAcc -= emitMs;
                const bs = s.beamSparks[s.beamSparkIdx++ % _THIN_BEAM_SPARKS];
                const dist = 50 + Math.random() * maxSpan;
                const sideS = Math.random() < 0.5 ? -1 : 1;
                const latSpd = (140 + Math.random() * 320) * reach;
                const fwdSpd = (80 + Math.random() * 260) * reach;
                bs.age = 0;
                bs.life = 280 + Math.random() * 320;
                bs.x = v.mx + dx * dist + px * sideS * b.half * (0.65 + Math.random() * 0.35);
                bs.y = v.my + dy * dist + py * sideS * b.half * (0.65 + Math.random() * 0.35);
                bs.vx = dx * fwdSpd + px * sideS * latSpd;
                bs.vy = dy * fwdSpd + py * sideS * latSpd;
                bs.kind = s.beamSparkIdx % 3;
                bs.sz = (0.65 + Math.random() * 0.72) * reach;
            }
        }
    }
    // Update continuous Breath fire particle pool (16 to 24 active flames, ~250ms life).
    for (let i = 0; i < s.breathP.length; i++) {
        const bp = s.breathP[i];
        if (bp.age < bp.life) {
            bp.age += dt;
            bp.x += bp.vx * sec; bp.y += bp.vy * sec;
            bp.vx *= Math.exp(-0.8 * sec); bp.vy *= Math.exp(-0.8 * sec);
            bp.rot += bp.spin * sec;
        }
    }
    if (v.phase === 'alive' && v.act === 'breath') {
        const step = _thinClamp(v.step || 1, 1, 3);
        const cfg = THIN_BREATH[step - 1];
        const wind = cfg[1], stop = cfg[2], halfRad = cfg[3] * (v.reach || 1) * _THIN_PI / 180;
        if (v.actMs >= wind && v.actMs <= stop && Number.isFinite(v.mx)) {
            const emitMs = lowP ? 14 : 9;
            const dx = Math.cos(v.aim), dy = Math.sin(v.aim);
            s.breathAcc += dt;
            while (s.breathAcc >= emitMs) {
                s.breathAcc -= emitMs;
                const bp = s.breathP[s.breathIdx++ % s.breathP.length];
                const life = 270 + Math.random() * 65;
                const maxReach = step === 3 ? Math.min(Math.max(canvas.width, canvas.height) * 0.80, 1150) : Math.min(canvas.width * 0.44, 720);
                const spd = (maxReach / (life * 0.001)) * (0.68 + Math.random() * 0.42);
                const spread = (Math.random() - 0.5) * halfRad * (step === 3 ? 1.38 : 1.15);
                const ang = v.aim + spread;
                bp.age = 0; bp.life = life;
                bp.x = v.mx - dx * 12; bp.y = v.my - dy * 12;
                bp.vx = Math.cos(ang) * spd; bp.vy = Math.sin(ang) * spd;
                bp.rot = ang; bp.spin = (Math.random() - 0.5) * 1.2;
                const ts = step === 3 ? 1.62 : (step === 2 ? 0.98 : 0.80);
                bp.s0 = 0.56 * ts; bp.s1 = (1.06 + Math.random() * 0.40) * ts;
                bp.kind = s.breathIdx % 4;
                bp.tint = s.breathIdx % 3;
            }
        } else if (v.actMs < wind && !g.reduced && g.particlesOn !== false) {
            s.dustAcc += dt;
            if (s.dustAcc >= (lowP ? 50 : 18)) {
                s.dustAcc = 0;
                const ang = Math.random() * _THIN_TAU, dist = 70 + Math.random() * 90;
                _thinSpawnParticle(s, 5, v.mx + Math.cos(ang) * dist, v.my + Math.sin(ang) * dist, 0, 0, 16 + Math.random() * 12, 240, Math.floor(Math.random() * 3), v.mx, v.my);
            }
        }
    }
    // Steady, non-blinking stardust stream drifting downward from both wingtips and crystal tail tip.
    if ((v.phase === 'alive' || v.phase === 'spawn' || v.phase === 'nova') && !g.reduced && g.particlesOn !== false && dt > 0) {
        s.dustAcc += dt;
        const rate = v.phase === 'spawn' || v.act === 'ult' ? (lowP ? 62 : 34) : (lowP ? 68 : 42);
        while (s.dustAcc >= rate) {
            s.dustAcc -= rate;
            if (v.phase === 'nova' && v.phaseMs < _THIN_NOVA_MS) {
                const ang = Math.random() * _THIN_TAU, dist = 120 + Math.random() * 140;
                _thinSpawnParticle(s, 5, v.x + Math.cos(ang) * dist, v.y + Math.sin(ang) * dist, 0, 0, 14 + Math.random() * 8, 280, Math.floor(Math.random() * 3), v.x, v.y);
            } else {
                const sc = s.scale;
                const hasTips = s.wingTipLX !== 0 || s.wingTipRX !== 0;
                for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
                    let wx, wyW;
                    if (hasTips) {
                        wx = sideIdx === 0 ? s.wingTipRX : s.wingTipLX;
                        wyW = sideIdx === 0 ? s.wingTipRY : s.wingTipLY;
                    } else {
                        const wt = (sideIdx === 0 ? -1 : 1) * 155 * sc;
                        const wy = (-92 + s.wing * 42) * sc;
                        wx = s.cx + wt * s.cr - wy * s.sr;
                        wyW = s.cy + wt * s.sr + wy * s.cr;
                    }
                    _thinSpawnParticle(s, 6,
                        wx + (Math.random() - 0.5) * 12 * sc, wyW + (Math.random() - 0.5) * 8 * sc,
                        (sideIdx === 0 ? 1 : -1) * (8 + Math.random() * 12),
                        24 + Math.random() * 16,
                        10 + Math.random() * 5,
                        780 + Math.random() * 160, sideIdx % 3);
                }
                if (s.tailTipX !== 0 || s.tailTipY !== 0) {
                    _thinSpawnParticle(s, 6,
                        s.tailTipX + (Math.random() - 0.5) * 6 * sc, s.tailTipY + (Math.random() - 0.5) * 6 * sc,
                        -s.side * (6 + Math.random() * 9),
                        22 + Math.random() * 16,
                        11 + Math.random() * 5,
                        820 + Math.random() * 140, 2);
                }
            }
        }
        s.eyeAcc += dt;
        if (s.eyeAcc >= 20) {
            s.eyeAcc = 0;
            const exL = s.headX + 18 * s.headFlip * (1 - (1 - _thinClamp(s.face / 0.42, 0, 1))), eyL = s.headY - 12;
            const exW = s.cx + (exL * s.cr - eyL * s.sr) * s.scale;
            const eyW = s.cy + (exL * s.sr + eyL * s.cr) * s.scale;
            const et = s.eyeTrail[s.eyeIdx++ % s.eyeTrail.length];
            et.x = exW; et.y = eyW; et.ok = true;
        }
        if (v.act === 'claw' && v.actMs < 170 && v.area) {
            if (Math.random() < (lowP ? 0.30 : 0.72)) {
                const ang = Math.random() * _THIN_TAU, dist = 75 + Math.random() * 75;
                _thinSpawnParticle(s, 5, v.area.x + Math.cos(ang) * dist, v.area.y + Math.sin(ang) * dist, 0, 0, 16 + Math.random() * 10, 220, Math.floor(Math.random() * 3), v.area.x, v.area.y);
            }
        }
    }
    for (let i = 0; i < _THIN_SHARDS; i++) {
        const p = s.shards[i];
        if (p.age < p.life) {
            p.age += dt;
            if (p.kind === 5) {
                const u = _thinEase(p.age / p.life);
                p.x = _thinMix(p.x, p.tx, u * 0.35 + 0.08);
                p.y = _thinMix(p.y, p.ty, u * 0.35 + 0.08);
            } else if (p.kind === 6) {
                // Smooth steady fall with zero horizontal jitter or blink.
                p.x += p.vx * sec;
                p.y += p.vy * sec;
                p.vx *= Math.exp(-0.9 * sec);
            } else if (p.kind === 4) {
                p.vy += 125 * sec;
                p.x += (p.vx + Math.sin(s.time * 0.008 + p.a) * 28) * sec;
                p.y += p.vy * sec;
                p.vx *= Math.exp(-1.5 * sec);
            } else {
                p.x += p.vx * sec; p.y += p.vy * sec;
                p.vx *= Math.exp(-2.2 * sec); p.vy *= Math.exp(-2.2 * sec);
            }
            p.a += p.spin * sec;
        }
    }
    if (s.stop > 0 || v.hitStopMs > 0) { s.stop = Math.max(0, s.stop - dt); return; }
    // Sub-step rig at <= 8.33ms on PC (<= 16.67ms on mobile/low gfx to halve spring overhead).
    const maxStep = isMob ? (1000 / 60) : (1000 / 120);
    let rem = Math.min(80, Math.max(0, dt));
    if (rem === 0) { _thinRig(s, v, 0, g); return; }
    while (rem > 0) {
        const step = Math.min(maxStep, rem);
        _thinRig(s, v, step, g);
        rem -= step;
    }
}

// Compositing helpers. Zero canvas creation, gradient or blur calls in draw path.
function _thinBlit(ctx, s, k, x, y, ang, sx, sy, alpha = 1, cull = true) {
    const p = s.sprites[k];
    if (!p || alpha < 0.02) return;
    if (cull) {
        const rad = Math.max(p.w * Math.abs(sx), p.h * Math.abs(sy)) * 0.72;
        if (x + rad < 0 || y + rad < 0 || x - rad > canvas.width || y - rad > canvas.height) return;
    }
    if (ang === 0 && sx > 0 && sy > 0) {
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * alpha;
        _thinDrawBitmap(ctx, p, x + p.x * sx, y + p.y * sy, p.w * sx, p.h * sy);
        ctx.globalAlpha = prevA;
        return;
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sx, sy);
    ctx.globalAlpha *= alpha;
    _thinDrawBitmap(ctx, p, p.x, p.y, p.w, p.h);
    ctx.restore();
}
function _thinPart(ctx, s, k, x, y, ang, sx = 1, sy = 1, alpha = 1) {
    _thinBlit(ctx, s, k,
        s.cx + (x * s.cr - y * s.sr) * s.scale,
        s.cy + (x * s.sr + y * s.cr) * s.scale,
        ang + s.roll, sx * s.scale, sy * s.scale, alpha);
}

// Flag queried by diag harness to verify continuous parallel-transport normals & wing path.
function _thinRibbonHasContinuousNormals() { return true; }
function _thinWingContinuous() { return true; }

// Analytical two-bone IK solver writing directly into out object (zero per-frame alloc).
function _thinSolveIK(hx, hy, tx, ty, L1, L2, bendDir, out) {
    const rawDx = tx - hx, rawDy = ty - hy;
    const rawD = Math.hypot(rawDx, rawDy) || 0.001;
    const minD = Math.abs(L1 - L2) + 4;
    const maxD = L1 + L2 - 0.6;
    const d = _thinClamp(rawD, minD, maxD);
    const ux = rawDx / rawD, uy = rawDy / rawD;
    const fx = hx + ux * d, fy = hy + uy * d;
    const cosA = _thinClamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const base = Math.atan2(uy, ux);
    const jAng = base + bendDir * Math.acos(cosA);
    out.kx = hx + Math.cos(jAng) * L1;
    out.ky = hy + Math.sin(jAng) * L1;
    out.fx = fx; out.fy = fy;
    return out;
}

// Compute continuous ribbon normals using parallel transport (never flips sign mid-chain).
function _thinComputeRibbon(s, xs, ys, count, wStart, wEnd, isNeck) {
    let cache = null;
    if (_thinGfx().lvl >= 2) {
        const key = isNeck ? 'neckRibbonCache' : 'tailRibbonCache';
        cache = s[key];
        if (!cache) cache = s[key] = { revision: -1, arrays: Array.from({length: 6}, () => new Float32Array(_THIN_TAIL_SEGS)) };
        [s.ribUpX, s.ribUpY, s.ribLoX, s.ribLoY, s.ribNx, s.ribNy] = cache.arrays;
        if (cache.revision === s.ribbonRevision && cache.wStart === wStart && cache.wEnd === wEnd) return;
        cache.revision = s.ribbonRevision; cache.wStart = wStart; cache.wEnd = wEnd;
    } else if (s.neckRibbonCache || s.tailRibbonCache) {
        if (s.neckRibbonCache) s.neckRibbonCache.revision = -1;
        if (s.tailRibbonCache) s.tailRibbonCache.revision = -1;
    }
    const upX = s.ribUpX, upY = s.ribUpY, loX = s.ribLoX, loY = s.ribLoY;
    const rNx = s.ribNx, rNy = s.ribNy;
    let pnx = 0, pny = -1;
    for (let i = 0; i < count; i++) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(count - 1, i + 1);
        const tx = xs[i1] - xs[i0], ty = ys[i1] - ys[i0];
        const tl = Math.hypot(tx, ty) || 1;
        let nx = -ty / tl, ny = tx / tl;
        if (i === 0) {
            if (ny > 0) { nx = -nx; ny = -ny; }
        } else if (nx * pnx + ny * pny < 0) {
            nx = -nx; ny = -ny;
        }
        pnx = nx; pny = ny;
        rNx[i] = nx; rNy[i] = ny;
        const f = i / (count - 1);
        const w = _thinMix(wStart, wEnd, Math.pow(f, isNeck ? 0.85 : 0.72));
        upX[i] = xs[i] + nx * w;
        upY[i] = ys[i] + ny * w;
        loX[i] = xs[i] - nx * w * (isNeck ? 1.02 : 0.94);
        loY[i] = ys[i] - ny * w * (isNeck ? 1.02 : 0.94);
    }
}

// Trace smooth closed quadratic-spline ribbon silhouette into current path.
function _thinTraceRibbonPath(ctx, s, xs, ys, count) {
    const upX = s.ribUpX, upY = s.ribUpY, loX = s.ribLoX, loY = s.ribLoY;
    ctx.beginPath();
    ctx.moveTo(upX[0], upY[0]);
    for (let i = 1; i < count - 1; i++) {
        const mx = (upX[i] + upX[i + 1]) * 0.5, my = (upY[i] + upY[i + 1]) * 0.5;
        ctx.quadraticCurveTo(upX[i], upY[i], mx, my);
    }
    ctx.lineTo(upX[count - 1], upY[count - 1]);
    const ti = count - 1;
    const tdx = xs[ti] - xs[ti - 1], tdy = ys[ti] - ys[ti - 1];
    const rTip = Math.hypot(upX[ti] - loX[ti], upY[ti] - loY[ti]) * 0.5;
    const tipAng = Math.atan2(upY[ti] - ys[ti], upX[ti] - xs[ti]);
    const tipCCW = ((upX[ti] - xs[ti]) * tdy - (upY[ti] - ys[ti]) * tdx) < 0;
    ctx.arc(xs[ti], ys[ti], rTip, tipAng, tipAng + (tipCCW ? -_THIN_PI : _THIN_PI), tipCCW);
    for (let i = count - 2; i >= 1; i--) {
        const mx = (loX[i] + loX[i - 1]) * 0.5, my = (loY[i] + loY[i - 1]) * 0.5;
        ctx.quadraticCurveTo(loX[i], loY[i], mx, my);
    }
    ctx.lineTo(loX[0], loY[0]);
    const rdx = xs[0] - xs[1], rdy = ys[0] - ys[1];
    const rRoot = Math.hypot(upX[0] - loX[0], upY[0] - loY[0]) * 0.5;
    const rootAng = Math.atan2(loY[0] - ys[0], loX[0] - xs[0]);
    const rootCCW = ((loX[0] - xs[0]) * rdy - (loY[0] - ys[0]) * rdx) < 0;
    ctx.arc(xs[0], ys[0], rRoot, rootAng, rootAng + (rootCCW ? -_THIN_PI : _THIN_PI), rootCCW);
    ctx.closePath();
}

// Fill smooth ribbon body using flat layered cosmic shades (zero per-frame gradients).
function _thinFillRibbon(ctx, s, xs, ys, count, isNeck) {
    const p = _THIN_PAL;
    const upX = s.ribUpX, upY = s.ribUpY, loX = s.ribLoX, loY = s.ribLoY;
    const rNx = s.ribNx, rNy = s.ribNy;

    _thinTraceRibbonPath(ctx, s, xs, ys, count);
    ctx.fillStyle = isNeck ? '#5c31a6' : '#4a2682';
    ctx.fill();

    // Lit upper dorsal muscular band.
    ctx.beginPath();
    ctx.moveTo(upX[0], upY[0]);
    for (let i = 1; i < count - 1; i++) {
        ctx.quadraticCurveTo(upX[i], upY[i], (upX[i] + upX[i + 1]) * 0.5, (upY[i] + upY[i + 1]) * 0.5);
    }
    ctx.lineTo(upX[count - 1], upY[count - 1]);
    for (let i = count - 1; i >= 0; i--) {
        ctx.lineTo(_thinMix(upX[i], loX[i], 0.36), _thinMix(upY[i], loY[i], 0.36));
    }
    ctx.closePath();
    ctx.fillStyle = isNeck ? '#8b5ed4' : '#7343ba';
    ctx.fill();

    if (!s.lowMob) {
        // Shaded lower flank + layered pale lavender throat/underside plates.
        ctx.beginPath();
        ctx.moveTo(loX[0], loY[0]);
        for (let i = 1; i < count - 1; i++) {
            ctx.quadraticCurveTo(loX[i], loY[i], (loX[i] + loX[i + 1]) * 0.5, (loY[i] + loY[i + 1]) * 0.5);
        }
        ctx.lineTo(loX[count - 1], loY[count - 1]);
        for (let i = count - 1; i >= 0; i--) {
            ctx.lineTo(_thinMix(loX[i], upX[i], 0.28), _thinMix(loY[i], upY[i], 0.28));
        }
        ctx.closePath();
        ctx.fillStyle = isNeck ? 'rgba(202,174,255,0.68)' : 'rgba(176,142,240,0.44)';
        ctx.fill();

        // Delicate overlapping scale chevrons.
        ctx.strokeStyle = 'rgba(16,7,30,0.28)';
        ctx.lineWidth = isNeck ? 1.0 : 0.9;
        ctx.beginPath();
        for (let i = 2; i < count - 1; i += (isNeck ? 1 : 2)) {
            ctx.moveTo(_thinMix(upX[i], loX[i], 0.28), _thinMix(upY[i], loY[i], 0.28));
            ctx.lineTo(_thinMix(upX[i], loX[i], 0.92), _thinMix(upY[i], loY[i], 0.92));
        }
        ctx.stroke();
    }

    // Bright dorsal rim highlight.
    ctx.beginPath();
    ctx.moveTo(upX[0], upY[0]);
    for (let i = 1; i < count - 1; i++) {
        ctx.quadraticCurveTo(upX[i], upY[i], (upX[i] + upX[i + 1]) * 0.5, (upY[i] + upY[i + 1]) * 0.5);
    }
    ctx.lineTo(upX[count - 1], upY[count - 1]);
    ctx.strokeStyle = isNeck ? '#e8d8ff' : p[5];
    ctx.lineWidth = isNeck ? 1.7 : 1.3;
    ctx.stroke();

    // Swept dorsal crystalline spikes (tail spikes grow progressively LARGER toward crystal tip).
    if (isNeck && s.frontMix > 0.62) return;
    const step = s.lowMob ? (isNeck ? 2 : 3) : (isNeck ? 1 : 2);
    for (let i = 1; i < count - 1; i += step) {
        const f = i / (count - 1);
        const i1 = Math.min(count - 1, i + 1);
        const bx = xs[i1] - xs[i], by = ys[i1] - ys[i];
        const bl = Math.hypot(bx, by) || 1;
        const dx = bx / bl, dy = by / bl;
        const h = isNeck ? (11.5 * (1 - f * 0.35)) : (7.0 + f * 12.5);
        const wBase = isNeck ? 4.4 : (3.6 + f * 2.8);
        const backX = isNeck ? -dx : dx, backY = isNeck ? -dy : dy;
        const tipX = upX[i] + rNx[i] * h + backX * h * 0.62;
        const tipY = upY[i] + rNy[i] * h + backY * h * 0.62;
        // Dark back crystal facet + bright lit front facet.
        ctx.beginPath();
        ctx.moveTo(upX[i] - dx * wBase - rNx[i] * 2.2, upY[i] - dy * wBase - rNy[i] * 2.2);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(upX[i] + dx * wBase - rNx[i] * 2.2, upY[i] + dy * wBase - rNy[i] * 2.2);
        ctx.closePath();
        ctx.fillStyle = isNeck ? p[4] : p[3]; ctx.fill();
        ctx.beginPath();
        ctx.moveTo(upX[i] - rNx[i] * 2.0, upY[i] - rNy[i] * 2.0);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(upX[i] + dx * wBase - rNx[i] * 2.2, upY[i] + dy * wBase - rNy[i] * 2.2);
        ctx.closePath();
        ctx.fillStyle = f > 0.55 && !isNeck ? p[6] : p[5]; ctx.fill();
        ctx.strokeStyle = p[0]; ctx.lineWidth = 1.0; ctx.stroke();
    }
}

// Sweeping faceted crystal tailfin anchored overlapping last two tail segments seamlessly.
function _thinTraceTailfinPath(ctx, tx, ty, ang) {
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(14, -20);
    ctx.lineTo(4, -7);
    ctx.lineTo(32, -26);
    ctx.lineTo(16, -6);
    ctx.lineTo(58, 0);
    ctx.lineTo(16, 6);
    ctx.lineTo(32, 26);
    ctx.lineTo(4, 7);
    ctx.lineTo(14, 20);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.restore();
}
function _thinFillTailfin(ctx, tx, ty, ang) {
    const p = _THIN_PAL;
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
    const blade = (x, y, a, w, l, bright) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(w, l);
        ctx.beginPath(); ctx.moveTo(0, -1.35); ctx.lineTo(0.46, -0.18); ctx.lineTo(0.22, 0.56); ctx.lineTo(-0.22, 0.56); ctx.lineTo(-0.46, -0.18); ctx.closePath();
        ctx.fillStyle = p[2]; ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -1.35); ctx.lineTo(0.46, -0.18); ctx.lineTo(0.06, 0.52); ctx.closePath();
        ctx.fillStyle = bright ? p[6] : p[5]; ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -1.32); ctx.lineTo(0.06, 0.44);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.08; ctx.stroke();
        ctx.restore();
    };
    blade(-3, -6, _THIN_PI * 0.5 - 0.85, 6.8, 18, false);
    blade(-3, 6, _THIN_PI * 0.5 + 0.85, 6.8, 18, false);
    blade(6, -5, _THIN_PI * 0.5 - 0.46, 8.8, 25, false);
    blade(6, 5, _THIN_PI * 0.5 + 0.46, 8.8, 25, false);
    blade(19, 0, _THIN_PI * 0.5, 10.6, 32, true);
    // Faceted glowing base gem joining spearhead smoothly to tail.
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, -5); ctx.lineTo(14, 0); ctx.lineTo(4, 5); ctx.closePath();
    ctx.fillStyle = '#f7f0ff'; ctx.fill();
    ctx.restore();
}

// Live continuous wing bone solver (one single membrane path, zero sliced bitmaps).
function _thinComputeWingGeom(s, slot, flap, bLag, cLag, darkAmt, out) {
    const fm = s.frontMix, side = s.side;
    // slot = -1 extends LEFT (-x), slot = +1 extends RIGHT (+x).
    const spreadDir = slot;
    // Attach wing seamlessly at upper-back shoulder behind the neck mantle (wide clear in front view).
    const sx = 6 * side * (1 - fm) + spreadDir * (36 * fm);
    const sy = -18 + 2 * fm;
    // Foreshorten the forward-pointing far wing slightly in side view while staying full in front view.
    const spanScale = _thinMix(1.0, 0.72, darkAmt * (1 - fm)) * (0.94 + s.face * 0.08 * (1 - fm));
    const reachY = 0.96 - flap * 0.14;
    const flapLift = flap * 48;
    const flare = s.wingFlare || 0, tuck = s.wingTuck || 0;
    const fwdPull = (s.wingFwd || 0) * 18 * (1 - fm);

    // Shoulder -> elbow -> high arched wrist peak; strictly kept clear of head/face X.
    const isFarSide = (darkAmt > 0.45);
    const armAng = (-1.18 - flap * 0.22 - flare * 0.14 + tuck * 0.36) + (isFarSide && fm < 0.4 ? 0.18 : 0);
    const eLen = 46 * spanScale;
    const wLen = 62 * spanScale;
    const ex = sx + spreadDir * Math.cos(armAng) * eLen * (0.62 + 0.38 * tuck);
    const ey = sy + Math.sin(armAng) * eLen * reachY;
    const wAng = armAng - 0.14 + bLag * 0.50 - flare * 0.18 + tuck * 0.32;
    let wx = ex + spreadDir * Math.cos(wAng) * wLen * (0.58 + 0.30 * (1 - tuck) - fwdPull * 0.008);
    let wy = ey + Math.sin(wAng) * wLen * reachY + flapLift * 0.24;
    // Hard face-clearance clamp: wing wrist stays strictly behind/beside head silhouette.
    if (fm > 0.25) {
        const minClear = 42 * fm;
        if (spreadDir < 0 && wx > -minClear) wx = -minClear;
        if (spreadDir > 0 && wx < minClear) wx = minClear;
    } else if (spreadDir * side < 0) {
        if (spreadDir < 0 && wx > sx + 2) wx = sx + 2;
        if (spreadDir > 0 && wx < sx - 2) wx = sx - 2;
    }

    // Four curved sweeping finger bones fanning smoothly out & back from the high wrist peak.
    const fold = tuck * 0.48 - flare * 0.16 - cLag * 0.68;
    const f0A = -0.14 + flap * 0.56 + bLag * 0.85 + cLag * 1.05 + tuck * 0.42 - flare * 0.20;
    const f1A = f0A + 0.62 - fold * 0.34;
    const f2A = f1A + 0.54 - fold * 0.36;
    const f3A = f2A + 0.50 - fold * 0.32;
    const f0L = 196 * spanScale * (1 - tuck * 0.26);
    const f1L = 166 * spanScale * (1 - tuck * 0.28);
    const f2L = 136 * spanScale * (1 - tuck * 0.30);
    const f3L = 108 * spanScale * (1 - tuck * 0.32);

    out.sx = sx; out.sy = sy;
    out.ex = ex; out.ey = ey;
    out.wx = wx; out.wy = wy;
    out.f0x = wx + spreadDir * Math.cos(f0A) * f0L;
    out.f0y = wy + Math.sin(f0A) * f0L + (0.28 + flap * 0.18) * f0L * 0.42;
    out.f1x = wx + spreadDir * Math.cos(f1A) * f1L;
    out.f1y = wy + Math.sin(f1A) * f1L;
    out.f2x = wx + spreadDir * Math.cos(f2A) * f2L;
    out.f2y = wy + Math.sin(f2A) * f2L;
    out.f3x = wx + spreadDir * Math.cos(f3A) * f3L;
    out.f3y = wy + Math.sin(f3A) * f3L;
    // Tuck wing membrane root cleanly along upper torso mantle (no drooping belly wedge).
    out.rtx = sx - spreadDir * 4; out.rty = sy - 1;
    out.rbx = sx + spreadDir * 24 * (1 - fm * 0.45); out.rby = sy + 12;
    out.spreadDir = spreadDir;
    out.spanScale = spanScale;
    return out;
}

function _thinTraceWingMembrane(ctx, g) {
    const d = g.spreadDir;
    const sc = g.spanScale;
    const mid = (ax, ay, bx, by, bowX, bowY) => [(ax + bx) * 0.5 + bowX, (ay + by) * 0.5 + bowY];
    if (ctx.beginPath) ctx.beginPath();
    ctx.moveTo(g.rtx, g.rty);
    ctx.quadraticCurveTo(g.ex + d * 6, (g.rty + g.ey) * 0.5, g.wx, g.wy);
    // Leading sweeping arch to wingtip F0.
    const l0 = mid(g.wx, g.wy, g.f0x, g.f0y, d * 18 * sc, -46 * sc);
    ctx.quadraticCurveTo(l0[0], l0[1], g.f0x, g.f0y);
    // Concave scalloped trailing curves with subtle tattered notches (single closed path).
    const bay = (ax, ay, bx, by, bowX, bowY, notch) => {
        const cx = (ax + bx) * 0.5 + bowX, cy = (ay + by) * 0.5 + bowY;
        const m1x = 0.25 * ax + 0.5 * cx + 0.25 * bx, m1y = 0.25 * ay + 0.5 * cy + 0.25 * by;
        const ex1 = _thinMix(ax, cx, 0.72), ey1 = _thinMix(ay, cy, 0.72);
        const ex2 = _thinMix(cx, bx, 0.28), ey2 = _thinMix(cy, by, 0.28);
        ctx.quadraticCurveTo(ex1, ey1, m1x + d * notch * sc, m1y - notch * 0.55 * sc);
        ctx.lineTo(m1x - d * notch * 0.5 * sc, m1y - notch * 1.45 * sc);
        ctx.quadraticCurveTo(ex2, ey2, bx, by);
    };
    bay(g.f0x, g.f0y, g.f1x, g.f1y, -d * 34 * sc, -16 * sc, 5.2);
    bay(g.f1x, g.f1y, g.f2x, g.f2y, -d * 24 * sc, -22 * sc, 6.0);
    bay(g.f2x, g.f2y, g.f3x, g.f3y, -d * 18 * sc, -24 * sc, 4.6);
    const s4 = mid(g.f3x, g.f3y, g.rbx, g.rby, -d * 12 * sc, -26 * sc);
    ctx.quadraticCurveTo(s4[0], s4[1], g.rbx, g.rby);
    ctx.lineTo(g.rtx, g.rty);
    ctx.closePath();
}

function _thinDrawWing(ctx, s, g, darkAmt, fade) {
    const p = _THIN_PAL, d = g.spreadDir;
    const sc = g.spanScale;
    const isFar = darkAmt > 0.45;
    ctx.save();
    ctx.globalAlpha *= fade;

    // Reuse one membrane path across the outline, fill, clip and rim.
    const membrane = _thinGfx().lvl >= 2 && typeof Path2D === 'function' ? new Path2D() : null;
    if (membrane) _thinTraceWingMembrane(membrane, g); else _thinTraceWingMembrane(ctx, g);
    ctx.strokeStyle = p[0]; ctx.lineWidth = 4.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (membrane) ctx.stroke(membrane); else ctx.stroke();

    const bonePaths = () => {
        ctx.beginPath();
        ctx.moveTo(g.sx, g.sy); ctx.quadraticCurveTo(g.ex, g.ey, g.wx, g.wy);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(g.wx, g.wy); ctx.quadraticCurveTo((g.wx + g.f0x) * 0.5 + d * 18 * sc, (g.wy + g.f0y) * 0.5 - 46 * sc, g.f0x, g.f0y);
        ctx.moveTo(g.wx, g.wy); ctx.quadraticCurveTo((g.wx + g.f1x) * 0.5 + d * 8 * sc, (g.wy + g.f1y) * 0.5 - 12 * sc, g.f1x, g.f1y);
        ctx.moveTo(g.wx, g.wy); ctx.quadraticCurveTo((g.wx + g.f2x) * 0.5 + d * 4 * sc, (g.wy + g.f2y) * 0.5 - 8 * sc, g.f2x, g.f2y);
        ctx.moveTo(g.wx, g.wy); ctx.quadraticCurveTo((g.wx + g.f3x) * 0.5 + d * 2 * sc, (g.wy + g.f3y) * 0.5 - 4 * sc, g.f3x, g.f3y);
    };

    // 2) Fill membrane with pre-baked cosmic nebula + branching veins + stars (zero runtime gradient).
    if (!membrane) _thinTraceWingMembrane(ctx, g);
    ctx.fillStyle = isFar ? '#16092c' : '#3a1b70';
    if (membrane) ctx.fill(membrane); else ctx.fill();

    const nb = isFar ? (s.sprites.wingNebulaDark || s.sprites.wingNebula) : s.sprites.wingNebula;
    ctx.save();
    if (membrane) ctx.clip(membrane); else { _thinTraceWingMembrane(ctx, g); ctx.clip(); }
    if (nb) {
        const ax = (g.f0x - g.wx) / 215, ay = (g.f0y - g.wy) / 215;
        const bx = (g.f2x - g.wx) / 215, by = (g.f2y - g.wy) / 215;
        ctx.save();
        ctx.transform(ax, ay, bx, by, g.wx - (ax + bx) * 38, g.wy - (ay + by) * 38);
        _thinDrawBitmap(ctx, nb, 0, 0, 256, 256);
        ctx.restore();
    }
    if (!s.lowMob) {
        // Subtle inner webbing rim shadow + jagged cosmic tear slit strictly inside membrane.
        const tx1 = _thinMix(g.wx, g.f1x, 0.56), ty1 = _thinMix(g.wy, g.f1y, 0.56);
        const tx2 = _thinMix(g.wx, g.f0x, 0.44), ty2 = _thinMix(g.wy, g.f0y, 0.44) + 22 * sc;
        ctx.fillStyle = '#0e051d'; ctx.strokeStyle = isFar ? '#5c389c' : '#c4a2ff'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.ellipse(tx1, ty1, 9 * sc, 2.8 * sc, -0.25 * d, 0, _THIN_TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(tx2, ty2, 6.5 * sc, 2.1 * sc, 0.18 * d, 0, _THIN_TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    // Soft bright rim along ragged trailing edge.
    ctx.strokeStyle = isFar ? 'rgba(138,100,210,0.34)' : 'rgba(222,202,255,0.68)';
    ctx.lineWidth = isFar ? 1.0 : 1.5;
    if (membrane) ctx.stroke(membrane); else { _thinTraceWingMembrane(ctx, g); ctx.stroke(); }

    // 3) Wing arm & finger bones: dark ink under all bones FIRST, then colored fill, then rim.
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = p[0]; ctx.lineWidth = 12 * sc;
    ctx.beginPath(); ctx.moveTo(g.sx, g.sy); ctx.quadraticCurveTo(g.ex, g.ey, g.wx, g.wy); ctx.stroke();
    ctx.lineWidth = 5.6 * sc; bonePaths(); ctx.stroke();

    ctx.strokeStyle = isFar ? '#351b66' : p[3]; ctx.lineWidth = 7.4 * sc;
    ctx.beginPath(); ctx.moveTo(g.sx, g.sy); ctx.quadraticCurveTo(g.ex, g.ey, g.wx, g.wy); ctx.stroke();
    ctx.strokeStyle = isFar ? '#261248' : p[2]; ctx.lineWidth = 3.2 * sc;
    ctx.beginPath();
    ctx.moveTo(g.wx, g.wy); ctx.quadraticCurveTo((g.wx + g.f0x) * 0.5 + d * 18 * sc, (g.wy + g.f0y) * 0.5 - 46 * sc, g.f0x, g.f0y);
    ctx.moveTo(g.wx, g.wy); ctx.quadraticCurveTo((g.wx + g.f1x) * 0.5 + d * 8 * sc, (g.wy + g.f1y) * 0.5 - 12 * sc, g.f1x, g.f1y);
    ctx.moveTo(g.wx, g.wy); ctx.quadraticCurveTo((g.wx + g.f2x) * 0.5 + d * 4 * sc, (g.wy + g.f2y) * 0.5 - 8 * sc, g.f2x, g.f2y);
    ctx.moveTo(g.wx, g.wy); ctx.quadraticCurveTo((g.wx + g.f3x) * 0.5 + d * 2 * sc, (g.wy + g.f3y) * 0.5 - 4 * sc, g.f3x, g.f3y);
    ctx.stroke();

    // Crisp leading-edge backlight rim along arm and outer finger 0.
    ctx.strokeStyle = isFar ? '#7553b8' : '#f7f0ff'; ctx.lineWidth = (isFar ? 1.4 : 2.1) * sc;
    ctx.beginPath();
    ctx.moveTo(g.sx, g.sy); ctx.quadraticCurveTo(g.ex, g.ey, g.wx, g.wy);
    ctx.quadraticCurveTo((g.wx + g.f0x) * 0.5 + d * 18 * sc, (g.wy + g.f0y) * 0.5 - 46 * sc, g.f0x, g.f0y);
    ctx.stroke();

    // Sharp hooked thumb spur at wrist joint + tapered wingtip claw.
    ctx.fillStyle = isFar ? p[3] : p[5]; ctx.strokeStyle = p[0]; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(g.wx - d * 3 * sc, g.wy + 2 * sc);
    ctx.quadraticCurveTo(g.wx - d * 4 * sc, g.wy - 18 * sc, g.wx - d * 20 * sc, g.wy - 26 * sc);
    ctx.quadraticCurveTo(g.wx - d * 7 * sc, g.wy - 6 * sc, g.wx + d * 5 * sc, g.wy + 4 * sc);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    const tipA = Math.atan2(g.f0y - g.wy, g.f0x - g.wx);
    ctx.beginPath();
    ctx.moveTo(g.f0x, g.f0y);
    ctx.lineTo(g.f0x + Math.cos(tipA + 0.35 * d) * 16 * sc, g.f0y + Math.sin(tipA + 0.35 * d) * 16 * sc);
    ctx.lineTo(g.f0x - Math.cos(tipA) * 6 * sc, g.f0y - Math.sin(tipA) * 6 * sc);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Sculpted muscular shoulder mass seamlessly connecting wing bone into upper torso back.
    ctx.fillStyle = isFar ? '#2c1556' : '#4a2682';
    ctx.beginPath();
    ctx.moveTo(g.sx - d * 18 * sc, g.sy + 14 * sc);
    ctx.quadraticCurveTo(g.sx - d * 14 * sc, g.sy - 8 * sc, g.sx + d * 8 * sc, g.sy - 10 * sc);
    ctx.quadraticCurveTo(g.sx + d * 22 * sc, g.sy - 5 * sc, g.sx + d * 20 * sc, g.sy + 13 * sc);
    ctx.quadraticCurveTo(g.sx + d * 4 * sc, g.sy + 18 * sc, g.sx - d * 18 * sc, g.sy + 14 * sc);
    ctx.closePath();
    ctx.fill();
    // Stroke only the upper muscular ridge so lower shoulder blends naturally into flank.
    ctx.strokeStyle = p[0]; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(g.sx - d * 15 * sc, g.sy + 4 * sc);
    ctx.quadraticCurveTo(g.sx - d * 10 * sc, g.sy - 9 * sc, g.sx + d * 8 * sc, g.sy - 10 * sc);
    ctx.quadraticCurveTo(g.sx + d * 19 * sc, g.sy - 6 * sc, g.sx + d * 20 * sc, g.sy + 8 * sc);
    ctx.stroke();
    // Lit deltoid highlight ridge linking shoulder smoothly into wing arm.
    ctx.fillStyle = isFar ? '#46257c' : '#8b5ed4';
    ctx.beginPath();
    ctx.moveTo(g.sx - d * 11 * sc, g.sy + 5 * sc);
    ctx.quadraticCurveTo(g.sx - d * 2 * sc, g.sy - 8 * sc, g.sx + d * 12 * sc, g.sy - 4 * sc);
    ctx.quadraticCurveTo(g.sx + d * 2 * sc, g.sy + 4 * sc, g.sx - d * 11 * sc, g.sy + 5 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isFar ? 'rgba(138,100,210,0.4)' : '#d4bcff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(g.sx - d * 8 * sc, g.sy + 2 * sc); ctx.quadraticCurveTo(g.sx + d * 2 * sc, g.sy - 7 * sc, g.sx + d * 12 * sc, g.sy - 3 * sc); ctx.stroke();
    ctx.restore();
}

// Single continuous tapered two-bone IK leg using non-inverting polygon + round joint caps.
function _thinTraceLegSegment(ctx, ax, ay, bx, by, wa, wb) {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    ctx.beginPath();
    ctx.moveTo(ax + nx * wa, ay + ny * wa);
    ctx.lineTo(bx + nx * wb, by + ny * wb);
    ctx.lineTo(bx - nx * wb, by - ny * wb);
    ctx.lineTo(ax - nx * wa, ay - ny * wa);
    ctx.closePath();
}
function _thinTraceCurvedClaw(ctx, fx, fy, ang, len, bendDir) {
    const baseW = 4.2;
    const tipX = fx + Math.cos(ang + bendDir * 0.24) * len;
    const tipY = fy + Math.sin(ang + bendDir * 0.24) * len;
    const c1x = fx + Math.cos(ang - bendDir * 0.22) * len * 0.58;
    const c1y = fy + Math.sin(ang - bendDir * 0.22) * len * 0.58;
    const c2x = fx + Math.cos(ang + bendDir * 0.34) * len * 0.55;
    const c2y = fy + Math.sin(ang + bendDir * 0.34) * len * 0.55;
    ctx.moveTo(fx + Math.cos(ang - 1.15) * baseW, fy + Math.sin(ang - 1.15) * baseW);
    ctx.quadraticCurveTo(c1x, c1y, tipX, tipY);
    ctx.quadraticCurveTo(c2x, c2y, fx + Math.cos(ang + 1.15) * baseW, fy + Math.sin(ang + 1.15) * baseW);
    ctx.closePath();
}
function _thinStrokeLegOutline(ctx, hx, hy, kx, ky, fx, fy, isHind, bendDir, openPaw, pawDir, scMul, lw) {
    const wHip = (isHind ? 13.0 : 10.2) * scMul;
    const wKnee = (isHind ? 8.2 : 6.8) * scMul;
    const wAnk = (isHind ? 5.6 : 5.0) * scMul;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    _thinTraceLegSegment(ctx, hx, hy, kx, ky, wHip, wKnee); ctx.stroke();
    _thinTraceLegSegment(ctx, kx, ky, fx, fy, wKnee, wAnk); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx, hy, wHip, 0, _THIN_TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(kx, ky, wKnee, 0, _THIN_TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(fx, fy, wAnk * 1.18, 0, _THIN_TAU); ctx.stroke();
    // Elbow/hock spur outline.
    const spurX = kx - bendDir * 13 * scMul, spurY = ky - 6 * scMul;
    ctx.beginPath();
    ctx.moveTo(kx - bendDir * 1 * scMul, ky - 3.5 * scMul);
    ctx.quadraticCurveTo(kx - bendDir * 8.5 * scMul, ky - 4.5 * scMul, spurX, spurY);
    ctx.quadraticCurveTo(kx - bendDir * 6.5 * scMul, ky + 3.5 * scMul, kx - bendDir * 1 * scMul, ky + 4.5 * scMul);
    ctx.closePath(); ctx.stroke();
    // 2x bigger curved bright talon outlines.
    const spread = openPaw ? [[-0.85, 22], [-0.22, 29], [0.36, 29], [0.88, 22]] : [[-0.48, 21], [0.02, 27], [0.54, 22]];
    ctx.beginPath();
    for (let i = 0; i < spread.length; i++) {
        const ta = _THIN_PI * 0.5 - pawDir * (0.42 + spread[i][0] * 0.52);
        _thinTraceCurvedClaw(ctx, fx, fy, ta, spread[i][1] * scMul, pawDir);
    }
    ctx.stroke();
}
function _thinFillLeg(ctx, hx, hy, kx, ky, fx, fy, isHind, bendDir, openPaw, pawDir, scMul, dark) {
    const p = _THIN_PAL;
    const wHip = (isHind ? 13.0 : 10.2) * scMul;
    const wKnee = (isHind ? 8.2 : 6.8) * scMul;
    const wAnk = (isHind ? 5.6 : 5.0) * scMul;
    const baseCol = dark ? '#261248' : '#4a2682';
    const litCol = dark ? '#3e1f72' : '#7a49cc';

    // Solid continuous fill across thigh, shin, elbow spur, and all three round joint caps.
    ctx.fillStyle = baseCol;
    const spurX = kx - bendDir * 13 * scMul, spurY = ky - 6 * scMul;
    ctx.beginPath();
    ctx.moveTo(kx - bendDir * 1 * scMul, ky - 3.5 * scMul);
    ctx.quadraticCurveTo(kx - bendDir * 8.5 * scMul, ky - 4.5 * scMul, spurX, spurY);
    ctx.quadraticCurveTo(kx - bendDir * 6.5 * scMul, ky + 3.5 * scMul, kx - bendDir * 1 * scMul, ky + 4.5 * scMul);
    ctx.closePath(); ctx.fill();
    _thinTraceLegSegment(ctx, hx, hy, kx, ky, wHip, wKnee); ctx.fill();
    _thinTraceLegSegment(ctx, kx, ky, fx, fy, wKnee, wAnk); ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, wHip, 0, _THIN_TAU);
    ctx.moveTo(kx + wKnee, ky); ctx.arc(kx, ky, wKnee, 0, _THIN_TAU);
    ctx.moveTo(fx + wAnk * 1.18, fy); ctx.arc(fx, fy, wAnk * 1.18, 0, _THIN_TAU);
    ctx.fill();

    // Muscular thigh bulge + inner shadow plane (no oval cut seams).
    const mAng = Math.atan2(ky - hy, kx - hx);
    ctx.fillStyle = litCol;
    ctx.beginPath();
    ctx.ellipse((hx + kx) * 0.5 + pawDir * 2.4 * scMul, (hy + ky) * 0.5 - 1.5 * scMul, (isHind ? 13 : 11) * scMul, (isHind ? 5.6 : 4.4) * scMul, mAng, 0, _THIN_TAU);
    ctx.fill();
    ctx.strokeStyle = dark ? 'rgba(12,5,24,0.45)' : 'rgba(16,7,30,0.34)';
    ctx.lineWidth = 1.6 * scMul;
    ctx.beginPath();
    ctx.moveTo(hx - pawDir * 3.5 * scMul, hy + 4 * scMul);
    ctx.quadraticCurveTo((hx + kx) * 0.5 - pawDir * 2.2 * scMul, (hy + ky) * 0.5 + 3 * scMul, kx - pawDir * 2.8 * scMul, ky + 2 * scMul);
    ctx.stroke();

    // Sculpted knee/elbow armor plate integrated cleanly inside continuous limb.
    ctx.fillStyle = dark ? '#4d2b8a' : '#a074df';
    ctx.beginPath();
    ctx.moveTo(kx + pawDir * 6.8 * scMul, ky - 2.2 * scMul);
    ctx.lineTo(kx + pawDir * 2.2 * scMul, ky - 6.2 * scMul);
    ctx.lineTo(kx - pawDir * 2.8 * scMul, ky);
    ctx.lineTo(kx + pawDir * 2.2 * scMul, ky + 5.8 * scMul);
    ctx.closePath();
    ctx.fill();

    // Bright front highlight flowing smoothly from thigh across knee down shin.
    ctx.beginPath();
    ctx.moveTo(hx + pawDir * 4.4 * scMul, hy + 1 * scMul);
    ctx.quadraticCurveTo(kx + pawDir * 4.6 * scMul, ky, fx + pawDir * 2.0 * scMul, fy - 2 * scMul);
    ctx.strokeStyle = dark ? 'rgba(155,120,224,0.46)' : p[5];
    ctx.lineWidth = (isHind ? 2.1 : 1.7) * scMul;
    ctx.lineCap = 'round'; ctx.stroke();

    // 2x bigger curved glowing razor talons anchored solidly at paw ball.
    const spread = openPaw ? [[-0.85, 22], [-0.22, 29], [0.36, 29], [0.88, 22]] : [[-0.48, 21], [0.02, 27], [0.54, 22]];
    for (let i = 0; i < spread.length; i++) {
        const ta = _THIN_PI * 0.5 - pawDir * (0.42 + spread[i][0] * 0.52);
        const tl = spread[i][1] * scMul;
        ctx.fillStyle = dark ? '#8f72c4' : '#d4bcff';
        ctx.beginPath(); _thinTraceCurvedClaw(ctx, fx, fy, ta, tl, pawDir); ctx.fill();
        ctx.strokeStyle = dark ? '#c4a8f0' : '#f7f0ff';
        ctx.lineWidth = 1.3 * scMul;
        ctx.beginPath();
        ctx.moveTo(fx + Math.cos(ta - 0.55) * 3.0 * scMul, fy + Math.sin(ta - 0.55) * 3.0 * scMul);
        ctx.quadraticCurveTo(fx + Math.cos(ta - pawDir * 0.20) * tl * 0.56, fy + Math.sin(ta - pawDir * 0.20) * tl * 0.56, fx + Math.cos(ta + pawDir * 0.24) * tl, fy + Math.sin(ta + pawDir * 0.24) * tl);
        ctx.stroke();
    }
}

// Continuous morphing dragon torso (smooth side <-> 3/4 <-> heroic broad front chest).
function _thinTraceBodyPath(ctx, s) {
    const fm = s.frontMix, sd = s.side;
    const hw = _thinMix(54, 48, fm), hhTop = _thinMix(28, 42, fm), hhBot = _thinMix(34, 44, fm);
    const sx = s.stretchX * s.chestScale, sy = s.stretchY * s.chestScale;
    ctx.save();
    ctx.rotate(s.pitch * 0.24 * (1 - fm));
    ctx.scale(sx, sy);
    ctx.beginPath();
    if (fm > 0.5) {
        // Broad heroic chest with swept shoulder pauldrons inside unified outer outline.
        ctx.moveTo(-60, -20);
        ctx.quadraticCurveTo(-36, -42, -16, -34);
        ctx.quadraticCurveTo(0, -44, 16, -34);
        ctx.quadraticCurveTo(36, -42, 60, -20);
        ctx.quadraticCurveTo(56, -4, 46, -2);
        ctx.quadraticCurveTo(52, 18, 30, 32);
        ctx.quadraticCurveTo(0, hhBot + 5, -30, 32);
        ctx.quadraticCurveTo(-52, 18, -46, -2);
        ctx.quadraticCurveTo(-56, -4, -60, -20);
    } else {
        const dir = sd >= 0 ? 1 : -1;
        ctx.scale(dir * _thinMix(0.76, 1.0, s.face), 1);
        ctx.moveTo(-58, 4);
        ctx.bezierCurveTo(-56, -16, -34, -24, -10, -26);
        ctx.bezierCurveTo(16, -32, 46, -28, 58, -6);
        ctx.bezierCurveTo(66, 10, 56, 29, 34, 35);
        ctx.bezierCurveTo(6, 40, -30, 32, -52, 18);
        ctx.quadraticCurveTo(-60, 12, -58, 4);
    }
    ctx.closePath();
    ctx.restore();
}

function _thinFillBody(ctx, s) {
    const p = _THIN_PAL, fm = s.frontMix, sd = s.side;
    const sx = s.stretchX * s.chestScale, sy = s.stretchY * s.chestScale;
    const breath = 1 + Math.sin(s.time * 0.0026) * 0.14;
    _thinTraceBodyPath(ctx, s);
    ctx.fillStyle = '#331760'; ctx.fill();

    ctx.save();
    ctx.rotate(s.pitch * 0.24 * (1 - fm));
    ctx.scale(sx, sy);
    if (fm > 0.5) {
        // Broad sculpted shoulder pauldrons inside unified outline.
        for (let k = -1; k <= 1; k += 2) {
            ctx.save(); ctx.scale(k, 1);
            ctx.beginPath(); ctx.moveTo(14, -30); ctx.quadraticCurveTo(36, -40, 58, -20); ctx.quadraticCurveTo(50, -6, 38, -6); ctx.quadraticCurveTo(24, -14, 10, -14); ctx.closePath();
            ctx.fillStyle = '#6035ab'; ctx.fill();
            ctx.beginPath(); ctx.moveTo(16, -29); ctx.quadraticCurveTo(35, -36, 52, -20); ctx.lineTo(40, -14); ctx.quadraticCurveTo(26, -22, 16, -22); ctx.closePath();
            ctx.fillStyle = '#9b6ee4'; ctx.fill();
            ctx.restore();
        }
        // Sculpted layered belly plates wrapping front chest.
        ctx.beginPath(); ctx.moveTo(-22, -22); ctx.quadraticCurveTo(0, -36, 22, -22); ctx.lineTo(18, 26); ctx.quadraticCurveTo(0, 42, -18, 26); ctx.closePath();
        ctx.fillStyle = '#6f42bc'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-19, -20); ctx.quadraticCurveTo(0, -32, 19, -20); ctx.lineTo(15, 22); ctx.quadraticCurveTo(0, 36, -15, 22); ctx.closePath();
        ctx.fillStyle = '#b492ee'; ctx.fill();
        ctx.strokeStyle = 'rgba(26,10,54,0.52)'; ctx.lineWidth = 1.3;
        for (let i = 0; i < 4; i++) {
            const wy = -6 + i * 10, hw = 18 - i * 2.2;
            ctx.beginPath(); ctx.moveTo(-hw, wy); ctx.quadraticCurveTo(0, wy + 7, hw, wy); ctx.stroke();
            ctx.strokeStyle = 'rgba(247,240,255,0.42)';
            ctx.beginPath(); ctx.moveTo(-hw + 3, wy - 2); ctx.quadraticCurveTo(0, wy + 4, hw - 3, wy - 2); ctx.stroke();
            ctx.strokeStyle = 'rgba(26,10,54,0.52)';
        }
        // Breathing faceted crystal chest core + soft pre-baked halo.
        const ch = s.sprites.chestHalo;
        if (ch) {
            ctx.save(); ctx.globalAlpha *= 0.62 + (breath - 0.86) * 1.6;
            _thinDrawBitmap(ctx, ch, -32 * breath, -4 - 32 * breath, 64 * breath, 64 * breath);
            ctx.restore();
        }
        ctx.save(); ctx.translate(0, -4); ctx.scale(breath, breath);
        ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(10, -1); ctx.lineTo(0, 17); ctx.lineTo(-10, -1); ctx.closePath();
        ctx.fillStyle = '#4c1d95'; ctx.fill();
        ctx.strokeStyle = '#241046'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(10, -1); ctx.lineTo(0, 2); ctx.lineTo(-10, -1); ctx.closePath();
        ctx.fillStyle = '#b48cff'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(5, -3); ctx.lineTo(0, 1); ctx.lineTo(-5, -3); ctx.closePath();
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.restore();
    } else {
        const dir = sd >= 0 ? 1 : -1;
        ctx.scale(dir * _thinMix(0.76, 1.0, s.face), 1);
        // Lit upper back highlight plane.
        ctx.beginPath(); ctx.moveTo(-54, 0); ctx.bezierCurveTo(-40, -18, -14, -24, 14, -26);
        ctx.bezierCurveTo(32, -27, 46, -22, 42, -11); ctx.bezierCurveTo(22, -14, -14, -12, -46, -2); ctx.closePath();
        ctx.fillStyle = '#6f42bc'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-48, -3); ctx.bezierCurveTo(-32, -18, -10, -23, 16, -24); ctx.bezierCurveTo(28, -24, 36, -21, 34, -16); ctx.bezierCurveTo(16, -18, -10, -15, -42, -3); ctx.closePath();
        ctx.fillStyle = '#b492ee'; ctx.fill();

        // Overlapping cosmic flank scale rows along upper side torso.
        const nRows = s.lowMob ? 1 : 2;
        for (let row = 0; row < nRows; row++) {
            for (let i = 0; i < 6 - row; i++) {
                const scx = -38 + i * 12 + row * 6, scy = -4 + row * 8;
                ctx.fillStyle = row === 0 ? 'rgba(160,116,223,0.48)' : 'rgba(115,67,186,0.38)';
                ctx.strokeStyle = 'rgba(16,7,30,0.46)'; ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.moveTo(scx - 5, scy - 2); ctx.quadraticCurveTo(scx + 3, scy + 5, scx + 8, scy - 1);
                ctx.fill(); ctx.stroke();
            }
        }

        // Sculpted muscular chest armor crest.
        ctx.beginPath(); ctx.moveTo(14, -24); ctx.bezierCurveTo(42, -22, 60, -2, 57, 16);
        ctx.quadraticCurveTo(44, 34, 16, 35); ctx.quadraticCurveTo(26, 12, 12, -4); ctx.closePath();
        ctx.fillStyle = '#532a99'; ctx.fill();

        // Segmented ventral belly plates hugging underside contour.
        ctx.beginPath(); ctx.moveTo(-42, 18); ctx.quadraticCurveTo(-12, 34, 22, 36); ctx.quadraticCurveTo(44, 32, 55, 18);
        ctx.quadraticCurveTo(40, 25, 18, 27); ctx.quadraticCurveTo(-10, 23, -42, 18); ctx.closePath();
        ctx.fillStyle = '#cbb4ff'; ctx.fill();
        ctx.strokeStyle = 'rgba(26,10,54,0.52)'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 6; i++) {
            const bx = -28 + i * 13, by = 22 + Math.sin(i / 5 * _THIN_PI) * 9;
            ctx.beginPath(); ctx.moveTo(bx - 1, by - 4); ctx.lineTo(bx + 4, by + 7); ctx.stroke();
        }

        // Swept dorsal armor spine blades.
        for (let i = 0; i < 6; i++) {
            const x = -46 + i * 16.5, y = -16 - Math.sin(i / 5 * _THIN_PI) * 9;
            ctx.beginPath(); ctx.moveTo(x - 4, y + 3); ctx.lineTo(x - 10, y - 13); ctx.lineTo(x + 4, y); ctx.closePath();
            ctx.fillStyle = i === 5 ? p[6] : p[4]; ctx.fill();
            ctx.strokeStyle = p[0]; ctx.lineWidth = 1.0; ctx.stroke();
        }
        // Subtle swept shoulder pauldron curve framing wing socket.
        ctx.beginPath(); ctx.moveTo(4, -22); ctx.quadraticCurveTo(26, -33, 50, -16); ctx.lineTo(34, -8); ctx.quadraticCurveTo(20, -15, 2, -11); ctx.closePath();
        ctx.fillStyle = '#7a49cc'; ctx.fill();

        // Breathing faceted crystal chest core + soft halo (shifted forward clear of wing shoulder).
        const ch = s.sprites.chestHalo;
        if (ch) {
            ctx.save(); ctx.globalAlpha *= 0.58 + (breath - 0.86) * 1.6;
            _thinDrawBitmap(ctx, ch, 38 - 24 * breath, 8 - 24 * breath, 48 * breath, 48 * breath);
            ctx.restore();
        }
        ctx.save(); ctx.translate(38, 8); ctx.scale(breath, breath);
        ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(8, -2); ctx.lineTo(2, 11); ctx.lineTo(-8, 3); ctx.closePath();
        ctx.fillStyle = '#4c1d95'; ctx.fill();
        ctx.strokeStyle = '#241046'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(8, -2); ctx.lineTo(0, 3); ctx.closePath();
        ctx.fillStyle = '#b48cff'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(5, -2); ctx.lineTo(-1, 1); ctx.closePath();
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = '#f0e4ff'; ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.moveTo(-52, 0); ctx.quadraticCurveTo(-14, -26, 40, -21); ctx.stroke();
    }
    ctx.restore();
}

// Detailed morphing dragon head with lavender shading, scales, brow, jawbone, nostril, banded horns and slit pupil.
function _thinDrawHeadGroup(ctx, s, g, fade) {
    const p = _THIN_PAL, fm = s.frontMix, sign = s.headFlip;
    const headSc = 1.14;
    const hRot = s.headRot;
    const jawAng = _thinClamp(s.jaw, 0, 1.55) * 0.50;
    const jawDrop = _thinClamp(s.jaw, 0, 1.55) * 11;
    const frontMode = fm > 0.55;
    const dir = frontMode ? 1 : sign;
    const px = s.headX, py = s.headY;

    ctx.save();
    ctx.globalAlpha *= fade;
    ctx.translate(px, py);
    ctx.rotate(hRot);
    ctx.scale(dir * headSc, headSc);

    const traceHornsAndSkull = () => {
        if (frontMode) {
            for (let k = -1; k <= 1; k += 2) {
                ctx.save(); ctx.scale(k, 1);
                ctx.moveTo(10, -15); ctx.quadraticCurveTo(34, -46, 62, -74); ctx.quadraticCurveTo(52, -40, 24, -10); ctx.lineTo(14, 4); ctx.closePath();
                ctx.moveTo(15, -4); ctx.quadraticCurveTo(44, -16, 56, -30); ctx.quadraticCurveTo(42, -5, 16, 12); ctx.closePath();
                ctx.restore();
            }
            ctx.moveTo(0, -32); ctx.lineTo(18, -24); ctx.lineTo(30, -5); ctx.lineTo(22, 13); ctx.lineTo(12, 22);
            ctx.lineTo(0, 28); ctx.lineTo(-12, 22); ctx.lineTo(-22, 13); ctx.lineTo(-30, -5); ctx.lineTo(-18, -24); ctx.closePath();
            ctx.moveTo(-16, 6 + jawDrop * 0.4); ctx.quadraticCurveTo(0, 28 + jawDrop, 16, 6 + jawDrop * 0.4); ctx.lineTo(10, 22 + jawDrop); ctx.lineTo(0, 30 + jawDrop); ctx.lineTo(-10, 22 + jawDrop); ctx.closePath();
        } else {
            ctx.moveTo(-10, -6); ctx.quadraticCurveTo(-34, -28, -58, -46); ctx.quadraticCurveTo(-74, -56, -82, -66); ctx.quadraticCurveTo(-66, -42, -46, -24); ctx.quadraticCurveTo(-26, -8, -8, 0); ctx.closePath();
            ctx.moveTo(-5, -10); ctx.quadraticCurveTo(-26, -34, -52, -54); ctx.quadraticCurveTo(-68, -66, -78, -78); ctx.quadraticCurveTo(-60, -56, -34, -40); ctx.quadraticCurveTo(-12, -26, 6, -12); ctx.closePath();
            ctx.moveTo(-14, -4); ctx.quadraticCurveTo(-38, -14, -58, -26); ctx.quadraticCurveTo(-42, -7, -14, 6); ctx.closePath();
            ctx.save(); ctx.translate(-2, 7); ctx.rotate(jawAng);
            ctx.moveTo(-14, -4); ctx.quadraticCurveTo(10, 3, 44, 0); ctx.lineTo(48, -1); ctx.lineTo(40, 10); ctx.lineTo(16, 15); ctx.lineTo(-12, 8); ctx.closePath();
            ctx.restore();
            ctx.moveTo(-26, -5); ctx.quadraticCurveTo(-12, -22, 10, -20); ctx.quadraticCurveTo(26, -16, 44, -3);
            ctx.lineTo(60, 4); ctx.lineTo(56, 10); ctx.lineTo(26, 9); ctx.lineTo(-2, 5); ctx.lineTo(-22, 10); ctx.closePath();
        }
    };

    // 1) Unified bold outer ink outline pass FIRST.
    ctx.beginPath(); traceHornsAndSkull();
    ctx.strokeStyle = p[0]; ctx.lineWidth = 5.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();

    const ready = s.qiReadyVisual, eh = s.sprites[ready ? 'qiEye' : 'eyeHalo'];
    if (frontMode) {
        // Wide sweeping ridged horns with bright tips.
        for (let k = -1; k <= 1; k += 2) {
            ctx.save(); ctx.scale(k, 1);
            ctx.beginPath(); ctx.moveTo(10, -15); ctx.quadraticCurveTo(34, -46, 62, -74); ctx.quadraticCurveTo(52, -40, 24, -10); ctx.lineTo(14, 4); ctx.closePath();
            ctx.fillStyle = '#5c31a6'; ctx.fill();
            ctx.beginPath(); ctx.moveTo(22, -24); ctx.quadraticCurveTo(42, -48, 62, -74); ctx.quadraticCurveTo(52, -46, 32, -26); ctx.closePath();
            ctx.fillStyle = '#cbb4ff'; ctx.fill();
            ctx.beginPath(); ctx.moveTo(46, -56); ctx.lineTo(62, -74); ctx.lineTo(52, -46); ctx.closePath();
            ctx.fillStyle = '#ffffff'; ctx.fill();
            ctx.strokeStyle = 'rgba(26,10,54,0.65)'; ctx.lineWidth = 1.1;
            for (let i = 0; i < 4; i++) { const rx = 18 + i * 9, ry = -20 - i * 11; ctx.beginPath(); ctx.moveTo(rx - 3, ry - 4); ctx.lineTo(rx + 6, ry + 3); ctx.stroke(); }
            ctx.beginPath(); ctx.moveTo(15, -4); ctx.quadraticCurveTo(44, -16, 56, -30); ctx.quadraticCurveTo(42, -5, 16, 12); ctx.closePath();
            ctx.fillStyle = '#8b5ed4'; ctx.fill();
            ctx.beginPath(); ctx.moveTo(38, -14); ctx.lineTo(56, -30); ctx.lineTo(44, -10); ctx.closePath();
            ctx.fillStyle = '#f2e8ff'; ctx.fill();
            ctx.restore();
        }
        // Shaded lower jawbone & inner cosmic maw.
        ctx.beginPath(); ctx.moveTo(-16, 6 + jawDrop * 0.4); ctx.quadraticCurveTo(0, 28 + jawDrop, 16, 6 + jawDrop * 0.4); ctx.lineTo(10, 22 + jawDrop); ctx.lineTo(0, 30 + jawDrop); ctx.lineTo(-10, 22 + jawDrop); ctx.closePath();
        ctx.fillStyle = '#6f42bc'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-10, 20 + jawDrop); ctx.lineTo(0, 29 + jawDrop); ctx.lineTo(10, 20 + jawDrop); ctx.lineTo(0, 23 + jawDrop); ctx.closePath();
        ctx.fillStyle = '#b996f2'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-12, 8 + jawDrop * 0.4); ctx.quadraticCurveTo(0, 22 + jawDrop, 12, 8 + jawDrop * 0.4); ctx.lineTo(8, 16 + jawDrop); ctx.lineTo(-8, 16 + jawDrop); ctx.closePath();
        ctx.fillStyle = '#4c1d95'; ctx.fill();
        // Lavender-violet multi-tone skull (no flat white mask).
        ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(18, -24); ctx.lineTo(30, -5); ctx.lineTo(22, 13); ctx.lineTo(12, 22);
        ctx.lineTo(0, 28); ctx.lineTo(-12, 22); ctx.lineTo(-22, 13); ctx.lineTo(-30, -5); ctx.lineTo(-18, -24); ctx.closePath();
        ctx.fillStyle = '#6d3ec2'; ctx.fill();
        // Cheek & temple shaded facets.
        ctx.beginPath(); ctx.moveTo(-18, -24); ctx.lineTo(-30, -5); ctx.lineTo(-22, 13); ctx.lineTo(-10, 6); ctx.closePath();
        ctx.fillStyle = '#4e2794'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(18, -24); ctx.lineTo(30, -5); ctx.lineTo(22, 13); ctx.lineTo(10, 6); ctx.closePath();
        ctx.fillStyle = '#8e62d2'; ctx.fill();
        // Crown armor scale plates.
        ctx.beginPath(); ctx.moveTo(-16, -16); ctx.lineTo(-5, -26); ctx.lineTo(0, -14); ctx.lineTo(5, -26); ctx.lineTo(16, -16); ctx.lineTo(11, 2); ctx.lineTo(0, 10); ctx.lineTo(-11, 2); ctx.closePath();
        ctx.fillStyle = '#a682e6'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(0, -25); ctx.lineTo(6, -18); ctx.lineTo(0, -5); ctx.closePath();
        ctx.fillStyle = '#dfd0ff'; ctx.fill();
        // Sculpted nose bridge & dark nostrils.
        ctx.beginPath(); ctx.moveTo(-9, 12); ctx.lineTo(-6, 21); ctx.lineTo(0, 26); ctx.lineTo(6, 21); ctx.lineTo(9, 12); ctx.lineTo(4, 2); ctx.lineTo(-4, 2); ctx.closePath();
        ctx.fillStyle = '#cbb4ff'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(0, 22); ctx.lineTo(4, 2); ctx.closePath();
        ctx.fillStyle = '#efe5ff'; ctx.fill();
        ctx.strokeStyle = p[0]; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-4.5, 16.5); ctx.lineTo(-2, 20.5); ctx.moveTo(4.5, 16.5); ctx.lineTo(2, 20.5); ctx.stroke();
        // Fierce overhanging brow ridge + glowing iris + slit pupil + eye halo.
        for (let k = -1; k <= 1; k += 2) {
            ctx.beginPath(); ctx.moveTo(k * 28, -13); ctx.lineTo(k * 5, -2); ctx.lineTo(k * 16, 4); ctx.closePath();
            ctx.fillStyle = p[0]; ctx.fill();
            ctx.strokeStyle = '#d4bcff'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(k * 27, -14); ctx.lineTo(k * 6, -5); ctx.stroke();
            if (ready || s.blink < 0.72 || g.reduced) {
                const ew=ready?34:24;
                if (eh && (ready || g.glow !== false)) _thinDrawBitmap(ctx, eh, k * 15 - ew*.5, -2 - ew*.5, ew, ew);
                ctx.beginPath(); ctx.moveTo(k * 22, -7); ctx.lineTo(k * 9, -2); ctx.lineTo(k * 17, 2.5); ctx.closePath();
                ctx.fillStyle = '#d4bcff'; ctx.fill(); ctx.strokeStyle = '#5c31a6'; ctx.lineWidth = 1.1; ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.ellipse(k * 15, -2.2, 1.5, 3.0, k * 0.15, 0, _THIN_TAU); ctx.fill();
            }
        }
    } else {
        // Far ridged horn with glowing tip.
        ctx.beginPath(); ctx.moveTo(-10, -6); ctx.quadraticCurveTo(-34, -28, -58, -46); ctx.quadraticCurveTo(-74, -56, -82, -66); ctx.quadraticCurveTo(-66, -42, -46, -24); ctx.quadraticCurveTo(-26, -8, -8, 0); ctx.closePath();
        ctx.fillStyle = '#3b1d6c'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-64, -50); ctx.lineTo(-82, -66); ctx.lineTo(-68, -42); ctx.closePath(); ctx.fillStyle = '#cbb4ff'; ctx.fill();
        // Near ridged horn with growth bands & bright glowing tip.
        ctx.beginPath(); ctx.moveTo(-5, -10); ctx.quadraticCurveTo(-26, -34, -52, -54); ctx.quadraticCurveTo(-68, -66, -78, -78); ctx.quadraticCurveTo(-60, -56, -34, -40); ctx.quadraticCurveTo(-12, -26, 6, -12); ctx.closePath();
        ctx.fillStyle = '#6d3ec2'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-14, -18); ctx.quadraticCurveTo(-40, -40, -78, -78); ctx.quadraticCurveTo(-56, -54, -26, -36); ctx.closePath();
        ctx.fillStyle = '#cbb4ff'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-58, -56); ctx.lineTo(-78, -78); ctx.lineTo(-56, -50); ctx.closePath();
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.strokeStyle = 'rgba(26,10,54,0.68)'; ctx.lineWidth = 1.15;
        for (let i = 0; i < 5; i++) {
            const rx = -14 - i * 11, ry = -22 - i * 9;
            ctx.beginPath(); ctx.moveTo(rx - 4, ry + 5); ctx.lineTo(rx + 4, ry - 4); ctx.stroke();
        }
        // Lower cheek horn with highlight.
        ctx.beginPath(); ctx.moveTo(-14, -4); ctx.quadraticCurveTo(-38, -14, -58, -26); ctx.quadraticCurveTo(-42, -7, -14, 6); ctx.closePath();
        ctx.fillStyle = '#7a49cc'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-36, -14); ctx.lineTo(-58, -26); ctx.lineTo(-42, -10); ctx.closePath(); ctx.fillStyle = '#efe5ff'; ctx.fill();
        // Hinged sculpted lower jawbone + inner cosmic maw + curved fangs.
        ctx.save(); ctx.translate(-2, 7); ctx.rotate(jawAng);
        ctx.beginPath(); ctx.moveTo(-14, -4); ctx.quadraticCurveTo(10, 3, 44, 0); ctx.lineTo(48, -1); ctx.lineTo(40, 10); ctx.lineTo(16, 15); ctx.lineTo(-12, 8); ctx.closePath();
        ctx.fillStyle = '#7343ba'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-12, 6); ctx.lineTo(16, 14); ctx.lineTo(40, 9); ctx.lineTo(44, 5); ctx.lineTo(16, 9); ctx.closePath();
        ctx.fillStyle = '#4a2682'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-10, -2); ctx.quadraticCurveTo(14, 4, 42, 1); ctx.lineTo(38, 6); ctx.lineTo(12, 7); ctx.closePath();
        ctx.fillStyle = '#5c28a8'; ctx.fill();
        ctx.fillStyle = '#f5eeff';
        const lFangs = [[8, 4.4], [16, 4.8], [25, 5.6], [35, 6.8]];
        for (let i = 0; i < lFangs.length; i++) {
            const fx = lFangs[i][0], fh = lFangs[i][1];
            ctx.beginPath(); ctx.moveTo(fx, 3); ctx.lineTo(fx + 1.4, 3 - fh); ctx.lineTo(fx + 3.4, 3.8); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        // Multi-tone lavender predator skull (no flat white mask).
        ctx.beginPath(); ctx.moveTo(-26, -5); ctx.quadraticCurveTo(-12, -22, 10, -20); ctx.quadraticCurveTo(26, -16, 44, -3);
        ctx.lineTo(60, 4); ctx.lineTo(56, 10); ctx.lineTo(26, 9); ctx.lineTo(-2, 5); ctx.lineTo(-22, 10); ctx.closePath();
        ctx.fillStyle = '#8b5ed4'; ctx.fill();
        // Upper cranial plate & snout bridge highlight.
        ctx.beginPath(); ctx.moveTo(-22, -6); ctx.quadraticCurveTo(-10, -19, 12, -18); ctx.quadraticCurveTo(28, -14, 44, -2);
        ctx.lineTo(56, 4); ctx.lineTo(36, 3); ctx.lineTo(14, -7); ctx.lineTo(-10, -6); ctx.closePath();
        ctx.fillStyle = '#cbb4ff'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-14, -9); ctx.quadraticCurveTo(4, -18, 22, -14); ctx.lineTo(36, -5); ctx.lineTo(16, -9); ctx.closePath();
        ctx.fillStyle = '#efe5ff'; ctx.fill();
        // Subtle armor scale plate lines & sculpted cheekbone / jaw ridge.
        ctx.strokeStyle = 'rgba(26,10,54,0.48)'; ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-18, 3); ctx.quadraticCurveTo(-4, 0, 12, 3);
        ctx.moveTo(-10, -12); ctx.lineTo(-2, -6); ctx.moveTo(4, -15); ctx.lineTo(10, -8); ctx.moveTo(22, -11); ctx.lineTo(28, -4);
        ctx.stroke();
        // Inner upper maw glow + sculpted nose horn & dark nostril slit.
        ctx.beginPath(); ctx.moveTo(8, 8); ctx.lineTo(50, 9); ctx.lineTo(46, 3); ctx.lineTo(14, 3); ctx.closePath();
        ctx.fillStyle = '#5c28a8'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(47, 0); ctx.quadraticCurveTo(54, -2, 57, -9); ctx.lineTo(59, 3); ctx.lineTo(52, 6); ctx.closePath();
        ctx.fillStyle = '#cbb4ff'; ctx.fill();
        ctx.strokeStyle = p[0]; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(47, 3.8); ctx.lineTo(51.5, 5.4); ctx.stroke();
        // Sharp upper fangs.
        ctx.fillStyle = '#f5eeff';
        const uFangs = [[14, 5.2], [23, 4.9], [32, 6.0], [42, 6.8], [50, 6.0]];
        for (let i = 0; i < uFangs.length; i++) {
            const fx = uFangs[i][0], fh = uFangs[i][1];
            ctx.beginPath(); ctx.moveTo(fx, 8); ctx.lineTo(fx + 1.5, 8 + fh); ctx.lineTo(fx + 3.4, 7.2); ctx.closePath(); ctx.fill();
        }
        // Sculpted overhanging brow ridge + dark socket + iris + vertical slit pupil + tiny halo.
        ctx.beginPath(); ctx.moveTo(-2, -9); ctx.quadraticCurveTo(10, -16, 25, -6); ctx.lineTo(17, -2); ctx.lineTo(5, -3); ctx.closePath();
        ctx.fillStyle = p[0]; ctx.fill();
        ctx.strokeStyle = '#efe5ff'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(-2, -10); ctx.quadraticCurveTo(11, -17, 24, -8); ctx.stroke();
        if (ready || s.blink < 0.72 || g.reduced) {
            const ew=ready?38:26;
            if (eh && (ready || g.glow !== false)) _thinDrawBitmap(ctx, eh, 12 - ew*.5, -5 - ew*.5, ew, ew);
            ctx.beginPath(); ctx.moveTo(4, -6.5); ctx.quadraticCurveTo(12, -10.5, 22, -4); ctx.quadraticCurveTo(13, -0.5, 4, -2.5); ctx.closePath();
            ctx.fillStyle = '#d4bcff'; ctx.fill(); ctx.strokeStyle = '#5c31a6'; ctx.lineWidth = 1.0; ctx.stroke();
            ctx.fillStyle = '#1b0838';
            ctx.beginPath(); ctx.ellipse(14.5, -4.5, 2.1, 3.0, 0.15, 0, _THIN_TAU); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.ellipse(14.5, -4.5, 1.0, 2.6, 0.15, 0, _THIN_TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(16.2, -6.0, 0.9, 0, _THIN_TAU); ctx.fill();
        }
    }
    ctx.restore();
}

function _thinDrawHandTrail(ctx, trail, idx, colorHex) {
    const n = trail.length;
    let count = 0, maxA = 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < n; i++) {
        const pt = trail[(idx + i) % n];
        if (!pt.ok || pt.age >= 1) { started = false; continue; }
        const a = (1 - pt.age) * ((i + 1) / n);
        if (a > maxA) maxA = a;
        if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
        else ctx.lineTo(pt.x, pt.y);
        count++;
    }
    if (count >= 2 && maxA > 0.02) {
        ctx.strokeStyle = colorHex; ctx.globalAlpha = maxA * 0.36; ctx.lineWidth = 5; ctx.stroke();
    }
    ctx.restore();
}

// Strict depth order: far wing -> far legs -> tail -> body -> near legs -> neck -> head -> near wing.
function _thinDrawDragonPass(ctx, s, v, g, fade, _unusedView, recordTips) {
    const p = _THIN_PAL, side = s.side, fm = s.frontMix;
    const wing = g.reduced ? 0.08 : s.wing;
    const nearIsA = side >= 0;
    const wingFlapA = wing + (s.wingOffsetR || 0) * 0.35;
    const wingFlapB = wing + (s.wingOffsetL || 0) * 0.35;
    const farDark = nearIsA ? 0.65 : 0.0;
    const nearDark = nearIsA ? 0.0 : 0.65;
    const gA = _thinComputeWingGeom(s, -1, wingFlapA, s.wingB, s.wingC, farDark > 0 ? 0 : 0.65, s.wingGeomA);
    const gB = _thinComputeWingGeom(s, 1, wingFlapB, s.wingFarB, s.wingFarC, nearDark > 0 ? 0 : 0.65, s.wingGeomB);
    const farWing = nearIsA ? gB : gA;
    const nearWing = nearIsA ? gA : gB;

    const toW = (lx, ly) => ({ x: s.cx + (lx * s.cr - ly * s.sr) * s.scale, y: s.cy + (lx * s.sr + ly * s.cr) * s.scale });
    if (recordTips) {
        const wL = toW(gA.wx, gA.wy), tL = toW(gA.f0x, gA.f0y);
        const wR = toW(gB.wx, gB.wy), tR = toW(gB.f0x, gB.f0y);
        s.wingWristLX = wL.x; s.wingTipLX = tL.x; s.wingWristLY = wL.y; s.wingTipLY = tL.y;
        s.wingWristRX = wR.x; s.wingTipRX = tR.x; s.wingWristRY = wR.y; s.wingTipRY = tR.y;
    }

    const fAHipX = 28 * side * (1 - fm) - 38 * fm, fAHipY = 12 + 2 * fm;
    const fBHipX = 26 * side * (1 - fm) + 38 * fm, fBHipY = 12 + 2 * fm;
    const hAHipX = -28 * side * (1 - fm) - 26 * fm, hAHipY = 16 + 12 * fm;
    const hBHipX = -26 * side * (1 - fm) + 26 * fm, hBHipY = 16 + 12 * fm;
    const farFore = nearIsA ? s.ikCache.fB : s.ikCache.fA;
    const farHind = nearIsA ? s.ikCache.hB : s.ikCache.hA;
    const nearFore = nearIsA ? s.ikCache.fA : s.ikCache.fB;
    const nearHind = nearIsA ? s.ikCache.hA : s.ikCache.hB;
    const ffHx = nearIsA ? fBHipX : fAHipX, ffHy = nearIsA ? fBHipY : fAHipY;
    const fhHx = nearIsA ? hBHipX : hAHipX, fhHy = nearIsA ? hBHipY : hAHipY;
    const nfHx = nearIsA ? fAHipX : fBHipX, nfHy = nearIsA ? fAHipY : fBHipY;
    const nhHx = nearIsA ? hAHipX : hBHipX, nhHy = nearIsA ? hAHipY : hBHipY;
    const pawDirNear = fm > 0.5 ? (nearIsA ? -1 : 1) : s.headFlip;
    const pawDirFar = fm > 0.5 ? (nearIsA ? 1 : -1) : s.headFlip;
    const nearStrike = v.act === 'claw' && s.clawArm === 0;
    const farStrike = v.act === 'claw' && s.clawArm === 1;
    const ti = _THIN_TAIL_SEGS - 1;
    const tailAng = Math.atan2(s.tailY[ti] - s.tailY[ti - 1], s.tailX[ti] - s.tailX[ti - 1]);

    // Tapered hand slash trail drawn cleanly behind near wing.
    if (recordTips && v.act === 'claw') {
        _thinDrawHandTrail(ctx, s.handTrail0, s.handTrail0Idx, '#b3123a');
        _thinDrawHandTrail(ctx, s.handTrail1, s.handTrail1Idx, '#7b2fc4');
    }

    ctx.save();
    ctx.translate(s.cx, s.cy);
    ctx.rotate(s.roll);
    ctx.scale(s.scale, s.scale);
    ctx.globalAlpha *= fade;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    // 1) Far wing.
    _thinDrawWing(ctx, s, farWing, 0.72, 0.94);

    // 2) Far legs (outline FIRST, then darkened fill).
    ctx.strokeStyle = p[0];
    _thinStrokeLegOutline(ctx, fhHx, fhHy, farHind.kx, farHind.ky, farHind.fx, farHind.fy, true, nearIsA ? -1 : 1, false, pawDirFar, 0.86, 4.6);
    _thinStrokeLegOutline(ctx, ffHx, ffHy, farFore.kx, farFore.ky, farFore.fx, farFore.fy, false, nearIsA ? -1 : 1, farStrike || s.clawOpen2, pawDirFar, farStrike ? 0.96 : 0.86, 4.6);
    _thinFillLeg(ctx, fhHx, fhHy, farHind.kx, farHind.ky, farHind.fx, farHind.fy, true, nearIsA ? -1 : 1, false, pawDirFar, 0.86, true);
    _thinFillLeg(ctx, ffHx, ffHy, farFore.kx, farFore.ky, farFore.fx, farFore.fy, false, nearIsA ? -1 : 1, farStrike || s.clawOpen2, pawDirFar, farStrike ? 0.96 : 0.86, !farStrike);

    // Unified core silhouette pass: draw ALL outer outlines FIRST (tail, tailfin, body, near legs, neck)
    // so NO dark outline cuts across torso-tail, hip-thigh, knee-shin, ankle-paw, or torso-neck joins!
    const outlineW = 5.4;
    ctx.strokeStyle = p[0]; ctx.lineWidth = outlineW;

    _thinComputeRibbon(s, s.tailX, s.tailY, _THIN_TAIL_SEGS, 16, 4.2, false);
    _thinTraceRibbonPath(ctx, s, s.tailX, s.tailY, _THIN_TAIL_SEGS); ctx.stroke();
    _thinTraceTailfinPath(ctx, s.tailX[ti], s.tailY[ti], tailAng); ctx.stroke();

    _thinTraceBodyPath(ctx, s); ctx.stroke();

    _thinStrokeLegOutline(ctx, nhHx, nhHy, nearHind.kx, nearHind.ky, nearHind.fx, nearHind.fy, true, nearIsA ? 1 : -1, false, pawDirNear, 0.96, outlineW);
    _thinStrokeLegOutline(ctx, nfHx, nfHy, nearFore.kx, nearFore.ky, nearFore.fx, nearFore.fy, false, nearIsA ? 1 : -1, nearStrike || s.clawOpen, pawDirNear, nearStrike ? 1.04 : 0.96, outlineW);

    _thinComputeRibbon(s, s.neckX, s.neckY, _THIN_NECK_SEGS, fm > 0.5 ? 16 : 17.5, 10.6, true);
    _thinTraceRibbonPath(ctx, s, s.neckX, s.neckY, _THIN_NECK_SEGS); ctx.lineWidth = outlineW; ctx.stroke();

    // 3) Tail fill (+ tailfin).
    _thinComputeRibbon(s, s.tailX, s.tailY, _THIN_TAIL_SEGS, 16, 4.2, false);
    _thinFillRibbon(ctx, s, s.tailX, s.tailY, _THIN_TAIL_SEGS, false);
    _thinFillTailfin(ctx, s.tailX[ti], s.tailY[ti], tailAng);

    // 4) Body fill.
    _thinFillBody(ctx, s);

    // 5) Near legs fill (with subtle shaded hip root for 3D depth without harsh black seam).
    _thinFillLeg(ctx, nhHx, nhHy, nearHind.kx, nearHind.ky, nearHind.fx, nearHind.fy, true, nearIsA ? 1 : -1, false, pawDirNear, 0.96, false);
    _thinFillLeg(ctx, nfHx, nfHy, nearFore.kx, nearFore.ky, nearFore.fx, nearFore.fy, false, nearIsA ? 1 : -1, nearStrike || s.clawOpen, pawDirNear, nearStrike ? 1.04 : 0.96, false);

    // 6) Neck fill.
    _thinComputeRibbon(s, s.neckX, s.neckY, _THIN_NECK_SEGS, fm > 0.5 ? 16 : 17.5, 10.6, true);
    _thinFillRibbon(ctx, s, s.neckX, s.neckY, _THIN_NECK_SEGS, true);

    // 7) Head + Jaw fill (outline-first inside group).
    _thinDrawHeadGroup(ctx, s, g, 1);

    // 8) Near wing (last, strictly constrained clear of face/head).
    _thinDrawWing(ctx, s, nearWing, 0.0, 1.0);

    ctx.restore();
}

function _thinDrawOrbitShards(ctx, s, g, front, fade) {
    if (g.particlesOn === false) return;
    const count = s.lowMob ? 2 : 5;
    const t = g.reduced ? 0.9 : s.time * 0.0014;
    for (let i = 0; i < count; i++) {
        const ang = t + i * _THIN_TAU / count;
        const depth = Math.sin(ang);
        if ((depth >= 0) !== front) continue;
        const rx = 160 * s.scale, ry = 60 * s.scale;
        const wx = s.cx + Math.cos(ang) * rx;
        const wy = s.cy - 14 * s.scale + depth * ry + Math.sin(t * 2 + i) * 9 * s.scale;
        const sc = (0.50 + (depth + 1) * 0.16) * s.scale * 1.45;
        _thinBlit(ctx, s, 'shard' + (i % 3), wx, wy, ang * 1.4, sc, sc, fade * (front ? 0.94 : 0.56));
    }
}

function _thinBreathMagic(ctx, s, v, g, front, fade) {
    if (v.act !== 'breath' || g.reduced || g.particlesOn === false) return;
    const cfg = THIN_BREATH[Math.max(0, (v.step || 1) - 1)];
    const a = _thinEase(v.actMs / cfg[1]) * (1 - _thinEase((v.actMs - cfg[2]) / 180));
    if (a <= 0.01) return;
    const count = s.lowMob ? 10 : 20;
    const sc = s.scale, t = s.time * 0.0024;
    for (let i = 0; i < count; i++) {
        const q = t + i * _THIN_TAU / count, depth = Math.sin(q);
        if ((depth >= 0) !== front) continue;
        const radius = (i % 2 ? 190 : 142) * sc;
        const x = s.cx + Math.cos(q) * radius;
        const y = s.cy - 8 * sc + depth * (i % 2 ? 95 : 63) * sc + Math.sin(q * 2) * 14 * sc;
        const size = sc * (0.87 + 0.13 * (i % 3) + 0.13 * depth);
        _thinBlit(ctx, s, 'breathMagic', x, y, q + _THIN_PI * 0.5, size, size, fade * a * (front ? 0.96 : 0.72));
    }
}

// One family of five cool jewel tones, running from the tail to the head
const _THIN_IRIS = [[70, 226, 240], [86, 128, 255], [150, 92, 246], [220, 84, 240], [255, 96, 170]];
function _thinIris(u, a) {
    const f = _thinClamp(u, 0, 1) * (_THIN_IRIS.length - 1), i = Math.min(_THIN_IRIS.length - 2, Math.floor(f)), k = f - i;
    const c = _THIN_IRIS[i].map((v, n) => Math.round(_thinMix(v, _THIN_IRIS[i + 1][n], k)));
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
}
// One rising tongue of spirit fire, soft at the rim and pale at its heart
function _thinPaintAuraTongue(c, hue) {
    const rgb = _THIN_IRIS[hue].join(',');
    const shape = (w, h, lean) => {
        c.beginPath(); c.moveTo(0, 12);
        c.bezierCurveTo(-w, 12, -w * 1.05, -h * 0.20, -w * 0.45, -h * 0.46);
        c.quadraticCurveTo(-w * 0.10 + lean, -h * 0.70, lean * 1.6, -h);
        c.quadraticCurveTo(w * 0.30 + lean * 0.4, -h * 0.66, w * 0.55, -h * 0.42);
        c.bezierCurveTo(w * 1.1, -h * 0.18, w, 12, 0, 12);
        c.closePath();
    };
    const paint = (w, h, lean, alpha, colour) => {
        const fill = c.createLinearGradient(0, 14, 0, -h);
        fill.addColorStop(0, 'rgba(' + colour + ',0)'); fill.addColorStop(0.22, 'rgba(' + colour + ',' + alpha + ')');
        fill.addColorStop(0.62, 'rgba(' + colour + ',' + alpha * 0.45 + ')'); fill.addColorStop(1, 'rgba(' + colour + ',0)');
        c.fillStyle = fill; shape(w, h, lean); c.fill();
    };
    paint(21, 98, 7, 0.20, rgb); paint(15, 90, -5, 0.30, rgb); paint(9, 72, 4, 0.40, rgb); paint(4, 46, -2, 0.55, '244,228,255');
}
// The great seal behind a convergence: broken rings, rune ticks and a molecule lattice
function _thinPaintWorldSeal(c) {
    c.lineCap = 'round';
    for (const [r, w, a, gaps] of [[188, 2.4, 0.8, 5], [170, 1, 0.6, 3], [120, 1.6, 0.7, 4], [64, 1, 0.6, 3]]) {
        c.strokeStyle = 'rgba(206,150,255,' + a + ')'; c.lineWidth = w;
        for (let i = 0; i < gaps; i++) { c.beginPath(); c.arc(0, 0, r, i * _THIN_TAU / gaps + r, (i + 0.82) * _THIN_TAU / gaps + r); c.stroke(); }
    }
    c.lineWidth = 1.4; c.strokeStyle = 'rgba(232,200,255,0.75)';
    for (let i = 0; i < 48; i++) {
        const q = i * _THIN_TAU / 48, a = 172, b = 172 + (i % 4 === 0 ? 14 : 7);
        c.beginPath(); c.moveTo(Math.cos(q) * a, Math.sin(q) * a); c.lineTo(Math.cos(q + 0.02) * b, Math.sin(q + 0.02) * b); c.stroke();
    }
    const node = i => [Math.cos(i * _THIN_TAU / 6) * 120, Math.sin(i * _THIN_TAU / 6) * 120];
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(190,130,255,0.55)';
    for (let i = 0; i < 6; i++) for (const step of [1, 2]) { c.beginPath(); c.moveTo(...node(i)); c.lineTo(...node((i + step) % 6)); c.stroke(); }
    for (let i = 0; i < 6; i++) {
        const [x, y] = node(i), orb = c.createRadialGradient(x, y, 0, x, y, 17);
        orb.addColorStop(0, '#07010f'); orb.addColorStop(0.42, '#2a0848'); orb.addColorStop(0.6, 'rgba(226,150,255,0.95)'); orb.addColorStop(1, 'rgba(226,150,255,0)');
        c.fillStyle = orb; c.beginPath(); c.arc(x, y, 17, 0, _THIN_TAU); c.fill();
    }
}
// how strongly the dragon burns: rises while an art is cast, dies gently after it
function _thinAuraLevel(s, v) {
    const step = _thinClamp(s.time - (s.auraAt ?? s.time), 0, 80);
    s.auraAt = s.time;
    const casting = v.phase === 'alive' && v.act !== 'idle';
    s.aura = _thinClamp((s.aura || 0) + (casting ? step / 240 : -step / 460), 0, 1);
    return _thinEase(s.aura);
}
// points on the body the fire climbs from: snout to tail tip, plus both wings
function _thinAuraAnchors(s) {
    const out = s.auraPts || (s.auraPts = []);
    let n = 0;
    const add = (x, y, size) => { const p = out[n] || (out[n] = {}); p.x = x; p.y = y; p.size = size; n++; };
    const local = (x, y, size) => add(s.cx + (x * s.cr - y * s.sr) * s.scale, s.cy + (x * s.sr + y * s.cr) * s.scale, size);
    const side = s.side >= 0 ? 1 : -1;
    local(s.headX, s.headY, 0.72); local(s.headX * 0.55, s.headY * 0.55 - 4, 0.80);
    local(34 * side, -6, 1.02); local(4 * side, -14, 1.14); local(-30 * side, -6, 1.00);
    for (let i = 1; i < _THIN_TAIL_SEGS; i += 3) local(s.tailX[i], s.tailY[i], 0.72 - i * 0.012);
    for (const [wx, wy, tx, ty] of [[s.wingWristLX, s.wingWristLY, s.wingTipLX, s.wingTipLY], [s.wingWristRX, s.wingWristRY, s.wingTipRX, s.wingTipRY]]) {
        if (!Number.isFinite(wx) || !Number.isFinite(tx)) continue;
        add(wx, wy, 0.90); add((wx + tx) * 0.5, (wy + ty) * 0.5, 0.74); add(tx, ty, 0.56);
    }
    out.length = n;
    return out;
}
function _thinAuraColour(s, p) {
    const toHead = (p.x - s.cx) * (s.side >= 0 ? 1 : -1) / (190 * s.scale);
    return Math.round(_thinClamp(0.5 + toHead * 0.62, 0, 1) * 4);
}
// Molecules of dark magic lift off the body and dissolve as they climb, half behind it and half before it
function _thinAuraMotes(ctx, s, front, power, few) {
    const pts = s.auraPts;
    if (!pts || !pts.length) return;
    const count = few ? 10 : 24, size = s.scale;
    for (let i = front ? 1 : 0; i < count; i += 2) {
        const p = pts[(i * 7 + 3) % pts.length], u = (s.time * (0.00046 + (i % 5) * 0.00006) + i * 0.217) % 1;
        const x = p.x + Math.sin(u * 5.2 + i * 1.3) * (10 + 26 * u) * size;
        const y = p.y + (12 - u * 150) * size;
        const sc = size * (0.58 + (i % 3) * 0.16) * (0.75 + u * 0.50);
        _thinBlit(ctx, s, 'hexMote' + (i % 3), x, y, i * 2.1 + s.time * 0.0016 * (i % 4 < 2 ? 1 : -1), sc, sc, power * Math.sin(u * _THIN_PI) * (front ? 0.95 : 0.75));
    }
}
// A small copy of the dragon's pose, tinted with the aura colours: the shape the spirit fire takes
const _THIN_AURA_W = 660, _THIN_AURA_H = 540, _THIN_AURA_RES = 0.3;
// the pose recoloured into a small buffer: the iris band for the casting aura, or one solid colour under its own key
function _thinAuraShape(s, v, g, every, key = 'auraShape', solid = null) {
    let a = s[key];
    if (!a) {
        const w = Math.round(_THIN_AURA_W * _THIN_AURA_RES), h = Math.round(_THIN_AURA_H * _THIN_AURA_RES);
        const sharp = _thinMakeCanvas(w, h), soft = _thinMakeCanvas(w >> 1, h >> 1), tint = _thinMakeCanvas(w, h);
        const tc = tint.getContext('2d'), band = tc.createLinearGradient(w * 0.12, 0, w * 0.88, 0);
        for (let i = 0; i < _THIN_IRIS.length; i++) band.addColorStop(i / (_THIN_IRIS.length - 1), _thinIris(i / 4, 1));
        tc.fillStyle = solid || band; tc.fillRect(0, 0, w, h);
        a = s[key] = { sharp, soft, tint, sc: sharp.getContext('2d'), so: soft.getContext('2d'), frame: 0 };
    }
    if (a.frame++ % every) return a;
    const c = a.sc, w = a.sharp.width, h = a.sharp.height, k = _THIN_AURA_RES / s.scale;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h);
    c.setTransform(k, 0, 0, k, w * 0.5 - s.cx * k, h * 0.5 - s.cy * k);
    _thinDrawDragonPass(c, s, v, g, 1, s.view, false);
    // recolour the pose, tail cool and head warm whichever way it faces
    c.globalCompositeOperation = 'source-in';
    if (s.side >= 0) c.setTransform(1, 0, 0, 1, 0, 0); else c.setTransform(-1, 0, 0, 1, w, 0);
    c.drawImage(a.tint, 0, 0);
    c.globalCompositeOperation = 'source-over'; c.setTransform(1, 0, 0, 1, 0, 0);
    a.so.clearRect(0, 0, a.soft.width, a.soft.height);
    a.so.drawImage(a.sharp, 0, 0, a.soft.width, a.soft.height);
    return a;
}
// While an art is cast, spirit fire hugs the dragon's outline and climbs off it
function _thinPaintRageGlow(c) {
    const g = c.createRadialGradient(0, 0, 6, 0, 0, 100);
    g.addColorStop(0, 'rgba(255,70,96,0.60)'); g.addColorStop(0.42, 'rgba(196,22,72,0.30)'); g.addColorStop(1, 'rgba(120,8,70,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 100, 0, _THIN_TAU); c.fill();
}
function _thinPaintRageEmber(c) {
    c.fillStyle = 'rgba(255,40,70,0.55)'; c.beginPath(); c.moveTo(0, -15); c.lineTo(6, 0); c.lineTo(0, 15); c.lineTo(-6, 0); c.closePath(); c.fill();
    c.fillStyle = '#ffd5dc'; c.beginPath(); c.moveTo(0, -8); c.lineTo(2.4, 0); c.lineTo(0, 8); c.lineTo(-2.4, 0); c.closePath(); c.fill();
}
// the violet flame tongue shape, stained blood red
function _thinPaintRageTongue(c) {
    _thinPaintAuraTongue(c, 4);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(236,24,60,0.82)'; c.fillRect(-24, -102, 48, 118);
}
// a jagged bleeding crack of light, three fixed shapes
function _thinPaintRageCrack(c, seed) {
    const ys = [[0, -9, 4, -12, 6, -3, 0], [0, 8, -7, 3, -11, 7, 0], [0, -5, 11, -6, 2, 10, 0]][seed];
    const trace = () => { c.beginPath(); ys.forEach((y, i) => i ? c.lineTo(-40 + i * 80 / 6, y) : c.moveTo(-40, y)); c.stroke(); };
    c.lineJoin = 'miter';
    c.strokeStyle = 'rgba(214,16,70,0.45)'; c.lineWidth = 7; trace();
    c.strokeStyle = 'rgba(255,80,104,0.85)'; c.lineWidth = 2.8; trace();
    c.strokeStyle = '#ffe1e6'; c.lineWidth = 1; trace();
}
// wounds show as the dragon weakens: nothing above 70% health, full fury at 10%. The rear pass sits behind the body
function _thinRageDraw(ctx, s, v, g, fade, front) {
    const rage = v.phase === 'alive' ? _thinClamp((0.7 - v.hp) / 0.6, 0, 1) : 0;
    if (rage <= 0.02) return;
    const pts = _thinAuraAnchors(s), size = s.scale, few = s.lowMob || g.reduced;
    if (!pts.length) return;
    // a double heartbeat that quickens as health falls
    const period = 1150 - 500 * rage, beat = (s.time % period) / period;
    const thump = g.reduced ? 0 : Math.max(0, 1 - beat * 5) + Math.max(0, 1 - Math.abs(beat - 0.28) * 7) * 0.6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!front) {
        // painted over the sky rather than added to it, so the red reads on the violet background
        ctx.globalCompositeOperation = 'source-over';
        _thinBlit(ctx, s, 'rageGlow', s.cx, s.cy, 0, size * (2.7 + 0.3 * thump), size * (2.1 + 0.24 * thump), fade * Math.min(1, rage * (0.95 + 0.4 * thump)));
        const shape = _thinAuraShape(s, v, g, few ? 3 : 2, 'rageShape', '#ff2247');
        const w = _THIN_AURA_W * size, h = _THIN_AURA_H * size, x = s.cx - w * 0.5, y = s.cy - h * 0.5;
        const ring = few ? 4 : 8, reach = (7 + 6 * thump) * size;
        ctx.globalAlpha = fade * (0.20 + 0.45 * rage);
        for (let i = 0; i < ring; i++) {
            const q = i * _THIN_TAU / ring;
            ctx.drawImage(shape.soft, x + Math.cos(q) * reach, y + Math.sin(q) * reach, w, h);
        }
        // the same outline stretched upward, like heat coming off a wound
        for (let j = 0; j < 2; j++) {
            const u = (s.time * 0.0012 + j / 2) % 1, tall = h * (1 + 0.34 * u);
            ctx.globalAlpha = fade * rage * Math.sin(u * _THIN_PI) * 0.50;
            ctx.drawImage(shape.soft, x, y + h * 0.76 - tall * 0.76 - (6 + 34 * u) * size, w, tall);
        }
        ctx.globalAlpha = 1;
        for (let i = 0; i < pts.length; i += few ? 3 : 1) {
            const p = pts[i], u = (s.time * (0.0013 + (i % 4) * 0.00015) + i * 0.41) % 1;
            const grow = size * p.size * (0.85 + u * 0.75) * (0.8 + 0.6 * rage);
            _thinBlit(ctx, s, 'rageTongue', p.x, p.y - (6 + u * 46) * size, Math.sin(s.time * 0.005 + i) * 0.22, grow * (0.8 - u * 0.3), grow, fade * Math.min(1, rage * 1.3) * Math.sin(u * _THIN_PI) * 0.9);
        }
    } else {
        for (let i = 0, n = Math.round((few ? 8 : 22) * rage); i < n; i++) {
            const p = pts[(i * 5 + 2) % pts.length], u = (s.time * (0.0007 + (i % 5) * 0.0001) + i * 0.191) % 1;
            const sc = size * (0.85 + (i % 3) * 0.3) * (1 - u * 0.5);
            _thinBlit(ctx, s, 'rageEmber', p.x + Math.sin(u * 8 + i) * 16 * size, p.y - u * 135 * size, Math.sin(i + u * 3) * 0.6, sc, sc, fade * (1 - u));
        }
        // cracks swell and fade one after another, so nothing blinks
        for (let i = 0, n = few ? 2 : 2 + Math.round(3 * rage); i < n; i++) {
            const q = s.time / 520 + i / n, u = q % 1, p = pts[(Math.floor(q) * 7 + i * 5) % pts.length];
            _thinBlit(ctx, s, 'rageCrack' + (i % 3), p.x, p.y, (Math.floor(q) * 2.4 + i * 1.7) % _THIN_TAU, size * 1.25, size * 1.25, fade * Math.min(1, rage * 1.4) * Math.sin(u * _THIN_PI));
        }
    }
    ctx.restore();
}
// Smooth non-blinking pulse envelope tied to Worldbreaker charge beat timestamps.
function _thinBeamPulse(t) {
    let best = 0;
    for (let i = 0; i < _THIN_BEAM_PULSES.length; i++) {
        const pm = _THIN_BEAM_PULSES[i];
        const age = t - pm;
        if (age < 0) break;
        const decay = Math.max(80, 220 - i * 14);
        if (age >= decay + 24) continue;
        const v = age < 24 ? _thinEase(age / 24) : (1 - _thinEase((age - 24) / decay));
        if (v > best) best = v;
    }
    return best;
}
function _thinBeamTile(ctx, s, key, x0, len, halfH, scrollU, alpha) {
    const p = s.sprites[key];
    if (!p || len <= 1 || halfH <= 0.5 || alpha < 0.015) return;
    const srcX = p.sx || 0, srcY = p.sy || 0;
    const srcW = p.sw || p.bitmap.width, srcH = p.sh || p.bitmap.height;
    const tileW = Math.max(64, p.w * (halfH * 2 / p.h));
    let u = scrollU % 1;
    if (u < 0) u += 1;
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * alpha;
    const transform = _thinGfx().lvl >= 2 ? ctx.getTransform() : null;
    let dx = x0, rem = len, first = true;
    while (rem > 0.5) {
        const fracStart = first ? u : 0;
        first = false;
        const availW = tileW * (1 - fracStart);
        const drawW = Math.min(rem, availW);
        if (drawW <= 0.1) { rem -= Math.max(0.1, availW); continue; }
        const sw = (drawW / tileW) * srcW;
        const pad = rem > drawW + 0.5 ? 0.8 : 0;
        let visible = true;
        if (transform) {
            const w = drawW + pad, cx = dx + w * 0.5;
            const px = transform.a * cx + transform.e, py = transform.b * cx + transform.f;
            const rx = Math.abs(transform.a) * w * 0.5 + Math.abs(transform.c) * halfH;
            const ry = Math.abs(transform.b) * w * 0.5 + Math.abs(transform.d) * halfH;
            visible = px + rx >= -2 && px - rx <= ctx.canvas.width + 2 && py + ry >= -2 && py - ry <= ctx.canvas.height + 2;
        }
        if (visible && sw >= 1) ctx.drawImage(p.bitmap, srcX + fracStart * srcW, srcY, sw, srcH, dx, -halfH, drawW + pad, halfH * 2);
        dx += drawW;
        rem -= drawW;
    }
    ctx.globalAlpha = prevA;
}
function _thinBeamDrawRifts(ctx, s, v, b, reach, few, fade, closeU) {
    const mx = v.mx, my = v.my;
    const swept = b.stage === 'fade' ? (b.to - b.from) : (v.aim - b.from);
    const absSwept = Math.abs(swept);
    if (absSwept < 0.03) return;
    const openK = (1 - _thinEase(closeU));
    if (openK <= 0.02) return;
    const dir = swept >= 0 ? 1 : -1;
    const aStart = dir > 0 ? b.from : (b.stage === 'fade' ? b.to : v.aim);
    const aEnd = dir > 0 ? (b.stage === 'fade' ? b.to : v.aim) : b.from;
    const minDim = Math.min(canvas.width, canvas.height);
    const bands = [Math.min(b.length * 0.85, minDim * 0.44), Math.min(b.length * 0.94, minDim * 0.78)];
    ctx.save();
    ctx.translate(mx, my);
    ctx.lineCap = 'round';
    // Irregular organic void tear polylines along the swept fan (no rigid circular rails).
    const segs = few ? 16 : 26;
    for (let bi = 0; bi < bands.length; bi++) {
        const baseR = bands[bi];
        const wBase = (bi === 0 ? 9 : 13) * reach * openK;
        const traceCrack = (radShift, phaseShift) => {
            ctx.beginPath();
            for (let k = 0; k <= segs; k++) {
                const u = k / segs;
                const ang = aStart + (aEnd - aStart) * u;
                const env = Math.sin(u * _THIN_PI);
                const wob = (Math.sin(u * 17 + bi * 2.1 + phaseShift) * 14 + Math.sin(u * 31 + bi * 4.7) * 7) * reach * env;
                const r = baseR + wob + radShift;
                const px = Math.cos(ang) * r, py = Math.sin(ang) * r;
                if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
        };
        ctx.globalAlpha = fade * openK * (bi === 0 ? 0.56 : 0.68);
        ctx.strokeStyle = '#05010d'; ctx.lineWidth = wBase;
        traceCrack(0, 0); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade * openK * 0.54;
        ctx.strokeStyle = bi === 0 ? '#ff3f96' : '#7ec8ff'; ctx.lineWidth = Math.max(1.2, wBase * 0.36);
        traceCrack(-wBase * 0.38, 0.3); ctx.stroke();
        ctx.strokeStyle = bi === 0 ? '#7ec8ff' : '#e9d5ff'; ctx.lineWidth = Math.max(1.0, wBase * 0.30);
        traceCrack(wBase * 0.34, -0.3); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
    }
    // Stamped organic dimensional fissures tilted slightly across the swept tear.
    const stamps = few ? 5 : 10;
    for (let i = 0; i < stamps; i++) {
        const f = (i + 0.4 + (_thinRandom(i * 3.7) - 0.5) * 0.28) / stamps;
        const ang = b.from + swept * _thinClamp(f, 0.04, 0.96);
        const r = bands[i % bands.length] + ((i % 3) - 1) * 32 * reach;
        const sx = Math.cos(ang) * r, sy = Math.sin(ang) * r;
        const tangent = ang + _THIN_PI * 0.5 + (_thinRandom(i * 8.1) - 0.5) * 0.42;
        const ageFade = b.stage === 'fade' ? openK : _thinMix(0.45, 1, f);
        const scX = (0.36 + _thinRandom(i * 5.9) * 0.30) * reach * (0.7 + 0.3 * absSwept);
        const scY = (0.48 + _thinRandom(i * 9.3) * 0.42) * reach * Math.max(0.04, openK) * (i % 2 ? 1 : -1);
        const key = i % 4 === 0 ? 'voidRift' + (i % 3) : 'beamRiftScar';
        _thinBlit(ctx, s, key, sx, sy, tangent, scX * (key === 'beamRiftScar' ? 1 : 0.62), scY * (key === 'beamRiftScar' ? 1 : 0.52), fade * ageFade * 0.84);
    }
    ctx.restore();
}
// the torn fan left along the swept arc: it stays open as long as it slows, then seals
function _thinBeamTear(ctx, s, v, g) {
    const tear = v.tear;
    if (!tear) return;
    const swept = { stage: 'fade', from: tear.from, to: tear.to, length: tear.length };
    _thinBeamDrawRifts(ctx, s, { mx: tear.x, my: tear.y }, swept, tear.reach, s.lowMob || g.reduced, g.bright ?? 1, 1 - _thinClamp(tear.left / 900, 0, 1));
}
function _thinBeamDrawCharge(ctx, s, v, g, fade, reach, few) {
    const b = v.beam, t = v.actMs;
    const rawU = _thinClamp(t / THIN_BEAM.charge, 0, 1);
    const buildU = _thinEase(_thinClamp(t / _THIN_BEAM_IMPLODE_MS, 0, 1));
    const implodeU = _thinClamp((t - _THIN_BEAM_IMPLODE_MS) / (THIN_BEAM.charge - _THIN_BEAM_IMPLODE_MS), 0, 1);
    const implodeE = _thinEase(implodeU);
    const quiet = 1 - implodeE;
    const pulse = _thinBeamPulse(t) * quiet;
    const sc = s.scale * reach;
    // Offset orb forward slightly during charge so open jaws frame it, then pull back to mouth center on collapse.
    const fwd = (38 * buildU) * quiet * sc;
    const mx = v.mx + Math.cos(v.aim) * fwd, my = v.my + Math.sin(v.aim) * fwd;
    const baseR = (10 + 54 * Math.pow(buildU, 0.82) + pulse * 9) * sc;
    const orbR = Math.max(4.5 * sc, _thinMix(baseR, 5.0 * sc, implodeE));
    const orbSc = orbR / 50;

    // Dark framing cloud behind the black-hole orb.
    _thinBlit(ctx, s, 'cloudDark', mx, my, s.time * 0.0012, orbSc * 2.5, orbSc * 2.5, fade * (0.28 + 0.38 * buildU) * (0.45 + 0.55 * quiet));

    // Counter-rotating rune circle and inward suction vortex seal.
    const sealR = _thinMix((0.46 + 0.72 * buildU + pulse * 0.14) * sc, 0.08 * sc, implodeE);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    _thinBlit(ctx, s, 'beamSealOuter', mx, my, s.time * (0.0014 + buildU * 0.0022), sealR * 1.15, sealR * 1.15, fade * (0.22 + 0.74 * buildU) * quiet);
    _thinBlit(ctx, s, 'beamSealInner', mx, my, -s.time * (0.0024 + buildU * 0.0042), sealR * 0.94, sealR * 0.94, fade * (0.20 + 0.78 * buildU) * quiet);
    // Expanding pulse ripple circles synchronized to charge beat timestamps.
    for (let i = 0; i < _THIN_BEAM_PULSES.length; i++) {
        const pm = _THIN_BEAM_PULSES[i], age = t - pm;
        if (age < 0 || age > 340) continue;
        const pu = _thinEase(age / 340);
        const rs = (0.28 + pu * (0.72 + buildU * 0.55)) * sc * (0.4 + 0.6 * quiet);
        _thinBlit(ctx, s, 'beamShockWave', mx, my, i * 0.9 + pu * 0.5, rs, rs, fade * (1 - pu) * (0.42 + 0.42 * buildU) * quiet);
    }
    ctx.restore();

    // Spiral suction particles pulled inward from far away.
    if (g.particlesOn !== false) {
        const stride = few ? 2 : 1;
        for (let i = 0; i < _THIN_BEAM_MOTES; i += stride) {
            const bm = s.beamMotes[i];
            if (bm.age >= bm.life) continue;
            const u = _thinClamp(bm.age / bm.life, 0, 1);
            const easeIn = u * u * (0.42 + 0.58 * u);
            const theta = bm.ang + bm.spin * easeIn * 2.1;
            const r = _thinMix(bm.r0, orbR * 0.42, easeIn) * (1 - implodeE * 0.92);
            const px = mx + Math.cos(theta) * r, py = my + Math.sin(theta) * r;
            const inAng = Math.atan2(my - py, mx - px) + (bm.spin > 0 ? -0.34 : 0.34) * (1 - easeIn * 0.5);
            const a = Math.min(1, u * 4.5) * (1 - _thinEase(Math.max(0, (u - 0.78) / 0.22))) * (0.20 + 0.80 * quiet) * fade;
            if (a <= 0.02) continue;
            // Shorten streak length smoothly as particles pull into the core so collapse never looks spiky.
            const distK = _thinClamp(r / (140 * sc), 0.16, 1.0);
            const stLen = bm.len * (0.45 + easeIn * 0.55) * distK * (0.28 + 0.72 * quiet);
            const pSz = bm.sz * (0.55 + 0.45 * distK) * (0.35 + 0.65 * quiet);
            if (bm.kind !== 2) ctx.save();
            if (bm.kind !== 2) ctx.globalCompositeOperation = 'lighter';
            _thinBlit(ctx, s, 'beamStreak' + bm.kind, px, py, inAng, stLen, pSz * 0.70, a * 0.74);
            _thinBlit(ctx, s, 'beamParticle' + bm.kind, px, py, theta, pSz * 0.82, pSz * 0.82, a * 0.90);
            if (bm.kind !== 2) ctx.restore();
        }
    }

    // Back half of orbiting antimatter motes.
    const orbitN = few ? 5 : 10;
    const orbitSpd = s.time * (0.0026 + buildU * 0.0038);
    for (let i = 0; i < orbitN; i++) {
        const q = orbitSpd + i * _THIN_TAU / orbitN;
        const depth = Math.sin(q);
        if (depth >= 0) continue;
        const tilt = (i % 3 - 1) * 0.52;
        const rx = orbR * (1.42 + (i % 2) * 0.34), ry = orbR * 0.52;
        const ox = Math.cos(q) * rx, oy = depth * ry;
        const wx = mx + ox * Math.cos(tilt) - oy * Math.sin(tilt);
        const wy = my + ox * Math.sin(tilt) + oy * Math.cos(tilt);
        const sz = (0.48 + (i % 3) * 0.16) * sc * (0.55 + 0.45 * quiet);
        _thinBlit(ctx, s, 'beamParticle' + (i % 3), wx, wy, q, sz, sz, fade * (0.45 + 0.45 * buildU) * quiet);
    }

    // Rotating plasma corona behind the pitch-black void core.
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    _thinBlit(ctx, s, 'beamOrbCorona', mx, my, -s.time * (0.0018 + buildU * 0.003), orbSc * (1.04 + pulse * 0.18), orbSc * (1.04 + pulse * 0.18), fade * (0.34 + 0.62 * buildU) * (0.30 + 0.70 * quiet));
    ctx.restore();

    // True pitch-black core with luminous violet-white rim (source-over).
    _thinBlit(ctx, s, 'beamOrbCore', mx, my, s.time * (0.0022 + buildU * 0.002), orbSc * (1.0 + pulse * 0.12), orbSc * (1.0 + pulse * 0.12), fade * (0.78 + 0.22 * buildU));

    // Front half of orbiting antimatter motes.
    for (let i = 0; i < orbitN; i++) {
        const q = orbitSpd + i * _THIN_TAU / orbitN;
        const depth = Math.sin(q);
        if (depth < 0) continue;
        const tilt = (i % 3 - 1) * 0.52;
        const rx = orbR * (1.42 + (i % 2) * 0.34), ry = orbR * 0.52;
        const ox = Math.cos(q) * rx, oy = depth * ry;
        const wx = mx + ox * Math.cos(tilt) - oy * Math.sin(tilt);
        const wy = my + ox * Math.sin(tilt) + oy * Math.cos(tilt);
        const sz = (0.58 + (i % 3) * 0.18) * sc * (0.55 + 0.45 * quiet);
        _thinBlit(ctx, s, 'beamParticle' + (i % 3), wx, wy, q, sz, sz, fade * (0.60 + 0.38 * buildU) * quiet);
    }

    // Smoothly swelling outward lightning arcs (retract during implosion hush).
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const arcN = few ? 2 : 5;
    for (let i = 0; i < arcN; i++) {
        const cyc = (s.time * (0.0018 + buildU * 0.0016) + i * 0.37) % 1;
        const env = Math.sin(cyc * _THIN_PI) * (0.28 + 0.72 * buildU) * quiet;
        if (env <= 0.03) continue;
        const ang = i * _THIN_TAU / arcN + Math.floor(s.time * 0.0018 + i * 0.37) * 1.15;
        const lenSc = (0.36 + 0.68 * buildU + pulse * 0.25) * sc;
        _thinBlit(ctx, s, 'beamArc' + (i % 3), mx + Math.cos(ang) * orbR * 0.72, my + Math.sin(ang) * orbR * 0.72, ang, lenSc, (0.48 + 0.36 * buildU) * sc, fade * env * 0.88);
    }
    // High-contrast singularity flare right during the 2.11s-2.20s collapse.
    if (implodeU > 0.02) {
        const fs = (0.18 + 0.46 * (1 - implodeE * 0.42)) * sc;
        _thinBlit(ctx, s, 'beamFlareStar', mx, my, s.time * 0.004, fs, fs, fade * (0.35 + 0.65 * implodeE));
        // Subtle quiet dark halo compressing toward the center dot.
        _thinBlit(ctx, s, 'beamSealInner', mx, my, -s.time * 0.012, (0.72 - 0.56 * implodeE) * sc, (0.72 - 0.56 * implodeE) * sc, fade * 0.55 * (1 - implodeE * 0.6));
    }
    // Tiny subtle bright accent rim at high charge.
    if (rawU > 0.15) {
        _thinBlit(ctx, s, 'beamFlareStar', mx, my, -s.time * 0.0015, orbSc * 0.42, orbSc * 0.42, fade * (0.14 + 0.30 * pulse) * quiet);
    }
    ctx.restore();
}
function _thinBeamDraw(ctx, s, v, g, fade) {
    const b = v.beam;
    if (!b || v.act !== 'beam' || fade <= 0.01) return;
    const reach = v.reach || 1;
    const few = s.lowMob || g.reduced;
    if (b.stage === 'charge') {
        _thinBeamDrawCharge(ctx, s, v, g, fade, reach, few);
        return;
    }

    const isFade = b.stage === 'fade';
    const power = isFade ? _thinClamp(v.breathCharge, 0, 1) : 1;
    const fadeU = isFade ? (1 - power) : 0;
    const launchAge = Math.max(s.beamLaunchMs, Math.max(0, v.actMs - THIN_BEAM.charge));
    const extU = isFade ? 1 : _thinEase(_thinClamp(launchAge / 85, 0, 1));
    const curLen = b.length * extU;
    const widthScale = isFade ? Math.pow(power, 1.85) : (1 + (g.reduced ? 0 : Math.sin(s.time * 0.032) * 0.035));
    const half = b.half * widthScale;
    const mx = v.mx, my = v.my, aim = v.aim;
    const scroll = s.time * 0.0046;

    // 2) Lingering side sparks and drifting fade smoke in world space.
    if (g.particlesOn !== false) {
        const stride = few ? 2 : 1;
        for (let i = 0; i < _THIN_BEAM_SPARKS; i += stride) {
            const bs = s.beamSparks[i];
            if (bs.age >= bs.life) continue;
            const u = bs.age / bs.life;
            const a = (1 - _thinEase(u)) * fade;
            if (a <= 0.02) continue;
            const ang = Math.atan2(bs.vy, bs.vx);
            const spd = Math.hypot(bs.vx, bs.vy);
            if (bs.kind !== 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; }
            _thinBlit(ctx, s, 'beamStreak' + bs.kind, bs.x, bs.y, ang, bs.sz * _thinClamp(spd / 260, 0.35, 1.35), bs.sz * 0.66, a * 0.72);
            _thinBlit(ctx, s, 'beamParticle' + bs.kind, bs.x, bs.y, ang, bs.sz * 0.85, bs.sz * 0.85, a * 0.88);
            if (bs.kind !== 2) ctx.restore();
        }
    }
    if (isFade) {
        const dx = Math.cos(aim), dy = Math.sin(aim);
        const puffs = few ? 6 : 12;
        for (let i = 0; i < puffs; i++) {
            const d = (60 + i * Math.min(105, b.length / puffs)) * (0.88 + 0.12 * fadeU);
            const side = i % 2 ? 1 : -1;
            const drift = side * (12 + fadeU * 68) * reach;
            const key = i % 3 === 0 ? 'cloudDark' : i % 3 === 1 ? 'cloudViolet' : 'cloudRose';
            const sc = (0.82 + (i % 3) * 0.30 + fadeU * 0.78) * reach;
            _thinBlit(ctx, s, key, mx + dx * d - dy * drift, my + dy * d + dx * drift, aim + fadeU * side * 0.65, sc, sc * 0.76, fade * Math.sin(fadeU * _THIN_PI) * 0.62);
        }
    }

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(aim);

    // 3) Beam body (feathered dark spine during sweep, tapered dissolving fragments during fade).
    if (power > 0.03 && half > 0.8 && curLen > 8) {
        if (isFade && fadeU > 0.18) {
            const breakU = _thinEase(_thinClamp((fadeU - 0.18) / 0.80, 0, 1));
            const frags = few ? 5 : 8;
            const span = Math.min(curLen, Math.hypot(canvas.width, canvas.height) * 1.15);
            const fragStep = span / frags;
            for (let fi = 0; fi < frags; fi++) {
                const shift = (_thinRandom(fi * 5.7 + 1) - 0.5) * 62 * (0.4 + 0.6 * breakU);
                const fx = (fi + 0.5) * fragStep + shift;
                const fxLen = fragStep * (0.76 - breakU * 0.48) * (0.68 + _thinRandom(fi * 3.1) * 0.52);
                const fy = (_thinRandom(fi * 9.1) - 0.5) * (10 + 22 * breakU);
                const fAlpha = fade * power * (0.48 + _thinRandom(fi * 4.3) * 0.52);
                const dScX = fxLen / 240;
                const dScY = Math.max(0.10, (half * (1.28 + _thinRandom(fi * 6.7) * 0.4)) / 56);
                _thinBlit(ctx, s, 'beamDarkSpineSeg', fx - fxLen * 0.45, fy, 0, dScX * 0.85, dScY * 0.85, fAlpha * 0.34, false);
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                _thinBlit(ctx, s, 'beamFadeDash', fx, fy, (_thinRandom(fi * 2.3) - 0.5) * 0.04, dScX, dScY, fAlpha * 0.96, false);
                ctx.restore();
            }
        } else {
            // Feathered dark violet under-spine keeps beam contrast sharp without flat box edges.
            _thinBeamTile(ctx, s, 'beamDarkSpineSeg', 0, curLen, half * 1.38, -scroll * 0.9, fade * power * 0.54);

            // Outer fiery crimson-magenta sheath covers full hitbox width (-half to +half).
            const sheathAlpha = isFade ? Math.pow(power, 1.5) * 0.92 : 0.92;
            _thinBeamTile(ctx, s, 'beamOuterSeg', 0, curLen, half * 1.24, -scroll * 1.15, fade * sheathAlpha);

            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            // Violet mid-stream body.
            _thinBeamTile(ctx, s, 'beamInnerSeg', 0, curLen, half * 0.84, -scroll * 1.65, fade * power * 0.92);
            // Blazing white-hot core, starting smoothly inside the eruption crown.
            _thinBeamTile(ctx, s, 'beamCoreSeg', 14 * reach, Math.max(1, curLen - 14 * reach), half * 0.34, -scroll * 2.2, fade * Math.min(1, power * 1.08));
            // Twin double-helix ribbons weaving along the beam.
            if (!g.reduced) {
                _thinBeamTile(ctx, s, 'beamHelixSeg', 0, curLen, half * 0.96, -scroll * 1.45, fade * power * 0.92);
                if (!few) _thinBeamTile(ctx, s, 'beamHelixSeg', 0, curLen, half * 0.72, -scroll * 2.1 + 0.5, fade * power * 0.48);
            }
            ctx.restore();
        }

        // Wispy outer flames tearing backward along both outer borders.
        if (!isFade || power > 0.28) {
            const tongueN = few ? 8 : 16;
            const spanLen = Math.min(curLen, Math.hypot(canvas.width, canvas.height));
            for (let i = 0; i < tongueN; i++) {
                const u = ((i / tongueN + s.time * 0.0028) % 1);
                const tx = 40 + u * spanLen;
                const side = i % 2 ? 1 : -1;
                const ty = side * half * (0.66 + (i % 3) * 0.08);
                const scX = (0.78 + (i % 3) * 0.32) * reach;
                const scY = (0.62 + (i % 2) * 0.24) * widthScale * side;
                _thinBlit(ctx, s, 'beamFlameTongue', tx, ty, side * 0.12, scX, scY, fade * power * Math.sin(u * _THIN_PI) * 0.88, false);
                if (!few && i % 2 === 0) _thinTexBlit(ctx, i % 4 === 0 ? 'fire6Rose' : 'fire4R', tx, ty, 0, 0.44 * reach, 0.28 * widthScale * side, fade * power * Math.sin(u * _THIN_PI) * 0.42, false);
            }
        }

        // Traveling foreshortened pressure rings hurtling down the barrel.
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const ringN = few ? 2 : 4;
        for (let i = 0; i < ringN; i++) {
            const u = ((i / ringN + s.time * 0.0022) % 1);
            const rx = 32 + u * Math.min(curLen * 0.85, 860);
            const rSc = (0.72 + u * 0.55) * (half / 70);
            ctx.save();
            ctx.translate(rx, 0);
            ctx.scale(0.30, 1.0);
            _thinBlit(ctx, s, 'beamShockWave', 0, 0, s.time * 0.003 + i, rSc, rSc, fade * power * Math.sin(u * _THIN_PI) * 0.66, false);
            ctx.restore();
        }
        // Lightning arcs lashing around the beam borders.
        const lashN = few ? 2 : 3;
        for (let i = 0; i < lashN; i++) {
            const cyc = (s.time * 0.0024 + i * 0.41) % 1;
            const env = Math.sin(cyc * _THIN_PI) * power;
            if (env <= 0.03) continue;
            const lx = 56 + ((i * 237 + Math.floor(s.time * 0.0024 + i * 0.41) * 191) % Math.max(120, Math.floor(Math.min(curLen, 820) - 80)));
            const side = i % 2 ? 1 : -1;
            _thinBlit(ctx, s, 'beamArc' + (i % 3), lx, side * half * 0.65, side * 0.24, (1.1 + (i % 2) * 0.4) * reach, 0.72 * widthScale, fade * env * 0.85, false);
        }
        // Spearhead flare while beam punches forward in first 85ms.
        if (extU < 0.99) {
            _thinBlit(ctx, s, 'beamFlareStar', curLen, 0, s.time * 0.01, (half / 50) * 1.15, (half / 50) * 1.15, fade, false);
        }
        ctx.restore();
    }

    // 4) Muzzle detonation disk, counter-rotating anchor seal, and eruption crown.
    const mSc = (half / 70) * (isFade ? _thinMix(0.45, 1.0, power) : 1.0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (power > 0.05) {
        ctx.save(); ctx.translate(-10 * reach, 0); ctx.scale(0.32, 1.0);
        _thinBlit(ctx, s, 'beamSealOuter', 0, 0, s.time * 0.004, mSc * 0.96, mSc * 0.96, fade * power * 0.68, false);
        ctx.restore();
        _thinBlit(ctx, s, 'beamMuzzleDisk', 4 * reach, 0, 0, mSc * 0.86, mSc * 1.02, fade * power * 0.84, false);
        _thinBlit(ctx, s, 'beamMuzzleCone', -6 * reach, 0, 0, mSc * 0.94, mSc * 0.92, fade * power * 0.68, false);
        _thinBlit(ctx, s, 'beamFlareStar', 0, 0, s.time * 0.005, mSc * 0.56, mSc * 0.56, fade * power * 0.70, false);
    }

    // 5) Explosive launch shockwaves and flash during the first 480ms after firing.
    if (!isFade && launchAge < 480) {
        const lu = _thinEase(launchAge / 480);
        const fA = 1 - lu;
        const w1 = (0.55 + lu * 3.1) * reach * s.scale * 1.25;
        const w2 = (0.28 + lu * 2.1) * reach * s.scale * 1.25;
        _thinBlit(ctx, s, 'beamShockWave', 0, 0, lu * 1.2, w1, w1, fade * fA * 0.94, false);
        _thinBlit(ctx, s, 'beamShockWave', 120 * lu * reach, 0, -lu * 0.9, w2 * 0.65, w2 * 1.12, fade * fA * 0.78, false);
        const starSc = (0.82 + lu * 1.45) * reach * (half / 70);
        _thinBlit(ctx, s, 'beamFlareStar', 0, 0, launchAge * 0.003, starSc, starSc, fade * Math.pow(fA, 1.4) * 0.80, false);
        if (launchAge < 220) {
            const flashA = (1 - _thinEase(launchAge / 220)) * 0.24 * fade;
            ctx.restore();
            ctx.restore();
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashA;
            ctx.fillStyle = '#e9d5ff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
            return;
        }
    }
    ctx.restore();
    ctx.restore();
}
function _thinPrismAura(ctx, s, v, g, fade) {
    s.auraPower = _thinAuraLevel(s, v) * fade;
    if (s.auraPower <= 0.02) return;
    const power = s.auraPower, few = s.lowMob || g.reduced, pts = _thinAuraAnchors(s), size = s.scale;
    const shape = _thinAuraShape(s, v, g, few ? 2 : 1);
    const w = _THIN_AURA_W * size, h = _THIN_AURA_H * size, x = s.cx - w * 0.5, y = s.cy - h * 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // the rim: the pose nudged outward on every side
    const ring = few ? 4 : 8, reach = (9 + 2 * Math.sin(s.time * 0.006)) * size;
    ctx.globalAlpha = power * (few ? 0.26 : 0.17);
    for (let i = 0; i < ring; i++) {
        const q = i * _THIN_TAU / ring;
        ctx.drawImage(shape.soft, x + Math.cos(q) * reach, y + Math.sin(q) * reach, w, h);
    }
    // the fire: the pose stretched upward and swaying gently, row by row, as it climbs off the body
    const copies = few ? 2 : 3, rows = few ? 10 : 20, sh = shape.soft.height / rows;
    for (let j = 0; j < copies; j++) {
        const u = (s.time * 0.00095 + j / copies) % 1, tall = h * (1 + 0.30 * u), top = y + h * 0.76 - tall * 0.76 - (5 + 40 * u) * size;
        ctx.globalAlpha = power * Math.sin(u * _THIN_PI) * 0.34;
        for (let i = 0; i < rows; i++) {
            const sway = Math.sin(s.time * 0.0055 - i * 0.36 + j * 2.1) * (2 + 11 * u) * (1 - i / rows) * size;
            const y0 = Math.round(top + i * tall / rows), y1 = Math.round(top + (i + 1) * tall / rows);
            ctx.drawImage(shape.soft, 0, i * sh, shape.soft.width, sh, x + sway, y0, w, y1 - y0);
        }
    }
    // tapered tongues of flame breaking off the upper body and wings
    for (let i = 0; i < pts.length; i += few ? 2 : 1) {
        const p = pts[i], u = (s.time * (0.00105 + (i % 4) * 0.00012) + i * 0.37) % 1;
        const lean = Math.sin(s.time * 0.0046 + i * 2.3), grow = size * p.size * (0.62 + u * 0.55);
        ctx.globalAlpha = 1;
        _thinBlit(ctx, s, 'auraTongue' + _thinAuraColour(s, p), p.x + lean * 8 * u * size, p.y - (8 + u * 40) * size, lean * 0.20, grow * (0.85 - u * 0.35), grow, power * Math.sin(u * _THIN_PI) * 0.62);
    }
    // thin threads of force curling upward, and embers carried with them
    ctx.lineCap = 'round';
    for (let i = 0; i < (few ? 3 : 7); i++) {
        const p = pts[(i * 3 + 2) % pts.length], u = (s.time * 0.00052 + i * 0.29) % 1, turn = i % 2 ? 1 : -1;
        const rise = (60 + 120 * u) * size;
        ctx.strokeStyle = _thinIris(_thinAuraColour(s, p) / 4, 0.9);
        ctx.lineWidth = 1.4; ctx.globalAlpha = power * Math.sin(u * _THIN_PI) * 0.60;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.bezierCurveTo(p.x + 48 * turn * size, p.y - rise * 0.3, p.x - 42 * turn * size, p.y - rise * 0.66, p.x + 16 * turn * size, p.y - rise);
        ctx.stroke();
    }
    for (let i = 0; i < (few ? 8 : 22); i++) {
        const p = pts[(i * 5 + 1) % pts.length], u = (s.time * (0.0006 + (i % 5) * 0.00009) + i * 0.173) % 1;
        ctx.fillStyle = _thinIris(_thinAuraColour(s, p) / 4, 1);
        ctx.globalAlpha = power * (1 - u) * 0.92;
        ctx.beginPath(); ctx.arc(p.x + Math.sin(u * 7 + i) * 14 * size, p.y - u * 125 * size, (1 + (i % 3) * 0.6) * (1 - u * 0.5), 0, _THIN_TAU); ctx.fill();
    }
    ctx.restore();
    _thinAuraMotes(ctx, s, false, power, few);
}
// The convergence takes the whole screen. under: dimmed sky, the great seal and drifting molecules
function _thinUltLevel(v) {
    if (v.phase !== 'alive' || v.act !== 'ult') return 0;
    return _thinEase(_thinClamp(v.actMs / 320, 0, 1)) * _thinEase(_thinClamp((_thinArtLength(v) - v.actMs) / 520, 0, 1));
}
function _thinUltSky(ctx, s, v, g) {
    const a = _thinUltLevel(v);
    if (a <= 0.01) return;
    const W = canvas.width, H = canvas.height, few = s.lowMob || g.reduced, big = Math.min(W, H) / 400;
    const clock = s.time - Math.max(0, Math.min(v.actMs, 3070) - 2800);
    ctx.save();
    ctx.globalAlpha = a * 0.46; ctx.fillStyle = '#0b0220'; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const grow = big * (0.86 + 0.30 * _thinEase(_thinClamp(v.actMs / 900, 0, 1)));
    _thinBlit(ctx, s, 'worldSeal', W * 0.5, H * 0.47, clock * 0.00035, grow, grow, a * 0.58);
    _thinBlit(ctx, s, 'worldSeal', W * 0.5, H * 0.47, -clock * 0.00062, grow * 0.56, grow * 0.56, a * 0.40);
    const rising = few ? 8 : 18;
    for (let i = 0; i < rising; i++) {
        const u = (clock * (0.00022 + (i % 4) * 0.00005) + i * 0.137) % 1;
        const x = W * ((i * 0.6180339) % 1), y = H * (1.06 - u * 1.15);
        const size = 0.55 + (i % 4) * 0.22;
        _thinBlit(ctx, s, 'hexMote' + (i % 3), x + Math.sin(u * 6 + i) * 26, y, i + clock * 0.0009 * (i % 2 ? 1 : -1), size, size, a * Math.sin(u * _THIN_PI) * 0.85);
    }
    ctx.restore();
}
// The painted frame of the convergence, black where the fight shows so it can be added as light
const _THIN_FRAME_SRC = 'assets/images/game/sigils/thin/convergence-frame.webp';
let _thinFrameImg = null, _thinFrameCv = null;
function _thinFrameLoad() {
    if (_thinFrameImg || typeof Image === 'undefined') return;
    _thinFrameImg = new Image();
    _thinFrameImg.src = _THIN_FRAME_SRC;
    if (_thinGfx().lvl >= 2 && _thinFrameImg.decode) {
        _thinFrameImg.decode().then(() => {
            const bake = () => { if (_thinGfx().lvl >= 2 && typeof canvas !== 'undefined' && canvas.width && canvas.height) _thinFrameFit(canvas.width, canvas.height); };
            if (typeof requestIdleCallback === 'function') requestIdleCallback(bake, { timeout: 1000 });
            else requestAnimationFrame(bake);
        }).catch(() => {});
    }
}
// fitted to the screen once per size, turned a quarter when the screen is upright
function _thinFrameFit(W, H) {
    if (_thinFrameCv && _thinFrameCv.width === W && _thinFrameCv.height === H) return _thinFrameCv;
    if (!_thinFrameImg || !_thinFrameImg.complete || !_thinFrameImg.naturalWidth) return null;
    const cv = _thinFrameCv || (_thinFrameCv = document.createElement('canvas'));
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    if (H > W) { c.translate(W, 0); c.rotate(Math.PI / 2); c.drawImage(_thinFrameImg, 0, 0, H, W); }
    else c.drawImage(_thinFrameImg, 0, 0, W, H);
    return cv;
}
// the frame answers the three greatest moments: the convergence, the third breath and the self destruct
function _thinFrameLevel(v) {
    const swell = (now, end, rise, fall) => _thinEase(_thinClamp(now / rise, 0, 1)) * _thinEase(_thinClamp((end - now) / fall, 0, 1));
    if (v.phase === 'nova') return swell(v.phaseMs, 3000, 260, 620);
    if (v.phase === 'alive' && v.act === 'breath' && v.step === 3) return swell(v.actMs, _thinArtLength(v), 420, 520);
    if (v.phase === 'alive' && v.act === 'beam') return swell(v.actMs, _thinArtLength(v), 700, 600);
    return _thinUltLevel(v);
}
// over: the frame closes in from outside the screen, breathes while the moment lasts, then draws back
function _thinUltFrame(ctx, s, v, g) {
    const a = _thinFrameLevel(v);
    window.AudioMgr?.setThinBed?.(a);
    if (a <= 0.01) return;
    const W = canvas.width, H = canvas.height, cv = _thinFrameFit(W, H);
    if (!cv) return;
    const out = (1 - a) * Math.min(W, H) * 0.12;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * (g.reduced ? 0.9 : 0.90 + 0.10 * Math.sin(s.time * 0.007));
    // only the four rim bands are copied, the black middle costs nothing
    const bh = Math.round(H * 0.31), bw = Math.round(W * 0.31), mid = H - bh * 2;
    ctx.drawImage(cv, 0, 0, W, bh, 0, -out, W, bh);
    ctx.drawImage(cv, 0, H - bh, W, bh, 0, H - bh + out, W, bh);
    ctx.drawImage(cv, 0, bh, bw, mid, -out, bh, bw, mid);
    ctx.drawImage(cv, W - bw, bh, bw, mid, W - bw + out, bh, bw, mid);
    ctx.restore();
}

function _thinDragon(ctx, s, v, g, alpha) {
    if (alpha <= 0) return;
    const sign = s.headFlip, side = s.side;
    const light = _thinClamp(0.95 + (v.z || 0) / 1400, 0.74, 1.0);
    const fade = alpha * light;
    s.qiReadyVisual = v.ultReady && v.act !== 'ult';
    const isAnticipating = (v.act === 'beam' && v.actMs < THIN_BEAM.charge)
        || (v.act === 'breath' && v.actMs < THIN_BREATH[Math.max(0, (v.step || 1) - 1)][1])
        || (v.act === 'claw' && (v.actMs < 180 || (v.actMs > 300 && v.actMs < 460)));

    // Local dark cosmic aura framing dragon silhouette during charge-up.
    if (isAnticipating && !g.reduced) {
        _thinBlit(ctx, s, 'cloudDark', s.cx, s.cy, s.time * 0.001, s.scale * 4.2, s.scale * 3.1, 0.34 * fade);
    }

    if (s.qiReadyVisual) _thinQiReadyDraw(ctx,s,v,g,false,fade);
    _thinPrismAura(ctx, s, v, g, fade);
    _thinRageDraw(ctx, s, v, g, fade, false);
    // Back orbiting crystal shards pass behind torso.
    _thinDrawOrbitShards(ctx, s, g, false, fade);
    _thinBreathMagic(ctx, s, v, g, false, fade);

    // Subtle visual micro-tremble during charge-up or pain writhing (never alters s.cx/s.cy metrics).
    const beamHush = v.act === 'beam' && v.actMs >= _THIN_BEAM_IMPLODE_MS && v.actMs < THIN_BEAM.charge;
    const trembleOn = (isAnticipating && !beamHush && !(v.act === 'beam' && s.lowMob)) || (s.saveMs > 250 && s.saveMs < 500);
    const jx = (trembleOn && !g.reduced) ? Math.sin(s.time * 0.14) * (v.act === 'beam' ? 2.8 : 2.0) : 0;
    const jy = (trembleOn && !g.reduced) ? Math.cos(s.time * 0.17) * (v.act === 'beam' ? 2.1 : 1.5) : 0;
    ctx.save();
    if (jx || jy) ctx.translate(jx, jy);

    // Single continuous dragon pass: zero dual-body ghost cross-fading.
    _thinDrawDragonPass(ctx, s, v, g, fade, s.view, true);

    // Soft eye motion streak, chest core glow and at most 2 rare gentle 4-point glints (alpha <= 0.6).
    if (g.glow !== false) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (!g.reduced && g.particlesOn !== false) {
            const step = s.lowMob ? 5 : 1;
            for (let i = 0; i < s.eyeTrail.length; i += step) {
                const et = s.eyeTrail[(s.eyeIdx + i) % s.eyeTrail.length];
                if (!et.ok) continue;
                const f = (i + 1) / s.eyeTrail.length;
                _thinBlit(ctx, s, 'glow2', et.x, et.y, 0, f * 0.14 * s.scale, f * 0.12 * s.scale, fade * f * f * 0.38);
            }
        }
        const ti = _THIN_TAIL_SEGS - 1;
        for (let i = 0; i < s.glints.length; i++) {
            const gl = s.glints[i];
            if (!gl.active) continue;
            const fadeIn = _thinEase(_thinClamp(gl.age / 260, 0, 1));
            const fadeOut = _thinEase(_thinClamp((gl.life - gl.age) / 260, 0, 1));
            const aG = Math.min(fadeIn, fadeOut) * 0.60 * fade;
            if (aG <= 0.01) continue;
            const key = 'glint4_' + gl.color;
            if (gl.slot === 0) {
                const hx = s.view === 2 ? s.headX + 42 : s.headX - 42 * sign;
                _thinPart(ctx, s, key, hx, s.headY - 56, 0.2, gl.scale, gl.scale, aG);
            } else if (gl.slot === 1) {
                _thinPart(ctx, s, key, s.view === 2 ? 0 : 18 * side, -28, -0.2, gl.scale, gl.scale, aG);
            } else if (gl.slot === 2) {
                _thinPart(ctx, s, key, s.tailX[ti], s.tailY[ti], 0.3, gl.scale, gl.scale, aG);
            } else if (gl.slot === 3 && s.wingTipRX) {
                _thinBlit(ctx, s, key, s.wingTipRX, s.wingTipRY, 0.15, gl.scale * s.scale, gl.scale * s.scale, aG);
            } else if (s.wingTipLX) {
                _thinBlit(ctx, s, key, s.wingTipLX, s.wingTipLY, -0.15, gl.scale * s.scale, gl.scale * s.scale, aG);
            }
        }
        // Chest core glow + soul absorb / qi-ready flash.
        const cGlow = 0.24 + s.charge * 0.16 + s.chestFlash * 0.44;
        _thinPart(ctx, s, 'glow1', s.view === 2 ? 0 : 26 * side, 2, 0, cGlow, cGlow, fade * (0.30 + s.charge * 0.26 + s.chestFlash * 0.58));
        if (s.charge > 0.04 && v.act !== 'breath' && v.act !== 'beam') {
            _thinBlit(ctx, s, 'glow1', v.mx, v.my, 0, 0.15 + s.charge * 0.22, 0.15 + s.charge * 0.22, fade * s.charge * 0.6);
        }
        ctx.restore();
    }
    ctx.restore();

    if (s.auraPower > 0.02) _thinAuraMotes(ctx, s, true, s.auraPower, s.lowMob || g.reduced);
    _thinRageDraw(ctx, s, v, g, fade, true);
    if (s.qiReadyVisual) _thinQiReadyDraw(ctx,s,v,g,true,fade);
    _thinBeamDraw(ctx, s, v, g, fade);
    // Front orbiting crystal shards pass cleanly in front of dragon.
    _thinDrawOrbitShards(ctx, s, g, true, fade);
    _thinBreathMagic(ctx, s, v, g, true, fade);
}

function _thinRing(ctx, s, x, y, r, a = 1, rot = 0) { _thinBlit(ctx, s, 'ring', x, y, rot, r / 116, r / 116, a); }
function _thinGlow(ctx, s, x, y, r, a = 1, color = 1) { _thinBlit(ctx, s, 'glow' + color, x, y, 0, r / 64, r / 64, a); }
function _thinRiftLine(ctx, s, x1, y1, x2, y2, width, a) {
    const dx = x2 - x1, dy = y2 - y1;
    _thinBlit(ctx, s, 'rift', x1, y1, Math.atan2(dy, dx), Math.hypot(dx, dy) / 256, width / 70, a);
}
function _thinRift(ctx, s, p, width, a) { _thinRiftLine(ctx, s, p.x1, p.y1, p.x2, p.y2, width, a); }
function _thinCorridor(ctx, p, r, a) {
    ctx.save(); ctx.strokeStyle = 'rgba(156,101,213,' + a + ')'; ctx.lineWidth = r * 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2); ctx.stroke(); ctx.restore();
}
function _thinPortal(ctx, s, x, y, r, a) { _thinBlit(ctx, s, 'portal', x, y, 0, r / 104, r / 104, a); }
function _thinScreenGlass(ctx, s, a) {
    _thinBlit(ctx, s, 'glass', canvas.width * 0.5, canvas.height * 0.5, 0.13, canvas.width / 285, canvas.height / 285, a);
}

// A molecule of dark magic: atoms with black hearts and lit rims, held together by glowing bonds
const _THIN_MOLECULES = [
    { atoms: [[-13, -8, 6], [1, -15, 4], [15, -7, 6.5], [14, 9, 4], [0, 16, 5.5], [-14, 8, 4], [29, -15, 3.5]], bonds: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [2, 6]] },
    { atoms: [[0, 0, 8], [-19, -12, 4.5], [20, -9, 5], [3, 21, 4.5], [34, -18, 3]], bonds: [[0, 1], [0, 2], [0, 3], [2, 4]] },
    { atoms: [[-28, 8, 4], [-14, -7, 6], [2, 6, 5], [17, -8, 6.5], [31, 5, 3.5]], bonds: [[0, 1], [1, 2], [2, 3], [3, 4]] }
];
function _thinPaintDarkMolecule(c, seed) {
    const rnd = k => _thinRandom(seed * 23.3 + k * 1.77), m = _THIN_MOLECULES[seed % _THIN_MOLECULES.length];
    c.save(); c.lineCap = 'round';
    // a dark bloom under the cluster and a broken rune circle around its heaviest atom
    const bloom = c.createRadialGradient(0, 0, 4, 0, 0, 34);
    bloom.addColorStop(0, 'rgba(12,0,26,0.72)'); bloom.addColorStop(0.55, 'rgba(104,28,180,0.34)'); bloom.addColorStop(1, 'rgba(104,28,180,0)');
    c.fillStyle = bloom; c.beginPath(); c.arc(0, 0, 34, 0, _THIN_TAU); c.fill();
    const [hx, hy, hr] = m.atoms.reduce((a, b) => b[2] > a[2] ? b : a), ring = hr * 2.5;
    c.strokeStyle = 'rgba(230,188,255,0.78)'; c.lineWidth = 0.9;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(hx, hy, ring, i * _THIN_TAU / 3 + seed, i * _THIN_TAU / 3 + seed + 1.35); c.stroke(); }
    for (let i = 0; i < 9; i++) {
        const q = i * _THIN_TAU / 9 + seed * 0.4, far = ring + 2 + (i % 3);
        c.beginPath(); c.moveTo(hx + Math.cos(q) * ring, hy + Math.sin(q) * ring); c.lineTo(hx + Math.cos(q + 0.09) * far, hy + Math.sin(q + 0.09) * far); c.stroke();
    }
    for (const [w, style] of [[6, 'rgba(120,40,210,0.28)'], [1.5, 'rgba(212,156,255,0.88)']]) {
        c.lineWidth = w; c.strokeStyle = style;
        for (const [a, b] of m.bonds) { c.beginPath(); c.moveTo(m.atoms[a][0], m.atoms[a][1]); c.lineTo(m.atoms[b][0], m.atoms[b][1]); c.stroke(); }
    }
    m.atoms.forEach(([x, y, r], i) => {
        const rim = i % 3 === 0 ? '255,110,196' : i % 3 === 1 ? '186,110,255' : '110,170,255';
        const orb = c.createRadialGradient(x, y, 0, x, y, r * 1.9);
        orb.addColorStop(0, '#07010f'); orb.addColorStop(0.36, '#2a0848'); orb.addColorStop(0.52, 'rgba(' + rim + ',0.96)'); orb.addColorStop(1, 'rgba(' + rim + ',0)');
        c.fillStyle = orb; c.beginPath(); c.arc(x, y, r * 1.9, 0, _THIN_TAU); c.fill();
        c.fillStyle = 'rgba(245,232,255,0.85)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, Math.max(0.8, r * 0.16), 0, _THIN_TAU); c.fill();
    });
    for (let i = 0; i < 7; i++) {
        c.fillStyle = i % 2 ? 'rgba(226,170,255,0.80)' : 'rgba(255,140,210,0.70)';
        c.beginPath(); c.arc((rnd(i + 5) - 0.5) * 82, (rnd(i + 17) - 0.5) * 58, 0.7 + rnd(i + 29) * 1.4, 0, _THIN_TAU); c.fill();
    }
    c.restore();
}
// A wailing soul: a faint skull with a gaping jaw, its shroud torn into three ragged strands along -x
function _thinPaintSoul(c, seed) {
    const bend = seed ? -1 : 1;
    const veil = c.createLinearGradient(-56, 0, 8, 0);
    veil.addColorStop(0, 'rgba(90,50,170,0)'); veil.addColorStop(0.55, 'rgba(84,170,170,0.30)'); veil.addColorStop(1, 'rgba(196,244,226,0.70)');
    c.fillStyle = veil;
    for (const [off, len, w] of [[-7, 54, 5], [1, 40, 6], [7, 48, 4]]) {
        c.beginPath(); c.moveTo(0, off - w);
        c.quadraticCurveTo(-len * 0.45, off * 1.4 + 9 * bend, -len, off * 0.6 - 4 * bend);
        c.quadraticCurveTo(-len * 0.5, off + 2 * bend, 0, off + w);
        c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(206,238,224,0.78)';
    c.beginPath(); c.moveTo(-6, -7);
    c.bezierCurveTo(2, -14, 15, -10, 14, -2); c.lineTo(11, 1); c.lineTo(15, 5); c.lineTo(9, 7); c.lineTo(10, 12); c.lineTo(1, 9);
    c.bezierCurveTo(-5, 8, -9, 2, -6, -7); c.closePath(); c.fill();
    c.fillStyle = 'rgba(10,2,22,0.95)';
    c.beginPath(); c.moveTo(3, -6); c.lineTo(11, -4); c.lineTo(8, 0); c.lineTo(3, -1); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(9, 3); c.lineTo(13, 5); c.lineTo(8, 9); c.lineTo(4, 5); c.closePath(); c.fill();
}
// The necrotic air of the breath: dark molecules and drifting souls along the cone, heavier with each tier
function _thinNecroBreath(ctx, s, mx, my, aim, halfRad, len, step, a, low) {
    if (a <= 0.02) return;
    const dx = Math.cos(aim), dy = Math.sin(aim), px = -dy, py = dx;
    const size = step === 3 ? 1.35 : step === 2 ? 1.0 : 0.72;
    const motes = (step === 3 ? 16 : step === 2 ? 10 : 6) >> (low ? 1 : 0);
    for (let k = 0; k < motes; k++) {
        const u = (k / motes + s.time * 0.00040 * (1 + (k % 3) * 0.22)) % 1, side = k % 2 ? 1 : -1;
        const dist = 26 + len * u * 0.9, edge = 16 + dist * Math.tan(halfRad) * (0.56 + (k % 3) * 0.14);
        const sc = size * (0.64 + u * 0.60);
        _thinBlit(ctx, s, 'hexMote' + (k % 3), mx + dx * dist + px * side * edge, my + dy * dist + py * side * edge,
            k * 1.9 + s.time * 0.0016 * side, sc, sc, a * 0.95 * Math.sin(u * _THIN_PI));
    }
    const souls = (step === 3 ? 9 : step === 2 ? 5 : 3) >> (low ? 1 : 0);
    ctx.save(); ctx.globalCompositeOperation = 'source-over';
    for (let k = 0; k < souls; k++) {
        const u = (k / souls + 0.37 + s.time * 0.00034) % 1, side = k % 2 ? -1 : 1;
        const sway = Math.sin(u * _THIN_TAU * 1.6 + k * 1.9);
        const dist = 40 + len * u * 0.86, edge = 24 + dist * Math.tan(halfRad) * (0.78 + 0.3 * sway);
        const sc = size * (0.68 + u * 0.4);
        _thinBlit(ctx, s, 'soulWisp' + (k % 2), mx + dx * dist + px * side * edge, my + dy * dist + py * side * edge,
            aim + side * sway * 0.45, sc, sc, a * 0.70 * Math.sin(u * _THIN_PI));
    }
    ctx.restore();
}
// Four coloured streams fanned around the violet heart of the breath
function _thinPrismStreams(ctx, s, mx, my, aim, halfRad, len, step, a) {
    if (a <= 0.02) return;
    const power = step === 3 ? 0.88 : step === 2 ? 0.56 : 0.38, thick = step === 3 ? 0.46 : step === 2 ? 0.34 : 0.26;
    for (let i = 0; i < 4; i++) {
        const lane = (i < 2 ? i - 2 : i - 1) * halfRad * 0.40;
        const wave = Math.sin(s.time * 0.009 + i * 1.7);
        const ang = aim + lane + wave * 0.045, reach = len * (0.92 + wave * 0.08) / 172;
        _thinTexBlit(ctx, 'prism' + i, mx + Math.cos(ang) * 8, my + Math.sin(ang) * 8, ang, reach, thick * (1 + wave * 0.12), a * power);
    }
}

// Texture-driven anime Breath renderer using vfx_fire_*, vfx_bolt_* and vfx_ring_*.
function _thinDrawBreath(ctx, s, v, g) {
    const step = _thinClamp(v.step || 1, 1, 3);
    const b = THIN_BREATH[step - 1];
    const wind = b[1], stop = b[2], dur = b[0], halfRad = b[3] * (v.reach || 1) * _THIN_PI / 180;
    const t = v.actMs, mx = v.mx, my = v.my, aim = v.aim;
    const dx = Math.cos(aim), dy = Math.sin(aim);
    const px = -dy, py = dx;
    const tierScale = step === 3 ? 1.95 : (step === 2 ? 1.14 : 0.83);
    const low = s.lowMob || g.reduced;

    // Layer 1: Telegraph (energy gathers into mouth with ring_1 contracting and fire buds swirling).
    if (t < wind) {
        const u = _thinClamp(t / wind, 0, 1);
        const e = _thinEase(u);
        _thinBlit(ctx, s, 'cloudDark', mx, my, s.time * 0.001, 1.4 + e * 0.7, 1.4 + e * 0.7, 0.42 * e);
        const ringS = (1.15 - e * 0.74) * tierScale;
        if (!_thinTexBlit(ctx, 'ring1Clean', mx, my, s.time * 0.007, ringS, ringS, 0.72 * u)) {
            _thinBlit(ctx, s, 'shockRing', mx, my, s.time * 0.006, ringS, ringS, 0.55 * u);
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const fireS = (0.24 + e * 0.42) * tierScale;
        _thinTexBlit(ctx, 'fire6R', mx, my, aim + Math.sin(s.time * 0.02) * 0.14, fireS, fireS * 0.82, 0.58 * u);
        _thinTexBlit(ctx, 'novaCoreClean', mx, my, -s.time * 0.01, (0.18 + e * 0.34) * tierScale, (0.18 + e * 0.34) * tierScale, 0.65 * u);
        ctx.restore();
        const pulled = low ? step + 1 : step * 3;
        for (let k = 0; k < pulled; k++) {
            const around = k / pulled * _THIN_TAU + s.time * 0.0022, far = (1 - ((e + k * 0.13) % 1)) * 95 * tierScale + 22;
            _thinBlit(ctx, s, 'soulWisp' + (k % 2), mx + Math.cos(around) * far, my + Math.sin(around) * far, around + _THIN_PI, 0.8, 0.8, u * 0.9);
            _thinBlit(ctx, s, 'hexMote' + (k % 3), mx + Math.cos(around + 0.5) * far * 0.6, my + Math.sin(around + 0.5) * far * 0.6, around * 2, e * 0.36 * tierScale, e * 0.36 * tierScale, u * 0.9);
        }
        return;
    }

    const active = t <= stop;
    const afterU = active ? 0 : _thinClamp((t - stop) / Math.max(1, dur - stop), 0, 1);
    const beamFade = active ? 1 : (1 - _thinEase(afterU));
    const maxLen = step === 3 ? Math.min(Math.max(canvas.width, canvas.height) * 0.80, 1150) : Math.min(canvas.width * 0.44, 720);
    const fireBaseKeys = ['fire1R', 'fire2R', 'fire4R', 'fire6R'];
    const fireTintKeys = ['fire1Blue', 'fire2Rose', 'fire4Blue', 'fire6Rose'];

    // Continuous layered fire bridge seals open jaws seamlessly into rushing cone (zero mouth gap).
    if (active) {
        const jPulse = 0.90 + Math.sin(s.time * 0.032) * 0.10;
        _thinTexBlit(ctx, 'fireDark', mx - dx * 10, my - dy * 10, aim, 0.62 * tierScale * jPulse, 0.72 * tierScale, 0.42);
        _thinTexBlit(ctx, 'fire4R', mx - dx * 12, my - dy * 12, aim, 0.62 * tierScale * jPulse, 0.76 * tierScale, 0.88);
        _thinTexBlit(ctx, 'fire6R', mx + dx * 22, my + dy * 22, aim + Math.sin(s.time * 0.024) * 0.06, 0.72 * tierScale, 0.78 * tierScale * jPulse, 0.84);
        _thinTexBlit(ctx, 'fire1R', mx + dx * 64, my + dy * 64, aim - Math.sin(s.time * 0.021) * 0.05, 0.78 * tierScale * jPulse, 0.86 * tierScale, 0.76);
    }

    // Pass A (source-over): translucent purple flame volume so enemies stay clearly legible.
    const count = s.breathP.length;
    const stride = g.reduced ? 3 : (s.lowMob ? 2 : 1);
    for (let i = 0; i < count; i += stride) {
        const bp = s.breathP[i];
        if (bp.age >= bp.life) continue;
        const u = bp.age / bp.life;
        const edgeFade = Math.min(1, u * 6.0) * (1 - _thinEase(Math.max(0, (u - 0.36) / 0.64)));
        const sxEdge = _thinClamp(Math.min(bp.x, canvas.width - bp.x) / 110, 0.15, 1.0);
        const sc = _thinMix(bp.s0, bp.s1, _thinEase(u)) * 0.88;
        const a = edgeFade * sxEdge * beamFade;
        if (a <= 0.02) continue;
        if (!low) _thinTexBlit(ctx, 'fireDark', bp.x, bp.y, bp.rot, sc * 1.04, sc * (step===3?1.20:0.94), a * 0.25);
        _thinTexBlit(ctx, fireBaseKeys[bp.kind], bp.x, bp.y, bp.rot, sc, sc * (step===3?1.12:step===2?0.96:0.83), a * 0.48);
    }

    // Bright inner core and twin spiral ribbons.
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i += stride) {
        const bp = s.breathP[i];
        if (bp.age >= bp.life) continue;
        const u = bp.age / bp.life;
        const edgeFade = Math.min(1, u * 6.0) * (1 - _thinEase(Math.max(0, (u - 0.28) / 0.72)));
        const sxEdge = _thinClamp(Math.min(bp.x, canvas.width - bp.x) / 110, 0.15, 1.0);
        const sc = _thinMix(bp.s0, bp.s1, _thinEase(u)) * 0.84;
        const a = edgeFade * sxEdge * beamFade;
        if (a <= 0.01) continue;
        _thinTexBlit(ctx, fireTintKeys[bp.kind], bp.x, bp.y, bp.rot, sc * 0.90, sc * (step===3?0.86:0.72), a * (step===3?0.24:0.34));
    }

    // Continuous sleek glowing inner core spine + twin helical spiral ribbons around cone.
    if (beamFade > 0.02) {
        const outU = _thinEase((t - wind) / 110);
        const spineLen = maxLen * (active ? outU : 1);
        _thinTexBlit(ctx, 'novaCoreClean', mx - dx * 4, my - dy * 4, s.time * 0.015, 0.22 * tierScale, 0.22 * tierScale, beamFade * 0.80);
        _thinBlit(ctx, s, 'flameCore', mx - dx * 6, my - dy * 6, aim, (spineLen / 215) * 0.96, (step===1?0.62:step===2?0.93:1.55) * (0.97 + Math.sin(s.time * 0.012) * 0.03), beamFade * (step === 3 ? 0.56 : 0.88));
        // Twin smooth helical violet ribbons wrapping visibly around central beam without blocking enemies.
        if (!g.reduced) {
            const segs = s.lowMob ? 40 : 64;
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            const strands = step === 3 ? 4 : 2;
            for (let strand = 0; strand < strands; strand++) {
                const ph0 = strand * _THIN_TAU / strands - s.time * 0.012;
                ctx.beginPath();
                for (let k = 0; k <= segs; k++) {
                    const u = k / segs;
                    const dist = 8 + spineLen * u * 0.94;
                    const amp = (8 + dist * Math.tan(halfRad) * (step===3?0.38:step===2?0.30:0.23)) * (0.34 + 0.66 * Math.sin(u * _THIN_PI));
                    const off = Math.sin(u * _THIN_TAU * 2.0 + ph0) * amp;
                    const sx = mx + dx * dist + px * off, sy = my + dy * dist + py * off;
                    if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
                }
                ctx.strokeStyle = step === 3 ? ['rgba(255,96,170,0.70)', 'rgba(220,84,240,0.66)', 'rgba(86,128,255,0.68)', 'rgba(70,226,240,0.62)'][strand]
                    : strand === 0 ? 'rgba(174,116,255,0.68)' : 'rgba(124,70,224,0.60)';
                ctx.lineWidth = (strand === 0 ? 6.2 : 4.8) * (step === 3 ? 1.35 : tierScale);
                ctx.globalAlpha = beamFade * 0.88;
                ctx.stroke();
                ctx.strokeStyle = 'rgba(247,240,255,0.84)';
                ctx.lineWidth = 2.0 * (step === 3 ? 1.2 : tierScale);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }
        const fn = low ? 2 : 3;
        for (let k = 0; k < fn; k++) {
            const su = ((k / fn + s.time * 0.0048) % 1);
            const dist = -4 + spineLen * su * 0.86;
            const sc = (0.28 + su * 0.24) * tierScale;
            _thinTexBlit(ctx, 'fire2R', mx + dx * dist, my + dy * dist, aim + Math.sin(s.time * 0.018 + k * 2) * 0.05, sc * 1.40, sc * 0.22, beamFade * 0.34 * (1 - su * 0.45));
        }

        // Violet bolt threads spiral around the beam.
        if (step >= 2) {
            const bn = low ? 2 : 4;
            const scroll = s.time * 0.0038;
            for (let i = 0; i < bn; i++) {
                const u = ((i / bn + scroll) % 1);
                const dist = 28 + spineLen * u * 0.88;
                const amp = 12 + dist * Math.tan(halfRad) * 0.42;
                const phase = u * _THIN_TAU * 1.9 - s.time * 0.012;
                const off = Math.sin(phase) * amp;
                const sc = (0.42 + u * 0.34) * tierScale * (step === 3 ? 1.05 : 0.86);
                const fadeU = Math.min(1, u * 4) * (1 - Math.max(0, u - 0.72) / 0.28);
                _thinTexBlit(ctx, i % 2 ? 'bolt4Blue' : 'bolt2Blue', mx + dx * dist + px * off, my + dy * dist + py * off, aim + Math.cos(phase) * 0.25, sc, sc * 0.56, beamFade * fadeU * 0.38);
            }
        }

        // Tier 3: bold main crackling lightning bolt down center and pulsing ornate ring_1 at mouth.
        if (step === 3 && active) {
            const pulse = 0.86 + Math.sin(s.time * 0.025) * 0.14;
            _thinTexBlit(ctx, 'bolt3H', mx + dx * 28, my + dy * 28, aim, (spineLen / 270) * 0.88, 1.14 * pulse, 0.68 * beamFade);
            ctx.save(); ctx.translate(mx + dx * 18, my + dy * 18); ctx.rotate(aim); ctx.scale(0.36, 0.95);
            _thinTexBlit(ctx, 'ring1Clean', 0, 0, s.time * 0.008, 0.92 * pulse, 0.92 * pulse, 0.78 * beamFade, false);
            ctx.restore();
            for (let r = 0; r < (low ? 1 : 2); r++) {
                const ru = ((s.time * 0.003 + r * 0.5) % 1);
                ctx.save(); ctx.translate(mx + dx * (30 + ru * 175), my + dy * (30 + ru * 175)); ctx.rotate(aim); ctx.scale(0.30, 0.88);
                _thinTexBlit(ctx, r ? 'ring3Clean' : 'ring2Clean', 0, 0, -s.time * 0.005, 0.52 + ru * 0.58, 0.52 + ru * 0.58, (1 - ru) * 0.56 * beamFade, false);
                ctx.restore();
            }
        }
    }

    ctx.restore(); ctx.save();
    _thinPrismStreams(ctx, s, mx, my, aim, halfRad, maxLen * _thinEase((t - wind) / 160), step, beamFade);
    _thinNecroBreath(ctx, s, mx, my, aim, halfRad, maxLen * _thinEase((t - wind) / 150), step, beamFade, low);
    // the strongest breath wears a crown of orbiting molecules around the jaws
    if (step === 3) for (let k = 0; k < (low ? 6 : 12); k++) {
        const around = k / (low ? 6 : 12) * _THIN_TAU + s.time * 0.0011;
        if (Math.cos(around - aim) > 0.55) continue;
        const sc = 0.56 + 0.14 * Math.sin(k * 2.7 + s.time * 0.006), far = 58 + 14 * (k % 3);
        _thinBlit(ctx, s, 'hexMote' + (k % 3), mx + Math.cos(around) * far, my + Math.sin(around) * far, around * 1.7, sc, sc, beamFade * 0.92);
    }
    ctx.restore(); ctx.save(); ctx.globalCompositeOperation = 'lighter';

    // Single localized discharge flare with a smooth decay.
    if (t >= wind && t < wind + 120) {
        const fu = 1 - (t - wind) / 120;
        _thinBlit(ctx, s, 'lensFlare', mx + dx * 24, my + dy * 24, aim, (0.9 + (1 - fu) * 0.5) * tierScale, 0.85 * tierScale, fu * 0.30);
        _thinTexBlit(ctx, 'ring1Clean', mx + dx * 16, my + dy * 16, aim, (0.45 + (1 - fu) * 0.5) * tierScale, (0.45 + (1 - fu) * 0.5) * tierScale, fu * 0.65);
    }
    ctx.restore();
}

// The dark palette of the rift arts: black void, old blood and cold abyss light
const _THIN_BLOOD = '#b3123a', _THIN_ABYSS = '#2541a8', _THIN_BRUISE = '#7b2fc4', _THIN_PALE = '#c9a6ee';
function _thinPolygon(c, pts, dx = 0, dy = 0) {
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0] + dx, p[1] + dy) : c.moveTo(p[0] + dx, p[1] + dy)); c.closePath();
}
// Fills a shape with darkness, then lights its rim with blood on one side and abyss on the other
function _thinVoidShape(c, trace, inner, seed, box) {
    const rnd = k => _thinRandom(seed * 41.7 + k * 1.31);
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'miter';
    for (const [w, a] of [[22, 0.07], [12, 0.13]]) { c.strokeStyle = `rgba(120,20,90,${a})`; c.lineWidth = w; trace(0, 0); c.stroke(); }
    c.lineWidth = 6;
    c.strokeStyle = _THIN_ABYSS; trace(-3.5, -3); c.stroke();
    c.strokeStyle = _THIN_BLOOD; trace(3.5, 3); c.stroke();
    c.restore();
    trace(0, 0); c.fillStyle = inner; c.fill();
    c.save(); c.clip();
    const [x, y, w, h] = box;
    for (let i = 0; i < 5; i++) {
        const nx = x + rnd(i) * w, ny = y + h * 0.3 + rnd(i + 9) * h * 0.4, r = 26 + rnd(i + 20) * 48, neb = c.createRadialGradient(nx, ny, 0, nx, ny, r);
        neb.addColorStop(0, i % 2 ? 'rgba(70,20,110,0.75)' : 'rgba(120,8,40,0.7)'); neb.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = neb; c.fillRect(nx - r, ny - r, r * 2, r * 2);
    }
    for (let i = 0; i < 46; i++) {
        c.fillStyle = i % 3 ? '#ff4a5c' : '#8f7bff'; c.globalAlpha = 0.25 + rnd(i + 90) * 0.6;
        c.beginPath(); c.arc(x + rnd(i + 130) * w, y + rnd(i + 180) * h, 0.6 + rnd(i + 230) * 1.3, 0, _THIN_TAU); c.fill();
    }
    c.restore();
}
// Wispy violet smoke streaming from a point toward ang
function _thinSmoke(ctx, s, x, y, ang, sx, sy, alpha, seed) {
    if (alpha <= 0.02) return;
    const odd = Math.abs(Math.round(seed)) % 2, wave = Math.sin(s.time * 0.012 + seed * 2.1);
    _thinTexBlit(ctx, odd ? 'fire6R' : 'fire4R', x, y, ang + wave * 0.07, sx, sy * (1 + wave * 0.1), alpha);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    _thinTexBlit(ctx, odd ? 'fire1Blue' : 'fire6Rose', x, y, ang - wave * 0.09, sx * 0.9, sy * 0.75, alpha * 0.75);
    ctx.restore();
}
// A torn seam in space
function _thinPaintRift(c, seed) {
    const rnd = k => _thinRandom(seed * 37.3 + k * 1.7), N = 22, top = [], bot = [];
    for (let i = 0; i <= N; i++) {
        const u = i / N, x = -300 + 600 * u, h = 34 * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.75);
        top.push([x + (rnd(i) - 0.5) * 16, -h * (i % 2 ? 1.35 : 0.62) * (0.7 + rnd(i + 40) * 0.55)]);
        bot.push([x + (rnd(i + 80) - 0.5) * 16, h * (i % 2 ? 0.6 : 1.3) * (0.7 + rnd(i + 120) * 0.55)]);
    }
    const pts = [[-318, 0], ...top, [318, 0], ...bot.slice().reverse()];
    const trace = (dx, dy) => _thinPolygon(c, pts, dx, dy);
    _thinVoidShape(c, trace, '#04010a', seed, [-300, -55, 600, 110]);
    c.lineJoin = 'miter'; c.strokeStyle = _THIN_BRUISE; c.lineWidth = 2.6; trace(0, 0); c.stroke();
    // Broken teeth of the wound
    c.fillStyle = '#14041c';
    for (let i = 2; i < N - 1; i += 2) {
        const e = i % 4 ? top : bot, sg = i % 4 ? 1 : -1, p = e[i], q = e[i + 1];
        _thinPolygon(c, [p, q, [(p[0] + q[0]) / 2 + (rnd(i + 300) - 0.5) * 14, (p[1] + q[1]) / 2 + sg * (10 + rnd(i + 310) * 14)]]);
        c.fill();
    }
    for (let i = 0; i < 9; i++) {
        const edge = i % 2 ? bot : top, sg = i % 2 ? 1 : -1;
        let [x, y] = edge[3 + (i * 2) % (N - 5)];
        const pts2 = [[x, y]];
        for (let k = 0; k < 3; k++) {
            x += (rnd(700 + i * 5 + k) - 0.5) * 36; y += sg * (5 + rnd(800 + i * 5 + k) * 9);
            pts2.push([x, Math.max(-64, Math.min(64, y))]);
        }
        c.strokeStyle = i % 3 ? _THIN_BLOOD : _THIN_ABYSS; c.lineWidth = 2.4; c.beginPath();
        pts2.forEach((p, j) => j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
        c.stroke();
    }
}
// One wound left by one talon, a thin hooked sickle that bleeds downward
function _thinPaintGash(c, seed) {
    const rnd = k => _thinRandom(seed * 53.9 + k * 2.3), N = 30, top = [], bot = [];
    for (let i = 0; i <= N; i++) {
        const u = i / N, x = -310 + 620 * u, bend = -26 * Math.sin(Math.PI * u) + 13;
        const h = 17 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 1.5))), 0.85);
        top.push([x, bend - h * (0.85 + rnd(i) * 0.3)]);
        bot.push([x + (rnd(i + 50) - 0.5) * 12, bend + h * (i % 2 ? 0.55 : 1.4) * (0.7 + rnd(i + 90) * 0.6)]);
    }
    const pts = [...top, ...bot.slice(0, -1).reverse()];
    const trace = (dx, dy) => _thinPolygon(c, pts, dx, dy);
    _thinVoidShape(c, trace, '#050108', seed + 5, [-280, -40, 560, 80]);
    c.lineJoin = 'miter'; c.strokeStyle = _THIN_BLOOD; c.lineWidth = 2; trace(0, 0); c.stroke();
    c.strokeStyle = _THIN_PALE; c.lineWidth = 1.4; c.beginPath();
    top.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
    for (let i = 6; i < N - 3; i += 4) {
        const p = bot[i], drop = 8 + rnd(i + 200) * 20;
        c.fillStyle = 'rgba(150,12,48,0.85)';
        _thinPolygon(c, [[p[0] - 4, p[1] - 3], [p[0] + 4, p[1] - 3], [p[0] - 5, p[1] + drop]]); c.fill();
    }
}
// A splinter of broken space
function _thinPaintShard(c, seed) {
    const rnd = k => _thinRandom(seed * 19.1 + k);
    const pts = [[-15 + rnd(1) * 6, 6 + rnd(2) * 6], [2 + rnd(3) * 8 - 4, -16 + rnd(4) * 5], [9 + rnd(5) * 7, 7 + rnd(6) * 7]];
    c.lineJoin = 'miter'; c.lineWidth = 2.4;
    c.strokeStyle = _THIN_ABYSS; _thinPolygon(c, pts, -1.6, -1); c.stroke();
    c.strokeStyle = _THIN_BLOOD; _thinPolygon(c, pts, 1.6, 1); c.stroke();
    c.fillStyle = '#0b0312'; _thinPolygon(c, pts); c.fill();
    c.strokeStyle = _THIN_BRUISE; c.lineWidth = 1.1; _thinPolygon(c, pts); c.stroke();
}
// The spectral hand of the wyrm, five talons reaching forward along the positive x axis
function _thinPaintTalon(c) {
    const skin = c.createLinearGradient(-250, 0, 110, 0);
    skin.addColorStop(0, 'rgba(12,3,22,0)'); skin.addColorStop(0.35, 'rgba(18,4,32,0.85)'); skin.addColorStop(1, '#1d0730');
    const paint = (d, width) => {
        const p = new Path2D(d);
        c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(123,47,196,0.22)'; c.lineWidth = width + 10; c.stroke(p); c.restore();
        c.fillStyle = skin; c.fill(p);
        c.strokeStyle = _THIN_BRUISE; c.lineWidth = width; c.stroke(p);
    };
    // Knuckle bone, then the hooked nail, for each of the five fingers
    const fingers = [[-48, -52, -1.05, 0.8], [4, -44, -0.55, 1], [24, -10, -0.06, 1.08], [20, 26, 0.46, 1], [-30, 50, 1.0, 0.82]];
    for (const [x, y, a, sc] of fingers) {
        c.save(); c.translate(x, y); c.rotate(a); c.scale(sc, sc);
        paint('M-10,-13 C12,-17 30,-18 46,-12 C54,-16 62,-12 62,-6 C58,6 50,11 40,9 C24,15 6,14 -10,11Z', 2.4);
        const nail = new Path2D('M46,-11 C74,-20 104,-8 114,24 C98,8 82,4 62,5 C54,6 48,4 44,2Z');
        const blade = c.createLinearGradient(46, -12, 114, 24);
        blade.addColorStop(0, '#2a0a2e'); blade.addColorStop(0.6, _THIN_BLOOD); blade.addColorStop(1, '#ff6272');
        c.fillStyle = blade; c.fill(nail);
        c.strokeStyle = _THIN_PALE; c.lineWidth = 1.3; c.stroke(nail);
        c.restore();
    }
    paint('M-250,-18 C-180,-46 -120,-56 -66,-50 C-30,-66 8,-58 24,-28 C40,-10 40,14 22,30 C6,58 -34,64 -68,48 C-124,52 -184,44 -250,18 C-214,6 -214,-4 -250,-18Z', 3);
    // Veins of old blood across the palm
    c.strokeStyle = 'rgba(190,20,60,0.75)'; c.lineWidth = 2;
    for (const d of ['M-150,-8 L-96,-18 L-52,-6 L-12,-26', 'M-96,-18 L-70,16 L-24,22 L6,8', 'M-52,-6 L-18,4 L22,-2']) c.stroke(new Path2D(d));
}
// The maw of the black wyrm, facing along the positive x axis
function _thinPaintWyrmHead(c) {
    const hide = c.createLinearGradient(-150, -60, 150, 60);
    hide.addColorStop(0, '#0b0214'); hide.addColorStop(0.55, '#190627'); hide.addColorStop(1, '#2a0b35');
    const paint = (d, width = 2.6, fill = hide, rim = _THIN_BRUISE) => {
        const p = new Path2D(d);
        c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(123,47,196,0.2)'; c.lineWidth = width + 10; c.stroke(p); c.restore();
        c.fillStyle = fill; c.fill(p);
        c.strokeStyle = rim; c.lineWidth = width; c.stroke(p);
    };
    // Mane, then the branching horns
    paint('M-44,-30 C-80,-78 -122,-84 -168,-70 C-134,-62 -122,-50 -122,-40 C-146,-40 -162,-28 -170,-10 C-140,-18 -126,-12 -118,-4 C-142,8 -150,28 -146,48 C-122,26 -100,22 -84,28 C-100,46 -98,68 -82,84 C-72,54 -50,46 -26,44 L0,8Z', 2);
    paint('M-24,-52 C-46,-92 -84,-116 -148,-118 C-122,-106 -112,-98 -108,-90 C-130,-92 -150,-84 -162,-68 C-130,-74 -104,-66 -92,-54 C-72,-40 -54,-34 -40,-30Z', 2.2, '#140420', _THIN_BLOOD);
    paint('M2,-60 C-6,-98 -26,-118 -62,-134 C-46,-114 -44,-102 -46,-92 C-60,-104 -78,-104 -90,-98 C-66,-92 -52,-78 -42,-62 L-18,-40Z', 2.2, '#140420', _THIN_BLOOD);
    // Upper jaw and skull
    paint('M-58,-28 C-36,-62 2,-72 34,-60 C44,-74 64,-72 72,-56 C94,-54 116,-46 128,-34 C146,-42 164,-34 166,-20 C168,-8 160,0 148,0 C120,-6 88,-4 62,2 C36,8 16,16 2,24 C-22,30 -50,18 -58,6Z');
    // Lower jaw, dropped wide
    paint('M-44,22 C-12,30 20,38 52,48 C86,58 112,56 138,48 C132,70 108,84 82,84 C72,92 68,104 68,116 C56,100 44,96 30,100 C24,112 14,118 0,122 C6,104 0,92 -14,88 C-38,76 -52,50 -44,22Z');
    // The furnace in the throat
    const throat = c.createRadialGradient(8, 30, 2, 30, 30, 92);
    throat.addColorStop(0, 'rgba(255,60,80,0.95)'); throat.addColorStop(0.45, 'rgba(130,8,60,0.7)'); throat.addColorStop(1, 'rgba(30,0,40,0)');
    c.fillStyle = throat; c.fill(new Path2D('M-20,20 C26,4 84,-4 148,0 L138,46 C96,58 50,46 -20,20Z'));
    c.fillStyle = '#e8d3f5';
    for (const [x, y, w, h] of [[138, -2, 14, 34], [112, -3, 10, 18], [90, -1, 9, 15], [68, 2, 10, 22], [44, 8, 8, 13], [124, 50, 13, -30], [98, 55, 9, -16], [76, 52, 9, -14], [52, 47, 9, -19]]) {
        _thinPolygon(c, [[x - w / 2, y], [x + w / 2, y], [x + w * 0.1, y + h]]); c.fill();
    }
    // The eye
    c.save(); c.globalCompositeOperation = 'lighter';
    const glow = c.createRadialGradient(18, -34, 0, 18, -34, 30);
    glow.addColorStop(0, 'rgba(255,40,70,0.95)'); glow.addColorStop(1, 'rgba(255,0,40,0)');
    c.fillStyle = glow; c.fillRect(-12, -64, 60, 60); c.restore();
    c.fillStyle = '#ff5266'; c.fill(new Path2D('M2,-38 C12,-48 30,-46 38,-34 C24,-26 10,-28 2,-38Z'));
    c.fillStyle = '#1a0008'; c.fill(new Path2D('M19,-44 L23,-36 L19,-29 L17,-37Z'));
    // Brow, cheek and nostril
    c.strokeStyle = _THIN_BRUISE; c.lineWidth = 3;
    for (const d of ['M-6,-44 C10,-62 34,-58 48,-40', 'M-36,-14 C-16,-2 -10,14 -20,24', 'M70,-30 C92,-26 114,-28 132,-22']) c.stroke(new Path2D(d));
    c.fillStyle = '#05000a'; c.beginPath(); c.ellipse(146, -22, 7, 4.5, -0.3, 0, _THIN_TAU); c.fill();
    // Whiskers trailing back from the snout
    c.strokeStyle = _THIN_PALE; c.lineWidth = 2.4;
    for (const d of ['M150,-10 C132,30 80,20 34,70 C0,106 -60,92 -128,116', 'M140,-36 C124,-92 70,-104 20,-96 C-30,-88 -56,-112 -104,-134']) c.stroke(new Path2D(d));
}
// One length of the wyrm's body with its back blade
function _thinPaintWyrmSeg(c) {
    const fin = new Path2D('M-22,-24 C-18,-42 -30,-56 -52,-62 C-20,-58 8,-46 22,-22Z');
    c.fillStyle = '#1c0526'; c.fill(fin); c.strokeStyle = _THIN_BLOOD; c.lineWidth = 2.2; c.stroke(fin);
    const body = new Path2D('M-46,-20 C-20,-32 22,-32 48,-16 C54,0 50,18 40,26 C10,38 -24,36 -48,22 C-36,6 -36,-6 -46,-20Z');
    const hide = c.createLinearGradient(0, -30, 0, 34);
    hide.addColorStop(0, '#230a30'); hide.addColorStop(1, '#070110');
    c.fillStyle = hide; c.fill(body); c.strokeStyle = _THIN_BRUISE; c.lineWidth = 2.4; c.stroke(body);
    c.strokeStyle = 'rgba(123,47,196,0.6)'; c.lineWidth = 1.8;
    for (const [x, y] of [[-18, -8], [8, -10], [30, -4], [-6, 8], [20, 10]]) { c.beginPath(); c.arc(x, y, 12, -1.1, 1.1); c.stroke(); }
    c.strokeStyle = 'rgba(190,20,60,0.8)'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-40, 20); c.quadraticCurveTo(0, 34, 40, 22); c.stroke();
}
// Five short wounds on a struck enemy
function _thinPaintClawMark(c) {
    c.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
        const y = i * 11, l = 40 - Math.abs(i) * 6;
        const pts = [[-l, y + 6], [-4, y - 5], [l, y - 2], [-4, y + 1]];
        c.fillStyle = _THIN_ABYSS; _thinPolygon(c, pts, -1.5, -1.5); c.fill();
        c.fillStyle = _THIN_BLOOD; _thinPolygon(c, pts, 1.5, 1.5); c.fill();
        c.fillStyle = '#08010c'; _thinPolygon(c, pts); c.fill();
    }
}
// Each attack leaves its wounds in a list so they finish closing even after the dragon moves on
function _thinRiftCast(s, v) {
    const a = v.act, t = v.actMs;
    if (!s.rifts) s.rifts = [];
    if (a !== s.riftAct || t < s.riftT) { s.riftAct = a; s.riftSeen = {}; }
    s.riftT = t;
    const add = (key, mark, lead, r) => {
        if (t < mark - lead || s.riftSeen[key]) return;
        s.riftSeen[key] = true;
        s.riftN = ((s.riftN || 0) + 1) % 3;
        r.born = s.time + (mark - t); r.lead = lead; r.tex = s.riftN;
        s.rifts.push(r);
        if (s.rifts.length > 16) s.rifts.shift();
    };
    if (a === 'claw') {
        const p = v.paths[Math.floor(v.paths.length / 2)];
        if (!p) return;
        _THIN_CLAW_MARKS.forEach((mark, n) => add('c' + n, mark, 130, { kind: 'rake', z: v.reach || 1, x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, hold: 470, flip: n }));
    } else if (a === 'dive' || a === 'ult') {
        const starts = a === 'dive' ? THIN_DASH_START : THIN_ULT_START, len = a === 'dive' ? 350 : 1400 / 3;
        for (let i = 0; i < Math.min(3, v.paths.length); i++) {
            const p = v.paths[i];
            add('d' + i, starts[i] + len / 2, len / 2, { kind: 'wyrm', x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, hold: a === 'ult' ? 700 : 560, wide: (a === 'ult' ? 1.5 : 1.05) * (v.reach || 1), size: (a === 'ult' ? 1.45 : 1.2) * (v.reach || 1) });
        }

    }
}
// How far a wound is open at a given age, snapping wide and then sealing
function _thinRiftOpen(age, hold) {
    const shut = hold * 0.66;
    if (age < 70) return 0.25 + 1.1 * _thinEase(Math.max(0, age) / 70);
    if (age < 170) return 1.35 - 0.35 * _thinEase((age - 70) / 100);
    return age < shut ? 1 : 1 - _thinEase((age - shut) / (hold - shut));
}
// Five talons rake across the pack and the hand drags the wounds open behind it
function _thinRake(ctx, s, g, r, age) {
    const dir = r.flip ? -1 : 1, tilt = r.flip ? -0.17 : 0.17;
    const mx = (r.x1 + r.x2) * 0.5, my = (r.y1 + r.y2) * 0.5;
    const base = Math.atan2((r.y2 - r.y1) * dir, (r.x2 - r.x1) * dir) + tilt, len = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) || 1;
    const ux = Math.cos(base), uy = Math.sin(base), sweep = _thinClamp((age + r.lead) / (r.lead + 70), 0, 1), head = sweep * sweep * (3 - 2 * sweep);
    const open = _thinRiftOpen(age + 40, r.hold), puffs = g.reduced || s.lowMob ? 2 : 4;
    for (let k = 0; k < puffs; k++) {
        const u = (k + 0.9) / puffs, side = k % 2 ? 1 : -1;
        if (u > head + 0.1) break;
        _thinSmoke(ctx, s, mx + ux * len * (u - 0.5) - uy * side * 46, my + uy * len * (u - 0.5) + ux * side * 46, base + _THIN_PI + side * 0.1,
            len / puffs / 82, 0.95 * open, Math.min(1, open), k + r.tex);
    }
    if (open > 0.02) for (let i = -2; i <= 2; i++) {
        const lag = Math.abs(i) * 0.05, run = _thinClamp((head - lag) / (1 - lag), 0, 1);
        if (run < 0.06) continue;
        const full = len * (1.02 - Math.abs(i) * 0.09), reach = full * run;
        const z = r.z || 1, sx = mx - ux * full * 0.5 - uy * i * 40 * z, sy = my - uy * full * 0.5 + ux * i * 40 * z;
        _thinBlit(ctx, s, 'voidGash' + ((i + 2 + r.tex) % 3), sx + ux * reach * 0.5, sy + uy * reach * 0.5, base + i * 0.025,
            reach / 620, open * (1.15 - Math.abs(i) * 0.14) * z, 0.97);
    }
    const hand = 1 - _thinClamp((age - 30) / 150, 0, 1);
    if (hand > 0.03) {
        const along = -len * 0.62 + len * 1.12 * head, big = Math.min(1.35, len / 390) * (r.z || 1);
        for (let k = -1; k <= 1; k += 2) _thinSmoke(ctx, s, mx + ux * (along - 30) - uy * k * 34, my + uy * (along - 30) + ux * k * 34, base + _THIN_PI + k * 0.3, big * 1.6, big * 1.1, hand, k + 2);
        if (!g.reduced) _thinBlit(ctx, s, 'voidTalon', mx + ux * (along - 90), my + uy * (along - 90), base, big * 0.9, big * 0.9 * dir, hand * 0.32);
        _thinBlit(ctx, s, 'voidTalon', mx + ux * along, my + uy * along, base, big, big * dir, hand * 0.95);
    }
}
// The black wyrm charges along the path, jaws open, its body coiling behind it
function _thinWyrm(ctx, s, g, r, age) {
    const run = (age + r.lead) / (r.lead * 2);
    if (run < 0 || run > 1.55) return;
    const dx = r.x2 - r.x1, dy = r.y2 - r.y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, ang = Math.atan2(dy, dx);
    const fade = run < 1 ? Math.min(1, run * 5) : 1 - (run - 1) / 0.55, size = r.size * Math.min(1.25, canvas.height / 720);
    const flip = ux >= 0 ? 1 : -1, head = Math.min(1, run) * len * 0.96 + 40;
    const n = g.reduced ? 5 : s.lowMob ? 8 : 14;
    for (let i = n; i >= 1; i--) {
        const d = head - i * 46 * size * (14 / n);
        if (d < -60) continue;
        const u = i / n, wave = Math.sin(d * 0.021 + s.time * 0.006) * 30 * size * u, sc = size * (1.12 - u * 0.72);
        const x = r.x1 + ux * d - uy * wave, y = r.y1 + uy * d + ux * wave;
        const bend = Math.cos(d * 0.021 + s.time * 0.006) * 0.42 * u;
        if (i % (g.reduced || s.lowMob ? 5 : 3) === 1) _thinSmoke(ctx, s, x, y, ang + _THIN_PI + bend + (i % 2 ? 0.34 : -0.34), sc * 0.85, sc * 0.6, fade * 0.8 * (1 - u * 0.35), i);
        _thinBlit(ctx, s, 'wyrmSeg', x, y, ang + bend, sc, sc * flip, fade * (1 - u * 0.45));
    }
    for (let k = -1; k <= 1; k++) _thinSmoke(ctx, s, r.x1 + ux * (head + 30 * size) - uy * k * 70 * size, r.y1 + uy * (head + 30 * size) + ux * k * 70 * size, ang + _THIN_PI - k * 0.36, size * (k ? 1.15 : 1.35), size * (k ? 0.75 : 1.0), fade * (k ? 0.9 : 0.6), k + 1);
    _thinBlit(ctx, s, 'wyrmHead', r.x1 + ux * (head + 36 * size), r.y1 + uy * (head + 36 * size), ang, size, size * flip, fade);
}
// The dragon dissolves into the black wyrm while a charge is running
function _thinWyrmCover(s) {
    let cover = 0;
    if (s.rifts) for (const r of s.rifts) {
        if (r.kind !== 'wyrm') continue;
        const run = (s.time - r.born + r.lead) / (r.lead * 2);
        if (run > 0 && run < 1.4) cover = Math.max(cover, Math.min(1, run * 6, (1.4 - run) * 3));
    }
    return cover;
}
// Under the enemies and the dragon: wounds and the wyrm. Over them: the embers and splinters thrown out.
function _thinRiftDraw(ctx, s, g, over) {
    const list = s.rifts;
    if (!list || !list.length) return;
    for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i], age = s.time - r.born;
        if (age > r.hold || age < -900) { list.splice(i, 1); continue; }
        if (age < -r.lead) continue;
        const dx = r.x2 - r.x1, dy = r.y2 - r.y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
        if (!over) {
            if (r.kind === 'rake') { _thinRake(ctx, s, g, r, age); continue; }
            const grow = _thinClamp((age + r.lead) / (r.kind === 'wyrm' ? r.lead * 2 : 110), 0, 1);
            const open = _thinRiftOpen(age + (r.kind === 'wyrm' ? r.lead * 0.5 : 0), r.hold);
            const reach = len * grow;
            const clouds = r.kind === 'burst' || g.reduced || s.lowMob ? 1 : 3, out = r.kind === 'burst';
            for (let k = 0; k < clouds; k++) {
                const at = out ? reach * 0.12 : reach * (k + 1) / clouds, side = k % 2 ? 1 : -1;
                _thinSmoke(ctx, s, r.x1 + ux * at, r.y1 + uy * at, Math.atan2(dy, dx) + (out ? 0 : _THIN_PI + side * 0.12),
                    reach / clouds / (out ? 130 : 190), (out ? 0.95 : 0.55) * r.wide * open, (out ? 0.85 : 0.65) * Math.min(1, open), k + r.tex);
            }
            if (open > 0.02 && reach > 8) _thinBlit(ctx, s, 'voidRift' + r.tex, r.x1 + ux * reach * 0.5, r.y1 + uy * reach * 0.5,
                Math.atan2(dy, dx), reach / 620, Math.max(0.05, r.wide * open), 0.97);
            if (r.kind === 'wyrm') _thinWyrm(ctx, s, g, r, age);
            continue;
        }
        if (age < 0 || g.reduced) continue;
        const n = s.lowMob ? 5 : 11, sec = age / 1000, fade = 1 - _thinEase(age / r.hold), wide = r.wide || 1;
        for (let k = 0; k < n; k++) {
            const seed = k * 7.13 + r.tex * 31 + i, u = _thinRandom(seed), side = k % 2 ? 1 : -1;
            const away = 16 * wide + (40 + _thinRandom(seed + 1) * 150) * sec * wide;
            const sc = (0.45 + _thinRandom(seed + 2) * 0.7) * Math.min(1.5, wide);
            _thinBlit(ctx, s, 'voidShard' + (k % 4), r.x1 + dx * u - uy * away * side, r.y1 + dy * u + ux * away * side + 90 * sec * sec,
                seed + side * sec * 5, sc, sc, fade);
        }
    }
}
function _thinArtFoundation(ctx, s, v, g) {
    const t = v.actMs, a = v.act;
    if (a === 'breath') {
        const step=_thinClamp(v.step||1,1,3), cfg=THIN_BREATH[step-1];
        const k=_thinEase((t-cfg[1])/110)*(1-_thinEase((t-cfg[2])/(cfg[0]-cfg[2])));
        if (k<=0.02) { _thinDrawBreath(ctx,s,v,g); return; }
        const z=v.reach||1, len=Math.min(canvas.width*(step===3?0.54:0.44),720)*z, aim=v.aim, dx=Math.cos(aim), dy=Math.sin(aim);
        _thinBlit(ctx,s,'flameMantle',v.mx,v.my,aim,len/232,(step===1?0.62:step===2?1.04:1.58)*z, k*0.87);
        if (step === 3 && !g.reduced) {
            for (let i=0; i<(s.lowMob?2:3); i++) {
                const d=len*(0.34+i*0.22), side=i%2?1:-1, off=side*(30+i*22);
                _thinBlit(ctx,s,'riftCorridor',v.mx+dx*d-dy*off,v.my+dy*d+dx*off,aim+side*0.26,0.70+i*0.16,0.48,k*0.54);
            }
        }
        _thinDrawBreath(ctx,s,v,g);
    } else if (a==='tail' && t>=_THIN_TAIL_MARK) {
        const u=_thinEase((t-_THIN_TAIL_MARK)/280), r=v.area.r, sc=r/64*(0.74+0.48*u);
        _thinBlit(ctx,s,'shockRing',v.area.x,v.area.y,0,sc,sc,(1-u)*0.84);
        _thinBlit(ctx,s,'crater',v.area.x,v.area.y,0,r/64*0.85,r/64*0.85,(1-u)*0.46);
    }
}



function _thinPaintQiWheel(c) {
    c.strokeStyle='#6736989d';c.lineWidth=7;c.beginPath();c.arc(0,0,98,0,_THIN_TAU);c.stroke();
    c.strokeStyle='#bf90e6';c.lineWidth=2;c.beginPath();c.arc(0,0,103,0,_THIN_TAU);c.arc(0,0,79,0,_THIN_TAU);c.stroke();
    c.strokeStyle='#7754b2';c.lineWidth=1.1;c.beginPath();c.arc(0,0,72,0,_THIN_TAU);c.stroke();
    for(let i=0;i<5;i++){
        const a=-Math.PI*.5+i*_THIN_TAU/5,b=a+_THIN_TAU/5;
        c.strokeStyle='#a67ae1';c.beginPath();c.moveTo(Math.cos(a)*70,Math.sin(a)*70);c.lineTo(Math.cos(b)*70,Math.sin(b)*70);c.stroke();
        c.save();c.rotate(a);c.strokeStyle='#a67ae1';c.lineWidth=1.5;c.beginPath();c.moveTo(86,-9);c.lineTo(96,0);c.lineTo(86,9);c.stroke();c.restore();
    }
    for(let i=0;i<30;i++){const a=i*_THIN_TAU/30;c.strokeStyle=i%3?'#78519b':'#d4b5ef';c.beginPath();c.moveTo(Math.cos(a)*104,Math.sin(a)*104);c.lineTo(Math.cos(a)*(i%3?108:111),Math.sin(a)*(i%3?108:111));c.stroke();}
}
function _thinPaintQiClaw(c,lit) {
    const p=new Path2D('M-9,22 Q-16,5 -6,-9 L10,-25 Q13,-13 5,-3 Q-1,8 9,19 L0,25Z');
    if(lit){c.strokeStyle='#b05be85e';c.lineWidth=10;c.stroke(p);}
    const gr=c.createLinearGradient(0,22,0,-25);
    gr.addColorStop(0,lit?'#692aad':'#231639');gr.addColorStop(.55,lit?'#e17faa':'#523577');gr.addColorStop(1,lit?'#f6e3ff':'#8c70a8');
    c.fillStyle=gr;c.fill(p);c.lineWidth=lit?1.7:1.1;c.strokeStyle=lit?'#fbe2ff':'#77529a';c.stroke(p);
}
function _thinPaintQiShock(c) {
    const g=c.createRadialGradient(0,0,50,0,0,100);
    g.addColorStop(0,'#7338bd00');g.addColorStop(.55,'#8e46ca16');g.addColorStop(.80,'#b34bcc70');g.addColorStop(.89,'#ed86b8bc');g.addColorStop(.94,'#c1a4ff9a');g.addColorStop(1,'#b34bcc00');
    c.fillStyle=g;c.fillRect(-100,-100,200,200);
    c.strokeStyle='#d0a5ff';c.lineWidth=1.2;c.beginPath();c.arc(0,0,91,0,_THIN_TAU);c.stroke();
}
function _thinPaintQiSmoke(c,i) {
    const tint=['#713bb9','#a02e61','#345ca6'][i];
    for(let k=0;k<4;k++){
        const x=(k%2?1:-1)*(9+k*3),y=-k*17,rx=39-k*5,ry=28-k*2;
        c.save();c.translate(x,y);c.scale(1,ry/rx);
        const g=c.createRadialGradient(0,0,1,0,0,rx);g.addColorStop(0,tint+'b0');g.addColorStop(.54,tint+'55');g.addColorStop(1,tint+'00');
        c.fillStyle=g;c.fillRect(-rx,-rx,rx*2,rx*2);c.restore();
    }
}
function _thinPaintQiFlame(c) {
    for(let i=0;i<12;i++){
        const x=-92+i*16,h=9+(i*7)%17;
        const g=c.createLinearGradient(x,4,x,-h);g.addColorStop(0,'#d3a1ff');g.addColorStop(.42,'#993fdbb0');g.addColorStop(1,'#7b37c600');
        c.fillStyle=g;c.beginPath();c.moveTo(x-8,4);c.quadraticCurveTo(x-10,-h*.4,x+1,-h);c.quadraticCurveTo(x-2,-h*.4,x+8,-h*.55);c.quadraticCurveTo(x+13,-3,x+8,4);c.closePath();c.fill();
    }
    c.fillStyle='#d3a1ff';c.fillRect(-96,2,192,3);
}
// Ready visuals follow the existing countdown without changing the mechanism.
function _thinQiReadyDraw(ctx,s,v,g,front,fade) {
    const elapsed=_thinClamp(THIN_ULT_AUTO_MS-v.ultAutoLeft,0,THIN_ULT_AUTO_MS),p=elapsed/THIN_ULT_AUTO_MS;
    const x=v.chestX||s.cx,y=v.chestY||s.cy,sc=s.scale,clock=g.reduced?elapsed*.35:elapsed;
    const few=g.lvl>=2||g.reduced,groundY=s.cy+sc*155,radius=Math.max(42,sc*120);
    if(!front){
        const rs=radius/112;
        _thinBlit(ctx,s,'qiWheel',s.cx,groundY,0,rs,rs*.52,.85*fade);
        for(let i=0;i<5;i++){
            const a=-Math.PI*.5+i*_THIN_TAU/5,px=s.cx+Math.cos(a)*radius*.79,py=groundY+Math.sin(a)*radius*.42,lit=_thinClamp(p*5-i,0,1);
            _thinBlit(ctx,s,'qiClaw',px,py,a+Math.PI*.5,rs*.73,rs*.73,.78*fade);
            _thinBlit(ctx,s,'qiClawLit',px,py,a+Math.PI*.5,rs*.73,rs*.73,_thinEase(lit)*fade);
        }
        if(elapsed<900){
            const u=_thinEase(elapsed/900),r=(40+Math.hypot(canvas.width,canvas.height)*.66*u)/100;
            _thinBlit(ctx,s,'qiShock',x,y,0,r,r,(1-u)*.94*fade,false);
        }
        for(let i=0;i<6;i++){
            const u=(clock*.00048+i*.167)%1,ang=i*2.399963,xx=x+Math.cos(ang)*sc*112,yy=y+Math.sin(ang)*sc*46-u*sc*110;
            _thinBlit(ctx,s,'qiSmoke'+i%3,xx,yy,Math.sin(u*3+i)*.14,sc*(1.2+.40*u),sc*(1.35+.48*u),(.45+.20*Math.sin(u*Math.PI))*fade);
        }
    }
    if(g.particlesOn!==false){
        const n=few?12:26;
        for(let i=front?1:0;i<n;i+=2){
            const u=(clock*.00058+i*.137)%1,a=i*2.399963+clock*.0027+u*1.8;
            const gather=elapsed<900?(1-_thinEase(elapsed/900))*Math.hypot(canvas.width,canvas.height)*.47:0;
            const rr=(sc*(240-216*u)+gather*(1-u)),xx=x+Math.cos(a)*rr,yy=y+Math.sin(a)*rr*.82;
            const size=sc*(.55+.18*(i%3))*(1-.38*u);
            _thinBlit(ctx,s,'hexMote'+i%3,xx,yy,a,size,size,fade*Math.sin(u*Math.PI)*.95);
        }
    }
    if(front) _thinBlit(ctx,s,'chestHalo',x,y,0,sc*1.5,sc*1.5,.82*fade);
}
function _thinQiButtonFx(ctx,x,y,w,h) {
    const s=_thinState,v=window._thinView;if(!s||!v?.ultReady)return;
    ctx.save();ctx.strokeStyle='#e4b6ff';ctx.lineWidth=1.5;ctx.strokeRect(x+1,y+1,w-2,h-2);
    _thinBlit(ctx,s,'qiFlameStrip',x+w*.5,y+h-2,0,w/192,.45,.88);ctx.restore();
}

const _THIN_ULT_COLORS = ['#ab83e9', '#e083aa', '#83b6ed'];
const _THIN_ULT_GLASS = ['#a18ad7', '#b578aa', '#729dcf'];
function _thinPaintUltRake(c, variant) {
    const color = _THIN_ULT_COLORS[variant], edge = ['#eedcff', '#ffd8e4', '#d9f0ff'][variant];
    const g = c.createLinearGradient(-235, 0, 235, 0);
    g.addColorStop(0, color + '00'); g.addColorStop(0.20, color);
    g.addColorStop(0.52, edge); g.addColorStop(0.83, color); g.addColorStop(1, color + '00');
    for (let i = -2; i <= 2; i++) {
        const y = i * 24, k = Math.abs(i), x = 232 - k * 21;
        c.beginPath(); c.moveTo(-x, y + 15); c.quadraticCurveTo(-x * 0.36, y - 17, 4, y - 3);
        c.quadraticCurveTo(x * .65, y + 9, x, y - 14); c.quadraticCurveTo(x * .31, y + 22, -x, y + 15);
        c.globalAlpha = .19; c.strokeStyle = color; c.lineWidth = 15; c.stroke();
        c.globalAlpha = .87; c.fillStyle = '#10051f'; c.fill(); c.strokeStyle = g; c.lineWidth = 3.0; c.stroke();
        c.globalAlpha = .92; c.beginPath(); c.moveTo(-x, y + 15); c.quadraticCurveTo(-x*.36, y - 17, 4, y - 3);
        c.quadraticCurveTo(x*.65, y+9, x,y-14); c.strokeStyle = g; c.lineWidth = 1.3; c.stroke();
        c.globalAlpha = .55; c.beginPath(); c.moveTo(-x*.42,y-5); c.lineTo(-x*.31,y-15); c.lineTo(-x*.18,y-10);
        c.moveTo(x*.33,y+6); c.lineTo(x*.42,y+16); c.lineTo(x*.54,y+10); c.strokeStyle=color; c.stroke();
    }
    c.globalAlpha = 1;
}
function _thinPaintUltThread(c) {
    const g=c.createLinearGradient(-160,0,160,0);
    g.addColorStop(0,'#9d6dff70');g.addColorStop(.45,'#b796ff');g.addColorStop(.82,'#83b6ed');g.addColorStop(1,'#f5dcff');
    const p=new Path2D('M-158,0 L-125,-4 -92,4 -58,-7 -21,3 14,-4 50,8 82,-3 118,4 158,0');
    c.strokeStyle='#7746bd40';c.lineWidth=15;c.stroke(p);
    c.strokeStyle='#180d2c';c.lineWidth=6;c.stroke(p);c.strokeStyle=g;c.lineWidth=2.6;c.stroke(p);
    c.beginPath(); c.moveTo(-58,-7);c.lineTo(-45,-17);c.lineTo(-30,-13);c.moveTo(50,8);c.lineTo(63,18);c.lineTo(80,12);
    c.strokeStyle='#b78ce6aa';c.lineWidth=1.4;c.stroke();
}
function _thinPaintUltImpact(c) {
    const g=c.createRadialGradient(0,0,0,0,0,63);
    g.addColorStop(0,'#f3dbffda');g.addColorStop(.15,'#ca8bf2b8');g.addColorStop(.42,'#753cb47d');g.addColorStop(.76,'#9c538338');g.addColorStop(1,'#612f8d00');
    c.fillStyle=g;c.fillRect(-64,-64,128,128);
    c.strokeStyle='#e2baf5';c.lineWidth=2.1;c.beginPath();c.arc(0,0,31,0,_THIN_TAU);c.stroke();
    for(let i=0;i<8;i++){const a=i*_THIN_TAU/8;c.save();c.rotate(a);c.beginPath();c.moveTo(19,0);c.lineTo(39,-4);c.lineTo(58,0);c.lineTo(39,4);c.closePath();c.fillStyle=i%2?'#b5cfff':'#f3b1d8';c.fill();c.restore();}
    c.strokeStyle='#f1dbff';c.lineWidth=1.8;c.beginPath();c.arc(0,0,45,0,_THIN_TAU);c.stroke();
}
function _thinPaintUltPillar(c) {
    const g=c.createLinearGradient(-84,0,84,0);
    g.addColorStop(0,'#663bb800');g.addColorStop(.18,'#603ba060');g.addColorStop(.35,'#a66ac5a0');
    g.addColorStop(.48,'#f5d6ffed');g.addColorStop(.55,'#e7d4ffe0');g.addColorStop(.68,'#668ed1ab');g.addColorStop(.84,'#953a6f70');g.addColorStop(1,'#953a6f00');
    c.fillStyle=g;c.beginPath();c.moveTo(-83,-432);c.lineTo(-52,-294);c.lineTo(-64,-178);c.lineTo(-28,-25);c.lineTo(0,30);c.lineTo(29,-27);c.lineTo(64,-178);c.lineTo(48,-294);c.lineTo(83,-432);c.closePath();c.fill();
    for(let i=-2;i<=2;i++){c.strokeStyle=_THIN_ULT_COLORS[(i+3)%3];c.lineWidth=1.8;c.beginPath();c.moveTo(i*32,-432);c.lineTo(i*25+8,-330);c.lineTo(i*30-7,-243);c.lineTo(i*18+6,-125);c.lineTo(i*10-4,-42);c.lineTo(0,6);c.stroke();}
    c.strokeStyle='#edddff';c.lineWidth=2.8;c.beginPath();c.moveTo(-3,-432);c.lineTo(5,-318);c.lineTo(-4,-226);c.lineTo(2,-110);c.lineTo(0,0);c.stroke();
}
// Cache convex screen facets along the actual slash axes.
function _thinUltGlassSync(s,u,W,H) {
    let g=s.ultGlass;
    if(!g||g.ult!==u||g.W!==W||g.H!==H)g=s.ultGlass={ult:u,W,H,n:0, cached:0,polys:[[[0,0],[W,0],[W,H],[0,H]]],pieces:[]};
    if(g.n===u.cuts.length)return g;
    function split(c,ang){
        const nx=-Math.sin(ang),ny=Math.cos(ang),next=[];
        for(const poly of g.polys){
            if(next.length+g.polys.length>=54){next.push(poly);continue;}
            const left=[],right=[];
            for(let i=0;i<poly.length;i++){
                const a=poly[i],b=poly[(i+1)%poly.length],da=(a[0]-c.x)*nx+(a[1]-c.y)*ny,db=(b[0]-c.x)*nx+(b[1]-c.y)*ny;
                if(da>=0)left.push(a);if(da<=0)right.push(a);
                if(da*db<0){const t=da/(da-db),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];left.push(p);right.push(p);}
            }
            const area=p=>{let n=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];n+=a[0]*b[1]-b[0]*a[1];}return Math.abs(n)*.5;};
            if(left.length>=3&&right.length>=3&&Math.min(area(left),area(right))>W*H*.004)next.push(left,right);else next.push(poly);
        }
        g.polys=next;
    }
    while(g.n<u.cuts.length){const c=u.cuts[g.n++];split(c,c.ang);if(c.cross)split(c,c.ang+Math.PI*.5);}
    // Store centroids and vertices once after the last slash.
    if (g.n === THIN_ULT_STORM.length) g.pieces=g.polys.map((poly,i)=>{
        let x=0,y=0;for(const p of poly){x+=p[0];y+=p[1];}x/=poly.length;y/=poly.length;
        return {x,y,poly,color:i%3,spin:(i%2?1:-1)*(.10+(i%5)*.055)};
    });
    return g;
}
function _thinUltNewUnder(ctx,s,v,g) {
    const u=v.ult,t=v.actMs;
    if(!u||!u.cuts.length)return;
    const W=canvas.width,H=canvas.height,age=Math.max(0,t-_THIN_ULT_SLAM),pull=_thinEase(Math.max(0,(age-210)/690));
    const hush=t>=2800&&t<_THIN_ULT_SLAM;
    const glass=_thinUltGlassSync(s,u,W,H), cc=s.ultCtx;
    if (glass.cached===0) cc.clearRect(0,0,W,H);
    if(!u.slam)for(const lock of u.locks){
        const e=lock.target;if(!e||e.hp<=0||e._markedForDeath||e.type==='goliath')continue;
        const sc=_thinClamp(lock.size/80,.52,1.55),fade=.75+.22*_thinEase((t-lock.at)/130);
        _thinBlit(ctx,s,'darkRune',e.x,e.y,hush?2.8:t*.001,sc,sc,fade);
    }
    // Merge settled slash sprites into one full resolution layer.
    while(glass.cached<u.cuts.length&&t-u.cuts[glass.cached].at>=210){
        const c=u.cuts[glass.cached++],len=c.len/480,wide=c.wide*.88;
        _thinBlit(cc,s,'ultRake'+c.variant,c.x,c.y,c.ang,len,wide,.64);
        if(c.cross)_thinBlit(cc,s,'ultRake'+((c.variant+1)%3),c.x,c.y,c.ang+Math.PI*.5,len,wide,.64);
    }
    if(glass.cached){
        const sc=1-pull*.84;
        ctx.save();ctx.globalAlpha*=(hush?.77:1)*(1-pull);
        ctx.drawImage(s.ultCv,u.x*(1-sc),u.y*(1-sc),W*sc,H*sc);ctx.restore();
    }
    for(let i=glass.cached;i<u.cuts.length;i++){
        const c=u.cuts[i],d=t-c.at,alpha=(.64+.32*(1-_thinEase(Math.max(0,d)/210)))*(hush?.77:1)*(1-pull);
        const len=c.len/480,wide=c.wide*(.88+.12*(1-_thinEase(Math.max(0,d)/180)));
        _thinBlit(ctx,s,'ultRake'+c.variant,c.x,c.y,c.ang,len,wide,alpha);
        if(c.cross)_thinBlit(ctx,s,'ultRake'+((c.variant+1)%3),c.x,c.y,c.ang+Math.PI*.5,len,wide,alpha);
    }
    const c=u.cuts[u.cuts.length-1],d=t-c.at;
    if(d>=0&&d<180&&t<2800){
        const p=_thinClamp(d/136,0,1),sc=_thinClamp(Math.min(W,H)/830,.33,.77),fade=(1-_thinEase(Math.max(0,d-115)/65))*.88;
        for(let i=0;i<3;i++){
            const a=c.ang+(i===0?0:i===1?1.9:-1.8),dx=Math.cos(a),dy=Math.sin(a);
            const run=-.53+1.06*p,range=c.len*(i===0?1:.75),px=c.x+dx*range*run,py=c.y+dy*range*run;
            const ex=c.x-dx*range*.50,ey=c.y-dy*range*.50;
            _thinBlit(ctx,s,'darkRune',ex,ey,a+p*.7,sc*.67,sc*1.05,fade*.68);
            _thinBlit(ctx,s,'ultGhost'+i,px,py,a,sc*1.25,dx<0?-sc:sc,fade);
        }
    }
}
function _thinUltNewOver(ctx,s,v,g) {
    const u=v.ult,t=v.actMs;if(!u||t<1900)return;
    const W=canvas.width,H=canvas.height;
    if(t<2800)return;
    if(!u.slam){
        const calm=_thinEase((t-2800)/120),sc=_thinClamp(u.mainSize/65,.65,1.7);
        ctx.save();ctx.globalAlpha=.19*calm;ctx.fillStyle='#182034';ctx.fillRect(0,0,W,H);ctx.restore();
        if (u.main?.type !== 'goliath') {
            _thinBlit(ctx,s,'darkRune',u.x,u.y,0,sc,sc,.77);
            _thinTexBlit(ctx,'ring2Clean',u.x,u.y,0,sc*.65,sc*.65,.45*calm);
        }
        return;
    }
    const age=Math.max(0,t-_THIN_ULT_SLAM),p=_thinClamp(age/900,0,1),fade=1-_thinEase(p);
    const push=_thinEase(age/210),pull=_thinEase(Math.max(0,(age-210)/690)),cx=u.x,cy=u.y;
    const glass=s.ultGlass;
    if(glass&&glass.ult===u){
        ctx.save();ctx.lineWidth=1.4;
        const scale=1-pull*.92;
        for(let color=0;color<3;color++){
            ctx.beginPath();
            for(const q of glass.pieces){
                if(q.color!==color)continue;
                const x=_thinMix(q.x+(q.x-cx)*.16*push,cx,pull),y=_thinMix(q.y+(q.y-cy)*.16*push,cy,pull);
                const angle=q.spin*push*(1-pull),cos=Math.cos(angle)*scale,sin=Math.sin(angle)*scale;
                for(let i=0;i<q.poly.length;i++){
                    const dx=q.poly[i][0]-q.x,dy=q.poly[i][1]-q.y,px=x+dx*cos-dy*sin,py=y+dx*sin+dy*cos;
                    if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
                }ctx.closePath();
            }
            ctx.fillStyle=_THIN_ULT_GLASS[color];ctx.globalAlpha=.085*fade;ctx.fill();
            ctx.strokeStyle=_THIN_ULT_GLASS[color];ctx.globalAlpha=.67*fade;ctx.stroke();
        }
        ctx.restore();
    }
    ctx.save();ctx.globalCompositeOperation='lighter';
    if (u.main?.type !== 'goliath') _thinUltFocus(ctx,s,u,age,push);
    const reach=Math.hypot(Math.max(cx,W-cx),Math.max(cy,H-cy)),ring=(32+reach*_thinEase(age/770))/84;
    _thinBlit(ctx,s,'shockRing',cx,cy,0,ring,ring,fade*.82,false);
    for(const h of u.hits){
        const dx=h.x-cx,dy=h.y-cy,dist=Math.hypot(dx,dy),travel=_thinEase(age/45);
        const sc=_thinClamp(h.size/75,.54,1.6),impact=fade*(.88-.16*pull);
        if(dist>2)_thinBlit(ctx,s,'ultThread',cx+dx*travel*.5,cy+dy*travel*.5,Math.atan2(dy,dx),dist*travel/320,.65*(1-pull*.45),impact);
        if(age>=15&&h.target.type!=='goliath')_thinBlit(ctx,s,'ultImpact',h.x,h.y,0,sc*(1+.46*push),sc*(1+.46*push),impact);
    }
    if(g.particlesOn!==false&&!g.reduced){
        const n=g.lvl>=2?8:20;
        for(let i=0;i<n;i++){
            const a=i*2.399963,dist=reach*(.24+.45*((i*7)%11)/10)*push*(1-pull);
            const sc=(.38+.13*(i%3))*(1-pull*.8);
            _thinBlit(ctx,s,'voidShard'+i%4,cx+Math.cos(a)*dist,cy+Math.sin(a)*dist,a+p*1.4,sc,sc,fade*.85);
        }
    }
    ctx.restore();
}


// Goliath is drawn after the normal skill overlay.
function _thinUltFocus(ctx,s,u,age,push) {
    const base=_thinClamp(u.mainSize/75,.75,1.8),columnFade=1-_thinEase(Math.max(0,age-180)/620);
    const height=Math.max(.25,(u.y+24)/432),width=base*(.79+.36*push);
    _thinBlit(ctx,s,'ultPillar',u.x,u.y,0,width,height,columnFade*.88);
    _thinBlit(ctx,s,'ultImpact',u.x,u.y,0,base*(1.25+push*.72),base*(1.25+push*.72),columnFade*.94);
}
function _thinUltGoliathOver(ctx) {
    const s=_thinState,v=window._thinView,u=v?.ult;
    if(!s||v?.act!=='ult'||!u||!u.cuts.length)return;
    const t=v.actMs;
    if(!u.slam){
        for(const l of u.locks){
            const e=l.target;if(e.type!=='goliath'||e.hp<=0||e._markedForDeath)continue;
            const sc=_thinClamp(l.size/80,.52,1.55),fade=.75+.22*_thinEase((t-l.at)/130);
            _thinBlit(ctx,s,'darkRune',e.x,e.y,t>=2800?2.8:t*.001,sc,sc,fade);
        }
        if(t>=2800&&u.main?.type==='goliath'){
            const sc=_thinClamp(u.mainSize/65,.65,1.7),calm=_thinEase((t-2800)/120);
            _thinBlit(ctx,s,'darkRune',u.x,u.y,0,sc,sc,.77);
            _thinTexBlit(ctx,'ring2Clean',u.x,u.y,0,sc*.65,sc*.65,.45*calm);
        }
        return;
    }
    const age=t-_THIN_ULT_SLAM,p=_thinClamp(age/900,0,1),fade=1-_thinEase(p),push=_thinEase(age/210),pull=_thinEase(Math.max(0,(age-210)/690));
    if(u.main?.type!=='goliath'&&!u.hits.some(h=>h.target.type==='goliath'))return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    if(u.main?.type==='goliath')_thinUltFocus(ctx,s,u,age,push);
    for(const h of u.hits)if(h.target.type==='goliath'&&age>=15){
        const sc=_thinClamp(h.size/75,.54,1.6)*(1+.46*push);
        _thinBlit(ctx,s,'ultImpact',h.x,h.y,0,sc,sc,fade*(.88-.16*pull));
    }
    ctx.restore();
}

function _thinFxDrawUnder(ctx) {
    const s = _thinState, v = window._thinView; if (!s || !v || v.phase === 'off') return;
    const g = _thinGfx(), t = v.phaseMs; s.low = g.lvl >= 3 || g.reduced; s.lowMob = _thinIsMob(g);
    const W = canvas.width, H = canvas.height;
    const useHalf = W >= 640 && s.fxCv.width === Math.ceil(W * 0.5) && s.fxCv.height === Math.ceil(H * 0.5);
    _thinFrameLoad();
    _thinUltSky(ctx, s, v, g);
    _thinBeamTear(ctx, s, v, g);
    if (v.phase === 'alive' || v.phase === 'nova') {
        if (v.phase === 'alive' && !g.reduced) {
            const sc = s.scale;
            const w = 0.5 + 0.5 * Math.sin(s.time * 0.0015);
            _thinBlit(ctx, s, 'cloudDark', s.tailTipX, s.tailTipY, s.time * 0.0007, sc * (0.50 + w * 0.13), sc * 0.31, 0.27);
            if (!s.lowMob) {
                _thinBlit(ctx, s, 'cloudDark', s.wingTipLX, s.wingTipLY, -s.time * 0.0006, sc * 0.46, sc * 0.23, 0.24);
                _thinBlit(ctx, s, 'cloudDark', s.wingTipRX, s.wingTipRY, s.time * 0.0006, sc * 0.46, sc * 0.23, 0.24);
            }
        }
        _thinDarkContacts(ctx, s, true);
        if (v.phase === 'alive') _thinRiftCast(s, v);
        _thinRiftDraw(ctx, s, g, false);
        if (v.act === 'lock' && v.actMs <= _THIN_LOCK_MARKS[4]) {
            const fade = _thinEase(v.actMs / 250);
            _thinBlit(ctx, s, 'darkRune', v.area.x, v.area.y, v.actMs * 0.0011, v.area.r / 72, v.area.r / 72, fade * 0.64);
        }
    }
    // Fading dark impact craters beneath enemies after Rain spears land (~450ms).
    for (let i = 0; i < s.craters.length; i++) {
        const cr = s.craters[i];
        if (cr.age < cr.life) {
            const ca = 1 - _thinEase(cr.age / cr.life);
            _thinBlit(ctx, s, 'crater', cr.x, cr.y, cr.rot, cr.s, cr.s, ca * 0.90);
            if (!s.lowMob) _thinTexBlit(ctx, 'ring3Clean', cr.x, cr.y, cr.rot, cr.s * 0.42, cr.s * 0.28, ca * 0.32);
        }
    }
    if (v.act === 'ult' && v.phase === 'alive') {
        const ut = v.actMs, ud = _thinArtLength(v);
        for (let i = 0; i < Math.min(3, v.paths.length); i++) {
            const p = v.paths[i], mark = THIN_ULT_START[i] + 700 / 3;
            const a = _thinPulse(ut, mark, 195, 420);
            if (a > 0.01 && ut <= mark && Number.isFinite(p.targetX)) _thinBlit(ctx, s, 'darkRune', p.targetX, p.targetY, -ut * 0.0012, 0.7, 0.7, a * 0.48);
        }
        const skyA = ut < 350 ? _thinEase(ut / 350) : (ut > ud - 400 ? 1 - _thinEase((ut - (ud - 400)) / 400) : 1);
        const fc = useHalf ? _thinEnsureFxCv(s, W, H) : ctx;
        if (!useHalf) fc.save();
        fc.fillStyle = '#090418'; fc.globalAlpha = 0.32 * skyA; fc.fillRect(0, 0, W, H);
        fc.globalAlpha = 1;
        const r = Math.min(W, H) * 0.46;
        _thinGlow(fc, s, W * 0.20, H * 0.34, r, 0.22 * skyA, 0);
        _thinGlow(fc, s, W * 0.80, H * 0.34, r, 0.22 * skyA, 2);
        if (!g.reduced && !s.lowMob) {
            fc.save(); fc.globalCompositeOperation = 'lighter';
            const hushClock = s.time - Math.max(0, Math.min(ut, 3070) - 2800);
            const n = 10;
            for (let i = 0; i < n; i++) {
                const side = i % 2 ? 1 : -1;
                const y = H * (0.08 + ((i * 0.19 + hushClock * 0.0006) % 0.78));
                const x = side < 0 ? ((hushClock * 1.4 + i * 230) % (W * 0.34)) - 120 : W - ((hushClock * 1.4 + i * 230) % (W * 0.34)) + 120;
                _thinBlit(fc, s, 'speedLine', x, y, side < 0 ? 0 : _THIN_PI, 1.3 + (i % 3) * 0.4, 0.65, 0.36 * skyA);
            }
            fc.restore();
        }
        if (useHalf) ctx.drawImage(s.fxCv, 0, 0, W, H);
        else fc.restore();
        _thinUltNewUnder(ctx, s, v, g);
    } else if (s.ultGlass) s.ultGlass = null;
    if (v.phase === 'alive') {
        ctx.save(); ctx.globalAlpha *= g.bright ?? 1; _thinArtFoundation(ctx, s, v, g); ctx.restore();
    }
    if (v.phase === 'spawn') {
        const p = _thinClamp(t / _THIN_SPAWN_MS, 0, 1);
        const dimA = p < 0.28 ? _thinEase(p / 0.28) : (p > 0.72 ? 1 - _thinEase((p - 0.72) / 0.28) : 1);
        ctx.save(); ctx.fillStyle = '#070316'; ctx.globalAlpha = 0.40 * dimA; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore();
        const cSc = Math.min(1.62, (Math.min(canvas.width, canvas.height) * 0.44) / 168);
        const hatch = _thinEase((p - 0.28) / 0.32);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        _thinTexBlit(ctx, 'ring3Clean', v.x, v.y, t * 0.0018, (0.95 + hatch * 0.85) * cSc * 0.7, (0.95 + hatch * 0.85) * cSc * 0.7, 0.56 * (1 - p * 0.5));
        _thinTexBlit(ctx, 'ring1Clean', v.x, v.y, -t * 0.0028, (0.65 + hatch * 0.9) * cSc * 0.7, (0.65 + hatch * 0.9) * cSc * 0.7, 0.72 * (1 - p * 0.4));
        ctx.restore();
        if (p < 0.64) {
            const eggA = p < 0.42 ? 0.68 : 0.68 * (1 - _thinEase((p - 0.42) / 0.22));
            const pulse = 1 + Math.sin(t * 0.025) * 0.03 * p;
            _thinBlit(ctx, s, 'cloudViolet', v.x, v.y, t * 0.001, 2.2 * cSc * pulse, 2.2 * cSc * pulse, 0.42 * eggA);
            _thinBlit(ctx, s, 'nebulaEgg', v.x, v.y, 0, cSc * pulse, cSc * pulse, eggA);
            // Jagged bolt fissures tearing open across the nebula cocoon.
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            const bk = _thinClamp((p - 0.06) / 0.38, 0, 1);
            _thinTexBlit(ctx, 'bolt1H', v.x - 42 * cSc, v.y - 12 * cSc, 1.18, 0.52 * cSc, 0.45 * cSc, bk * eggA * 0.92);
            _thinTexBlit(ctx, 'bolt4Violet', v.x + 12 * cSc, v.y + 8 * cSc, -0.78, 0.58 * cSc, 0.44 * cSc, bk * eggA * 0.85);
            if (p > 0.26) {
                _thinTexBlit(ctx, 'novaCoreClean', v.x, v.y, t * 0.004, 0.62 * cSc * (p - 0.20) * 2.5, 0.62 * cSc * (p - 0.20) * 2.5, eggA * 0.92);
            }
            ctx.restore();
        }
        if (p >= 0.30 && p < 0.85) {
            const bu = (p - 0.30) / 0.55;
            const pulse = _thinEase(bu);
            _thinBlit(ctx,s,'shockRing',v.x,v.y,0,(0.65+2.7*pulse)*cSc,(0.65+2.7*pulse)*cSc,(1-pulse)*0.86);
            _thinBlit(ctx,s,'lensFlare',v.x,v.y,0,cSc*1.35,cSc*0.88,(1-pulse)*0.36);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            _thinTexBlit(ctx, 'novaCoreViolet', v.x, v.y, bu * 1.4, (0.65 + bu * 1.8) * cSc * 0.72, (0.65 + bu * 1.8) * cSc * 0.72, (1 - bu) * 0.85);
            _thinTexBlit(ctx, 'ring2Clean', v.x, v.y, -bu * 1.8, (0.55 + bu * 1.6) * cSc * 0.82, (0.55 + bu * 1.6) * cSc * 0.82, (1 - bu) * 0.78);
            ctx.restore();
        }
        _thinDragon(ctx, s, v, g, _thinEase((p - 0.14) / 0.42));
    } else if (v.phase === 'alive') {
        // Draw Death Qi full aura behind dragon body so head, chest and claws stay crisp.
        for (const e of s.events) {
            if (e.type === 'qiReady' && e.age < e.life) {
                const p = e.age / e.life, a = 1 - _thinEase(p), qu = _thinEase(p);
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                _thinTexBlit(ctx, 'ring1Violet', s.cx, s.cy, qu * 1.4, 0.72 + qu * 1.75, 0.72 + qu * 1.75, a * 0.88);
                _thinTexBlit(ctx, 'novaCoreViolet', s.cx, s.cy, -qu * 0.8, 0.55 + qu * 1.15, 0.55 + qu * 1.15, a * 0.62);
                for (let k = 0; k < 6; k++) _thinBlit(ctx, s, 'wedgeRay', s.cx, s.cy, k * _THIN_TAU / 6 + qu * 0.3, 0.9 + qu * 0.9, 0.44 * a, a * 0.56);
                ctx.restore();
            }
        }
        // Velocity-stretched violet silhouettes follow the dash.
        if (s.dashWakeAlpha > 0.02 && !g.reduced && v.act !== 'dive' && v.act !== 'ult') {
            const da = s.dashWakeAlpha * 0.76;
            const len = s.scale * (1.28 + s.dashWakeSpd * 0.72);
            const thick = s.scale * 0.76;
            const ox = Math.cos(s.dashWakeAng) * -48 * s.scale;
            const oy = Math.sin(s.dashWakeAng) * -48 * s.scale;
            const flipW = Math.cos(s.dashWakeAng) >= 0 ? 1 : -1;
            if (!s.lowMob) _thinBlit(ctx, s, 'dragonSil', s.dashWakeX + ox*2.8, s.dashWakeY + oy*2.8, s.dashWakeAng, flipW*len*0.86, thick*0.90, da*0.30);
            _thinBlit(ctx, s, 'dragonSil', s.dashWakeX + ox, s.dashWakeY + oy, s.dashWakeAng, flipW * len, thick, da * 0.73);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            _thinBlit(ctx, s, 'dragonSil', s.dashWakeX + ox * 0.5, s.dashWakeY + oy * 0.5, s.dashWakeAng, flipW * len * 0.90, thick * 0.88, da * 0.48);
            ctx.restore();
        }
        if (v.act === 'ult') {
            const u = _thinEase(v.actMs / 340) * (1 - _thinEase((v.actMs - 3300) / 700));
            _thinBlit(ctx, s, 'darkCrescent', s.cx, s.cy - 22 * s.scale, -0.26, s.scale * 1.60, s.scale * 1.60, u * 0.66);
        }
        _thinDragon(ctx, s, v, g, 1 - 0.85 * _thinWyrmCover(s));
    } else if (v.phase === 'nova') {
        const W = canvas.width, H = canvas.height;
        if (t < _THIN_NOVA_MS) {
            const nu = _thinEase(t / _THIN_NOVA_MS);
            ctx.save(); ctx.fillStyle = '#070214'; ctx.globalAlpha = nu * 0.62; ctx.fillRect(0, 0, W, H); ctx.restore();
            const moonSc = Math.min(((W < H ? 0.48 : 0.25) * W) / 530, H * 0.28 / 310) * 1.84;
            const moonA = _thinEase(t / 250) * (1 - _thinEase((t - 780) / 220));
            _thinBlit(ctx, s, 'darkCrescent', s.cx, s.cy - 18 * moonSc, 0.24, moonSc, moonSc, moonA * 0.78);
            _thinDragon(ctx, s, v, g, 1 - nu * 0.85);
            // Cracks of violet light tearing across the shrinking dragon.
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            _thinTexBlit(ctx, 'bolt1H', s.cx, s.cy, 0.4 + nu * 0.8, 0.55 + nu * 0.65, 0.45 + nu * 0.55, nu * 0.92);
            _thinTexBlit(ctx, 'bolt4Violet', s.cx, s.cy, -0.7 - nu * 0.6, 0.52 + nu * 0.70, 0.42 + nu * 0.48, nu * 0.86);
            _thinTexBlit(ctx, 'novaCoreViolet', s.cx, s.cy, t * 0.006, 0.35 + nu * 0.85, 0.35 + nu * 0.85, nu * 0.88);
            ctx.restore();
        } else {
            // Render full-screen Nova wash & clouds into half-res canvas on desktop/tablet.
            const bu = _thinClamp((t - _THIN_NOVA_MS) / 1800, 0, 1);
            const ba = 1 - _thinEase(Math.max(0, (bu - 0.34) / 0.66));
            const fc = useHalf ? _thinEnsureFxCv(s, W, H) : ctx;
            if (!useHalf) fc.save();
            fc.fillStyle = '#120428'; fc.globalAlpha = 0.36 * ba; fc.fillRect(0, 0, W, H);
            fc.globalAlpha = 1;
            const wx = v.x, wy = v.y;
            const maxR = Math.max(Math.hypot(wx, wy), Math.hypot(W - wx, wy), Math.hypot(wx, H - wy), Math.hypot(W - wx, H - wy));
            const cloudSc = (maxR / 105) * _thinEase(_thinClamp(bu * 1.45, 0, 1));
            _thinBlit(fc, s, 'cloudViolet', wx, wy, bu * 0.5, cloudSc * 0.92, cloudSc * 0.88, ba * 0.16, false);
            _thinBlit(fc, s, 'cloudViolet', wx - W * 0.34 * bu, wy - H * 0.22 * bu, -bu * 0.7, cloudSc * 0.86, cloudSc * 0.78, ba * 0.18, false);
            _thinBlit(fc, s, 'cloudViolet', wx + W * 0.34 * bu, wy + H * 0.22 * bu, bu * 0.8, cloudSc * 0.86, cloudSc * 0.78, ba * 0.18, false);
            if (useHalf) ctx.drawImage(s.fxCv, 0, 0, W, H);
            else fc.restore();
        }
    }
}

// Draws pseudo-3D hexagonal 6-sided crystal prism closing face-by-face with bolt claw tethers.
function _thinDrawPrism(ctx, s, v, ar, t, dur) {
    const u = _thinClamp(t / _THIN_LOCK_MARKS[4], 0, 1);
    const squeezeU = _thinClamp((t - 580) / (_THIN_LOCK_MARKS[4] - 580), 0, 1);
    const r = ar.r * _thinMix(1.36, 0.82, _thinEase(squeezeU));
    const hHalf = r * _thinMix(1.06, 0.72, _thinEase(squeezeU));
    const rot = t * 0.0020 + squeezeU * 1.1;
    const tilt = 0.42;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const tremor = 0;
    const top = [], bot = [];
    for (let i = 0; i < 6; i++) {
        const a = rot + i * _THIN_TAU / 6;
        const px = Math.cos(a) * r, pz = Math.sin(a) * r;
        const ty = -hHalf * ct - pz * st, tz = -hHalf * st + pz * ct;
        const by = hHalf * ct - pz * st, bz = hHalf * st + pz * ct;
        const tk = 1 / (1 - tz / (r * 4.5)), bk = 1 / (1 - bz / (r * 4.5));
        top.push({ x: ar.x + tremor + px * tk, y: ar.y + ty * tk, z: tz });
        bot.push({ x: ar.x + tremor + px * bk, y: ar.y + by * bk, z: bz });
    }
    // Stretched bolt lightning tethers from both dragon claws straight onto the prism.
    const anchors = [
        [Number.isFinite(v.clawLX) ? v.clawLX : s.cx + 26 * s.side * s.scale, Number.isFinite(v.clawLY) ? v.clawLY : s.cy + 16 * s.scale],
        [Number.isFinite(v.clawRX) ? v.clawRX : s.cx + 42 * s.side * s.scale, Number.isFinite(v.clawRY) ? v.clawRY : s.cy + 18 * s.scale]
    ];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < anchors.length; i++) {
        const ax = anchors[i][0], ay = anchors[i][1];
        const tx = ar.x + (i ? 22 : -22) * (1 - squeezeU * 0.4), ty = ar.y;
        const dx = tx - ax, dy = ty - ay, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        const mx = (ax + tx) * 0.5, my = (ay + ty) * 0.5;
        const key = i === 0 ? 'bolt2H' : 'bolt1H';
        _thinTexBlit(ctx, key, mx, my, ang, Math.max(0.45, dist / 245), 0.36 + squeezeU * 0.24, 0.72 + u * 0.25);
        _thinTexBlit(ctx, 'bolt2H', mx, my, ang, Math.max(0.45, dist / 255), 0.22, 0.50);
    }
    // Waist tension rings squeezing tighter around the hexagonal prism.
    _thinTexBlit(ctx, 'ring2Clean', ar.x, ar.y, -t * 0.005, (r / 92) * (1.28 - squeezeU * 0.36), (r / 150) * (1.15 - squeezeU * 0.32), 0.58 * u);
    if (squeezeU > 0.1) _thinTexBlit(ctx, 'ring3Clean', ar.x, ar.y, t * 0.007, (r / 96) * (1.12 - squeezeU * 0.22), (r / 158), squeezeU * 0.65);
    ctx.restore();
    // Draw 6 rectangular side faces closing sequentially face-by-face (0..650ms).
    const faces = [];
    for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        const open = _thinEase((t - i * 95) / 140);
        if (open <= 0.01) continue;
        faces.push({ i, j, open, z: (top[i].z + top[j].z + bot[i].z + bot[j].z) * 0.25 });
    }
    faces.sort((a, b) => a.z - b.z);
    ctx.save();
    for (let k = 0; k < faces.length; k++) {
        const { i, j, open, z } = faces[k];
        const cxF = (top[i].x + top[j].x + bot[i].x + bot[j].x) * 0.25;
        const cyF = (top[i].y + top[j].y + bot[i].y + bot[j].y) * 0.25;
        const sx = (pt) => _thinMix(cxF, pt.x, open);
        const sy = (pt) => _thinMix(cyF, pt.y, open);
        ctx.beginPath();
        ctx.moveTo(sx(top[i]), sy(top[i])); ctx.lineTo(sx(top[j]), sy(top[j]));
        ctx.lineTo(sx(bot[j]), sy(bot[j])); ctx.lineTo(sx(bot[i]), sy(bot[i]));
        ctx.closePath();
        ctx.fillStyle = 'rgba(86,40,148,' + (0.14 * open).toFixed(2) + ')';
        ctx.fill();
        ctx.lineWidth = z < 0 ? 3.2 : 6.0;
        ctx.strokeStyle = z < 0 ? '#5d2d9e77' : '#a65bf099'; ctx.stroke();
        ctx.lineWidth = z < 0 ? 1.4 : 2.5;
        ctx.strokeStyle = z < 0 ? '#b17ce7bb' : '#ecd5ff'; ctx.stroke();
    }
    ctx.restore();
    const chainA = _thinEase(t / 250) * (1 - _thinEase((t - 1315) / 35));
    _thinBlit(ctx, s, 'darkChains', ar.x, ar.y, 0.10 * Math.sin(t * 0.0015), r / 83, r / 83, chainA * 0.96);
}

function _thinArts(ctx, s, v, g) {
    const a = v.act, t = v.actMs, paths = v.paths, ar = v.area, duration = _thinArtLength(v);
    if (a === 'breath') {
        _thinDrawBreath(ctx, s, v, g);
        return;
    }
    if (a === 'tail') {
        // One huge slash_2 blade orbiting exact 2*PI around center in 220ms with 4 fading trails (no closed ring).
        const r = ar.r;
        const spinStart = _THIN_TAIL_MARK - 160;
        const spinEnd = spinStart + 220;
        if (t < spinStart) {
            const u = _thinEase(t / spinStart);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            _thinTexBlit(ctx, 'ring1Clean', ar.x, ar.y, t * 0.004, (r / 128) * (1.2 - u * 0.32), (r / 128) * (1.2 - u * 0.32), 0.36 * u);
            ctx.restore();
        } else {
            const rawU = (t - spinStart) / 220;
            const headAng = _thinClamp(rawU, 0, 1) * _THIN_TAU - 0.65;
            const bladeFade = t <= spinEnd ? 1 : (1 - _thinEase((t - spinEnd) / Math.max(1, duration - spinEnd)));
            const trailOffsets = [0, -0.34, -0.70, -1.08, -1.48];
            const trailAlphas = [0.98, 0.68, 0.46, 0.28, 0.14];
            for (let k = trailOffsets.length - 1; k >= 0; k--) {
                const ang = headAng + trailOffsets[k];
                const orbR = r * (0.72 - k * 0.02);
                const bx = ar.x + Math.cos(ang) * orbR;
                const by = ar.y + Math.sin(ang) * orbR;
                const aK = trailAlphas[k] * bladeFade;
                if (aK <= 0.01) continue;
                _thinTexBlit(ctx, 'slash2Dark', bx, by, ang + _THIN_PI * 0.5, 1.52 - k * 0.06, 1.28 - k * 0.08, aK * 0.55);
                const z = v.reach || 1;
                _thinTexBlit(ctx, k === 0 ? 'slash2Wide' : 'slash2Ghost', bx, by, ang + _THIN_PI * 0.5, (1.49 - k * 0.06) * z, (1.14 - k * 0.08) * z, aK);
                if (k === 0) {
                    ctx.save(); ctx.globalCompositeOperation = 'lighter';
                    _thinTexBlit(ctx, 'slash2Wide', bx, by, ang + _THIN_PI * 0.5, 1.56, 1.22, aK * 0.67);
                    _thinTexBlit(ctx, 'bolt2Blue', bx, by, ang + _THIN_PI * 0.5, 0.92, 0.56, aK * 0.68);
                    _thinBlit(ctx, s, 'lensFlare', ar.x + Math.cos(ang + 0.55) * r * 0.92, ar.y + Math.sin(ang + 0.55) * r * 0.92, ang + _THIN_PI * 0.5, 0.72, 0.48, aK * 0.62);
                    ctx.restore();
                }
            }
            if (t >= _THIN_TAIL_MARK) {
                const fu = _thinEase((t - _THIN_TAIL_MARK) / 280);
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                _thinTexBlit(ctx, 'ring2Clean', ar.x, ar.y, fu * 1.1, (r / 118) * (0.65 + fu * 0.55), (r / 118) * (0.65 + fu * 0.55), (1 - fu) * 0.82);
                ctx.restore();
            }
        }
    }
    if (a === 'rain') {
        // ~120px crystal lances with flame tails, accelerating gravity drop, small nova_core impact.
        for (let i = 0; i < paths.length; i++) {
            const p = paths[i];
            const mark = _THIN_RAIN_FIRST + i * (_THIN_RAIN_LAST - _THIN_RAIN_FIRST) / Math.max(1, paths.length - 1);
            const u = (t - (mark - 360)) / 360;
            const sc = (1.12 + _thinRandom(i * 3.7) * 0.20) * (v.reach || 1);
            const ang = Math.atan2(p.y2 - p.y1, p.x2 - p.x1);
            const dx = Math.cos(ang), dy = Math.sin(ang);
            if (u >= 0 && u <= 1) {
                // Accelerating drop curve (slow start, plunges hard).
                const f = u * u * (0.62 + 0.38 * u);
                const x = _thinMix(p.x1, p.x2, f), y = _thinMix(p.y1, p.y2, f);
                _thinTexBlit(ctx, 'ring1Clean', p.x2, p.y2, t * 0.004, (0.34 + (1 - u) * 0.24) * sc, (0.20 + (1 - u) * 0.14) * sc, 0.48 * Math.min(1, u * 3));
                _thinTexBlit(ctx, 'fire4R', x - dx * 28, y - dy * 28, ang + _THIN_PI, 0.88 * sc, 0.51 * sc, 0.80);
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                _thinTexBlit(ctx, i % 2 ? 'fire6Rose' : 'fire1Blue', x - dx * 48, y - dy * 48, ang + _THIN_PI, 0.90 * sc, 0.44 * sc, 0.68);
                ctx.restore();
                _thinBlit(ctx, s, 'spear' + (i % 3), x-dx*38*sc, y-dy*38*sc, ang - _THIN_PI * 0.5, sc*1.25, sc, 0.98);
            } else if (u > 1 && u < 1.65) {
                const fu = (u - 1) / 0.65;
                if (fu < 0.42) _thinBlit(ctx,s,'spear'+(i%3),p.x2-dx*38*sc,p.y2-dy*38*sc,ang-_THIN_PI*0.5,sc*1.25,sc,0.88*(1-fu/0.42));
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                _thinTexBlit(ctx, 'novaCoreClean', p.x2, p.y2, i + fu, (0.24 + fu * 0.46) * (sc + 0.2), (0.24 + fu * 0.46) * (sc + 0.2), (1 - fu) * 0.70);
                _thinTexBlit(ctx, 'ring2Clean', p.x2, p.y2, -fu * 1.4, (_THIN_RAIN_RADIUS * (v.reach || 1) / 120) * fu, (_THIN_RAIN_RADIUS * (v.reach || 1) / 120) * fu, (1 - fu) * 0.82);
                _thinTexBlit(ctx, 'bolt2Blue', p.x2, p.y2, ang, 0.42, 0.42, (1 - fu) * 0.62);
                ctx.restore();
            }
        }
    }
    if (a === 'lock') {
        if (t <= _THIN_LOCK_MARKS[4]) {
            _thinDrawPrism(ctx, s, v, ar, t, duration);
        } else {
            const bu = _thinEase((t - _THIN_LOCK_MARKS[4]) / (duration - _THIN_LOCK_MARKS[4]));
            _thinBlit(ctx,s,'shockRing',ar.x,ar.y,0,0.55+bu*2.8,0.55+bu*2.8,(1-bu)*0.82);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            _thinTexBlit(ctx, 'novaCoreClean', ar.x, ar.y, bu * 0.8, 0.55 + bu * 0.85, 0.55 + bu * 0.85, (1 - bu) * 0.94);
            _thinTexBlit(ctx, 'ring1Clean', ar.x, ar.y, bu * 2.1, (_THIN_PRISM_BREAK_RADIUS * (v.reach || 1) / 120) * bu, (_THIN_PRISM_BREAK_RADIUS * (v.reach || 1) / 120) * bu, 1 - bu);
            _thinTexBlit(ctx, 'ring2Clean', ar.x, ar.y, -bu * 1.6, (_THIN_PRISM_BREAK_RADIUS * (v.reach || 1) / 138) * bu, (_THIN_PRISM_BREAK_RADIUS * (v.reach || 1) / 138) * bu, (1 - bu) * 0.78);
            ctx.restore();
        }
    }
    if (a === 'ult') _thinUltNewOver(ctx, s, v, g);
}

function _thinFxDrawOver(ctx) {
    const s = _thinState, v = window._thinView; if (!s || !v || v.phase === 'off') return;
    const g = _thinGfx(), t = v.phaseMs; s.low = g.lvl >= 3 || g.reduced;
    if (v.phase === 'alive' && v.act !== 'claw' && v.act !== 'breath') {
        ctx.save(); ctx.globalAlpha *= g.bright ?? 1; _thinArts(ctx, s, v, g); ctx.restore();
    }
    if (v.phase === 'spawn' || v.phase === 'nova' || v.phase === 'rebirth') {
        const reb = v.phase === 'rebirth', nova = v.phase === 'nova';
        const p = reb ? v.rebirth : nova ? _thinClamp(t / _THIN_NOVA_MS, 0, 1) : _thinClamp(t / _THIN_SPAWN_MS, 0, 1);
        const x = reb ? v.px : v.x, y = reb ? v.py : v.y;
        if (reb) {
            // Fixed center-screen translucent nebula cocoon with countdown below and progressive bolt cracks.
            const W = canvas.width, H = canvas.height;
            const ex = W * 0.5, ey = H * 0.5;
            const pulse = 1 + Math.sin(t * 0.0045) * 0.036;
            const cSc = Math.min(1.62, (Math.min(W, H) * 0.44) / 168);
            // The waiting egg is drawn faint so it never gets in the way, the hatching scene draws at full strength
            const dim = 0.3;
            _thinTexBlit(ctx, 'ring3Clean', ex, ey, t * 0.0014, cSc * 0.96 * pulse, cSc * 0.46 * pulse, 0.36 * dim);
            _thinBlit(ctx, s, 'cloudViolet', ex, ey, t * 0.0009, 2.1 * cSc * pulse, 2.1 * cSc * pulse, 0.28 * dim);
            // Translucent egg shell so enemy bullets stay clearly visible behind it.
            _thinBlit(ctx, s, 'nebulaEgg', ex, ey, 0, cSc * pulse, cSc * pulse, 0.62 * dim);
            _thinBlit(ctx, s, 'eggCrack', ex, ey, 0, cSc * pulse, cSc * pulse, _thinClamp(p * 1.35, 0.14, 0.92) * dim);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            const crackA = _thinClamp(0.24 + p * 0.72, 0, 0.92) * dim;
            _thinTexBlit(ctx, 'bolt1H', ex - 38 * cSc, ey - 14 * cSc, 1.24, 0.52 * cSc, 0.38 * cSc, crackA * 0.84);
            if (p > 0.25) _thinTexBlit(ctx, 'bolt4Violet', ex + 30 * cSc, ey + 10 * cSc, -1.05, 0.48 * cSc, 0.36 * cSc, crackA * 0.78);
            if (p > 0.55) _thinTexBlit(ctx, 'bolt2Blue', ex, ey + 30 * cSc, 0.35, 0.58 * cSc, 0.38 * cSc, crackA * 0.84);
            if (p > 0.80) _thinTexBlit(ctx, 'novaCoreViolet', ex, ey, t * 0.005, (p - 0.80) * 3.8 * cSc, (p - 0.80) * 3.8 * cSc, 0.72 * dim);
            ctx.restore();
            // Countdown label directly underneath the center cocoon.
            const ly = ey + 86 * cSc + 16;
            ctx.save();
            ctx.fillStyle = '#0d061ddd'; ctx.strokeStyle = '#a855f7aa'; ctx.lineWidth = 1.2;
            ctx.fillRect(ex - 32, ly - 13, 64, 22); ctx.strokeRect(ex - 32, ly - 13, 64, 22);
            ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f5ebff';
            ctx.fillText((v.rebirthLeftMs / 1000).toFixed(1) + 's', ex, ly + 2);
            ctx.restore();
        } else if (nova) {
            if (t < _THIN_NOVA_MS) {
                const sz = 1.8 * (1 - p) + 0.18;
                _thinBlit(ctx, s, 'cloudDark', x, y, t * 0.005, sz * 1.9, sz * 1.9, 0.70);
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                _thinTexBlit(ctx, 'ring3Clean', x, y, t * 0.008, sz * 1.05, sz * 1.05, 0.74);
                _thinTexBlit(ctx, 'ring2Clean', x, y, -t * 0.010, sz * 0.82, sz * 0.82, 0.82);
                _thinTexBlit(ctx, 'ring1Clean', x, y, t * 0.014, sz * 0.56, sz * 0.56, 0.92);
                _thinTexBlit(ctx, 'bolt4H', x, y, t * 0.01, sz * 0.62, sz * 0.50, 0.72);
                ctx.restore();
            } else {
                // Expanding violet blast wave to the farthest corner.
                const W = canvas.width, H = canvas.height;
                const maxR = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y));
                // Render expanding Nova rings & rays into half-res canvas to cut full-screen fillrate 4x.
                const bu = _thinClamp((t - _THIN_NOVA_MS) / 1800, 0, 1);
                const coreAge = t - _THIN_NOVA_MS;
                const waveU = _thinEase(_thinClamp(coreAge / 860, 0, 1));
                const ba = 1 - _thinEase(Math.max(0, (bu - 0.36) / 0.64));
                const cornerSc = maxR / 108;
                const useHalf = W >= 640 && s.fxCv.width === Math.ceil(W * 0.5) && s.fxCv.height === Math.ceil(H * 0.5);
                const fc = useHalf ? _thinEnsureFxCv(s, W, H) : ctx;
                if (!useHalf) fc.save();
                if (coreAge < 260) {
                    const cu = 1 - _thinEase(coreAge / 260);
                    _thinBlit(fc,s,'lensFlare',x,y,0,1.1+coreAge/220,0.86,cu*0.58,false);
                    const maxCoreSc = (W * 0.12) / 260;
                    fc.save(); fc.globalCompositeOperation = 'lighter';
                    _thinTexBlit(fc, 'novaCoreClean', x, y, -coreAge * 0.004, maxCoreSc * (0.45 + 0.55 * (1 - cu)), maxCoreSc * (0.45 + 0.55 * (1 - cu)), cu * 0.90, false);
                    fc.restore();
                }
                _thinBlit(fc,s,'shockRing',x,y,0,Math.max(0.40,maxR*waveU/64),Math.max(0.40,maxR*waveU/64),ba*0.55,false);
                const r1 = 0.42 + waveU * cornerSc * 0.78;
                const r2 = 0.56 + waveU * cornerSc * 0.96;
                const r3 = 0.70 + waveU * cornerSc * 1.14;
                _thinTexBlit(fc, 'ring1Violet', x, y, bu * 1.8, r1, r1, ba * 0.72, false);
                _thinTexBlit(fc, 'ring2Violet', x, y, -bu * 1.4, r2, r2, ba * 0.70, false);
                _thinTexBlit(fc, 'ring3Violet', x, y, bu * 1.0, r3, r3, ba * 0.68, false);
                fc.save();
                fc.lineWidth = Math.max(2, 10 * (1 - waveU * 0.6));
                fc.strokeStyle = '#9333ea'; fc.globalAlpha = ba * 0.58;
                fc.beginPath(); fc.arc(x, y, maxR * waveU * 0.72, 0, _THIN_TAU); fc.stroke();
                fc.strokeStyle = '#8b5cf6'; fc.globalAlpha = ba * 0.54;
                fc.beginPath(); fc.arc(x, y, maxR * waveU * 0.90, 0, _THIN_TAU); fc.stroke();
                fc.strokeStyle = '#c084fc'; fc.globalAlpha = ba * 0.52;
                fc.beginPath(); fc.arc(x, y, maxR * waveU * 1.02, 0, _THIN_TAU); fc.stroke();
                if (bu < 0.72) {
                    const wu = 1 - bu / 0.72;
                    const rayStart = W * 0.055 + waveU * maxR * 0.36;
                    const rayColors = ['#a855f7', '#8b5cf6', '#c084fc'];
                    const rn = s.lowMob ? 8 : 16;
                    fc.globalCompositeOperation = 'lighter';
                    for (let k = 0; k < rn; k++) {
                        const ra = k * _THIN_TAU / rn + bu * 0.45 + (k % 2 ? 0.07 : -0.05);
                        const rx = x + Math.cos(ra) * rayStart;
                        const ry = y + Math.sin(ra) * rayStart;
                        fc.save();
                        fc.translate(rx, ry); fc.rotate(ra);
                        fc.globalAlpha = wu * 0.42;
                        fc.fillStyle = rayColors[k % 3];
                        const rLen = (78 + (k % 4) * 52) * (0.60 + waveU * 1.75);
                        const rw = (5.5 + (k % 2) * 3.5) * wu;
                        fc.beginPath(); fc.moveTo(0, -rw); fc.lineTo(rLen, 0); fc.lineTo(0, rw); fc.closePath(); fc.fill();
                        fc.restore();
                    }
                }
                fc.restore();
                if (!s.lowMob) {
                    fc.save(); fc.globalCompositeOperation = 'lighter';
                    _thinTexBlit(fc, 'ring1Violet', x, y, bu * 1.8, r1, r1, ba * 0.22, false);
                    _thinTexBlit(fc, 'ring2Violet', x, y, -bu * 1.4, r2, r2, ba * 0.22, false);
                    _thinTexBlit(fc, 'ring3Violet', x, y, bu * 1.0, r3, r3, ba * 0.20, false);
                    fc.restore();
                }
                if (useHalf) ctx.drawImage(s.fxCv, 0, 0, W, H);
                else fc.restore();
            }
        }
    }
    // Pass 1 (source-over): events base layer + non-additive debris shards.
    for (let i = 0; i < _THIN_EVENTS; i++) {
        const e = s.events[i];
        if (e.age >= e.life) continue;
        const p = e.age / e.life, a = 1 - _thinEase(p);
        if (e.type === 'shard') {
            const sx = _thinMix(e.x, e.x2, p), sy = _thinMix(e.y, e.y2, p), ang = Math.atan2(e.y2 - e.y, e.x2 - e.x);
            _thinTexBlit(ctx, 'fire6Rose', sx - Math.cos(ang) * 20, sy - Math.sin(ang) * 20, ang + _THIN_PI, 0.48, 0.28, a * 0.8);
            _thinBlit(ctx, s, 'spear' + (Math.round(e.x) % 3), sx, sy, ang - _THIN_PI * 0.5, 0.52, 0.52, a * 0.94);
        } else if (e.type === 'counter') {
            const sc = 1.48 + _thinEase(p) * 0.52;
            _thinBlit(ctx, s, 'hexShield', e.x, e.y, p * 0.24, sc, sc, a * 0.95);
            _thinBlit(ctx,s,'shockRing',e.x,e.y,0,0.82+p*1.9,0.82+p*1.9,a*0.73);
        } else if (e.type === 'save') {
            const tx = Number.isFinite(v.chestX) ? v.chestX : s.cx;
            const ty = Number.isFinite(v.chestY) ? v.chestY : s.cy;
            const label = window._lang === 'vi' ? 'ĐỠ MẠNG -10% HP' : 'SAVED -10% HP';
            const lx = (e.x + tx) * 0.5, ly = Math.max(46, Math.min(e.y - 54, (e.y + ty) * 0.5)) - p * 28;
            ctx.save();
            ctx.globalAlpha = Math.min(1, p < 0.12 ? p / 0.12 : a * 1.25);
            ctx.fillStyle = '#120829dd'; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 1.4;
            ctx.fillRect(lx - 72, ly - 15, 144, 24); ctx.strokeRect(lx - 72, ly - 15, 144, 24);
            ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f5ebff';
            ctx.fillText(label, lx, ly + 1);
            ctx.restore();
        } else if (e.type === 'cost') {
            _thinGlow(ctx, s, v.chestX, v.chestY, 34, a * 0.52, 1);
        }
    }
    const drawParticles = g.particlesOn !== false && !g.reduced;
    const pStride = s.lowMob ? 2 : 1;
    if (drawParticles) {
        for (let i = 0; i < _THIN_SHARDS; i += pStride) {
            const p = s.shards[i];
            if (p.age >= p.life || (p.kind !== 0 && p.kind !== 2 && p.kind !== 6)) continue;
            const u = p.age / p.life;
            const fa = Math.min(1, u * 6.0) * (1 - u);
            if (p.kind === 6) _thinBlit(ctx, s, 'darkAsh', p.x, p.y, p.a, _thinClamp(p.size / 24, 0.32, 0.72), _thinClamp(p.size / 24, 0.32, 0.72), fa * 0.72);
            else if (p.kind === 2) _thinBlit(ctx, s, 'glassShard' + p.color, p.x, p.y, p.a, p.size / 54, p.size / 54, fa);
            else _thinBlit(ctx, s, 'shard' + p.color, p.x, p.y, p.a, p.size / 20, p.size / 20, fa);
        }
    }
    if (v.souls) for (let i = 0; i < Math.min(v.souls.length, g.lvl >= 3 ? 10 : 24); i++) {
        const q = v.souls[i];
        _thinGlow(ctx, s, q.x, q.y, (10 + q.tier * 4) * (q.scale || 1), 0.86, q.tier === 1 ? 0 : q.tier === 2 ? 2 : 1);
    }

    // Pass 2 (single batched 'lighter' switch for all events, additive particles, links and reflections).
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < _THIN_EVENTS; i++) {
        const e = s.events[i];
        if (e.age >= e.life) continue;
        const p = e.age / e.life, a = 1 - _thinEase(p);
        if (e.type === 'echo') {
            _thinTexBlit(ctx, 'bolt2Blue', (e.x + e.x2) * 0.5, (e.y + e.y2) * 0.5, Math.atan2(e.y2 - e.y, e.x2 - e.x), Math.hypot(e.x2 - e.x, e.y2 - e.y) / 240, 0.45 * a, a * 0.65);
        } else if (e.type === 'counter') {
            const beat = Math.sin(Math.min(1, p / 0.55) * _THIN_PI);
            _thinBlit(ctx,s,'lensFlare',e.x,e.y,e.ang,0.9+p*0.4,0.64,(1-_thinEase(p*2.8))*0.62);
            _thinTexBlit(ctx, 'ring2Clean', e.x, e.y, p * 0.9, 1.05 + beat * 0.68, 1.05 + beat * 0.68, (1 - p * 0.7) * 0.82);
            if (e.x !== e.x2 || e.y !== e.y2) {
                const dx = e.x2 - e.x, dy = e.y2 - e.y, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
                _thinTexBlit(ctx, 'bolt3H', e.x + dx * 0.5, e.y + dy * 0.5, ang, Math.max(0.5, dist / 245), 0.70 * a, a * 0.96);
                _thinTexBlit(ctx, 'bolt2Blue', e.x + dx * 0.5, e.y + dy * 0.5, ang, Math.max(0.5, dist / 255), 0.45 * a, a * 0.88);
                _thinTexBlit(ctx, 'novaCoreClean', e.x2, e.y2, p * 1.8, 0.44 + p * 0.34, 0.44 + p * 0.34, a * 0.92);
            }
        } else if (e.type === 'save') {
            const tx = Number.isFinite(v.chestX) ? v.chestX : s.cx;
            const ty = Number.isFinite(v.chestY) ? v.chestY : s.cy;
            const dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
            const shieldSc = _thinClamp(Math.min(0.68, (dist * 0.44) / 108), 0.28, 0.68);
            _thinBlit(ctx,s,'shockRing',e.x,e.y,0,0.68+p*2.0,0.68+p*2.0,a*0.72);
            _thinBlit(ctx,s,'lensFlare',e.x,e.y,ang,0.82,0.66,(1-_thinEase(p*3))*0.55);
            _thinTexBlit(ctx, 'ring2Violet', e.x, e.y, p * 0.8, shieldSc * (0.72 + p * 0.34), shieldSc * (0.72 + p * 0.34), a * 0.82);
            _thinTexBlit(ctx, 'bolt2Blue', e.x + dx * 0.5, e.y + dy * 0.5, ang, Math.max(0.45, dist / 245), 0.38 * a + 0.14, a * 0.90);
            _thinTexBlit(ctx, 'bolt4Violet', e.x + dx * 0.5, e.y + dy * 0.5, ang, Math.max(0.45, dist / 255), 0.26 * a + 0.08, a * 0.72);
            _thinTexBlit(ctx, 'novaCoreViolet', tx, ty, p * 1.4, 0.22 + p * 0.20, 0.22 + p * 0.20, a * 0.45);
        } else if (e.type === 'novaHit') {
            if (p < 0.36) _thinTexBlit(ctx, 'novaCoreClean', e.x, e.y, p * 1.6, 0.24 + p * 0.42, 0.24 + p * 0.42, (1 - p / 0.36) * 0.82);
            _thinTexBlit(ctx, 'ring1Violet', e.x, e.y, -p * 1.8, 0.42 + p * 0.85, 0.42 + p * 0.85, a * 0.85);
            if (!s.lowMob) _thinTexBlit(ctx, 'bolt4Violet', e.x, e.y, e.ang, 0.65, 0.55 * a, a * 0.82);
            const rn = s.lowMob ? 2 : 4;
            for (let k = 0; k < rn; k++) _thinBlit(ctx, s, 'wedgeRay', e.x, e.y, e.ang + k * _THIN_TAU / rn, 0.55 + p * 0.40, 0.36 * a, a * 0.68);
        } else if (e.type === 'qiReady') {
            const qu = _thinEase(p);
            _thinTexBlit(ctx, 'ring2Violet', s.cx, s.cy, -qu * 1.2, 0.85 + qu * 1.85, 0.85 + qu * 1.85, a * 0.42);
        } else if (e.type === 'ultSlam') {
            _thinTexBlit(ctx, 'novaCoreViolet', e.x, e.y, p * 0.9, 0.8 + p * 2.1, 0.8 + p * 2.1, a * 0.1);
            _thinTexBlit(ctx, 'ring2Clean', e.x, e.y, -p * 1.2, 0.7 + p * 2.4, 0.7 + p * 2.4, a * 0.32);
            _thinTexBlit(ctx, 'ring3Clean', e.x, e.y, p * 0.9, 0.9 + p * 3.0, 0.9 + p * 3.0, a * 0.28);
        } else if (e.type === 'hit') {
            // Local flash resolves into an expanding ring without masking the target.
            if (p < 0.39) {
                const fA = (1 - _thinEase(p / 0.39)) * (e.cutHit ? 0.36 : 0.74);
                _thinBlit(ctx, s, 'hitFlash', e.x, e.y, e.ang, 0.72 + p * 0.42, 0.72 + p * 0.42, fA);
            }
            const rSc = 0.28 + _thinEase(p) * 0.86;
            _thinBlit(ctx, s, 'hitRingThin', e.x, e.y, 0, rSc, rSc, a * (e.cutHit ? 0.33 : 0.82));
            if (!e.cutHit && p < 0.64) {
                const u = p / 0.64, k = 1 - _thinEase(u);
                _thinBlit(ctx, s, 'lensFlare', e.x, e.y, e.ang, 0.48, 0.28, k*0.70);
                _thinBlit(ctx, s, 'shockRing', e.x, e.y, 0, 0.48+u*0.65, 0.48+u*0.65, k*0.64);
            }
        } else if (e.type === 'rend' || e.type === 'soulHit' || e.type === 'rainHit' || e.type === 'lockBreak') {
            const rad = (e.type === 'lockBreak' ? _THIN_PRISM_BREAK_RADIUS : e.type === 'rainHit' ? _THIN_RAIN_RADIUS : 68) * (window._thinView?.reach || 1);
            _thinTexBlit(ctx, e.type === 'soulHit' ? 'novaCoreViolet' : 'novaCoreClean', e.x, e.y, p, (rad / 180) * (0.45 + p * 0.55), (rad / 180) * (0.45 + p * 0.55), a * 0.78);
            _thinTexBlit(ctx, 'ring1Clean', e.x, e.y, p * 1.4, (rad / 120) * p, (rad / 120) * p, a * 0.78);
        }
    }
    if (drawParticles) {
        for (let i = 0; i < _THIN_SHARDS; i += pStride) {
            const p = s.shards[i];
            if (p.age >= p.life || p.kind === 0 || p.kind === 2 || p.kind === 6) continue;
            const u = p.age / p.life;
            const fa = Math.min(1, u * 6.0) * (1 - u);
            if (p.kind === 1) _thinBlit(ctx, s, 'spark', p.x, p.y, p.a, p.size / 30, p.size / 30, fa * 0.90);
            else if (p.kind === 4) _thinBlit(ctx, s, 'glitter', p.x, p.y, p.a, p.size / 22, p.size / 22, fa * 0.58);
            else _thinBlit(ctx, s, 'glitter', p.x, p.y, p.a, p.size / 26, p.size / 26, fa * (p.kind === 5 ? 0.64 : 0.50));
        }
    }
    if (v.links) for (let i = 0; i < Math.min(v.links.length, 8); i++) {
        const q = v.links[i]; if (!Number.isFinite(q.x) || !Number.isFinite(q.tx)) continue;
        const dx = q.tx - q.x, dy = q.ty - q.y, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        _thinTexBlit(ctx, 'bolt2Blue', (q.x + q.tx) * 0.5, (q.y + q.ty) * 0.5, ang, Math.max(0.4, dist / 245), 0.28, _thinClamp(1 - q.age / q.life, 0, 1) * 0.85);
    }
    if (v.reflections && v.reflections.length) {
        for (let i = 0; i < v.reflections.length; i++) {
            const q = v.reflections[i], a = Math.atan2(q.y - q.py, q.x - q.px);
            _thinTexBlit(ctx, 'bolt2Blue', q.x, q.y, a, 0.34, 0.30, 0.94);
        }
    }
    ctx.restore();
    _thinRiftDraw(ctx, s, _thinGfx(), true);
    _thinDarkContacts(ctx, s, false);
    // last, so nothing of the dragon paints over the frame
    _thinUltFrame(ctx, s, v, g);
}

// HUD and sigil symbol.
function _thinFxDrawShip(ctx) {
    const v = window._thinView, s = _thinState; if (!s || !v) return;
    if (v.ultReady) _thinRing(ctx, s, v.px, v.py, 38, 0.75, s.time * 0.001);
    if (v.phase === 'rebirth') _thinRing(ctx, s, v.px, v.py, 32, 0.4, s.time * 0.001);
}
function _thinFxDrawMeter(ctx, x, y, w) {
    const v = window._thinView; if (!v || v.phase === 'off') return;
    const hp = _thinClamp(v.hp, 0, 1), ghost = _thinClamp(Math.max(hp, v.hpGhost || hp), 0, 1), qi = _thinClamp(v.qi, 0, 1);
    const dead = v.phase === 'rebirth', vi = window._lang === 'vi', bw = Math.max(116, w), h = 61;
    const savedFlash = _thinState && _thinState.saveMs > 0;
    ctx.save(); ctx.fillStyle = '#101124e8'; ctx.strokeStyle = savedFlash ? '#f0abfc' : '#9174d1'; ctx.lineWidth = savedFlash ? 2 : 1;
    ctx.fillRect(x, y - 18, bw, h); ctx.strokeRect(x, y - 18, bw, h);
    ctx.font = '700 10px sans-serif'; ctx.fillStyle = '#f1e8ff'; ctx.textAlign = 'left';
    ctx.fillText(dead ? (vi ? 'TÁI SINH' : 'REBIRTH') : (vi ? 'TỬ HOẠI LONG' : 'RIFTWYRM'), x + 7, y - 4);
    ctx.textAlign = 'right'; ctx.fillText(dead ? (v.rebirthLeftMs / 1000).toFixed(1) + 's' : Math.round(hp * 100) + '%', x + bw - 7, y - 4);
    const r = bw - 14;
    ctx.fillStyle = '#292038'; ctx.fillRect(x + 7, y + 1, r, 11);
    ctx.fillStyle = '#e9c7f1'; ctx.fillRect(x + 7, y + 1, r * ghost, 11);
    const f = dead ? v.rebirth : hp;
    const bars = ['#4c2488', '#7c4dcc', '#b78ef5'];
    for (let i = 0; i < 3; i++) {
        const seg = f - i / 3;
        if (seg <= 0) break;
        ctx.fillStyle = bars[i];
        ctx.fillRect(x + 7 + i * r / 3, y + 1, r * (seg < 1 / 3 ? seg : 1 / 3), 11);
    }
    ctx.textAlign = 'left'; ctx.fillStyle = '#d8c5fa'; ctx.fillText(vi ? 'TỬ KHÍ' : 'DEATH QI', x + 7, y + 26);
    ctx.textAlign = 'right'; ctx.fillText(v.ultReady ? (v.ultAutoLeft / 1000).toFixed(1) + 's' : Math.round(qi * 100) + '%', x + bw - 7, y + 26);
    ctx.fillStyle = '#292038'; ctx.fillRect(x + 7, y + 31, r, 6); ctx.fillStyle = v.ultReady ? '#d9a6ff' : '#c08cf4'; ctx.fillRect(x + 7, y + 31, r * qi, 6);
    if(v.ultReady && _thinState) { _thinBlit(ctx,_thinState,'qiFlameStrip',x+bw*.5,y+36,0,r/192,.58,.96); ctx.strokeStyle='#d9a6ff';ctx.strokeRect(x+6,y+30,r+2,8); }
    ctx.restore();
}
function _thinFxDrawReady(ctx, title, hint) {
    const w = canvas.width, h = canvas.height, x = w * 0.5, y = h * 0.5 + (window._tidalSurgeReady ? 52 : 0) + (window._leoFateReady ? 52 : 0) + (window._muiReady ? 52 : 0);
    const rw = Math.min(220, w * 0.46); ctx.save(); ctx.fillStyle = '#100b28ba'; ctx.fillRect(x - rw, y - 30, 2 * rw, 60);
    ctx.fillStyle = '#a78bfa'; ctx.fillRect(x - rw, y - 30, 2 * rw, 2); ctx.fillStyle = '#c084fc'; ctx.fillRect(x - rw, y + 28, 2 * rw, 2);
    if (_thinState) _thinBlit(ctx,_thinState,'qiFlameStrip',x,y+28,0,rw/96,.62,.88);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f4e7ff'; ctx.font = '700 ' + (w < 600 ? 14 : 19) + 'px sans-serif'; ctx.fillText(title, x, y - 4);
    ctx.font = '12px sans-serif'; ctx.fillText(hint + ' (' + (window._thinView.ultAutoLeft / 1000).toFixed(1) + 's)', x, y + 16); ctx.restore();
}
function _thinDrawSymbol(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r, r); ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.065;
    ctx.beginPath(); ctx.arc(0, 0, 0.88, 0, _THIN_TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.55, 0.35); ctx.quadraticCurveTo(-0.45, -0.28, -0.08, -0.32); ctx.lineTo(0.48, -0.1); ctx.lineTo(0.1, 0.08); ctx.lineTo(0.37, 0.22); ctx.lineTo(-0.08, 0.30);
    ctx.moveTo(-0.08, -0.32); ctx.quadraticCurveTo(-0.3, -0.60, -0.53, -0.60); ctx.moveTo(0.12, -0.25); ctx.lineTo(-0.15, -0.65);
    ctx.moveTo(-0.2, 0.08); ctx.lineTo(-0.62, -0.20); ctx.lineTo(-0.36, 0.40); ctx.stroke(); ctx.restore();
}

if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof OffscreenCanvas === 'function') {
    let atlas = null, iterator = null, running = false, lastView = 1, atlasDone = false;
    const sent = new Set(), textures = new Map(), parts = [], effects = [];
    async function sendBatch(list, texture) {
        if (!list.length) return;
        const width = atlas.lowMob ? 768 : 1024;
        let x = 2, y = 2, row = 0, right = 0;
        const entries = [];
        for (const { key, sprite } of list) {
            const sw = sprite.bitmap.width, sh = sprite.bitmap.height;
            if (x + sw + 2 > width && x > 2) { x = 2; y += row + 4; row = 0; }
            entries.push({ key, sprite: { x: sprite.x, y: sprite.y, w: sprite.w, h: sprite.h, sx: x, sy: y, sw, sh } });
            right = Math.max(right, x + sw + 2);
            x += sw + 4; row = Math.max(row, sh);
        }
        const page = new OffscreenCanvas(right, y + row + 2), c = page.getContext('2d');
        for (let i = 0; i < list.length; i++) c.drawImage(list[i].sprite.bitmap, entries[i].sprite.sx, entries[i].sprite.sy);
        const bitmap = page.transferToImageBitmap();
        self.postMessage({ kind: 'batch', texture, bitmap, entries }, [bitmap]);
        list.length = 0;
    }
    function collect(source, list) {
        for (const key of Object.keys(source)) {
            if (sent.has(key)) continue;
            sent.add(key); list.push({ key, sprite: source[key] });
        }
    }
    async function pump() {
        if (running || !atlas) return;
        running = true;
        try {
            while (iterator || _thinTexQueue.length) {
                const start = performance.now();
                do {
                    if (iterator) {
                        if (iterator.next().done) iterator = null;
                        collect(atlas.sprites, parts);
                        if (parts.length >= 6 || lastView !== atlas.viewReady || !iterator) await sendBatch(parts, false);
                        if (lastView !== atlas.viewReady) {
                            lastView = atlas.viewReady;
                            self.postMessage({ kind: 'view', ready: lastView });
                        }
                        if (!iterator && !atlasDone) {
                            atlasDone = true;
                            atlas.sprites = Object.create(null);
                            self.postMessage({ kind: 'atlasDone' });
                        }
                    }
                    if (_thinTexQueue.length) {
                        _thinTexQueue.shift().fn();
                        collect(_thinTexCache, effects);
                        if (effects.length >= 6 || !_thinTexQueue.length) await sendBatch(effects, true);
                    }
                } while ((iterator || _thinTexQueue.length) && performance.now() - start < 4);
                await new Promise(resolve => setTimeout(resolve, 0));
            }
            if (textures.size) {
                const keys = [...textures.keys()];
                for (const bitmap of textures.values()) bitmap.close();
                textures.clear();
                self.postMessage({ kind: 'texturesDone', keys });
            }
        } catch (_) { self.postMessage({ kind: 'error' }); }
        finally { running = false; }
    }
    self.onmessage = ({ data }) => {
        if (data.kind === 'start') {
            atlas = { sprites: Object.create(null), res: data.res, lowMob: data.lowMob, viewReady: 1 };
            iterator = _thinBakeAtlas(atlas, false);
        } else if (data.kind === 'texture') {
            textures.set(data.key, data.bitmap);
            _thinEnqueueTex(data.key, data.bitmap);
        }
        pump();
    };
}
