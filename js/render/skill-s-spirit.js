// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// js/render/skill-s-spirit.js - Skill S (Remembrance Spirit & Photokrystos) VFX,
// Blade Arc, Spinner, Boomerang, Vine Bind, BTM shockwave, and Sentinel Blessing.

let _sVfxRngState = 0x6d2b79f5;
// I keep cosmetic randomness independent from combat rolls.
function _sVfxRandom() {
    _sVfxRngState ^= _sVfxRngState << 13;
    _sVfxRngState ^= _sVfxRngState >>> 17;
    _sVfxRngState ^= _sVfxRngState << 5;
    return (_sVfxRngState >>> 0) / 4294967296;
}
function _sNow() {
    return typeof _fxNow === 'function' ? _fxNow() : performance.now();
}
function _sReducedMotion() {
    return !!(typeof window !== 'undefined' && window._fxOpts && window._fxOpts.reducedMotion);
}
function _sAllowGlow() {
    return !(typeof window !== 'undefined' && window._fxOpts && window._fxOpts.glow === false);
}
function _sAllowParticles() {
    return !(typeof window !== 'undefined' && window._fxOpts && window._fxOpts.particles === false);
}
function _sAllowTrails() {
    return !(typeof window !== 'undefined' && window._fxOpts && window._fxOpts.trails === false);
}
function _sBright() {
    if (typeof window !== 'undefined' && window._fxBrightMul != null) return window._fxBrightMul;
    if (typeof window !== 'undefined' && window._fxOpts && window._fxOpts.fxBrightness != null) {
        return Math.max(0, Math.min(1.5, window._fxOpts.fxBrightness / 100));
    }
    return 1;
}

const _sDash0 = [7, 5];
const _sDash1 = [];
const _sDash2 = [8, 6];
const _sDash3 = [12, 8];
const _sDash4 = [10, 7];
const _sDash5 = [6, 8];
const _sDash6 = [4, 4];
const _sDash7 = [6, 6];
const _sDash8 = [10, 6];
const _sDash9 = [10, 8];
const _sDash10 = [4, 5];
const _sDash11 = [1, 10];
const _sDash12 = [5, 4];

const _sSpiritDashSmall = [9, 3, 1.5, 4.5];
const _sSpiritDashLarge = [18, 6, 3, 9];
const _sCache = {
    flares: {},
    rings: {},
    spiritCore: {},
    spiritPetal: {},
    spiritShard: {},
    photo: null,
    atom: null,
    miniBlades: {},
    spinnerSquares: {},
    spinnerHalos: {},
    brangHalos: {},
    brangStreak: null,
    vineAura: null,
    vineLeaf: null
};

const _sSealCache = {};
function _sGetSealSprite(photo) {
    const key = photo ? 'photo' : 'spirit';
    if (_sSealCache[key]) return _sSealCache[key];
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const g = c.getContext('2d'); g.translate(80, 80);
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        g.strokeStyle = photo ? '#69e984' : '#dc78ff'; g.lineWidth = 1.7;
        g.beginPath(); g.arc(0, 0, 62, a + 0.06, a + Math.PI / 4 - 0.06); g.stroke();
        g.save(); g.rotate(a);
        g.strokeStyle = photo ? '#f0d995' : '#e9c8f4';
        g.beginPath(); g.moveTo(54, -3); g.lineTo(59, 0); g.lineTo(54, 3);
        g.moveTo(51, -3); g.lineTo(51, 3); g.stroke();
        g.fillStyle = photo ? '#d5f5b8' : '#f0d6ff';
        g.beginPath(); g.moveTo(42, 0); g.lineTo(46, -2); g.lineTo(50, 0); g.lineTo(46, 2); g.closePath(); g.fill();
        g.restore();
    }
    g.strokeStyle = photo ? 'rgba(156,212,145,0.5)' : 'rgba(194,151,221,0.5)'; g.lineWidth = 0.7;
    for (let k = 0; k < 2; k++) {
        g.beginPath();
        for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2 + k * Math.PI / 4;
            const x = Math.cos(a) * 37, y = Math.sin(a) * 37;
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath(); g.stroke();
    }
    _sSealCache[key] = c;
    return c;
}

function _sGetFlareSprite(kind) {
    if (_sCache.flares[kind]) return _sCache.flares[kind];
    const dim = 64, ctr = 32;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');

    let rim = 'rgba(255,85,204,0.85)', mid = 'rgba(255,180,245,0.9)', outer = 'rgba(180,0,255,0)';
    if (kind === 'photo') {
        rim = 'rgba(45,255,115,0.88)'; mid = 'rgba(217,255,230,0.92)'; outer = 'rgba(0,170,68,0)';
    } else if (kind === 'cyan') {
        rim = 'rgba(0,229,255,0.88)'; mid = 'rgba(224,255,255,0.92)'; outer = 'rgba(0,136,170,0)';
    } else if (kind === 'gold') {
        rim = 'rgba(255,233,133,0.9)'; mid = 'rgba(255,250,220,0.95)'; outer = 'rgba(74,222,128,0)';
    } else if (kind === 'crimson') {
        rim = 'rgba(255,40,110,0.9)'; mid = 'rgba(255,190,220,0.92)'; outer = 'rgba(160,0,60,0)';
    } else if (kind === 'lime') {
        rim = 'rgba(173,255,47,0.88)'; mid = 'rgba(235,255,200,0.92)'; outer = 'rgba(0,200,60,0)';
    }

    const rg = g.createRadialGradient(ctr, ctr, 0, ctr, ctr, 28);
    rg.addColorStop(0, rim);
    rg.addColorStop(0.22, mid);
    rg.addColorStop(0.55, rim);
    rg.addColorStop(1, outer);
    g.fillStyle = rg;
    g.globalAlpha = 0.24;
    g.beginPath();
    g.arc(ctr, ctr, 28, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;

    // I draw a crisp 4-point star core so additive flashes read sharp rather than muddy.
    g.fillStyle = mid;
    g.beginPath();
    for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const rOut = 28, rIn = 3.2;
        const aMid = a + Math.PI / 4;
        if (i === 0) g.moveTo(ctr + Math.cos(a) * rOut, ctr + Math.sin(a) * rOut);
        else g.lineTo(ctr + Math.cos(a) * rOut, ctr + Math.sin(a) * rOut);
        g.lineTo(ctr + Math.cos(aMid) * rIn, ctr + Math.sin(aMid) * rIn);
    }
    g.closePath();
    g.fill();

    _sCache.flares[kind] = c;
    return c;
}

function _sGetRingSprite(kind) {
    if (_sCache.rings[kind]) return _sCache.rings[kind];
    const dim = 96, ctr = 48, r = 34;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');

    let col = '#ff55cc';
    if (kind === 'photo') col = '#2dff73';
    else if (kind === 'cyan') col = '#00e5ff';
    else if (kind === 'gold') col = '#ffe985';
    else if (kind === 'crimson') col = '#ff3377';
    else if (kind === 'lime') col = '#adff2f';

    g.shadowColor = col;
    g.shadowBlur = 0;
    g.strokeStyle = col;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(ctr, ctr, r, 0, Math.PI * 2);
    g.stroke();

    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(ctr, ctr, r, 0, Math.PI * 2);
    g.stroke();

    _sCache.rings[kind] = c;
    return c;
}

function _sGetSpiritCoreSprite(size) {
    const sz = size >= 22 ? 30 : 15;
    if (_sCache.spiritCore[sz]) return _sCache.spiritCore[sz];
    const dim = Math.ceil(sz * 4.5);
    const ctr = dim / 2;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');

    g.shadowColor = '#ff33ff';
    g.shadowBlur = 3;
    const cg = g.createRadialGradient(ctr, ctr, 0, ctr, ctr, sz);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.3, '#ffaaff');
    cg.addColorStop(0.65, '#cc44ff');
    cg.addColorStop(1, 'rgba(60,0,100,0)');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(ctr, ctr, sz, 0, Math.PI * 2);
    g.fill();

    _sCache.spiritCore[sz] = c;
    return c;
}

function _sGetSpiritPetalSprite(size) {
    const sz = size >= 22 ? 30 : 15;
    if (_sCache.spiritPetal[sz]) return _sCache.spiritPetal[sz];
    const pSize = sz * 0.35;
    const pad = 14;
    const w = Math.ceil(pSize * 2 + pad * 2);
    const h = Math.ceil(pSize * 2.6 + pad * 2);
    const cx = w / 2, cy = h / 2;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.translate(cx, cy);

    const pGrad = g.createLinearGradient(0, -pSize, 0, pSize);
    pGrad.addColorStop(0, 'rgba(255,255,255,1)');
    pGrad.addColorStop(0.4, 'rgba(255,80,255,0.95)');
    pGrad.addColorStop(1, 'rgba(180,0,255,0)');
    g.fillStyle = pGrad;
    g.shadowColor = '#ff00ff';
    g.shadowBlur = 0;
    g.beginPath();
    g.moveTo(0, -pSize);
    g.bezierCurveTo(pSize * 0.65, -pSize * 0.2, pSize * 0.65, pSize * 0.8, 0, pSize * 1.3);
    g.bezierCurveTo(-pSize * 0.65, pSize * 0.8, -pSize * 0.65, -pSize * 0.2, 0, -pSize);
    g.fill();

    _sCache.spiritPetal[sz] = c;
    return c;
}

function _sGetSpiritShardSprite(size, emerald) {
    const key = (size >= 22 ? 30 : 15) + (emerald ? '_e' : '_m');
    if (_sCache.spiritShard[key]) return _sCache.spiritShard[key];
    const sz = size >= 22 ? 30 : 15;
    const dSize = sz * 0.28;
    const dim = Math.ceil(dSize * 2 + 24);
    const ctr = dim / 2;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');
    g.translate(ctr, ctr);

    g.fillStyle = emerald ? 'rgba(130,255,180,0.92)' : 'rgba(255,170,255,0.9)';
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 1.2;
    g.shadowColor = emerald ? '#2dff73' : '#ff88ff';
    g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(0, -dSize);
    g.lineTo(dSize * 0.6, 0);
    g.lineTo(0, dSize);
    g.lineTo(-dSize * 0.6, 0);
    g.closePath();
    g.fill();
    g.stroke();

    g.shadowBlur = 0;
    g.lineWidth = 0.8;
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.moveTo(0, -dSize);
    g.lineTo(0, dSize);
    g.stroke();

    _sCache.spiritShard[key] = c;
    return c;
}

// Phōtokrystos in parts, baked at three times its drawn size so the feathers stay sharp.
// Every part is drawn around its own joint: wings and plumes hinge at the origin, the body sits on its centre.
function _sGetPhotoSprites() {
    if (_sCache.photo) return _sCache.photo;
    const s = 18.2, K = 3;
    const part = (x0, y0, w, h, paint) => {
        const c = document.createElement('canvas');
        c.width = Math.ceil(w * K); c.height = Math.ceil(h * K);
        const g = c.getContext('2d');
        g.scale(K, K); g.translate(-x0, -y0);
        g.lineCap = 'round'; g.lineJoin = 'round';
        paint(g);
        return { c, x: x0, y: y0, w, h };
    };
    const glow = (g, x, y, r, rgb, a) => {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(0.45, 'rgba(' + rgb + ',' + a * 0.35 + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    // One feather along +X from the origin, bent by `curl`
    const feather = (g, len, wid, curl, tones) => {
        const gr = g.createLinearGradient(0, 0, len, 0);
        gr.addColorStop(0, tones[0]); gr.addColorStop(0.45, tones[1]); gr.addColorStop(0.88, tones[2]); gr.addColorStop(1, '#f4fff8');
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(0, 0);
        g.bezierCurveTo(len * 0.3, -wid, len * 0.8, -wid * 0.9 + curl, len, curl);
        g.bezierCurveTo(len * 0.8, wid * 0.55 + curl, len * 0.35, wid * 0.8, 0, 0); g.fill();
        g.strokeStyle = 'rgba(4,74,44,0.55)'; g.lineWidth = 0.45; g.stroke();
        g.strokeStyle = 'rgba(236,255,244,0.85)'; g.lineWidth = 0.5;
        g.beginPath(); g.moveTo(len * 0.1, 0); g.quadraticCurveTo(len * 0.6, curl * 0.2, len * 0.96, curl); g.stroke();
        g.strokeStyle = 'rgba(8,110,64,0.4)'; g.lineWidth = 0.3;
        for (let i = 2; i < 8; i++) {
            const u = i / 9, x = len * u, y = curl * u * u;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * 0.08, y - wid * 0.55); g.moveTo(x, y); g.lineTo(x + len * 0.08, y + wid * 0.4); g.stroke();
        }
    };
    const fan = (g, n, a0, a1, l0, l1, wid, curl, tones) => {
        for (let i = n - 1; i >= 0; i--) {
            const u = i / (n - 1);
            g.save(); g.translate(-s * 0.28, -s * 0.12); g.rotate(a0 + (a1 - a0) * u);
            feather(g, l0 + (l1 - l0) * Math.pow(u, 0.8), wid * (1 - u * 0.25), curl, tones); g.restore();
        }
    };

    const aura = part(-s * 3, -s * 3, s * 6, s * 6, g => {
        glow(g, 0, 0, s * 3, '45,255,130', 0.24);
        glow(g, 0, -s * 0.5, s * 1.7, '255,233,150', 0.16);
    });

    const plume = part(-s * 0.7, -2, s * 1.4, s * 3.7, g => {
        g.save(); g.rotate(Math.PI / 2);
        const len = s * 3.05, gr = g.createLinearGradient(0, 0, len, 0);
        gr.addColorStop(0, 'rgba(150,255,196,0.95)'); gr.addColorStop(0.55, 'rgba(34,214,120,0.72)'); gr.addColorStop(1, 'rgba(16,150,110,0.4)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
        g.bezierCurveTo(len * 0.35, -s * 0.12, len * 0.7, -s * 0.52, len, 0);
        g.bezierCurveTo(len * 0.7, s * 0.52, len * 0.35, s * 0.12, 0, 0); g.fill();
        g.strokeStyle = 'rgba(210,255,228,0.4)'; g.lineWidth = 0.4;
        for (let i = 5; i < 13; i++) {
            const x = len * i / 14, w = s * 0.34 * Math.sin(Math.PI * Math.pow(i / 14, 1.6));
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x + s * 0.2, -w); g.moveTo(x, 0); g.lineTo(x + s * 0.2, w); g.stroke();
        }
        g.strokeStyle = 'rgba(255,226,138,0.9)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(2, 0); g.lineTo(len * 0.8, 0); g.stroke();
        // star eye near the tip
        const ex = len * 0.84;
        glow(g, ex, 0, s * 0.55, '122,255,196', 0.75);
        g.fillStyle = '#0a6a4c'; g.beginPath(); g.ellipse(ex, 0, s * 0.24, s * 0.17, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffe28a'; g.lineWidth = 0.9; g.stroke();
        g.fillStyle = '#b8ffe0'; g.beginPath(); g.moveTo(ex + s * 0.17, 0); g.lineTo(ex, -s * 0.08); g.lineTo(ex - s * 0.17, 0); g.lineTo(ex, s * 0.08); g.fill();
        g.restore();
    });

    // Left wing in two layers, mirrored for the right one
    const DEEP = ['rgba(10,104,66,0.95)', 'rgba(32,206,116,0.95)', 'rgba(150,255,200,0.96)'];
    const LIGHT = ['rgba(34,170,104,0.95)', 'rgba(118,255,176,0.97)', 'rgba(226,255,238,1)'];
    const wingBox = [-s * 3.0, -s * 1.7, s * 3.2, s * 3.6];
    const wingFar = part(...wingBox, g => fan(g, 8, Math.PI * 1.10, Math.PI * 0.64, s * 2.45, s * 1.25, s * 0.30, s * 0.16, DEEP));
    const wingNear = part(...wingBox, g => {
        fan(g, 6, Math.PI * 1.08, Math.PI * 0.68, s * 1.5, s * 0.8, s * 0.26, s * 0.1, LIGHT);
        // gilded leading edge with three set stones
        const edge = () => { g.beginPath(); g.moveTo(-s * 0.2, -s * 0.2); g.bezierCurveTo(-s * 0.8, -s * 0.62, -s * 1.5, -s * 0.86, -s * 2.2, -s * 0.8); };
        edge(); g.strokeStyle = 'rgba(150,96,20,0.8)'; g.lineWidth = 2.3; g.stroke();
        edge(); g.strokeStyle = '#ffe28a'; g.lineWidth = 1.5; g.stroke();
        edge(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 0.4; g.stroke();
        for (const [x, y, r] of [[-0.62, -0.47, 0.13], [-1.12, -0.69, 0.11], [-1.6, -0.79, 0.09]]) {
            glow(g, x * s, y * s, r * s * 2.6, '122,255,196', 0.7);
            g.fillStyle = '#e8fff2'; g.strokeStyle = '#ffe28a'; g.lineWidth = 0.6;
            g.beginPath(); g.moveTo(x * s, (y - r) * s); g.lineTo((x + r * 0.7) * s, y * s); g.lineTo(x * s, (y + r) * s); g.lineTo((x - r * 0.7) * s, y * s); g.closePath(); g.fill(); g.stroke();
        }
    });

    const body = part(-s * 1.3, -s * 2, s * 2.6, s * 3.4, g => {
        const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } };
        glow(g, 0, 0, s * 1.25, '77,255,150', 0.5);
        // sun halo behind the head
        glow(g, 0, -s * 0.98, s * 0.85, '255,226,138', 0.45);
        g.strokeStyle = '#ffe28a'; g.lineWidth = 0.8; g.beginPath(); g.arc(0, -s * 0.98, s * 0.5, 0, Math.PI * 2); g.stroke();
        for (let i = 0; i < 12; i++) {
            const a = i * Math.PI / 6, r1 = s * (i % 3 ? 0.62 : 0.76);
            g.lineWidth = i % 3 ? 0.5 : 0.9; g.beginPath();
            g.moveTo(Math.cos(a) * s * 0.55, -s * 0.98 + Math.sin(a) * s * 0.55); g.lineTo(Math.cos(a) * r1, -s * 0.98 + Math.sin(a) * r1); g.stroke();
        }
        // cut crystal torso, light from the upper left
        const T = [0, -0.92], W = [0, 1.0];
        poly([T, [-0.36, -0.42], [-0.13, -0.1]], '#f2fff7');
        poly([T, [-0.13, -0.1], [0.13, -0.1]], '#c4ffdc');
        poly([T, [0.13, -0.1], [0.36, -0.42]], '#74f0a8');
        poly([[-0.36, -0.42], [-0.32, 0.36], [-0.13, -0.1]], '#9dffc6');
        poly([[0.36, -0.42], [0.32, 0.36], [0.13, -0.1]], '#1fb872');
        poly([[-0.13, -0.1], [-0.32, 0.36], W], '#5cf09c');
        poly([[-0.13, -0.1], [0.13, -0.1], W], '#d8ffe8');
        poly([[0.13, -0.1], [0.32, 0.36], W], '#0f8f5a');
        poly([T, [0.36, -0.42], [0.32, 0.36], W, [-0.32, 0.36], [-0.36, -0.42]]);
        g.strokeStyle = 'rgba(244,255,248,0.95)'; g.lineWidth = 0.7; g.stroke();
        // gilded collar and waist
        g.strokeStyle = '#ffe28a'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(-s * 0.44, -s * 0.5); g.quadraticCurveTo(0, -s * 0.12, s * 0.44, -s * 0.5); g.stroke();
        g.lineWidth = 0.8; g.beginPath(); g.moveTo(-s * 0.33, s * 0.34); g.quadraticCurveTo(0, s * 0.62, s * 0.33, s * 0.34); g.stroke();
        // heart stone
        glow(g, 0, -s * 0.2, s * 0.42, '255,255,255', 0.95);
        poly([[0, -0.4], [0.13, -0.2], [0, 0.02], [-0.13, -0.2]], '#ffffff');
        g.strokeStyle = '#ffd866'; g.lineWidth = 0.6; g.stroke();
        // crown stone
        poly([[-0.3, -0.82], [-0.34, -1.2], [-0.16, -1.02], [0, -1.42], [0.16, -1.02], [0.34, -1.2], [0.3, -0.82], [0, -0.7]], '#ffe28a');
        g.strokeStyle = 'rgba(150,96,20,0.75)'; g.lineWidth = 0.5; g.stroke();
        poly([[0, -1.26], [0.13, -1.0], [0, -0.78], [-0.13, -1.0]], '#ffffff');
        poly([[0, -1.26], [0.13, -1.0], [0, -0.78]], '#a8ffd0');
    });

    _sCache.photo = { aura, plume, wingFar, wingNear, body };
    return _sCache.photo;
}

function _sDrawPart(p) { ctx.drawImage(p.c, p.x, p.y, p.w, p.h); }

// Ribbon of light a Spirit leaves while it circles the ship. Samples live on the spirit as x, y pairs.
const _S_RIBBON_POINTS = 16;
function _sDrawRibbon(spirit, now, moving, photo, alpha) {
    if (_mobPerf || _gfxLevel >= 2 || !_sAllowTrails() || _sReducedMotion()) { spirit._sTrail = null; return; }
    const t = spirit._sTrail || (spirit._sTrail = []);
    if (moving && now - (spirit._sTrailAt || 0) >= 30) {
        // A jump longer than any real step means the Spirit was moved, so the old ribbon is dropped
        if (t.length && Math.hypot(spirit.x - t[t.length - 2], spirit.y - t[t.length - 1]) > 90) t.length = 0;
        t.push(spirit.x, spirit.y); spirit._sTrailAt = now;
        if (t.length > _S_RIBBON_POINTS * 2) t.splice(0, 2);
    }
    const n = t.length / 2;
    if (n < 4) return;
    const px = i => i < n ? t[i * 2] : spirit.x, py = i => i < n ? t[i * 2 + 1] : spirit.y;
    const strands = photo ? [[0, 9, '45,255,140', 0.20], [0, 3.2, '190,255,220', 0.5], [7, 1.5, '255,226,138', 0.75], [-7, 1.5, '122,255,230', 0.65]]
        : [[0, 8, '224,64,251', 0.20], [0, 2.8, '255,184,255', 0.5], [6, 1.3, '255,214,250', 0.6]];
    ctx.save();
    for (const [off, w, rgb, a] of strands) {
        const left = [], right = [];
        for (let i = 0; i <= n; i++) {
            const j = Math.max(1, i), dx = px(j) - px(j - 1), dy = py(j) - py(j - 1), d = Math.hypot(dx, dy) || 1;
            const u = i / n, sway = off * Math.sin(i * 0.55 + now * 0.004) * (1 - u * 0.6), h = w * u * 0.5;
            const x = px(i) - dy / d * sway, y = py(i) + dx / d * sway;
            left.push(x - dy / d * h, y + dx / d * h); right.push(x + dy / d * h, y - dx / d * h);
        }
        ctx.globalAlpha = a * alpha; ctx.fillStyle = 'rgb(' + rgb + ')';
        ctx.beginPath(); ctx.moveTo(left[0], left[1]);
        for (let i = 2; i < left.length; i += 2) ctx.lineTo(left[i], left[i + 1]);
        for (let i = right.length - 2; i >= 0; i -= 2) ctx.lineTo(right[i], right[i + 1]);
        ctx.closePath(); ctx.fill();
    }
    ctx.restore();
}

// Slow breath of light: one ring that opens and fades around a Spirit
function _sDrawBreath(kind, now, period, r0, r1, alpha) {
    if (_sReducedMotion()) return;
    const u = (now % period) / period, r = r0 + (r1 - r0) * u, full = r * 96 / 68;
    ctx.globalAlpha = alpha * (1 - u) * Math.min(1, u * 6);
    ctx.drawImage(_sGetRingSprite(kind), -full, -full, full * 2, full * 2);
    ctx.globalAlpha = 1;
}

function _sGetAtomSprite() {
    if (_sCache.atom) return _sCache.atom;
    const dim = 24, ctr = 12;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');
    const ng = g.createRadialGradient(ctr, ctr, 0, ctr, ctr, 8);
    ng.addColorStop(0, '#ffffff');
    ng.addColorStop(0.35, '#aaff44');
    ng.addColorStop(1, 'rgba(0,200,60,0)');
    g.fillStyle = ng;
    g.beginPath();
    g.arc(ctr, ctr, 8, 0, Math.PI * 2);
    g.fill();
    _sCache.atom = c;
    return c;
}

function _sTraceMiniBladePath(g, r, teethScale) {
    // a slim crescent with needle tips: the outer edge keeps the full hit width, the inner edge hooks in at the middle
    const wrap = Math.PI * 0.55;
    const tipX = Math.cos(wrap) * r, tipY = Math.sin(wrap) * r;
    const mid = r * 0.68 * teethScale;
    g.beginPath();
    g.arc(0, 0, r, -wrap, wrap);
    g.bezierCurveTo(r * 0.34, r * 0.78, r * 0.7, r * 0.5, mid * 0.92, r * 0.2);
    g.lineTo(mid * 0.7, 0);
    g.lineTo(mid * 0.92, -r * 0.2);
    g.bezierCurveTo(r * 0.7, -r * 0.5, r * 0.34, -r * 0.78, tipX, -tipY);
    g.closePath();
}

function _sGetMiniBladeSprite(radius, tier) {
    const r = Math.round(radius || 70);
    const key = r + '_' + tier;
    if (_sCache.miniBlades[key]) return _sCache.miniBlades[key];
    const pad = tier === 0 ? 22 : 6;
    const w = r + pad * 2;
    const h = r * 2 + pad * 2;
    const cx = pad + Math.ceil(r * 0.25);
    const cy = h / 2;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.translate(cx, cy);

    if (tier === 2) {
        g.fillStyle = '#00ffff';
        _sTraceMiniBladePath(g, r, 1.2);
        g.fill();
    } else if (tier === 1) {
        const lg = g.createLinearGradient(r, 0, -r * 0.3, 0);
        lg.addColorStop(0, '#ffffff');
        lg.addColorStop(0.4, '#00e5ff');
        lg.addColorStop(1, '#006e80');
        g.fillStyle = lg;
        _sTraceMiniBladePath(g, r, 1);
        g.fill();
    } else {
        g.shadowColor = '#00ffff';
        g.shadowBlur = 18;
        g.fillStyle = 'rgba(0,255,255,0.34)';
        _sTraceMiniBladePath(g, r * 1.12, 1);
        g.fill();
        g.shadowBlur = 0;

        g.fillStyle = 'rgba(0,20,28,0.85)';
        _sTraceMiniBladePath(g, r, 1);
        g.fill();

        const lg = g.createLinearGradient(r, 0, r * 0.3, 0);
        lg.addColorStop(0, '#ffffff');
        lg.addColorStop(0.35, '#7ff5ff');
        lg.addColorStop(0.7, '#0088aa');
        lg.addColorStop(1, '#001820');
        g.fillStyle = lg;
        _sTraceMiniBladePath(g, r * 0.96, 1);
        g.fill();
        g.strokeStyle = 'rgba(220,255,255,0.92)';
        g.lineWidth = 1.4;
        g.stroke();
    }

    c._cx = cx;
    c._cy = cy;
    _sCache.miniBlades[key] = c;
    return c;
}

function _sGetSpinnerSquareSprite(r, glassy) {
    const rr = Math.round(r);
    const key = rr + (glassy ? '_g' : '_o');
    if (_sCache.spinnerSquares[key]) return _sCache.spinnerSquares[key];
    const pad = glassy ? 20 : 4;
    const half = rr * 0.72;
    const dim = Math.ceil((half + pad) * 2);
    const ctr = dim / 2;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');
    g.translate(ctr, ctr);

    if (glassy) {
        g.shadowColor = '#ff44aa';
        g.shadowBlur = 18;
    }
    const lg = g.createLinearGradient(-rr, -rr, rr, rr);
    if (glassy) {
        lg.addColorStop(0, 'rgba(255,180,220,0.58)');
        lg.addColorStop(1, 'rgba(200,20,110,0.38)');
    } else {
        lg.addColorStop(0, '#ff8ad4');
        lg.addColorStop(1, '#8a0f52');
    }
    g.fillStyle = lg;
    g.fillRect(-half, -half, half * 2, half * 2);
    g.shadowBlur = 0;

    if (glassy) {
        g.strokeStyle = 'rgba(255,230,245,0.45)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(-half * 0.7, -half * 0.3);
        g.lineTo(-half * 0.2, -half * 0.3);
        g.lineTo(-half * 0.2, half * 0.5);
        g.moveTo(half * 0.15, -half * 0.6);
        g.lineTo(half * 0.15, -half * 0.1);
        g.lineTo(half * 0.6, -half * 0.1);
        g.stroke();
        g.fillStyle = 'rgba(255,240,250,0.55)';
        g.beginPath();
        g.arc(-half * 0.2, half * 0.5, 1.4, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.arc(half * 0.6, -half * 0.1, 1.4, 0, Math.PI * 2);
        g.fill();
    }

    _sCache.spinnerSquares[key] = c;
    return c;
}

function _sGetSpinnerHaloSprite(boosted) {
    const key = boosted ? 'b' : 'n';
    if (_sCache.spinnerHalos[key]) return _sCache.spinnerHalos[key];
    const dim = 160, ctr = 80;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(ctr, ctr, 0, ctr, ctr, 78);
    rg.addColorStop(0, boosted ? 'rgba(255,155,220,0.18)' : 'rgba(255,68,170,0.12)');
    rg.addColorStop(0.65, boosted ? 'rgba(255,90,185,0.045)' : 'rgba(255,68,170,0.03)');
    rg.addColorStop(1, 'rgba(255,68,170,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(ctr, ctr, 78, 0, Math.PI * 2);
    g.fill();
    _sCache.spinnerHalos[key] = c;
    return c;
}

function _sGetBrangHaloSprite(recalling) {
    const key = recalling ? 'r' : 'n';
    if (_sCache.brangHalos[key]) return _sCache.brangHalos[key];
    const dim = 140, ctr = 70;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(ctr, ctr, 12, ctr, ctr, 68);
    if (recalling) {
        rg.addColorStop(0, 'rgba(255,233,133,0.62)');
        rg.addColorStop(0.5, 'rgba(45,255,115,0.34)');
        rg.addColorStop(1, 'rgba(45,255,115,0)');
    } else {
        rg.addColorStop(0, 'rgba(120,255,180,0.56)');
        rg.addColorStop(0.55, 'rgba(45,255,115,0.24)');
        rg.addColorStop(1, 'rgba(45,255,115,0)');
    }
    g.fillStyle = rg;
    g.beginPath();
    g.arc(ctr, ctr, 68, 0, Math.PI * 2);
    g.fill();
    _sCache.brangHalos[key] = c;
    return c;
}

function _sGetBrangStreakSprite() {
    if (_sCache.brangStreak) return _sCache.brangStreak;
    const w = 96, h = 32;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    for (let s = 0; s < 3; s++) {
        const y = 6 + s * 10;
        const len = 62 + s * 14;
        const lg = g.createLinearGradient(0, y, len, y);
        lg.addColorStop(0, 'rgba(220,255,235,0.85)');
        lg.addColorStop(0.5, 'rgba(74,222,128,0.45)');
        lg.addColorStop(1, 'rgba(45,255,115,0)');
        g.strokeStyle = lg;
        g.lineWidth = 2.4 - s * 0.4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(len, y);
        g.stroke();
    }
    _sCache.brangStreak = c;
    return c;
}

function _sGetVineAuraSprite() {
    if (_sCache.vineAura) return _sCache.vineAura;
    const dim = 128, ctr = 64;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(ctr, ctr, 12, ctr, ctr, 58);
    rg.addColorStop(0, 'rgba(60,220,80,0.06)');
    rg.addColorStop(0.68, 'rgba(40,200,70,0.28)');
    rg.addColorStop(0.92, 'rgba(80,255,120,0.34)');
    rg.addColorStop(1, 'rgba(20,150,50,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(ctr, ctr, 58, 0, Math.PI * 2);
    g.fill();
    _sCache.vineAura = c;
    return c;
}

function _sGetVineLeafSprite() {
    if (_sCache.vineLeaf) return _sCache.vineLeaf;
    const c = document.createElement('canvas');
    c.width = 16; c.height = 10;
    const g = c.getContext('2d');
    g.translate(8, 5);
    g.fillStyle = '#5ad448';
    g.beginPath();
    g.ellipse(0, 0, 6.5, 2.8, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#c8ffaa';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-5, 0);
    g.lineTo(5, 0);
    g.stroke();
    _sCache.vineLeaf = c;
    return c;
}

const _S_BURST_CAP = 64;
const _sBurstPool = new Array(_S_BURST_CAP);
for (let i = 0; i < _S_BURST_CAP; i++) {
    _sBurstPool[i] = {
        active: false, kind: '', x: 0, y: 0, angle: 0, size: 20,
        startAt: 0, dur: 120, flareKind: 'spirit', ringKind: 'spirit'
    };
}
let _sBurstHead = 0;

const _S_BOLT_CAP = 64;
const _sBoltPool = new Array(_S_BOLT_CAP);
for (let i = 0; i < _S_BOLT_CAP; i++) {
    _sBoltPool[i] = {
        active: false, kind: '', x1: 0, y1: 0, x2: 0, y2: 0,
        startAt: 0, dur: 200,
        jx0: 0, jx1: 0, jx2: 0, jx3: 0, jx4: 0, jx5: 0,
        forkX: 0, forkY: 0, forkEndX: 0, forkEndY: 0
    };
}
let _sBoltHead = 0;

const _S_MOTE_CAP = 96;
const _sMotePool = new Array(_S_MOTE_CAP);
for (let i = 0; i < _S_MOTE_CAP; i++) {
    _sMotePool[i] = {
        active: false, x: 0, y: 0, vx: 0, vy: 0,
        startAt: 0, dur: 350, size: 2.5, color: '#ffffff',
        shape: 0, rot: 0, vRot: 0
    };
}
let _sMoteHead = 0;

let _sLastDrawNow = 0;
let _sLastTrackedPE = 0;

function _resetSkillSVfx() {
    _sVfxRngState = 0x6d2b79f5;
    for (let i = 0; i < _S_BURST_CAP; i++) _sBurstPool[i].active = false;
    for (let i = 0; i < _S_BOLT_CAP; i++) _sBoltPool[i].active = false;
    for (let i = 0; i < _S_MOTE_CAP; i++) _sMotePool[i].active = false;
    _sBurstHead = 0;
    _sBoltHead = 0;
    _sMoteHead = 0;
    _sLastDrawNow = 0;
    _sLastTrackedPE = 0;
}
if (typeof _registerFxPoolReset === 'function') _registerFxPoolReset(_resetSkillSVfx);

function _sPushBurst(kind, x, y, angle, size, dur, flareKind, ringKind) {
    const slot = _sBurstPool[_sBurstHead];
    _sBurstHead = (_sBurstHead + 1) % _S_BURST_CAP;
    slot.active = true;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.angle = angle || 0;
    slot.size = size || 20;
    slot.startAt = _sNow();
    slot.dur = dur || 120;
    slot.flareKind = flareKind || 'spirit';
    slot.ringKind = ringKind || flareKind || 'spirit';
}

function _sPushMote(x, y, vx, vy, dur, size, color, shape, rot, vRot) {
    if (_mobPerf || !_sAllowParticles() || _sReducedMotion()) return;
    const slot = _sMotePool[_sMoteHead];
    _sMoteHead = (_sMoteHead + 1) % _S_MOTE_CAP;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.startAt = _sNow();
    slot.dur = dur;
    slot.size = size;
    slot.color = color;
    slot.shape = shape || 0; // 0: dot, 1: diamond, 2: streak
    slot.rot = rot || 0;
    slot.vRot = vRot || 0;
}

function _sPushBolt(kind, x1, y1, x2, y2, dur) {
    const slot = _sBoltPool[_sBoltHead];
    _sBoltHead = (_sBoltHead + 1) % _S_BOLT_CAP;
    slot.active = true;
    slot.kind = kind;
    slot.x1 = x1;
    slot.y1 = y1;
    slot.x2 = x2;
    slot.y2 = y2;
    slot.startAt = _sNow();
    slot.dur = dur || 200;
    if (kind === 'btm_bolt') {
        // I compute jagged offsets once on spawn so bolts freeze cleanly on pause.
        slot.jx0 = (_sVfxRandom() - 0.5) * 34;
        slot.jx1 = (_sVfxRandom() - 0.5) * 32;
        slot.jx2 = (_sVfxRandom() - 0.5) * 26;
        slot.jx3 = (_sVfxRandom() - 0.5) * 20;
        slot.jx4 = (_sVfxRandom() - 0.5) * 14;
        slot.jx5 = (_sVfxRandom() - 0.5) * 8;
        const fy = y1 + (y2 - y1) * 0.45;
        slot.forkX = x2 + slot.jx2;
        slot.forkY = fy;
        slot.forkEndX = slot.forkX + (_sVfxRandom() < 0.5 ? -1 : 1) * (18 + _sVfxRandom() * 22);
        slot.forkEndY = fy + 24 + _sVfxRandom() * 28;
    }
}

function _spawnSkillSFx(type, x, y, a, b) {
    if (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 4 && type !== 'summon' && type !== 'spirit_depart' && type !== 'spinner_launch' && type !== 'spinner_despawn' && type !== 'dnt_dissolve') return;
    switch (type) {
        case 'summon': {
            _sPushBurst('summon', x, y, 0, 56, 320, 'spirit', 'spirit');
            const n = _gfxLevel === 0 ? 8 : 4;
            for (let i = 0; i < n; i++) {
                const ang = (i / n) * Math.PI * 2;
                _sPushMote(x, y, Math.cos(ang) * 130, Math.sin(ang) * 130, 380, 4, i % 2 === 0 ? '#ffb8ff' : '#e040fb', 1, ang, 4);
            }
            break;
        }
        case 'bullet_hit': {
            const isPhoto = !!a;
            _sPushBurst('hit', x, y, _sVfxRandom() * Math.PI, isPhoto ? 22 : 18, 85, isPhoto ? 'photo' : 'spirit', isPhoto ? 'gold' : 'spirit');
            if (_gfxLevel === 0) {
                for (let i = 0; i < 2; i++) {
                    const ang = _sVfxRandom() * Math.PI * 2;
                    _sPushMote(x, y, Math.cos(ang) * 90, Math.sin(ang) * 90, 180, 2.2, isPhoto ? '#d9ffe6' : '#ffb8ff', 1, ang, 6);
                }
            }
            break;
        }
        case 'bullet_erase': {
            _sPushBurst('erase', x, y, 0, 14, 75, 'photo', 'photo');
            break;
        }
        case 'arc_launch': {
            _sPushBurst('arc_launch', x, y, a || 0, 44, 130, 'lime', 'lime');
            break;
        }
        case 'arc_hit': {
            const ang = a || 0;
            _sPushBurst('slash', x, y, ang, 38, 105, 'lime', 'lime');
            if (_gfxLevel <= 1) {
                for (let i = -1; i <= 1; i += 2) {
                    const sa = ang + i * 1.1;
                    _sPushMote(x, y, Math.cos(sa) * 165, Math.sin(sa) * 165, 220, 3, '#d9ff88', 2, sa, 0);
                }
            }
            break;
        }
        case 'arc_cut_bullet': {
            _sPushBurst('erase', x, y, 0, 16, 80, a ? 'cyan' : 'lime', a ? 'cyan' : 'lime');
            break;
        }
        case 'mini_arc_hit': {
            const ang = a || 0;
            _sPushBurst('slash', x, y, ang, 28, 95, 'cyan', 'cyan');
            if (_gfxLevel === 0) {
                _sPushMote(x, y, Math.cos(ang + 0.9) * 140, Math.sin(ang + 0.9) * 140, 180, 2.5, '#e0ffff', 2, ang + 0.9, 0);
                _sPushMote(x, y, Math.cos(ang - 0.9) * 140, Math.sin(ang - 0.9) * 140, 180, 2.5, '#00e5ff', 2, ang - 0.9, 0);
            }
            break;
        }
        case 'finale_laser': {
            _sPushBolt('finale_laser', x, y, a, b, 155);
            _sPushBurst('hit', a, b, 0, 24, 95, 'crimson', 'crimson');
            break;
        }
        case 'spinner_launch': {
            const ang = a || 0;
            _sPushBurst('spinner_launch', x, y, ang, 78, 260, 'spirit', 'crimson');
            const n = _gfxLevel === 0 ? 10 : 5;
            for (let i = 0; i < n; i++) {
                const ma = ang + (_sVfxRandom() - 0.5) * 1.1;
                const spd = 160 + _sVfxRandom() * 140;
                _sPushMote(x, y, Math.cos(ma) * spd, Math.sin(ma) * spd, 320, 3.2, i % 2 === 0 ? '#ffffff' : '#ff55cc', 1, ma, 8);
            }
            break;
        }
        case 'spinner_bounce': {
            const nx = a || 0, ny = b || 0;
            const normAng = Math.atan2(ny, nx);
            _sPushBurst('bounce', x, y, normAng, 42, 150, 'cyan', 'spirit');
            if (_gfxLevel <= 1) {
                for (let i = 0; i < 4; i++) {
                    const sa = normAng + (_sVfxRandom() - 0.5) * 1.4;
                    const spd = 120 + _sVfxRandom() * 110;
                    _sPushMote(x, y, Math.cos(sa) * spd, Math.sin(sa) * spd, 220, 2.8, i % 2 === 0 ? '#e0ffff' : '#ff88dd', 2, sa, 0);
                }
            }
            break;
        }
        case 'spinner_hit': {
            _sPushBurst('crunch', x, y, _sVfxRandom() * Math.PI, 44, 120, 'spirit', 'crimson');
            break;
        }
        case 'spirit_depart': {
            if (typeof _spawnSpiritNova === 'function') _spawnSpiritNova(x, y);
            break;
        }
        case 'spinner_despawn': {
            _sPushBurst('summon', x, y, 0, (a || 80) * 0.8, 240, 'spirit', 'cyan');
            const n = _gfxLevel === 0 ? 8 : 4;
            for (let i = 0; i < n; i++) {
                const sa = (i / n) * Math.PI * 2;
                _sPushMote(x, y, Math.cos(sa) * 180, Math.sin(sa) * 180, 340, 3.5, i % 2 === 0 ? '#ff55cc' : '#00e5ff', 1, sa, 9);
            }
            break;
        }
        case 'brang_throw': {
            _sPushBurst('arc_launch', x, y, a || 0, 42, 135, 'gold', 'photo');
            break;
        }
        case 'brang_hit': {
            const ang = a || 0;
            _sPushBurst('slash', x, y, ang, 46, 115, 'gold', 'photo');
            if (_gfxLevel <= 1) {
                for (let sgn = -1; sgn <= 1; sgn += 2) {
                    const sa = ang + sgn * 0.45;
                    _sPushMote(x, y, Math.cos(sa) * 185, Math.sin(sa) * 185, 210, 3.2, '#d9ffe6', 2, sa, 0);
                }
            }
            break;
        }
        case 'brang_bounce': {
            _sPushBurst('bounce', x, y, 0, 36, 140, 'photo', 'gold');
            break;
        }
        case 'dnt_dissolve': {
            const sz = a || 24;
            _sPushBurst('dissolve', x, y, 0, sz * 1.4, 240, 'photo', 'gold');
            const n = _gfxLevel === 0 ? 6 : 3;
            for (let i = 0; i < n; i++) {
                const vx = (_sVfxRandom() - 0.5) * 70;
                const vy = -90 - _sVfxRandom() * 110;
                _sPushMote(x + (_sVfxRandom() - 0.5) * sz * 0.6, y, vx, vy, 380, 3, i % 2 === 0 ? '#d9ffe6' : '#ffe985', 1, 0, 5);
            }
            break;
        }
        case 'btm_bolt': {
            _sPushBolt('btm_bolt', x, 0, x, y, 220);
            _sPushBurst('hit', x, y, 0, 26, 120, 'photo', 'gold');
            break;
        }
        case 'btm_bullet_erase': {
            _sPushBurst('erase', x, y, 0, 15, 85, 'photo', 'photo');
            break;
        }
    }
}
window._spawnSkillSFx = _spawnSkillSFx;

function _drawSkillSVfx() {
    const now = _sNow();
    const dtSec = _sLastDrawNow > 0 ? Math.min(0.05, Math.max(0, (now - _sLastDrawNow) / 1000)) : 0;
    _sLastDrawNow = now;

    const allowGlow = _sAllowGlow();
    const reduced = _sReducedMotion();
    const bright = _sBright() * (reduced ? 0.4 : 1);
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);

    // 1. Pooled bolts (Spirit Finale lasers & Back to Motherland lightning)
    ctx.save();
    for (let i = 0; i < _S_BOLT_CAP; i++) {
        const b = _sBoltPool[i];
        if (!b.active) continue;
        const age = now - b.startAt;
        if (age < 0 || age >= b.dur) { b.active = false; continue; }
        const p = age / b.dur;
        const fade = Math.pow(1 - p, 1.5);

        if (b.kind === 'finale_laser') {
            ctx.globalAlpha = fade * 0.5 * bright;
            ctx.strokeStyle = '#ff2277';
            ctx.lineWidth = low ? 5 : 9;
            ctx.beginPath();
            ctx.moveTo(b.x1, b.y1);
            ctx.lineTo(b.x2, b.y2);
            ctx.stroke();

            ctx.globalAlpha = fade * 0.95 * bright;
            ctx.strokeStyle = '#ffd6f5';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(b.x1, b.y1);
            ctx.lineTo(b.x2, b.y2);
            ctx.stroke();
        } else if (b.kind === 'btm_bolt') {
            const x = b.x2, y = b.y2;
            const dy = y - b.y1;
            const p1x = x + b.jx0, p1y = b.y1 + dy * 0.14;
            const p2x = x + b.jx1, p2y = b.y1 + dy * 0.30;
            const p3x = x + b.jx2, p3y = b.y1 + dy * 0.45;
            const p4x = x + b.jx3, p4y = b.y1 + dy * 0.62;
            const p5x = x + b.jx4, p5y = b.y1 + dy * 0.78;
            const p6x = x + b.jx5, p6y = b.y1 + dy * 0.90;

            ctx.globalAlpha = fade * 0.55 * bright;
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = low ? 3 : 6;
            ctx.beginPath();
            ctx.moveTo(x, b.y1);
            ctx.lineTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.lineTo(p3x, p3y);
            ctx.lineTo(p4x, p4y); ctx.lineTo(p5x, p5y); ctx.lineTo(p6x, p6y);
            ctx.lineTo(x, y);
            ctx.stroke();

            if (!low) {
                ctx.globalAlpha = fade * 0.45 * bright;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(b.forkX, b.forkY);
                ctx.lineTo(b.forkEndX, b.forkEndY);
                ctx.stroke();
            }

            ctx.globalAlpha = fade * 0.95 * bright;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = low ? 1.2 : 2.1;
            ctx.beginPath();
            ctx.moveTo(x, b.y1);
            ctx.lineTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.lineTo(p3x, p3y);
            ctx.lineTo(p4x, p4y); ctx.lineTo(p5x, p5y); ctx.lineTo(p6x, p6y);
            ctx.lineTo(x, y);
            ctx.stroke();
        }
    }
    ctx.restore();

    // 2. Pooled bursts (additive star flares & shock rings)
    ctx.save();
    if (allowGlow && !low) ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < _S_BURST_CAP; i++) {
        const b = _sBurstPool[i];
        if (!b.active) continue;
        const age = now - b.startAt;
        if (age < 0 || age >= b.dur) { b.active = false; continue; }
        const p = age / b.dur;
        const easeOut = 1 - Math.pow(1 - p, 3);
        const fade = 1 - p * p;

        const flare = _sGetFlareSprite(b.flareKind);
        const ring = _sGetRingSprite(b.ringKind);

        if (b.kind === 'hit' || b.kind === 'crunch') {
            const fSz = b.size * (b.kind === 'crunch' ? 1.55 : 1.15) * (1 - p * 0.35);
            ctx.globalAlpha = fade * 0.85 * bright;
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.angle);
            ctx.drawImage(flare, -fSz, -fSz, fSz * 2, fSz * 2);
            ctx.restore();
            if (b.kind === 'crunch' || !low) {
                const rSz = b.size * (0.4 + easeOut * 0.95);
                ctx.globalAlpha = fade * 0.65 * bright;
                ctx.drawImage(ring, b.x - rSz, b.y - rSz, rSz * 2, rSz * 2);
            }
        } else if (b.kind === 'erase') {
            const rSz = b.size * (0.45 + easeOut * 0.85);
            ctx.globalAlpha = fade * 0.72 * bright;
            ctx.drawImage(ring, b.x - rSz, b.y - rSz, rSz * 2, rSz * 2);
        } else if (b.kind === 'slash' || b.kind === 'arc_launch') {
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.angle);
            const sx = b.size * (1.35 + easeOut * 0.4);
            const sy = b.size * 0.42 * (1 - p * 0.5);
            ctx.globalAlpha = fade * 0.9 * bright;
            ctx.drawImage(flare, -sx, -sy, sx * 2, sy * 2);
            ctx.restore();
            if (b.kind === 'arc_launch') {
                const rSz = b.size * (0.35 + easeOut * 0.95);
                ctx.globalAlpha = fade * 0.65 * bright;
                ctx.drawImage(ring, b.x - rSz, b.y - rSz, rSz * 2, rSz * 2);
            }
        } else if (b.kind === 'summon' || b.kind === 'spinner_launch') {
            const fSz = b.size * (1.1 - p * 0.55);
            ctx.globalAlpha = Math.max(0, 1 - p * 1.35) * 0.9 * bright;
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.angle + p * 0.8);
            ctx.drawImage(flare, -fSz, -fSz, fSz * 2, fSz * 2);
            ctx.restore();

            const r1 = b.size * (0.3 + easeOut * 1.25);
            ctx.globalAlpha = fade * 0.8 * bright;
            ctx.drawImage(ring, b.x - r1, b.y - r1, r1 * 2, r1 * 2);
            if (!low) {
                const r2 = b.size * (0.15 + easeOut * 0.8);
                ctx.globalAlpha = fade * 0.55 * bright;
                ctx.drawImage(ring, b.x - r2, b.y - r2, r2 * 2, r2 * 2);
            }
        } else if (b.kind === 'bounce') {
            const rSz = b.size * (0.35 + easeOut * 0.9);
            ctx.globalAlpha = fade * 0.72 * bright;
            ctx.drawImage(ring, b.x - rSz, b.y - rSz, rSz * 2, rSz * 2);
        } else if (b.kind === 'dissolve') {
            // Vertical light pillar + expanding emerald-gold halo
            const pw = b.size * 0.48 * (1 - p * 0.55);
            const ph = b.size * (1.4 + easeOut * 1.2);
            ctx.globalAlpha = Math.max(0, 1 - p * 1.2) * 0.9 * bright;
            ctx.drawImage(flare, b.x - pw, b.y - ph, pw * 2, ph * 2);
            const rSz = b.size * (0.4 + easeOut * 1.15);
            ctx.globalAlpha = fade * 0.75 * bright;
            ctx.drawImage(ring, b.x - rSz, b.y - rSz, rSz * 2, rSz * 2);
        }
    }
    ctx.restore();

    // 3. Pooled motes (shards, spores, streaks - frozen when dtSec === 0)
    if (!low && !reduced && _sAllowParticles()) {
        ctx.save();
        for (let i = 0; i < _S_MOTE_CAP; i++) {
            const m = _sMotePool[i];
            if (!m.active) continue;
            const age = now - m.startAt;
            if (age < 0 || age >= m.dur) { m.active = false; continue; }
            if (dtSec > 0) {
                m.x += m.vx * dtSec;
                m.y += m.vy * dtSec;
                m.vx *= 0.96;
                m.vy *= 0.96;
                m.rot += m.vRot * dtSec;
            }
            const fade = 1 - (age / m.dur);
            ctx.globalAlpha = fade * 0.9 * bright;
            ctx.fillStyle = m.color;
            ctx.save();
            ctx.translate(m.x, m.y);
            ctx.rotate(m.rot);
            if (m.shape === 1) {
                const s = m.size * (0.5 + 0.5 * fade);
                ctx.beginPath();
                ctx.moveTo(0, -s * 1.4);
                ctx.lineTo(s * 0.7, 0);
                ctx.lineTo(0, s * 1.4);
                ctx.lineTo(-s * 0.7, 0);
                ctx.closePath();
                ctx.fill();
            } else if (m.shape === 2) {
                const len = m.size * 3.2 * fade;
                ctx.fillRect(-len * 0.5, -0.9, len, 1.8);
            } else {
                ctx.beginPath();
                ctx.arc(0, 0, m.size * fade, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
        ctx.restore();
    }
}
window._drawSkillSVfx = _drawSkillSVfx;
window._resetSkillSVfx = _resetSkillSVfx;

function _drawNormalSpirit(spirit) {
    if (!spirit) return;
    const now = _sNow();
    const timeRemaining = spirit.duration - (gameElapsedTime - spirit.spawnGameTime);
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const reduced = _sReducedMotion();
    const allowGlow = _sAllowGlow();
    const bright = _sBright();

    // Track Primeval Energy changes to pulse subtle charge feedback on the Spirit
    const emit = spirit._sLastParticleNow != null && now > spirit._sLastParticleNow && (typeof gamePaused === 'undefined' || !gamePaused);
    spirit._sLastParticleNow = now;
    const pe = typeof primevalEnergy !== 'undefined' ? primevalEnergy : 0;
    if (emit && pe > _sLastTrackedPE + 0.5 && !low && _sAllowParticles() && !reduced) {
        _sPushMote(
            spirit.x + (_sVfxRandom() - 0.5) * 26,
            spirit.y + (_sVfxRandom() - 0.5) * 26,
            (_sVfxRandom() - 0.5) * 24,
            -35 - _sVfxRandom() * 25,
            340, 2.5, '#4ade80', 1, 0, 5
        );
    }
    _sLastTrackedPE = pe;

    ctx.save();

    // Title + hexagram over player on initial summon (uses gameElapsedTime so it freezes on pause)
    if (spirits.length > 0 && spirit === spirits[spirits.length - 1]) {
        const elapsed = Math.max(0, gameElapsedTime - spirit.spawnGameTime);
        const textT = Math.min(elapsed / 150, 1) * Math.max(0, 1 - (elapsed - 150) / 1250);
        if (textT > 0.02) {
            const tx = player.x;
            const ty = player.y - 100;

            ctx.save();
            const hexR = 55 + (reduced ? 0 : 5 * Math.sin(now / 400));
            const rot1 = reduced ? 0 : now / 2200;
            const rot2 = reduced ? Math.PI / 8 : -now / 1800;
            ctx.globalAlpha = textT * 0.65;
            ctx.translate(player.x, player.y);

            ctx.strokeStyle = 'rgba(255,100,255,0.55)';
            ctx.lineWidth = 1.2;
            ctx.setLineDash(_sDash0);
            ctx.beginPath();
            ctx.arc(0, 0, hexR * 1.3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash(_sDash1);

            for (let tri = 0; tri < 2; tri++) {
                const rot = tri === 0 ? rot1 : rot2;
                ctx.strokeStyle = tri === 0 ? 'rgba(255,80,255,0.85)' : 'rgba(200,0,255,0.7)';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                for (let i = 0; i < 4; i++) {
                    const a = rot + (i / 4) * Math.PI * 2 + (tri === 1 ? Math.PI / 4 : 0);
                    if (i === 0) ctx.moveTo(Math.cos(a) * hexR, Math.sin(a) * hexR);
                    else ctx.lineTo(Math.cos(a) * hexR, Math.sin(a) * hexR);
                }
                ctx.closePath();
                ctx.stroke();
            }

            const flare = _sGetFlareSprite('spirit');
            for (let i = 0; i < 8; i++) {
                const a = rot1 + (i / 8) * Math.PI * 2;
                const px = Math.cos(a) * hexR, py = Math.sin(a) * hexR;
                ctx.fillStyle = 'rgba(255,210,255,0.92)';
                ctx.beginPath();
                ctx.arc(px, py, 2.8, 0, Math.PI * 2);
                ctx.fill();
                if (!low) ctx.drawImage(flare, px - 8, py - 8, 16, 16);
            }
            ctx.restore();

            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.globalAlpha = textT * 0.24;
            ctx.font = 'bold 85px serif';
            ctx.fillStyle = '#ff44ff';
            ctx.fillText('星王召靈審滅', tx, ty - 8);

            ctx.globalAlpha = textT * 0.92;
            ctx.font = 'bold 22px "Arial Black", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('SUMMONED SPIRIT JUDGMENT', tx, ty - 50);

            ctx.globalAlpha = textT * 0.92;
            ctx.font = 'italic 12px monospace';
            ctx.fillStyle = '#ff88ff';
            ctx.fillText('- Tinh Vương: Triệu Linh Diệt Phán -', tx, ty - 30);
            ctx.restore();
        }
    }

    // Finale center flight telegraph (anchor reticle + spiral wisps)
    if (spirit.isFinishing && spirit.finaleState === 'moving' && spirit.finaleTargetPos) {
        const tx = spirit.finaleTargetPos.x, ty = spirit.finaleTargetPos.y;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(now / 900);
        ctx.strokeStyle = 'rgba(255,80,180,0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash(_sDash2);
        ctx.beginPath();
        ctx.arc(0, 0, 42 + Math.sin(now / 150) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash(_sDash1);
        ctx.restore();
    }

    // Finale 2.5s charge mandala (replaces flat full-width red circle)
    if (spirit.isFinishing && spirit.finaleState === 'charging') {
        const chargeRatio = Math.max(0, Math.min(1, 1 - spirit.finaleChargeTime / 2500));
        const mandalaR = 46 + (1 - chargeRatio) * 85;
        ctx.save();
        ctx.translate(spirit.x, spirit.y);
        if (allowGlow && !low) ctx.globalCompositeOperation = 'lighter';

        const halo = _getGlowSprite('rgba(255,35,120,0.45)', 20);
        if (halo) {
            const hr = 42 + chargeRatio * 40;
            ctx.globalAlpha = (0.12 + chargeRatio * 0.16) * bright;
            ctx.drawImage(halo, -hr, -hr, hr * 2, hr * 2);
        }

        ctx.globalAlpha = (0.4 + chargeRatio * 0.55) * bright;
        ctx.strokeStyle = '#ff3388';
        ctx.lineWidth = 2.2;
        ctx.save();
        ctx.rotate(now / 500);
        ctx.beginPath();
        ctx.arc(0, 0, mandalaR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash(_sDash3);
        ctx.strokeStyle = '#ffb8ff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, mandalaR * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash(_sDash1);
        ctx.restore();

        if (!low) {
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2 - now / 700;
                const d = mandalaR * (1 - ((now / 550 + i * 0.17) % 1));
                ctx.fillStyle = '#ffd6f5';
                ctx.beginPath();
                ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    const size = spirit.isFinishing ? 30 : 15;
    const floatOffset = reduced ? 0 : Math.sin(now / 500) * (size * 0.25);
    const sx = spirit.x, sy = spirit.y + floatOffset;

    if (!spirit.isFinishing) _sDrawRibbon(spirit, now, emit, false, bright);

    ctx.save();
    ctx.translate(sx, sy);
    if (!low) _sDrawBreath('spirit', now, 1800, size * 1.2, size * 3.4, 0.55 * bright);

    // Background glow behind the halo (cached sprites, zero shadowBlur)
    const bgR = size * 2.7;
    const bgGlow = _getGlowSprite('rgba(200,20,255,0.42)', 20);
    ctx.globalAlpha = 0.24 * bright;
    if (allowGlow && bgGlow) ctx.drawImage(bgGlow, -bgR, -bgR, bgR * 2, bgR * 2);
    const bgR2 = size * 1.6;
    const bgGlow2 = _getGlowSprite('rgba(255,120,255,0.35)', 20);
    ctx.globalAlpha = 0.18 * bright;
    if (allowGlow && bgGlow2) ctx.drawImage(bgGlow2, -bgR2, -bgR2, bgR2 * 2, bgR2 * 2);
    ctx.globalAlpha = 0.65 * bright;
    const sealR = size * 2.9;
    ctx.drawImage(_sGetSealSprite(false), -sealR, -sealR, sealR * 2, sealR * 2);
    ctx.globalAlpha = 1;

    // Outer dashed halo ring
    const haloR = size * 2.4;
    ctx.save();
    ctx.rotate(now / 1200);
    ctx.strokeStyle = 'rgba(255,130,255,0.95)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash(size >= 22 ? _sSpiritDashLarge : _sSpiritDashSmall);
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(_sDash1);
    ctx.restore();

    // Inner ring + 3 orbiting nodes
    const innerR = haloR * 0.75;
    ctx.save();
    ctx.rotate(-now / 800);
    ctx.strokeStyle = 'rgba(220,90,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const nx = Math.cos(a) * innerR, ny = Math.sin(a) * innerR;
        ctx.fillStyle = 'rgba(255,0,255,0.95)';
        ctx.beginPath();
        ctx.arc(nx, ny, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(nx, ny, 3.0, 0, Math.PI * 2);
        ctx.fill();
        if (!low) {
            const fr = 11 + (reduced ? 0 : 3 * Math.sin(now / 260 + i * 2.1));
            ctx.globalAlpha = 0.75 * bright;
            ctx.drawImage(_sGetFlareSprite('spirit'), nx - fr, ny - fr, fr * 2, fr * 2);
            ctx.globalAlpha = 1;
        }
    }
    ctx.restore();

    // Mana charge arc + 100% Primeval Creation ready aura on the Spirit itself
    if (!spirit.isFinishing && pe > 0) {
        const frac = Math.min(1, pe / 100);
        ctx.strokeStyle = pe >= 100 ? 'rgba(130,255,180,0.95)' : 'rgba(74,222,128,0.75)';
        ctx.lineWidth = pe >= 100 ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, innerR + 4.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();

        if (pe >= 100) {
            const pPulse = reduced ? 0.85 : (0.65 + 0.35 * Math.sin(now / 180));
            const readyFlare = _sGetFlareSprite('photo');
            if (allowGlow && !low) {
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = 0.4 * pPulse * bright;
                ctx.drawImage(readyFlare, -haloR * 1.1, -haloR * 1.1, haloR * 2.2, haloR * 2.2);
                ctx.restore();
            }
            const emShard = _sGetSpiritShardSprite(size, true);
            const hw = emShard.width / 2, hh = emShard.height / 2;
            for (let i = 0; i < 4; i++) {
                const ra = now / 480 + (i / 4) * Math.PI * 2;
                const rx = Math.cos(ra) * (haloR * 1.05);
                const ry = Math.sin(ra) * (haloR * 1.05);
                ctx.save();
                ctx.translate(rx, ry);
                ctx.rotate(ra + Math.PI / 2);
                ctx.globalAlpha = 0.85 * pPulse;
                ctx.drawImage(emShard, -hw, -hh);
                ctx.restore();
            }
        }
    }

    // Trailing petals (baked offscreen sprite, zero per-frame gradients)
    const petalSp = _sGetSpiritPetalSprite(size);
    const pw2 = petalSp.width / 2, ph2 = petalSp.height / 2;
    const petalCount = low ? 4 : 6;
    for (let i = 0; i < petalCount; i++) {
        const a = now / 1000 + (i / petalCount) * Math.PI * 2;
        const px = Math.cos(a) * (size * 1.35);
        const py = Math.sin(a) * (size * 0.65) + Math.sin(now / 400 + i) * (size / 6);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + Math.PI / 2);
        ctx.drawImage(petalSp, -pw2, -ph2);
        ctx.restore();
    }

    // Crystal fragments (baked offscreen sprite)
    const shardSp = _sGetSpiritShardSprite(size, false);
    const sw2 = shardSp.width / 2, sh2 = shardSp.height / 2;
    const fragCount = low ? 2 : 4;
    for (let i = 0; i < fragCount; i++) {
        const fPhase = now / 600 + i * 1.5;
        const fDist = size * 1.05 + Math.sin(fPhase * 2.5) * (size * 0.15);
        const fx = Math.cos(fPhase) * fDist;
        const fy = Math.sin(fPhase) * fDist;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(now / 350 + i);
        ctx.drawImage(shardSp, -sw2, -sh2);
        ctx.restore();
    }

    // Main core (baked sprite) + live flicker 4-point star + highlight
    const coreSp = _sGetSpiritCoreSprite(size);
    ctx.drawImage(coreSp, -coreSp.width / 2, -coreSp.height / 2);

    ctx.save();
    ctx.rotate(now / -1200);
    const starAlpha = reduced ? 0.8 : (0.6 + 0.3 * Math.sin(now / 150));
    ctx.fillStyle = `rgba(255,255,255,${starAlpha})`;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.lineTo(0, -size * 1.1);
        ctx.lineTo(size * 0.12, -size * 0.25);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.15, -size * 0.15, size * 0.25, size * 0.12, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();

    // 60ms bullet-fire muzzle glint (single timestamp check, zero alloc)
    if (!reduced && spirit._lastShotAt) {
        const sAge = now - spirit._lastShotAt;
        if (sAge >= 0 && sAge < 65) {
            const sp = 1 - sAge / 65;
            const flare = _sGetFlareSprite('spirit');
            const mAng = spirit._lastShotAngle != null ? spirit._lastShotAngle : -Math.PI / 2;
            const mx = Math.cos(mAng) * (size * 0.9);
            const my = Math.sin(mAng) * (size * 0.9);
            ctx.save();
            if (allowGlow) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = sp * 0.85 * bright;
            const ms = size * (0.85 + 0.35 * sp);
            ctx.drawImage(flare, mx - ms, my - ms, ms * 2, ms * 2);
            ctx.restore();
        }
    }

    ctx.restore(); // end translate(sx, sy)

    // Duration bar
    const bw = 42, bh = 5;
    const bx = spirit.x - bw / 2, by = spirit.y - size - 16;
    ctx.fillStyle = '#222';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#333';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'white';
    ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, timeRemaining / spirit.duration)), bh);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(bx, by, bw, bh);

    // Glory indicator
    if (gloryForJusticeActive) {
        ctx.fillStyle = 'lime';
        ctx.beginPath();
        ctx.moveTo(spirit.x - 5, spirit.y - size - 26);
        ctx.lineTo(spirit.x + 5, spirit.y - size - 26);
        ctx.lineTo(spirit.x, spirit.y - size - 36);
        ctx.closePath();
        ctx.fill();
    }

    // Domain tint (gold/cobalt)
    if (skillShiftActive) {
        ctx.save();
        ctx.fillStyle = 'rgba(70,130,255,0.30)';
        ctx.beginPath();
        ctx.arc(spirit.x, spirit.y, size * 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,210,120,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(spirit.x, spirit.y, size * 1.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    ctx.restore();
}

function drawSpirit(spirit) {
    if (!spirit) return;
    if (spirit.isPhotokrystos) { drawPhotokrystos(spirit); return; }
    _drawNormalSpirit(spirit);
}

const _sSilkStrands = [
        { off: 0, len: 155, w: 2.6, ph: 0.0, col: 'rgba(255,255,255,' },
        { off: -9, len: 130, w: 2.0, ph: 0.7, col: 'rgba(200,255,220,' },
        { off: 9, len: 130, w: 2.0, ph: 1.4, col: 'rgba(200,255,220,' },
        { off: -20, len: 105, w: 1.5, ph: 1.1, col: 'rgba(100,255,160,' },
        { off: 20, len: 105, w: 1.5, ph: 1.8, col: 'rgba(100,255,160,' },
        { off: -33, len: 80, w: 1.1, ph: 0.4, col: 'rgba(45,255,115,' },
        { off: 33, len: 80, w: 1.1, ph: 2.1, col: 'rgba(45,255,115,' },
        { off: 4, len: 185, w: 0.9, ph: 2.8, col: 'rgba(255,233,133,' },
        { off: -4, len: 185, w: 0.9, ph: 3.5, col: 'rgba(220,255,235,' }
    ];

function _drawPhotoSilkTail(sx, sy, behindAngle, now, progress) {
    const alpha = Math.min(1, progress * 2.5);
    if (alpha < 0.01) return;
    const bDx = Math.cos(behindAngle), bDy = Math.sin(behindAngle);
    const pDx = -bDy, pDy = bDx;
    const t = _sReducedMotion() ? 0 : now / 1000;


    ctx.save();
    ctx.lineCap = 'round';
    const count = (_mobPerf || _gfxLevel >= 2) ? 3 : _sSilkStrands.length;
    for (let i = 0; i < count; i++) {
        const s = _sSilkStrands[i];
        const amp = 14 + Math.abs(s.off) * 0.6;
        const w1 = Math.sin(t * 3.6 + s.ph) * amp;
        const w2 = Math.sin(t * 2.9 + s.ph + 1.3) * amp * 1.5;
        const w3 = Math.sin(t * 4.3 + s.ph + 2.8) * amp * 0.7;
        const d1 = s.len * 0.28;
        const d2 = s.len * 0.62;
        const cp1x = sx + bDx * d1 + pDx * (s.off + w1);
        const cp1y = sy + bDy * d1 + pDy * (s.off + w1);
        const cp2x = sx + bDx * d2 + pDx * (s.off + w2);
        const cp2y = sy + bDy * d2 + pDy * (s.off + w2);
        const ex = sx + bDx * s.len + pDx * (s.off + w3);
        const ey = sy + bDy * s.len + pDy * (s.off + w3);

        ctx.strokeStyle = s.col + (0.28 * alpha).toFixed(3) + ')';
        ctx.lineWidth = s.w * 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
        ctx.stroke();

        ctx.strokeStyle = s.col + (0.72 * alpha).toFixed(3) + ')';
        ctx.lineWidth = s.w;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cp1x, cp1y, cp2x, cp2y);
        ctx.stroke();
    }
    ctx.restore();
}

function drawPhotokrystos(spirit) {
    const now = _sNow();
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const reduced = _sReducedMotion();
    const allowGlow = _sAllowGlow();
    const bright = _sBright();

    const emit = spirit._sLastParticleNow != null && now > spirit._sLastParticleNow && (typeof gamePaused === 'undefined' || !gamePaused);
    spirit._sLastParticleNow = now;

    ctx.save();
    let sx = spirit.x, sy = spirit.y;
    const size = 18.2;
    const t = now / 1000;

    // Graceful 500ms ascension dissolve during BTM releasing phase
    let departAlpha = 1;
    let departScale = 1;
    if (spirit._btmPhase === 'releasing') {
        const relP = Math.min(1, (spirit._btmTimer || 0) / 500);
        departAlpha = Math.max(0, 1 - Math.pow(relP, 1.4));
        departScale = 1 + relP * 0.45;
        sy -= relP * 28;
    }

    // DNT smooth body rotation toward locked target
    if (!spirit._dntSpiritRot) spirit._dntSpiritRot = 0;
    const _dntRotTarget = (spirit._dntState === 'aiming' || spirit._dntState === 'firing')
        ? (spirit._dntAngle || 0) + Math.PI / 2
        : 0;
    const _dntRotSpeed = spirit._dntState === 'aiming' ? 0.14
        : spirit._dntState === 'firing' ? 0.06
        : spirit._dntState === 'recovering' ? 0.04 : 0.03;
    let _dntRotDiff = _dntRotTarget - spirit._dntSpiritRot;
    while (_dntRotDiff > Math.PI) _dntRotDiff -= Math.PI * 2;
    while (_dntRotDiff < -Math.PI) _dntRotDiff += Math.PI * 2;
    const rotationDt = spirit._sRotationNow != null ? Math.max(0, Math.min(50, now - spirit._sRotationNow)) : 0;
    spirit._sRotationNow = now;
    if (reduced) spirit._dntSpiritRot = _dntRotTarget;
    else spirit._dntSpiritRot += _dntRotDiff * (1 - Math.pow(1 - _dntRotSpeed, rotationDt / 16.67));

    // Summoning announcement (gameElapsedTime freezes on pause). A Phōtokrystos that has powered a Genesis union needs no introduction.
    if (!spirit._sagGenesisSpent && spirits.length > 0 && spirit === spirits[spirits.length - 1]) {
        const elapsed = Math.max(0, gameElapsedTime - spirit.spawnGameTime);
        const textT = elapsed < 1500 ? Math.min(elapsed / 150, 1) * Math.max(0, 1 - (elapsed - 150) / 1250) : 0;
        if (textT > 0.02) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.globalAlpha = textT * 0.28;
            ctx.font = 'bold 90px serif';
            ctx.fillStyle = '#00ff88';
            ctx.fillText('開天立地', player.x, player.y - 110);
            ctx.globalAlpha = textT * 0.95;
            ctx.font = 'bold 20px "Arial Black", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('PRIMEVAL CREATION: Phōtokrystos', player.x, player.y - 62);
            ctx.globalAlpha = textT * 0.8;
            ctx.font = 'italic 11px monospace';
            ctx.fillStyle = '#a0ffcc';
            ctx.fillText('- Khai Thiên Lập Địa -', player.x, player.y - 44);
            ctx.restore();
        }
    }

    // Back to Motherland barrier & warming visuals (keep center clear for bullet readability)
    if (spirit._btmPhase === 'warming' || spirit._btmPhase === 'firing') {
        const btmRatio = spirit._btmPhase === 'warming'
            ? Math.min(1, spirit._btmTimer / 1200)
            : Math.min(1, spirit._btmTimer / 3500);

        if (spirit._btmPhase === 'warming') {
            const wp = btmRatio;
            ctx.save();
            for (let ring = 0; ring < 3; ring++) {
                const ringR = (50 + ring * 35) * wp;
                const ringA = Math.max(0, 0.7 - ring * 0.2) * (1 - wp * 0.5);
                ctx.strokeStyle = `rgba(0,255,136,${ringA})`;
                ctx.lineWidth = 4 - ring;
                ctx.beginPath();
                ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
                ctx.stroke();
            }
            if (!low) {
                const cx2 = canvas.width / 2, cy2 = canvas.height * 0.35;
                const dx2 = cx2 - sx, dy2 = cy2 - sy;
                const len = Math.hypot(dx2, dy2) || 1;
                for (let li = 0; li < 5; li++) {
                    const frac = 0.2 + li * 0.15;
                    ctx.strokeStyle = `rgba(167,255,197,${(0.6 - li * 0.1) * wp})`;
                    ctx.lineWidth = 2 - li * 0.3;
                    ctx.beginPath();
                    ctx.moveTo(sx + (dx2 / len) * frac * 60, sy + (dy2 / len) * frac * 60);
                    ctx.lineTo(sx - (dx2 / len) * (frac * 40 + li * 8), sy - (dy2 / len) * (frac * 40 + li * 8));
                    ctx.stroke();
                }
            }
            const wPulse = reduced ? 0.7 : (0.5 + 0.5 * Math.sin(now / 80));
            ctx.globalAlpha = wp * wPulse * 0.42;
            ctx.fillStyle = '#00ff88';
            ctx.beginPath();
            ctx.arc(sx, sy, 30 * (1 + wp * 0.5), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // the veil and the ornate frame are drawn by render/skill-s-screen.js
        ctx.save();
        if (!low) {
            // Drifting forest pollen motes along field edges
            if (emit && spirit._btmPhase === 'firing' && _sAllowParticles() && !reduced && _sVfxRandom() < 0.35) {
                const px = _sVfxRandom() * canvas.width;
                const py = _sVfxRandom() < 0.5 ? 14 : canvas.height - 14;
                _sPushMote(px, py, (_sVfxRandom() - 0.5) * 35, py < 50 ? 40 : -40, 480, 2.2, '#a7ffc5', 1, 0, 4);
            }
        }
        ctx.restore();
    }

    // Danger? Not Today! laser beam & 100ms target lock reticle
    if (spirit._dntState === 'aiming' || spirit._dntState === 'firing') {
        const angle = spirit._dntAngle;
        const bDx = Math.cos(angle), bDy = Math.sin(angle);

        let maxT = Infinity;
        if (bDx > 0.0001) maxT = Math.min(maxT, (canvas.width - sx) / bDx);
        else if (bDx < -0.0001) maxT = Math.min(maxT, -sx / bDx);
        if (bDy > 0.0001) maxT = Math.min(maxT, (canvas.height - sy) / bDy);
        else if (bDy < -0.0001) maxT = Math.min(maxT, -sy / bDy);
        const endX = sx + bDx * maxT;
        const endY = sy + bDy * maxT;

        ctx.save();
        if (spirit._dntState === 'aiming') {
            const aimP = Math.min(1, spirit._dntTimer / 100);
            ctx.globalAlpha = 0.35 + aimP * 0.65;
            ctx.strokeStyle = 'rgba(160,255,190,0.85)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash(_sDash4);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            ctx.setLineDash(_sDash1);

            const flare = _sGetFlareSprite('photo');
            const swR = 26 * aimP;
            if (allowGlow && !low) ctx.globalCompositeOperation = 'lighter';
            ctx.drawImage(flare, sx - swR, sy - swR, swR * 2, swR * 2);

            // Converging lock-on reticle on locked enemy
            const tgt = spirit._dntLockedTarget;
            if (tgt && tgt.hp > 0) {
                const lockR = (tgt.size || 24) * 0.75 + (1 - aimP) * 26;
                ctx.save();
                ctx.translate(tgt.x, tgt.y);
                ctx.rotate(aimP * Math.PI * 0.5);
                ctx.strokeStyle = '#ffe985';
                ctx.lineWidth = 2;
                for (let ci = 0; ci < 4; ci++) {
                    const ca = (ci * Math.PI) / 2;
                    ctx.beginPath();
                    ctx.arc(0, 0, lockR, ca - 0.32, ca + 0.32);
                    ctx.stroke();
                }
                ctx.restore();
            }
        } else {
            const pulse = reduced ? 0.9 : (0.78 + 0.22 * Math.sin(now / 25));

            // Multi-layer beam (zero per-frame gradients or shadowBlur)
            if (allowGlow && !low) ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            ctx.strokeStyle = `rgba(0,255,105,${0.075 * pulse * bright})`;
            ctx.lineWidth = 44;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(endX, endY);
            ctx.stroke();

            ctx.strokeStyle = `rgba(74,255,145,${0.72 * pulse * bright})`;
            ctx.lineWidth = 12 * pulse;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(endX, endY);
            ctx.stroke();

            ctx.strokeStyle = `rgba(245,255,248,${0.96 * bright})`;
            ctx.lineWidth = 3.2 * pulse;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(endX, endY);
            ctx.stroke();

            // Beam edge shimmering rune ticks on FULL/MED
            if (!low && !reduced) {
                const perpX = -bDy, perpY = bDx;
                ctx.strokeStyle = 'rgba(255,233,133,0.65)';
                ctx.lineWidth = 1.4;
                const steps = 7;
                for (let i = 1; i <= steps; i++) {
                    const frac = ((i / steps) + (now / 420)) % 1;
                    const d = maxT * frac;
                    const bx = sx + bDx * d, by = sy + bDy * d;
                    const edge = 20 * pulse;
                    ctx.beginPath();
                    ctx.moveTo(bx + perpX * edge, by + perpY * edge);
                    ctx.lineTo(bx + perpX * (edge + 6) - bDx * 8, by + perpY * (edge + 6) - bDy * 8);
                    ctx.moveTo(bx - perpX * edge, by - perpY * edge);
                    ctx.lineTo(bx - perpX * (edge + 6) - bDx * 8, by - perpY * (edge + 6) - bDy * 8);
                    ctx.stroke();
                }
            }

            const flare = _sGetFlareSprite('photo');
            const muzzleR = (18 + 8 * pulse);
            ctx.globalAlpha = pulse * bright;
            ctx.drawImage(flare, sx - muzzleR, sy - muzzleR, muzzleR * 2, muzzleR * 2);

            const endR = 24 * pulse;
            ctx.globalAlpha = 0.72 * pulse * bright;
            ctx.drawImage(flare, endX - endR, endY - endR, endR * 2, endR * 2);

            // Screen-edge impact sparks & beam particles
            if (emit && !low && _sAllowParticles() && !reduced && _sVfxRandom() < 0.55) {
                const frac = 0.08 + _sVfxRandom() * 0.88;
                const px2 = sx + (endX - sx) * frac;
                const py2 = sy + (endY - sy) * frac;
                const perp = angle + Math.PI / 2;
                const spread = (_sVfxRandom() - 0.5) * 24;
                _sPushMote(px2 + Math.cos(perp) * spread, py2 + Math.sin(perp) * spread, (_sVfxRandom() - 0.5) * 60, (_sVfxRandom() - 0.5) * 60, 220, 2.4, '#a7ffc5', 1, angle, 5);
                if (_sVfxRandom() < 0.45) {
                    const spAng = angle + Math.PI + (_sVfxRandom() - 0.5) * 1.6;
                    _sPushMote(endX, endY, Math.cos(spAng) * 150, Math.sin(spAng) * 150, 200, 2.6, '#ffe985', 2, spAng, 0);
                }
            }
        }
        ctx.restore();
    }

    // Silk tail during DNT firing
    if (spirit._dntState === 'firing' && spirit._dntAngle !== undefined) {
        _drawPhotoSilkTail(sx, sy, spirit._dntAngle + Math.PI, now, spirit._dntTimer / 1000);
    }

    // Main Phōtokrystos body (baked sprites, zero per-frame gradients or shadowBlur)
    const ps = _sGetPhotoSprites();
    const wingFlap = reduced ? 0.65 : Math.cos(t * (Math.PI * 2 / 4));
    const bodyFloat = reduced ? 0 : Math.sin(t * (Math.PI * 2 / 4)) * 1.6;
    if (!spirit._btmStarted) _sDrawRibbon(spirit, now, emit, true, bright);

    ctx.save();
    ctx.globalAlpha = departAlpha;
    ctx.translate(sx, sy);
    ctx.scale(departScale, departScale);
    ctx.rotate(spirit._dntSpiritRot);

    // Aura
    _sDrawPart(ps.aura);
    if (!low) { _sDrawBreath('photo', now, 2200, size * 1.4, size * 3.5, 0.5 * departAlpha); ctx.globalAlpha = departAlpha; }

    // Departing halo burst when releasing
    if (spirit._btmPhase === 'releasing') {
        const relP = Math.min(1, (spirit._btmTimer || 0) / 500);
        const flare = _sGetFlareSprite('gold');
        const fs = size * (2.2 + relP * 2.5);
        if (allowGlow) ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(flare, -fs, -fs, fs * 2, fs * 2);
        ctx.globalCompositeOperation = 'source-over';
    }

    // Subtle primordial rune ring behind wings
    if (!low) {
        ctx.save();
        ctx.rotate(t * 0.6);
        ctx.strokeStyle = 'rgba(217,255,230,0.32)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash(_sDash5);
        ctx.beginPath();
        ctx.arc(0, 0, size * 1.9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash(_sDash1);
        ctx.restore();
    }

    if (!low) {
        const sealR = size * 2.3;
        ctx.save();
        ctx.rotate(reduced ? 0 : -t * 0.25);
        ctx.globalAlpha = departAlpha * 0.55;
        ctx.drawImage(_sGetSealSprite(true), -sealR, -sealR, sealR * 2, sealR * 2);
        ctx.restore();
    }

    // Two genesis shards circle on a tilted orbit, behind the body for half of it
    const drawShards = front => {
        if (low) return;
        const shard = _sGetSpiritShardSprite(15, true);
        for (let i = 0; i < 2; i++) {
            const a = (reduced ? 0.6 : t * 1.7) + i * Math.PI, z = Math.sin(a);
            if ((z > 0) !== front) continue;
            const k = 0.8 + 0.3 * z, w = shard.width * k, h = shard.height * k;
            ctx.globalAlpha = departAlpha * (0.65 + 0.35 * z);
            ctx.drawImage(shard, Math.cos(a) * size * 2.5 - w / 2, z * size * 0.7 - h / 2, w, h);
        }
        ctx.globalAlpha = departAlpha;
    };
    drawShards(false);

    // Tail: each plume hangs from the waist and sways a beat after its neighbour
    const plumes = low ? 3 : 5;
    for (let i = 0; i < plumes; i++) {
        const k = i - (plumes - 1) / 2, sway = reduced ? 0 : Math.sin(t * 1.9 - Math.abs(k) * 0.7 + (k < 0 ? 0.4 : 0)) * 0.07;
        const len = 1 - Math.abs(k) * 0.13;
        ctx.save();
        ctx.translate(k * size * 0.1, size * 0.62 + bodyFloat);
        ctx.rotate(-k * 0.25 + sway);
        ctx.scale(len, len);
        _sDrawPart(ps.plume);
        ctx.restore();
    }

    // Wings: the long feathers follow the near layer a moment late
    for (let side = 1; side >= -1; side -= 2) {
        for (const [layer, lag] of [[ps.wingFar, 0.45], [ps.wingNear, 0]]) {
            const f = reduced ? 0.65 : Math.cos(t * (Math.PI * 2 / 4) - lag);
            ctx.save();
            ctx.translate(0, bodyFloat * 0.6);
            ctx.scale(side * (0.66 + 0.34 * Math.abs(f)), 1);
            ctx.rotate((1 - Math.abs(f)) * -0.16);
            _sDrawPart(layer);
            ctx.restore();
        }
    }

    // Crystal body and the heartbeat of its stone
    ctx.save();
    ctx.translate(0, bodyFloat);
    _sDrawPart(ps.body);
    if (!low) {
        const beat = reduced ? 0.5 : Math.pow(0.5 + 0.5 * Math.sin(t * 4.2), 3), hr = size * (0.5 + 0.35 * beat);
        if (allowGlow) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = departAlpha * (0.35 + 0.5 * beat) * bright;
        ctx.drawImage(_sGetFlareSprite('gold'), -hr, -size * 0.2 - hr, hr * 2, hr * 2);
    }
    ctx.restore();
    drawShards(true);

    ctx.restore(); // end body transform

    // 60ms tri-bullet salvo muzzle glint oriented toward target
    if (!reduced && spirit._lastShotAt) {
        const sAge = now - spirit._lastShotAt;
        if (sAge >= 0 && sAge < 65) {
            const sp = 1 - sAge / 65;
            const flare = _sGetFlareSprite('gold');
            const mAng = spirit._lastShotAngle != null ? spirit._lastShotAngle : -Math.PI / 2;
            const mx = sx + Math.cos(mAng) * (size * 1.05);
            const my = sy + Math.sin(mAng) * (size * 1.05);
            const ms = size * (0.95 + 0.4 * sp);
            ctx.save();
            if (allowGlow) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = sp * 0.85 * bright * departAlpha;
            ctx.drawImage(flare, mx - ms, my - ms, ms * 2, ms * 2);
            ctx.restore();
        }
    }

    // Wing triangle motes + DNT exhaustion cooling embers (paused when game paused)
    if (emit && !low && _sAllowParticles() && !reduced) {
        if (Math.abs(wingFlap) < 0.3 && _sVfxRandom() < 0.35) {
            for (let side = -1; side <= 1; side += 2) {
                _sPushMote(
                    sx + side * size * 1.4, sy - size * 0.2,
                    side * (20 + _sVfxRandom() * 35), 35 + _sVfxRandom() * 65,
                    650, 3.2, side > 0 ? '#a7ffc5' : '#2dff73', 1, _sVfxRandom() * Math.PI, 4
                );
            }
        }
        if (spirit._dntState === 'recovering' && _sVfxRandom() < 0.2) {
            _sPushMote(
                sx + (_sVfxRandom() - 0.5) * size * 1.5, sy,
                (_sVfxRandom() - 0.5) * 25, 45,
                400, 2.2, '#ffe985', 0, 0, 0
            );
        }
        if (spirit._btmPhase === 'releasing' && _sVfxRandom() < 0.6) {
            const ang = -Math.PI / 2 + (_sVfxRandom() - 0.5) * 1.4;
            _sPushMote(sx + (_sVfxRandom() - 0.5) * 20, sy, Math.cos(ang) * 90, Math.sin(ang) * 140, 420, 3, '#ffe985', 1, 0, 5);
        }
    }

    // Duration bar
    if (!spirit._btmStarted) {
        const _cAge = spirit._combatStartTime ? (gameElapsedTime - spirit._combatStartTime) : 0;
        const timeRemaining = Math.max(0, spirit.duration - _cAge);
        const bw = 50, bh = 5;
        const bx = sx - bw / 2, by = sy - size * 1.8 - 20;
        ctx.fillStyle = '#111';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = '#1a3a1a';
        ctx.fillRect(bx, by, bw, bh);
        const ratio = Math.max(0, Math.min(1, timeRemaining / spirit.duration));
        ctx.fillStyle = ratio > 0.5 ? '#2dff73' : ratio > 0.25 ? '#ffcc00' : '#ff4444';
        ctx.fillRect(bx, by, bw * ratio, bh);
        ctx.strokeStyle = 'rgba(45,255,115,0.5)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(167,255,197,0.85)';
        ctx.font = '8px monospace';
        ctx.fillText('Phōtokrystos', sx, by - 4);
    }

    // Domain tint
    if (skillShiftActive && departAlpha > 0.1) {
        ctx.save();
        ctx.globalAlpha = departAlpha;
        ctx.fillStyle = 'rgba(70,130,255,0.26)';
        ctx.beginPath();
        ctx.arc(sx, sy, size * 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,210,120,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, size * 1.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    ctx.restore();
}

function drawPrimevalSummonEffect(eff) {
    const now = _sNow();
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const allowGlow = _sAllowGlow();
    const bright = _sBright() * (_sReducedMotion() ? 0.45 : 1);
    const cx2 = eff.x, cy2 = eff.y;
    ctx.save();

    if (eff.phase === 'converge') {
        const progress = Math.min(1, eff.timer / 1800);
        const ease = 1 - Math.pow(1 - progress, 2);
        const R = 80 + 24 * (1 - ease);

        ctx.save();
        ctx.translate(cx2, cy2);
        ctx.rotate(ease * Math.PI * 0.5);

        for (let star = 0; star < 2; star++) {
            ctx.save();
            ctx.rotate((star * Math.PI) / 4);
            ctx.strokeStyle = `rgba(0,255,136,${0.78 * progress})`;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const r2 = i % 2 === 0 ? R : R * 0.42;
                if (i === 0) ctx.moveTo(Math.cos(a) * r2, Math.sin(a) * r2);
                else ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
            }
            ctx.closePath();
            ctx.stroke();

            ctx.strokeStyle = `rgba(167,255,197,${0.45 * progress})`;
            ctx.lineWidth = 1;
            ctx.setLineDash(_sDash6);
            ctx.beginPath();
            ctx.arc(0, 0, R * 0.68, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash(_sDash1);
            ctx.restore();
        }

        const flare = _sGetFlareSprite('gold');
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const pR = R + 10;
            const ox = Math.cos(a) * pR, oy = Math.sin(a) * pR;
            ctx.fillStyle = `rgba(255,255,255,${0.85 * progress})`;
            ctx.beginPath();
            ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
            ctx.fill();
            if (!low) {
                ctx.globalAlpha = 0.6 * progress;
                ctx.drawImage(flare, ox - 10, oy - 10, 20, 20);
                ctx.globalAlpha = 1;
            }
            ctx.strokeStyle = `rgba(255,233,133,${0.3 * progress})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * R * 0.35, Math.sin(a) * R * 0.35);
            ctx.stroke();
        }

        ctx.strokeStyle = `rgba(45,255,115,${0.55 * progress})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash(_sDash2);
        ctx.beginPath();
        ctx.arc(0, 0, R + 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash(_sDash1);
        ctx.restore();

        if (!low) {
            const numStreams = 12;
            for (let i = 0; i < numStreams; i++) {
                const a = (i / numStreams) * Math.PI * 2 + now / 2000;
                const streamDist = (R + 60) * (1 - progress * 0.72);
                const px = cx2 + Math.cos(a) * streamDist;
                const py = cy2 + Math.sin(a) * streamDist;
                ctx.globalAlpha = 0.55 * progress;
                ctx.fillStyle = i % 3 === 0 ? '#ffe985' : '#a7ffc5';
                ctx.beginPath();
                ctx.arc(px, py, 2.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = `rgba(45,255,115,${0.32 * progress})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(cx2, cy2);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = progress * 0.85;
        ctx.font = 'bold 28px serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('開天立地', cx2, cy2 - R - 30);
        ctx.globalAlpha = progress * 0.72;
        ctx.font = 'bold 13px "Arial Black", sans-serif';
        ctx.fillStyle = '#a7ffc5';
        ctx.fillText('PRIMEVAL CREATION', cx2, cy2 - R - 12);
        ctx.globalAlpha = progress * 0.65;
        ctx.font = 'italic 9px monospace';
        ctx.fillStyle = '#70ffaa';
        ctx.fillText('- Khai Thiên Lập Địa -', cx2, cy2 - R);
        ctx.restore();
    } else if (eff.phase === 'flash') {
        const flashP = Math.min(1, eff.timer / 400);
        const ease = 1 - Math.pow(1 - flashP, 3);
        const fade = 1 - flashP;
        const flare = _sGetFlareSprite('photo');
        const ring = _sGetRingSprite('gold');

        if (allowGlow && !low) ctx.globalCompositeOperation = 'lighter';
        // 120ms crisp white-emerald cross-flare (no full-screen white flash)
        if (flashP < 0.35) {
            const fp = 1 - flashP / 0.35;
            const fs = 140 * (0.6 + 0.5 * (1 - fp));
            ctx.globalAlpha = fp * 0.9 * bright;
            ctx.drawImage(flare, cx2 - fs, cy2 - fs, fs * 2, fs * 2);
        }

        const r1 = 45 + ease * 145;
        ctx.globalAlpha = fade * 0.85 * bright;
        ctx.drawImage(ring, cx2 - r1, cy2 - r1, r1 * 2, r1 * 2);

        const r2 = 25 + ease * 95;
        ctx.globalAlpha = fade * 0.6 * bright;
        ctx.drawImage(ring, cx2 - r2, cy2 - r2, r2 * 2, r2 * 2);
    }

    ctx.restore();
}

const _photoBrangImg = new Image();
_photoBrangImg.src = 'assets/images/game/effects/photokrystos-boomerang.webp';
_photoBrangImg.decode().catch(() => {});

function drawPhotoBrang(b) {
    const now = _sNow();
    const R = b._radius || 48;
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const allowTrails = _sAllowTrails();
    const allowGlow = _sAllowGlow();

    // Wind-tear streaks aligned to flight direction (cached sprite, zero gradients)
    const travelAngle = Math.atan2(b.vy, b.vx);
    const spd = Math.hypot(b.vx, b.vy);
    if (!low && allowTrails && spd > 2) {
        const stSp = _sGetBrangStreakSprite();
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(travelAngle + Math.PI);
        ctx.globalAlpha = Math.min(0.65, spd / 34) * (b._recalling ? 1.2 : 1);
        ctx.drawImage(stSp, 0, -R * 0.45, R * 1.9, R * 0.9);
        ctx.restore();
    }

    // Recall tether line back toward Photokrystos so the +60% return reads clearly
    if (b._recalling && !low && typeof spirits !== 'undefined') {
        const photo = spirits.find(s => s.isPhotokrystos && !s._done);
        if (photo) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255,233,133,0.28)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash(_sDash7);
            ctx.beginPath();
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(photo.x, photo.y);
            ctx.stroke();
            ctx.setLineDash(_sDash1);
            ctx.restore();
        }
    }

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rotation);

    if (_photoBrangImg.complete && _photoBrangImg.naturalWidth) {
        if (!low) {
            const pulse = _sReducedMotion() ? 0.7 : (0.6 + 0.4 * Math.sin(now / 180));
            const haloR = R * (b._recalling ? 1.85 : 1.65) + pulse * R * 0.25;
            const halo = _sGetBrangHaloSprite(!!b._recalling);
            if (allowGlow) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.72 + pulse * 0.25;
            ctx.globalAlpha *= 0.32;
        ctx.drawImage(halo, -haloR, -haloR, haloR * 2, haloR * 2);
        ctx.globalAlpha = 1;
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
        }
        ctx.drawImage(_photoBrangImg, -R, -R, R * 2, R * 2);
    } else {
        ctx.fillStyle = 'rgba(45,255,115,0.6)';
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.6, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

function drawBladeArcProjectile(arc) {
    const now = _sNow();
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const reduced = _sReducedMotion();
    ctx.save();
    const angle = Math.atan2(arc.vy, arc.vx);
    const sa = angle - Math.PI / 2, ea = angle + Math.PI / 2;

    // 1. Spinner's mini arc blade: cached cyan serrated crescent
    if (arc.isSpinnerBlade) {
        const tier = low ? 2 : ((typeof _gfxLevel !== 'undefined' && _gfxLevel === 1) ? 1 : 0);
        const sp = _sGetMiniBladeSprite(arc.radius, tier);
        ctx.save();
        ctx.translate(arc.x, arc.y);
        ctx.rotate(angle);
        ctx.drawImage(sp, -sp._cx, -sp._cy);
        ctx.restore();

        if (tier === 0 && !reduced) {
            const r = arc.radius;
            for (let i = 0; i < 5; i++) {
                const t = i / 4;
                const sparkA = sa + (ea - sa) * t;
                const bx = arc.x + Math.cos(sparkA) * r * 0.7;
                const by = arc.y + Math.sin(sparkA) * r * 0.7;
                const drift = (now / 240 + i * 0.35) % 1;
                const tailX = bx - Math.cos(angle) * drift * 16;
                const tailY = by - Math.sin(angle) * drift * 16;
                ctx.strokeStyle = `rgba(160,255,255,${(1 - drift) * 0.7})`;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(bx - Math.cos(angle) * drift * 8, by - Math.sin(angle) * drift * 8);
                ctx.lineTo(tailX, tailY);
                ctx.stroke();
                ctx.fillStyle = `rgba(200,255,255,${(1 - drift) * 0.9})`;
                ctx.beginPath();
                ctx.arc(tailX, tailY, 1.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
        return;
    }

    // 2. Great Sage's stolen Arc Barrier sword (Goliath boss mechanic, preserved)
    if (arc.isGreatSageBlade) {
        const now = performance.now();
        if (arc.originX != null && arc.y < canvas.height * 0.85) {
            const halfW = 36;
            const corrLen = Math.hypot(arc.x - arc.originX, arc.y - arc.originY) + 200;
            ctx.save();
            ctx.translate(arc.originX, arc.originY);
            ctx.rotate(angle);
            ctx.strokeStyle = 'rgba(96,165,250,0.85)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash(_sDash8);
            ctx.beginPath();
            ctx.moveTo(0, -halfW); ctx.lineTo(corrLen, -halfW);
            ctx.moveTo(0, halfW); ctx.lineTo(corrLen, halfW);
            ctx.stroke();
            ctx.setLineDash(_sDash1);
            ctx.restore();
        }
        if (arc._fireTime && now - arc._fireTime < 320) {
            const elapsed = now - arc._fireTime, prog = elapsed / 320;
            const burstAlpha = (1 - prog) * 0.9, burstR = 12 + prog * 52;
            ctx.save();
            ctx.globalAlpha = burstAlpha;
            ctx.strokeStyle = 'rgba(96,165,250,0.95)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(arc.originX, arc.originY, burstR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = burstAlpha * 0.45;
            ctx.fillStyle = 'rgba(147,197,253,0.7)';
            ctx.beginPath();
            ctx.arc(arc.originX, arc.originY, burstR * 0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        ctx.strokeStyle = 'rgba(30,64,175,0.35)';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, arc.radius, sa, ea);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(59,130,246,0.95)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, arc.radius, sa, ea);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(219,234,254,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, arc.radius - 3, sa, ea);
        ctx.stroke();

        ctx.strokeStyle = `rgba(147,197,253,${0.5 + 0.4 * Math.sin(now / 60)})`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
            const slashA = sa + (ea - sa) * ((i + 1) / 4);
            const px1 = arc.x + Math.cos(slashA) * (arc.radius - 10), py1 = arc.y + Math.sin(slashA) * (arc.radius - 10);
            const px2 = arc.x + Math.cos(slashA) * (arc.radius + 10), py2 = arc.y + Math.sin(slashA) * (arc.radius + 10);
            ctx.beginPath();
            ctx.moveTo(px1, py1);
            ctx.lineTo(px2, py2);
            ctx.stroke();
        }
        ctx.restore();
        return;
    }

    // 3. Great Sage's stolen Absolute Verdict orb (Goliath boss mechanic, preserved)
    if (arc.isGreatSageOrb) {
        const now = performance.now();
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, 149, 0, Math.PI * 2);
        const rg = ctx.createRadialGradient(arc.x, arc.y, 101, arc.x, arc.y, 149);
        rg.addColorStop(0, 'rgba(59,130,246,0.18)');
        rg.addColorStop(1, 'rgba(59,130,246,0)');
        ctx.fillStyle = rg;
        ctx.fill();

        if (!_mobPerf) {
            for (let pl = 0; pl < 6; pl++) {
                const baseA = now / 380 + pl * (Math.PI / 3);
                ctx.beginPath();
                for (let seg = 0; seg <= 10; seg++) {
                    const st = seg / 10;
                    const rr = 101 + Math.sin(now / 140 + pl * 2 + st * 8) * 22 + st * 24;
                    const a2 = baseA + st * 0.7;
                    const px2 = arc.x + Math.cos(a2) * rr, py2 = arc.y + Math.sin(a2) * rr;
                    if (seg === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
                }
                ctx.strokeStyle = `rgba(147,197,253,${0.35 + 0.25 * Math.sin(now / 200 + pl)})`;
                ctx.lineWidth = 3;
                ctx.stroke();
            }
        }

        for (let k = 0; k < 8; k++) {
            const ang2 = now / 250 + k * (Math.PI * 2 / 8);
            const orbitR = 125 + (k % 2 === 0 ? 0 : 14);
            const sx = arc.x + Math.cos(ang2) * orbitR, sy = arc.y + Math.sin(ang2) * orbitR;
            const shardScale = k % 3 === 0 ? 1.3 : 1;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(ang2 * 2);
            ctx.scale(shardScale, shardScale);
            ctx.beginPath();
            ctx.moveTo(0, -14); ctx.lineTo(12, 7); ctx.lineTo(-12, 7);
            ctx.closePath();
            ctx.fillStyle = '#93c5fd';
            ctx.fill();
            ctx.restore();
        }

        const g2 = ctx.createRadialGradient(arc.x, arc.y, 0, arc.x, arc.y, 101);
        g2.addColorStop(0, '#eff6ff'); g2.addColorStop(0.22, '#93c5fd'); g2.addColorStop(0.55, '#1d4ed8');
        g2.addColorStop(0.85, '#0a1024'); g2.addColorStop(1, 'rgba(10,16,32,0)');
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, 101, 0, Math.PI * 2);
        ctx.fillStyle = g2;
        ctx.fill();

        if (!_mobPerf) {
            ctx.save();
            ctx.translate(arc.x, arc.y);
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 2;
            for (let i = 0; i < 5; i++) {
                ctx.save();
                ctx.rotate(now * 0.0016 + i * 1.3);
                ctx.beginPath();
                ctx.moveTo(0, 0);
                let d = 0, py2 = 0;
                const branchPoints = [];
                for (let s = 0; s < 4; s++) {
                    d += 12 + Math.random() * 12;
                    py2 = (Math.random() - 0.5) * (12 + s * 9);
                    ctx.lineTo(d, py2);
                    if (s > 0 && Math.random() < 0.5) branchPoints.push({ d, py: py2 });
                }
                ctx.stroke();
                if (branchPoints.length > 0) {
                    ctx.lineWidth = 1;
                    ctx.strokeStyle = 'rgba(219,234,254,0.6)';
                    for (const bp of branchPoints) {
                        const forkAngle = (Math.random() - 0.5) * 1.4;
                        const forkLen = 7 + Math.random() * 10;
                        ctx.beginPath();
                        ctx.moveTo(bp.d, bp.py);
                        ctx.lineTo(bp.d + Math.cos(forkAngle) * forkLen, bp.py + Math.sin(forkAngle) * forkLen);
                        ctx.stroke();
                    }
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
                }
                ctx.restore();
            }
            ctx.restore();
        }

        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, 101, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return;
    }

    // 4. Spirit Blade Arc (upgraded with swept wake & cached atom particles, zero per-frame gradients)
    if (!low && _sAllowTrails()) {
        const wakeX = arc.x - Math.cos(angle) * 18;
        const wakeY = arc.y - Math.sin(angle) * 18;
        ctx.strokeStyle = 'rgba(0,255,190,0.16)';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.arc(wakeX, wakeY, arc.radius * 0.96, sa + 0.15, ea - 0.15);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(120,255,0,0.14)';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius, sa, ea);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(173,255,47,0.34)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius, sa, ea);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(173,255,47,0.95)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius, sa, ea);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(240,255,225,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius - 2, sa, ea);
    ctx.stroke();

    // Digital pixel squares along the arc
    const sqCount = low ? 7 : 14;
    for (let i = 0; i < sqCount; i++) {
        const t = i / (sqCount - 1);
        const arcAngle = sa + (ea - sa) * t;
        const radOffset = (((i * 37 + Math.floor(now / 120)) % 5) - 2) * 5;
        const r = arc.radius + radOffset;
        const sx = arc.x + Math.cos(arcAngle) * r;
        const sy = arc.y + Math.sin(arcAngle) * r;
        const sqSize = 3 + 2 * Math.abs(Math.sin(now / 180 + i * 0.9));
        const sqAlpha = 0.55 + 0.45 * Math.abs(Math.sin(now / 130 + i * 1.3));
        ctx.fillStyle = (i % 3 === 0) ? `rgba(0,255,200,${sqAlpha})`
            : (i % 3 === 1) ? `rgba(173,255,47,${sqAlpha})`
                : `rgba(220,255,150,${sqAlpha * 0.7})`;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(now / 400 + i * 0.7);
        ctx.fillRect(-sqSize / 2, -sqSize / 2, sqSize, sqSize);
        if (i % 2 === 0) {
            ctx.fillStyle = `rgba(255,255,255,${sqAlpha * 0.8})`;
            ctx.fillRect(-1, -1, 2, 2);
        }
        ctx.restore();
    }

    // Lithium-style atom particles (cached nucleus sprite, zero per-frame radial gradients)
    if (!low && !reduced) {
        const atomSp = _sGetAtomSprite();
        const liCount = (typeof _gfxLevel !== 'undefined' && _gfxLevel === 0) ? 10 : 5;
        for (let i = 0; i < liCount; i++) {
            const t = (i / liCount + ((now / 600) % 1)) % 1;
            const arcAngle = sa + (ea - sa) * t;
            const bx = arc.x + Math.cos(arcAngle) * arc.radius;
            const by = arc.y + Math.sin(arcAngle) * arc.radius;
            const driftPhase = (now / 500 + i * 0.63) % 1;
            const driftDist = driftPhase * (arc.radius * 0.55);
            const wobble = Math.sin(now / 200 + i * 1.7) * 6;
            const px = bx + Math.cos(arcAngle) * driftDist - Math.sin(arcAngle) * wobble;
            const py = by + Math.sin(arcAngle) * driftDist + Math.cos(arcAngle) * wobble;
            const pAlpha = (1 - driftPhase) * 0.9;
            const pSize = 3.5 * (1 - driftPhase * 0.5);

            ctx.save();
            ctx.globalAlpha = pAlpha;
            const aDraw = pSize * 2.2;
            ctx.drawImage(atomSp, px - aDraw, py - aDraw, aDraw * 2, aDraw * 2);

            const orbitR1 = pSize * 2.2;
            const orbitR2 = pSize * 1.8;
            ctx.strokeStyle = `rgba(100,255,80,${pAlpha * 0.8})`;
            ctx.lineWidth = 0.8;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(now / 350 + i * 1.1);
            ctx.beginPath();
            ctx.ellipse(0, 0, orbitR1, orbitR1 * 0.35, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(-now / 280 + i * 0.8);
            ctx.beginPath();
            ctx.ellipse(0, 0, orbitR2 * 0.4, orbitR2, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            const eA = now / 220 + i * 0.5;
            ctx.fillStyle = `rgba(200,255,150,${pAlpha})`;
            ctx.beginPath();
            ctx.arc(px + Math.cos(eA) * orbitR1, py + Math.sin(eA) * orbitR1 * 0.35, 1.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    // Edge sparks at arc tips
    for (let tip = 0; tip < 2; tip++) {
        const tipAngle = tip === 0 ? sa : ea;
        const tx = arc.x + Math.cos(tipAngle) * arc.radius;
        const ty = arc.y + Math.sin(tipAngle) * arc.radius;
        for (let s = 0; s < 3; s++) {
            const sparkAngle = tipAngle + (s - 1) * 0.4 + Math.sin(now / 100 + s) * 0.2;
            const sparkLen = 6 + 4 * Math.abs(Math.sin(now / 80 + s * 2.1));
            const sAlpha = 0.5 + 0.5 * Math.abs(Math.sin(now / 90 + s));
            ctx.strokeStyle = `rgba(200,255,100,${sAlpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx + Math.cos(sparkAngle) * sparkLen, ty + Math.sin(sparkAngle) * sparkLen);
            ctx.stroke();
        }
    }

    ctx.restore();
}

function _drawSpinnerStar(r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const a = rot + (Math.PI / 4) * i;
        const rr = i % 2 === 0 ? r : r * 0.5;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
}

function _drawSpinnerArcFlash(s, now, glow) {
    const endAt = s._arcVfxEnd != null ? s._arcVfxEnd : s._arcFlashEnd;
    if (!endAt || now >= endAt) return;
    const remain = Math.min(1, (endAt - now) / 180) * (_sReducedMotion() ? 0.4 : 1);
    const len = s.size * 1.45;
    ctx.save();
    if (glow) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = remain;
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-len, 0); ctx.lineTo(len, 0);
    ctx.moveTo(0, -len); ctx.lineTo(0, len);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-len * 0.9, 0); ctx.lineTo(len * 0.9, 0);
    ctx.moveTo(0, -len * 0.9); ctx.lineTo(0, len * 0.9);
    ctx.stroke();
    ctx.restore();
}

function _drawSpinnerRangeIndicator(s, now) {
    const range = s.size / 2 + 100;
    const flash = 0.35 + 0.35 * Math.abs(Math.sin(now / 260));
    ctx.save();
    ctx.setLineDash(_sDash9);
    ctx.strokeStyle = `rgba(255,210,235,${flash})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineDashOffset = 9;
    ctx.strokeStyle = `rgba(255,210,235,${flash * 0.6})`;
    ctx.beginPath();
    ctx.arc(0, 0, range - 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(_sDash1);
    ctx.restore();
}

function _drawSpinnerFlightPath(s, now) {
    const spd = Math.hypot(s.vx, s.vy) || 1;
    const dx = s.vx / spd, dy = s.vy / spd;

    let tHit = Infinity;
    if (dx > 0.0001) tHit = Math.min(tHit, ((canvas.width - s.size) - s.x) / dx);
    else if (dx < -0.0001) tHit = Math.min(tHit, (s.size - s.x) / dx);
    if (dy > 0.0001) tHit = Math.min(tHit, ((canvas.height - s.size) - s.y) / dy);
    else if (dy < -0.0001) tHit = Math.min(tHit, (s.size - s.y) / dy);
    if (!isFinite(tHit) || tHit < 0) tHit = s.size * 3;

    const px = -dy, py = dx;
    const offset = s.size * 0.35;
    const startD = s.size * 0.6;
    const flash = 0.3 + 0.3 * Math.abs(Math.sin(now / 300));
    ctx.save();
    ctx.setLineDash(_sDash2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(255,180,220,${flash})`;
    for (let side = -1; side <= 1; side += 2) {
        ctx.beginPath();
        ctx.moveTo(px * offset * side + dx * startD, py * offset * side + dy * startD);
        ctx.lineTo(px * offset * side + dx * tHit, py * offset * side + dy * tHit);
        ctx.stroke();
    }

    const hitX = s.x + dx * tHit, hitY = s.y + dy * tHit;
    let rdx = dx, rdy = dy;
    if (Math.abs(hitX - s.size) < 1 || Math.abs(hitX - (canvas.width - s.size)) < 1) rdx = -dx;
    if (Math.abs(hitY - s.size) < 1 || Math.abs(hitY - (canvas.height - s.size)) < 1) rdy = -dy;
    ctx.strokeStyle = `rgba(255,180,220,${flash * 0.7})`;
    ctx.beginPath();
    ctx.moveTo(dx * tHit, dy * tHit);
    ctx.lineTo(dx * tHit + rdx * s.size, dy * tHit + rdy * s.size);
    ctx.stroke();
    ctx.setLineDash(_sDash1);
    ctx.restore();
}

function drawSpiritSpinner(s) {
    const now = _sNow();
    const age = Math.max(0, 5000 - s.lifetime);
    const boosted = age < 2000 || now < (s._sBounceVfxUntil || 0);
    const spin = _sReducedMotion() ? 0 : now / 500;
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const full = !low && (typeof _gfxLevel === 'undefined' || _gfxLevel < 1);
    const allowGlow = _sAllowGlow();

    if (low) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.fillStyle = '#ff44aa';
        const lowPulse = 1 + Math.sin(now / 220) * 0.05;
        _drawSpinnerRangeIndicator(s, now);
        _drawSpinnerFlightPath(s, now);
        _drawSpinnerStar(s.size * 0.5 * lowPulse, spin);
        _drawSpinnerArcFlash(s, now, false);
        ctx.restore();
        return;
    }

    ctx.save();

    if (boosted && _sAllowTrails() && !_sReducedMotion()) {
        if (full) {
            if (!s._trail) s._trail = [];
            if (now - (s._lastTrailStamp || 0) > 45) {
                if (s._trail.length < 5) s._trail.push({ x: s.x, y: s.y, rot: spin });
                else {
                    const recycled = s._trail.shift();
                    recycled.x = s.x; recycled.y = s.y; recycled.rot = spin;
                    s._trail.push(recycled);
                }
                s._lastTrailStamp = now;
            }
            if (s._trail.length >= 2) {
                ctx.strokeStyle = 'rgba(255,120,190,0.35)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(s._trail[0].x, s._trail[0].y);
                for (let i = 1; i < s._trail.length; i++) ctx.lineTo(s._trail[i].x, s._trail[i].y);
                ctx.lineTo(s.x, s.y);
                ctx.stroke();
            }
            for (let i = 0; i < s._trail.length; i++) {
                const st = s._trail[i];
                ctx.save();
                ctx.globalAlpha = (i + 1) / (s._trail.length + 1) * 0.35;
                ctx.translate(st.x, st.y);
                ctx.fillStyle = '#ff8ad4';
                _drawSpinnerStar(s.size * 0.42, st.rot);
                ctx.restore();
            }
        } else {
            const spd = Math.hypot(s.vx, s.vy) || 1;
            const ndx = -s.vx / spd, ndy = -s.vy / spd;
            ctx.strokeStyle = 'rgba(255,80,170,0.32)';
            ctx.lineWidth = s.size * 0.45;
            ctx.beginPath();
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(s.x + ndx * s.size * 2.0, s.y + ndy * s.size * 2.0);
            ctx.stroke();
        }
    }

    ctx.translate(s.x, s.y);
    _drawSpinnerRangeIndicator(s, now);
    _drawSpinnerFlightPath(s, now);

    if (full) {
        const haloPulse = 1 + Math.sin(now / 220) * 0.06;
        const haloR = s.size * (boosted ? 1.3 : 1.1) * haloPulse;
        const halo = _sGetSpinnerHaloSprite(boosted);
        ctx.drawImage(halo, -haloR, -haloR, haloR * 2, haloR * 2);

        ctx.save();
        ctx.rotate(-spin * 0.6);
        ctx.strokeStyle = 'rgba(255,190,225,0.55)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash(_sDash10);
        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash(_sDash1);
        ctx.restore();

        ctx.save();
        ctx.rotate(spin * 0.35);
        ctx.strokeStyle = 'rgba(255,210,235,0.32)';
        ctx.lineWidth = 1;
        ctx.setLineDash(_sDash11);
        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash(_sDash1);
        ctx.restore();

        for (let i = 0; i < 4; i++) {
            const a = spin * 1.3 + i * (Math.PI / 2);
            const sparkR = s.size * 0.55 + Math.sin(now / 90 + i) * 4;
            const sx = Math.cos(a) * sparkR, sy = Math.sin(a) * sparkR;
            const tailA = a - Math.sign(spin) * 0.5;
            ctx.strokeStyle = 'rgba(255,180,220,0.6)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(Math.cos(tailA) * sparkR, Math.sin(tailA) * sparkR);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,220,240,0.9)';
            ctx.beginPath();
            ctx.arc(sx, sy, 1.7, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        ctx.strokeStyle = 'rgba(255,170,215,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.58, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Two overlapping, counter-rotating squares (cached sprites)
    const sqSp = _sGetSpinnerSquareSprite(s.size * 0.5, full);
    const sqHalf = sqSp.width / 2;
    ctx.save();
    ctx.rotate(spin);
    ctx.drawImage(sqSp, -sqHalf, -sqHalf);
    ctx.restore();
    ctx.save();
    ctx.rotate(-spin * 1.15);
    ctx.drawImage(sqSp, -sqHalf, -sqHalf);
    ctx.restore();

    if (full) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.3, spin * 2, spin * 2 + Math.PI * 1.3);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,150,210,0.55)';
        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.21, -spin * 2.6, -spin * 2.6 + Math.PI * 1.6);
        ctx.stroke();
    }

    ctx.fillStyle = boosted ? '#ffffff' : '#ff8ad4';
    ctx.beginPath();
    ctx.arc(0, 0, s.size * 0.14, 0, Math.PI * 2);
    ctx.fill();
    _drawSpinnerArcFlash(s, now, full && allowGlow);
    ctx.restore();
}

function _drawVineBindsVfx() {
    const now = _sNow();
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const reduced = _sReducedMotion();
    const auraSp = _sGetVineAuraSprite();
    const leafSp = _sGetVineLeafSprite();
    const ringSp = _sGetRingSprite('photo');

    for (let ei = 0; ei < enemies.length; ei++) {
        const enemy = enemies[ei];
        const vineStart = enemy._vineVfxStart != null ? enemy._vineVfxStart : enemy._vineStart;
        if (vineStart == null) continue;
        const elapsed = now - vineStart;
        if (elapsed < 0 || elapsed >= 3000) continue;

        const growRaw = Math.min(1, elapsed / 1000);
        const growProg = 1 - Math.pow(1 - growRaw, 2);
        const slowActive = elapsed >= 1000;
        const fadeOut = elapsed >= 2750 ? Math.max(0, 1 - (elapsed - 2750) / 250) : 1;
        const baseR = (enemy.size || 30) / 2;

        ctx.save();
        ctx.translate(enemy.x, enemy.y);

        // Beat 1: root eruption ring (0 -> 0.45s)
        if (elapsed < 450) {
            const ep = elapsed / 450;
            const er = baseR * (0.5 + ep * 1.2);
            ctx.globalAlpha = (1 - ep) * 0.7;
            ctx.drawImage(ringSp, -er, -er, er * 2, er * 2);
            ctx.globalAlpha = 1;
        }

        // Layered thorny vines + glowing sap inner veins + leaf clusters
        const vineCount = low ? 4 : 6;
        ctx.lineCap = 'round';
        for (let i = 0; i < vineCount; i++) {
            const a = (i / vineCount) * Math.PI * 2 + i * 0.7;
            const len = (baseR * 1.65) * growProg;
            const wob = reduced ? 0 : Math.sin(now / 300 + i * 2) * 4 * growProg;
            const midR = baseR * 0.5 + len * 0.5;
            const midA = a + 0.65 * growProg;
            const tipR = baseR * 0.3 + len;
            const tipA = a + 1.15 * growProg;

            const sx0 = Math.cos(a) * baseR * 0.4;
            const sy0 = Math.sin(a) * baseR * 0.4 + baseR * 0.6;
            const cx1 = Math.cos(midA) * midR + wob;
            const cy1 = Math.sin(midA) * midR * 0.6 + baseR * 0.3;
            const tx1 = Math.cos(tipA) * tipR;
            const ty1 = Math.sin(tipA) * tipR * 0.55;

            ctx.strokeStyle = `rgba(34,96,24,${0.9 * fadeOut})`;
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(sx0, sy0);
            ctx.quadraticCurveTo(cx1, cy1, tx1, ty1);
            ctx.stroke();

            ctx.strokeStyle = `rgba(95,220,75,${0.85 * fadeOut})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sx0, sy0);
            ctx.quadraticCurveTo(cx1, cy1, tx1, ty1);
            ctx.stroke();

            if (growProg > 0.45 && !low) {
                ctx.save();
                ctx.globalAlpha = 0.88 * fadeOut;
                ctx.translate(cx1, cy1);
                ctx.rotate(midA + 0.4);
                ctx.drawImage(leafSp, -8, -5);
                ctx.restore();
            }
        }

        // Beat 2: 1s lock-in flash ring when 50% slow engages
        if (elapsed >= 1000 && elapsed < 1180) {
            const lp = (elapsed - 1000) / 180;
            const lr = baseR * (0.9 + lp * 0.85);
            ctx.globalAlpha = (1 - lp) * 0.9;
            ctx.drawImage(ringSp, -lr, -lr, lr * 2, lr * 2);
            ctx.globalAlpha = 1;
        }

        // Beat 3: cached emerald slow aura (1s -> 3s)
        if (slowActive) {
            const pulse = reduced ? 0.85 : (0.65 + 0.35 * Math.sin(now / 200));
            const auraR = baseR * 1.45;
            ctx.globalAlpha = pulse * fadeOut;
            ctx.drawImage(auraSp, -auraR, -auraR, auraR * 2, auraR * 2);

            ctx.strokeStyle = `rgba(90,255,130,${0.65 * fadeOut})`;
            ctx.lineWidth = 1.5;
            ctx.setLineDash(_sDash12);
            ctx.lineDashOffset = -(now / 60) % 9;
            ctx.beginPath();
            ctx.arc(0, 0, baseR * 1.28, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash(_sDash1);
        }

        ctx.restore();
    }
}
window._drawVineBindsVfx = _drawVineBindsVfx;

function _drawBtmShockwaveVfx(wave, fade) {
    const now = _sNow();
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const allowGlow = _sAllowGlow();
    const reduced = _sReducedMotion();
    const bright = _sBright() * (reduced ? 0.5 : 1);

    ctx.save();
    ctx.translate(wave.x, wave.y);

    // Keep center fill ultra-light so enemy bullets stay clear
    ctx.globalAlpha = fade * 0.09 * bright;
    ctx.fillStyle = '#00ff88';
    ctx.beginPath();
    ctx.arc(0, 0, wave.radius, 0, Math.PI * 2);
    ctx.fill();

    if (allowGlow && !low) ctx.globalCompositeOperation = 'lighter';

    ctx.globalAlpha = fade * 0.38 * bright;
    ctx.strokeStyle = '#2dff73';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0, wave.radius + 8), 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = fade * 0.92 * bright;
    ctx.strokeStyle = '#6dffb0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, wave.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = fade * 0.95 * bright;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0, wave.radius - 6), 0, Math.PI * 2);
    ctx.stroke();

    if (!low && !reduced) {
        const flare = _sGetFlareSprite('gold');
        const count = 12;
        for (let di = 0; di < count; di++) {
            const da = (di / count) * Math.PI * 2 + now / 1500;
            const fx = Math.cos(da) * wave.radius;
            const fy = Math.sin(da) * wave.radius;
            const fs = 10 + 4 * Math.sin(now / 120 + di);
            ctx.globalAlpha = fade * 0.8 * bright;
            ctx.drawImage(flare, fx - fs, fy - fs, fs * 2, fs * 2);
        }
    }

    ctx.restore();
}
window._drawBtmShockwaveVfx = _drawBtmShockwaveVfx;

function _drawSentinelBlessingVfx(sentinel, x, y, size) {
    if (!sentinel || !sentinel._blessingDR || sentinel._blessingDR <= 0) return;
    const now = _sNow();
    const low = _mobPerf || (typeof _gfxLevel !== 'undefined' && _gfxLevel >= 2);
    const reduced = _sReducedMotion();
    const bPulse = reduced ? 0.8 : (0.55 + 0.45 * Math.sin(now / 700));

    ctx.save();
    ctx.strokeStyle = `rgba(0,255,136,${0.62 * bPulse})`;
    ctx.lineWidth = 1.8;
    ctx.setLineDash(_sDash6);
    ctx.lineDashOffset = reduced ? 0 : -(now / 80) % 8;
    ctx.beginPath();
    ctx.arc(x, y, size + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(_sDash1);

    if (sentinel._blessingShield && sentinel._blessingShield > 0) {
        const shFrac = Math.min(1, sentinel._blessingShield / 50);
        ctx.fillStyle = `rgba(0,255,136,${0.09 * shFrac * bPulse})`;
        ctx.beginPath();
        ctx.arc(x, y, size * 1.1, 0, Math.PI * 2);
        ctx.fill();
    }

    if (typeof enemies !== 'undefined' && enemies.some(e => e.type === 'leviathan' && e.hp > 0)) {
        ctx.strokeStyle = `rgba(255,215,0,${0.55 * bPulse})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, size + 11, 0, Math.PI * 2);
        ctx.stroke();
    }

    // 0.75s heal tick pulse (rising emerald-gold cross + ring)
    if (!low && sentinel._blessingHealAt) {
        const hAge = now - sentinel._blessingHealAt;
        if (hAge >= 0 && hAge < 420) {
            const hp = hAge / 420;
            const hFade = 1 - hp;
            const hy = y - size * 0.4 - (reduced ? 0 : hp * 16);
            ctx.globalAlpha = hFade * (reduced ? 0.45 : 0.9);
            ctx.strokeStyle = '#a7ffc5';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - 4, hy); ctx.lineTo(x + 4, hy);
            ctx.moveTo(x, hy - 4); ctx.lineTo(x, hy + 4);
            ctx.stroke();
        }
    }

    // 3s shield grant weave flash
    if (sentinel._blessingShieldAt) {
        const sAge = now - sentinel._blessingShieldAt;
        if (sAge >= 0 && sAge < 360) {
            const sp = sAge / 360;
            const sFade = 1 - sp;
            const sr = size + 5 + (reduced ? 0 : sp * 9);
            ctx.globalAlpha = sFade * (reduced ? 0.4 : 0.85);
            ctx.strokeStyle = '#ffe985';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(x, y, sr, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    ctx.restore();
}
window._drawSentinelBlessingVfx = _drawSentinelBlessingVfx;
