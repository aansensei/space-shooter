// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// I render all Aquarius sigil visuals from prebaked sprites and fixed zero-allocation pools.

const AQ_GFX_MAX_BOLTS = [28, 18, 12, 7, 4];
const AQ_GFX_BOLT_SEGS = [10, 8, 6, 4, 3];
const AQ_GFX_BOLT_BRANCHES = [3, 2, 1, 0, 0];
const AQ_GFX_MAX_PARTICLES = [320, 210, 110, 60, 28];
const AQ_GFX_MAX_PUDDLES = [8, 6, 4, 3, 2];
const AQ_GFX_MAX_SIPHONS = [20, 14, 9, 5, 3];
const AQ_GFX_MAX_SCORCHES = [12, 8, 5, 2, 0];
const AQ_GFX_AURORA_RIBBONS = [3, 2, 1, 0, 0];
const AQ_GFX_POUR_GLYPHS = [24, 14, 6, 0, 0];
const AQ_GFX_SHATTER_SHARDS = [48, 32, 18, 10, 6];
const AQ_GFX_SATELLITES = [4, 3, 2, 0, 0];

// I keep the real Aquarius Water Jar and star stream layout in normalized coordinates.
const AQ_CONSTELLATION_STARS = [
    [-0.14, -0.58, 4.2], // 0: Sadachbia (gamma)
    [0.02, -0.46, 4.8],  // 1: Zeta Aquarii
    [0.18, -0.56, 3.8],  // 2: Pi Aquarii
    [0.24, -0.34, 4.0],  // 3: Eta Aquarii
    [-0.38, -0.32, 4.6], // 4: Sadalmelik (alpha)
    [-0.56, -0.06, 4.4], // 5: Sadalsuud (beta)
    [0.04, -0.20, 3.6],  // 6: Stream start
    [-0.12, 0.04, 3.9],  // 7: Ancha (theta)
    [0.14, 0.14, 3.7],   // 8: Lambda Aquarii
    [-0.02, 0.34, 4.1],  // 9: Phi Aquarii
    [0.22, 0.42, 3.8],   // 10: Skat (delta)
    [-0.18, 0.54, 3.5],  // 11: Tau Aquarii
    [0.06, 0.64, 4.3],   // 12: Psi stream tip
];
const AQ_CONSTELLATION_EDGES = [
    [0, 1], [1, 2], [1, 3], [0, 4], [4, 5],
    [1, 6], [6, 7], [6, 8], [7, 9], [8, 9], [9, 10], [9, 11], [10, 12], [11, 12],
];

const AQ_GLYPH_CHARS = ['\u2248', '\u2726', '\u2727', '\u2609', '\u223F', '\u2301', '\u25C7', '\u2734'];
const AQ_PARTICLE_COLORS = ['#8B6BFF', '#FFE9A8', '#7FE7FF', '#5CFFC9'];
const AQ_SHARD_COLORS = ['#E8FBFF', '#7FE7FF', '#8B6BFF', '#FFE9A8'];

let _aqSpriteCache = null;
let _aqSpriteBakeStage = 0;
let _aqAmphoraImg = null;
let _aqAmphoraImgReady = false;
let _aqAmphoraImgFailed = false;
let _aqAstrolabeImg = null;
let _aqAstrolabeImgReady = false;
let _aqAstrolabeImgFailed = false;
let _aqNebulaImg = null;
let _aqNebulaImgReady = false;
let _aqNebulaImgFailed = false;
let _aqLastFxClock = 0;

// I track lightweight ship and vessel animation pulses without allocating objects.
let _aqFlipAnimMs = 0;
let _aqFlipAnimPole = -1;
let _aqSurgeAnimMs = 0;
let _aqSurgeAnimExpired = false;
let _aqExtendFlashMs = 0;
// motes flying from a kill or Break into the little jar beside the ship, and the smoothed fill the jar shows
const _aqChargeMotes = [];
let _aqMeterFlashAt = -9999;
let _aqMeterShown = 0;
let _aqBonusPourFlashMs = 0;
let _aqMouthGulpMs = 0;
let _aqShatterNebulaMs = 0;
let _aqShatterNebulaX = 0;
let _aqShatterNebulaY = 0;
let _aqCrackLeakTimer = 0;

// I preallocate all fixed VFX pools so active frames never allocate.
const _aqParticles = [];
for (let i = 0; i < 320; i++) {
    _aqParticles.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0,
        size: 3, colorIdx: 0, shape: 0, rot: 0, vrot: 0, drag: 0.996,
    });
}
let _aqParticleCursor = 0;

const _aqBolts = [];
for (let i = 0; i < 28; i++) {
    _aqBolts.push({
        active: false, x1: 0, y1: 0, x2: 0, y2: 0, age: 0, life: 0,
        kind: 0, pole: -1, seed: i, bend: 0,
    });
}
let _aqBoltCursor = 0;

const _aqBursts = [];
for (let i = 0; i < 24; i++) {
    _aqBursts.push({
        active: false, x: 0, y: 0, r0: 8, r1: 60, age: 0, life: 0,
        kind: 0, pole: 0, rot: 0,
    });
}
let _aqBurstCursor = 0;

const _aqPuddles = [];
for (let i = 0; i < 8; i++) {
    _aqPuddles.push({
        active: false, x: 0, y: 0, r: 120, age: 0, life: 0, pole: -1, seed: i,
    });
}
let _aqPuddleCursor = 0;

const _aqSiphons = [];
for (let i = 0; i < 20; i++) {
    _aqSiphons.push({
        active: false, x1: 0, y1: 0, x2: 0, y2: 0, cx: 0, cy: 0,
        age: 0, life: 0, kind: 0,
    });
}
let _aqSiphonCursor = 0;

const _aqScorches = [];
for (let i = 0; i < 12; i++) {
    _aqScorches.push({
        active: false, x1: 0, y1: 0, x2: 0, y2: 0, age: 0, life: 0, seed: i,
    });
}
let _aqScorchCursor = 0;

const _aqShards = [];
for (let i = 0; i < 48; i++) {
    _aqShards.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0,
        size: 8, age: 0, life: 0, tint: 0, aspect: 0.5,
    });
}

const _aqFinaleStrikes = [];
for (let i = 0; i < 10; i++) {
    _aqFinaleStrikes.push({
        active: false, x: 0, y: 0, age: 0, life: 0, seed: i,
    });
}
let _aqFinaleCursor = 0;

if (typeof window !== 'undefined') {
    window._aqPerf = {
        updateMs: new Float64Array(240),
        drawMs: new Float64Array(240),
        updateIdx: 0,
        drawIdx: 0,
        updateCount: 0,
        drawCount: 0,
    };
}

function _aqRecordPerf(kind, ms) {
    if (typeof window === 'undefined' || !window._aqPerfOn || !window._aqPerf) return;
    const p = window._aqPerf;
    if (kind === 'update') {
        p.updateMs[p.updateIdx] = ms;
        p.updateIdx = (p.updateIdx + 1) % 240;
        if (p.updateCount < 240) p.updateCount++;
    } else {
        p.drawMs[p.drawIdx] = ms;
        p.drawIdx = (p.drawIdx + 1) % 240;
        if (p.drawCount < 240) p.drawCount++;
    }
}

function _aqNow() {
    if (typeof _fxNow === 'function') return _fxNow();
    if (typeof _aqState !== 'undefined' && _aqState) return _aqState.clock;
    return 0;
}

function _aqNoise(n) {
    if (typeof _sgNoise === 'function') return _sgNoise(n);
    const v = Math.sin(n * 12.9898) * 43758.5453;
    return v - Math.floor(v);
}

function _aqGfxTier() {
    let lv = (typeof window !== 'undefined' && typeof window._gfxLevel === 'number')
        ? window._gfxLevel
        : (typeof _gfxLevel === 'number' ? _gfxLevel : 0);
    if (typeof _mobPerf !== 'undefined' && _mobPerf && lv < 2) lv = 2;
    return Math.max(0, Math.min(4, lv | 0));
}

function _aqFxOpt(key) {
    if (typeof window === 'undefined' || !window._fxOpts) return true;
    return window._fxOpts[key] !== false;
}

function _aqReducedMotion() {
    return typeof window !== 'undefined' && !!window._fxOpts && window._fxOpts.reducedMotion === true;
}

function _aqBright() {
    if (typeof window !== 'undefined' && Number.isFinite(window._fxBrightMul)) {
        return Math.max(0.2, Math.min(2, window._fxBrightMul));
    }
    return 1;
}

function _aqFlashMul() {
    if (_aqReducedMotion() || !_aqFxOpt('screenFlash')) return 0;
    if (typeof window !== 'undefined' && window._fxOpts && Number.isFinite(window._fxOpts.flashIntensity)) {
        return Math.max(0, Math.min(1, window._fxOpts.flashIntensity / 100));
    }
    return 1;
}

function _aqResetVfx() {
    _aqLastFxClock = 0;
    _aqParticleCursor = 0;
    _aqBoltCursor = 0;
    _aqBurstCursor = 0;
    _aqPuddleCursor = 0;
    _aqSiphonCursor = 0;
    _aqScorchCursor = 0;
    _aqFinaleCursor = 0;
    _aqFlipAnimMs = 0;
    _aqSurgeAnimMs = 0;
    _aqSurgeAnimExpired = false;
    _aqExtendFlashMs = 0;
    _aqChargeMotes.length = 0;
    _aqMeterShown = 0;
    _aqBonusPourFlashMs = 0;
    _aqMouthGulpMs = 0;
    _aqShatterNebulaMs = 0;
    _aqCrackLeakTimer = 0;
    for (let i = 0; i < _aqParticles.length; i++) _aqParticles[i].active = false;
    for (let i = 0; i < _aqBolts.length; i++) _aqBolts[i].active = false;
    for (let i = 0; i < _aqBursts.length; i++) _aqBursts[i].active = false;
    for (let i = 0; i < _aqPuddles.length; i++) _aqPuddles[i].active = false;
    for (let i = 0; i < _aqSiphons.length; i++) _aqSiphons[i].active = false;
    for (let i = 0; i < _aqScorches.length; i++) _aqScorches[i].active = false;
    for (let i = 0; i < _aqShards.length; i++) _aqShards[i].active = false;
    for (let i = 0; i < _aqFinaleStrikes.length; i++) _aqFinaleStrikes[i].active = false;
}
if (typeof _registerFxPoolReset === 'function') _registerFxPoolReset(_aqResetVfx);

function _aqLoadImages() {
    if (typeof Image === 'undefined') return;
    if (!_aqAmphoraImg && !_aqAmphoraImgFailed) {
        const img = new Image();
        img.onload = function () { _aqAmphoraImgReady = true; };
        img.onerror = function () { _aqAmphoraImgFailed = true; };
        img.src = 'assets/images/game/effects/aquarius-amphora.webp';
        _aqAmphoraImg = img;
    }
    if (!_aqAstrolabeImg && !_aqAstrolabeImgFailed) {
        const img = new Image();
        img.onload = function () { _aqAstrolabeImgReady = true; };
        img.onerror = function () { _aqAstrolabeImgFailed = true; };
        img.src = 'assets/images/game/effects/aquarius-astrolabe.webp';
        _aqAstrolabeImg = img;
    }
    if (!_aqNebulaImg && !_aqNebulaImgFailed) {
        const img = new Image();
        img.onload = function () { _aqNebulaImgReady = true; };
        img.onerror = function () { _aqNebulaImgFailed = true; };
        img.src = 'assets/images/game/effects/aquarius-nebula.webp';
        _aqNebulaImg = img;
    }
}

function _aqBake(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) paint(g, w, h);
    return c;
}

function _aqPaintZigzagWave(g, x0, y0, width, amp, waves) {
    const step = width / (waves * 2);
    g.beginPath();
    g.moveTo(x0, y0);
    for (let i = 1; i <= waves * 2; i++) {
        g.lineTo(x0 + i * step, y0 + (i % 2 === 1 ? -amp : amp));
    }
    g.stroke();
}

// I paint the fallback crystal amphora with facets, silver filigree, and jewel inlays.
function _aqPaintProceduralAmphora(g, w, h) {
    g.save();
    g.translate(w * 0.5, h * 0.5);
    const s = w / 256;
    g.scale(s, s);

    // Sculpted silver handles with twin specular highlights.
    g.lineCap = 'round';
    for (let d = -1; d <= 1; d += 2) {
        g.strokeStyle = '#6FA4D8';
        g.lineWidth = 8.5;
        g.beginPath();
        g.moveTo(d * 25, -75);
        g.bezierCurveTo(d * 76, -92, d * 78, -20, d * 50, -4);
        g.stroke();
        g.strokeStyle = '#EBF8FF';
        g.lineWidth = 2.6;
        g.stroke();
        // Handle gem clasp.
        g.fillStyle = '#7FE7FF';
        g.beginPath();
        g.moveTo(d * 60, -52);
        g.lineTo(d * 66, -45);
        g.lineTo(d * 60, -38);
        g.lineTo(d * 54, -45);
        g.closePath();
        g.fill();
    }

    // Translucent faceted crystal vessel body.
    const bodyGrad = g.createLinearGradient(-58, -50, 58, 70);
    bodyGrad.addColorStop(0, 'rgba(127,231,255,0.48)');
    bodyGrad.addColorStop(0.24, 'rgba(220,248,255,0.18)');
    bodyGrad.addColorStop(0.55, 'rgba(55,138,221,0.28)');
    bodyGrad.addColorStop(0.82, 'rgba(139,107,255,0.22)');
    bodyGrad.addColorStop(1, 'rgba(195,242,255,0.52)');

    g.beginPath();
    g.moveTo(-27, -98);
    g.quadraticCurveTo(-20, -80, -22, -56);
    g.bezierCurveTo(-58, -32, -62, 28, -30, 82);
    g.lineTo(-22, 95);
    g.lineTo(22, 95);
    g.lineTo(30, 82);
    g.bezierCurveTo(62, 28, 58, -32, 22, -56);
    g.quadraticCurveTo(20, -80, 27, -98);
    g.closePath();
    g.fillStyle = bodyGrad;
    g.fill();
    g.strokeStyle = '#B8E8FF';
    g.lineWidth = 3.2;
    g.stroke();

    // Inner vertical crystal facet ribs.
    g.strokeStyle = 'rgba(220,248,255,0.34)';
    g.lineWidth = 1.6;
    for (let f = -1; f <= 1; f += 2) {
        g.beginPath();
        g.moveTo(f * 14, -54);
        g.bezierCurveTo(f * 32, -16, f * 30, 34, f * 12, 82);
        g.stroke();
    }

    // Platinum mouth rim and pedestal foot.
    const rimGrad = g.createLinearGradient(-34, -104, 34, -92);
    rimGrad.addColorStop(0, '#4E84B8');
    rimGrad.addColorStop(0.5, '#F0FAFF');
    rimGrad.addColorStop(1, '#4476A8');
    g.fillStyle = rimGrad;
    g.beginPath();
    g.ellipse(0, -98, 33, 8.5, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#D6F3FF';
    g.lineWidth = 1.8;
    g.stroke();

    // Glowing aqua starlight inside the open mouth.
    g.fillStyle = 'rgba(127,231,255,0.75)';
    g.beginPath();
    g.ellipse(0, -98, 22, 4.5, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = rimGrad;
    g.beginPath();
    g.ellipse(0, 96, 29, 7.5, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#D6F3FF';
    g.stroke();

    // Silver collar band and double Aquarius wave filigree.
    g.strokeStyle = '#E4F7FF';
    g.lineWidth = 2.5;
    _aqPaintZigzagWave(g, -47, -25, 94, 6, 4);
    _aqPaintZigzagWave(g, -49, -12, 98, 6, 4);

    // Center diamond sapphire jewel inlay.
    g.fillStyle = '#378ADD';
    g.beginPath();
    g.moveTo(0, -48); g.lineTo(10, -37); g.lineTo(0, -26); g.lineTo(-10, -37);
    g.closePath();
    g.fill();
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 1.4;
    g.stroke();

    // Specular glass streak and star glints.
    g.strokeStyle = 'rgba(255,255,255,0.72)';
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(-36, -34);
    g.quadraticCurveTo(-46, 8, -28, 56);
    g.stroke();

    g.fillStyle = '#FFFFFF';
    const stars = [[-16, 16, 4.5], [18, 28, 3.8], [0, 52, 4.2]];
    for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        g.beginPath();
        g.moveTo(st[0], st[1] - st[2]); g.lineTo(st[0] + 1.5, st[1] - 1.5);
        g.lineTo(st[0] + st[2], st[1]); g.lineTo(st[0] + 1.5, st[1] + 1.5);
        g.lineTo(st[0], st[1] + st[2]); g.lineTo(st[0] - 1.5, st[1] + 1.5);
        g.lineTo(st[0] - st[2], st[1]); g.lineTo(st[0] - 1.5, st[1] - 1.5);
        g.closePath();
        g.fill();
    }
    g.restore();
}

function _aqPaintRadialGlow(g, w, h, inner, mid, outer) {
    const cx = w * 0.5;
    const gr = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
    gr.addColorStop(0, inner);
    gr.addColorStop(0.38, mid);
    gr.addColorStop(1, outer);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
}

function _aqPaintStar4(g, w, h, coreCol, haloCol) {
    const cx = w * 0.5;
    const gr = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
    gr.addColorStop(0, coreCol);
    gr.addColorStop(0.32, haloCol);
    gr.addColorStop(1, 'rgba(55,138,221,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.moveTo(cx, 2); g.lineTo(cx + w * 0.08, cx - w * 0.08);
    g.lineTo(w - 2, cx); g.lineTo(cx + w * 0.08, cx + w * 0.08);
    g.lineTo(cx, h - 2); g.lineTo(cx - w * 0.08, cx + w * 0.08);
    g.lineTo(2, cx); g.lineTo(cx - w * 0.08, cx - w * 0.08);
    g.closePath();
    g.fill();
}

function _aqPaintDroplet(g, w, h) {
    const cx = w * 0.5;
    const gr = g.createLinearGradient(cx, 2, cx, h - 2);
    gr.addColorStop(0, '#FFFFFF');
    gr.addColorStop(0.45, '#7FE7FF');
    gr.addColorStop(1, 'rgba(55,138,221,0.18)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx, 2);
    g.bezierCurveTo(w - 3, h * 0.42, w - 4, h * 0.85, cx, h - 2);
    g.bezierCurveTo(4, h * 0.85, 3, h * 0.42, cx, 2);
    g.closePath();
    g.fill();
}

function _aqPaintShardSprite(g, w, h) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    g.fillStyle = '#E8FCFF';
    g.beginPath();
    g.moveTo(cx, 2);
    g.lineTo(w - 3, cy);
    g.lineTo(cx, h - 2);
    g.lineTo(3, cy);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(127,231,255,0.65)';
    g.beginPath();
    g.moveTo(cx, 2);
    g.lineTo(w - 3, cy);
    g.lineTo(cx, cy);
    g.closePath();
    g.fill();
}

// I paint distinct bullet shells: concave violet star-shard for (-) and radiant gold hex for (+).
function _aqPaintBulletShell(g, w, h, isNeg) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    _aqPaintRadialGlow(
        g, w, h,
        '#FFFFFF',
        isNeg ? 'rgba(139,107,255,0.58)' : 'rgba(255,233,168,0.62)',
        isNeg ? 'rgba(139,107,255,0)' : 'rgba(255,184,77,0)'
    );
    g.save();
    g.translate(cx, cy);
    if (isNeg) {
        // Concave 4-point moon-frost crystal shell.
        g.strokeStyle = '#C9B8FF';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(0, -cx * 0.78);
        g.quadraticCurveTo(cx * 0.14, -cy * 0.14, cx * 0.72, 0);
        g.quadraticCurveTo(cx * 0.14, cy * 0.14, 0, cy * 0.78);
        g.quadraticCurveTo(-cx * 0.14, cy * 0.14, -cx * 0.72, 0);
        g.quadraticCurveTo(-cx * 0.14, -cy * 0.14, 0, -cy * 0.78);
        g.closePath();
        g.fillStyle = 'rgba(139,107,255,0.42)';
        g.fill();
        g.stroke();
    } else {
        // Radiant gold hexagonal solar-halo shell.
        g.strokeStyle = '#FFE9A8';
        g.lineWidth = 2.2;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 - Math.PI * 0.5;
            const px = Math.cos(a) * cx * 0.62;
            const py = Math.sin(a) * cy * 0.62;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
        }
        g.closePath();
        g.fillStyle = 'rgba(255,220,120,0.36)';
        g.fill();
        g.stroke();
        // Radiant outer crown ticks.
        g.strokeStyle = '#FFFFFF';
        g.lineWidth = 1.4;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 - Math.PI * 0.5;
            g.moveTo(Math.cos(a) * cx * 0.64, Math.sin(a) * cy * 0.64);
            g.lineTo(Math.cos(a) * cx * 0.84, Math.sin(a) * cy * 0.84);
        }
        g.stroke();
    }
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.arc(0, 0, cx * 0.22, 0, Math.PI * 2);
    g.fill();
    g.restore();
}

// I paint distinct enemy polarity runes: violet diamond-chevron (-) and gold hex-sunburst (+).
function _aqPaintMarkRune(g, w, h, isNeg) {
    const cx = w * 0.5;
    const r = cx - 10;
    g.save();
    g.translate(cx, cx);
    g.strokeStyle = isNeg ? '#9D7FFF' : '#FFE9A8';
    g.lineWidth = 2.4;
    if (isNeg) {
        // Concave diamond rune with 4 crescent barbs.
        g.beginPath();
        g.moveTo(0, -r);
        g.quadraticCurveTo(r * 0.28, -r * 0.28, r, 0);
        g.quadraticCurveTo(r * 0.28, r * 0.28, 0, r);
        g.quadraticCurveTo(-r * 0.28, r * 0.28, -r, 0);
        g.quadraticCurveTo(-r * 0.28, -r * 0.28, 0, -r);
        g.closePath();
        g.stroke();
        g.strokeStyle = 'rgba(127,231,255,0.75)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(0, 0, r * 0.62, 0, Math.PI * 2);
        g.stroke();
        // Center minus bar.
        g.strokeStyle = '#FFFFFF';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(-r * 0.26, 0);
        g.lineTo(r * 0.26, 0);
        g.stroke();
    } else {
        // Hexagonal solar sunburst rune with 6 corner jewels.
        g.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 - Math.PI * 0.5;
            const px = Math.cos(a) * r * 0.88;
            const py = Math.sin(a) * r * 0.88;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
        g.fillStyle = '#FFF6D6';
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 - Math.PI * 0.5;
            g.beginPath();
            g.arc(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, 2.8, 0, Math.PI * 2);
            g.fill();
        }
        // Center plus cross.
        g.strokeStyle = '#FFFFFF';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(-r * 0.24, 0); g.lineTo(r * 0.24, 0);
        g.moveTo(0, -r * 0.24); g.lineTo(0, r * 0.24);
        g.stroke();
    }
    g.restore();
}

function _aqPaintArmillary(g, w, h, color, accent) {
    const cx = w * 0.5;
    const r = cx - 10;
    g.save();
    g.translate(cx, cx);
    g.strokeStyle = color;
    g.lineWidth = 3.2;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = accent;
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#FFFFFF';
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
        g.lineTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
        g.stroke();
        if (i % 4 === 0) {
            g.beginPath();
            g.arc(Math.cos(a) * r, Math.sin(a) * r, 3.2, 0, Math.PI * 2);
            g.fill();
        }
    }
    g.restore();
}

function _aqPaintAstrolabeFallback(g, w, h) {
    const cx = w * 0.5;
    const r = cx - 16;
    g.save();
    g.translate(cx, cx);
    g.strokeStyle = 'rgba(180,232,255,0.85)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(127,231,255,0.65)';
    g.lineWidth = 1.8;
    g.beginPath(); g.arc(0, 0, r * 0.86, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(55,138,221,0.55)';
    g.lineWidth = 1.4;
    g.beginPath(); g.arc(0, 0, r * 0.72, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.save();
        g.rotate(a);
        g.fillStyle = '#7FE7FF';
        g.beginPath();
        g.moveTo(0, -r - 8); g.lineTo(6, -r + 4); g.lineTo(0, -r + 16); g.lineTo(-6, -r + 4);
        g.closePath();
        g.fill();
        g.restore();
    }
    g.strokeStyle = 'rgba(127,231,255,0.75)';
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i < AQ_CONSTELLATION_EDGES.length; i++) {
        const e = AQ_CONSTELLATION_EDGES[i];
        const s0 = AQ_CONSTELLATION_STARS[e[0]];
        const s1 = AQ_CONSTELLATION_STARS[e[1]];
        g.moveTo(s0[0] * r * 0.56, s0[1] * r * 0.56);
        g.lineTo(s1[0] * r * 0.56, s1[1] * r * 0.56);
    }
    g.stroke();
    g.restore();
}

function _aqPaintNebulaFallback(g, w, h) {
    const cx = w * 0.5;
    _aqPaintRadialGlow(g, w, h, 'rgba(210,250,255,0.82)', 'rgba(55,138,221,0.44)', 'rgba(14,24,58,0)');
    g.save();
    g.translate(cx, cx);
    g.globalCompositeOperation = 'lighter';
    const armCols = ['rgba(127,231,255,0.42)', 'rgba(92,255,201,0.34)', 'rgba(139,107,255,0.38)'];
    for (let arm = 0; arm < 6; arm++) {
        g.save();
        g.rotate((arm / 6) * Math.PI * 2);
        g.strokeStyle = armCols[arm % 3];
        g.lineWidth = 14;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(8, 0);
        g.bezierCurveTo(cx * 0.35, -cx * 0.25, cx * 0.65, cx * 0.25, cx * 0.82, -cx * 0.14);
        g.stroke();
        g.restore();
    }
    g.restore();
}

function _aqPaintZoneRing(g, w, h) {
    const cx = w * 0.5;
    const r = cx - 8;
    const fill = g.createRadialGradient(cx, cx, r * 0.15, cx, cx, r);
    fill.addColorStop(0, 'rgba(55,138,221,0.03)');
    fill.addColorStop(0.74, 'rgba(55,138,221,0.08)');
    fill.addColorStop(0.95, 'rgba(127,231,255,0.16)');
    fill.addColorStop(1, 'rgba(127,231,255,0)');
    g.fillStyle = fill;
    g.beginPath(); g.arc(cx, cx, r, 0, Math.PI * 2); g.fill();

    g.strokeStyle = 'rgba(127,231,255,0.68)';
    g.lineWidth = 2.6;
    g.beginPath(); g.arc(cx, cx, r - 2, 0, Math.PI * 2); g.stroke();

    g.strokeStyle = 'rgba(92,255,201,0.36)';
    g.lineWidth = 1.4;
    g.setLineDash([12, 10]);
    g.beginPath(); g.arc(cx, cx, r - 12, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);

    g.strokeStyle = 'rgba(210,245,255,0.58)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const inner = i % 3 === 0 ? r - 15 : r - 8;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * inner, cx + Math.sin(a) * inner);
        g.lineTo(cx + Math.cos(a) * (r - 2), cx + Math.sin(a) * (r - 2));
        g.stroke();
    }
}

function _aqPaintPuddleRipple(g, w, h) {
    const cx = w * 0.5;
    const r = cx - 6;
    const gr = g.createRadialGradient(cx, cx, r * 0.08, cx, cx, r);
    gr.addColorStop(0, 'rgba(127,231,255,0.34)');
    gr.addColorStop(0.55, 'rgba(55,138,221,0.22)');
    gr.addColorStop(0.86, 'rgba(92,255,201,0.26)');
    gr.addColorStop(1, 'rgba(55,138,221,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(cx, cx, r, 0, Math.PI * 2); g.fill();

    g.strokeStyle = 'rgba(210,250,255,0.65)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cx, r * 0.94, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(127,231,255,0.45)';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx, cx, r * 0.68, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cx, r * 0.42, 0, Math.PI * 2); g.stroke();
}

function _aqPaintCrater(g, w, h) {
    const cx = w * 0.5;
    const r = cx - 4;
    _aqPaintRadialGlow(g, w, h, 'rgba(255,255,255,0.75)', 'rgba(127,231,255,0.38)', 'rgba(55,138,221,0)');
    g.save();
    g.translate(cx, cx);
    g.strokeStyle = 'rgba(220,252,255,0.85)';
    g.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.22;
        const len = r * (0.62 + (i % 2) * 0.28);
        g.beginPath();
        g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        g.lineTo(Math.cos(a + 0.08) * len * 0.52, Math.sin(a + 0.08) * len * 0.52);
        g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        g.stroke();
    }
    g.restore();
}

function _aqPaintStarmapTile(g, w, h) {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(127,231,255,0.18)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, h * 0.5); g.lineTo(w, h * 0.5);
    g.moveTo(w * 0.5, 0); g.lineTo(w * 0.5, h);
    g.stroke();

    const pts = [[24, 30], [74, 22], [116, 62], [156, 36], [42, 118], [94, 134], [148, 146]];
    g.strokeStyle = 'rgba(127,231,255,0.28)';
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]);
    g.lineTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]);
    g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[5][0], pts[5][1]);
    g.lineTo(pts[4][0], pts[4][1]);
    g.moveTo(pts[5][0], pts[5][1]); g.lineTo(pts[6][0], pts[6][1]);
    g.stroke();

    for (let i = 0; i < pts.length; i++) {
        g.fillStyle = i % 2 === 0 ? '#E8FCFF' : '#8B6BFF';
        g.beginPath();
        g.arc(pts[i][0], pts[i][1], i % 3 === 0 ? 2.2 : 1.5, 0, Math.PI * 2);
        g.fill();
    }
}

function _aqPaintAuroraStrip(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(55,138,221,0.12)');
    gr.addColorStop(0.18, 'rgba(92,255,201,0.88)');
    gr.addColorStop(0.40, 'rgba(127,231,255,0.82)');
    gr.addColorStop(0.64, 'rgba(139,107,255,0.86)');
    gr.addColorStop(0.84, 'rgba(255,127,212,0.72)');
    gr.addColorStop(1, 'rgba(55,138,221,0.12)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
}

function _aqPaintAqGlyph(g, w, h) {
    g.strokeStyle = '#7FE7FF';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    _aqPaintZigzagWave(g, 18, h * 0.40, w - 36, 12, 3);
    g.strokeStyle = '#5CFFC9';
    _aqPaintZigzagWave(g, 18, h * 0.62, w - 36, 12, 3);
}

function _aqPaintMatrixOrb(g, w, h, isNeg) {
    const cx = w * 0.5;
    _aqPaintRadialGlow(
        g, w, h,
        '#FFFFFF',
        isNeg ? 'rgba(139,107,255,0.75)' : 'rgba(255,233,168,0.78)',
        isNeg ? 'rgba(55,138,221,0)' : 'rgba(255,184,77,0)'
    );
    g.save();
    g.translate(cx, cx);
    g.strokeStyle = isNeg ? '#D6C6FF' : '#FFF4C8';
    g.lineWidth = 1.8;
    if (isNeg) {
        g.beginPath();
        g.moveTo(0, -14); g.lineTo(14, 0); g.lineTo(0, 14); g.lineTo(-14, 0);
        g.closePath();
        g.stroke();
    } else {
        g.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const px = Math.cos(a) * 13;
            const py = Math.sin(a) * 13;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
    }
    g.restore();
}

// I bake sprite sheets in staggered stages so the first summon never hitches.
function _aqSprites(stageNeed) {
    if (typeof document === 'undefined') return null;
    _aqLoadImages();
    if (!_aqSpriteCache) {
        _aqSpriteCache = {
            glowNeg: _aqBake(64, 64, function (g, w, h) { _aqPaintRadialGlow(g, w, h, 'rgba(225,212,255,0.92)', 'rgba(139,107,255,0.44)', 'rgba(139,107,255,0)'); }),
            glowPos: _aqBake(64, 64, function (g, w, h) { _aqPaintRadialGlow(g, w, h, 'rgba(255,250,232,0.94)', 'rgba(255,233,168,0.48)', 'rgba(255,184,77,0)'); }),
            glowBlue: _aqBake(96, 96, function (g, w, h) { _aqPaintRadialGlow(g, w, h, 'rgba(180,242,255,0.88)', 'rgba(55,138,221,0.40)', 'rgba(55,138,221,0)'); }),
            glowMint: _aqBake(64, 64, function (g, w, h) { _aqPaintRadialGlow(g, w, h, 'rgba(225,255,244,0.90)', 'rgba(92,255,201,0.44)', 'rgba(92,255,201,0)'); }),
            bulletNeg: _aqBake(40, 40, function (g, w, h) { _aqPaintBulletShell(g, w, h, true); }),
            bulletPos: _aqBake(40, 40, function (g, w, h) { _aqPaintBulletShell(g, w, h, false); }),
            markNeg: _aqBake(84, 84, function (g, w, h) { _aqPaintMarkRune(g, w, h, true); }),
            markPos: _aqBake(84, 84, function (g, w, h) { _aqPaintMarkRune(g, w, h, false); }),
            starDot: _aqBake(36, 36, function (g, w, h) { _aqPaintStar4(g, w, h, '#FFFFFF', 'rgba(127,231,255,0.72)'); }),
            starNeg: _aqBake(32, 32, function (g, w, h) { _aqPaintStar4(g, w, h, '#FFFFFF', 'rgba(139,107,255,0.75)'); }),
            starPos: _aqBake(32, 32, function (g, w, h) { _aqPaintStar4(g, w, h, '#FFFFFF', 'rgba(255,233,168,0.78)'); }),
            starMint: _aqBake(32, 32, function (g, w, h) { _aqPaintStar4(g, w, h, '#FFFFFF', 'rgba(92,255,201,0.78)'); }),
            droplet: _aqBake(18, 28, _aqPaintDroplet),
            shard: _aqBake(20, 28, _aqPaintShardSprite),
        };
        _aqSpriteBakeStage = 1;
    }

    const want = typeof stageNeed === 'number' ? stageNeed : _aqSpriteBakeStage;
    if (_aqSpriteBakeStage <= 1 && want >= 1) {
        _aqSpriteCache.amphoraFallback = _aqBake(256, 256, _aqPaintProceduralAmphora);
        _aqSpriteCache.armillaryNeg = _aqBake(160, 160, function (g, w, h) { _aqPaintArmillary(g, w, h, '#8B6BFF', '#7FE7FF'); });
        _aqSpriteCache.armillaryPos = _aqBake(160, 160, function (g, w, h) { _aqPaintArmillary(g, w, h, '#FFE9A8', '#7FE7FF'); });
        _aqSpriteCache.aqGlyph = _aqBake(128, 128, _aqPaintAqGlyph);
        _aqSpriteBakeStage = 2;
    }
    if (_aqSpriteBakeStage <= 2 && want >= 2) {
        _aqSpriteCache.zoneRing = _aqBake(320, 320, _aqPaintZoneRing);
        _aqSpriteCache.puddleRipple = _aqBake(240, 240, _aqPaintPuddleRipple);
        _aqSpriteCache.crater = _aqBake(128, 128, _aqPaintCrater);
        _aqSpriteCache.astrolabeFallback = _aqBake(256, 256, _aqPaintAstrolabeFallback);
        _aqSpriteCache.nebulaFallback = _aqBake(256, 256, _aqPaintNebulaFallback);
        _aqSpriteBakeStage = 3;
    }
    if (_aqSpriteBakeStage <= 3 && want >= 3) {
        _aqSpriteCache.starmapTile = _aqBake(180, 180, _aqPaintStarmapTile);
        _aqSpriteCache.auroraStrip = _aqBake(512, 24, _aqPaintAuroraStrip);
        _aqSpriteCache.orbNeg = _aqBake(56, 56, function (g, w, h) { _aqPaintMatrixOrb(g, w, h, true); });
        _aqSpriteCache.orbPos = _aqBake(56, 56, function (g, w, h) { _aqPaintMatrixOrb(g, w, h, false); });
        _aqSpriteCache.glowPink = _aqBake(64, 64, function (g, w, h) { _aqPaintRadialGlow(g, w, h, 'rgba(255,215,245,0.88)', 'rgba(255,127,212,0.42)', 'rgba(255,127,212,0)'); });
        _aqSpriteBakeStage = 4;
    }
    return _aqSpriteCache;
}

function _aqWarmOneStage() {
    if (!_aqSpriteCache) {
        _aqSprites(0);
    } else if (_aqSpriteBakeStage < 4) {
        _aqSprites(_aqSpriteBakeStage);
    }
}

// Pool emitters (fixed ring buffers, zero allocations).
function _aqSpawnParticle(x, y, vx, vy, life, size, colorIdx, shape, vrot, drag) {
    if (!_aqFxOpt('particles')) return;
    const cap = AQ_GFX_MAX_PARTICLES[_aqGfxTier()];
    if (cap <= 0) return;
    const p = _aqParticles[_aqParticleCursor % cap];
    _aqParticleCursor = (_aqParticleCursor + 1) % cap;
    p.active = true;
    p.x = x; p.y = y;
    p.vx = vx; p.vy = vy;
    p.age = 0; p.life = life;
    p.size = size;
    p.colorIdx = colorIdx & 3;
    p.shape = typeof shape === 'number' ? (shape & 3) : 3;
    p.rot = _aqNoise(x * 0.13 + y * 0.07 + _aqParticleCursor) * Math.PI * 2;
    p.vrot = typeof vrot === 'number' ? vrot : 0;
    p.drag = typeof drag === 'number' ? drag : 0.996;
}

function _aqSpawnBolt(x1, y1, x2, y2, life, kind, pole, bend) {
    const cap = AQ_GFX_MAX_BOLTS[_aqGfxTier()];
    if (cap <= 0) return;
    const b = _aqBolts[_aqBoltCursor % cap];
    _aqBoltCursor = (_aqBoltCursor + 1) % cap;
    b.active = true;
    b.x1 = x1; b.y1 = y1;
    b.x2 = x2; b.y2 = y2;
    b.age = 0; b.life = life;
    b.kind = kind;
    b.pole = pole;
    b.seed = (_aqBoltCursor * 37 + Math.floor(x1 + y2)) & 1023;
    b.bend = typeof bend === 'number' ? bend : 0;
}

function _aqSpawnBurst(x, y, r0, r1, life, kind, pole) {
    if (!_aqFxOpt('explosions') && kind !== 2 && kind !== 4 && kind !== 5) return;
    const b = _aqBursts[_aqBurstCursor % _aqBursts.length];
    _aqBurstCursor = (_aqBurstCursor + 1) % _aqBursts.length;
    b.active = true;
    b.x = x; b.y = y;
    b.r0 = r0; b.r1 = r1;
    b.age = 0; b.life = life;
    b.kind = kind;
    b.pole = pole;
    b.rot = _aqNoise(x * 0.11 + y * 0.17) * Math.PI * 2;
}

function _aqSpawnPuddle(x, y, r, life, pole) {
    const cap = AQ_GFX_MAX_PUDDLES[_aqGfxTier()];
    if (cap <= 0) return;
    const p = _aqPuddles[_aqPuddleCursor % cap];
    _aqPuddleCursor = (_aqPuddleCursor + 1) % cap;
    p.active = true;
    p.x = x; p.y = y;
    p.r = r;
    p.age = 0; p.life = life;
    p.pole = pole;
    p.seed = (_aqPuddleCursor * 53 + Math.floor(x + y)) & 511;
}

function _aqSpawnSiphon(x1, y1, x2, y2, life, kind) {
    const cap = AQ_GFX_MAX_SIPHONS[_aqGfxTier()];
    if (cap <= 0) return;
    const s = _aqSiphons[_aqSiphonCursor % cap];
    _aqSiphonCursor = (_aqSiphonCursor + 1) % cap;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const side = (_aqSiphonCursor % 2 === 0 ? 1 : -1) * (0.28 + _aqNoise(_aqSiphonCursor * 5.3) * 0.22);
    s.active = true;
    s.x1 = x1; s.y1 = y1;
    s.x2 = x2; s.y2 = y2;
    s.cx = (x1 + x2) * 0.5 - dy * side;
    s.cy = (y1 + y2) * 0.5 + dx * side;
    s.age = 0; s.life = life;
    s.kind = typeof kind === 'number' ? kind : 0;
}

function _aqSpawnScorch(x1, y1, x2, y2, life) {
    const cap = AQ_GFX_MAX_SCORCHES[_aqGfxTier()];
    if (cap <= 0) return;
    const sc = _aqScorches[_aqScorchCursor % cap];
    _aqScorchCursor = (_aqScorchCursor + 1) % cap;
    sc.active = true;
    sc.x1 = x1; sc.y1 = y1;
    sc.x2 = x2; sc.y2 = y2;
    sc.age = 0; sc.life = life;
    sc.seed = (_aqScorchCursor * 29 + Math.floor(x1 + y1)) & 511;
}

// Public VFX emitters invoked by js/skills/sigil-aquarius.js.
function _aqEmitPoleFlipVfx(x, y, pole) {
    _aqFlipAnimMs = 260;
    _aqFlipAnimPole = pole;
    _aqSpawnBurst(x, y, 10, 44, 240, 4, pole);
    const tier = _aqGfxTier();
    const count = tier === 0 ? 10 : (tier < 3 ? 6 : 3);
    const cIdx = pole < 0 ? 0 : 1;
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const spd = 0.14 + _aqNoise(i * 4.1 + x) * 0.10;
        _aqSpawnParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 250, 5, cIdx, i % 2 === 0 ? 0 : 2, 0.01);
    }
}

function _aqEmitSurgeVfx(x, y, stacks, expired) {
    _aqSurgeAnimMs = 340;
    _aqSurgeAnimExpired = !!expired;
    if (expired) {
        _aqSpawnBurst(x, y, 28, 8, 280, 6, 0);
        return;
    }
    const maxS = typeof AQ_SURGE_MAX_STACKS !== 'undefined' ? AQ_SURGE_MAX_STACKS : 10;
    const isMax = stacks >= maxS;
    _aqSpawnBurst(x, y, 12, isMax ? 68 : 42, isMax ? 380 : 240, isMax ? 1 : 0, 0);
    const tier = _aqGfxTier();
    const count = isMax ? (tier === 0 ? 16 : 8) : (tier < 2 ? 6 : 3);
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const spd = (isMax ? 0.22 : 0.13) + _aqNoise(i * 3.7) * 0.08;
        _aqSpawnParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 300, isMax ? 6.5 : 4.5, isMax ? 3 : 2, 0, 0.008);
    }
}

function _aqEmitMarkExpireVfx(x, y, pole) {
    _aqSpawnBurst(x, y, 24, 6, 220, 6, pole);
    if (_aqGfxTier() < 3) {
        const cIdx = pole < 0 ? 0 : 1;
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.4;
            _aqSpawnParticle(x, y, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 220, 4.5, cIdx, 0, 0.006);
        }
    }
}

function _aqEmitBreakVfx(x1, y1, x2, y2, isSingle) {
    const tier = _aqGfxTier();
    if (isSingle) {
        _aqSpawnBurst(x1, y1, 10, 68, 360, 3, -1);
        _aqSpawnBurst(x1, y1, 14, 52, 290, 0, 1);
        const count = tier === 0 ? 20 : (tier === 1 ? 12 : 6);
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2;
            const spd = 0.16 + _aqNoise(i * 5.7 + x1) * 0.22;
            _aqSpawnParticle(x1, y1, Math.cos(a) * spd, Math.sin(a) * spd, 340, 6 + (i % 3), i % 3, i % 3 === 0 ? 0 : (i % 3 === 1 ? 2 : 3), 0.012);
        }
        return;
    }
    _aqSpawnBolt(x1, y1, x2, y2, 340, 1, 0, 0);
    _aqSpawnScorch(x1, y1, x2, y2, 650);
    _aqSpawnBurst(x1, y1, 10, 62, 340, 3, -1);
    _aqSpawnBurst(x2, y2, 10, 62, 340, 3, 1);
    const count = tier === 0 ? 22 : (tier === 1 ? 14 : 7);
    for (let i = 0; i < count; i++) {
        const t = i / Math.max(1, count - 1);
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t;
        const a = _aqNoise(i * 7.3 + x1) * Math.PI * 2;
        const spd = 0.12 + _aqNoise(i * 3.1 + y2) * 0.20;
        _aqSpawnParticle(px, py, Math.cos(a) * spd, Math.sin(a) * spd, 330, 5.5 + (i % 3), i % 3, i % 3 === 0 ? 0 : 2, 0.014);
    }
}

function _aqEmitSummonStartVfx(x, y, radius) {
    _aqSprites(2);
    _aqSpawnBurst(x, y, 22, Math.min(140, radius * 0.45), 620, 5, 0);
    const tier = _aqGfxTier();
    const count = tier === 0 ? 18 : (tier < 3 ? 10 : 5);
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const dist = 70 + _aqNoise(i * 4.7) * 55;
        const sx = x + Math.cos(a) * dist;
        const sy = y + Math.sin(a) * dist;
        _aqSpawnParticle(sx, sy, -Math.cos(a) * 0.16, -Math.sin(a) * 0.16, 480, 6, i % 4, 0, 0.01, 0.99);
    }
}

function _aqEmitChargeVfx(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (_aqChargeMotes.length >= 14) _aqChargeMotes.shift();
    _aqChargeMotes.push({ x: x, y: y, t0: _aqNow(), side: Math.random() < 0.5 ? -1 : 1 });
}

function _aqEmitSummonBurstVfx(x, y, radius) {
    _aqSprites(2);
    _aqSpawnBurst(x, y, 26, radius, 540, 5, 0);
    _aqSpawnBurst(x, y, 16, radius * 0.65, 420, 1, 0);
    const tier = _aqGfxTier();
    const count = tier === 0 ? 28 : (tier === 1 ? 18 : 10);
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const spd = 0.22 + _aqNoise(i * 6.3) * 0.18;
        _aqSpawnParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 460, 6.5, i % 4, i % 2 === 0 ? 0 : 1, 0.01);
    }
}

function _aqEmitLashVfx(ax, ay, tx, ty, pole, idx) {
    const bend = ((idx & 1) === 0 ? 1 : -1) * (0.26 + _aqNoise((idx + 1) * 5.1 + tx) * 0.14);
    _aqSpawnBolt(ax, ay - 24, tx, ty, 220, 0, pole, bend);
    _aqSpawnBurst(tx, ty, 6, 30, 200, 0, pole);
    const tier = _aqGfxTier();
    const count = tier === 0 ? 8 : (tier < 3 ? 5 : 2);
    const cIdx = pole < 0 ? 0 : 1;
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + _aqNoise(i * 2.3 + tx);
        const spd = 0.12 + _aqNoise(i * 4.9 + ty) * 0.14;
        _aqSpawnParticle(tx, ty, Math.cos(a) * spd, Math.sin(a) * spd, 250, 5.5, i % 2 === 0 ? 2 : cIdx, 1, 0, 0.992);
    }
}

function _aqEmitPourVfx(tx, ty, radius, pole) {
    const r = radius || (typeof AQ_POUR_SPLASH_R !== 'undefined' ? AQ_POUR_SPLASH_R : 120);
    _aqSpawnPuddle(tx, ty, r, 920, pole);
    _aqSpawnBurst(tx, ty, 14, r, 460, 2, pole);
    const tier = _aqGfxTier();
    const count = tier === 0 ? 28 : (tier === 1 ? 18 : 9);
    const cIdx = pole < 0 ? 0 : 1;
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const spd = 0.16 + _aqNoise(i * 7.1 + tx) * 0.24;
        const shape = i % 3 === 0 ? 0 : 1;
        _aqSpawnParticle(tx, ty, Math.cos(a) * spd, Math.sin(a) * spd, 460, 6.5, i % 2 === 0 ? 2 : cIdx, shape, 0.008, 0.992);
    }
}

function _aqEmitPulseVfx(ax, ay, radius, pole) {
    _aqSpawnBurst(ax, ay, 18, radius, 520, 2, pole);
    if (_aqGfxTier() < 3) {
        _aqSpawnBurst(ax, ay, 12, radius * 0.82, 420, 0, 0);
    }
    const tier = _aqGfxTier();
    const count = tier === 0 ? 20 : (tier < 3 ? 12 : 6);
    const cIdx = pole < 0 ? 0 : 1;
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const spd = 0.28 + _aqNoise(i * 3.3) * 0.14;
        _aqSpawnParticle(ax, ay, Math.cos(a) * spd, Math.sin(a) * spd, 420, 6, i % 2 === 0 ? 2 : cIdx, 1, 0, 0.994);
    }
}

function _aqEmitCoilResonanceVfx(ax, ay, cx, cy) {
    _aqSpawnBolt(ax, ay, cx, cy, 340, 2, 0, 0.18);
    _aqSpawnBurst(cx, cy, 8, 44, 280, 1, 0);
    if (_aqGfxTier() < 3) {
        for (let i = 0; i < 6; i++) {
            const t = (i + 1) / 7;
            const px = ax + (cx - ax) * t;
            const py = ay + (cy - ay) * t;
            _aqSpawnParticle(px, py, (_aqNoise(i * 5.2) - 0.5) * 0.08, -0.06, 300, 5.5, 3, 0, 0.01);
        }
    }
}

function _aqEmitOrbSiphonVfx(ox, oy, ax, ay, kind, drunkCount) {
    const k = typeof kind === 'number' ? kind : 0;
    const mouthY = ay - 38;
    _aqSpawnSiphon(ox, oy, ax, mouthY, 340, k);
    _aqMouthGulpMs = 220;
    const tier = _aqGfxTier();
    if (tier < 3) {
        const cIdx = k === 1 ? 2 : (k === 2 ? 3 : 3);
        const dx = ax - ox;
        const dy = mouthY - oy;
        const inv = 1 / Math.max(1, Math.hypot(dx, dy));
        for (let i = 0; i < (tier === 0 ? 4 : 2); i++) {
            _aqSpawnParticle(
                ox + (_aqNoise(i * 3.7 + ox) - 0.5) * 14,
                oy + (_aqNoise(i * 6.1 + oy) - 0.5) * 14,
                dx * inv * 0.24, dy * inv * 0.24,
                300, 5, cIdx, k === 1 ? 1 : 0, 0.012
            );
        }
    }
    if (typeof drunkCount === 'number' && drunkCount > 0 && tier < 3) {
        _aqSpawnBurst(ax, mouthY, 4, 18, 170, 0, 0);
    }
}

function _aqEmitBonusPourReadyVfx(ax, ay, bonusPours, pole) {
    _aqBonusPourFlashMs = 520;
    _aqSpawnBurst(ax, ay - 36, 10, 64, 420, 1, pole);
    const tier = _aqGfxTier();
    const count = tier === 0 ? 14 : (tier < 3 ? 8 : 4);
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        _aqSpawnParticle(ax, ay - 36, Math.cos(a) * 0.18, Math.sin(a) * 0.18 - 0.05, 380, 6.5, 3, 0, 0.012);
    }
}

function _aqEmitExtendVfx(ax, ay, addedMs) {
    _aqExtendFlashMs = 460;
    if (_aqGfxTier() < 3 && addedMs > 0) {
        _aqSpawnBurst(ax, ay, 24, 78, 340, 0, 0);
    }
}

function _aqEmitCrackStartVfx(ax, ay) {
    _aqCrackLeakTimer = 0;
    _aqSpawnBurst(ax, ay, 14, 72, 380, 0, 0);
    const tier = _aqGfxTier();
    const count = tier === 0 ? 16 : (tier < 3 ? 10 : 5);
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        _aqSpawnParticle(ax, ay, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 380, 6, 2, i % 2 === 0 ? 2 : 1, 0.014);
    }
}

function _aqEmitShatterVfx(ax, ay) {
    _aqSprites(2);
    _aqShatterNebulaMs = 820;
    _aqShatterNebulaX = ax;
    _aqShatterNebulaY = ay;
    _aqSpawnBurst(ax, ay, 18, 220, 600, 5, 0);
    _aqSpawnBurst(ax, ay, 22, 165, 480, 1, 0);
    const tier = _aqGfxTier();
    const count = AQ_GFX_SHATTER_SHARDS[tier];
    for (let i = 0; i < count; i++) {
        const sh = _aqShards[i];
        const a = (i / Math.max(1, count)) * Math.PI * 2 + _aqNoise(i * 9.1) * 0.3;
        const spd = 0.18 + _aqNoise(i * 4.7) * 0.40;
        sh.active = true;
        sh.x = ax + Math.cos(a) * 14;
        sh.y = ay + Math.sin(a) * 14;
        sh.vx = Math.cos(a) * spd;
        sh.vy = Math.sin(a) * spd;
        sh.rot = a;
        sh.vrot = (_aqNoise(i * 3.1) - 0.5) * 0.028;
        sh.size = 7 + _aqNoise(i * 6.3) * 11;
        sh.aspect = 0.36 + _aqNoise(i * 2.9) * 0.32;
        sh.age = 0;
        sh.life = 560 + _aqNoise(i * 8.1) * 320;
        sh.tint = i % 4;
    }
    const pCount = tier === 0 ? 36 : (tier === 1 ? 22 : 10);
    for (let i = 0; i < pCount; i++) {
        const a = (i / pCount) * Math.PI * 2;
        const spd = 0.14 + _aqNoise(i * 5.9) * 0.32;
        _aqSpawnParticle(ax, ay, Math.cos(a) * spd, Math.sin(a) * spd, 560, 7, i % 4, i % 2 === 0 ? 0 : 1, 0.012);
    }
}

function _aqEmitFinaleStrikeVfx(tx, ty, idx) {
    const st = _aqFinaleStrikes[_aqFinaleCursor % _aqFinaleStrikes.length];
    _aqFinaleCursor = (_aqFinaleCursor + 1) % _aqFinaleStrikes.length;
    st.active = true;
    st.x = tx;
    st.y = ty;
    st.age = 0;
    st.life = 520;
    st.seed = (idx * 53 + Math.floor(tx + ty)) & 1023;
    _aqSpawnBurst(tx, ty, 12, 84, 560, 7, 0);
    _aqSpawnBurst(tx, ty, 8, 66, 360, 1, 0);
    const tier = _aqGfxTier();
    const count = tier === 0 ? 16 : (tier === 1 ? 10 : 5);
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const spd = 0.18 + _aqNoise(i * 3.7 + tx) * 0.24;
        _aqSpawnParticle(tx, ty, Math.cos(a) * spd, Math.sin(a) * spd, 420, 6.5, i % 4, i % 2 === 0 ? 0 : 2, 0.014);
    }
}

// Step all active pools using paused-safe _aqNow().
function _aqStepVfxPools(now) {
    if (_aqLastFxClock <= 0) {
        _aqLastFxClock = now;
        return;
    }
    const dt = now - _aqLastFxClock;
    _aqLastFxClock = now;
    if (!Number.isFinite(dt) || dt <= 0) return;
    const step = Math.min(dt, 80);

    if (_aqFlipAnimMs > 0) _aqFlipAnimMs = Math.max(0, _aqFlipAnimMs - step);
    if (_aqSurgeAnimMs > 0) _aqSurgeAnimMs = Math.max(0, _aqSurgeAnimMs - step);
    if (_aqExtendFlashMs > 0) _aqExtendFlashMs = Math.max(0, _aqExtendFlashMs - step);
    if (_aqBonusPourFlashMs > 0) _aqBonusPourFlashMs = Math.max(0, _aqBonusPourFlashMs - step);
    if (_aqMouthGulpMs > 0) _aqMouthGulpMs = Math.max(0, _aqMouthGulpMs - step);
    if (_aqShatterNebulaMs > 0) _aqShatterNebulaMs = Math.max(0, _aqShatterNebulaMs - step);

    // Leaking starlight droplets during cracking phase.
    if (typeof _aqState !== 'undefined' && _aqState && _aqState.amphora.phase === 'cracking') {
        _aqCrackLeakTimer += step;
        if (_aqCrackLeakTimer >= 55) {
            _aqCrackLeakTimer -= 55;
            const a = _aqState.amphora;
            const ang = _aqNoise(now * 0.017) * Math.PI * 2;
            _aqSpawnParticle(
                a.x + Math.cos(ang) * 18,
                a.y + Math.sin(ang) * 20,
                Math.cos(ang) * 0.09,
                0.12 + _aqNoise(now * 0.031) * 0.10,
                380, 5.5, 2, 1, 0, 0.996
            );
        }
    }

    for (let i = 0; i < _aqParticles.length; i++) {
        const p = _aqParticles[i];
        if (!p.active) continue;
        p.age += step;
        if (p.age >= p.life) { p.active = false; continue; }
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.rot += p.vrot * step;
    }
    for (let i = 0; i < _aqBolts.length; i++) {
        const b = _aqBolts[i];
        if (!b.active) continue;
        b.age += step;
        if (b.age >= b.life) b.active = false;
    }
    for (let i = 0; i < _aqBursts.length; i++) {
        const b = _aqBursts[i];
        if (!b.active) continue;
        b.age += step;
        if (b.age >= b.life) b.active = false;
    }
    for (let i = 0; i < _aqPuddles.length; i++) {
        const p = _aqPuddles[i];
        if (!p.active) continue;
        p.age += step;
        if (p.age >= p.life) p.active = false;
    }
    for (let i = 0; i < _aqSiphons.length; i++) {
        const s = _aqSiphons[i];
        if (!s.active) continue;
        s.age += step;
        if (s.age >= s.life) s.active = false;
    }
    for (let i = 0; i < _aqScorches.length; i++) {
        const sc = _aqScorches[i];
        if (!sc.active) continue;
        sc.age += step;
        if (sc.age >= sc.life) sc.active = false;
    }
    for (let i = 0; i < _aqShards.length; i++) {
        const sh = _aqShards[i];
        if (!sh.active) continue;
        sh.age += step;
        if (sh.age >= sh.life) { sh.active = false; continue; }
        sh.x += sh.vx * step;
        sh.y += sh.vy * step;
        sh.vx *= 0.993;
        sh.vy *= 0.993;
        sh.rot += sh.vrot * step;
    }
    for (let i = 0; i < _aqFinaleStrikes.length; i++) {
        const st = _aqFinaleStrikes[i];
        if (!st.active) continue;
        st.age += step;
        if (st.age >= st.life) st.active = false;
    }
}

function _aqInView(x, y, pad) {
    if (typeof canvas === 'undefined') return true;
    return x >= -pad && x <= canvas.width + pad && y >= -pad && y <= canvas.height + pad;
}

// I draw jagged lightning with twin-helix strands and deterministic forks, zero allocations.
function _aqDrawBoltSegment(c, x1, y1, x2, y2, segs, jitter, seed, outerCol, coreCol, width, dualStrand, branches) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const nx = -dy / len;
    const ny = dx / len;
    const jScale = _aqReducedMotion() ? 0.35 : 1;
    const jit = jitter * jScale;

    c.strokeStyle = outerCol;
    c.lineWidth = width * 2.5;
    c.beginPath();
    c.moveTo(x1, y1);
    for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const env = Math.sin(t * Math.PI);
        const off = (_aqNoise(seed + s * 13.7) - 0.5) * 2 * jit * env;
        c.lineTo(x1 + dx * t + nx * off, y1 + dy * t + ny * off);
    }
    c.lineTo(x2, y2);
    c.stroke();

    if (dualStrand) {
        c.strokeStyle = '#FFE9A8';
        c.lineWidth = width * 1.65;
        c.beginPath();
        c.moveTo(x1, y1);
        for (let s = 1; s < segs; s++) {
            const t = s / segs;
            const env = Math.sin(t * Math.PI);
            const off = Math.sin(t * Math.PI * 3 + seed) * jit * 0.72 * env;
            c.lineTo(x1 + dx * t + nx * off, y1 + dy * t + ny * off);
        }
        c.lineTo(x2, y2);
        c.stroke();
    }

    if (coreCol) {
        c.strokeStyle = coreCol;
        c.lineWidth = Math.max(1.2, width * 0.78);
        c.beginPath();
        c.moveTo(x1, y1);
        for (let s = 1; s < segs; s++) {
            const t = s / segs;
            const env = Math.sin(t * Math.PI);
            const off = (_aqNoise(seed + s * 13.7) - 0.5) * 2 * jit * 0.75 * env;
            c.lineTo(x1 + dx * t + nx * off, y1 + dy * t + ny * off);
        }
        c.lineTo(x2, y2);
        c.stroke();
    }

    if (branches > 0 && len > 36) {
        c.strokeStyle = '#7FE7FF';
        c.lineWidth = Math.max(1, width * 0.65);
        c.beginPath();
        for (let br = 0; br < branches; br++) {
            const t = 0.22 + (br + 0.5) * (0.56 / branches);
            const bx = x1 + dx * t;
            const by = y1 + dy * t;
            const side = (br % 2 === 0 ? 1 : -1);
            const bLen = Math.min(44, len * 0.24) * (0.7 + _aqNoise(seed + br * 9.3) * 0.5);
            const mx = bx + (dx / len) * bLen * 0.45 + nx * side * bLen * 0.45;
            const my = by + (dy / len) * bLen * 0.45 + ny * side * bLen * 0.45;
            const ex = bx + (dx / len) * bLen * 0.85 + nx * side * bLen * 0.82;
            const ey = by + (dy / len) * bLen * 0.85 + ny * side * bLen * 0.82;
            c.moveTo(bx, by);
            c.lineTo(mx, my);
            c.lineTo(ex, ey);
        }
        c.stroke();
    }
}

// I draw curved electric water-whip lashes arcing from the vessel to the target.
function _aqDrawWhipLash(c, b, segs, beat, tier) {
    const dx = b.x2 - b.x1;
    const dy = b.y2 - b.y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const nx = -dy / len;
    const ny = dx / len;
    const bendDist = len * (b.bend || 0.25);
    const cx = (b.x1 + b.x2) * 0.5 + nx * bendDist;
    const cy = (b.y1 + b.y2) * 0.5 + ny * bendDist;
    const poleCol = b.pole < 0 ? '#8B6BFF' : '#FFE9A8';
    const jScale = _aqReducedMotion() ? 0.25 : 1;

    // Outer translucent water-ribbon arc.
    c.strokeStyle = '#378ADD';
    c.lineWidth = 7.5;
    c.beginPath();
    c.moveTo(b.x1, b.y1);
    c.quadraticCurveTo(cx, cy, b.x2, b.y2);
    c.stroke();

    // Mid electric aqua-pole sheath along the curve.
    c.strokeStyle = poleCol;
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(b.x1, b.y1);
    for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const u = 1 - t;
        const qx = u * u * b.x1 + 2 * u * t * cx + t * t * b.x2;
        const qy = u * u * b.y1 + 2 * u * t * cy + t * t * b.y2;
        const j = (_aqNoise(b.seed + beat * 17 + s * 11.3) - 0.5) * 14 * Math.sin(t * Math.PI) * jScale;
        c.lineTo(qx + nx * j, qy + ny * j);
    }
    c.lineTo(b.x2, b.y2);
    c.stroke();

    if (tier < 3) {
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 1.6;
        c.stroke();
    }
}

// I draw undulating aurora ribbons between the amphora and Tesla Coils.
function _aqDrawAuroraRibbon(c, x1, y1, x2, y2, now, seed, tier) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = tier < 2 ? 10 : 6;
    const phase = now * (_aqReducedMotion() ? 0.002 : 0.0065) + seed;

    // Outer aurora mint wave.
    c.strokeStyle = '#5CFFC9';
    c.lineWidth = tier < 2 ? 6.5 : 4;
    c.beginPath();
    c.moveTo(x1, y1);
    for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const env = Math.sin(t * Math.PI);
        const w = Math.sin(t * Math.PI * 2.5 - phase) * 11 * env;
        c.lineTo(x1 + dx * t + nx * w, y1 + dy * t + ny * w);
    }
    c.lineTo(x2, y2);
    c.stroke();

    // Inner counter-phase aqua-violet ribbon.
    if (tier < 3) {
        c.strokeStyle = '#8B6BFF';
        c.lineWidth = 3.2;
        c.beginPath();
        c.moveTo(x1, y1);
        for (let s = 1; s < segs; s++) {
            const t = s / segs;
            const env = Math.sin(t * Math.PI);
            const w = Math.sin(t * Math.PI * 2.5 + phase * 1.2) * 8 * env;
            c.lineTo(x1 + dx * t + nx * w, y1 + dy * t + ny * w);
        }
        c.lineTo(x2, y2);
        c.stroke();
    }

    // Crisp starlight core thread.
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x1, y1);
    for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const env = Math.sin(t * Math.PI);
        const w = Math.sin(t * Math.PI * 2.5 - phase) * 5 * env;
        c.lineTo(x1 + dx * t + nx * w, y1 + dy * t + ny * w);
    }
    c.lineTo(x2, y2);
    c.stroke();
}

// 2. Enemy polarity marks: rotating distinct runes + readable remaining duration arc.
function _aqDrawEnemyMarks(c, S, now) {
    if (typeof enemies === 'undefined' || !S || typeof _aqState === 'undefined' || !_aqState) return;
    const tier = _aqGfxTier();
    const clock = _aqState.clock;
    const markDur = typeof AQ_MARK_DURATION_MS !== 'undefined' ? AQ_MARK_DURATION_MS : 5000;
    const spinRate = _aqReducedMotion() ? 0.0005 : 0.0018;
    const bright = Math.min(1.2, _aqBright());

    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || e.hp <= 0 || !e._aqPole || !e._aqPoleEnd || e._aqPoleEnd <= clock) continue;
        if (!_aqInView(e.x, e.y, 64)) continue;

        const isNeg = e._aqPole < 0;
        const remFrac = Math.max(0, Math.min(1, (e._aqPoleEnd - clock) / markDur));
        const r = Math.max(20, (e.size || 24) * 0.64);
        const urgentPulse = remFrac < 0.25 && !_aqReducedMotion()
            ? (0.65 + 0.35 * Math.sin(now * 0.028))
            : 1;

        c.save();
        c.translate(e.x, e.y);

        // Rotating rune hugging the enemy body (distinct sprite per pole).
        c.save();
        c.rotate(now * (isNeg ? -spinRate : spinRate) + i * 0.7);
        c.globalAlpha = (0.78 + 0.2 * remFrac) * urgentPulse * Math.min(1, bright);
        c.drawImage(isNeg ? S.markNeg : S.markPos, -r, -r, r * 2, r * 2);
        c.restore();

        // Readable outer countdown arc showing exact remaining mark duration.
        const arcR = r + 3.5;
        c.globalAlpha = 0.25;
        c.strokeStyle = isNeg ? '#8B6BFF' : '#FFE9A8';
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(0, 0, arcR, 0, Math.PI * 2);
        c.stroke();

        c.globalAlpha = 0.92 * urgentPulse;
        c.strokeStyle = isNeg ? '#B89EFF' : '#FFE9A8';
        c.lineWidth = 2.6;
        c.beginPath();
        c.arc(0, 0, arcR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * remFrac);
        c.stroke();

        // Leading countdown spark node on the arc tip (Tiers 0..2).
        if (tier < 3) {
            const tipAng = -Math.PI * 0.5 + Math.PI * 2 * remFrac;
            const tx = Math.cos(tipAng) * arcR;
            const ty = Math.sin(tipAng) * arcR;
            c.drawImage(isNeg ? S.starNeg : S.starPos, tx - 6, ty - 6, 12, 12);
        }
        c.restore();
    }
}

// 4. Ship HUD: dual-pole sculpted wing emitters, 10 Storm Authority crystal pips, mini starry amphora.
function _aqDrawShipOverlay(c, S, now, hasTwinPole, hasLibation) {
    if (typeof player === 'undefined' || !player || !S || typeof _aqState === 'undefined' || !_aqState) return;
    const tier = _aqGfxTier();
    const glowOn = _aqFxOpt('glow');
    const bright = Math.min(1.2, _aqBright());
    const reduced = _aqReducedMotion();
    const pw = player.width || 44;
    const ph = player.height || 44;
    const isPhone = typeof window !== 'undefined' && window._deviceTier === 'phone';

    if (hasTwinPole) {
        const isNeg = _aqState.pole < 0;
        const flipProg = _aqFlipAnimMs > 0 ? (_aqFlipAnimMs / 260) : 0;
        const wingX = pw * 0.62;
        const wingY = ph * 0.06;
        const poleCol = isNeg ? '#8B6BFF' : '#FFE9A8';
        const poleAccent = isNeg ? '#D6C6FF' : '#FFF7D6';

        // Subtle wing-to-wing energy bridge during polarity flip snap.
        if (flipProg > 0.01 && tier < 4) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = flipProg * 0.85 * bright;
            c.strokeStyle = poleCol;
            c.lineWidth = 2.4 + flipProg * 2;
            c.beginPath();
            c.moveTo(player.x - wingX, player.y + wingY);
            c.quadraticCurveTo(player.x, player.y - ph * 0.35 * (isNeg ? 1 : -1), player.x + wingX, player.y + wingY);
            c.stroke();
            c.restore();
        }

        // Sculpted left & right polarity emitters (crescent shard for -, sunburst hex for +).
        for (let side = -1; side <= 1; side += 2) {
            const ex = player.x + side * wingX;
            const ey = player.y + wingY;
            if (glowOn && tier < 4) {
                const gs = (tier === 0 ? 34 : 26) * (1 + flipProg * 0.45);
                c.save();
                c.globalCompositeOperation = 'lighter';
                c.globalAlpha = (0.58 + flipProg * 0.35) * bright;
                c.drawImage(isNeg ? S.glowNeg : S.glowPos, ex - gs * 0.5, ey - gs * 0.5, gs, gs);
                c.restore();
            }
            c.save();
            c.translate(ex, ey);
            const scl = 1 + flipProg * 0.35;
            c.scale(scl, scl);
            if (isNeg) {
                // Concave crescent crystal emitter.
                c.fillStyle = poleCol;
                c.strokeStyle = poleAccent;
                c.lineWidth = 1.4;
                c.beginPath();
                c.moveTo(0, -7);
                c.lineTo(side * 5, 0);
                c.lineTo(0, 7);
                c.lineTo(-side * 2.5, 0);
                c.closePath();
                c.fill();
                c.stroke();
            } else {
                // Hexagonal solar emitter.
                c.fillStyle = poleCol;
                c.strokeStyle = poleAccent;
                c.lineWidth = 1.4;
                c.beginPath();
                for (let k = 0; k < 6; k++) {
                    const a = (k / 6) * Math.PI * 2 + (reduced ? 0 : now * 0.002);
                    const px = Math.cos(a) * 5.2;
                    const py = Math.sin(a) * 5.2;
                    if (k === 0) c.moveTo(px, py);
                    else c.lineTo(px, py);
                }
                c.closePath();
                c.fill();
                c.stroke();
            }
            c.fillStyle = '#FFFFFF';
            c.beginPath();
            c.arc(0, 0, 1.9, 0, Math.PI * 2);
            c.fill();
            c.restore();
        }

        // 10 readable Storm Authority stack pips along a clean arc beneath the ship.
        const maxS = typeof AQ_SURGE_MAX_STACKS !== 'undefined' ? AQ_SURGE_MAX_STACKS : 10;
        const stacks = Math.max(0, Math.min(maxS, _aqState.surgeStacks || 0));
        if (stacks > 0) {
            const durMs = typeof AQ_SURGE_DURATION_MS !== 'undefined' ? AQ_SURGE_DURATION_MS : 6000;
            const remFrac = _aqState.amphora.phase !== 'idle'
                ? 1
                : Math.max(0, Math.min(1, (_aqState.surgeRemainMs || 0) / durMs));
            const arcR = isPhone ? (ph * 0.72 + 12) : (ph * 0.74 + 16);
            const arcStart = Math.PI * 0.22;
            const arcEnd = Math.PI * 0.78;
            const isMax = stacks >= maxS;
            const pulse = _aqSurgeAnimMs > 0 ? (_aqSurgeAnimMs / 340) : 0;

            c.save();
            // Subtle remaining-duration bar hugging the pip arc.
            c.strokeStyle = isMax ? '#5CFFC9' : '#7FE7FF';
            c.globalAlpha = 0.65 * bright;
            c.lineWidth = 1.8;
            c.beginPath();
            c.arc(player.x, player.y + 4, arcR + 6, arcStart, arcStart + (arcEnd - arcStart) * remFrac);
            c.stroke();

            // 10 diamond crystal pips (lit vs dim slot so player can read 1..10 at a glance).
            for (let i = 0; i < maxS; i++) {
                const t = i / (maxS - 1);
                const ang = arcEnd - (arcEnd - arcStart) * t;
                const px = player.x + Math.cos(ang) * arcR;
                const py = player.y + 4 + Math.sin(ang) * arcR;
                const lit = i < stacks;
                const sz = lit ? (isMax ? 3.5 : 3.0) : 2.0;
                c.globalAlpha = lit ? (0.95 + pulse * 0.05) : 0.25;
                c.fillStyle = lit ? (isMax ? '#5CFFC9' : (i >= 5 ? '#FFE9A8' : '#7FE7FF')) : '#378ADD';
                c.beginPath();
                c.moveTo(px, py - sz);
                c.lineTo(px + sz * 0.85, py);
                c.lineTo(px, py + sz);
                c.lineTo(px - sz * 0.85, py);
                c.closePath();
                c.fill();
                if (lit && tier < 2 && i === stacks - 1) {
                    c.drawImage(isMax ? S.starMint : S.starDot, px - 6, py - 6, 12, 12);
                }
            }
            c.restore();
        }
    }

    // Mini starry amphora charge meter floating cleanly beside ship tail.
    if (hasLibation && _aqState.amphora.phase === 'idle') {
        const maxCh = typeof AQ_AMPHORA_CHARGE_MAX !== 'undefined' ? AQ_AMPHORA_CHARGE_MAX : 12;
        const target = Math.max(0, Math.min(1, (_aqState.charge || 0) / maxCh));
        _aqMeterShown += (target - _aqMeterShown) * 0.14;
        if (Math.abs(target - _aqMeterShown) < 0.002) _aqMeterShown = target;
        const fill = _aqMeterShown;
        const bob = reduced ? 0 : Math.sin(now * 0.004) * 2.5;
        // the last stretch of the meter warns that the vessel is about to drop: the jar shakes harder and the rings come faster
        const isFull = fill >= 0.85;
        const urgency = isFull ? Math.min(1, (fill - 0.85) / 0.15) : 0;
        const vib = isFull && !reduced ? Math.sin(now * 0.05) * (0.6 + 1.6 * urgency) : 0;
        const mx = player.x + pw * (isPhone ? 0.68 : 0.78) + vib;
        const my = player.y + ph * 0.34 + bob;
        const sz = isPhone ? 42 : 50;
        const flash = Math.max(0, 1 - (now - _aqMeterFlashAt) / 420);

        // Fill ring around the jar: a dim track plus a bright arc that grows with the meter, so the level reads at a glance.
        c.save();
        c.lineCap = 'round';
        c.lineWidth = 2.4;
        c.globalAlpha = 0.28;
        c.strokeStyle = '#378ADD';
        c.beginPath();
        c.arc(mx, my, sz * 0.62, 0, Math.PI * 2);
        c.stroke();
        if (fill > 0.004) {
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = fill >= 0.85 ? '#FFFFFF' : (fill >= 0.5 ? '#5CFFC9' : '#7FE7FF');
            c.globalAlpha = (0.78 + 0.22 * flash) * Math.min(1, bright);
            c.lineWidth = 2.8 + 1.6 * flash;
            c.beginPath();
            c.arc(mx, my, sz * 0.62, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * fill);
            c.stroke();
        }
        c.restore();

        // Glow flash each time a mote lands in the jar.
        if (flash > 0.02) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = 0.8 * flash * bright;
            c.drawImage(S.glowMint, mx - sz * 0.9, my - sz * 0.9, sz * 1.8, sz * 1.8);
            c.restore();
        }

        // Motes from kills and Breaks curve into the jar.
        for (let i = _aqChargeMotes.length - 1; i >= 0; i--) {
            const m = _aqChargeMotes[i];
            const p = (now - m.t0) / 520;
            if (p >= 1) {
                _aqChargeMotes.splice(i, 1);
                _aqMeterFlashAt = now;
                continue;
            }
            if (p < 0) continue;
            const e = p * p * (3 - 2 * p);
            const arc = Math.sin(p * Math.PI) * 38 * m.side;
            const px = m.x + (mx - m.x) * e + arc;
            const py = m.y + (my - m.y) * e - Math.sin(p * Math.PI) * 26;
            const r = 13 + 8 * (1 - p);
            c.save();
            c.globalCompositeOperation = 'lighter';
            // pop at the spot of the kill, then a fading tail behind the mote
            if (p < 0.3) {
                c.globalAlpha = (1 - p / 0.3) * 0.8 * Math.min(1, bright);
                c.strokeStyle = '#5CFFC9';
                c.lineWidth = 2;
                c.beginPath();
                c.arc(m.x, m.y, 6 + p / 0.3 * 22, 0, Math.PI * 2);
                c.stroke();
            }
            for (let k = 1; k <= 3; k++) {
                const pt = Math.max(0, p - k * 0.05);
                const et = pt * pt * (3 - 2 * pt);
                const tx = m.x + (mx - m.x) * et + Math.sin(pt * Math.PI) * 38 * m.side;
                const ty = m.y + (my - m.y) * et - Math.sin(pt * Math.PI) * 26;
                c.globalAlpha = (0.5 - k * 0.12) * Math.min(1, bright);
                c.drawImage(S.glowMint, tx - r * 0.7, ty - r * 0.7, r * 1.4, r * 1.4);
            }
            c.globalAlpha = (0.7 + 0.3 * p) * Math.min(1, bright);
            c.drawImage(S.glowMint, px - r, py - r, r * 2, r * 2);
            c.globalAlpha = 1;
            c.fillStyle = '#FFFFFF';
            c.beginPath();
            c.arc(px, py, 2.8, 0, Math.PI * 2);
            c.fill();
            c.restore();
        }

        // Shimmering chime rings when full.
        if (isFull && tier < 4) {
            const chimeT = (now * (0.0016 + 0.0034 * urgency)) % 1;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = '#5CFFC9';
            c.lineWidth = 1.6;
            c.globalAlpha = (1 - chimeT) * (0.5 + 0.4 * urgency) * bright;
            c.beginPath();
            c.arc(mx, my, 16 + chimeT * (18 + 10 * urgency), 0, Math.PI * 2);
            c.stroke();
            if (glowOn && tier < 3) {
                c.globalAlpha = (0.35 + (reduced ? 0 : 0.2 * Math.sin(now * 0.012))) * bright;
                c.drawImage(S.glowMint, mx - 28, my - 28, 56, 56);
            }
            c.restore();
        }

        // Animated starry water with wave meniscus inside mini amphora belly.
        if (fill > 0.01) {
            const bw = sz * 0.20;
            const bBot = my + sz * 0.31;
            const liqH = sz * 0.42 * fill;
            const liqY = bBot - liqH;
            const wave = reduced ? 0 : Math.sin(now * 0.009) * 1.8;

            c.save();
            c.fillStyle = fill >= 0.75 ? '#5CFFC9' : '#7FE7FF';
            c.globalAlpha = 0.78;
            c.beginPath();
            c.moveTo(mx - bw, liqY - wave);
            c.quadraticCurveTo(mx, liqY + wave, mx + bw, liqY - wave * 0.6);
            c.lineTo(mx + bw * 0.75, bBot);
            c.lineTo(mx - bw * 0.75, bBot);
            c.closePath();
            c.fill();

            // Luminous wave meniscus crest.
            c.strokeStyle = '#FFFFFF';
            c.lineWidth = 1.4;
            c.globalAlpha = 0.92;
            c.beginPath();
            c.moveTo(mx - bw, liqY - wave);
            c.quadraticCurveTo(mx, liqY + wave, mx + bw, liqY - wave * 0.6);
            c.stroke();

            // Rising star-bubble inside mini water.
            if (tier < 3 && fill >= 0.25) {
                const bp = (now * 0.0035) % 1;
                const bx = mx + Math.sin(now * 0.008) * (bw * 0.45);
                const by = bBot - bp * liqH;
                c.fillStyle = '#FFFFFF';
                c.beginPath();
                c.arc(bx, by, 1.3, 0, Math.PI * 2);
                c.fill();
            }
            c.restore();
        }

        const bodySpr = _aqAmphoraImgReady ? _aqAmphoraImg : (S.amphoraFallback || _aqSprites(1).amphoraFallback);
        if (bodySpr) c.drawImage(bodySpr, mx - sz * 0.5, my - sz * 0.5, sz, sz);

        // Star glint on rim when >= 75% charged.
        if (fill >= 0.75 && _aqFxOpt('jewelTwinkle') && tier < 3) {
            const tw = reduced ? 0.8 : (0.55 + 0.45 * Math.sin(now * 0.011));
            c.save();
            c.globalAlpha = tw;
            c.drawImage(S.starMint, mx + sz * 0.16 - 7, my - sz * 0.36 - 7, 14, 14);
            c.restore();
        }
    } else if (_aqChargeMotes.length || _aqMeterShown) {
        _aqChargeMotes.length = 0;
        _aqMeterShown = 0;
    }
}

// 5 & 6. Amphora summon astrolabe, 320px constellation ring, vessel body, duration arc, 12-drink pearls.
function _aqDrawAmphoraEntity(c, S, now) {
    if (typeof _aqState === 'undefined' || !_aqState) return;
    const a = _aqState.amphora;
    if (a.phase === 'idle' || a.phase === 'constellation') return;
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) return;

    const S2 = _aqSprites(2);
    if (!S2) return;
    const tier = _aqGfxTier();
    const glowOn = _aqFxOpt('glow');
    const bright = Math.min(1.2, _aqBright());
    const reduced = _aqReducedMotion();
    const isPhone = typeof window !== 'undefined' && window._deviceTier === 'phone';
    const baseSize = isPhone ? 108 : 152;
    const teleMs = typeof AQ_AMPHORA_TELEGRAPH_MS !== 'undefined' ? AQ_AMPHORA_TELEGRAPH_MS : 800;

    let scale = 1;
    let alpha = 1;
    if (a.phase === 'telegraph') {
        const t = Math.min(1, a.phaseMs / teleMs);
        const ease = 1 - Math.pow(1 - t, 3);
        scale = 0.24 + 0.76 * ease;
        alpha = 0.35 + 0.65 * t;

        // Beat 1: Astronomical astrolabe circle unfurling as vessel materializes from stardust.
        const astroSpr = _aqAstrolabeImgReady ? _aqAstrolabeImg : S2.astrolabeFallback;
        const openR = a.radius * (0.28 + 0.72 * ease);
        c.save();
        c.translate(a.x, a.y);
        c.globalCompositeOperation = 'lighter';
        if (!reduced) c.rotate(t * 1.4);
        c.globalAlpha = (0.35 + 0.50 * t) * Math.min(1, bright);
        c.drawImage(astroSpr, -openR, -openR, openR * 2, openR * 2);
        // Exact target 320px boundary preview ring.
        c.globalAlpha = 0.32 * t;
        c.strokeStyle = '#7FE7FF';
        c.lineWidth = 1.8;
        c.setLineDash([8, 8]);
        c.beginPath();
        c.arc(0, 0, a.radius, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        c.restore();

        // drop cue: two mint rings spread out of the ship the moment the vessel is released
        if (typeof player !== 'undefined') {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = '#5CFFC9';
            for (let k = 0; k < 2; k++) {
                const rt = Math.max(0, Math.min(1, t * 1.25 - k * 0.22));
                if (rt <= 0 || rt >= 1) continue;
                c.globalAlpha = (1 - rt) * 0.7 * Math.min(1, bright);
                c.lineWidth = 3.2 * (1 - rt) + 0.8;
                c.beginPath();
                c.arc(player.x, player.y, 26 + (1 - Math.pow(1 - rt, 2)) * 90, 0, Math.PI * 2);
                c.stroke();
            }
            c.restore();
        }
    }

    // Active / Cracking 320px zone of influence ring + readable remaining duration arc.
    if (a.phase === 'active' || a.phase === 'cracking') {
        const zr = a.radius;
        const lifeFrac = a.phase === 'active'
            ? Math.max(0, Math.min(1, 1 - a.lifeMs / Math.max(1, a.maxLifeMs)))
            : 0;
        const astroSpr = _aqAstrolabeImgReady ? _aqAstrolabeImg : S2.astrolabeFallback;

        c.save();
        c.translate(a.x, a.y);
        // Subtle rotating astrolabe filigree inside the 320px ring (kept light so enemy bullets stay clear).
        if (tier < 3 && _aqFxOpt('sigilBackdrop')) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            if (!reduced) c.rotate(-now * 0.00018);
            c.globalAlpha = (a.phase === 'cracking' ? 0.16 : 0.24) * Math.min(1, bright);
            c.drawImage(astroSpr, -zr, -zr, zr * 2, zr * 2);
            c.restore();
        }
        // Core 320px constellation boundary ring (always visible even at Tier 4).
        c.save();
        if (tier < 3 && !reduced) c.rotate(now * 0.00028);
        c.globalAlpha = (a.phase === 'cracking' ? 0.52 : 0.80) * Math.min(1, bright);
        c.drawImage(S2.zoneRing, -zr, -zr, zr * 2, zr * 2);
        c.restore();

        // Readable remaining duration arc sweeping around the 320px ring perimeter.
        if (a.phase === 'active') {
            const extFlash = _aqExtendFlashMs > 0 ? (_aqExtendFlashMs / 460) : 0;
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = extFlash > 0.05 ? '#5CFFC9' : (a.pole < 0 ? '#9B7EFF' : '#FFE9A8');
            c.lineWidth = 3.2 + extFlash * 2.5;
            c.globalAlpha = (0.72 + extFlash * 0.28) * Math.min(1, bright);
            c.beginPath();
            c.arc(0, 0, zr - 2, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lifeFrac);
            c.stroke();

            // Glowing leading star on the duration ring tip.
            if (tier < 3) {
                const tipA = -Math.PI * 0.5 + Math.PI * 2 * lifeFrac;
                const tx = Math.cos(tipA) * (zr - 2);
                const ty = Math.sin(tipA) * (zr - 2);
                c.globalAlpha = 0.95;
                c.drawImage(extFlash > 0.05 ? S.starMint : S.starDot, tx - 10, ty - 10, 20, 20);
            }
        }
        c.restore();

        // Live aurora resonance ribbons tethering the vessel to Tesla Coils inside the zone.
        if (a.phase === 'active' && typeof teslaCoils !== 'undefined' && teslaCoils.length > 0) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = 0.78 * bright;
            for (let i = 0; i < teslaCoils.length; i++) {
                const coil = teslaCoils[i];
                if (!coil || coil.hp <= 0) continue;
                if (Math.hypot(coil.x - a.x, coil.y - a.y) > a.radius + (coil.size || 20)) continue;
                if (tier >= 3) {
                    c.strokeStyle = '#7FE7FF';
                    c.lineWidth = 2.2;
                    c.beginPath();
                    c.moveTo(a.x, a.y);
                    c.lineTo(coil.x, coil.y);
                    c.stroke();
                } else {
                    _aqDrawAuroraRibbon(c, a.x, a.y, coil.x, coil.y, now, i * 1.7, tier);
                }
            }
            c.restore();
        }
    }

    // Cast luminous ground bloom beneath the floating amphora.
    if (glowOn && _aqFxOpt('sigilLight') && tier < 4) {
        const pulse = reduced ? 1 : (0.88 + 0.12 * Math.sin(now * 0.005));
        const gs = baseSize * 1.65 * scale * pulse;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.44 * alpha * Math.min(1.2, bright);
        c.drawImage(S.glowBlue, a.x - gs * 0.5, a.y - gs * 0.5, gs, gs);
        c.globalAlpha = 0.28 * alpha * Math.min(1.2, bright);
        c.drawImage(a.pole < 0 ? S.glowNeg : S.glowPos, a.x - gs * 0.36, a.y - gs * 0.36, gs * 0.72, gs * 0.72);
        c.restore();
    }

    // Counter-rotating tilted armillary rings blending smoothly between violet (-) and gold (+).
    if (tier < 4) {
        const blend = (a.poleBlend + 1) * 0.5;
        const ringS = baseSize * 1.28 * scale;
        const rot1 = reduced ? 0.3 : now * 0.0014;
        c.save();
        c.translate(a.x, a.y);
        c.scale(1, 0.40);
        c.rotate(rot1);
        c.globalAlpha = (1 - blend) * 0.86 * alpha;
        if (c.globalAlpha > 0.03) c.drawImage(S2.armillaryNeg, -ringS * 0.5, -ringS * 0.5, ringS, ringS);
        c.globalAlpha = blend * 0.86 * alpha;
        if (c.globalAlpha > 0.03) c.drawImage(S2.armillaryPos, -ringS * 0.5, -ringS * 0.5, ringS, ringS);
        c.restore();

        if (tier < 3) {
            c.save();
            c.translate(a.x, a.y);
            c.rotate(0.58);
            c.scale(1, 0.36);
            c.rotate(-rot1 * 1.3);
            const r2 = ringS * 0.86;
            c.globalAlpha = (1 - blend) * 0.72 * alpha;
            if (c.globalAlpha > 0.03) c.drawImage(S2.armillaryNeg, -r2 * 0.5, -r2 * 0.5, r2, r2);
            c.globalAlpha = blend * 0.72 * alpha;
            if (c.globalAlpha > 0.03) c.drawImage(S2.armillaryPos, -r2 * 0.5, -r2 * 0.5, r2, r2);
            c.restore();
        }
    }

    // Amphora crystal body with clipped sloshing star-water, animated mouth rim, and cracking glow.
    const sz = baseSize * scale;
    const lifeFrac = a.phase === 'active'
        ? Math.max(0, Math.min(1, 1 - a.lifeMs / Math.max(1, a.maxLifeMs)))
        : (a.phase === 'telegraph' ? 1 : 0.08);
    const tilt = a.pourTilt || 0;
    const crackT = a.phase === 'cracking'
        ? Math.min(1, a.phaseMs / (typeof AQ_CRACK_MS !== 'undefined' ? AQ_CRACK_MS : 600))
        : 0;
    const jitterX = a.phase === 'cracking' && !reduced ? Math.sin(now * 0.09) * 3.5 * crackT : 0;

    c.save();
    c.translate(a.x + jitterX, a.y);
    if (tilt !== 0) c.rotate(tilt);
    c.globalAlpha = alpha;

    // Clipped sloshing starlight water inside crystal belly.
    if (lifeFrac > 0.01 && tier >= 3) {
        const bw = sz * 0.18;
        const bTop = sz * 0.05;
        const bBot = sz * 0.34;
        const liqH = (bBot - bTop) * lifeFrac;
        // I keep the flat fill inside the belly outline, so it never shows as a box.
        c.save();
        c.beginPath();
        c.moveTo(-bw * 1.15, bTop);
        c.quadraticCurveTo(-bw * 1.1, (bTop + bBot) * 0.55, -bw * 0.5, bBot);
        c.lineTo(bw * 0.5, bBot);
        c.quadraticCurveTo(bw * 1.1, (bTop + bBot) * 0.55, bw * 1.15, bTop);
        c.closePath();
        c.clip();
        c.fillStyle = a.pole < 0 ? '#8B6BFF' : '#FFE9A8';
        c.globalAlpha = 0.68 * alpha;
        c.fillRect(-bw * 1.2, bBot - liqH, bw * 2.4, liqH);
        c.restore();
    } else if (lifeFrac > 0.01) {
        c.save();
        const bw = sz * 0.21;
        const bTop = sz * 0.04;
        const bBot = sz * 0.35;
        c.beginPath();
        c.moveTo(-bw, bTop);
        c.quadraticCurveTo(-bw * 0.95, (bTop + bBot) * 0.55, -bw * 0.44, bBot);
        c.lineTo(bw * 0.44, bBot);
        c.quadraticCurveTo(bw * 0.95, (bTop + bBot) * 0.55, bw, bTop);
        c.closePath();
        c.clip();

        const liqY = bBot - (bBot - bTop) * lifeFrac;
        const slosh = (reduced ? 0 : Math.sin(now * 0.007) * 3.8) + tilt * 14;
        c.fillStyle = a.pole < 0 ? '#8B6BFF' : '#FFE9A8';
        c.globalAlpha = 0.65 * alpha;
        c.beginPath();
        c.moveTo(-bw - 4, liqY - slosh);
        c.quadraticCurveTo(0, liqY + slosh * 0.6, bw + 4, liqY + slosh);
        c.lineTo(bw + 4, bBot + 6);
        c.lineTo(-bw - 4, bBot + 6);
        c.closePath();
        c.fill();

        c.fillStyle = '#7FE7FF';
        c.globalAlpha = 0.45 * alpha;
        c.fillRect(-bw, liqY + 3, bw * 2, bBot - liqY + 4);

        // Luminous sloshing meniscus crest.
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 1.8;
        c.globalAlpha = 0.9 * alpha;
        c.beginPath();
        c.moveTo(-bw, liqY - slosh);
        c.quadraticCurveTo(0, liqY + slosh * 0.6, bw, liqY + slosh);
        c.stroke();
        c.restore();
    }

    const bodySpr = _aqAmphoraImgReady ? _aqAmphoraImg : S2.amphoraFallback;
    c.drawImage(bodySpr, -sz * 0.5, -sz * 0.5, sz, sz);

    // Animated sloshing mouth rim & bullet-gulp ripple at the amphora lip.
    if (a.phase === 'active') {
        const mouthY = -sz * 0.37;
        const gulp = _aqMouthGulpMs > 0 ? (_aqMouthGulpMs / 220) : 0;
        const rimW = sz * (0.125 + gulp * 0.05);
        const rimH = sz * (0.032 + gulp * 0.015);
        const rimSlosh = reduced ? 0 : Math.sin(now * 0.011) * 1.8;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = '#7FE7FF';
        c.globalAlpha = (0.55 + gulp * 0.4) * alpha;
        c.beginPath();
        c.ellipse(rimSlosh, mouthY, rimW, rimH, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 1.5;
        c.globalAlpha = 0.85 * alpha;
        c.stroke();
        c.restore();
    }

    // 12. Progressive glowing branching cracks + white-hot core during cracking phase.
    if (a.phase === 'cracking') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        // Rising inner pressure core.
        const coreS = sz * (0.35 + crackT * 0.65);
        c.globalAlpha = (0.35 + 0.65 * crackT) * Math.min(1.2, bright);
        c.drawImage(S.glowBlue, -coreS * 0.5, sz * 0.06 - coreS * 0.5, coreS, coreS);

        // Outer cyan fracture glow + inner white cracks.
        const rays = tier < 2 ? 7 : 4;
        for (let pass = 0; pass < 2; pass++) {
            c.strokeStyle = pass === 0 ? '#7FE7FF' : '#FFFFFF';
            c.lineWidth = (pass === 0 ? 4.2 : 1.8) * (0.6 + crackT * 0.7);
            c.globalAlpha = pass === 0 ? 0.75 : 0.98;
            c.beginPath();
            for (let i = 0; i < rays; i++) {
                const ang = (i / rays) * Math.PI * 2 + 0.28;
                const len = sz * 0.38 * crackT;
                const jx = Math.cos(ang + 0.16) * len * 0.52;
                const jy = sz * 0.10 + Math.sin(ang + 0.16) * len * 0.52;
                c.moveTo(0, sz * 0.10);
                c.lineTo(jx, jy);
                c.lineTo(Math.cos(ang) * len, sz * 0.10 + Math.sin(ang) * len);
                if (tier < 2 && crackT > 0.45) {
                    const bAng = ang + (i % 2 === 0 ? 0.45 : -0.45);
                    c.moveTo(jx, jy);
                    c.lineTo(jx + Math.cos(bAng) * len * 0.42, jy + Math.sin(bAng) * len * 0.42);
                }
            }
            c.stroke();
        }
        c.restore();
    }
    c.restore();

    // 11. Readable 12-bullet drink counter pearls + bonus pour star badges beneath the amphora.
    if (a.phase === 'active') {
        const drinkMax = typeof AQ_DRINK_PER_POUR !== 'undefined' ? AQ_DRINK_PER_POUR : 12;
        const drunk = Math.max(0, Math.min(drinkMax, a.drunk || 0));
        const bonus = Math.max(0, a.bonusPours || 0);
        const bpFlash = _aqBonusPourFlashMs > 0 ? (_aqBonusPourFlashMs / 520) : 0;

        if (drunk > 0 || bonus > 0 || bpFlash > 0) {
            const arcR = sz * 0.54;
            const aStart = Math.PI * 0.18;
            const aEnd = Math.PI * 0.82;
            c.save();
            for (let i = 0; i < drinkMax; i++) {
                const t = i / (drinkMax - 1);
                const ang = aEnd - (aEnd - aStart) * t;
                const px = a.x + Math.cos(ang) * arcR;
                const py = a.y + Math.sin(ang) * arcR;
                const filled = i < drunk;
                c.globalAlpha = filled ? 0.96 : 0.24;
                c.fillStyle = filled ? (bpFlash > 0 ? '#5CFFC9' : '#7FE7FF') : '#378ADD';
                c.beginPath();
                c.arc(px, py, filled ? 2.8 : 1.9, 0, Math.PI * 2);
                c.fill();
            }
            // Orbiting star badges showing ready bonus pours (1..2).
            if (bonus > 0) {
                for (let b = 0; b < bonus; b++) {
                    const bx = a.x + (b === 0 ? -1 : 1) * (sz * 0.34);
                    const by = a.y - sz * 0.42 + (reduced ? 0 : Math.sin(now * 0.008 + b) * 3);
                    const bsz = 20 + bpFlash * 10;
                    c.globalAlpha = 0.96;
                    c.drawImage(S.starMint, bx - bsz * 0.5, by - bsz * 0.5, bsz, bsz);
                }
            }
            c.restore();
        }
    }

    // Orbiting satellite stars around amphora.
    const satCount = AQ_GFX_SATELLITES[tier];
    if (satCount > 0 && a.phase === 'active') {
        const twinkle = _aqFxOpt('jewelTwinkle');
        for (let i = 0; i < satCount; i++) {
            const ang = (reduced ? 0.5 : now * 0.0022) + (i / satCount) * Math.PI * 2;
            const sx = a.x + Math.cos(ang) * (sz * 0.55);
            const sy = a.y + Math.sin(ang) * (sz * 0.25);
            const sSz = twinkle && !reduced ? (18 + 6 * Math.sin(now * 0.01 + i * 2.1)) : 20;
            c.drawImage(i % 2 === 0 ? S.starDot : S.starMint, sx - sSz * 0.5, sy - sSz * 0.5, sSz, sSz);
        }
    }
}

// 8. Celestial Pour stream path (arch out of mouth and fall onto target crown).
const _aqStreamPts = [0, 0, 0, 0, 0, 0, 0, 0];
function _aqStreamPath(a, now) {
    const side = a.pourX >= a.x ? 1 : -1;
    const x0 = a.x + side * 22;
    const y0 = a.y - 36;
    const top = Math.min(y0, a.pourY - 72);
    const wob = _aqReducedMotion() ? 0 : Math.sin(now * 0.02) * 7.5;
    const p = _aqStreamPts;
    p[0] = x0; p[1] = y0;
    p[2] = x0 + side * 38 + wob; p[3] = top - 94;
    p[4] = a.pourX - wob; p[5] = a.pourY - 172;
    p[6] = a.pourX; p[7] = a.pourY;
    return p;
}

function _aqBez(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

// I trace the first t of the cubic curve via de Casteljau so the waterfall pours cleanly from the lip.
function _aqTraceStream(c, p, t) {
    const x01 = p[0] + (p[2] - p[0]) * t, y01 = p[1] + (p[3] - p[1]) * t;
    const x12 = p[2] + (p[4] - p[2]) * t, y12 = p[3] + (p[5] - p[3]) * t;
    const x23 = p[4] + (p[6] - p[4]) * t, y23 = p[5] + (p[7] - p[5]) * t;
    const xa = x01 + (x12 - x01) * t, ya = y01 + (y12 - y01) * t;
    const xb = x12 + (x23 - x12) * t, yb = y12 + (y23 - y12) * t;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.bezierCurveTo(x01, y01, xa, ya, xa + (xb - xa) * t, ya + (yb - ya) * t);
}

// Draw Celestial Pour telegraph, multi-layer waterfall with star foam & runes (called inside _urielDrawCut).
function _aqDrawPourStream(c, S, now) {
    if (typeof _aqState === 'undefined' || !_aqState || !S) return;
    const a = _aqState.amphora;
    if (a.phase !== 'active') return;
    const telegraph = a.pourTelegraphMs > 0;
    if (!telegraph && a.pourActiveMs <= 0) return;

    const tier = _aqGfxTier();
    const bright = Math.min(1.2, _aqBright());
    const reduced = _aqReducedMotion();
    const poleCol = a.pole < 0 ? '#8B6BFF' : '#FFE9A8';
    const splashR = typeof AQ_POUR_SPLASH_R !== 'undefined' ? AQ_POUR_SPLASH_R : 120;
    const teleMs = typeof AQ_POUR_TELEGRAPH_MS !== 'undefined' ? AQ_POUR_TELEGRAPH_MS : 350;
    const actMs = typeof AQ_POUR_ACTIVE_MS !== 'undefined' ? AQ_POUR_ACTIVE_MS : 480;
    const p = _aqStreamPath(a, now);

    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';

    // Beat 1 (350ms telegraph): exact 120px landing circle, closing lock ring, rotating rune, dotted arc.
    if (telegraph) {
        const k = Math.max(0, Math.min(1, 1 - a.pourTelegraphMs / teleMs));
        // Outer exact 120px boundary circle (never disabled at any tier).
        c.strokeStyle = '#7FE7FF';
        c.globalAlpha = (0.30 + 0.45 * k) * bright;
        c.lineWidth = 2.0;
        c.setLineDash([10, 7]);
        c.beginPath();
        c.arc(a.pourX, a.pourY, splashR, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);

        // Closing inner impact ring.
        c.strokeStyle = poleCol;
        c.globalAlpha = (0.42 + 0.50 * k) * bright;
        c.lineWidth = 2.6;
        c.beginPath();
        c.arc(a.pourX, a.pourY, splashR * (1.45 - 0.45 * k), 0, Math.PI * 2);
        c.stroke();

        // Rotating center crosshair star at landing crown.
        if (tier < 4) {
            const cr = 18 + (1 - k) * 20;
            c.save();
            c.translate(a.pourX, a.pourY);
            if (!reduced) c.rotate(k * Math.PI * 0.75);
            c.strokeStyle = '#FFFFFF';
            c.lineWidth = 1.6;
            c.globalAlpha = 0.75 * k;
            c.beginPath();
            c.moveTo(-cr, 0); c.lineTo(cr, 0);
            c.moveTo(0, -cr); c.lineTo(0, cr);
            c.stroke();
            c.restore();
        }

        // Faint dotted trajectory from mouth to target.
        c.strokeStyle = poleCol;
        c.globalAlpha = 0.28 * k;
        c.lineWidth = 2;
        c.setLineDash([6, 8]);
        _aqTraceStream(c, p, 1);
        c.stroke();
        c.setLineDash([]);
        c.restore();
        return;
    }

    // Beat 2 (480ms active waterfall): 4-layer luminous celestial cataract + star foam + drifting runes.
    const elapsed = actMs - a.pourActiveMs;
    const grow = Math.min(1, elapsed / 105);
    const frac = Math.max(0, Math.min(1, a.pourActiveMs / actMs));
    const fade = frac < 0.32 ? frac / 0.32 : 1;
    const alpha = fade * bright;
    const swell = reduced ? 1 : (1 + Math.sin(now * 0.036) * 0.12);

    // Layer 1: Wide pole-tinted astral mist aura.
    _aqTraceStream(c, p, grow);
    c.strokeStyle = poleCol;
    c.globalAlpha = 0.34 * alpha;
    c.lineWidth = 30 * swell;
    c.stroke();

    // Layer 2: Deep sapphire body.
    if (tier < 4) {
        c.strokeStyle = '#378ADD';
        c.globalAlpha = 0.52 * alpha;
        c.lineWidth = 19 * swell;
        c.stroke();
    }

    // Layer 3: Starlight aqua ribbon.
    if (tier < 3) {
        c.strokeStyle = '#7FE7FF';
        c.globalAlpha = 0.72 * alpha;
        c.lineWidth = 11 * swell;
        c.stroke();
    }

    // Layer 4: Blazing white water core.
    c.strokeStyle = '#FFFFFF';
    c.globalAlpha = 0.94 * alpha;
    c.lineWidth = 4.6;
    c.stroke();

    // Star-foam beads riding the waterfall curve (Tiers 0..2).
    if (tier < 3) {
        const foamN = tier === 0 ? 12 : (tier === 1 ? 8 : 4);
        c.globalAlpha = 0.88 * alpha;
        for (let i = 0; i < foamN; i++) {
            const ft = (((now * 0.0022) + i / foamN) % 1) * grow;
            const fx = _aqBez(p[0], p[2], p[4], p[6], ft) + (_aqNoise(i * 11.7) - 0.5) * 18;
            const fy = _aqBez(p[1], p[3], p[5], p[7], ft);
            const fsz = 10 + (i % 3) * 4;
            c.drawImage(i % 2 === 0 ? S.starDot : S.starMint, fx - fsz * 0.5, fy - fsz * 0.5, fsz, fsz);
        }
    }

    // Drifting ancient Aquarius runes riding down the cataract.
    const gCount = AQ_GFX_POUR_GLYPHS[tier] >> 1;
    if (gCount > 0) {
        c.font = 'bold 13px "Sora", sans-serif';
        c.textAlign = 'center';
        c.fillStyle = '#E8FCFF';
        c.globalAlpha = 0.84 * alpha;
        for (let i = 0; i < gCount; i++) {
            const t = ((now * 0.0014 + i / gCount) % 1) * grow;
            const off = (_aqNoise(i * 9.3) - 0.5) * 30;
            c.fillText(
                AQ_GLYPH_CHARS[i % AQ_GLYPH_CHARS.length],
                _aqBez(p[0], p[2], p[4], p[6], t) + off,
                _aqBez(p[1], p[3], p[5], p[7], t)
            );
        }
    }

    // Blazing impact crown where the cataract hits the puddle.
    if (grow >= 1) {
        const r = 52 + elapsed * 0.08;
        c.globalAlpha = 0.92 * alpha;
        c.drawImage(S.starDot, a.pourX - r * 0.5, a.pourY - r * 0.5, r, r);
    }
    c.restore();
}

// 14. Constellation Finale Sky Layer: twilight veil, nebula backdrop, sequential stars & edges.
function _aqDrawConstellationSky(c, S, now) {
    if (typeof _aqState === 'undefined' || !_aqState || !S) return;
    const a = _aqState.amphora;
    if (a.phase !== 'constellation') return;
    const S2 = _aqSprites(2);
    if (!S2) return;

    const cw = typeof canvas !== 'undefined' ? canvas.width : 1280;
    const ch = typeof canvas !== 'undefined' ? canvas.height : 900;
    const tier = _aqGfxTier();
    const bright = Math.min(1.2, _aqBright());
    const reduced = _aqReducedMotion();
    const constMs = typeof AQ_CONSTELLATION_MS !== 'undefined' ? AQ_CONSTELLATION_MS : 700;
    const stagMs = typeof AQ_FINALE_STAGGER_MS !== 'undefined' ? AQ_FINALE_STAGGER_MS : 60;
    const prog = Math.min(1, a.phaseMs / constMs);
    const totalEnd = constMs + Math.max(1, a.finaleTargets.length) * stagMs + 420;
    const outFade = a.phaseMs > totalEnd - 320 ? Math.max(0, (totalEnd - a.phaseMs) / 320) : 1;

    // Subtle celestial twilight veil.
    if (_aqFxOpt('sigilLight')) {
        c.save();
        c.fillStyle = '#040A18';
        c.globalAlpha = 0.30 * Math.min(1, prog * 2) * outFade;
        c.fillRect(0, 0, cw, ch);
        c.restore();
    }

    const cx = cw * 0.5;
    const cy = ch * 0.33;
    const rx = Math.min(cw * 0.37, 310);
    const ry = Math.min(ch * 0.24, 195);

    // Swirling celestial galaxy nebula backdrop behind the constellation.
    if (_aqFxOpt('sigilBackdrop') && tier < 3) {
        const nebSpr = _aqNebulaImgReady ? _aqNebulaImg : S2.nebulaFallback;
        const nebS = Math.min(cw, ch) * (0.68 + 0.14 * prog);
        c.save();
        c.translate(cx, cy);
        c.globalCompositeOperation = 'lighter';
        if (!reduced) c.rotate(now * 0.00025);
        c.globalAlpha = 0.32 * Math.min(1, prog * 1.4) * outFade * bright;
        c.drawImage(nebSpr, -nebS * 0.5, -nebS * 0.5, nebS, nebS);
        c.restore();
    }

    // Subtle rotating astrolabe halo framing the constellation.
    if (tier < 3) {
        const astroSpr = _aqAstrolabeImgReady ? _aqAstrolabeImg : S2.astrolabeFallback;
        const aS = Math.min(rx, ry) * 2.15;
        c.save();
        c.translate(cx, cy);
        c.globalCompositeOperation = 'lighter';
        if (!reduced) c.rotate(-now * 0.00022);
        c.globalAlpha = 0.22 * prog * outFade * bright;
        c.drawImage(astroSpr, -aS * 0.5, -aS * 0.5, aS, aS);
        c.restore();
    }

    // Constellation edges drawing smoothly edge-by-edge with luminous glow and comet tip.
    const edgeFloat = prog * AQ_CONSTELLATION_EDGES.length;
    const edgeCount = Math.ceil(edgeFloat);
    if (edgeCount > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.lineCap = 'round';
        // Soft sapphire outer glow pass.
        if (tier < 3) {
            c.strokeStyle = '#378ADD';
            c.lineWidth = 6.5;
            c.globalAlpha = 0.38 * outFade * bright;
            c.beginPath();
            for (let i = 0; i < edgeCount && i < AQ_CONSTELLATION_EDGES.length; i++) {
                const segT = Math.min(1, edgeFloat - i);
                const e = AQ_CONSTELLATION_EDGES[i];
                const s0 = AQ_CONSTELLATION_STARS[e[0]];
                const s1 = AQ_CONSTELLATION_STARS[e[1]];
                const x0 = cx + s0[0] * rx, y0 = cy + s0[1] * ry;
                const x1 = cx + s1[0] * rx, y1 = cy + s1[1] * ry;
                c.moveTo(x0, y0);
                c.lineTo(x0 + (x1 - x0) * segT, y0 + (y1 - y0) * segT);
            }
            c.stroke();
        }
        // Crisp aqua star-thread pass.
        c.strokeStyle = '#7FE7FF';
        c.lineWidth = 2.2;
        c.globalAlpha = 0.85 * outFade * bright;
        c.beginPath();
        for (let i = 0; i < edgeCount && i < AQ_CONSTELLATION_EDGES.length; i++) {
            const segT = Math.min(1, edgeFloat - i);
            const e = AQ_CONSTELLATION_EDGES[i];
            const s0 = AQ_CONSTELLATION_STARS[e[0]];
            const s1 = AQ_CONSTELLATION_STARS[e[1]];
            const x0 = cx + s0[0] * rx, y0 = cy + s0[1] * ry;
            const x1 = cx + s1[0] * rx, y1 = cy + s1[1] * ry;
            c.moveTo(x0, y0);
            c.lineTo(x0 + (x1 - x0) * segT, y0 + (y1 - y0) * segT);
        }
        c.stroke();
        c.restore();
    }

    // Constellation stars igniting star-by-star with diffraction flares and birth rings.
    const starFloat = prog * AQ_CONSTELLATION_STARS.length;
    const starCount = Math.min(AQ_CONSTELLATION_STARS.length, Math.ceil(starFloat));
    const twinkle = _aqFxOpt('jewelTwinkle') && !reduced;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < starCount; i++) {
        const st = AQ_CONSTELLATION_STARS[i];
        const ageT = Math.min(1, starFloat - i);
        const sx = cx + st[0] * rx;
        const sy = cy + st[1] * ry;
        const pop = ageT < 0.35 ? (0.5 + (ageT / 0.35) * 0.9) : (1.4 - (ageT - 0.35) * 0.6);
        const tw = twinkle ? (0.9 + 0.16 * Math.sin(now * 0.012 + i * 1.9)) : 1;
        const sz = st[2] * 6.4 * pop * tw;
        c.globalAlpha = Math.min(1, ageT * 2.2) * outFade * bright;
        c.drawImage(i < 4 ? S.starMint : S.starDot, sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        // Star ignition birth ring.
        if (ageT < 0.85 && tier < 3) {
            c.strokeStyle = '#7FE7FF';
            c.lineWidth = 1.5;
            c.globalAlpha = (1 - ageT / 0.85) * 0.65 * outFade;
            c.beginPath();
            c.arc(sx, sy, 6 + ageT * 24, 0, Math.PI * 2);
            c.stroke();
        }
    }
    c.restore();

    // Brief shatter flash (respects screenFlash, flashIntensity, reducedMotion).
    const flashMul = _aqFlashMul();
    if (flashMul > 0 && a.phaseMs < 150) {
        c.save();
        c.fillStyle = '#B4F5FF';
        c.globalAlpha = (1 - a.phaseMs / 150) * 0.20 * flashMul;
        c.fillRect(0, 0, cw, ch);
        c.restore();
    }
}

// 14b. Constellation Finale Falling Star-Pillars (called inside _urielDrawCut so barrier blocks them).
function _aqDrawConstellationStrikes(c, S, now) {
    if (!S) return;
    const tier = _aqGfxTier();
    const segs = AQ_GFX_BOLT_SEGS[tier];
    const bright = Math.min(1.25, _aqBright());
    const beat = _aqReducedMotion() ? 0 : Math.floor(now / 55);

    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < _aqFinaleStrikes.length; i++) {
        const st = _aqFinaleStrikes[i];
        if (!st.active) continue;
        const t = st.age / st.life;
        if (t >= 1) continue;
        const f = 1 - t;

        // Beat 1: fast plummet (0..18%), Beat 2: blazing pillar (18..55%), Beat 3: luminous decay.
        const dropT = Math.min(1, t / 0.16);
        const headY = st.y * dropT;

        // Outer sapphire-violet light pillar.
        const colW = (44 * f + 14) * (dropT < 1 ? 0.8 : 1);
        c.fillStyle = '#378ADD';
        c.globalAlpha = f * 0.34 * bright;
        c.fillRect(st.x - colW * 0.5, 0, colW, headY);

        // Mid aqua pillar.
        c.fillStyle = '#7FE7FF';
        c.globalAlpha = f * 0.56 * bright;
        c.fillRect(st.x - colW * 0.24, 0, colW * 0.48, headY);

        // Blazing white core beam.
        c.fillStyle = '#FFFFFF';
        c.globalAlpha = f * 0.92 * bright;
        c.fillRect(st.x - Math.max(2, colW * 0.10), 0, Math.max(4, colW * 0.20), headY);

        // Braided lightning spiral wrapping the falling star-pillar.
        if (tier < 3) {
            c.globalAlpha = f * 0.95 * bright;
            _aqDrawBoltSegment(c, st.x, 0, st.x, headY, segs, 15, st.seed + beat * 17, '#8B6BFF', '#FFFFFF', 2.2, true, 0);
        }

        // Blazing falling comet star head.
        const headSz = 56 * (0.5 + 0.5 * f);
        c.globalAlpha = Math.min(1, f * 1.2) * bright;
        c.drawImage(S.starDot, st.x - headSz * 0.5, headY - headSz * 0.5, headSz, headSz);
    }
    c.restore();
}

// 16. Shared pools: puddles, scorches, bolts, siphons, bursts/craters, nebula burst, shards, multi-shape particles.
function _aqDrawPools(c, S, now) {
    if (!S) return;
    const S2 = _aqSprites(2);
    const tier = _aqGfxTier();
    const segs = AQ_GFX_BOLT_SEGS[tier];
    const branches = AQ_GFX_BOLT_BRANCHES[tier];
    const beat = _aqReducedMotion() ? 0 : Math.floor(now / 70);
    const bright = Math.min(1.25, _aqBright());

    // 8c. 120px rippling Celestial Pour puddles (under bolts & bursts).
    const pudCap = AQ_GFX_MAX_PUDDLES[tier];
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < pudCap; i++) {
        const p = _aqPuddles[i];
        if (!p.active || !_aqInView(p.x, p.y, p.r + 20)) continue;
        const t = p.age / p.life;
        const inEase = Math.min(1, t / 0.14);
        const outFade = t > 0.65 ? Math.max(0, (1 - t) / 0.35) : 1;
        const a = inEase * outFade * bright;
        const curR = p.r * (0.45 + 0.55 * inEase);

        if (S2 && S2.puddleRipple) {
            c.globalAlpha = a * 0.58;
            c.drawImage(S2.puddleRipple, p.x - curR, p.y - curR, curR * 2, curR * 2);
        }
        // Concentric animated caustic ripples inside the exact 120px puddle radius.
        const rCount = tier < 2 ? 3 : (tier < 4 ? 2 : 1);
        c.strokeStyle = p.pole < 0 ? '#9B7EFF' : '#7FE7FF';
        c.lineWidth = 2.0;
        for (let r = 0; r < rCount; r++) {
            const rt = (t * 2.2 + r / rCount) % 1;
            const rr = p.r * (0.20 + 0.80 * rt);
            c.globalAlpha = (1 - rt) * outFade * 0.68 * bright;
            c.beginPath();
            c.arc(p.x, p.y, rr, 0, Math.PI * 2);
            c.stroke();
        }
        // Subtle swirling nebula reflection inside the puddle (Tiers 0..1).
        if (tier < 2 && _aqFxOpt('sigilBackdrop')) {
            const nebSpr = _aqNebulaImgReady ? _aqNebulaImg : (S2 ? S2.nebulaFallback : null);
            if (nebSpr) {
                c.save();
                c.translate(p.x, p.y);
                if (!_aqReducedMotion()) c.rotate(now * 0.001 + p.seed);
                c.globalAlpha = a * 0.24;
                c.drawImage(nebSpr, -curR * 0.8, -curR * 0.8, curR * 1.6, curR * 1.6);
                c.restore();
            }
        }
    }

    // 3c. Lingering Polarity Break ion scorch trails (width matches 2 * AQ_BREAK_BEAM_HALF_W = 18px).
    const scCap = AQ_GFX_MAX_SCORCHES[tier];
    const halfW = typeof AQ_BREAK_BEAM_HALF_W !== 'undefined' ? AQ_BREAK_BEAM_HALF_W : 9;
    c.lineCap = 'round';
    for (let i = 0; i < scCap; i++) {
        const sc = _aqScorches[i];
        if (!sc.active) continue;
        if (typeof _urielBarrierBlocksSegment === 'function' && _urielBarrierBlocksSegment(sc.x1, sc.y1, sc.x2, sc.y2)) continue;
        const f = 1 - sc.age / sc.life;
        c.strokeStyle = '#378ADD';
        c.lineWidth = halfW * 2 * (0.5 + 0.5 * f);
        c.globalAlpha = f * 0.34 * bright;
        c.beginPath();
        c.moveTo(sc.x1, sc.y1);
        c.lineTo(sc.x2, sc.y2);
        c.stroke();
        c.strokeStyle = '#7FE7FF';
        c.lineWidth = halfW * 0.65 * f;
        c.globalAlpha = f * 0.52 * bright;
        c.stroke();
    }

    // 3 & 7 & 10. Bolts: curved water-whip lashes (kind 0), multi-branch Polarity Break (kind 1), aurora resonance (kind 2).
    c.lineJoin = 'round';
    const bCap = AQ_GFX_MAX_BOLTS[tier];
    for (let i = 0; i < bCap; i++) {
        const b = _aqBolts[i];
        if (!b.active) continue;
        if (!_aqInView(b.x1, b.y1, 140) && !_aqInView(b.x2, b.y2, 140)) continue;
        if (typeof _urielBarrierBlocksSegment === 'function' && _urielBarrierBlocksSegment(b.x1, b.y1, b.x2, b.y2)) continue;
        const f = 1 - b.age / b.life;
        c.globalAlpha = f * bright;
        if (b.kind === 0) {
            _aqDrawWhipLash(c, b, segs, beat, tier);
        } else if (b.kind === 2) {
            _aqDrawAuroraRibbon(c, b.x1, b.y1, b.x2, b.y2, now, b.seed, tier);
        } else {
            const dual = tier < 3;
            _aqDrawBoltSegment(c, b.x1, b.y1, b.x2, b.y2, segs, 17, b.seed + beat * 19, '#8B6BFF', tier < 3 ? '#FFFFFF' : null, 2.8, dual, branches);
        }
    }

    // 11. Swirling curved vortex siphon ribbons into amphora mouth.
    if (_aqFxOpt('trails')) {
        const siCap = AQ_GFX_MAX_SIPHONS[tier];
        for (let i = 0; i < siCap; i++) {
            const s = _aqSiphons[i];
            if (!s.active) continue;
            const t = s.age / s.life;
            const f = 1 - t;
            c.strokeStyle = s.kind === 1 ? '#7FE7FF' : '#5CFFC9';
            c.lineWidth = s.kind === 1 ? 2.4 : 3.2;
            c.globalAlpha = f * 0.85 * bright;
            c.beginPath();
            c.moveTo(s.x1, s.y1);
            c.quadraticCurveTo(s.cx, s.cy, s.x2, s.y2);
            c.stroke();

            // Traveling comet head racing along the curved vortex into the mouth.
            if (tier < 3) {
                const u = 1 - t;
                const hx = u * u * s.x1 + 2 * u * t * s.cx + t * t * s.x2;
                const hy = u * u * s.y1 + 2 * u * t * s.cy + t * t * s.y2;
                c.globalAlpha = Math.min(1, f * 1.4);
                c.drawImage(s.kind === 1 ? S.starDot : S.starMint, hx - 8, hy - 8, 16, 16);
            }
        }
    }

    // 13. Galaxy/nebula outpouring burst on Amphora shatter.
    if (_aqShatterNebulaMs > 0 && tier < 4) {
        const nt = 1 - _aqShatterNebulaMs / 820;
        const nebSpr = _aqNebulaImgReady ? _aqNebulaImg : (S2 ? S2.nebulaFallback : null);
        if (nebSpr) {
            const ns = 90 + nt * 320;
            c.save();
            c.translate(_aqShatterNebulaX, _aqShatterNebulaY);
            if (!_aqReducedMotion()) c.rotate(nt * 1.6);
            c.globalAlpha = (1 - nt) * 0.72 * bright;
            c.drawImage(nebSpr, -ns * 0.5, -ns * 0.5, ns, ns);
            c.restore();
        }
    }

    // Expanding shockwaves, refractive water pulses, astrolabe blooms, and finale star-craters.
    for (let i = 0; i < _aqBursts.length; i++) {
        const b = _aqBursts[i];
        if (!b.active || !_aqInView(b.x, b.y, b.r1 + 24)) continue;
        const t = b.age / b.life;
        const ease = 1 - (1 - t) * (1 - t);
        const r = b.r0 + (b.r1 - b.r0) * ease;
        const a = (1 - t) * bright;
        const col = b.pole < 0 ? '#8B6BFF' : (b.pole > 0 ? '#FFE9A8' : '#7FE7FF');

        if (b.kind === 7) {
            // 14c. Lingering glowing star-impact crater/scar from finale strike.
            c.globalAlpha = Math.min(1, a * 0.95);
            if (S2 && S2.crater && tier < 4) {
                const cs = b.r1 * (0.75 + 0.35 * ease);
                c.drawImage(S2.crater, b.x - cs, b.y - cs, cs * 2, cs * 2);
            }
            c.strokeStyle = '#7FE7FF';
            c.lineWidth = 2.4 * (1 - t) + 0.8;
            c.beginPath();
            c.arc(b.x, b.y, r, 0, Math.PI * 2);
            c.stroke();
            continue;
        }

        if (b.kind === 2) {
            // 9. Multi-ring refractive water shockwave (3 staggered concentric rings).
            const rings = tier < 2 ? 3 : (tier < 4 ? 2 : 1);
            for (let k = 0; k < rings; k++) {
                const kt = Math.max(0, t - k * 0.10);
                if (kt <= 0) continue;
                const kr = b.r0 + (b.r1 - b.r0) * (1 - (1 - kt) * (1 - kt));
                c.strokeStyle = k === 0 ? '#7FE7FF' : (k === 1 ? col : '#FFFFFF');
                c.lineWidth = (3.8 - k * 0.9) * (1 - kt) + 0.8;
                c.globalAlpha = Math.min(1, (1 - kt) * (0.9 - k * 0.18) * bright);
                c.beginPath();
                c.arc(b.x, b.y, kr, 0, Math.PI * 2);
                c.stroke();
            }
            continue;
        }

        if (b.kind === 5 && tier < 3 && S2) {
            // 5. Astrolabe bloom ring on summon & shatter.
            const astroSpr = _aqAstrolabeImgReady ? _aqAstrolabeImg : S2.astrolabeFallback;
            c.save();
            c.translate(b.x, b.y);
            if (!_aqReducedMotion()) c.rotate(b.rot + t * 0.9);
            c.globalAlpha = Math.min(1, a * 0.72);
            c.drawImage(astroSpr, -r, -r, r * 2, r * 2);
            c.restore();
        }

        if (b.kind === 1 && S2 && S2.aqGlyph && tier < 3) {
            c.globalAlpha = Math.min(1, a * 0.85);
            c.drawImage(S2.aqGlyph, b.x - r * 0.85, b.y - r * 0.85, r * 1.7, r * 1.7);
        }

        if (b.kind === 3 && tier < 3) {
            // Dual endpoint blast flash + star flare for Polarity Break.
            c.globalAlpha = Math.min(1, a * 0.9);
            const fl = r * 1.3;
            c.drawImage(b.pole < 0 ? S.starNeg : S.starPos, b.x - fl * 0.5, b.y - fl * 0.5, fl, fl);
        }

        c.globalAlpha = Math.min(1, a);
        c.strokeStyle = col;
        c.lineWidth = (b.kind === 4 ? 3.2 : 2.2) * (1 - t) + 0.8;
        c.beginPath();
        c.arc(b.x, b.y, Math.max(1, r), 0, Math.PI * 2);
        c.stroke();
    }
    c.restore();

    // 13b. Spinning faceted reflective glass shards with dynamic specular glint.
    const shCap = AQ_GFX_SHATTER_SHARDS[tier];
    for (let i = 0; i < shCap; i++) {
        const sh = _aqShards[i];
        if (!sh.active || !_aqInView(sh.x, sh.y, 44)) continue;
        const a = 1 - sh.age / sh.life;
        const glint = Math.abs(Math.sin(sh.rot * 2.2));
        c.save();
        c.translate(sh.x, sh.y);
        c.rotate(sh.rot);
        c.globalAlpha = a;
        c.fillStyle = glint > 0.78 ? '#FFFFFF' : AQ_SHARD_COLORS[sh.tint & 3];
        c.beginPath();
        c.moveTo(0, -sh.size);
        c.lineTo(sh.size * sh.aspect, 0);
        c.lineTo(0, sh.size * 0.85);
        c.lineTo(-sh.size * sh.aspect * 0.85, 0);
        c.closePath();
        c.fill();
        if (tier < 2 && glint > 0.65) {
            c.strokeStyle = '#FFFFFF';
            c.lineWidth = 1.2;
            c.stroke();
        }
        c.restore();
    }

    // 16. Multi-shape particle renderer: 4-point stars, oriented water droplets, crystal shards, and batched sparks.
    if (_aqFxOpt('particles')) {
        const pCap = AQ_GFX_MAX_PARTICLES[tier];
        c.save();
        c.globalCompositeOperation = 'lighter';
        if (tier < 3) {
            for (let i = 0; i < pCap; i++) {
                const p = _aqParticles[i];
                if (!p.active || p.shape === 3) continue;
                const f = 1 - p.age / p.life;
                const s = p.size * (0.55 + 0.65 * f);
                c.globalAlpha = f * 0.92;
                if (p.shape === 0) {
                    const spr = p.colorIdx === 0 ? S.starNeg : (p.colorIdx === 1 ? S.starPos : (p.colorIdx === 3 ? S.starMint : S.starDot));
                    c.drawImage(spr, p.x - s, p.y - s, s * 2, s * 2);
                } else if (p.shape === 1) {
                    c.save();
                    c.translate(p.x, p.y);
                    c.rotate(Math.atan2(p.vy, p.vx) + Math.PI * 0.5);
                    c.drawImage(S.droplet, -s * 0.55, -s * 0.85, s * 1.1, s * 1.7);
                    c.restore();
                } else {
                    c.save();
                    c.translate(p.x, p.y);
                    c.rotate(p.rot);
                    c.drawImage(S.shard, -s * 0.6, -s * 0.85, s * 1.2, s * 1.7);
                    c.restore();
                }
            }
        }
        // Batched diamond/spark pass (all spark particles + Tiers 3..4 fallback, at most 4 fill calls).
        c.globalAlpha = 0.88;
        for (let ci = 0; ci < 4; ci++) {
            c.fillStyle = AQ_PARTICLE_COLORS[ci];
            c.beginPath();
            let count = 0;
            for (let i = 0; i < pCap; i++) {
                const p = _aqParticles[i];
                if (!p.active || p.colorIdx !== ci) continue;
                if (tier < 3 && p.shape !== 3) continue;
                const s = p.size * (1 - (p.age / p.life) * 0.5);
                c.moveTo(p.x, p.y - s * 0.7);
                c.lineTo(p.x + s * 0.6, p.y);
                c.lineTo(p.x, p.y + s * 0.7);
                c.lineTo(p.x - s * 0.6, p.y);
                count++;
            }
            if (count > 0) c.fill();
        }
        c.restore();
    }
}

// 1. Ship dual-pole bullets: distinct core, energy shell, and wake trail per pole (both shape and color).
function _aqDrawBulletOverlay(b) {
    if (!b || !b._aqPole || typeof ctx === 'undefined') return;
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) return;
    const S = _aqSprites(0);
    if (!S) return;
    const tier = _aqGfxTier();
    const isNeg = b._aqPole < 0;
    const sz = Math.max(13, (b.size || 6) * 2.5);
    const bright = Math.min(1.2, _aqBright());

    // Distinct wake trail per pole: twin violet prongs (-) vs gold beaded ring wake (+).
    if (_aqFxOpt('trails') && tier < 4) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.62 * bright;
        if (isNeg) {
            ctx.strokeStyle = '#8B6BFF';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(b.x - 3.2, b.y + 2);
            ctx.lineTo(b.x - 5.2, b.y + sz * 0.85);
            ctx.moveTo(b.x + 3.2, b.y + 2);
            ctx.lineTo(b.x + 5.2, b.y + sz * 0.85);
            ctx.stroke();
            ctx.fillStyle = '#D6C6FF';
            ctx.fillRect(b.x - 1, b.y + 2, 2, sz * 0.72);
        } else {
            ctx.strokeStyle = '#FFE9A8';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(b.x, b.y + 2);
            ctx.lineTo(b.x, b.y + sz * 0.90);
            ctx.stroke();
            if (tier < 3) {
                ctx.beginPath();
                ctx.arc(b.x, b.y + sz * 0.48, 3.2, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    // Distinct sculpted energy shell + core per pole (always drawn so poles are readable at Tier 4 too).
    if (_aqFxOpt('glow') || tier >= 4) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, 0.92 * bright);
        ctx.drawImage(isNeg ? S.bulletNeg : S.bulletPos, b.x - sz * 0.5, b.y - sz * 0.5, sz, sz);
        ctx.restore();
    }
}

// Main world-space Aquarius draw entry point (called from js/render/core.js).
function _drawAquariusWorld(targetCtx) {
    if (typeof _aqState === 'undefined' || !_aqState) return;
    const hasTwinPole = typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an');
    const hasLibation = typeof _hasBuff === 'function' && _hasBuff('thien_ha_quan_dinh');
    if (!hasTwinPole && !hasLibation && _aqState.amphora.phase === 'idle') return;

    const c = targetCtx || (typeof ctx !== 'undefined' ? ctx : null);
    if (!c) return;
    const t0 = (typeof window !== 'undefined' && window._aqPerfOn && typeof performance !== 'undefined') ? performance.now() : 0;

    _aqWarmOneStage();
    const S = _aqSprites(0);
    const now = _aqNow();
    _aqStepVfxPools(now);

    if (hasTwinPole) _aqDrawEnemyMarks(c, S, now);
    _aqDrawAmphoraEntity(c, S, now);
    _aqDrawConstellationSky(c, S, now);

    // Every player-attack visual layer draws through _urielDrawCut so Uriel's barrier clips it cleanly.
    if (typeof _urielDrawCut === 'function' && c === (typeof ctx !== 'undefined' ? ctx : null)) {
        _urielDrawCut(function () {
            _aqDrawPourStream(c, S, now);
            _aqDrawPools(c, S, now);
            _aqDrawConstellationStrikes(c, S, now);
        });
    } else {
        _aqDrawPourStream(c, S, now);
        _aqDrawPools(c, S, now);
        _aqDrawConstellationStrikes(c, S, now);
    }

    if (t0 > 0) _aqRecordPerf('draw', performance.now() - t0);
}

// Ship-layer Aquarius draw entry point (called from js/render/core.js).
function _drawAquariusShip(targetCtx) {
    if (typeof _aqState === 'undefined' || !_aqState) return;
    const hasTwinPole = typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an');
    const hasLibation = typeof _hasBuff === 'function' && _hasBuff('thien_ha_quan_dinh');
    if (!hasTwinPole && !hasLibation) return;
    const c = targetCtx || (typeof ctx !== 'undefined' ? ctx : null);
    if (!c) return;
    const S = _aqSprites(0);
    _aqDrawShipOverlay(c, S, _aqNow(), hasTwinPole, hasLibation);
}

// 15. Skill G Astral Storm Matrix visuals (cohesive constellation and aurora language).
function _aqHasMatrixVisuals() {
    if (typeof window !== 'undefined' && window._runGameMode === 'showdown') return false;
    return typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an');
}

let _aqStarmapPat = null;
function _aqDrawMatrixBarrier(c, now, opacity, activeElapsed) {
    const S = _aqSprites(3);
    if (!S) return;
    const cw = typeof canvas !== 'undefined' ? canvas.width : 1280;
    const by = typeof boundaryY !== 'undefined' ? boundaryY : 860;
    const tier = _aqGfxTier();
    const bright = Math.min(1.2, _aqBright());
    const reduced = _aqReducedMotion();

    // Activation Aquarius astrolabe + double-wave glyph and aurora shockwave.
    if (activeElapsed >= 0 && activeElapsed < 1100) {
        const t = activeElapsed / 1100;
        const gSize = 150 + t * 280;
        const astroSpr = _aqAstrolabeImgReady ? _aqAstrolabeImg : S.astrolabeFallback;
        c.save();
        c.globalCompositeOperation = 'lighter';
        if (tier < 3 && astroSpr) {
            c.save();
            c.translate(cw * 0.5, by * 0.46);
            if (!reduced) c.rotate(t * 0.9);
            c.globalAlpha = (1 - t) * 0.45 * bright;
            c.drawImage(astroSpr, -gSize * 0.72, -gSize * 0.72, gSize * 1.44, gSize * 1.44);
            c.restore();
        }
        c.globalAlpha = (1 - t) * 0.80 * bright;
        c.drawImage(S.aqGlyph, cw * 0.5 - gSize * 0.5, by * 0.46 - gSize * 0.5, gSize, gSize);
        const r = t * Math.max(cw, by) * 0.65;
        c.strokeStyle = '#5CFFC9';
        c.lineWidth = 3.5 * (1 - t) + 1;
        c.beginPath();
        c.arc(cw * 0.5, by * 0.5, r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
    }

    // Subtle deep-indigo interior celestial tint.
    c.save();
    c.fillStyle = '#0E183A';
    c.globalAlpha = opacity * 0.16;
    c.fillRect(0, 0, cw, by);
    c.restore();

    // Drifting constellation starmap backdrop replacing the plain Skill G grid.
    if (_aqFxOpt('sigilBackdrop') && tier < 3) {
        if (!_aqStarmapPat && typeof c.createPattern === 'function') {
            _aqStarmapPat = c.createPattern(S.starmapTile, 'repeat');
        }
        if (_aqStarmapPat) {
            const off = reduced ? 0 : (now * 0.014) % 180;
            c.save();
            c.beginPath();
            c.rect(0, 0, cw, by);
            c.clip();
            c.globalAlpha = opacity * 0.25 * bright;
            c.translate(off, off * 0.6);
            c.fillStyle = _aqStarmapPat;
            c.fillRect(-180, -180, cw + 360, by + 360);
            c.restore();
        }
    }

    // Multi-layered scrolling aurora border ribbons + corner constellation stars.
    const ribbons = AQ_GFX_AURORA_RIBBONS[tier];
    c.save();
    const borderAlpha = Math.min(1, opacity / 0.5) * bright;
    if (ribbons === 0) {
        c.globalAlpha = borderAlpha;
        c.strokeStyle = '#378ADD';
        c.lineWidth = 4;
        c.strokeRect(4, 4, cw - 8, by - 8);
    } else {
        c.globalCompositeOperation = 'lighter';
        for (let r = 0; r < ribbons; r++) {
            const scroll = reduced ? (r * 90) : ((now * (0.04 + r * 0.016)) % 512);
            const thick = 6 + r * 3;
            c.globalAlpha = borderAlpha * (0.56 - r * 0.12);
            c.drawImage(S.auroraStrip, -scroll, 2 + r * 2, cw + 512, thick);
            c.drawImage(S.auroraStrip, -scroll, by - thick - r * 2, cw + 512, thick);
        }
        c.globalAlpha = borderAlpha * 0.72;
        c.strokeStyle = '#7FE7FF';
        c.lineWidth = 2;
        c.strokeRect(4, 4, cw - 8, by - 8);

        // Corner twinkling star nodes.
        if (_aqFxOpt('jewelTwinkle') && tier < 3) {
            const tw = reduced ? 1 : (0.7 + 0.3 * Math.sin(now * 0.008));
            const cs = 22 * tw;
            c.globalAlpha = borderAlpha * 0.85;
            c.drawImage(S.starMint, 8 - cs * 0.5, 8 - cs * 0.5, cs, cs);
            c.drawImage(S.starDot, cw - 8 - cs * 0.5, 8 - cs * 0.5, cs, cs);
            c.drawImage(S.starDot, 8 - cs * 0.5, by - 8 - cs * 0.5, cs, cs);
            c.drawImage(S.starMint, cw - 8 - cs * 0.5, by - 8 - cs * 0.5, cs, cs);
        }
    }
    c.restore();
}

function _aqDrawMatrixOrb(c, orb, now) {
    const S = _aqSprites(3);
    if (!S || !orb) return;
    const isNeg = Math.floor((orb.id || 0) * 1000) % 2 === 0;
    const sz = Math.max(14, (orb.size || 12) * 3.4);
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.drawImage(isNeg ? S.orbNeg : S.orbPos, orb.x - sz * 0.5, orb.y - sz * 0.5, sz, sz);
    if (_aqGfxTier() < 2 && !_aqReducedMotion()) {
        const ang = now * 0.003 + (orb.id || 0);
        const sx = orb.x + Math.cos(ang) * (sz * 0.36);
        const sy = orb.y + Math.sin(ang) * (sz * 0.36);
        c.drawImage(isNeg ? S.starNeg : S.starPos, sx - 6, sy - 6, 12, 12);
    }
    c.restore();
}

function _aqDrawMatrixLink(c, orb1, orb2, now) {
    const S = _aqSprites(3);
    const tier = _aqGfxTier();
    const segs = AQ_GFX_BOLT_SEGS[tier];
    const beat = _aqReducedMotion() ? 0 : Math.floor(now / 70);
    c.save();
    c.globalCompositeOperation = 'lighter';
    _aqDrawBoltSegment(c, orb1.x, orb1.y, orb2.x, orb2.y, segs, 14, beat * 29 + Math.floor((orb1.id || 0) * 100), '#8B6BFF', '#FFFFFF', 2.2, tier < 3, 0);
    if (S && tier < 3) {
        const mx = (orb1.x + orb2.x) * 0.5;
        const my = (orb1.y + orb2.y) * 0.5;
        c.drawImage(S.starMint, mx - 9, my - 9, 18, 18);
    }
    c.restore();
}

function _aqDrawMatrixCoilOverlay(c, coil, now) {
    const S = _aqSprites(3);
    const tier = _aqGfxTier();
    if (!S || tier >= 3 || !coil) return;
    const pole = typeof _aqState !== 'undefined' && _aqState ? _aqState.pole : -1;
    c.save();
    c.translate(coil.x, coil.y);
    c.scale(1, 0.45);
    if (!_aqReducedMotion()) c.rotate(-now * 0.0024);
    c.globalAlpha = 0.76;
    c.drawImage(pole < 0 ? S.armillaryNeg : S.armillaryPos, -44, -44, 88, 88);
    c.restore();
    if (tier < 2) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.65;
        c.drawImage(S.starDot, coil.x - 10, coil.y - 26, 20, 20);
        c.restore();
    }
}

function _aqDrawMatrixBoltOverlay(c, bolt) {
    const S = _aqSprites(3);
    if (!S || _aqGfxTier() >= 3 || !bolt) return;
    if (_aqFxOpt('trails') && bolt.trail && bolt.trail.length > 0) {
        const last = bolt.trail[0];
        c.drawImage(S.starDot, last.x - 8, last.y - 8, 16, 16);
    }
    if (bolt.empowered && _aqFxOpt('glow')) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.58;
        c.drawImage(S.glowPink, bolt.x - 26, bolt.y - 26, 52, 52);
        c.drawImage(S.glowMint, bolt.x - 20, bolt.y - 20, 40, 40);
        c.restore();
    }
}

function _aqEmitMatrixCoilStarBloom(x, y) {
    _aqSpawnBurst(x, y, 14, 84, 400, 1, 0);
    const tier = _aqGfxTier();
    const rays = tier === 0 ? 14 : (tier === 1 ? 10 : 5);
    for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        _aqSpawnParticle(x, y, Math.cos(a) * 0.24, Math.sin(a) * 0.24, 360, 6, i % 4, i % 2 === 0 ? 0 : 2, 0.012);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        AQ_GFX_MAX_BOLTS, AQ_GFX_BOLT_SEGS, AQ_GFX_BOLT_BRANCHES, AQ_GFX_MAX_PARTICLES,
        AQ_GFX_MAX_PUDDLES, AQ_GFX_MAX_SIPHONS, AQ_GFX_MAX_SCORCHES,
        AQ_GFX_AURORA_RIBBONS, AQ_GFX_POUR_GLYPHS, AQ_GFX_SHATTER_SHARDS, AQ_GFX_SATELLITES,
        AQ_CONSTELLATION_STARS, AQ_CONSTELLATION_EDGES,
        _aqSprites, _aqResetVfx,
        _aqEmitPoleFlipVfx, _aqEmitSurgeVfx, _aqEmitMarkExpireVfx,
        _aqEmitBreakVfx, _aqEmitChargeVfx, _aqEmitSummonStartVfx, _aqEmitSummonBurstVfx,
        _aqEmitLashVfx, _aqEmitPourVfx, _aqEmitPulseVfx,
        _aqEmitCoilResonanceVfx, _aqEmitOrbSiphonVfx, _aqEmitBonusPourReadyVfx,
        _aqEmitExtendVfx, _aqEmitCrackStartVfx, _aqEmitShatterVfx, _aqEmitFinaleStrikeVfx,
        _aqDrawBulletOverlay, _drawAquariusWorld, _drawAquariusShip,
        _aqHasMatrixVisuals, _aqDrawMatrixBarrier, _aqDrawMatrixOrb, _aqDrawMatrixLink,
        _aqDrawMatrixCoilOverlay, _aqDrawMatrixBoltOverlay, _aqEmitMatrixCoilStarBloom,
    };
}
