// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Aquarius sigil renderer: baked offscreen sprites, fixed VFX pools,
// 5-tier graphics scaling, Advanced Graphics toggles, and Astral Storm Matrix visuals.

const AQ_GFX_MAX_BOLTS = [24, 16, 10, 6, 4];
const AQ_GFX_BOLT_SEGS = [10, 8, 6, 4, 3];
const AQ_GFX_MAX_PARTICLES = [260, 170, 90, 50, 24];
const AQ_GFX_AURORA_RIBBONS = [3, 2, 1, 0, 0];
const AQ_GFX_POUR_GLYPHS = [24, 12, 0, 0, 0];
const AQ_GFX_SHATTER_SHARDS = [40, 26, 14, 8, 6];

// Real Aquarius constellation layout (normalized -1..1):
// Y-shaped Water Jar (gamma, zeta, pi, eta Aquarii) and flowing star stream below.
const AQ_CONSTELLATION_STARS = [
    [-0.14, -0.58, 4.2], // 0: Sadachbia (gamma)
    [0.02, -0.46, 4.8],  // 1: Zeta Aquarii (center of Water Jar)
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

let _aqSpriteCache = null;
let _aqAmphoraImg = null;
let _aqAmphoraImgReady = false;
let _aqAmphoraImgFailed = false;
let _aqLastFxClock = 0;

// Fixed pools (zero per-frame allocations).
const _aqParticles = [];
for (let i = 0; i < 260; i++) {
    _aqParticles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, size: 2, colorIdx: 0 });
}
let _aqParticleCursor = 0;

const _aqBolts = [];
for (let i = 0; i < 24; i++) {
    _aqBolts.push({ active: false, x1: 0, y1: 0, x2: 0, y2: 0, age: 0, life: 0, kind: 0, pole: -1, seed: i });
}
let _aqBoltCursor = 0;

const _aqBursts = [];
for (let i = 0; i < 12; i++) {
    _aqBursts.push({ active: false, x: 0, y: 0, r0: 8, r1: 60, age: 0, life: 0, kind: 0, pole: 0 });
}
let _aqBurstCursor = 0;

const _aqSiphons = [];
for (let i = 0; i < 12; i++) {
    _aqSiphons.push({ active: false, x1: 0, y1: 0, x2: 0, y2: 0, age: 0, life: 0 });
}
let _aqSiphonCursor = 0;


const _aqShards = [];
for (let i = 0; i < 40; i++) {
    _aqShards.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, size: 8, age: 0, life: 0, tint: 0 });
}

const _aqFinaleStrikes = [];
for (let i = 0; i < 10; i++) {
    _aqFinaleStrikes.push({ active: false, x: 0, y: 0, age: 0, life: 0, seed: i });
}
let _aqFinaleCursor = 0;

// Performance ring buffer (240 samples, active only when window._aqPerfOn is true).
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
    if (typeof _aqState !== 'undefined') return _aqState.clock;
    return 0;
}

function _aqNoise(n) {
    if (typeof _sgNoise === 'function') return _sgNoise(n);
    const v = Math.sin(n * 12.9898) * 43758.5453;
    return v - Math.floor(v);
}

function _aqGfxTier() {
    const lv = (typeof window !== 'undefined' && typeof window._gfxLevel === 'number')
        ? window._gfxLevel
        : (typeof _gfxLevel === 'number' ? _gfxLevel : 0);
    return Math.max(0, Math.min(4, lv | 0));
}

function _aqFxOpt(key) {
    if (typeof window === 'undefined' || !window._fxOpts) return true;
    return window._fxOpts[key] !== false;
}

function _aqBright() {
    if (typeof window !== 'undefined' && Number.isFinite(window._fxBrightMul)) {
        return Math.max(0.2, Math.min(2, window._fxBrightMul));
    }
    return 1;
}

function _aqFlashMul() {
    if (!_aqFxOpt('screenFlash')) return 0;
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
    _aqSiphonCursor = 0;
    _aqFinaleCursor = 0;
    for (let i = 0; i < _aqParticles.length; i++) _aqParticles[i].active = false;
    for (let i = 0; i < _aqBolts.length; i++) _aqBolts[i].active = false;
    for (let i = 0; i < _aqBursts.length; i++) _aqBursts[i].active = false;
    for (let i = 0; i < _aqSiphons.length; i++) _aqSiphons[i].active = false;
    for (let i = 0; i < _aqShards.length; i++) _aqShards[i].active = false;
    for (let i = 0; i < _aqFinaleStrikes.length; i++) _aqFinaleStrikes[i].active = false;
}
if (typeof _registerFxPoolReset === 'function') _registerFxPoolReset(_aqResetVfx);

function _aqLoadAmphoraImage() {
    if (_aqAmphoraImg || _aqAmphoraImgFailed || typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = function () { _aqAmphoraImgReady = true; };
    img.onerror = function () { _aqAmphoraImgFailed = true; };
    img.src = 'assets/images/game/effects/aquarius-amphora.png';
    _aqAmphoraImg = img;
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

function _aqPaintProceduralAmphora(g, w, h) {
    g.save();
    g.translate(w / 2, h / 2);
    const s = w / 256;
    g.scale(s, s);

    // Curved Greek handles.
    g.strokeStyle = '#9BC8EE';
    g.lineWidth = 7;
    g.lineCap = 'round';
    for (const dir of [-1, 1]) {
        g.beginPath();
        g.moveTo(dir * 26, -74);
        g.bezierCurveTo(dir * 72, -88, dir * 74, -22, dir * 50, -6);
        g.stroke();
        g.strokeStyle = '#E8F7FF';
        g.lineWidth = 2.2;
        g.stroke();
        g.strokeStyle = '#9BC8EE';
        g.lineWidth = 7;
    }

    // Translucent crystal body silhouette.
    const bodyGrad = g.createLinearGradient(-56, -40, 56, 60);
    bodyGrad.addColorStop(0, 'rgba(127,231,255,0.42)');
    bodyGrad.addColorStop(0.28, 'rgba(210,245,255,0.16)');
    bodyGrad.addColorStop(0.72, 'rgba(55,138,221,0.22)');
    bodyGrad.addColorStop(1, 'rgba(180,235,255,0.46)');

    g.beginPath();
    g.moveTo(-26, -98);
    g.quadraticCurveTo(-20, -82, -22, -56);
    g.bezierCurveTo(-56, -34, -60, 26, -30, 82);
    g.lineTo(-22, 94);
    g.lineTo(22, 94);
    g.lineTo(30, 82);
    g.bezierCurveTo(60, 26, 56, -34, 22, -56);
    g.quadraticCurveTo(20, -82, 26, -98);
    g.closePath();
    g.fillStyle = bodyGrad;
    g.fill();
    g.strokeStyle = '#A8DEFF';
    g.lineWidth = 3;
    g.stroke();

    // Silver-blue rim and base pedestal.
    const rimGrad = g.createLinearGradient(-34, -104, 34, -92);
    rimGrad.addColorStop(0, '#5A8EC0');
    rimGrad.addColorStop(0.5, '#E4F6FF');
    rimGrad.addColorStop(1, '#4C7DAE');
    g.fillStyle = rimGrad;
    g.beginPath();
    g.ellipse(0, -98, 32, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#CBEBFF';
    g.lineWidth = 1.6;
    g.stroke();

    g.beginPath();
    g.ellipse(0, 96, 28, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Double parallel zigzag Aquarius filigree across shoulder.
    g.strokeStyle = '#D6F3FF';
    g.lineWidth = 2.4;
    _aqPaintZigzagWave(g, -46, -24, 92, 6, 4);
    _aqPaintZigzagWave(g, -48, -12, 96, 6, 4);

    // Specular highlight and embedded stars.
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(-34, 8);
    g.quadraticCurveTo(-36, 42, -18, 72);
    g.stroke();

    g.fillStyle = '#FFFFFF';
    const stars = [[-22, -40, 2.2], [26, -34, 2.6], [30, 28, 3.0], [-18, 46, 2.0]];
    for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        g.beginPath();
        g.arc(st[0], st[1], st[2], 0, Math.PI * 2);
        g.fill();
    }
    g.restore();
}

function _aqSprites() {
    if (_aqSpriteCache) return _aqSpriteCache;
    if (typeof document === 'undefined') return null;
    _aqLoadAmphoraImage();

    const makeGlow = (hex, r0, r1, c0, c1, c2) => _aqBake(r1 * 2, r1 * 2, (g, w) => {
        const c = w / 2;
        const gr = g.createRadialGradient(c, c, r0, c, c, r1);
        gr.addColorStop(0, c0);
        gr.addColorStop(0.45, c1);
        gr.addColorStop(1, c2);
        g.fillStyle = gr;
        g.fillRect(0, 0, w, w);
    });

    const glowBlue = makeGlow('#378ADD', 2, 64, 'rgba(255,255,255,0.9)', 'rgba(127,231,255,0.45)', 'rgba(55,138,221,0)');
    const glowNeg = makeGlow('#8B6BFF', 2, 48, 'rgba(255,255,255,0.9)', 'rgba(139,107,255,0.52)', 'rgba(139,107,255,0)');
    const glowPos = makeGlow('#FFE9A8', 2, 48, 'rgba(255,255,255,0.95)', 'rgba(255,233,168,0.55)', 'rgba(255,233,168,0)');
    const glowMint = makeGlow('#5CFFC9', 1, 36, 'rgba(255,255,255,0.85)', 'rgba(92,255,201,0.45)', 'rgba(92,255,201,0)');
    const glowPink = makeGlow('#FF6BD6', 1, 36, 'rgba(255,255,255,0.85)', 'rgba(255,107,214,0.42)', 'rgba(255,107,214,0)');

    // 8 pre-baked rotation frames for negative and positive polarity marks (1 drawImage per enemy).
    const markNeg = [];
    const markPos = [];
    for (let f = 0; f < 8; f++) {
        const rot = (f / 8) * Math.PI * 2;
        markNeg.push(_aqBake(48, 48, (g) => {
            g.translate(24, 24);
            const bg = g.createRadialGradient(0, 0, 2, 0, 0, 20);
            bg.addColorStop(0, 'rgba(139,107,255,0.34)');
            bg.addColorStop(1, 'rgba(139,107,255,0)');
            g.fillStyle = bg;
            g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill();
            g.save();
            g.rotate(rot);
            g.strokeStyle = '#8B6BFF';
            g.lineWidth = 2.4;
            g.beginPath(); g.arc(0, 0, 15, 0.2, Math.PI - 0.35); g.stroke();
            g.beginPath(); g.arc(0, 0, 15, Math.PI + 0.2, Math.PI * 2 - 0.35); g.stroke();
            g.strokeStyle = '#E8E0FF';
            g.lineWidth = 1.1;
            g.beginPath(); g.arc(0, 0, 12.5, 0.4, Math.PI - 0.55); g.stroke();
            g.restore();
            g.strokeStyle = '#FFFFFF';
            g.lineWidth = 2.6;
            g.lineCap = 'round';
            g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.stroke();
        }));
        markPos.push(_aqBake(48, 48, (g) => {
            g.translate(24, 24);
            const bg = g.createRadialGradient(0, 0, 2, 0, 0, 20);
            bg.addColorStop(0, 'rgba(255,233,168,0.38)');
            bg.addColorStop(1, 'rgba(255,233,168,0)');
            g.fillStyle = bg;
            g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill();
            g.save();
            g.rotate(-rot);
            g.strokeStyle = '#FFE9A8';
            g.lineWidth = 2.4;
            g.beginPath(); g.arc(0, 0, 15, 0.2, Math.PI - 0.35); g.stroke();
            g.beginPath(); g.arc(0, 0, 15, Math.PI + 0.2, Math.PI * 2 - 0.35); g.stroke();
            g.strokeStyle = '#FFFFFF';
            g.lineWidth = 1.1;
            g.beginPath(); g.arc(0, 0, 12.5, 0.4, Math.PI - 0.55); g.stroke();
            g.restore();
            g.strokeStyle = '#FFFFFF';
            g.lineWidth = 2.6;
            g.lineCap = 'round';
            g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.moveTo(0, -6); g.lineTo(0, 6); g.stroke();
        }));
    }

    // Procedural fallback amphora sprite.
    const amphoraFallback = _aqBake(256, 256, _aqPaintProceduralAmphora);

    // Zone ring sprite with double-zigzag Aquarius perimeter and very faint interior wash.
    const zoneRing = _aqBake(512, 512, (g) => {
        const c = 256, r = 238;
        const fill = g.createRadialGradient(c, c, r * 0.2, c, c, r);
        fill.addColorStop(0, 'rgba(55,138,221,0.03)');
        fill.addColorStop(0.85, 'rgba(127,231,255,0.06)');
        fill.addColorStop(1, 'rgba(127,231,255,0)');
        g.fillStyle = fill;
        g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();

        g.strokeStyle = 'rgba(127,231,255,0.52)';
        g.lineWidth = 2.0;
        const teeth = 48;
        for (const band of [0, 8]) {
            g.beginPath();
            for (let i = 0; i <= teeth * 2; i++) {
                const a = (i / (teeth * 2)) * Math.PI * 2;
                const rr = r - band + (i % 2 === 0 ? 4 : -4);
                const px = c + Math.cos(a) * rr;
                const py = c + Math.sin(a) * rr;
                if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
            }
            g.closePath();
            g.stroke();
            g.strokeStyle = 'rgba(92,255,201,0.34)';
            g.lineWidth = 1.4;
        }
    });

    // Armillary rings (negative violet and positive gold) with degree ticks.
    const makeArmillary = (mainColor, accentColor) => _aqBake(220, 220, (g) => {
        const c = 110, r = 92;
        g.translate(c, c);
        g.strokeStyle = mainColor;
        g.lineWidth = 2.6;
        g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = accentColor;
        g.lineWidth = 1.1;
        g.beginPath(); g.arc(0, 0, r - 6, 0, Math.PI * 2); g.stroke();
        for (let i = 0; i < 36; i++) {
            const a = (i / 36) * Math.PI * 2;
            const len = i % 3 === 0 ? 9 : 4.5;
            g.beginPath();
            g.moveTo(Math.cos(a) * (r - len), Math.sin(a) * (r - len));
            g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            g.stroke();
        }
    });
    const armillaryNeg = makeArmillary('rgba(139,107,255,0.85)', 'rgba(127,231,255,0.55)');
    const armillaryPos = makeArmillary('rgba(255,233,168,0.9)', 'rgba(92,255,201,0.55)');

    // Finale lightning column strip (baked once, stretched vertically).
    const pourNeg = _aqBake(128, 64, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, 'rgba(139,107,255,0)');
        gr.addColorStop(0.14, 'rgba(139,107,255,0.62)');
        gr.addColorStop(0.32, 'rgba(127,231,255,0.78)');
        gr.addColorStop(0.5, 'rgba(255,255,255,0.94)');
        gr.addColorStop(0.68, 'rgba(127,231,255,0.78)');
        gr.addColorStop(0.86, 'rgba(92,255,201,0.58)');
        gr.addColorStop(1, 'rgba(139,107,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
    });
    // Aquarius double-wave glyph sprite (used for Polarity Break blooms & Skill G activation).
    const aqGlyph = _aqBake(160, 160, (g) => {
        g.translate(80, 80);
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.strokeStyle = 'rgba(127,231,255,0.55)';
        g.lineWidth = 8;
        _aqPaintZigzagWave(g, -54, -14, 108, 12, 3);
        _aqPaintZigzagWave(g, -54, 14, 108, 12, 3);
        g.strokeStyle = '#FFFFFF';
        g.lineWidth = 2.6;
        _aqPaintZigzagWave(g, -54, -14, 108, 12, 3);
        _aqPaintZigzagWave(g, -54, 14, 108, 12, 3);
    });

    // Star sprite for orbiting satellites, constellation stars, and Skill G coil blooms.
    const starDot = _aqBake(40, 40, (g) => {
        const c = 20;
        const gr = g.createRadialGradient(c, c, 1, c, c, 18);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.35, 'rgba(127,231,255,0.75)');
        gr.addColorStop(1, 'rgba(55,138,221,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 40, 40);
        g.strokeStyle = '#FFFFFF';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(c - 12, c); g.lineTo(c + 12, c);
        g.moveTo(c, c - 12); g.lineTo(c, c + 12);
        g.stroke();
    });

    // Skill G Astral Storm Matrix: aurora border ribbon strip and starmap tile.
    const auroraStrip = _aqBake(512, 24, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, '#378ADD');
        gr.addColorStop(0.22, '#8B6BFF');
        gr.addColorStop(0.45, '#5CFFC9');
        gr.addColorStop(0.68, '#FF6BD6');
        gr.addColorStop(0.86, '#FFE9A8');
        gr.addColorStop(1, '#378ADD');
        g.fillStyle = gr;
        g.fillRect(0, 4, w, h - 8);
    });

    const starmapTile = _aqBake(180, 180, (g) => {
        const pts = [[24, 30], [88, 18], [146, 48], [62, 92], [134, 118], [32, 150], [108, 162]];
        g.strokeStyle = 'rgba(127,231,255,0.22)';
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(24, 30); g.lineTo(88, 18); g.lineTo(146, 48); g.lineTo(134, 118); g.lineTo(108, 162);
        g.moveTo(88, 18); g.lineTo(62, 92); g.lineTo(32, 150);
        g.moveTo(62, 92); g.lineTo(134, 118);
        g.stroke();
        g.fillStyle = 'rgba(220,250,255,0.68)';
        for (let i = 0; i < pts.length; i++) {
            g.beginPath(); g.arc(pts[i][0], pts[i][1], i % 2 === 0 ? 1.8 : 1.3, 0, Math.PI * 2); g.fill();
        }
    });

    // Polarity-tinted Skill G Energy Orbs.
    const makeOrb = (inner, mid, outer) => _aqBake(48, 48, (g) => {
        const c = 24;
        const gr = g.createRadialGradient(c, c, 1, c, c, 16);
        gr.addColorStop(0, '#FFFFFF');
        gr.addColorStop(0.42, inner);
        gr.addColorStop(0.78, mid);
        gr.addColorStop(1, outer);
        g.fillStyle = gr;
        g.beginPath(); g.arc(c, c, 16, 0, Math.PI * 2); g.fill();
    });
    const orbNeg = makeOrb('#B59EFF', '#8B6BFF', 'rgba(139,107,255,0)');
    const orbPos = makeOrb('#FFF6D4', '#FFE9A8', 'rgba(255,233,168,0)');

    _aqSpriteCache = {
        glowBlue, glowNeg, glowPos, glowMint, glowPink,
        markNeg, markPos, amphoraFallback, zoneRing,
        armillaryNeg, armillaryPos, pourNeg,
        aqGlyph, starDot, auroraStrip, starmapTile, orbNeg, orbPos,
    };
    return _aqSpriteCache;
}

// Pool emitters called from js/skills/sigil-aquarius.js.
function _aqSpawnParticle(x, y, vx, vy, life, size, colorIdx) {
    if (!_aqFxOpt('particles')) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const cap = AQ_GFX_MAX_PARTICLES[_aqGfxTier()];
    if (cap <= 0) return;
    const idx = _aqParticleCursor % cap;
    _aqParticleCursor = (idx + 1) % cap;
    const p = _aqParticles[idx];
    p.active = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.age = 0; p.life = life; p.size = size; p.colorIdx = colorIdx;
}

function _aqSpawnBolt(x1, y1, x2, y2, life, kind, pole) {
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) return;
    const cap = AQ_GFX_MAX_BOLTS[_aqGfxTier()];
    if (cap <= 0) return;
    const idx = _aqBoltCursor % cap;
    _aqBoltCursor = (idx + 1) % cap;
    const b = _aqBolts[idx];
    b.active = true;
    b.x1 = x1; b.y1 = y1; b.x2 = x2; b.y2 = y2;
    b.age = 0; b.life = life; b.kind = kind; b.pole = pole;
    b.seed = (b.seed + 17) & 1023;
}

function _aqSpawnBurst(x, y, r0, r1, life, kind, pole) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const b = _aqBursts[_aqBurstCursor];
    _aqBurstCursor = (_aqBurstCursor + 1) % _aqBursts.length;
    b.active = true;
    b.x = x; b.y = y; b.r0 = r0; b.r1 = r1;
    b.age = 0; b.life = life; b.kind = kind; b.pole = pole;
}

function _aqEmitBreakVfx(x1, y1, x2, y2, isSingle) {
    if (!isSingle) {
        _aqSpawnBolt(x1, y1, x2, y2, 260, 1, 0);
        _aqSpawnBurst(x1, y1, 10, 52, 280, 1, -1);
        _aqSpawnBurst(x2, y2, 10, 52, 280, 1, 1);
    } else {
        _aqSpawnBurst(x1, y1, 12, 64, 300, 1, 0);
    }
    const tier = _aqGfxTier();
    const count = tier === 0 ? 12 : (tier === 1 ? 8 : (tier === 2 ? 5 : 3));
    const dx = x2 - x1, dy = y2 - y1;
    const baseAng = isSingle ? 0 : Math.atan2(dy, dx);
    for (let i = 0; i < count; i++) {
        const ang = isSingle ? (i / count) * Math.PI * 2 : baseAng + (i % 2 === 0 ? 0 : Math.PI) + (_aqNoise(i * 11.3 + x1) - 0.5) * 0.9;
        const spd = 0.14 + _aqNoise(i * 7.7 + y1) * 0.22;
        const px = isSingle ? x1 : (i % 2 === 0 ? x1 : x2);
        const py = isSingle ? y1 : (i % 2 === 0 ? y1 : y2);
        _aqSpawnParticle(px, py, Math.cos(ang) * spd, Math.sin(ang) * spd, 250 + (i % 3) * 60, 2.5, i % 3);
    }
}

function _aqEmitLashVfx(ax, ay, tx, ty, pole, idx) {
    const ox = ax + ((idx % 2 === 0) ? -22 : 22);
    const oy = ay - 36 + (idx % 3) * 14;
    _aqSpawnBolt(ox, oy, tx, ty, 200, 0, pole);
    _aqSpawnParticle(tx, ty, ((idx % 2) - 0.5) * 0.2, -0.1, 220, 2.2, pole < 0 ? 0 : 1);
}

// splash where the stream lands; the ring spans the real hit radius
function _aqEmitPourVfx(tx, ty, radius, pole) {
    _aqSpawnBurst(tx, ty, 10, radius, 380, 1, pole);
    const pCount = _aqGfxTier() < 2 ? 12 : 4;
    for (let i = 0; i < pCount; i++) {
        const vx = (_aqNoise(i * 13.7 + tx) - 0.5) * 0.36;
        const vy = -0.08 - _aqNoise(i * 4.3 + ty) * 0.16;
        _aqSpawnParticle(tx + vx * 60, ty, vx, vy, 360, 2.8, pole < 0 ? 0 : 1);
    }
}

function _aqEmitPulseVfx(ax, ay, radius, pole) {
    _aqSpawnBurst(ax, ay, 24, radius, 420, 2, pole);
}

function _aqEmitSummonBurstVfx(ax, ay, radius) {
    _aqSpawnBurst(ax, ay, 18, radius * 0.65, 450, 2, 0);
}

function _aqEmitCoilResonanceVfx(ax, ay, cx, cy) {
    _aqSpawnBolt(ax, ay, cx, cy, 320, 2, 0);
    _aqSpawnBurst(cx, cy, 12, 58, 320, 1, 0);
}

function _aqEmitOrbSiphonVfx(ox, oy, ax, ay) {
    const s = _aqSiphons[_aqSiphonCursor];
    _aqSiphonCursor = (_aqSiphonCursor + 1) % _aqSiphons.length;
    s.active = true;
    s.x1 = ox; s.y1 = oy; s.x2 = ax; s.y2 = ay;
    s.age = 0; s.life = 340;
}

function _aqEmitCrackStartVfx(ax, ay) {
    _aqSpawnBurst(ax, ay, 14, 72, 560, 1, 0);
}

function _aqEmitShatterVfx(ax, ay) {
    const cap = AQ_GFX_SHATTER_SHARDS[_aqGfxTier()];
    for (let i = 0; i < cap; i++) {
        const sh = _aqShards[i];
        const ang = (i / cap) * Math.PI * 2 + _aqNoise(i * 7.1) * 0.3;
        const spd = 0.14 + _aqNoise(i * 11.7) * 0.30;
        sh.active = true;
        sh.x = ax + Math.cos(ang) * 18;
        sh.y = ay + Math.sin(ang) * 28;
        sh.vx = Math.cos(ang) * spd;
        sh.vy = Math.sin(ang) * spd - 0.06;
        sh.rot = ang;
        sh.vrot = (_aqNoise(i * 5.9) - 0.5) * 0.014;
        sh.size = 6 + (i % 4) * 3;
        sh.age = 0;
        sh.life = 680 + (i % 5) * 80;
        sh.tint = i % 3;
    }
    _aqSpawnBurst(ax, ay, 20, 150, 480, 2, 0);
}

function _aqEmitFinaleStrikeVfx(tx, ty, idx) {
    const st = _aqFinaleStrikes[_aqFinaleCursor];
    _aqFinaleCursor = (_aqFinaleCursor + 1) % _aqFinaleStrikes.length;
    st.active = true;
    st.x = tx; st.y = ty; st.age = 0; st.life = 420; st.seed = idx * 37;
    _aqSpawnBurst(tx, ty, 12, 74, 340, 1, idx % 2 === 0 ? -1 : 1);
}

// Step all VFX pools using _fxNow() delta so pause/cutscenes freeze animations cleanly.
function _aqStepVfxPools(now) {
    let dt = _aqLastFxClock > 0 ? Math.max(0, Math.min(60, now - _aqLastFxClock)) : 16.67;
    _aqLastFxClock = now;
    if (dt <= 0) return;

    const pCap = AQ_GFX_MAX_PARTICLES[_aqGfxTier()];
    for (let i = 0; i < _aqParticles.length; i++) {
        const p = _aqParticles[i];
        if (!p.active) continue;
        if (i >= pCap) { p.active = false; continue; }
        p.age += dt;
        if (p.age >= p.life) { p.active = false; continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
        p.vy *= 0.985;
    }
    for (let i = 0; i < _aqBolts.length; i++) {
        const b = _aqBolts[i];
        if (!b.active) continue;
        b.age += dt;
        if (b.age >= b.life) b.active = false;
    }
    for (let i = 0; i < _aqBursts.length; i++) {
        const b = _aqBursts[i];
        if (!b.active) continue;
        b.age += dt;
        if (b.age >= b.life) b.active = false;
    }
    for (let i = 0; i < _aqSiphons.length; i++) {
        const s = _aqSiphons[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) s.active = false;
    }
    for (let i = 0; i < _aqShards.length; i++) {
        const sh = _aqShards[i];
        if (!sh.active) continue;
        sh.age += dt;
        if (sh.age >= sh.life) { sh.active = false; continue; }
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vy += 0.00025 * dt;
        sh.rot += sh.vrot * dt;
    }
    for (let i = 0; i < _aqFinaleStrikes.length; i++) {
        const st = _aqFinaleStrikes[i];
        if (!st.active) continue;
        st.age += dt;
        if (st.age >= st.life) st.active = false;
    }
}

function _aqInView(x, y, margin) {
    const cw = typeof canvas !== 'undefined' ? canvas.width : 1280;
    const ch = typeof canvas !== 'undefined' ? canvas.height : 900;
    return x >= -margin && x <= cw + margin && y >= -margin && y <= ch + margin;
}

// Draw jagged deterministic lightning segment with gfx-level segment budget.
function _aqDrawBoltSegment(c, x1, y1, x2, y2, segs, amp, seed, outerColor, coreColor, lineW, dualHelix) {
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) return;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const nx = -dy / len, ny = dx / len;

    if (dualHelix) {
        c.strokeStyle = '#8B6BFF';
        c.lineWidth = lineW * 1.15;
        c.beginPath();
        c.moveTo(x1, y1);
        for (let i = 1; i < segs; i++) {
            const t = i / segs;
            const wave = Math.sin(t * Math.PI * 3) * amp * 0.75;
            c.lineTo(x1 + dx * t + nx * wave, y1 + dy * t + ny * wave);
        }
        c.lineTo(x2, y2);
        c.stroke();

        c.strokeStyle = '#FFE9A8';
        c.lineWidth = lineW * 1.15;
        c.beginPath();
        c.moveTo(x1, y1);
        for (let i = 1; i < segs; i++) {
            const t = i / segs;
            const wave = -Math.sin(t * Math.PI * 3) * amp * 0.75;
            c.lineTo(x1 + dx * t + nx * wave, y1 + dy * t + ny * wave);
        }
        c.lineTo(x2, y2);
        c.stroke();
    } else {
        c.strokeStyle = outerColor;
        c.lineWidth = lineW * 2.1;
        c.beginPath();
        c.moveTo(x1, y1);
        for (let i = 1; i < segs; i++) {
            const t = i / segs;
            const off = (_aqNoise(seed + i * 7.31) - 0.5) * amp;
            c.lineTo(x1 + dx * t + nx * off, y1 + dy * t + ny * off);
        }
        c.lineTo(x2, y2);
        c.stroke();
    }

    if (coreColor) {
        c.strokeStyle = coreColor;
        c.lineWidth = Math.max(1, lineW * 0.65);
        c.beginPath();
        c.moveTo(x1, y1);
        for (let i = 1; i < segs; i++) {
            const t = i / segs;
            const off = (_aqNoise(seed + i * 7.31) - 0.5) * (dualHelix ? amp * 0.3 : amp);
            c.lineTo(x1 + dx * t + nx * off, y1 + dy * t + ny * off);
        }
        c.lineTo(x2, y2);
        c.stroke();
    }
}

// Draw polarity marks on enemies (1 drawImage per enemy using pre-baked animated frames).
function _aqDrawEnemyMarks(c, S, now) {
    if (typeof enemies === 'undefined' || !S) return;
    const frame = Math.floor(now / 90) & 7;
    const clock = _aqState.clock;
    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || !e._aqPole || (e._aqPoleEnd || 0) <= clock) continue;
        if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) continue;
        const remain = e._aqPoleEnd - clock;
        const fade = remain < 1000 ? Math.max(0.15, remain / 1000) : 1;
        const spr = e._aqPole < 0 ? S.markNeg[frame] : S.markPos[frame];
        const sz = Math.max(26, Math.min(54, (e.size || 24) * 1.15));
        if (fade < 0.99) c.globalAlpha = fade;
        c.drawImage(spr, e.x - sz * 0.5, e.y - sz * 0.5, sz, sz);
        if (fade < 0.99) c.globalAlpha = 1;
    }
}

// Draw ship wing emitters and floating mini-amphora charge meter.
function _aqDrawShipOverlay(c, S, now, hasTwinPole, hasLibation) {
    if (typeof player === 'undefined' || !S) return;
    if (!Number.isFinite(player.x) || !Number.isFinite(player.y)) return;
    const tier = _aqGfxTier();
    const glowOn = _aqFxOpt('glow');
    const pw = player.width || 40;
    const ph = player.height || 40;

    if (hasTwinPole) {
        const isNeg = _aqState.pole < 0;
        const lx = player.x - pw * 0.58;
        const rx = player.x + pw * 0.58;
        const ey = player.y + 2;
        if (glowOn && tier < 4) {
            c.globalAlpha = isNeg ? 0.85 : 0.25;
            c.drawImage(S.glowNeg, lx - 14, ey - 14, 28, 28);
            c.globalAlpha = isNeg ? 0.25 : 0.85;
            c.drawImage(S.glowPos, rx - 14, ey - 14, 28, 28);
            c.globalAlpha = 1;
        }
        c.fillStyle = isNeg ? '#C7B8FF' : 'rgba(139,107,255,0.45)';
        c.beginPath(); c.arc(lx, ey, isNeg ? 3.8 : 2.3, 0, Math.PI * 2); c.fill();
        c.fillStyle = isNeg ? 'rgba(255,233,168,0.45)' : '#FFF6D6';
        c.beginPath(); c.arc(rx, ey, isNeg ? 2.3 : 3.8, 0, Math.PI * 2); c.fill();

        // Compact Storm Authority stack indicator dots below ship wings when stacks > 0.
        if (_aqState.surgeStacks > 0 && tier < 4) {
            const shown = Math.min(10, _aqState.surgeStacks);
            const span = shown * 6;
            const sy = player.y + ph * 0.62 + 10;
            c.fillStyle = _aqState.amphora.phase !== 'idle' ? '#5CFFC9' : '#7FE7FF';
            c.beginPath();
            for (let i = 0; i < shown; i++) {
                const dx = player.x - span * 0.5 + i * 6 + 3;
                c.moveTo(dx + 2, sy);
                c.arc(dx, sy, 2, 0, Math.PI * 2);
            }
            c.fill();
        }
    }

    // Mini amphora charge meter floating behind ship tail (never overlaps overhead sigil rings).
    if (hasLibation && _aqState.amphora.phase === 'idle') {
        const fill = Math.max(0, Math.min(1, _aqState.charge / AQ_AMPHORA_CHARGE_MAX));
        const bob = Math.sin(now * 0.004) * 2.5;
        const vib = fill >= 0.99 ? Math.sin(now * 0.055) * 2.2 : 0;
        const mx = player.x + pw * 0.72 + vib;
        const my = player.y + ph * 0.36 + bob;
        const sz = 36;

        // Rising liquid level inside mini amphora belly.
        if (fill > 0.01) {
            const liqH = 14 * fill;
            const liqY = my + 11 - liqH;
            c.fillStyle = fill >= 0.75 ? 'rgba(92,255,201,0.82)' : 'rgba(127,231,255,0.75)';
            c.fillRect(mx - 6.5, liqY, 13, liqH);
            // Wave crest.
            c.fillStyle = '#FFFFFF';
            c.fillRect(mx - 6.5, liqY, 13, 1.5);
            if (fill >= 0.75 && tier < 3) {
                const bPhase = (now * 0.006) % 1;
                c.fillStyle = 'rgba(255,255,255,0.9)';
                c.beginPath();
                c.arc(mx - 2 + Math.sin(now * 0.01) * 2, my + 9 - bPhase * liqH, 1.4, 0, Math.PI * 2);
                c.fill();
            }
        }
        const bodySpr = _aqAmphoraImgReady ? _aqAmphoraImg : S.amphoraFallback;
        c.drawImage(bodySpr, mx - sz * 0.5, my - sz * 0.5, sz, sz);
        if (glowOn && fill >= 0.75 && tier < 3) {
            c.globalAlpha = 0.25 + 0.2 * Math.sin(now * 0.01);
            c.drawImage(S.glowMint, mx - 24, my - 24, 48, 48);
            c.globalAlpha = 1;
        }
    }
}

// Draw the Astral Amphora body, sloshing liquid, armillary rings, zone, and satellites.
function _aqDrawAmphoraEntity(c, S, now) {
    const a = _aqState.amphora;
    if (a.phase === 'idle' || a.phase === 'constellation') return;
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) return;

    const tier = _aqGfxTier();
    const glowOn = _aqFxOpt('glow');
    const bright = _aqBright();
    const isPhone = typeof window !== 'undefined' && window._deviceTier === 'phone';
    const baseSize = isPhone ? 108 : 150;

    let scale = 1;
    let alpha = 1;
    if (a.phase === 'telegraph') {
        const t = Math.min(1, a.phaseMs / AQ_AMPHORA_TELEGRAPH_MS);
        scale = 0.28 + 0.72 * (1 - Math.pow(1 - t, 3));
        alpha = 0.4 + 0.6 * t;
    }

    // Zone of influence ring (active & cracking phases).
    if (a.phase === 'active' || a.phase === 'cracking') {
        const zr = a.radius;
        c.save();
        c.translate(a.x, a.y);
        if (tier < 3) c.rotate(now * 0.00025);
        c.globalAlpha = (a.phase === 'cracking' ? 0.55 : 0.78) * Math.min(1, bright);
        c.drawImage(S.zoneRing, -zr, -zr, zr * 2, zr * 2);
        c.restore();

        // Resonance tethers to Tesla Coils inside zone.
        if (a.phase === 'active' && typeof teslaCoils !== 'undefined' && teslaCoils.length > 0) {
            const beat = Math.floor(now / 80);
            const segs = AQ_GFX_BOLT_SEGS[tier];
            c.save();
            c.globalCompositeOperation = 'lighter';
            if (tier >= 3) {
                c.strokeStyle = 'rgba(127,231,255,0.78)';
                c.lineWidth = 2.2;
                c.beginPath();
                for (let i = 0; i < teslaCoils.length; i++) {
                    const coil = teslaCoils[i];
                    if (!coil || coil.hp <= 0) continue;
                    if (Math.hypot(coil.x - a.x, coil.y - a.y) > a.radius + (coil.size || 20)) continue;
                    c.moveTo(a.x, a.y); c.lineTo(coil.x, coil.y);
                }
                c.stroke();
            } else {
                for (let i = 0; i < teslaCoils.length; i++) {
                    const coil = teslaCoils[i];
                    if (!coil || coil.hp <= 0) continue;
                    if (Math.hypot(coil.x - a.x, coil.y - a.y) > a.radius + (coil.size || 20)) continue;
                    _aqDrawBoltSegment(c, a.x, a.y, coil.x, coil.y, segs, 11, beat * 23 + i * 19, 'rgba(92,255,201,0.65)', tier < 2 ? '#FFFFFF' : null, 1.8, false);
                }
            }
            c.restore();
        }
    }

    // Breathing halo glow behind amphora.
    if (glowOn && tier < 4) {
        const pulse = 0.85 + 0.15 * Math.sin(now * 0.005);
        const gs = baseSize * 1.45 * scale * pulse;
        c.globalAlpha = 0.42 * alpha * Math.min(1.2, bright);
        c.drawImage(S.glowBlue, a.x - gs * 0.5, a.y - gs * 0.5, gs, gs);
        c.globalAlpha = 1;
    }

    // Counter-rotating tilted armillary sphere rings blending between violet (-) and gold (+).
    if (tier < 4) {
        const blend = (a.poleBlend + 1) * 0.5;
        const ringS = baseSize * 1.24 * scale;
        c.save();
        c.translate(a.x, a.y);
        c.scale(1, 0.42);
        c.rotate(now * 0.0014);
        c.globalAlpha = (1 - blend) * 0.85 * alpha;
        if (c.globalAlpha > 0.03) c.drawImage(S.armillaryNeg, -ringS * 0.5, -ringS * 0.5, ringS, ringS);
        c.globalAlpha = blend * 0.85 * alpha;
        if (c.globalAlpha > 0.03) c.drawImage(S.armillaryPos, -ringS * 0.5, -ringS * 0.5, ringS, ringS);
        c.restore();

        if (tier < 3) {
            c.save();
            c.translate(a.x, a.y);
            c.rotate(0.55);
            c.scale(1, 0.38);
            c.rotate(-now * 0.0018);
            const r2 = ringS * 0.86;
            c.globalAlpha = (1 - blend) * 0.7 * alpha;
            if (c.globalAlpha > 0.03) c.drawImage(S.armillaryNeg, -r2 * 0.5, -r2 * 0.5, r2, r2);
            c.globalAlpha = blend * 0.7 * alpha;
            if (c.globalAlpha > 0.03) c.drawImage(S.armillaryPos, -r2 * 0.5, -r2 * 0.5, r2, r2);
            c.restore();
        }
    }

    // Amphora body with sloshing liquid draining over remaining lifetime.
    const sz = baseSize * scale;
    const lifeFrac = a.phase === 'active'
        ? Math.max(0, Math.min(1, 1 - a.lifeMs / Math.max(1, a.maxLifeMs)))
        : (a.phase === 'telegraph' ? 1 : 0.08);
    const tilt = a.pourTilt || 0;

    c.save();
    c.translate(a.x, a.y);
    if (tilt !== 0) c.rotate(tilt);
    c.globalAlpha = alpha;

    // Clipped liquid inside crystal belly.
    if (lifeFrac > 0.01 && tier >= 3) {
        const bw = sz * 0.18;
        const bTop = sz * 0.05;
        const bBot = sz * 0.34;
        const liqH = (bBot - bTop) * lifeFrac;
        c.fillStyle = a.pole < 0 ? 'rgba(139,107,255,0.72)' : 'rgba(255,233,168,0.75)';
        c.fillRect(-bw, bBot - liqH, bw * 2, liqH);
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
        const slosh = Math.sin(now * 0.007) * 3.5 + tilt * 14;
        c.fillStyle = a.pole < 0 ? 'rgba(139,107,255,0.68)' : 'rgba(255,233,168,0.72)';
        c.beginPath();
        c.moveTo(-bw - 4, liqY - slosh);
        c.quadraticCurveTo(0, liqY + slosh * 0.6, bw + 4, liqY + slosh);
        c.lineTo(bw + 4, bBot + 6);
        c.lineTo(-bw - 4, bBot + 6);
        c.closePath();
        c.fill();

        c.fillStyle = 'rgba(127,231,255,0.52)';
        c.fillRect(-bw, liqY + 3, bw * 2, bBot - liqY + 4);
        c.restore();
    }

    const bodySpr = _aqAmphoraImgReady ? _aqAmphoraImg : S.amphoraFallback;
    c.drawImage(bodySpr, -sz * 0.5, -sz * 0.5, sz, sz);

    // Spreading luminous cracks during the 600ms cracking beat.
    if (a.phase === 'cracking') {
        const ct = Math.min(1, a.phaseMs / AQ_CRACK_MS);
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 1.8 + ct * 1.4;
        c.beginPath();
        const rays = tier < 2 ? 6 : 3;
        for (let i = 0; i < rays; i++) {
            const ang = (i / rays) * Math.PI * 2 + 0.3;
            const len = sz * 0.32 * ct;
            c.moveTo(0, sz * 0.14);
            c.lineTo(Math.cos(ang) * len * 0.5, sz * 0.14 + Math.sin(ang) * len * 0.5 + (i % 2 ? 4 : -4));
            c.lineTo(Math.cos(ang) * len, sz * 0.14 + Math.sin(ang) * len);
        }
        c.stroke();
    }
    c.restore();

    // Orbiting satellite stars around amphora (FULL + MED + LOW).
    if (tier < 3 && a.phase === 'active') {
        const satCount = tier === 0 ? 4 : 2;
        for (let i = 0; i < satCount; i++) {
            const ang = now * 0.0022 + (i / satCount) * Math.PI * 2;
            const sx = a.x + Math.cos(ang) * (sz * 0.52);
            const sy = a.y + Math.sin(ang) * (sz * 0.24);
            c.drawImage(S.starDot, sx - 11, sy - 11, 22, 22);
        }
    }
}

// The stream leaves the mouth, arches high and falls straight onto the crown of the target.
const _aqStreamPts = [0, 0, 0, 0, 0, 0, 0, 0];
function _aqStreamPath(a, now) {
    const side = a.pourX >= a.x ? 1 : -1;
    const x0 = a.x + side * 20, y0 = a.y - 34;
    const top = Math.min(y0, a.pourY - 70);
    const wob = Math.sin(now * 0.02) * 7;
    const p = _aqStreamPts;
    p[0] = x0; p[1] = y0;
    p[2] = x0 + side * 34 + wob; p[3] = top - 90;
    p[4] = a.pourX - wob; p[5] = a.pourY - 170;
    p[6] = a.pourX; p[7] = a.pourY;
    return p;
}

function _aqBez(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

// first t of the curve as its own bezier (de Casteljau), so the stream can grow out of the mouth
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

// Draw Celestial Pour stream (called inside _urielDrawCut).
function _aqDrawPourStream(c, S, now) {
    const a = _aqState.amphora;
    if (a.phase !== 'active' || !S) return;
    const telegraph = a.pourTelegraphMs > 0;
    if (!telegraph && a.pourActiveMs <= 0) return;
    const tier = _aqGfxTier();
    const poleColor = a.pole < 0 ? '#8B6BFF' : '#FFE9A8';
    const p = _aqStreamPath(a, now);

    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';

    // telegraph: a ring closing on the target and a faint trace of where the stream will fall
    if (telegraph) {
        const k = 1 - a.pourTelegraphMs / AQ_POUR_TELEGRAPH_MS;
        c.strokeStyle = poleColor;
        c.globalAlpha = 0.3 + 0.55 * k;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(a.pourX, a.pourY, AQ_POUR_SPLASH_R * (1.7 - 0.7 * k), 0, Math.PI * 2);
        c.stroke();
        c.globalAlpha = 0.22 * k;
        _aqTraceStream(c, p, 1);
        c.stroke();
        c.restore();
        return;
    }

    const elapsed = AQ_POUR_ACTIVE_MS - a.pourActiveMs;
    const grow = Math.min(1, elapsed / 110);
    const frac = Math.max(0, Math.min(1, a.pourActiveMs / AQ_POUR_ACTIVE_MS));
    const fade = frac < 0.3 ? frac / 0.3 : 1;
    const alpha = fade * Math.min(1.2, _aqBright());
    const swell = 1 + Math.sin(now * 0.035) * 0.12;

    _aqTraceStream(c, p, grow);
    c.strokeStyle = poleColor;
    c.globalAlpha = 0.34 * alpha;
    c.lineWidth = 26 * swell;
    c.stroke();
    if (tier < 3) {
        c.strokeStyle = '#7FE7FF';
        c.globalAlpha = 0.62 * alpha;
        c.lineWidth = 12 * swell;
        c.stroke();
    }
    c.strokeStyle = '#FFFFFF';
    c.globalAlpha = 0.92 * alpha;
    c.lineWidth = 4.5;
    c.stroke();

    // Ancient glyphs riding the stream (FULL + MED).
    const gCount = AQ_GFX_POUR_GLYPHS[tier] >> 1;
    if (gCount > 0) {
        c.font = 'bold 13px "Sora", sans-serif';
        c.textAlign = 'center';
        c.fillStyle = '#E8FCFF';
        c.globalAlpha = 0.8 * alpha;
        for (let i = 0; i < gCount; i++) {
            const t = ((now * 0.0014 + i / gCount) % 1) * grow;
            const off = (_aqNoise(i * 9.3) - 0.5) * 26;
            c.fillText(AQ_GLYPH_CHARS[i % AQ_GLYPH_CHARS.length], _aqBez(p[0], p[2], p[4], p[6], t) + off, _aqBez(p[1], p[3], p[5], p[7], t));
        }
    }

    // crown of light where it lands
    if (grow >= 1) {
        const r = 46 + elapsed * 0.08;
        c.globalAlpha = 0.9 * alpha;
        c.drawImage(S.starDot, a.pourX - r * 0.5, a.pourY - r * 0.5, r, r);
    }
    c.restore();
}

// Draw Constellation finale: subtle sky dim, sequential stars, connecting lines, staggered lightning pillars.
function _aqDrawConstellationFinale(c, S, now) {
    const a = _aqState.amphora;
    if (a.phase !== 'constellation' || !S) return;
    const cw = typeof canvas !== 'undefined' ? canvas.width : 1280;
    const ch = typeof canvas !== 'undefined' ? canvas.height : 900;
    const tier = _aqGfxTier();
    const prog = Math.min(1, a.phaseMs / AQ_CONSTELLATION_MS);
    const totalEnd = AQ_CONSTELLATION_MS + Math.max(1, a.finaleTargets.length) * AQ_FINALE_STAGGER_MS + 420;
    const outFade = a.phaseMs > totalEnd - 300 ? Math.max(0, (totalEnd - a.phaseMs) / 300) : 1;

    if (_aqFxOpt('sigilLight')) {
        c.fillStyle = 'rgba(4,10,24,' + (0.28 * Math.min(1, prog * 2) * outFade).toFixed(3) + ')';
        c.fillRect(0, 0, cw, ch);
    }

    const cx = cw * 0.5;
    const cy = ch * 0.34;
    const rx = Math.min(cw * 0.36, 300);
    const ry = Math.min(ch * 0.24, 190);

    // Constellation connecting edges draw sequentially.
    const edgeCount = Math.floor(prog * AQ_CONSTELLATION_EDGES.length);
    if (edgeCount > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(127,231,255,' + (0.72 * outFade).toFixed(3) + ')';
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i < edgeCount; i++) {
            const e = AQ_CONSTELLATION_EDGES[i];
            const s0 = AQ_CONSTELLATION_STARS[e[0]];
            const s1 = AQ_CONSTELLATION_STARS[e[1]];
            c.moveTo(cx + s0[0] * rx, cy + s0[1] * ry);
            c.lineTo(cx + s1[0] * rx, cy + s1[1] * ry);
        }
        c.stroke();
        c.restore();
    }

    // Constellation stars appear one by one.
    const starCount = Math.min(AQ_CONSTELLATION_STARS.length, Math.ceil(prog * AQ_CONSTELLATION_STARS.length));
    c.globalAlpha = outFade;
    for (let i = 0; i < starCount; i++) {
        const st = AQ_CONSTELLATION_STARS[i];
        const sz = st[2] * 5.2;
        c.drawImage(S.starDot, cx + st[0] * rx - sz * 0.5, cy + st[1] * ry - sz * 0.5, sz, sz);
    }
    c.globalAlpha = 1;

    // Brief shatter flash (respecting screenFlash & flashIntensity).
    const flashMul = _aqFlashMul();
    if (flashMul > 0 && a.phaseMs < 160) {
        const fa = (1 - a.phaseMs / 160) * 0.22 * flashMul;
        c.fillStyle = 'rgba(180,245,255,' + fa.toFixed(3) + ')';
        c.fillRect(0, 0, cw, ch);
    }

    // Staggered lightning pillars striking top targets.
    const segs = AQ_GFX_BOLT_SEGS[tier];
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < _aqFinaleStrikes.length; i++) {
        const st = _aqFinaleStrikes[i];
        if (!st.active) continue;
        const f = 1 - st.age / st.life;
        if (f <= 0) continue;
        c.globalAlpha = f * Math.min(1.2, _aqBright());
        const colW = 34 * f + 10;
        c.drawImage(S.pourNeg, st.x - colW * 0.5, 0, colW, st.y);
        if (tier < 3) {
            _aqDrawBoltSegment(c, st.x, 0, st.x, st.y, segs, 14, st.seed + Math.floor(now / 60), '#7FE7FF', '#FFFFFF', 2.2, false);
        }
    }
    c.restore();
}

// Draw all active bolts, bursts, siphons, shards, and batched particles.
function _aqDrawPools(c, S, now) {
    const tier = _aqGfxTier();
    const segs = AQ_GFX_BOLT_SEGS[tier];
    const beat = Math.floor(now / 70);
    const bright = Math.min(1.25, _aqBright());

    // Lightning bolts (lashes, Polarity Break twin-helix beams, coil resonance).
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const bCap = AQ_GFX_MAX_BOLTS[tier];
    for (let i = 0; i < bCap; i++) {
        const b = _aqBolts[i];
        if (!b.active) continue;
        if (!_aqInView(b.x1, b.y1, 120) && !_aqInView(b.x2, b.y2, 120)) continue;
        if (typeof _urielBarrierBlocksSegment === 'function' && _urielBarrierBlocksSegment(b.x1, b.y1, b.x2, b.y2)) continue;
        const f = 1 - b.age / b.life;
        c.globalAlpha = f * bright;
        const dual = b.kind === 1 && tier < 3;
        const col = b.pole < 0 ? '#8B6BFF' : (b.pole > 0 ? '#FFE9A8' : '#7FE7FF');
        _aqDrawBoltSegment(c, b.x1, b.y1, b.x2, b.y2, segs, dual ? 16 : 12, b.seed + beat * 19, col, tier < 2 ? '#FFFFFF' : null, dual ? 2.6 : 1.9, dual);
    }

    // Orb siphon ribbons.
    if (_aqFxOpt('trails')) {
        c.strokeStyle = '#5CFFC9';
        c.lineWidth = 2.2;
        for (let i = 0; i < _aqSiphons.length; i++) {
            const s = _aqSiphons[i];
            if (!s.active) continue;
            const f = 1 - s.age / s.life;
            c.globalAlpha = f * 0.85 * bright;
            c.beginPath();
            c.moveTo(s.x1, s.y1);
            c.lineTo(s.x2, s.y2);
            c.stroke();
        }
    }

    // Expanding Aquarius rings and pulses.
    for (let i = 0; i < _aqBursts.length; i++) {
        const b = _aqBursts[i];
        if (!b.active || !_aqInView(b.x, b.y, b.r1)) continue;
        const t = b.age / b.life;
        const r = b.r0 + (b.r1 - b.r0) * (1 - (1 - t) * (1 - t));
        const a = (1 - t) * bright;
        c.globalAlpha = Math.min(1, a);
        if (b.kind === 1 && S && tier < 3) {
            c.drawImage(S.aqGlyph, b.x - r, b.y - r, r * 2, r * 2);
        }
        c.strokeStyle = b.pole < 0 ? '#8B6BFF' : (b.pole > 0 ? '#FFE9A8' : '#7FE7FF');
        c.lineWidth = (b.kind === 2 ? 3.5 : 2.2) * (1 - t) + 0.8;
        c.beginPath();
        c.arc(b.x, b.y, r, 0, Math.PI * 2);
        c.stroke();
    }
    c.restore();

    // Spinning crystal shatter shards.
    const shCap = AQ_GFX_SHATTER_SHARDS[tier];
    for (let i = 0; i < shCap; i++) {
        const sh = _aqShards[i];
        if (!sh.active || !_aqInView(sh.x, sh.y, 40)) continue;
        const a = 1 - sh.age / sh.life;
        c.save();
        c.translate(sh.x, sh.y);
        c.rotate(sh.rot);
        c.globalAlpha = a;
        c.fillStyle = sh.tint === 0 ? '#DDF6FF' : (sh.tint === 1 ? '#7FE7FF' : '#8B6BFF');
        c.beginPath();
        c.moveTo(0, -sh.size);
        c.lineTo(sh.size * 0.55, 0);
        c.lineTo(0, sh.size * 0.85);
        c.lineTo(-sh.size * 0.45, 0);
        c.closePath();
        c.fill();
        c.restore();
    }

    // Batched particles (3 color buckets -> at most 3 fill() calls total).
    if (_aqFxOpt('particles')) {
        const pCap = AQ_GFX_MAX_PARTICLES[tier];
        const colors = ['#8B6BFF', '#FFE9A8', '#7FE7FF'];
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let ci = 0; ci < 3; ci++) {
            c.fillStyle = colors[ci];
            c.beginPath();
            let count = 0;
            for (let i = 0; i < pCap; i++) {
                const p = _aqParticles[i];
                if (!p.active || p.colorIdx !== ci) continue;
                const s = p.size * (1 - p.age / p.life * 0.5);
                c.rect(p.x - s * 0.5, p.y - s * 0.5, s, s);
                count++;
            }
            if (count > 0) c.fill();
        }
        c.restore();
    }
}

// Polarity core & trail overlay for player_auto and player_charged bullets.
function _aqDrawBulletOverlay(b) {
    if (!b || !b._aqPole || typeof ctx === 'undefined') return;
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) return;
    const S = _aqSprites();
    if (!S) return;
    const isNeg = b._aqPole < 0;
    const sz = Math.max(10, (b.size || 6) * 2.1);
    if (_aqFxOpt('trails') && _aqGfxTier() < 3) {
        ctx.fillStyle = isNeg ? 'rgba(139,107,255,0.45)' : 'rgba(255,233,168,0.50)';
        ctx.fillRect(b.x - 1.5, b.y + 3, 3, sz * 0.75);
    }
    if (_aqFxOpt('glow') && _aqGfxTier() < 4) {
        ctx.drawImage(isNeg ? S.glowNeg : S.glowPos, b.x - sz * 0.5, b.y - sz * 0.5, sz, sz);
    }
}

// Main world-space Aquarius draw entry point (called from js/render/core.js).
function _drawAquariusWorld(targetCtx) {
    const hasTwinPole = typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an');
    const hasLibation = typeof _hasBuff === 'function' && _hasBuff('thien_ha_quan_dinh');
    if (!hasTwinPole && !hasLibation && _aqState.amphora.phase === 'idle') return;

    const c = targetCtx || (typeof ctx !== 'undefined' ? ctx : null);
    if (!c) return;
    const t0 = (typeof window !== 'undefined' && window._aqPerfOn && typeof performance !== 'undefined') ? performance.now() : 0;

    const S = _aqSprites();
    const now = _aqNow();
    _aqStepVfxPools(now);

    if (hasTwinPole) _aqDrawEnemyMarks(c, S, now);
    _aqDrawAmphoraEntity(c, S, now);
    if (typeof _urielDrawCut === 'function' && c === (typeof ctx !== 'undefined' ? ctx : null)) {
        _urielDrawCut(function () {
            _aqDrawPourStream(c, S, now);
            _aqDrawPools(c, S, now);
        });
    } else {
        _aqDrawPourStream(c, S, now);
        _aqDrawPools(c, S, now);
    }
    _aqDrawConstellationFinale(c, S, now);

    if (t0 > 0) _aqRecordPerf('draw', performance.now() - t0);
}

// Ship-layer Aquarius draw entry point (wing emitters + mini amphora charge meter).
function _drawAquariusShip(targetCtx) {
    const hasTwinPole = typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an');
    const hasLibation = typeof _hasBuff === 'function' && _hasBuff('thien_ha_quan_dinh');
    if (!hasTwinPole && !hasLibation) return;
    const c = targetCtx || (typeof ctx !== 'undefined' ? ctx : null);
    if (!c) return;
    const S = _aqSprites();
    _aqDrawShipOverlay(c, S, _aqNow(), hasTwinPole, hasLibation);
}

// Skill G Astral Storm Matrix helpers called from js/render/skill-g.js ONLY when luong_nghi_loi_an is active.
function _aqHasMatrixVisuals() {
    if (typeof window !== 'undefined' && window._runGameMode === 'showdown') return false;
    return typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an');
}

let _aqStarmapPat = null;
function _aqDrawMatrixBarrier(c, now, opacity, activeElapsed) {
    const S = _aqSprites();
    if (!S) return;
    const cw = typeof canvas !== 'undefined' ? canvas.width : 1280;
    const by = typeof boundaryY !== 'undefined' ? boundaryY : 860;
    const tier = _aqGfxTier();
    const bright = Math.min(1.2, _aqBright());

    // Activation Aquarius double-wave glyph and aurora shockwave.
    if (activeElapsed >= 0 && activeElapsed < 1100) {
        const t = activeElapsed / 1100;
        const gSize = 140 + t * 240;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = (1 - t) * 0.78 * bright;
        c.drawImage(S.aqGlyph, cw * 0.5 - gSize * 0.5, by * 0.45 - gSize * 0.5, gSize, gSize);
        const r = t * Math.max(cw, by) * 0.65;
        c.strokeStyle = '#5CFFC9';
        c.lineWidth = 3.5 * (1 - t) + 1;
        c.beginPath(); c.arc(cw * 0.5, by * 0.5, r, 0, Math.PI * 2); c.stroke();
        c.restore();
    }

    // Subtle deep-indigo interior tint.
    c.fillStyle = 'rgba(14,24,58,' + (opacity * 0.16).toFixed(3) + ')';
    c.fillRect(0, 0, cw, by);

    // Starmap backdrop replacing plain grid (gated by sigilBackdrop).
    if (_aqFxOpt('sigilBackdrop') && tier < 3) {
        if (!_aqStarmapPat && typeof c.createPattern === 'function') {
            _aqStarmapPat = c.createPattern(S.starmapTile, 'repeat');
        }
        if (_aqStarmapPat) {
            const off = (now * 0.015) % 180;
            c.save();
            c.beginPath(); c.rect(0, 0, cw, by); c.clip();
            c.globalAlpha = opacity * 0.24 * bright;
            c.translate(off, off * 0.6);
            c.fillStyle = _aqStarmapPat;
            c.fillRect(-180, -180, cw + 360, by + 360);
            c.restore();
        }
    }

    // Scrolling multi-color aurora border ribbons (3/2/1/0 by gfx tier).
    const ribbons = AQ_GFX_AURORA_RIBBONS[tier];
    c.save();
    c.globalAlpha = Math.min(1, opacity / 0.5) * bright;
    if (ribbons === 0) {
        c.strokeStyle = '#378ADD';
        c.lineWidth = 4;
        c.strokeRect(4, 4, cw - 8, by - 8);
    } else {
        c.globalCompositeOperation = 'lighter';
        for (let r = 0; r < ribbons; r++) {
            const scroll = ((now * (0.04 + r * 0.015)) % 512);
            const thick = 6 + r * 3;
            c.globalAlpha = Math.min(1, opacity / 0.5) * (0.55 - r * 0.12) * bright;
            c.drawImage(S.auroraStrip, -scroll, 2 + r * 2, cw + 512, thick);
            c.drawImage(S.auroraStrip, -scroll, by - thick - r * 2, cw + 512, thick);
        }
        c.strokeStyle = 'rgba(127,231,255,0.7)';
        c.lineWidth = 2;
        c.strokeRect(4, 4, cw - 8, by - 8);
    }
    c.restore();
}

function _aqDrawMatrixOrb(c, orb, now) {
    const S = _aqSprites();
    if (!S) return;
    const isNeg = Math.floor((orb.id || 0) * 1000) % 2 === 0;
    const sz = Math.max(12, (orb.size || 12) * 3.2);
    c.drawImage(isNeg ? S.orbNeg : S.orbPos, orb.x - sz * 0.5, orb.y - sz * 0.5, sz, sz);
}

function _aqDrawMatrixLink(c, orb1, orb2, now) {
    const segs = AQ_GFX_BOLT_SEGS[_aqGfxTier()];
    const beat = Math.floor(now / 70);
    c.save();
    c.globalCompositeOperation = 'lighter';
    _aqDrawBoltSegment(c, orb1.x, orb1.y, orb2.x, orb2.y, segs, 14, beat * 29 + Math.floor((orb1.id || 0) * 100), '#8B6BFF', '#FFFFFF', 2.2, true);
    c.restore();
}

function _aqDrawMatrixCoilOverlay(c, coil, now) {
    const S = _aqSprites();
    if (!S || _aqGfxTier() >= 3) return;
    c.save();
    c.translate(coil.x, coil.y);
    c.scale(1, 0.45);
    c.rotate(-now * 0.0024);
    c.globalAlpha = 0.72;
    c.drawImage(_aqState.pole < 0 ? S.armillaryNeg : S.armillaryPos, -42, -42, 84, 84);
    c.restore();
}

function _aqDrawMatrixBoltOverlay(c, bolt) {
    const S = _aqSprites();
    if (!S || _aqGfxTier() >= 3) return;
    if (_aqFxOpt('trails') && bolt.trail && bolt.trail.length > 0) {
        const last = bolt.trail[0];
        c.drawImage(S.starDot, last.x - 7, last.y - 7, 14, 14);
    }
    if (bolt.empowered && _aqFxOpt('glow')) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.55;
        c.drawImage(S.glowPink, bolt.x - 24, bolt.y - 24, 48, 48);
        c.drawImage(S.glowMint, bolt.x - 20, bolt.y - 20, 40, 40);
        c.restore();
    }
}

function _aqEmitMatrixCoilStarBloom(x, y) {
    _aqSpawnBurst(x, y, 14, 78, 380, 1, 0);
    const tier = _aqGfxTier();
    const rays = tier === 0 ? 12 : (tier === 1 ? 8 : 5);
    for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        _aqSpawnParticle(x, y, Math.cos(a) * 0.24, Math.sin(a) * 0.24, 340, 3.0, i % 3);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        AQ_GFX_MAX_BOLTS, AQ_GFX_BOLT_SEGS, AQ_GFX_MAX_PARTICLES,
        AQ_GFX_AURORA_RIBBONS, AQ_GFX_POUR_GLYPHS, AQ_GFX_SHATTER_SHARDS,
        AQ_CONSTELLATION_STARS, AQ_CONSTELLATION_EDGES,
        _aqSprites, _aqResetVfx, _aqEmitBreakVfx, _aqEmitLashVfx, _aqEmitPourVfx,
        _aqEmitPulseVfx, _aqEmitShatterVfx, _aqEmitFinaleStrikeVfx,
        _aqDrawBulletOverlay, _drawAquariusWorld, _drawAquariusShip,
        _aqDrawMatrixBarrier, _aqDrawMatrixOrb, _aqDrawMatrixLink,
        _aqDrawMatrixCoilOverlay, _aqDrawMatrixBoltOverlay, _aqEmitMatrixCoilStarBloom,
    };
}
