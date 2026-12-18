// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// render/skill-a.js -- Thunder Orbs & Libra Blood Arrow VFX.

// Blood Arrow (Libra) commissioned art, Dark Fantasy ink-wash redesign -
// drawn on top of the procedural vector arrowhead in drawSolArrows() below,
// never replacing it. Authored pointing right with the tip at the sprite's
// right edge, matching this file's local +X orientation exactly.
const _solArrowPrimaryImg = new Image();
_solArrowPrimaryImg.src = 'assets/images/game/effects/sol-arrow-primary.webp';
_solArrowPrimaryImg.decode().catch(() => {});
const _solArrowSecondaryImg = new Image();
_solArrowSecondaryImg.src = 'assets/images/game/effects/sol-arrow-secondary.webp';
_solArrowSecondaryImg.decode().catch(() => {});

// I use _fxNow when available so animations freeze cleanly during pause or cutscenes.
function _saNow() {
    return typeof _fxNow === 'function' ? _fxNow() : performance.now();
}

const _saGfxState = { lvl: 0, mob: false, reduced: false, glow: true, particlesOn: true, bright: 1 };
let _saRandomState = 0x6d2b79f5;
function _saRandom() {
    _saRandomState ^= _saRandomState << 13;
    _saRandomState ^= _saRandomState >>> 17;
    _saRandomState ^= _saRandomState << 5;
    return (_saRandomState >>> 0) / 4294967296;
}

function _saGfx() {
    const lvl = typeof _gfxLevel !== 'undefined' ? _gfxLevel : (window._gfxLevel || 0);
    const mob = typeof _mobPerf !== 'undefined' ? _mobPerf : (lvl >= 2);
    const o = window._fxOpts;
    const reduced = !!(o && o.reducedMotion);
    const glow = !mob && lvl < 2 && (!o || o.glow !== false);
    const particlesOn = !o || o.particles !== false;
    const bright = Math.max(0, Math.min(1, o && o.fxBrightness != null ? o.fxBrightness / 100 : 1));
    const state = _saGfxState;
    state.lvl = lvl; state.mob = mob; state.reduced = reduced; state.glow = glow;
    state.particlesOn = particlesOn; state.bright = bright;
    return state;
}

function _saEaseOutCubic(t) {
    const u = 1 - Math.max(0, Math.min(1, t));
    return 1 - u * u * u;
}

function _saEaseOutQuad(t) {
    const u = 1 - Math.max(0, Math.min(1, t));
    return 1 - u * u;
}

// Offscreen sprite caches: baked once, drawn via drawImage with zero per-frame allocations.
const _saOrbSpriteCache = {};
const _saGlowCache = {};
const _saRingCache = {};
const _saStarCache = {};
const _saBloodPoolCache = [];
const _saBinaryRingCache = new Map();
let _saHexGuardSprite = null;
let _saLanceCyanSprite = null;
let _saLanceBloodSprite = null;
let _saArrowGlowSprite = null;
let _saSilencedRadii = [];

function _saBuildOrbSprite(variant) {
    if (_saOrbSpriteCache[variant]) return _saOrbSpriteCache[variant];
    const dim = 64, c = dim / 2, r = 14;
    const off = document.createElement('canvas');
    off.width = off.height = dim;
    const g = off.getContext('2d');

    if (variant === 'gold' || variant === 'bloodGold') {
        const outer = g.createRadialGradient(c, c, r * 0.65, c, c, r * 1.9);
        outer.addColorStop(0, 'rgba(255, 204, 50, 0.62)');
        outer.addColorStop(0.5, 'rgba(255, 150, 0, 0.20)');
        outer.addColorStop(1, 'rgba(255, 140, 0, 0)');
        g.fillStyle = outer;
        g.beginPath(); g.arc(c, c, r * 2.1, 0, Math.PI * 2); g.fill();

        const body = g.createRadialGradient(c, c, 0, c, c, r);
        body.addColorStop(0, '#dcf6ff');
        body.addColorStop(0.35, '#ffe066');
        body.addColorStop(0.78, '#ffaa00');
        body.addColorStop(1, 'rgba(200, 100, 0, 0.4)');
        g.fillStyle = body;
        g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();

        g.strokeStyle = 'rgba(255, 245, 180, 0.75)';
        g.lineWidth = 1.4;
        g.beginPath(); g.arc(c, c, r * 0.88, 0, Math.PI * 2); g.stroke();
    } else {
        const outer = g.createRadialGradient(c, c, r * 0.65, c, c, r * 1.9);
        outer.addColorStop(0, 'rgba(70, 255, 197, 0.78)');
        outer.addColorStop(0.5, 'rgba(0, 215, 170, 0.30)');
        outer.addColorStop(1, 'rgba(0, 140, 133, 0)');
        g.fillStyle = outer;
        g.beginPath(); g.arc(c, c, r * 2.1, 0, Math.PI * 2); g.fill();

        const body = g.createRadialGradient(c, c, 0, c, c, r);
        body.addColorStop(0, '#c4ffe5');
        body.addColorStop(0.35, '#63f6c5');
        body.addColorStop(0.78, '#079b92');
        body.addColorStop(1, 'rgba(0, 102, 105, 0.72)');
        g.fillStyle = body;
        g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();

        // Subtle 4-point celestial star glint inside the orb core.
        g.fillStyle = 'rgba(255, 255, 255, 0.85)';
        g.beginPath();
        g.moveTo(c, c - r * 0.75); g.lineTo(c + 2.2, c); g.lineTo(c, c + r * 0.75); g.lineTo(c - 2.2, c);
        g.closePath(); g.fill();
        g.beginPath();
        g.moveTo(c - r * 0.75, c); g.lineTo(c, c + 2.2); g.lineTo(c + r * 0.75, c); g.lineTo(c, c - 2.2);
        g.closePath(); g.fill();
    }

    if (variant === 'bloodCyan' || variant === 'bloodGold') {
        const veil = g.createRadialGradient(c, c, r * 0.25, c, c, r * 1.4);
        veil.addColorStop(0, 'rgba(184, 10, 22, 0)');
        veil.addColorStop(0.58, variant === 'bloodGold' ? 'rgba(184, 10, 22, 0.36)' : 'rgba(200, 15, 30, 0.56)');
        veil.addColorStop(0.85, 'rgba(28, 0, 5, 0.78)');
        veil.addColorStop(1, 'rgba(28, 0, 5, 0)');
        g.fillStyle = veil;
        g.beginPath(); g.arc(c, c, r * 1.4, 0, Math.PI * 2); g.fill();

        g.strokeStyle = variant === 'bloodGold' ? 'rgba(255, 160, 60, 0.75)' : 'rgba(255, 59, 78, 0.85)';
        g.lineWidth = 1.6;
        g.beginPath(); g.arc(c, c, r * 1.05, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(20, 0, 4, 0.82)';
        g.lineWidth = 1.2;
        g.beginPath(); g.arc(c, c, r * 1.18, 0, Math.PI * 2); g.stroke();
    }

    // I keep the round shell and etch a small stellar core inside it.
    const blood = variant === 'bloodCyan' || variant === 'bloodGold';
    const gold = variant === 'gold' || variant === 'bloodGold';
    g.strokeStyle = blood ? '#ff798a' : gold ? '#fff1b5' : '#acffe0';
    g.lineWidth = 1.1;
    g.beginPath(); g.arc(c, c, r * 0.94, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = blood ? 'rgba(255,140,150,0.6)' : 'rgba(216,246,255,0.6)';
    g.lineWidth = 0.7;
    g.beginPath(); g.ellipse(c, c, r * 0.84, r * 0.3, -0.55, 0, Math.PI * 2); g.stroke();
    g.fillStyle = blood ? '#ffe2d7' : gold ? '#fff3c3' : '#d5ffe9';
    g.beginPath();
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, sr = k % 2 ? 1.5 : r * 0.56;
        const x = c + Math.cos(a) * sr, y = c + Math.sin(a) * sr;
        if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill();
    for (let k = 0; k < 3; k++) {
        const a = k * 2.2 + 0.8;
        g.fillRect(c + Math.cos(a) * r * 0.64 - 0.65, c + Math.sin(a) * r * 0.64 - 0.65, 1.3, 1.3);
    }
    if (!blood) {
        // Colored orbit etchings surround a fully spherical mint shell.
        g.lineWidth = 1.9;
        for (let k = 0; k < 3; k++) {
            const a = k * Math.PI * 2 / 3 + 0.2;
            g.strokeStyle = k === 0 ? '#ffcf77' : k === 1 ? '#c18aff' : '#61ffd0';
            g.beginPath(); g.arc(c, c, r * 1.18, a, a + 0.8); g.stroke();
        }
        g.fillStyle = '#ff86ce'; g.beginPath(); g.arc(c - 9, c + 8, 1.5, 0, Math.PI * 2); g.fill();
    }
    _saOrbSpriteCache[variant] = off;
    return off;
}

function _saGetHexGuardSprite() {
    if (_saHexGuardSprite) return _saHexGuardSprite;
    const dim = 52, c = dim / 2, r = 19;
    const off = document.createElement('canvas');
    off.width = off.height = dim;
    const g = off.getContext('2d');
    g.strokeStyle = 'rgba(255, 224, 102, 0.85)';
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = c + Math.cos(a) * r, py = c + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.stroke();
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i += 2) {
        const a = (Math.PI / 3) * i;
        g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 1.8, 0, Math.PI * 2); g.fill();
    }
    _saHexGuardSprite = off;
    return off;
}

function _saGetLanceSprite(isLibra) {
    if (isLibra && _saLanceBloodSprite) return _saLanceBloodSprite;
    if (!isLibra && _saLanceCyanSprite) return _saLanceCyanSprite;
    const w = 64, h = 44, cy = h / 2;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const g = off.getContext('2d');
    const rim = isLibra ? 'rgba(255, 59, 78, 0.85)' : 'rgba(125, 249, 255, 0.9)';
    const fill = isLibra ? 'rgba(184, 10, 22, 0.28)' : 'rgba(0, 212, 255, 0.26)';
    g.beginPath();
    g.moveTo(w - 4, cy);
    g.lineTo(14, cy - 16);
    g.lineTo(24, cy);
    g.lineTo(14, cy + 16);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = rim;
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(w - 3, cy);
    g.lineTo(26, cy - 7);
    g.moveTo(w - 3, cy);
    g.lineTo(26, cy + 7);
    g.stroke();
    if (isLibra) _saLanceBloodSprite = off;
    else _saLanceCyanSprite = off;
    return off;
}

function _saGetGlow(key, innerCol, outerCol) {
    if (_saGlowCache[key]) return _saGlowCache[key];
    const dim = 128, c = dim / 2;
    const off = document.createElement('canvas');
    off.width = off.height = dim;
    const g = off.getContext('2d');
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, innerCol);
    grad.addColorStop(0.38, outerCol);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, dim, dim);
    _saGlowCache[key] = off;
    return off;
}

function _saGetRing(key, rimCol, coreCol) {
    if (_saRingCache[key]) return _saRingCache[key];
    const dim = 128, c = dim / 2, r = 50;
    const off = document.createElement('canvas');
    off.width = off.height = dim;
    const g = off.getContext('2d');
    g.strokeStyle = rimCol;
    g.lineWidth = 3.2;
    g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = coreCol || '#ffffff';
    g.lineWidth = 1.4;
    g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke();
    _saRingCache[key] = off;
    return off;
}

function _saGetStar(key, rimCol) {
    if (_saStarCache[key]) return _saStarCache[key];
    const dim = 96, c = dim / 2;
    const off = document.createElement('canvas');
    off.width = off.height = dim;
    const g = off.getContext('2d');
    const glow = g.createRadialGradient(c, c, 0, c, c, c * 0.72);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    glow.addColorStop(0.28, rimCol);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = glow;
    g.globalAlpha = 0.2; g.fillRect(0, 0, dim, dim); g.globalAlpha = 1;

    g.fillStyle = rimCol;
    g.beginPath();
    g.moveTo(c, 4); g.lineTo(c + 5, c); g.lineTo(c, dim - 4); g.lineTo(c - 5, c);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(4, c); g.lineTo(c, c + 5); g.lineTo(dim - 4, c); g.lineTo(c, c - 5);
    g.closePath(); g.fill();

    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(c, 12); g.lineTo(c + 2.4, c); g.lineTo(c, dim - 12); g.lineTo(c - 2.4, c);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(12, c); g.lineTo(c, c + 2.4); g.lineTo(dim - 12, c); g.lineTo(c, c - 2.4);
    g.closePath(); g.fill();

    _saStarCache[key] = off;
    return off;
}

function _saGetArrowGlowSprite() {
    if (_saArrowGlowSprite) return _saArrowGlowSprite;
    const w = 128, h = 96;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const g = off.getContext('2d');
    const grad = g.createRadialGradient(w * 0.52, h / 2, 4, w * 0.52, h / 2, w * 0.46);
    grad.addColorStop(0, 'rgba(255, 59, 78, 0.55)');
    grad.addColorStop(0.55, 'rgba(184, 10, 22, 0.22)');
    grad.addColorStop(1, 'rgba(184, 10, 22, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    _saArrowGlowSprite = off;
    return off;
}

function _saGetBloodPoolSprite(idx) {
    if (_saBloodPoolCache[idx]) return _saBloodPoolCache[idx];
    const dim = 128, c = dim / 2, baseR = 38;
    const off = document.createElement('canvas');
    off.width = off.height = dim;
    const g = off.getContext('2d');
    const pts = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 / n) * i;
        const jitter = 0.74 + 0.34 * (0.5 + 0.5 * Math.sin(i * 2.3 + idx * 1.9));
        pts.push({ x: c + Math.cos(ang) * baseR * jitter, y: c + Math.sin(ang) * baseR * jitter });
    }
    g.beginPath();
    for (let i = 0; i < n; i++) {
        if (i === 0) g.moveTo(pts[i].x, pts[i].y); else g.lineTo(pts[i].x, pts[i].y);
    }
    g.closePath();
    const grad = g.createRadialGradient(c, c, 0, c, c, baseR * 1.15);
    grad.addColorStop(0, 'rgba(165, 8, 16, 0.92)');
    grad.addColorStop(0.68, 'rgba(110, 0, 8, 0.85)');
    grad.addColorStop(1, 'rgba(55, 0, 5, 0.65)');
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(14, 0, 4, 0.65)';
    g.lineWidth = 2.4;
    g.stroke();
    g.strokeStyle = 'rgba(220, 30, 45, 0.42)';
    g.lineWidth = 1.2;
    g.stroke();
    _saBloodPoolCache[idx] = off;
    return off;
}

function _saGetBinaryRingCanvas(quantR) {
    const blood = typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo');
    const cacheKey = quantR + (blood ? '_blood' : '_aqua');
    if (_saBinaryRingCache.has(cacheKey)) return _saBinaryRingCache.get(cacheKey);
    if (_saBinaryRingCache.size >= 2) _saBinaryRingCache.delete(_saBinaryRingCache.keys().next().value);
    const pad = 24, dim = quantR * 2 + pad * 2, ctr = dim / 2;
    const off = document.createElement('canvas'); off.width = off.height = dim;
    const g = off.getContext('2d'); g.translate(ctr, ctr);
    g.strokeStyle = blood ? 'rgba(98,10,75,0.8)' : 'rgba(3,63,76,0.8)'; g.lineWidth = 12;
    g.beginPath(); g.arc(0, 0, quantR, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = blood ? '#ff497d' : '#33edb5'; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, quantR, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = blood ? '#ffa4b9' : '#b4ffe5'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, quantR, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 36; i++) {
        const a = i * Math.PI / 18;
        g.strokeStyle = blood ? i % 3 ? '#ff769d' : '#ffca79' : i % 6 === 0 ? '#ffd37b' : i % 3 === 0 ? '#c38aff' : '#59ffd2';
        g.lineWidth = i % 3 ? 2 : 3;
        g.beginPath(); g.arc(0, 0, quantR - 11, a + 0.025, a + 0.12); g.stroke();
        g.save(); g.rotate(a); g.fillStyle = g.strokeStyle;
        const len = i % 3 ? 5 : 10, r = quantR - 2;
        g.beginPath(); g.moveTo(r - len, 0); g.lineTo(r, -3); g.lineTo(r + len, 0); g.lineTo(r, 3); g.closePath(); g.fill();
        if (i % 3 === 0) {
            g.lineWidth = 1.8; g.beginPath(); g.moveTo(quantR - 18, 0); g.lineTo(quantR - 25, -5); g.lineTo(quantR - 32, 2); g.lineTo(quantR - 43, -1); g.stroke();
            g.fillStyle = blood ? '#ffc78c' : '#ff87cf'; g.fillRect(quantR - 34, 0, 4, 4);
        }
        g.restore();
    }
    _saBinaryRingCache.set(cacheKey, off);
    return off;
}

// Pooled VFX state for Skill A + Libra combat events.
const _SA_MAX_BURSTS = 64;
const _SA_MAX_ARCS = 48;
const _SA_MAX_CUTS = 24;
const _SA_MAX_SLASHES = 48;
const _saBursts = [];
const _saArcs = [];
const _saCuts = [];
const _saSlashes = [];
let _saLastTitleDrawnFrame = -1;
let _saActivateAt = -Infinity;

const _SA_TRAIL_POINTS = 12;
const _SA_LAUNCH_CAP = 32, _SA_NOVA_CAP = 40, _SA_MOTE_CAP = 128, _SA_REMNANT_CAP = 24;
const _saLaunches = Array.from({ length: _SA_LAUNCH_CAP }, () => ({ active: false }));
const _saNovas = Array.from({ length: _SA_NOVA_CAP }, () => ({ active: false }));
const _saMotes = Array.from({ length: _SA_MOTE_CAP }, () => ({ active: false }));
const _saRemnants = Array.from({ length: _SA_REMNANT_CAP }, () => ({ active: false, points: new Float32Array(_SA_TRAIL_POINTS * 2) }));
let _saLaunchHead = 0, _saNovaHead = 0, _saMoteHead = 0, _saRemnantHead = 0, _saMoteBudget = 0;
let _saStellarPending = false;
const _saStellarKits = {};
const _SA_STELLAR_COLORS = {
    cyan: { edge: '#55ffd0', core: '#b0ffe6', deep: '#087e88', second: '#bf86ff' },
    violet: { edge: '#c087ff', core: '#e9b5ff', deep: '#673acf', second: '#59ffd3' },
    rose: { edge: '#ff83ce', core: '#ffbfdf', deep: '#b73b93', second: '#7fffd4' },
    gold: { edge: '#ffc132', core: '#ffe78b', deep: '#e7771e', second: '#ff65af' },
    crimson: { edge: '#ff3569', core: '#ff97b3', deep: '#a720c0', second: '#ffa54b' }
};

function _saGetStellarKit(col) {
    if (_saStellarKits[col]) return _saStellarKits[col];
    const p = _SA_STELLAR_COLORS[col] || _SA_STELLAR_COLORS.cyan;
    const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const ring = make(160, 160), g = ring.getContext('2d'); g.translate(80, 80);
    g.strokeStyle = p.deep; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, 66, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = p.edge; g.lineWidth = 2.2;
    g.beginPath(); g.arc(0, 0, 65, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        g.strokeStyle = i % 2 ? p.second : p.core; g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, 54, a + 0.04, a + 0.31); g.stroke();
        g.save(); g.rotate(a); g.fillStyle = i % 2 ? p.second : p.edge;
        g.beginPath(); g.moveTo(58, 0); g.lineTo(65, -2); g.lineTo(72, 0); g.lineTo(65, 2); g.closePath(); g.fill(); g.restore();
    }
    const star = make(40, 40), s = star.getContext('2d'); s.translate(20, 20);
    s.fillStyle = p.edge; s.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 2.6 : 18; if (!i) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    s.closePath(); s.fill(); s.fillStyle = p.core; s.fillRect(-1.3, -1.3, 2.6, 2.6);
    const shard = make(28, 16), h = shard.getContext('2d');
    h.fillStyle = p.deep; h.beginPath(); h.moveTo(0, 8); h.lineTo(17, 1); h.lineTo(28, 8); h.lineTo(17, 15); h.closePath(); h.fill();
    h.strokeStyle = p.edge; h.lineWidth = 1.2; h.stroke(); h.strokeStyle = p.core; h.beginPath(); h.moveTo(5, 8); h.lineTo(25, 8); h.stroke();
    const jet = make(160, 64), j = jet.getContext('2d');
    j.fillStyle = p.deep; j.globalAlpha = 0.45; j.beginPath(); j.moveTo(157, 32); j.lineTo(8, 14); j.lineTo(46, 32); j.lineTo(8, 50); j.closePath(); j.fill();
    j.globalAlpha = 1; j.strokeStyle = p.edge; j.lineWidth = 2;
    j.beginPath(); j.moveTo(8, 14); j.quadraticCurveTo(95, 14, 157, 32); j.quadraticCurveTo(95, 50, 8, 50); j.stroke();
    j.strokeStyle = p.core; j.lineWidth = 1.2; j.beginPath(); j.moveTo(14, 32); j.lineTo(157, 32); j.stroke();
    const scar = make(96, 96), k = scar.getContext('2d'); k.translate(48, 48);
    for (let i = 0; i < 6; i++) { k.save(); k.rotate(i * Math.PI / 3); k.strokeStyle = i % 2 ? p.second : p.edge; k.lineWidth = 2.1; k.beginPath(); k.moveTo(8, 0); k.lineTo(17, -3); k.lineTo(24, 2); k.lineTo(39, -1); k.stroke(); k.restore(); }
    const nova = make(192, 192), v = nova.getContext('2d'); v.translate(96, 96);
    // A hollow plasma shell keeps the impact colorful and the target visible.
    for (let layer = 0; layer < 3; layer++) {
        v.beginPath();
        for (let i = 0; i <= 96; i++) {
            const a = i * Math.PI / 48;
            const radius = 67 + layer * 5 + Math.sin(a * 7 + layer) * 3 + Math.sin(a * 11) * 2;
            if (!i) v.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
            else v.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
        }
        v.closePath(); v.strokeStyle = layer === 0 ? p.deep : layer === 1 ? p.second : p.edge;
        v.lineWidth = layer === 0 ? 18 : layer === 1 ? 8 : 3.5;
        v.globalAlpha = layer === 0 ? 0.52 : layer === 1 ? 0.85 : 1; v.stroke();
    }
    v.globalAlpha = 1;
    for (let i = 0; i < 16; i++) {
        v.save(); v.rotate(i * Math.PI / 8);
        v.fillStyle = i % 3 === 0 ? '#ffc755' : i % 2 ? p.second : p.edge;
        v.beginPath(); v.moveTo(57, -3); v.quadraticCurveTo(73, -9, 91, -2);
        v.lineTo(75, 1); v.lineTo(65, 7); v.closePath(); v.fill(); v.restore();
    }
    const kit = { ring, star, shard, jet, scar, nova };
    _saStellarKits[col] = kit;
    return kit;
}

function _saTrailInit(orb) {
    if (orb._saTrail) return;
    orb._saTrail = new Float32Array(_SA_TRAIL_POINTS * 2);
    orb._saTrailHead = -1; orb._saTrailCount = 0; orb._saDustDistance = 0;
}

function _saTrailPoint(orb, x, y) {
    const h = orb._saTrailHead = (orb._saTrailHead + 1) % _SA_TRAIL_POINTS;
    orb._saTrail[h * 2] = x; orb._saTrail[h * 2 + 1] = y;
    orb._saTrailCount = Math.min(_SA_TRAIL_POINTS, orb._saTrailCount + 1);
}

function _vfxSkillAOrbBirth(orb, x, y, index) {
    _saTrailInit(orb);
    orb._saBirthAt = _saNow() + index * 7;
    orb._saBirthX = x; orb._saBirthY = y;
}

function _vfxSkillAOrbLaunch(orb, target, blood) {
    _saStellarPending = true;
    _saTrailInit(orb); orb._saTrailCount = 0; orb._saTrailHead = -1;
    orb._saLaunchAt = _saNow(); orb._saBirthAt = -Infinity;
    const event = _saLaunches[_saLaunchHead]; _saLaunchHead = (_saLaunchHead + 1) % _SA_LAUNCH_CAP;
    event.active = true; event.age = 0; event.dur = 260;
    event.x = orb._saDrawX != null ? orb._saDrawX : orb.x; event.y = orb._saDrawY != null ? orb._saDrawY : orb.y;
    event.angle = Math.atan2(target.y - orb.y, target.x - orb.x);
    event.col = blood ? 'crimson' : orb.isDefensive ? 'gold' : 'cyan'; event.r = (orb.size || 8) * 2.4;
}

function _saEmitMote(x, y, vx, vy, col, size, dur) {
    if (_saMoteBudget <= 0) return;
    _saStellarPending = true;
    _saMoteBudget--;
    const m = _saMotes[_saMoteHead]; _saMoteHead = (_saMoteHead + 1) % _SA_MOTE_CAP;
    m.active = true; m.x = x; m.y = y; m.vx = vx; m.vy = vy; m.age = 0; m.dur = dur; m.col = col; m.size = size;
}

function _vfxSkillAOrbMotion(orb, ax, ay, deltaTime, blood) {
    const dx = orb.x - ax, dy = orb.y - ay, distance = Math.hypot(dx, dy);
    if (!(deltaTime > 0) || distance < 0.001) return;
    _saTrailInit(orb);
    if (orb._saTrailCount === 0) _saTrailPoint(orb, ax, ay);
    _saTrailPoint(orb, orb.x, orb.y);
    orb._saVx = dx * 16.67 / deltaTime; orb._saVy = dy * 16.67 / deltaTime;
    orb._saVisualSpeed = Math.hypot(orb._saVx, orb._saVy);
    orb._saDustDistance += distance;
    const gfx = _saGfx();
    if (!gfx.reduced && gfx.particlesOn && orb._saDustDistance > 25) {
        orb._saDustDistance %= 25;
        _saEmitMote(orb.x - dx * 0.5, orb.y - dy * 0.5, -dx / distance * 0.18, -dy / distance * 0.18,
            blood ? 'crimson' : orb.isDefensive ? 'gold' : _saMoteHead % 5 === 0 ? 'rose' : _saMoteHead % 3 === 0 ? 'violet' : 'cyan', 3 + _saRandom() * 2, 230 + _saRandom() * 100);
    }
}

function _saNewNova(x, y, target, col, count, trueDamage, orb, pierce) {
    _saStellarPending = true;
    const n = _saNovas[_saNovaHead]; _saNovaHead = (_saNovaHead + 1) % _SA_NOVA_CAP;
    n.active = true; n.x = x; n.y = y; n.age = 0; n.dur = pierce ? 340 : 440;
    n.col = col; n.trueDamage = !!trueDamage; n.count = count;
    n.r = pierce ? 39 : Math.min(82, 49 + (target && target.size || 20) * 0.25);
    n.angle = orb ? Math.atan2(orb._saVy || orb._pvy || -1, orb._saVx || orb._pvx || 0) : -Math.PI / 2;
    if (orb && orb._saTrailCount > 1) {
        const r = _saRemnants[_saRemnantHead]; _saRemnantHead = (_saRemnantHead + 1) % _SA_REMNANT_CAP;
        r.active = true; r.age = 0; r.dur = 180; r.head = orb._saTrailHead; r.count = orb._saTrailCount; r.col = col;
        r.points.set(orb._saTrail);
    }
}

function _saUpdateStellarEvents(deltaTime) {
    const gfx = _saGfx();
    _saMoteBudget = gfx.reduced || !gfx.particlesOn ? 0 : gfx.lvl >= 2 ? 3 : 12;
    if (!_saStellarPending) return;
    _saStellarPending = false;
    for (let i = 0; i < _SA_LAUNCH_CAP; i++) { const s = _saLaunches[i]; if (s.active) { s.age += deltaTime; s.active = s.age < s.dur; if (s.active) _saStellarPending = true; } }
    for (let i = 0; i < _SA_NOVA_CAP; i++) { const s = _saNovas[i]; if (s.active) { s.age += deltaTime; s.active = s.age < s.dur; if (s.active) _saStellarPending = true; } }
    for (let i = 0; i < _SA_REMNANT_CAP; i++) { const s = _saRemnants[i]; if (s.active) { s.age += deltaTime; s.active = s.age < s.dur; if (s.active) _saStellarPending = true; } }
    for (let i = 0; i < _SA_MOTE_CAP; i++) {
        const m = _saMotes[i]; if (!m.active) continue;
        m.age += deltaTime; if (m.age >= m.dur) { m.active = false; continue; }
        _saStellarPending = true;
        m.x += m.vx * deltaTime / 16.67; m.y += m.vy * deltaTime / 16.67;
    }
}

function _saStellarTrailPath(points, head, count, limit) {
    const x = points[head * 2], y = points[head * 2 + 1];
    ctx.moveTo(x, y);
    for (let j = 1; j < Math.min(count, limit); j++) {
        const i = (head - j + _SA_TRAIL_POINTS) % _SA_TRAIL_POINTS;
        const px = points[i * 2], py = points[i * 2 + 1];
        if (Math.hypot(px - x, py - y) > 190) break;
        ctx.lineTo(px, py);
    }
}

function _saDrawOrbTrails(gfx, blood) {
    if (gfx.reduced) return;
    let groups = 0;
    for (let i = 0; i < skillAOrbs.length; i++) {
        const o = skillAOrbs[i];
        if ((o.target || o._pierced) && o._saTrailCount > 1) groups |= o.isDefensive ? 2 : 1;
    }
    if (!groups) return;
    const limit = gfx.lvl >= 3 ? 4 : gfx.lvl >= 2 ? 6 : 12;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let group = 0; group < 2; group++) {
        if (!(groups & (1 << group))) continue;
        const p = _SA_STELLAR_COLORS[blood ? 'crimson' : group ? 'gold' : 'cyan'];
        for (let pass = 0; pass < 3; pass++) {
            ctx.beginPath();
            for (let i = 0; i < skillAOrbs.length; i++) {
                const o = skillAOrbs[i];
                if ((!o.target && !o._pierced) || !o._saTrailCount || !!o.isDefensive !== !!group) continue;
                _saStellarTrailPath(o._saTrail, o._saTrailHead, o._saTrailCount, pass === 2 ? Math.min(5, limit) : limit);
            }
            ctx.strokeStyle = pass === 0 ? p.deep : pass === 1 ? p.edge : p.core;
            ctx.globalAlpha = (pass === 0 ? 0.45 : pass === 1 ? 0.86 : 1) * gfx.bright;
            ctx.lineWidth = pass === 0 ? 10 : pass === 1 ? 4.2 : 1.3;
            ctx.stroke();
        }
    }
    ctx.restore();
}

function _saDrawStellarEvents(gfx) {
    if (!_saStellarPending) return;
    ctx.save(); ctx.globalCompositeOperation = 'source-over';
    if (!gfx.reduced) for (let i = 0; i < _SA_REMNANT_CAP; i++) {
        const r = _saRemnants[i]; if (!r.active || r.count < 2) continue;
        const p = _SA_STELLAR_COLORS[r.col];
        ctx.beginPath(); _saStellarTrailPath(r.points, r.head, r.count, gfx.lvl >= 2 ? 5 : 12);
        ctx.lineCap = 'round'; ctx.lineWidth = 2.8; ctx.strokeStyle = p.edge;
        ctx.globalAlpha = (1 - r.age / r.dur) * 0.68 * gfx.bright; ctx.stroke();
    }
    if (!gfx.reduced && gfx.particlesOn) for (let i = 0; i < _SA_MOTE_CAP; i++) {
        const m = _saMotes[i]; if (!m.active) continue;
        const fade = 1 - m.age / m.dur, size = m.size * (0.5 + fade * 0.5);
        ctx.globalAlpha = fade * gfx.bright;
        ctx.drawImage(_saGetStellarKit(m.col).star, m.x - size, m.y - size, size * 2, size * 2);
    }
    for (let i = 0; i < _SA_LAUNCH_CAP; i++) {
        const s = _saLaunches[i]; if (!s.active) continue;
        const t = s.age / s.dur, kit = _saGetStellarKit(s.col), r = s.r * (gfx.reduced ? 1 : 0.6 + t * 1.3);
        ctx.globalAlpha = (1 - t) * 0.95 * gfx.bright;
        ctx.drawImage(kit.ring, s.x - r, s.y - r, r * 2, r * 2);
        if (!gfx.reduced) {
            ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
            ctx.drawImage(kit.jet, -54 - t * 18, -14, 62 + t * 24, 28);
            ctx.restore();
        }
    }
    for (let i = 0; i < _SA_NOVA_CAP; i++) {
        const n = _saNovas[i]; if (!n.active) continue;
        const t = n.age / n.dur, ease = 1 - Math.pow(1 - t, 3), kit = _saGetStellarKit(n.col);
        const r = n.r * (gfx.reduced ? 0.85 : 0.32 + ease * 1.1);
        ctx.globalAlpha = (1 - t * t) * gfx.bright;
        ctx.drawImage(kit.nova, n.x - r, n.y - r, r * 2, r * 2);
        const inner = r * (0.55 + t * 0.22);
        ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.angle - t * 0.45);
        ctx.globalAlpha = (1 - t) * 0.88 * gfx.bright;
        ctx.drawImage(kit.ring, -inner, -inner * 0.48, inner * 2, inner * 0.96);
        if (t < 0.55) {
            const cr = n.r * (0.45 + t * 0.3);
            ctx.globalAlpha = (1 - t / 0.55) * gfx.bright;
            ctx.drawImage(kit.scar, -cr, -cr, cr * 2, cr * 2);
        }
        if (!gfx.reduced && gfx.lvl < 2 && t < 0.5) {
            const length = n.r * (0.8 + ease * 1.4), height = n.r * (0.18 + (1 - t * 2) * 0.18);
            ctx.globalAlpha = (1 - t * 2) * 0.9 * gfx.bright;
            ctx.drawImage(kit.jet, 0, -height / 2, length, height);
            ctx.rotate(Math.PI); ctx.drawImage(kit.jet, 0, -height / 2, length, height);
        }
        ctx.restore();
        if (!gfx.reduced && gfx.lvl < 2 && t > 0.08) {
            const band = r * (0.75 + t * 0.38);
            ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(-0.55 - n.angle * 0.15);
            ctx.globalAlpha = Math.sin(Math.min(1, (t - 0.08) / 0.92) * Math.PI) * 0.9 * gfx.bright;
            ctx.drawImage(_saGetStellarKit(n.col === 'crimson' ? 'gold' : 'rose').ring, -band, -band * 0.37, band * 2, band * 0.74);
            ctx.restore();
        }
        if (!gfx.reduced) {
            const count = gfx.lvl >= 2 ? 4 : n.count >= 16 ? 16 : 8;
            for (let k = 0; k < count; k++) {
                const a = n.angle + k * Math.PI * 2 / count, distance = n.r * (0.28 + ease * (0.9 + k % 3 * 0.1));
                const x = n.x + Math.cos(a) * distance, y = n.y + Math.sin(a) * distance;
                const size = (gfx.lvl >= 2 ? 8 : 13) * (1 - t * 0.6);
                ctx.save(); ctx.translate(x, y); ctx.rotate(a);
                ctx.globalAlpha = (1 - t) * gfx.bright;
                const ejecta = k % 4 === 0 ? _saGetStellarKit('gold') : k % 5 === 0 ? _saGetStellarKit('rose') : k % 3 === 0 ? _saGetStellarKit('violet') : kit;
                ctx.drawImage(ejecta.shard, -size, -size * 0.3, size * 2, size * 0.6); ctx.restore();
            }
        }
        if (n.trueDamage && t > 0.12 && t < 0.9) {
            const sr = n.r * (0.5 + ease * 0.45);
            ctx.globalAlpha = Math.sin((t - 0.12) / 0.78 * Math.PI) * 0.8 * gfx.bright;
            ctx.drawImage(_saGetStellarKit(n.col === 'crimson' ? 'gold' : 'violet').scar, n.x - sr, n.y - sr, sr * 2, sr * 2);
        }
    }
    ctx.restore();
}

function _resetSkillAVfx() {
    for (let i = 0; i < _SA_LAUNCH_CAP; i++) _saLaunches[i].active = false;
    for (let i = 0; i < _SA_NOVA_CAP; i++) _saNovas[i].active = false;
    for (let i = 0; i < _SA_MOTE_CAP; i++) _saMotes[i].active = false;
    for (let i = 0; i < _SA_REMNANT_CAP; i++) _saRemnants[i].active = false;
    _saLaunchHead = _saNovaHead = _saMoteHead = _saRemnantHead = _saMoteBudget = 0;
    _saStellarPending = false;
    _saBursts.length = 0;
    _saArcs.length = 0;
    _saCuts.length = 0;
    _saSlashes.length = 0;
    _saLastTitleDrawnFrame = -1; _saActivateAt = -Infinity;
    _saSilencedRadii.length = 0;
    if (window._solArrowParticles) window._solArrowParticles.length = 0;
    if (window._solArrowLilies) window._solArrowLilies.length = 0;
    if (window._bloodPoolSplats) window._bloodPoolSplats.length = 0;
    if (window._bloodDripState) {
        window._bloodDripState.streaks.length = 0; window._bloodDripState.wasActive = false;
        window._bloodDripState._drawAt = undefined;
    }
}
if (typeof _registerFxPoolReset === 'function') _registerFxPoolReset(_resetSkillAVfx);

function _saPushCapped(pool, cap, obj) {
    if (pool.length >= cap) pool.shift();
    pool.push(obj);
}

function _saMakeBoltOffsets(segs, jitter) {
    const offsets = [];
    for (let i = 1; i < segs; i++) {
        offsets.push((_saRandom() - 0.5) * jitter);
    }
    return offsets;
}

function _vfxSkillAActivate(x, y, isLibra) {
    _saActivateAt = _saNow();
    const gfx = _saGfx();
    const col = isLibra ? 'crimson' : 'cyan';
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x, y, r: 96, age: 0, dur: 260, kind: 'activate', col,
    });
    if (gfx.reduced || gfx.lvl >= 2) return;
    const count = gfx.lvl === 0 ? 8 : 5;
    for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 / count) * i + (_saRandom() - 0.5) * 0.25;
        const len = 54 + _saRandom() * 28;
        _saPushCapped(_saArcs, _SA_MAX_ARCS, {
            x1: x, y1: y,
            x2: x + Math.cos(ang) * len, y2: y + Math.sin(ang) * len,
            age: 0, dur: 150, col,
            offsets: _saMakeBoltOffsets(4, 14),
        });
    }
}

function _vfxBloodArrowStackGain(x, y) {
    const gfx = _saGfx();
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x, y: y - 34, r: 42, age: 0, dur: 240, kind: 'stack', col: 'crimson',
    });
    if (gfx.reduced || gfx.lvl >= 2) return;
    _saPushCapped(_saArcs, _SA_MAX_ARCS, {
        x1: x, y1: y, x2: x, y2: y - 36,
        age: 0, dur: 150, col: 'crimson',
        offsets: _saMakeBoltOffsets(3, 8),
    });
}

function _vfxSkillAOrbLock(x, y, target, isDefensive, isLibra) {
    if (!target) return;
    const gfx = _saGfx();
    const col = isLibra ? 'crimson' : (isDefensive ? 'gold' : 'cyan');
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x: target.x, y: target.y, r: Math.max(20, (target.size || 24) * 0.72),
        age: 0, dur: 140, kind: 'lock', col,
    });
    if (gfx.reduced || gfx.lvl >= 2) return;
    _saPushCapped(_saArcs, _SA_MAX_ARCS, {
        x1: x, y1: y, x2: target.x, y2: target.y,
        age: 0, dur: 120, col,
        offsets: _saMakeBoltOffsets(4, 12),
    });
}

function _vfxSkillAOrbHit(x, y, target, isDefensive, isPierce, isLibra, shatterCount, didTrueDmg, orb) {
    const col = isLibra ? 'crimson' : (isDefensive ? 'gold' : 'cyan');
    _saNewNova(x, y, target, col, shatterCount, didTrueDmg, orb, isPierce);
}

function _vfxSkillAPierceLaunch(x, y, angle, isLibra) {
    const gfx = _saGfx();
    if (gfx.reduced) return;
    _saPushCapped(_saSlashes, _SA_MAX_SLASHES, {
        x, y, angle, len: 36, age: 0, dur: 140,
        col: isLibra ? 'crimson' : 'cyan', kind: 'pierceCone',
    });
}

function _vfxSkillAShardHit(x, y) {
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x, y, r: 12, age: 0, dur: 180, col: _hasBuff('mui_ten_apollo') ? 'crimson' : 'cyan', kind: 'chip',
    });
}

function _vfxRiftBulletSwallow(rx, ry, bx, by, isBloodGarden) {
    const gfx = _saGfx();
    const col = isBloodGarden ? 'crimson' : 'violet';
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x: bx, y: by, r: 18, age: 0, dur: 120, kind: 'swallow', col,
    });
    if (gfx.reduced || gfx.lvl >= 2) return;
    _saPushCapped(_saArcs, _SA_MAX_ARCS, {
        x1: bx, y1: by, x2: rx, y2: ry,
        age: 0, dur: 110, col,
        offsets: _saMakeBoltOffsets(3, 6),
    });
}

function _vfxRiftDotTick(enemy, rx, ry) {
    if (!enemy) return;
    const gfx = _saGfx();
    const isLibra = typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo');
    const col = isLibra ? 'crimson' : 'violet';
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x: enemy.x, y: enemy.y, r: Math.max(16, (enemy.size || 20) * 0.55),
        age: 0, dur: 130, kind: 'dot', col,
    });
    if (gfx.reduced || gfx.lvl >= 1) return;
    _saPushCapped(_saArcs, _SA_MAX_ARCS, {
        x1: rx, y1: ry, x2: enemy.x, y2: enemy.y,
        age: 0, dur: 110, col,
        offsets: _saMakeBoltOffsets(3, 8),
    });
}

function _vfxRiftChain(rx, ry, x1, y1, x2, y2) {
    const gfx = _saGfx();
    const isLibra = typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo');
    const col = isLibra ? 'crimson' : 'violet';
    if (!gfx.reduced) {
        _saPushCapped(_saArcs, _SA_MAX_ARCS, {
            x1: rx, y1: ry, x2: x1, y2: y1,
            age: 0, dur: 160, col,
            offsets: _saMakeBoltOffsets(4, 10),
        });
        _saPushCapped(_saArcs, _SA_MAX_ARCS, {
            x1, y1, x2, y2,
            age: 0, dur: 180, col,
            offsets: _saMakeBoltOffsets(5, 16),
        });
    }
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x: x2, y: y2, r: 24, age: 0, dur: 110, kind: 'hit', col,
    });
}

function _vfxSkillAOrbSacrifice(ox, oy, px, py) {
    const gfx = _saGfx();
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x: px, y: py, r: 58, age: 0, dur: 200, kind: 'aegis', col: 'gold',
    });
    if (gfx.reduced) return;
    _saPushCapped(_saArcs, _SA_MAX_ARCS, {
        x1: ox, y1: oy, x2: px, y2: py,
        age: 0, dur: 160, col: 'gold',
        offsets: _saMakeBoltOffsets(5, 14),
    });
}

function _vfxSkillAAttackerCurse(target, px, py) {
    if (!target) return;
    target._saCurseUntil = _saNow() + 3000;
    const gfx = _saGfx();
    _saPushCapped(_saBursts, _SA_MAX_BURSTS, {
        x: target.x, y: target.y, r: Math.max(24, (target.size || 24) * 0.7),
        age: 0, dur: 220, kind: 'curse', col: 'violet',
    });
    if (gfx.reduced) return;
    _saPushCapped(_saArcs, _SA_MAX_ARCS, {
        x1: px, y1: py, x2: target.x, y2: target.y,
        age: 0, dur: 190, col: 'violet',
        offsets: _saMakeBoltOffsets(6, 18),
    });
}

function _vfxSkillAOrbCut(x, y, isDefensive) {
    const gfx = _saGfx();
    const ang = _saRandom() * Math.PI;
    _saPushCapped(_saCuts, _SA_MAX_CUTS, {
        x, y, angle: ang, isDefensive: !!isDefensive, isLibra: typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo'), age: 0, dur: 180,
    });
    if (!gfx.reduced) {
        _saPushCapped(_saSlashes, _SA_MAX_SLASHES, {
            x, y, angle: ang, len: 28, age: 0, dur: 120,
            col: 'turquoise', kind: 'cut',
        });
    }
}

function _vfxBloodArrowPierce(x, y, angle, isPrimary) {
    _saPushCapped(_saSlashes, _SA_MAX_SLASHES, {
        x, y, angle, len: isPrimary ? 44 : 30, age: 0, dur: 120,
        col: 'crimson', kind: 'bloodPierce',
    });
}

function updateSkillAVfx(deltaTime) {
    _saUpdateStellarEvents(deltaTime);
    for (let i = _saBursts.length - 1; i >= 0; i--) {
        _saBursts[i].age += deltaTime;
        if (_saBursts[i].age >= _saBursts[i].dur) _saBursts.splice(i, 1);
    }
    for (let i = _saArcs.length - 1; i >= 0; i--) {
        _saArcs[i].age += deltaTime;
        if (_saArcs[i].age >= _saArcs[i].dur) _saArcs.splice(i, 1);
    }
    for (let i = _saCuts.length - 1; i >= 0; i--) {
        _saCuts[i].age += deltaTime;
        if (_saCuts[i].age >= _saCuts[i].dur) _saCuts.splice(i, 1);
    }
    for (let i = _saSlashes.length - 1; i >= 0; i--) {
        _saSlashes[i].age += deltaTime;
        if (_saSlashes[i].age >= _saSlashes[i].dur) _saSlashes.splice(i, 1);
    }

    // Cap Libra particle/lily/splat pools and watch for non-target arrow pierce hits.
    if (window._solArrowParticles) {
        if (window._solArrowParticles.length > 240) {
            window._solArrowParticles.splice(0, window._solArrowParticles.length - 240);
        }
        // I retain eight recent charge flashes.
        let flashCount = 0;
        for (let i = window._solArrowParticles.length - 1; i >= 0; i--) {
            if (window._solArrowParticles[i].type === 'flash') {
                flashCount++;
                if (flashCount > 8) window._solArrowParticles.splice(i, 1);
            }
        }
    }
    if (window._solArrowLilies && window._solArrowLilies.length > 24) {
        window._solArrowLilies.splice(0, window._solArrowLilies.length - 24);
    }
    if (window._bloodPoolSplats && window._bloodPoolSplats.length > 36) {
        window._bloodPoolSplats.splice(0, window._bloodPoolSplats.length - 36);
    }
    if (window._solArrows && window._solArrows.length > 0) {
        for (let i = 0; i < window._solArrows.length; i++) {
            const a = window._solArrows[i];
            if (a.state !== 'flying' || !a.hitEnemies) continue;
            const seen = a._vfxSeenHits || 0;
            if (a.hitEnemies.size > seen) {
                a._vfxSeenHits = a.hitEnemies.size;
                _vfxBloodArrowPierce(a.x, a.y, Math.atan2(a.vy, a.vx), a.isPrimary);
                // Recolor the amber sparks spawned on pierce in sigil-libra.js to blood crimson.
                if (typeof particles !== 'undefined') {
                    for (let pi = particles.length - 1; pi >= 0 && pi >= particles.length - 16; pi--) {
                        const pt = particles[pi];
                        if (pt && pt.color === '#f59e0b' && Math.hypot(pt.x - a.x, pt.y - a.y) < 30) {
                            pt.color = '#dc0a14';
                        }
                    }
                }
            }
        }
    }
}

function _saDrawTitleFlash(now) {
    if (typeof lastSkillA === 'undefined' || !Number.isFinite(lastSkillA)) return;
    const elapsed = now - _saActivateAt;
    if (elapsed < 0 || elapsed > 1350) return;
    const textT = Math.min(elapsed / 150, 1) * Math.max(0, 1 - (elapsed - 150) / 1200);
    if (textT <= 0.02) return;

    const gfx = _saGfx();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (gfx.glow) {
        const gSprite = _saGetGlow('cyan', 'rgba(0, 220, 255, 0.35)', 'rgba(0, 140, 255, 0.08)');
        ctx.globalAlpha = textT * 0.55 * gfx.bright;
        ctx.drawImage(gSprite, player.x - 160, player.y - 160, 320, 140);
    }

    ctx.globalAlpha = textT * 0.28 * gfx.bright;
    ctx.font = 'bold 110px serif';
    ctx.fillStyle = '#51ffcb';
    ctx.fillText('星王天雷爆星', player.x, player.y - 80);

    ctx.globalAlpha = textT * 0.94 * gfx.bright;
    ctx.font = 'bold 29px "Arial Black", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('CELESTIAL THUNDERBURST', player.x, player.y - 122);

    ctx.globalAlpha = textT * 0.92 * gfx.bright;
    ctx.font = 'italic 13px monospace';
    ctx.fillStyle = '#9affdb';
    ctx.fillText('Tinh Vương: Thiên Lôi Bộc Tinh', player.x, player.y - 98);
    ctx.restore();
}

function drawSkillA() {
    const now = _saNow();
    const gfx = _saGfx();
    const frameTag = Math.round(now * 10);
    _saLastTitleDrawnFrame = frameTag;

    _saDrawTitleFlash(now);

    // I rotate the cached celestial chart around the spherical orbs.
    if (typeof skillASensorRadius !== 'undefined' && skillASensorRadius > 12) {
        const quantR = Math.max(16, Math.ceil(skillASensorRadius));
        const ringCanvas = _saGetBinaryRingCanvas(quantR);
        ctx.save();
        ctx.translate(player.x, player.y);
        if (!gfx.reduced) ctx.rotate(now / 6000);
        ctx.globalAlpha = (gfx.lvl >= 2 ? 0.88 : 1) * gfx.bright;
        const scale = skillASensorRadius / quantR, half = ringCanvas.width * scale / 2;
        ctx.drawImage(ringCanvas, -half, -half, half * 2, half * 2);
        ctx.restore();
    }

    if (!skillAOrbs || skillAOrbs.length === 0) return;

    const isLibra = typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo');
    const playerSilenced = typeof player !== 'undefined' && player._silenced;

    // Draw silenced dashed orbit rings once per unique orbit radius instead of once per orb.
    if (playerSilenced) {
        _saSilencedRadii.length = 0;
        for (let i = 0; i < skillAOrbs.length; i++) {
            const o = skillAOrbs[i];
            if (o.target || o._pierced) continue;
            const rad = Math.round(o.radius || 60);
            if (_saSilencedRadii.indexOf(rad) === -1) _saSilencedRadii.push(rad);
        }
        if (_saSilencedRadii.length > 0) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 40, 40, 0.45)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 6]);
            for (let i = 0; i < _saSilencedRadii.length; i++) {
                ctx.beginPath();
                ctx.arc(player.x, player.y, _saSilencedRadii[i], 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.setLineDash([]);
            ctx.restore();
        }
    }

    if (gfx.lvl < 3) {
        ctx.save(); ctx.strokeStyle = isLibra ? '#d96b8d' : '#77f9cf';
        ctx.lineWidth = 1.1; ctx.globalAlpha = gfx.lvl === 0 ? 0.58 : 0.4;
        ctx.beginPath();
        let previous = null, links = 0;
        for (let i = 0; i < skillAOrbs.length && links < 12; i++) {
            const o = skillAOrbs[i];
            if (o.target || o._pierced || o.isDefensive) continue;
            if (previous && Math.abs(previous.radius - o.radius) < 2 && Math.hypot(o.x - previous.x, o.y - previous.y) < 85) {
                ctx.moveTo(previous.x, previous.y); ctx.lineTo(o.x, o.y); links++;
            }
            previous = o;
        }
        ctx.stroke(); ctx.restore();
    }

    _saDrawOrbTrails(gfx, isLibra);

    const cyanSprite = _saBuildOrbSprite(isLibra ? 'bloodCyan' : 'cyan');
    const goldSprite = _saBuildOrbSprite(isLibra ? 'bloodGold' : 'gold');
    const hexGuard = _saGetHexGuardSprite();
    const lanceSprite = _saGetLanceSprite(isLibra);

    // Draw all orbs via cached drawImage sprites (zero per-orb radial gradients or shadowBlur).
    for (let i = 0; i < skillAOrbs.length; i++) {
        const orb = skillAOrbs[i];
        const phase = orb.angle || (i * 0.7);
        const pulse = gfx.reduced ? 1 : (1 + 0.045 * Math.abs(Math.sin(now / 420 + phase)));
        const r = (orb.size || 8) * pulse;
        let half = r * (32 / 14);
        const sprite = orb.isDefensive ? goldSprite : cyanSprite;
        let drawX = orb.x, drawY = orb.y;
        if (!orb.target && !orb._pierced && Number.isFinite(orb._saBirthAt) && now < orb._saBirthAt + 280) {
            const p = Math.max(0, Math.min(1, (now - orb._saBirthAt) / 280));
            const ease = p * p * (3 - 2 * p);
            const swirl = gfx.reduced ? 0 : Math.sin(p * Math.PI) * 12;
            drawX = orb._saBirthX + (orb.x - orb._saBirthX) * ease - Math.sin(phase) * swirl;
            drawY = orb._saBirthY + (orb.y - orb._saBirthY) * ease + Math.cos(phase) * swirl;
            half *= gfx.reduced ? 1 : 0.35 + ease * 0.65;
            if (p > 0 && p < 1 && !gfx.reduced) {
                ctx.save(); ctx.strokeStyle = isLibra ? '#ff4a88' : orb.isDefensive ? '#ffc842' : '#65ffd0';
                ctx.globalAlpha = (1 - p) * 0.75 * gfx.bright; ctx.lineWidth = 1.8;
                ctx.beginPath(); ctx.moveTo(orb._saBirthX, orb._saBirthY);
                ctx.quadraticCurveTo(drawX - Math.cos(phase) * 18, drawY - Math.sin(phase) * 18, drawX, drawY); ctx.stroke(); ctx.restore();
            }
        }
        orb._saDrawX = drawX; orb._saDrawY = drawY;
        if ((orb.target || orb._pierced) && !gfx.reduced && orb._saVisualSpeed > 0) {
            const col = isLibra ? 'crimson' : orb.isDefensive ? 'gold' : 'cyan';
            const length = Math.min(100, 25 + orb._saVisualSpeed * 2.1);
            ctx.save(); ctx.translate(drawX, drawY); ctx.rotate(Math.atan2(orb._saVy, orb._saVx));
            ctx.globalAlpha = 0.8 * gfx.bright;
            ctx.drawImage(_saGetStellarKit(col).jet, -length, -r, length, r * 2); ctx.restore();
        }
        ctx.drawImage(sprite, drawX - half, drawY - half, half * 2, half * 2);

        if (orb.isDefensive && !gfx.reduced && gfx.lvl < 2) {
            const gHalf = r * 1.65;
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(now / 700 + i);
            ctx.drawImage(hexGuard, -gHalf, -gHalf, gHalf * 2, gHalf * 2);
            ctx.restore();
        } else if (orb._pierced) {
            const ang = Math.atan2(orb._pvy || 0, orb._pvx || 1);
            const lw = r * 3.8, lh = r * 2.6;
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(ang);
            ctx.drawImage(lanceSprite, -lw * 0.62, -lh / 2, lw, lh);
            ctx.restore();
        } else if (!orb.isDefensive && !gfx.reduced && gfx.lvl === 0) {
            const dotAngle = now / 1200 + phase * 1.7;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.fillRect(
                drawX + Math.cos(dotAngle) * r * 0.72 - 1.2,
                drawY + Math.sin(dotAngle) * r * 0.72 - 1.2,
                2.4, 2.4
            );
        }
    }
}

function _saColHex(col) {
    if (col === 'gold') return '#ffe066';
    if (col === 'crimson') return '#ff3b4e';
    if (col === 'violet') return '#c77dff';
    if (col === 'turquoise') return '#5effc8';
    return '#7fffd4';
}

function _saColGlow(col) {
    if (col === 'gold') return _saGetGlow('gold', 'rgba(255, 248, 210, 0.9)', 'rgba(255, 170, 0, 0.35)');
    if (col === 'crimson') return _saGetGlow('crimson', 'rgba(255, 220, 225, 0.9)', 'rgba(200, 15, 30, 0.38)');
    if (col === 'violet') return _saGetGlow('violet', 'rgba(245, 225, 255, 0.9)', 'rgba(157, 78, 221, 0.38)');
    if (col === 'turquoise') return _saGetGlow('turquoise', 'rgba(225, 255, 245, 0.9)', 'rgba(0, 255, 150, 0.36)');
    return _saGetGlow('cyan', 'rgba(235, 255, 255, 0.92)', 'rgba(0, 212, 255, 0.38)');
}

function _saColRing(col) {
    if (col === 'gold') return _saGetRing('gold', 'rgba(255, 170, 0, 0.65)', '#fff4c2');
    if (col === 'crimson') return _saGetRing('crimson', 'rgba(220, 20, 40, 0.7)', '#ffd0d5');
    if (col === 'violet') return _saGetRing('violet', 'rgba(157, 78, 221, 0.7)', '#f3dcff');
    if (col === 'turquoise') return _saGetRing('turquoise', 'rgba(0, 255, 136, 0.7)', '#dcfff0');
    return _saGetRing('cyan', 'rgba(47, 239, 185, 0.9)', '#b5ffe5');
}

function _saColStar(col) {
    if (col === 'gold') return _saGetStar('gold', 'rgba(255, 210, 80, 0.85)');
    if (col === 'crimson') return _saGetStar('crimson', 'rgba(255, 59, 78, 0.88)');
    if (col === 'violet') return _saGetStar('violet', 'rgba(199, 125, 255, 0.85)');
    if (col === 'turquoise') return _saGetStar('turquoise', 'rgba(80, 255, 180, 0.85)');
    return _saGetStar('cyan', 'rgba(95, 255, 205, 0.95)');
}

function drawSkillAVfx() {
    const now = _saNow();
    const gfx = _saGfx();
    _saDrawStellarEvents(gfx);

    // Finish fading activation title even if all orbs were consumed before 1350ms.
    if (typeof skillAActive !== 'undefined' && !skillAActive && Math.round(now * 10) !== _saLastTitleDrawnFrame) {
        _saDrawTitleFlash(now);
    }

    if (_saBursts.length === 0 && _saArcs.length === 0 && _saCuts.length === 0 && _saSlashes.length === 0) return;

    ctx.save();
    // 1. Additive shock rings, starbursts, and flashes.
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < _saBursts.length; i++) {
        const b = _saBursts[i];
        const t = Math.min(1, b.age / b.dur);
        const ease = _saEaseOutCubic(t);
        const alpha = (1 - t) * gfx.bright;
        if (alpha <= 0.01) continue;

        const ring = _saColRing(b.col);
        const rad = gfx.reduced ? b.r * 0.75 : (b.kind === 'lock' ? b.r * (1.35 - 0.35 * ease) : b.r * (0.25 + 0.85 * ease));
        ctx.globalAlpha = alpha * (b.kind === 'dot' ? 0.6 : 0.88);
        ctx.drawImage(ring, b.x - rad, b.y - rad, rad * 2, rad * 2);

        if (t < 0.55 && !gfx.reduced) {
            const flashAlpha = (1 - t / 0.55) * gfx.bright;
            const star = _saGetStellarKit(_SA_STELLAR_COLORS[b.col] ? b.col : 'cyan').star;
            const starR = b.r * (b.kind === 'activate' ? 1.15 : 0.72) * (0.65 + 0.35 * ease);
            ctx.globalAlpha = flashAlpha * 0.9;
            ctx.drawImage(star, b.x - starR, b.y - starR, starR * 2, starR * 2);
        }

        if (b.kind === 'shatter16' && t < 0.65 && !gfx.reduced) {
            const spokeR = b.r * (0.35 + 0.65 * ease);
            ctx.globalAlpha = (1 - t / 0.65) * 0.85 * gfx.bright;
            ctx.strokeStyle = _saColHex(b.col);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            const count = gfx.lvl === 0 ? 16 : 8;
            for (let s = 0; s < count; s++) {
                const ang = (Math.PI * 2 / count) * s;
                ctx.moveTo(b.x + Math.cos(ang) * spokeR * 0.35, b.y + Math.sin(ang) * spokeR * 0.35);
                ctx.lineTo(b.x + Math.cos(ang) * spokeR, b.y + Math.sin(ang) * spokeR);
            }
            ctx.stroke();
        } else if (b.kind === 'aegis') {
            const hexSprite = _saGetHexGuardSprite();
            const hr = b.r * (0.8 + 0.3 * ease);
            ctx.globalAlpha = alpha * 0.95;
            ctx.drawImage(hexSprite, b.x - hr, b.y - hr, hr * 2, hr * 2);
        }
    }

    // 2. Jagged lightning arcs (activation, orb lock, sacrifice, curse, rift chain).
    ctx.lineCap = 'round';
    if (!gfx.reduced && !gfx.mob && gfx.lvl < 2) for (let i = 0; i < _saArcs.length; i++) {
        const a = _saArcs[i];
        const t = Math.min(1, a.age / a.dur);
        const alpha = (1 - t * t) * gfx.bright;
        if (alpha <= 0.02) continue;

        const segs = a.offsets.length + 1;
        ctx.beginPath();
        ctx.moveTo(a.x1, a.y1);
        const dx = a.x2 - a.x1, dy = a.y2 - a.y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        for (let s = 1; s < segs; s++) {
            const f = s / segs;
            const off = a.offsets[s - 1];
            ctx.lineTo(a.x1 + dx * f + nx * off, a.y1 + dy * f + ny * off);
        }
        ctx.lineTo(a.x2, a.y2);

        ctx.globalAlpha = alpha * 0.45;
        ctx.strokeStyle = _saColHex(a.col);
        ctx.lineWidth = 2.8 * (1 - t * 0.4);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6 * (1 - t * 0.3);
        ctx.stroke();
    }

    // 3. Slash flashes (true damage cleave, pierce cone, shard spark, blood arrow pierce).
    if (!gfx.reduced && !gfx.mob && gfx.lvl < 2) for (let i = 0; i < _saSlashes.length; i++) {
        const s = _saSlashes[i];
        const t = Math.min(1, s.age / s.dur);
        const ease = _saEaseOutQuad(t);
        const alpha = (1 - t) * gfx.bright;
        if (alpha <= 0.02) continue;

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);

        if (s.kind === 'truedmg') {
            const len = s.len * (0.6 + 0.5 * ease);
            ctx.globalAlpha = alpha * 0.9;
            ctx.strokeStyle = _saColHex(s.col);
            ctx.lineWidth = 5 * (1 - t);
            ctx.beginPath();
            ctx.moveTo(-len, 0); ctx.lineTo(len, 0);
            ctx.moveTo(0, -len * 0.85); ctx.lineTo(0, len * 0.85);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2 * (1 - t);
            ctx.stroke();
        } else if (s.kind === 'pierceCone') {
            const spr = _saGetLanceSprite(s.col === 'crimson');
            const sc = 0.7 + 0.75 * ease;
            ctx.globalAlpha = alpha * 0.85;
            ctx.drawImage(spr, -20 * sc, -22 * sc, 64 * sc, 44 * sc);
        } else {
            const len = s.len * (0.5 + 0.6 * ease);
            ctx.globalAlpha = alpha * 0.85;
            ctx.strokeStyle = _saColHex(s.col);
            ctx.lineWidth = (s.kind === 'shard' ? 2.4 : 4.2) * (1 - t);
            ctx.beginPath();
            ctx.moveTo(-len, 0); ctx.lineTo(len, 0);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.4 * (1 - t);
            ctx.stroke();
        }
        ctx.restore();
    }

    // 4. Marchosias sword orb-cleave halves.
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < _saCuts.length; i++) {
        const c = _saCuts[i];
        const t = Math.min(1, c.age / c.dur);
        const ease = _saEaseOutCubic(t);
        const alpha = (1 - t) * gfx.bright;
        if (alpha <= 0.02) continue;

        const sep = gfx.reduced ? 4 : 4 + 14 * ease;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angle);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = c.isLibra ? '#ff3b4e' : (c.isDefensive ? '#ffe066' : '#7df9ff');
        ctx.beginPath(); ctx.arc(0, -sep, 7 * (1 - t * 0.4), Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(0, sep, 7 * (1 - t * 0.4), 0, Math.PI); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-7, -sep - 1, 14, 1.4);
        ctx.fillRect(-7, sep - 0.5, 14, 1.4);
        ctx.restore();
    }
    ctx.restore();
}

// Per-enemy overlays drawn after enemies: rift slow shackles, attacker curse rings, and active Blood Arrow target locks.
function drawSkillAEntityOverlays() {
    const now = _saNow();
    const gfx = _saGfx();
    const isLibra = typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo');

    if (typeof enemies !== 'undefined' && enemies.length > 0) {
        ctx.save();
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e || e.hp <= 0 || e._stealthed) continue;
            if (e.type && (e.type.startsWith('enemy_bullet') || e.type === 'abyssal_chain' || e.type === 'veilshroud_echo')) continue;

            const r = Math.max(14, (e.size || 24) * 0.56);

            if (e._inDimensionalRift || e._riftSlow) {
                const rot = now / 900;
                ctx.strokeStyle = isLibra ? 'rgba(255, 59, 78, 0.72)' : 'rgba(180, 110, 255, 0.72)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                for (let k = 0; k < 3; k++) {
                    const a0 = rot + (Math.PI * 2 / 3) * k;
                    ctx.moveTo(e.x + Math.cos(a0) * r, e.y + Math.sin(a0) * r);
                    ctx.arc(e.x, e.y, r, a0, a0 + 1.15);
                }
                ctx.stroke();
            }

            if ((e._saCurseUntil || 0) > now) {
                const rem = Math.min(1, (e._saCurseUntil - now) / 300);
                const rot = -now / 650;
                ctx.strokeStyle = `rgba(255, 200, 70, ${(0.78 * rem).toFixed(2)})`;
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(e.x, e.y, r + 5, 0, Math.PI * 2);
                ctx.stroke();
                if (!gfx.reduced) {
                    ctx.strokeStyle = `rgba(180, 90, 255, ${(0.85 * rem).toFixed(2)})`;
                    ctx.beginPath();
                    for (let k = 0; k < 4; k++) {
                        const a = rot + (Math.PI / 2) * k;
                        ctx.moveTo(e.x + Math.cos(a) * (r + 2), e.y + Math.sin(a) * (r + 2));
                        ctx.lineTo(e.x + Math.cos(a) * (r + 9), e.y + Math.sin(a) * (r + 9));
                    }
                    ctx.stroke();
                }
            }
        }
        ctx.restore();
    }

    // Active target locks for Blood Arrows currently winding up or in flight.
    if (window._solArrows && window._solArrows.length > 0) {
        const pulse = gfx.reduced ? 0.8 : (0.65 + 0.35 * Math.sin(now / 150));
        ctx.save();
        for (let i = 0; i < window._solArrows.length; i++) {
            const a = window._solArrows[i];
            if ((a.state !== 'windup' && a.state !== 'flying') || !a.target || a.target.hp <= 0 || a.target._stealthed) continue;
            const e = a.target;
            const rad = (e.size || 24) / 2 + (a.isPrimary ? 12 : 8);
            ctx.strokeStyle = a.isPrimary
                ? `rgba(255, 59, 78, ${(0.75 * pulse).toFixed(2)})`
                : `rgba(200, 20, 35, ${(0.55 * pulse).toFixed(2)})`;
            ctx.lineWidth = a.isPrimary ? 2.2 : 1.5;
            ctx.beginPath();
            ctx.arc(e.x, e.y, rad, 0, Math.PI * 2);
            ctx.stroke();

            if (a.isPrimary) {
                const rot = now / 500;
                ctx.strokeStyle = 'rgba(255, 220, 220, 0.85)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                for (let k = 0; k < 4; k++) {
                    const ang = rot + (Math.PI / 2) * k;
                    ctx.moveTo(e.x + Math.cos(ang) * (rad - 4), e.y + Math.sin(ang) * (rad - 4));
                    ctx.lineTo(e.x + Math.cos(ang) * (rad + 6), e.y + Math.sin(ang) * (rad + 6));
                }
                ctx.stroke();
            }
        }
        ctx.restore();
    }
}

// Blood Arrow (Libra buff 1): Sol Arrow windup + flight visuals - Dark
// Fantasy ink-wash redesign (charge mist -> faceted body + commissioned art
// overlay -> blood-flower impact bloom). Trail/impact particles are spawned
// in js/skills/sigil-libra.js's updateSolArrows() and drawn separately below
// by drawSolArrowParticles()/drawSolArrowLilies() - this function only
// draws the arrow body itself.
function drawSolArrows() {
    if (!window._solArrows || window._solArrows.length === 0) return;
    const now = _saNow();
    const gfx = typeof _solArrowGfxTier === 'function' ? _solArrowGfxTier() : { shadowMul: 1, trailMul: 1, petalMul: 1, mistChance: 1 };
    const saGfx = _saGfx();
    const arrowGlow = _saGetArrowGlowSprite();
    let windupDrawn = false;

    for (const arrow of window._solArrows) {
        if (arrow.state === 'windup') {
            if (arrow._saWindupGeneration !== arrow.windupStart) {
                arrow._saWindupGeneration = arrow.windupStart;
                arrow._saWindupAt = now - Math.max(0, Math.min(arrow.windupDuration, performance.now() - arrow.windupStart));
            }
            const t = Math.max(0, Math.min(1, (now - arrow._saWindupAt) / arrow.windupDuration));
            if (arrow.isPrimary && !windupDrawn) {
                windupDrawn = true;
                const ease = _saEaseOutCubic(t);
                const aim = (arrow.target && Number.isFinite(arrow.target.x))
                    ? Math.atan2(arrow.target.y - player.y, arrow.target.x - player.x)
                    : -Math.PI / 2;

                ctx.save();
                ctx.translate(player.x, player.y);

                // Contracting ink-blood charge ring around the ship.
                const ringR = 54 * (1 - 0.55 * ease);
                ctx.strokeStyle = `rgba(255, 59, 78, ${(0.25 + 0.65 * ease).toFixed(2)})`;
                ctx.lineWidth = 2.2;
                ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();

                // Directional crimson ink-bow arc aimed at the primary target.
                ctx.rotate(aim);
                ctx.strokeStyle = `rgba(255, 40, 55, ${(0.45 + 0.5 * ease).toFixed(2)})`;
                ctx.lineWidth = 2.5;
                ctx.beginPath(); ctx.arc(0, 0, 28, -0.95, 0.95); ctx.stroke();
                ctx.strokeStyle = 'rgba(255, 220, 220, 0.8)';
                ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(36 * ease + 12, 0); ctx.stroke();

                if (saGfx.glow) {
                    const gSpr = _saGetGlow('crimson', 'rgba(255, 210, 215, 0.85)', 'rgba(200, 10, 25, 0.35)');
                    const gr = 24 + 28 * ease;
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = 0.45 * ease;
                    ctx.drawImage(gSpr, -gr, -gr, gr * 2, gr * 2);
                }
                ctx.restore();
            }
            continue;
        }

        if (arrow.state === 'flying') {
            const cfg = typeof SOL_ARROW_CFG !== 'undefined'
                ? (arrow.isPrimary ? SOL_ARROW_CFG.primary : SOL_ARROW_CFG.secondary)
                : { vecScale: arrow.isPrimary ? 2.8 : 1.5, color: 'rgba(220, 10, 20, 0.95)', inkColor: 'rgba(5, 0, 5, 0.9)', glint: 'rgba(255, 200, 150, 1.0)' };
            const angle = Math.atan2(arrow.vy, arrow.vx);
            ctx.save();
            ctx.translate(arrow.x, arrow.y);
            ctx.rotate(angle);
            ctx.scale(cfg.vecScale, cfg.vecScale);

            if (saGfx.glow && gfx.shadowMul > 0) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = 0.6 * gfx.shadowMul;
                ctx.drawImage(arrowGlow, -48, -32, 96, 64);
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = 1;
            }

            const wob = arrow.bloodPhase || 0;
            const wA = saGfx.reduced ? 0 : (arrow.isPrimary ? 6 : 3.5);
            const w1 = wA ? Math.sin(now / 65 + wob) * wA : 0;
            const w2 = wA ? Math.sin(now / 90 + wob + 2.4) * wA * 0.8 : 0;
            const w3 = wA ? Math.cos(now / 55 + wob + 1.1) * wA * 0.6 : 0;
            const w4 = wA ? Math.sin(now / 110 + wob + 4.0) * wA * 0.7 : 0;

            if (arrow.isPrimary) {
                ctx.beginPath();
                ctx.moveTo(38 + w3 * 0.3, 0);
                ctx.bezierCurveTo(15, -10 - w3, -5, -25 - w1 * 0.6, -28 - w1 * 0.3, -40 - w1);
                ctx.quadraticCurveTo(-15 + w4 * 0.4, -12, -15, 0);
                ctx.quadraticCurveTo(-15 + w4 * 0.4, 12, -28 - w2 * 0.3, 40 + w2);
                ctx.bezierCurveTo(-5, 25 + w2 * 0.6, 15, 10 + w3, 38 + w3 * 0.3, 0);
            } else {
                ctx.beginPath();
                ctx.moveTo(28 + w3 * 0.2, 0);
                ctx.quadraticCurveTo(8, -8 - w3 * 0.6, -20 - w1 * 0.3, -22 - w1);
                ctx.lineTo(-10, 0);
                ctx.lineTo(-20 - w2 * 0.3, 22 + w2);
                ctx.quadraticCurveTo(8, 8 + w3 * 0.6, 28 + w3 * 0.2, 0);
            }

            ctx.fillStyle = cfg.color;
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(-15, -3); ctx.lineTo(18, 0); ctx.lineTo(-15, 3);
            ctx.fillStyle = cfg.inkColor;
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(-5, -4);
            ctx.quadraticCurveTo(15, -5, 25, -1);
            ctx.strokeStyle = cfg.glint;
            ctx.lineWidth = 1.8;
            ctx.globalCompositeOperation = 'lighter';
            ctx.stroke();
            ctx.globalCompositeOperation = 'source-over';

            const img = arrow.isPrimary ? _solArrowPrimaryImg : _solArrowSecondaryImg;
            if (img.complete && img.naturalWidth) {
                const headLen = arrow.isPrimary ? 42 : 30;
                const drawLen = arrow.isPrimary ? 100 : 68;
                const drawW = drawLen * (img.naturalHeight / img.naturalWidth);
                ctx.drawImage(img, headLen - drawLen, -drawW / 2, drawLen, drawW);
            }

            ctx.restore();
        }
    }
}

// Blood Arrow trail/charge particles drawn via cached glow sprites (zero per-particle gradient allocs).
function drawSolArrowParticles() {
    const arr = window._solArrowParticles;
    if (!arr || arr.length === 0) return;
    const redGlow = _saGetGlow('crimson_soft', 'rgba(220, 10, 20, 0.85)', 'rgba(180, 0, 10, 0.25)');
    const flashGlow = _saGetGlow('crimson_flash', 'rgba(255, 210, 210, 0.95)', 'rgba(255, 45, 55, 0.45)');
    const inkGlow = _saGetGlow('ink_soft', 'rgba(18, 0, 6, 0.82)', 'rgba(12, 0, 4, 0.22)');

    ctx.save();
    for (let i = 0; i < arr.length; i++) {
        const p = arr[i];
        const progress = p.life / p.maxLife;
        const alpha = Math.max(0, 1 - Math.pow(progress, 1.2));
        if (alpha <= 0.01) continue;

        if (p.type === 'flash') {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha * 0.45;
            ctx.drawImage(flashGlow, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
            ctx.globalCompositeOperation = 'source-over';
        } else if (p.type === 'mist' || p.type === 'charge_mist') {
            const spr = p.type === 'charge_mist' ? redGlow : (p.color && p.color.indexOf('220') !== -1 ? redGlow : inkGlow);
            if (p.type === 'charge_mist') ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha * 0.55;
            ctx.drawImage(spr, p.x - p.scale, p.y - p.scale, p.scale * 2, p.scale * 2);
            if (p.type === 'charge_mist') ctx.globalCompositeOperation = 'source-over';
        } else if (p.type === 'droplet') {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.scale, 0, Math.PI * 2); ctx.fill();
        } else if (p.type === 'tendril') {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            const length = p.scale * 7 * (1 - progress);
            ctx.ellipse(0, 0, length, p.scale * 0.4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else if (p.type === 'shard') {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle || 0);
            ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.ellipse(0, 0, p.scale * 1.6, p.scale * 0.85, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.25)';
            ctx.beginPath(); ctx.ellipse(-p.scale * 0.3, -p.scale * 0.2, p.scale * 0.5, p.scale * 0.25, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
    }
    ctx.restore();
}

// Libra Thunder Orb on-hit blood pool: uses cached ink-wash pool sprites (zero per-splat gradients).
function drawBloodPoolSplats() {
    const arr = window._bloodPoolSplats;
    if (!arr || arr.length === 0) return;
    const gfx = _saGfx();
    ctx.save();
    for (let i = 0; i < arr.length; i++) {
        const s = arr[i];
        const t = s.life / s.maxLife;
        const growT = Math.min(1, s.life / (s.maxLife * 0.15));
        const scale = _saEaseOutCubic(growT);
        const fadeStart = 0.55;
        const alpha = t > fadeStart ? Math.max(0, 1 - (t - fadeStart) / (1 - fadeStart)) : 1;
        if (scale <= 0 || alpha <= 0) continue;

        if (s._variant === undefined) s._variant = (Math.floor((s.x + s.y) * 0.13) & 3);
        const spr = _saGetBloodPoolSprite(s._variant);
        const rad = 32 * scale;
        ctx.globalAlpha = alpha;
        ctx.drawImage(spr, s.x - rad, s.y - rad, rad * 2, rad * 2);

        if (t < 0.22 && !gfx.reduced) {
            const ringSpr = _saColRing('crimson');
            const rr = 28 * (0.4 + 0.9 * (t / 0.22));
            ctx.globalAlpha = alpha * (1 - t / 0.22) * 0.8;
            ctx.drawImage(ringSpr, s.x - rr, s.y - rr, rr * 2, rr * 2);
        }

        if (gfx.lvl < 2 && s.droplets) {
            ctx.globalAlpha = alpha * 0.85;
            ctx.fillStyle = 'rgba(130, 5, 14, 0.85)';
            for (let d = 0; d < s.droplets.length; d++) {
                const dp = s.droplets[d];
                ctx.beginPath();
                ctx.arc(s.x + dp.x * scale, s.y + dp.y * scale, dp.r * scale, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
    ctx.restore();
}

// Blood Arrow impact bloom: red spider lily (higanbana) with cached glow backdrop (no shadowBlur).
function drawSolArrowLilies() {
    const arr = window._solArrowLilies;
    if (!arr || arr.length === 0) return;
    const gfx = typeof _solArrowGfxTier === 'function' ? _solArrowGfxTier() : { shadowMul: 1 };
    const saGfx = _saGfx();
    const bloomGlow = _saGetGlow('crimson', 'rgba(255, 220, 220, 0.8)', 'rgba(220, 15, 25, 0.45)');
    const shockRing = _saColRing('crimson');

    for (const lily of arr) {
        if (lily.life >= lily.maxLife) continue;
        const fadeStart = lily.maxLife - 50;
        let alpha = 1.0;
        if (lily.life > fadeStart) alpha = Math.max(0, 1 - (lily.life - fadeStart) / 50);

        ctx.save();
        ctx.translate(lily.x, lily.y);
        ctx.scale(lily.cfg.vecScale, lily.cfg.vecScale);
        ctx.globalAlpha = alpha;

        if (lily.life < 14 && !saGfx.reduced) {
            const st = lily.life / 14;
            const sr = (lily.isPrimary ? 48 : 30) * (0.3 + 0.9 * _saEaseOutCubic(st));
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha * (1 - st) * 0.9;
            ctx.drawImage(shockRing, -sr, -sr, sr * 2, sr * 2);
            ctx.restore();
        }

        if (saGfx.glow && gfx.shadowMul > 0) {
            ctx.save();
            ctx.globalAlpha = alpha * 0.4 * gfx.shadowMul;
            ctx.drawImage(bloomGlow, -42, -42, 84, 84);
            ctx.restore();
        }

        for (const p of lily.petals) {
            if (lily.life < p.delay) continue;
            const pt = Math.min(1, (lily.life - p.delay) / 45);
            const progress = 1 - Math.pow(1 - pt, 3);
            ctx.save();
            ctx.rotate(p.angle);
            const currentLen = p.length * progress;
            const ex = currentLen * 0.85;
            const ey = p.curl * 65 * progress;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(currentLen * 0.4, p.curl * 15 * progress, currentLen * 0.8, p.curl * 40 * progress, ex, ey);
            ctx.strokeStyle = 'rgba(210, 10, 20, 0.95)';
            ctx.lineWidth = 3.0;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(currentLen * 0.3, p.curl * 20 * progress, currentLen * 0.7, p.curl * 45 * progress, ex * 0.9, ey * 1.05);
            ctx.strokeStyle = 'rgba(255, 60, 60, 0.7)';
            ctx.lineWidth = 1.0;
            ctx.stroke();
            ctx.restore();
        }

        for (const s of lily.stamens) {
            if (lily.life < s.delay) continue;
            const st = Math.min(1, (lily.life - s.delay) / 45);
            const sprogress = 1 - Math.pow(1 - st, 3);
            ctx.save();
            ctx.rotate(s.angle);
            const currentLen = s.length * sprogress;
            const ex = currentLen;
            const ey = s.curl * 45 * sprogress;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(currentLen * 0.3, s.curl * 5 * sprogress, currentLen * 0.7, s.curl * 25 * sprogress, ex, ey);
            ctx.strokeStyle = 'rgba(255, 120, 120, 0.5)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 210, 100, 0.95)';
            ctx.fill();
            ctx.restore();
        }

        const coreGlow = Math.max(0, 1 - lily.life / 60) * 25;
        if (coreGlow > 0) {
            ctx.beginPath(); ctx.arc(0, 0, coreGlow, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 230, 230, 0.8)'; ctx.fill();
        }

        ctx.restore();
    }
}

// Center-screen prompt while a Blood Arrow (Libra) charge is banked and ready.
function _drawBloodArrowReadyPrompt() {
    const stacks = window._bloodArrowStacks || 0;
    if (stacks === 0) return;
    const now = _saNow();
    const pulse = _saGfx().reduced ? 0.85 : 0.7 + 0.3 * Math.sin(now / 320);
    const cx = canvas.width / 2, cy = canvas.height * 0.5;
    const vi = window._lang === 'vi';
    const label = vi ? `HUYẾT TIỄN SẴN SÀNG x${stacks}` : `BLOOD ARROW READY x${stacks}`;
    const sub = vi ? 'A (cần mục tiêu): bắn' : 'A (needs a target): fire';

    _beginScreenHud(cx, cy);
    ctx.save();
    ctx.font = 'bold 13px "Courier New", Consolas, monospace';
    const labelW = ctx.measureText(label).width;
    const boxW = Math.max(labelW, 160) + 40, boxH = 40;

    ctx.fillStyle = 'rgba(20,4,4,0.65)';
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8); ctx.fill(); }
    else ctx.fillRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);

    // Double stroke replaces shadowBlur for crisp GPU-cheap neon framing.
    ctx.strokeStyle = `rgba(200,0,0,${(0.22 + 0.18 * pulse).toFixed(2)})`;
    ctx.lineWidth = 4.5;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8); ctx.stroke(); }
    else ctx.strokeRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);

    ctx.strokeStyle = `rgba(235,35,45,${(0.55 + 0.4 * pulse).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8); ctx.stroke(); }
    else ctx.strokeRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(255,255,255,${(0.75 + 0.25 * pulse).toFixed(2)})`;
    ctx.fillText(label, cx, cy - 8);
    ctx.font = '10px "Courier New", Consolas, monospace';
    ctx.fillStyle = 'rgba(255,180,180,0.75)';
    ctx.fillText(sub, cx, cy + 10);
    ctx.restore();
    _endScreenHud();
}

// While a Blood Arrow stack is banked, ring-mark every valid target.
function _drawBloodArrowTargetRings() {
    if ((window._bloodArrowStacks || 0) === 0) return;
    if (typeof _solArrowValidTargets !== 'function') return;
    if (!enemies.length) return;
    const now = _saNow();
    const gfx = _saGfx();
    const pulse = gfx.reduced ? 0.8 : (0.6 + 0.4 * (0.5 + 0.5 * Math.sin(now / 260)));

    ctx.save();
    for (let ei = 0; ei < enemies.length; ei++) {
        const e = enemies[ei];
        if (e.type.startsWith('enemy_bullet') || e.type === 'abyssal_chain' || e.type === 'veilshroud_echo' || e.inCoronation || e.hp <= 0 || e._markedForDeath || e.type === 'thaelis_cocoon') continue;
        const rad = e.size / 2 + 10 + pulse * 3;
        if (gfx.glow) {
            ctx.strokeStyle = `rgba(220, 10, 20, ${(0.22 * pulse).toFixed(2)})`;
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(e.x, e.y, rad, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.strokeStyle = `rgba(220, 20, 35, ${(0.5 + 0.35 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(e.x, e.y, rad, 0, Math.PI * 2);
        ctx.stroke();

        if (!gfx.mob && gfx.lvl < 1 && !gfx.reduced) {
            ctx.strokeStyle = `rgba(140, 0, 5, ${(0.5 + 0.3 * pulse).toFixed(2)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2 + now / 900;
                const tx = e.x + Math.cos(a) * rad, ty = e.y + Math.sin(a) * rad;
                ctx.moveTo(tx, ty);
                ctx.lineTo(tx + Math.cos(a) * 4, ty + Math.sin(a) * 4 + 2);
            }
            ctx.stroke();
        }
    }
    ctx.restore();
}

// Cancer's Riptide Surge charge vignette: layered ocean swells sweeping left
// to right across the top of the screen (a traveling sine wave, `sin(kx -
// wt)`, moves in +x as time passes), with foam-highlight dots riding the
// crest of the frontmost layer. Clipped to a fixed band so the swell never
// paints over the HUD below it.
function _drawTideWaveVignette(rgb, tierMul) {
    const [r, g, b] = rgb;
    const now = performance.now();
    const layers = tierMul >= 1 ? 3 : 2;
    const bandH = 130;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, bandH);
    ctx.clip();

    for (let i = 0; i < layers; i++) {
        const depth = i / layers; // 0 = nearest/frontmost swell, closer to 1 = further back
        const baseY = 18 + depth * 34;
        const amp = (16 - depth * 6) * tierMul;
        const wavelen = 140 + depth * 60;
        const speed = 0.0016 + depth * 0.0007;
        const phase = now * speed;
        const alpha = 0.5 - depth * 0.14;

        ctx.beginPath();
        ctx.moveTo(-10, baseY);
        for (let x = -10; x <= canvas.width + 10; x += 8) {
            ctx.lineTo(x, baseY + Math.sin(x / wavelen - phase) * amp);
        }
        ctx.lineTo(canvas.width + 10, 0);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, 0, 0, baseY + amp);
        grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},${alpha})`);
        ctx.fillStyle = grad;
        ctx.fill();

        if (i === 0) {
            const dotSpacing = 46;
            const scrollX = (now * speed * wavelen) % dotSpacing;
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            for (let x = scrollX - dotSpacing; x <= canvas.width + dotSpacing; x += dotSpacing) {
                const y = baseY + Math.sin(x / wavelen - phase) * amp;
                ctx.beginPath();
                ctx.arc(x, y, 2.4 * tierMul, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
    ctx.restore();
}

// Great Sage's Kim Co circlet: a detailed ornate golden band arcing across
// the top of the screen.
function _drawKimCoRing(rgb, tierMul) {
    const now = performance.now();
    const [r, g, b] = rgb;
    const pulse = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(now / 500));
    const cx = canvas.width / 2;
    const y0 = 18, dip = 62;
    const halfW = canvas.width * 0.32;
    const arcPoint = (tt) => ({ x: cx + tt * halfW, y: y0 + (1 - tt * tt) * (dip - y0) });

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
        const p = arcPoint(-1 + (i / 24) * 2);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = `rgba(${Math.round(r * 0.5)},${Math.round(g * 0.5)},${Math.round(b * 0.4)},${0.7 * pulse})`;
    ctx.lineWidth = 7 * tierMul;
    ctx.lineCap = 'round';
    if (tierMul >= 1) { ctx.shadowColor = `rgba(${r},${g},${b},0.8)`; ctx.shadowBlur = 14 * pulse; }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
        const p = arcPoint(-1 + (i / 24) * 2);
        if (i === 0) ctx.moveTo(p.x, p.y - 2); else ctx.lineTo(p.x, p.y - 2);
    }
    ctx.strokeStyle = `rgba(${Math.min(255, r + 50)},${Math.min(255, g + 60)},${Math.min(255, b + 80)},${0.85 * pulse})`;
    ctx.lineWidth = 2 * tierMul;
    ctx.stroke();

    [-0.85, -0.42, 0, 0.42, 0.85].forEach((tt, i) => {
        const p = arcPoint(tt);
        const rad = (i === 2 ? 6 : 3.6) * tierMul;
        const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
        g2.addColorStop(0, `rgba(255,255,255,${0.95 * pulse})`);
        g2.addColorStop(0.4, `rgba(${Math.min(255, r + 30)},${Math.min(255, g + 20)},${b},${0.9 * pulse})`);
        g2.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();
    });

    [-1, 1].forEach((side) => {
        const p = arcPoint(side * 0.98);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(p.x + side * 10, p.y - 14, p.x + side * 2, p.y - 22);
        ctx.strokeStyle = `rgba(${r},${g},${b},${0.75 * pulse})`;
        ctx.lineWidth = 3 * tierMul;
        ctx.lineCap = 'round';
        ctx.stroke();
    });
    ctx.restore();
}

// Shared "charging" screen-edge vignette (used by Blood Arrow, Great Sage, Cancer).
function _updateDrawChargeVignette(state, active, rgb, style) {
    style = style || 'blood';
    const gfxLvl = window._gfxLevel || 0;
    state.streaks = state.streaks || [];
    if (gfxLvl >= 2) { state.streaks.length = 0; state.wasActive = active; return; }

    if (style === 'foam') {
        // Riptide Surge reads as a traveling ocean swell sweeping left to
        // right, not something dripping down - no lingering fall to let
        // play out, so it's simply gone the instant charging stops rather
        // than sharing the streak-based fall-clear below.
        state.wasActive = active;
        if (!active) return;
        _drawTideWaveVignette(rgb, gfxLvl === 1 ? 0.75 : 1.0);
        return;
    }

    // The instant charging stops, clear immediately instead of a lingering
    // natural fall - reads as "the effect resolved", not "still bleeding".
    if (state.wasActive && !active) state.streaks.length = 0;
    state.wasActive = active;

    const streaks = state.streaks;
    const now = style === 'blood' ? _saNow() : performance.now();
    const drift = style === 'blood' ? (state._drawAt === undefined ? 0 : Math.max(0, Math.min(2, (now - state._drawAt) / 16.67))) : 1;
    state._drawAt = now;
    const random = style === 'blood' ? _saRandom : Math.random;
    const tierMul = gfxLvl === 1 ? 0.75 : 1.0;
    const maxStreaks = Math.round(14 * tierMul);

    if (active) {
        while (streaks.length < maxStreaks) {
            streaks.push({
                x: random() * canvas.width, y: 0, len: 0,
                maxLen: (70 + random() * 110) * tierMul,
                speed: 1.3 + random() * 1.6,
                sway: random() * Math.PI * 2,
                width: (2.5 + random() * 3) * tierMul,
            });
        }
    }
    for (let i = streaks.length - 1; i >= 0; i--) {
        const s = streaks[i];
        s.y += s.speed * drift;
        if (active) s.len = Math.min(s.maxLen, s.len + s.speed * 1.5 * drift);
        if (s.y - s.len > canvas.height * 0.45) streaks.splice(i, 1);
    }
    if (streaks.length === 0) return;

    const [r, g, b] = rgb;
    const rl = Math.min(255, r + 40), gl = Math.min(255, g + 40), bl = Math.min(255, b + 40);
    ctx.save();
    if (active) {
        // Spark flickers unevenly frame to frame (unstable crackling energy);
        // blood/foam pulse on a smooth sine (a heartbeat throb, a swelling tide).
        const glowA = style === 'spark'
            ? 0.4 + random() * 0.25
            : 0.42 + 0.2 * (0.5 + 0.5 * Math.sin(now / 200));
        const grad = ctx.createLinearGradient(0, 0, 0, 220);
        grad.addColorStop(0, `rgba(${r},${g},${b},${glowA})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, 220);
    }
    // Great Sage's Kim Cô circlet: a steady ornate glow above the erratic
    // lightning streaks, drawn once per frame (not once per streak).
    if (active && style === 'spark') _drawKimCoRing(rgb, tierMul);
    for (const s of streaks) {
        const topY = Math.max(0, s.y - s.len);

        if (style === 'spark') {
            // Jagged lightning-crack streak with a small star-flare tip -
            // re-jittered live every frame for a genuinely unstable, crackling
            // feel (unlike blood/foam's smooth sway).
            ctx.strokeStyle = `rgba(${r},${g},${b},0.85)`;
            ctx.lineWidth = Math.max(1, s.width * 0.6);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(s.x, topY);
            const segs = 3, span = s.y - topY;
            for (let i = 1; i < segs; i++) {
                const t = i / segs;
                ctx.lineTo(s.x + (random() - 0.5) * s.width * 2.2, topY + span * t);
            }
            ctx.lineTo(s.x, s.y);
            ctx.stroke();
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(${rl},${gl},${bl},0.9)`;
            ctx.lineWidth = 1.4;
            const flare = s.width * 1.3;
            for (let a = 0; a < 4; a++) {
                const ang = (Math.PI / 4) + a * (Math.PI / 2) + now / 250;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(ang) * flare, Math.sin(ang) * flare);
                ctx.stroke();
            }
            ctx.restore();
        } else {
            // Blood: straight, tightly-shivering drip with a single round tip.
            const swayX = Math.sin(now / 400 + s.sway) * 3;
            ctx.strokeStyle = `rgba(${r},${g},${b},0.8)`;
            ctx.lineWidth = s.width;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(s.x, topY);
            ctx.lineTo(s.x + swayX, s.y);
            ctx.stroke();
            ctx.fillStyle = `rgba(${rl},${gl},${bl},0.9)`;
            ctx.beginPath();
            ctx.arc(s.x + swayX, s.y, s.width * 0.95, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

// Blood Arrow (Libra)'s own charge vignette.
window._bloodDripState = window._bloodDripState || { streaks: [], wasActive: false };
const _saBloodDripRgb = [180, 0, 10];

function _drawBloodArrowChargeVignette() {
    const arrows = window._solArrows;
    let charging = false;
    if (arrows) for (let i = 0; i < arrows.length; i++) {
        if (arrows[i].state === 'windup' || (arrows[i].isPrimary && arrows[i].state === 'flying')) { charging = true; break; }
    }
    _updateDrawChargeVignette(window._bloodDripState, charging, _saBloodDripRgb, 'blood');
}
