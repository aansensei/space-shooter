// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Draws Taurus: the four heroes, Chain Strike, the charge meter and the stellar bull. Reads window._taurusView and the squad, never writes them.

const TAURUS_FX_SHARDS = 220;
const TAURUS_FX_RINGS = 20;
const TAURUS_FX_CUTS = 24;
const TAURUS_FX_ROLES = ['Tank', 'Support', 'Marksman', 'Mage'];
const TAURUS_FX_ROLE = { Tank: '#3b82f6', Support: '#22c55e', Marksman: '#f59e0b', Mage: '#a855f7' };
const TAURUS_FX_GOLD = '#ffd36a';
const TAURUS_FX_IVORY = '#fff6dc';
const TAURUS_FX_EYE = '#ff6a2a';
const TAURUS_FX_INK = '#0a0f22';
const TAURUS_FX_HERO_PX = 3;
const TAURUS_FX_BULL_PX = 1.5;
const TAURUS_FX_BULL_UNITS = 520;
const TAURUS_FX_STRIDE = 150;
const TAURUS_FX_NECK_Y = -108;

// Taurus: the V of the face with Aldebaran in it, two long horns, then the back
const _TAURUS_STARS = [
    [0, 0], [-15, -14], [-27, -29], [16, -17], [30, -32], [-66, -86], [74, -80],
    [-34, 34], [30, 40], [-52, 78], [48, 84],
];
const _TAURUS_EDGES = [[0, 1], [1, 2], [0, 3], [3, 4], [2, 5], [4, 6], [0, 7], [0, 8], [7, 9], [8, 10]];
const _TAURUS_ALDEBARAN = 3;

const _taurusFx = { ready: false, s: {}, shards: [], rings: [], cuts: [], hoof: 0 };
for (let i = 0; i < TAURUS_FX_SHARDS; i++) _taurusFx.shards.push({ life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, rot: 0, spin: 0, s: 6, skew: 0, quad: false, c: TAURUS_FX_GOLD });
for (let i = 0; i < TAURUS_FX_RINGS; i++) _taurusFx.rings.push({ life: 0, max: 1, x: 0, y: 0, from: 0, to: 0, w: 2, c: TAURUS_FX_GOLD });
for (let i = 0; i < TAURUS_FX_CUTS; i++) _taurusFx.cuts.push({ life: 0, max: 1, x: 0, y: 0, a: 0, len: 0, w: 0 });

const _taurusClamp = t => Math.max(0, Math.min(1, t));
const _taurusOut = t => 1 - Math.pow(1 - _taurusClamp(t), 3);
const _taurusInOut = t => { t = _taurusClamp(t); return t * t * (3 - 2 * t); };

// Baking: every glow, gradient and texture is painted once, at the pick

function _taurusCanvas(w, h, px) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * px); c.height = Math.ceil(h * px);
    const g = c.getContext('2d');
    g.scale(px, px); g.translate(w / 2, h / 2);
    g.lineJoin = g.lineCap = 'round';
    c.w = w; c.h = h;
    return [c, g];
}

function _taurusRand(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

function _taurusLin(g, x0, y0, x1, y1, ...stops) {
    const l = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((c, i) => l.addColorStop(i / (stops.length - 1), c));
    return l;
}

function _taurusRad(g, x, y, r, ...stops) {
    const l = g.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach((c, i) => l.addColorStop(i / (stops.length - 1), c));
    return l;
}

// Ink outline first, fill on top: the heroes stay readable over any nebula
function _taurusInk(g, d, fill, ink = 2.4) {
    const p = new Path2D(d);
    if (ink) { g.strokeStyle = TAURUS_FX_INK; g.lineWidth = ink; g.stroke(p); }
    g.fillStyle = fill; g.fill(p);
    return p;
}

function _taurusLine(g, d, color, w) {
    g.strokeStyle = color; g.lineWidth = w; g.stroke(new Path2D(d));
}

// A stroke with a painted glow, no shadowBlur
function _taurusGlowLine(g, d, color, w, core = TAURUS_FX_IVORY) {
    const p = new Path2D(d), a = g.globalAlpha;
    g.strokeStyle = color;
    for (let i = 4; i > 0; i--) { g.globalAlpha = a * 0.13; g.lineWidth = w + i * w * 1.1; g.stroke(p); }
    g.globalAlpha = a; g.strokeStyle = core; g.lineWidth = w; g.stroke(p);
}

function _taurusBakeGlow(color, r) {
    const [c, g] = _taurusCanvas(r * 2, r * 2, 1);
    g.fillStyle = _taurusRad(g, 0, 0, r, color + 'ff', color + '66', color + '1c', color + '00');
    g.fillRect(-r, -r, r * 2, r * 2);
    return c;
}

function _taurusStarPath(r) {
    const k = r * 0.13;
    return `M0,${-r} L${k},${-k} L${r},0 L${k},${k} L0,${r} L${-k},${k} L${-r},0 L${-k},${-k} Z`;
}

function _taurusBakeFlare(color, star = TAURUS_FX_IVORY, long = 38) {
    const [c, g] = _taurusCanvas(80, 80, 2);
    g.fillStyle = _taurusRad(g, 0, 0, 24, color + 'dd', color + '44', color + '00');
    g.fillRect(-40, -40, 80, 80);
    g.fillStyle = star;
    g.fill(new Path2D(_taurusStarPath(long)));
    g.rotate(Math.PI / 4); g.globalAlpha = 0.7;
    g.fill(new Path2D(_taurusStarPath(long * 0.47)));
    g.globalAlpha = 1; g.fillStyle = TAURUS_FX_IVORY;
    g.beginPath(); g.arc(0, 0, 3, 0, Math.PI * 2); g.fill();
    return c;
}

// Long thin blade of light, used for every cut
function _taurusBakeCut() {
    const [c, g] = _taurusCanvas(300, 24, 2);
    g.fillStyle = _taurusLin(g, -150, 0, 150, 0, '#ffd36a00', '#ffd36a99', '#ffd36acc', '#ffd36a99', '#ffd36a00');
    g.fill(new Path2D('M-150,0 Q0,-11 150,0 Q0,11 -150,0 Z'));
    g.fillStyle = _taurusLin(g, -140, 0, 140, 0, '#fff6dc00', '#ffffff', '#ffffff', '#ffffff', '#fff6dc00');
    g.fill(new Path2D('M-140,0 Q0,-4 140,0 Q0,4 -140,0 Z'));
    return c;
}

function _taurusConstellation(g, k, line, dot, w) {
    g.strokeStyle = line; g.lineWidth = w;
    g.beginPath();
    for (const [a, b] of _TAURUS_EDGES) {
        g.moveTo(_TAURUS_STARS[a][0] * k, _TAURUS_STARS[a][1] * k);
        g.lineTo(_TAURUS_STARS[b][0] * k, _TAURUS_STARS[b][1] * k);
    }
    g.stroke();
    _TAURUS_STARS.forEach(([x, y], i) => {
        const eye = i === _TAURUS_ALDEBARAN, r = w * (eye ? 5.5 : 3.6);
        g.save(); g.translate(x * k, y * k);
        g.fillStyle = eye ? TAURUS_FX_EYE : dot;
        g.fill(new Path2D(_taurusStarPath(r)));
        g.beginPath(); g.arc(0, 0, r * 0.32, 0, Math.PI * 2); g.fill();
        g.restore();
    });
}

// Outer wheel: a ruler of ticks and square traces, like magic running on a circuit
function _taurusBakeWheel(r, color, traces, px) {
    const [c, g] = _taurusCanvas(r * 2 + 24, r * 2 + 24, px);
    const u = r / 230;
    const circle = q => `M${q},0 A${q},${q} 0 1 1 ${-q},0 A${q},${q} 0 1 1 ${q},0 Z`;
    _taurusGlowLine(g, circle(r), color, 1.6 + u);
    _taurusLine(g, circle(r - 12 * u - 3), color, 1);
    const ticks = traces * 6;
    for (let i = 0; i < ticks; i++) {
        const long = i % 6 === 0;
        g.save(); g.rotate(i / ticks * Math.PI * 2);
        g.globalAlpha = long ? 1 : 0.6;
        _taurusLine(g, `M${r - (long ? 24 : 10) * u - 2},0 H${r - 1}`, long ? TAURUS_FX_IVORY : color, long ? 2 : 1);
        g.restore();
    }
    for (let i = 0; i < traces; i++) {
        g.save(); g.rotate((i + 0.5) / traces * Math.PI * 2);
        const a = r - 14 * u, side = i % 2 ? 1 : -1;
        g.globalAlpha = 0.85;
        _taurusLine(g, `M${a},0 H${a - 22 * u} V${side * 16 * u} H${a - 44 * u}`, color, 1.3);
        g.fillStyle = TAURUS_FX_IVORY;
        g.fillRect(a - 47 * u, side * 16 * u - 2.5 * u - 0.5, 5 * u + 1, 5 * u + 1);
        g.restore();
    }
    return c;
}

// Middle wheel: corner brackets with home made glyphs between them
function _taurusBakeRunes(r, color, count, px) {
    const [c, g] = _taurusCanvas(r * 2 + 16, r * 2 + 16, px), rnd = _taurusRand(77 + count);
    const h = r * 0.17;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.strokeStyle = color; g.lineWidth = 1.4; g.stroke();
    g.beginPath(); g.arc(0, 0, r - h * 1.7, 0, Math.PI * 2); g.globalAlpha = 0.6; g.stroke();
    g.globalAlpha = 1;
    for (let i = 0; i < count; i++) {
        g.save(); g.rotate(i / count * Math.PI * 2); g.translate(0, -r + h * 0.85);
        let d = '';
        for (let k = 0; k < 4; k++) {
            const x = (Math.floor(rnd() * 3) - 1) * h * 0.3, y = (Math.floor(rnd() * 3) - 1) * h * 0.4;
            d += `M${x},${y} ${rnd() < 0.5 ? 'H' + (Math.floor(rnd() * 3) - 1) * h * 0.3 : 'V' + (Math.floor(rnd() * 3) - 1) * h * 0.4} `;
        }
        _taurusLine(g, d, TAURUS_FX_IVORY, Math.max(1, h * 0.09));
        _taurusLine(g, `M${-h * 0.55},${-h * 0.35} V${-h * 0.6} H${-h * 0.25} M${h * 0.55},${h * 0.35} V${h * 0.6} H${h * 0.25}`, color, Math.max(1, h * 0.08));
        g.restore();
    }
    return c;
}

function _taurusHexPath(r) {
    let d = '';
    for (let i = 0; i < 6; i++) d += (i ? 'L' : 'M') + Math.cos(i * Math.PI / 3) * r + ',' + Math.sin(i * Math.PI / 3) * r + ' ';
    return d + 'Z';
}

function _taurusBakeCore(r) {
    const [c, g] = _taurusCanvas(r * 2 + 12, r * 2 + 12, 1.5);
    _taurusGlowLine(g, _taurusHexPath(r), TAURUS_FX_GOLD, 1.8);
    g.save(); g.rotate(Math.PI / 6); g.globalAlpha = 0.55; _taurusLine(g, _taurusHexPath(r * 0.98), TAURUS_FX_GOLD, 1); g.restore();
    _taurusConstellation(g, r / 118, '#ffe7a8', TAURUS_FX_IVORY, 1.8);
    return c;
}

// The well the seal sinks into: dark centre, bright lip
function _taurusBakeWell(r) {
    const [c, g] = _taurusCanvas(r * 2, r * 2, 1);
    const l = g.createRadialGradient(0, 0, 0, 0, 0, r);
    l.addColorStop(0, 'rgba(8,2,20,0.85)'); l.addColorStop(0.2, 'rgba(14,4,34,0.75)'); l.addColorStop(0.26, 'rgba(226,190,255,0.55)');
    l.addColorStop(0.34, 'rgba(147,70,230,0.38)'); l.addColorStop(0.65, 'rgba(88,40,170,0.16)'); l.addColorStop(1, 'rgba(60,20,130,0)');
    g.fillStyle = l; g.fillRect(-r, -r, r * 2, r * 2);
    return c;
}

// Moon blade, edge toward +X, its arc centred on the hit point
function _taurusBakeBlade(r) {
    const [c, g] = _taurusCanvas(r * 2.5, r * 2.5, 1.4);
    const a = 1.18, x = Math.cos(a) * r, y = Math.sin(a) * r;
    const moon = (k, depth) => `M${x * k},${-y * k} A${r * k},${r * k} 0 0 1 ${x * k},${y * k} Q${r * depth},0 ${x * k},${-y * k} Z`;
    g.globalAlpha = 0.3; g.fillStyle = '#3b82f6';
    g.save(); g.translate(-r * 0.2, 0); g.fill(new Path2D(moon(0.96, 1.12))); g.restore();
    g.globalAlpha = 0.16;
    g.save(); g.translate(-r * 0.4, 0); g.fill(new Path2D(moon(0.9, 1.15))); g.restore();
    g.globalAlpha = 1;
    for (let i = 5; i > 0; i--) { g.globalAlpha = 0.07; g.strokeStyle = '#60a5fa'; g.lineWidth = i * 6; g.beginPath(); g.arc(0, 0, r, -a, a); g.stroke(); }
    g.globalAlpha = 1;
    const l = g.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    l.addColorStop(0, 'rgba(37,99,235,0.05)'); l.addColorStop(0.45, 'rgba(59,130,246,0.75)'); l.addColorStop(0.8, 'rgba(147,197,253,0.95)'); l.addColorStop(1, '#ffffff');
    g.fillStyle = l; g.fill(new Path2D(moon(1, 0.62)));
    for (const [oy, len] of [[-0.62, 0.7], [-0.2, 1.0], [0.34, 0.85], [0.7, 0.55]]) {
        const ex = Math.sqrt(1 - oy * oy) * r * 0.93;
        g.fillStyle = _taurusLin(g, ex - r * len, 0, ex, 0, 'rgba(191,219,254,0)', 'rgba(255,255,255,0.8)');
        g.fill(new Path2D(`M${ex - r * len},${oy * r} L${ex},${oy * r - 1.6} L${ex},${oy * r + 1.6} Z`));
    }
    return c;
}

// Tip at the right edge of the sprite
function _taurusBakeArrow(len, wide, great) {
    const [c, g] = _taurusCanvas(len + 12, wide + 10, 2), tip = len / 2, w = wide / 2;
    const deep = great ? '#ffb020' : '#f59e0b';
    g.fillStyle = _taurusLin(g, -tip, 0, tip, 0, deep + '00', deep + '44', deep + 'aa');
    g.fill(new Path2D(`M${-tip},0 L${tip - w * 2},${-w * 0.7} L${tip - w},0 L${tip - w * 2},${w * 0.7} Z`));
    if (great) {
        for (const s of [-1, 1]) {
            let d = `M${-tip * 0.8},0`;
            for (let x = -tip * 0.8; x < tip - w * 2; x += 4) d += ` L${x},${s * Math.sin(x * 0.11) * w * 0.7 * (0.35 + (x + tip) / len * 0.6)}`;
            _taurusLine(g, d, TAURUS_FX_GOLD, 1.8);
        }
    }
    g.fillStyle = _taurusLin(g, -tip, 0, tip, 0, '#fff6dc00', '#fff6dccc', '#ffffff');
    g.fill(new Path2D(`M${-tip},0 L${tip - w},${-w * 0.16} V${w * 0.16} Z`));
    const f = tip - w * 3.4;
    g.fillStyle = TAURUS_FX_GOLD; g.globalAlpha = 0.9;
    if (great) g.fill(new Path2D(`M${f},0 l${-w * 1.4},${-w * 0.8} l${w * 0.5},${w * 0.8} l${-w * 0.5},${w * 0.8} Z`));
    g.globalAlpha = 1;
    g.fillStyle = _taurusLin(g, tip - w * 2, -w, tip, w, '#ffffff', TAURUS_FX_GOLD, deep);
    g.fill(new Path2D(`M${tip},0 L${tip - w * 1.7},${-w * 0.75} L${tip - w * 1.15},0 L${tip - w * 1.7},${w * 0.75} Z`));
    return c;
}

// Heroes: seen from behind, all facing up the screen. Each one reads by outline alone.

const _TAURUS_SHIELD = new Path2D('M-10,-18 Q0,-23 10,-18 L11,6 Q8,18 0,23 Q-8,18 -11,6 Z');
const _TAURUS_STEEL = ['#f8fafc', '#a9b8d4', '#4a5a7e'];

function _taurusHero(paint) {
    const [c, g] = _taurusCanvas(76, 92, TAURUS_FX_HERO_PX);
    paint(g);
    return c;
}

function _taurusPaintTank(g) {
    _taurusInk(g, 'M17,8 L20,-34 L22.5,-39 L25,-34 L22,8 Z', _taurusLin(g, 18, 0, 25, 0, '#ffffff', '#9cc7ff', '#4f8cf0'));
    _taurusInk(g, 'M14.5,7 H25.5 V10 H14.5 Z', TAURUS_FX_GOLD, 1.8);
    _taurusInk(g, 'M-9,18 H-2 V29 H-10 Z M9,18 H2 V29 H10 Z', _taurusLin(g, 0, 18, 0, 29, '#7d8fb5', '#36425f'));
    _taurusInk(g, 'M-11,-8 C-18,6 -19,17 -17,26 L-9,22 L-4,27 L2,22 L8,27 L17,24 C19,14 17,4 11,-8 Z', _taurusLin(g, -14, -8, 12, 26, '#5b9bff', '#2458d8', '#102a78'));
    _taurusLine(g, 'M-7,-4 C-11,8 -11,16 -10,21 M0,-3 C-1,8 -1,14 1,20 M7,-4 C11,6 11,14 9,24', 'rgba(8,18,64,0.55)', 1.3);
    _taurusLine(g, 'M-17,26 L-9,22 L-4,27 L2,22 L8,27 L17,24', TAURUS_FX_GOLD, 1.1);
    g.save(); g.translate(0, 9);
    _taurusLine(g, 'M-6,-6 C-6,-1 -3,0 0,0 C3,0 6,-1 6,-6 M4,4 A4,4 0 1 1 3.9,3.4', TAURUS_FX_GOLD, 1.5);
    g.restore();
    _taurusInk(g, 'M-6,-9 C-14,-14 -21,-8 -20,0 C-14,1 -9,-2 -6,-5 Z', _taurusLin(g, -20, -12, -6, 0, ..._TAURUS_STEEL));
    _taurusInk(g, 'M6,-9 C14,-14 21,-8 20,0 C14,1 9,-2 6,-5 Z', _taurusLin(g, 6, -12, 20, 0, ..._TAURUS_STEEL));
    _taurusLine(g, 'M-19.5,-1 C-14,0 -10,-2 -7,-5 M19.5,-1 C14,0 10,-2 7,-5', TAURUS_FX_GOLD, 1.2);
    _taurusInk(g, 'M-8,-23 C-15,-25 -18,-31 -16,-38 C-12,-33 -9,-31 -5,-30 Z M8,-23 C15,-25 18,-31 16,-38 C12,-33 9,-31 5,-30 Z', _taurusLin(g, 0, -38, 0, -24, '#ffffff', TAURUS_FX_GOLD));
    _taurusInk(g, 'M-9.5,-18 C-10,-32 10,-32 9.5,-18 C9,-10 -9,-10 -9.5,-18 Z', _taurusLin(g, -9, -30, 9, -10, ..._TAURUS_STEEL));
    _taurusLine(g, 'M-9,-17 C-5,-14 5,-14 9,-17', '#38476b', 1.4);
    _taurusInk(g, 'M-2.5,-29 C-5,-39 5,-40 4,-30 C6,-24 4,-18 0,-13 C-4,-18 -4,-24 -2.5,-29 Z', _taurusLin(g, 0, -38, 0, -13, '#ffffff', '#6fb0ff', '#1d4ed8'), 1.8);
}

function _taurusPaintShield(g) {
    _taurusInk(g, 'M-10,-18 Q0,-23 10,-18 L11,6 Q8,18 0,23 Q-8,18 -11,6 Z', _taurusLin(g, -10, -18, 10, 22, 'rgba(210,232,255,0.97)', 'rgba(84,146,250,0.94)', 'rgba(24,62,176,0.96)'), 3);
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.fill(new Path2D('M-9,-17 Q-4,-20 1,-20 L-6,14 Q-9,10 -10,5 Z'));
    _taurusConstellation(g, 0.13, 'rgba(255,246,220,0.9)', '#ffffff', 0.7);
    g.strokeStyle = TAURUS_FX_IVORY; g.lineWidth = 1.3; g.stroke(_TAURUS_SHIELD);
}

function _taurusPaintSupport(g) {
    _taurusInk(g, 'M-7,-9 C-14,4 -18,16 -19,27 C-12,31 -7,27 0,31 C7,27 12,31 19,27 C18,16 14,4 7,-9 Z', _taurusLin(g, -12, -8, 14, 28, '#ffffff', '#d5f5df', '#7fcf9d'));
    _taurusInk(g, 'M-4,-6 C-6,8 -7,18 -7,28.5 C-3,29 -2,30 0,31 C2,30 3,29 7,28.5 C7,18 6,8 4,-6 Z', _taurusLin(g, 0, -6, 0, 30, '#4ade80', '#15803d'), 0);
    _taurusLine(g, 'M-12,6 C-14,14 -15,20 -15,26 M12,6 C14,14 15,20 15,26', 'rgba(21,100,60,0.45)', 1.2);
    _taurusLine(g, 'M-19,27 C-12,31 -7,27 0,31 C7,27 12,31 19,27', TAURUS_FX_GOLD, 1.3);
    _taurusInk(g, 'M-7,-8 C-14,-4 -18,2 -18,9 L-11,11 C-10,4 -8,0 -5,-3 Z M7,-8 C14,-4 18,2 19,7 L13,10 C10,4 8,0 5,-3 Z', _taurusLin(g, 0, -8, 0, 11, '#ffffff', '#9ee2b8'), 2);
    _taurusInk(g, 'M-3.5,-17 H3.5 L5,-7 C9,-6 11,-4 12,0 H-12 C-11,-4 -9,-6 -5,-7 Z', _taurusLin(g, 0, -16, 0, 0, '#e9b890', '#ffe3c8', '#ffffff'), 2);
    _taurusInk(g, 'M-6,-9 C-3,-4 3,-4 6,-9 L10,-3 L0,6 L-10,-3 Z', _taurusLin(g, 0, -9, 0, 6, '#4ade80', '#15803d'), 1.8);
    for (const s of [-1, 1]) {
        g.save(); g.scale(s, 1);
        _taurusInk(g, 'M7,-25 C15,-28 20,-20 18,-10 C17,-2 20,4 24,8 C15,9 9,2 10,-8 C10,-15 9,-19 6,-20 Z', _taurusLin(g, 8, -26, 20, 8, '#fff3c4', '#f3cd72', '#c08a34'), 2.2);
        _taurusLine(g, 'M11,-22 C15,-16 12,-4 18,4', 'rgba(140,86,20,0.45)', 1);
        _taurusInk(g, 'M6,-27 L12,-31 L13,-24 L9,-21 Z', '#22c55e', 1.6);
        g.restore();
    }
    _taurusInk(g, 'M-9.5,-19 C-10,-32 10,-32 9.5,-19 C9,-12 -9,-12 -9.5,-19 Z', _taurusLin(g, -8, -30, 8, -12, '#fffbe6', '#f8d98a', '#d6a044'), 2);
    _taurusLine(g, 'M0,-28 V-14 M-4,-27 C-7,-22 -7,-18 -6,-15 M4,-27 C7,-22 7,-18 6,-15', 'rgba(140,86,20,0.45)', 1);
}

function _taurusPaintStaff(g) {
    _taurusInk(g, 'M-1.2,-16 H1.2 V32 H-1.2 Z', _taurusLin(g, -1, 0, 1, 0, '#fff6dc', '#c9963a'), 2);
    _taurusInk(g, 'M0,-16 C-9,-20 -10,-28 -5,-33 C-6,-27 -4,-23 0,-21 C4,-23 6,-27 5,-33 C10,-28 9,-20 0,-16 Z', TAURUS_FX_GOLD, 1.8);
    _taurusInk(g, 'M0,-41 C6,-34 5,-27 0,-23 C-5,-27 -6,-34 0,-41 Z', _taurusLin(g, -4, -40, 4, -24, '#f0fff4', '#4ade80', '#15803d'), 1.6);
    _taurusLine(g, 'M0,-38 V-25', '#eafff0', 0.9);
}

function _taurusPaintMarksman(g) {
    _taurusInk(g, 'M-8,14 L-10,29 H-3 L-1,16 Z M8,14 L10,29 H3 L1,16 Z', _taurusLin(g, 0, 14, 0, 29, '#8a5a2b', '#43280f'));
    _taurusInk(g, 'M-9,-10 C-15,4 -14,12 -19,24 L-10,20 L-6,26 L0,19 L6,24 L9,17 L15,21 C15,8 14,-2 9,-10 Z', _taurusLin(g, -14, -8, 12, 24, '#ffc65c', '#d9780b', '#7a3406'));
    _taurusLine(g, 'M-6,-6 C-9,6 -9,12 -11,18 M1,-5 C1,6 0,12 -1,17 M7,-6 C10,4 9,10 9,15', 'rgba(74,26,2,0.5)', 1.3);
    _taurusInk(g, 'M-10,-9 C-13,-5 -13,-1 -12,2 C-4,5 5,5 12,1 C13,-3 12,-7 9,-10 Z', _taurusLin(g, 0, -10, 0, 4, '#3f9b4f', '#1c5a2c'), 2);
    g.save(); g.translate(2, 0); g.rotate(0.5);
    for (const x of [-3, 0, 3]) _taurusInk(g, `M${x},-12 V-18 L${x - 1.8},-21 V-16 M${x},-18 L${x + 1.8},-21 V-16`, TAURUS_FX_IVORY, 1.6);
    _taurusInk(g, 'M-5,-12 H5 L4,11 Q0,14 -4,11 Z', _taurusLin(g, -5, 0, 5, 0, '#c98946', '#6b3c14'), 2);
    _taurusLine(g, 'M-5,-9 H5 M-4.4,5 H4.4', TAURUS_FX_GOLD, 1.3);
    g.restore();
    _taurusInk(g, 'M0,-36 C-9,-32 -12,-22 -10,-13 C-5,-9 5,-9 10,-13 C12,-22 8,-31 0,-36 Z', _taurusLin(g, -9, -32, 9, -10, '#6fd07c', '#2f8a42', '#154a24'));
    _taurusLine(g, 'M0,-35 C-2,-26 -2,-18 0,-11', 'rgba(8,50,20,0.55)', 1.2);
    _taurusInk(g, 'M9,-24 C14,-31 19,-34 23,-35 C20,-29 15,-24 10,-20 Z', _taurusLin(g, 9, -22, 23, -35, '#ffffff', TAURUS_FX_GOLD), 1.6);
}

function _taurusPaintBow(g) {
    const limb = 'M-29,8 C-27,-1 -21,-8 -9,-10 L-4,-12 H4 L9,-10 C21,-8 27,-1 29,8';
    _taurusLine(g, limb, TAURUS_FX_INK, 6);
    _taurusLine(g, limb, '#a8590c', 3.6);
    _taurusLine(g, limb, '#ffce73', 1.6);
    _taurusInk(g, 'M-5,-14 H5 L3.5,-7 H-3.5 Z', TAURUS_FX_GOLD, 1.8);
    for (const s of [-1, 1]) _taurusInk(g, `M${s * 14},-9.5 L${s * 18},-15 L${s * 20},-6.5 Z`, TAURUS_FX_IVORY, 1.4);
}

function _taurusPaintMage(g) {
    _taurusInk(g, 'M-8,-9 C-15,4 -20,16 -20,26 L-13,24 L-8,30 L0,25 L8,30 L13,24 L20,26 C20,16 15,4 8,-9 Z', _taurusLin(g, -14, -8, 14, 28, '#c084fc', '#7e22ce', '#3b0a72'));
    _taurusLine(g, 'M-6,-2 C-10,10 -11,18 -9,27 M0,-2 V24 M6,-2 C10,10 11,18 9,27', 'rgba(30,4,64,0.55)', 1.3);
    _taurusLine(g, 'M-20,26 L-13,24 L-8,30 L0,25 L8,30 L13,24 L20,26', TAURUS_FX_GOLD, 1.3);
    g.fillStyle = TAURUS_FX_GOLD;
    for (const [x, y, r] of [[-9, 13, 3], [8, 16, 2.4], [2, 7, 2], [-3, 20, 1.8]]) { g.save(); g.translate(x, y); g.fill(new Path2D(_taurusStarPath(r))); g.restore(); }
    _taurusInk(g, 'M-7,-8 C-14,-5 -19,1 -19,8 L-12,11 C-11,4 -9,0 -5,-3 Z M7,-8 C14,-5 19,1 19,8 L12,11 C11,4 9,0 5,-3 Z', _taurusLin(g, 0, -8, 0, 11, '#b06cf5', '#5b169c'), 2);
    _taurusInk(g, 'M-6,-9 L0,2 L6,-9 L11,-4 L0,9 L-11,-4 Z', _taurusLin(g, 0, -9, 0, 9, '#ffe9a8', '#c9963a'), 1.8);
    _taurusInk(g, 'M-9,-18 C-9,-10 9,-10 9,-18 Z', '#e4d0ff', 2);
    for (let i = 0; i < 5; i++) _taurusInk(g, `M${5 + i * 1.5},${-14 + i * 5.4} c5,-1 8,2 6,6 c-3,2 -8,1 -8,-3 Z`, _taurusLin(g, 5, 0, 14, 0, '#fbf5ff', '#c4a6ee'), 1.8);
    _taurusInk(g, 'M13,13 L18,12 L17,20 L13,19 Z', TAURUS_FX_GOLD, 1.6);
    _taurusInk(g, 'M-23,-15 C-16,-23 16,-23 23,-15 C16,-9 -16,-9 -23,-15 Z', _taurusLin(g, -20, -20, 20, -10, '#9d4edd', '#5a189a', '#32095f'));
    _taurusInk(g, 'M-11.5,-17 C-9,-29 -6,-38 3,-44 C7,-45 12,-42 13,-37 C9,-39 7,-38 7,-35 C8,-28 10,-23 11.5,-17 C5,-13 -5,-13 -11.5,-17 Z', _taurusLin(g, -9, -42, 11, -14, '#c77dff', '#7b2cbf', '#3c096c'));
    _taurusLine(g, 'M-11,-18.5 C-5,-14.5 5,-14.5 11,-18.5', TAURUS_FX_GOLD, 2.4);
    _taurusLine(g, 'M-23,-15 C-16,-9 16,-9 23,-15', 'rgba(224,190,255,0.75)', 1);
    g.save(); g.translate(13, -36); g.fillStyle = TAURUS_FX_IVORY; g.fill(new Path2D(_taurusStarPath(5))); g.restore();
}

function _taurusPaintBook(g) {
    _taurusInk(g, 'M-13,-6 Q-6,-10 0,-6 Q6,-10 13,-6 V8 Q6,4 0,8 Q-6,4 -13,8 Z', '#5b169c', 2.4);
    g.fillStyle = _taurusLin(g, -12, 0, 12, 0, '#fff6dc', '#ffffff', '#d9c8f5', '#ffffff', '#fff6dc');
    g.fill(new Path2D('M-11.5,-7 Q-6,-10.5 0,-7 Q6,-10.5 11.5,-7 V5.5 Q6,2.5 0,6 Q-6,2.5 -11.5,5.5 Z'));
    _taurusLine(g, 'M-9,-5 H-3 M-9,-2 H-4 M-9,1 H-3 M3,-5 H9 M4,-2 H9 M3,1 H8', '#8b3fd6', 0.9);
    _taurusLine(g, 'M0,-7 V6', '#7c5aa8', 0.9);
}

// The disc every hero stands on
function _taurusBakeDisc(color) {
    const [c, g] = _taurusCanvas(64, 64, 2);
    g.fillStyle = _taurusRad(g, 0, 0, 30, color + '00', color + '22', color + '66', color + '00');
    g.fillRect(-32, -32, 64, 64);
    _taurusLine(g, 'M27,0 A27,27 0 1 1 -27,0 A27,27 0 1 1 27,0 Z', color, 1.8);
    _taurusLine(g, _taurusHexPath(20), TAURUS_FX_IVORY, 1.1);
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); _taurusLine(g, 'M20,0 H24 V4 H30', TAURUS_FX_IVORY, 1.2); g.restore(); }
    return c;
}

// The bull, seen from above, head up. 1 unit is bull.width / TAURUS_FX_BULL_UNITS.

const _TAURUS_BODY = 'M0,-134 C34,-134 54,-124 74,-110 C116,-100 134,-66 126,-24 C122,10 108,30 102,62 C98,88 110,106 111,140 C112,186 64,224 0,230 '
    + 'C-64,224 -112,186 -111,140 C-110,106 -98,88 -102,62 C-108,30 -122,10 -126,-24 C-134,-66 -116,-100 -74,-110 C-54,-124 -34,-134 0,-134 Z';
const _TAURUS_HEAD = 'M0,14 C32,14 50,2 54,-20 C58,-34 50,-48 45,-58 C38,-76 33,-88 33,-104 C32,-124 18,-134 0,-134 C-18,-134 -32,-124 -33,-104 '
    + 'C-33,-88 -38,-76 -45,-58 C-50,-48 -58,-34 -54,-20 C-50,2 -32,14 0,14 Z';
const _TAURUS_HORN = 'M44,-44 C88,-62 140,-58 168,-94 C188,-122 188,-158 168,-198 C214,-168 236,-116 214,-68 C190,-18 108,-8 48,-10 Z';

function _taurusBlob(g, x, y, rx, ry, rot, color) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, ry / rx);
    g.fillStyle = _taurusRad(g, 0, 0, rx, color, color.replace(/[\d.]+\)$/, '0)'));
    g.fillRect(-rx, -rx, rx * 2, rx * 2);
    g.restore();
}

function _taurusRimGlow(g, d, color) {
    const p = new Path2D(d);
    g.strokeStyle = color;
    for (let i = 16; i > 0; i--) { g.globalAlpha = 0.03; g.lineWidth = i * 3; g.stroke(p); }
    g.globalAlpha = 1;
}

function _taurusBakeBody() {
    const [c, g] = _taurusCanvas(330, 520, TAURUS_FX_BULL_PX), rnd = _taurusRand(4242), body = new Path2D(_TAURUS_BODY);
    _taurusRimGlow(g, _TAURUS_BODY, '#9df07a');
    g.save(); g.clip(body);
    g.fillStyle = _taurusLin(g, 0, -140, 0, 230, '#35a84c', '#13713c', '#0a4a38', '#083434', '#0c5638');
    g.fillRect(-170, -260, 340, 520);
    // nebula inside the hide
    g.globalCompositeOperation = 'lighter';
    const tints = ['rgba(60,190,110,0.24)', 'rgba(24,140,150,0.24)', 'rgba(255,200,90,0.13)', 'rgba(120,90,220,0.15)', 'rgba(150,240,120,0.15)'];
    for (let i = 0; i < 34; i++) _taurusBlob(g, (rnd() - 0.5) * 230, -120 + rnd() * 340, 30 + rnd() * 55, 14 + rnd() * 30, rnd() * 3, tints[i % tints.length]);
    // muscle: shoulders, loin, haunches lit from the upper left
    for (const s of [-1, 1]) {
        const lit = s < 0 ? 1 : 0.6;
        _taurusBlob(g, s * 76, -70, 56, 40, s * 0.9, `rgba(190,255,150,${0.5 * lit})`);
        _taurusBlob(g, s * 62, 132, 44, 58, s * -0.35, `rgba(160,245,140,${0.42 * lit})`);
        _taurusBlob(g, s * 44, 24, 26, 60, s * 0.15, `rgba(130,225,140,${0.26 * lit})`);
    }
    g.globalCompositeOperation = 'source-over';
    for (let i = 5; i > 0; i--) {
        const a = `rgba(2,16,20,${0.1})`;
        for (const s of [-1, 1]) {
            _taurusLine(g, `M${s * 30},-118 C${s * 22},-70 ${s * 40},-20 ${s * 96},6`, a, i * 4);
            _taurusLine(g, `M${s * 22},70 C${s * 26},100 ${s * 40},86 ${s * 84},74`, a, i * 4);
            _taurusLine(g, `M${s * 18},214 C${s * 22},170 ${s * 14},130 ${s * 10},96`, a, i * 4);
        }
        _taurusLine(g, 'M0,-100 V214', a, i * 3);
    }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) _taurusLine(g, `M${s * 20},${2 + i * 17} C${s * 46},${-6 + i * 17} ${s * 66},${2 + i * 15} ${s * 80},${16 + i * 13}`, 'rgba(180,255,170,0.16)', 3);
    // short hair along the hide gives it a grain
    for (let i = 0; i < 260; i++) {
        const x = (rnd() - 0.5) * 236, y = -90 + rnd() * 300;
        _taurusLine(g, `M${x},${y} q${x * 0.05},8 ${x * 0.03},${12 + rnd() * 10}`, rnd() < 0.5 ? 'rgba(170,255,150,0.17)' : 'rgba(0,24,24,0.28)', 1.4);
    }
    // mane over the hump, combed back
    for (let i = 0; i < 90; i++) {
        const x = (rnd() + rnd() - 1) * 62, y = -132 + rnd() * 92, l = 18 + rnd() * 26;
        _taurusLine(g, `M${x},${y} q${x * 0.12},${l * 0.5} ${x * 0.05},${l}`, rnd() < 0.3 ? 'rgba(255,226,140,0.6)' : rnd() < 0.5 ? 'rgba(170,240,130,0.5)' : 'rgba(10,50,40,0.55)', 1.2 + rnd() * 1.6);
    }
    for (let i = 0; i < 170; i++) { g.globalAlpha = 0.25 + rnd() * 0.7; g.fillStyle = rnd() < 0.2 ? TAURUS_FX_GOLD : '#ffffff'; const r = 0.4 + rnd() * 1.1; g.fillRect((rnd() - 0.5) * 250, -130 + rnd() * 355, r, r); }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(200,255,160,0.35)'; g.lineWidth = 9; g.stroke(body);
    g.restore();
    _taurusLine(g, _TAURUS_BODY, '#eaffc9', 2.2);
    g.save(); g.translate(0, 74); _taurusConstellation(g, 1.02, 'rgba(255,214,120,0.75)', TAURUS_FX_IVORY, 2.2); g.restore();
    // four plates of light, one per hero
    [['Tank', -1, -78], ['Support', -1, 136], ['Marksman', 1, -78], ['Mage', 1, 136]].forEach(([role, s, y]) => _taurusBakePlate(g, s, y, TAURUS_FX_ROLE[role]));
    return c;
}

function _taurusBakePlate(g, s, y, col) {
    g.save(); g.translate(s * 92, y); g.scale(s, 1);
    for (let i = 2; i >= 0; i--) {
        g.save(); g.translate(-i * 13, i * 9); g.rotate(0.16 * i);
        const d = 'M-16,-32 L14,-36 L36,-8 L28,24 L2,34 L-14,10 Z';
        g.globalAlpha = 0.92;
        _taurusInk(g, d, _taurusLin(g, -14, -30, 26, 30, '#ffffff', col, '#0b1230'), 3);
        g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; g.fill(new Path2D('M-13,-29 L12,-32 L20,-21 L-8,-14 Z'));
        g.globalAlpha = 1; _taurusLine(g, d, i ? TAURUS_FX_GOLD : TAURUS_FX_IVORY, 1.8);
        g.restore();
    }
    g.restore();
}

function _taurusBakeHead() {
    const [c, g] = _taurusCanvas(300, 330, TAURUS_FX_BULL_PX), rnd = _taurusRand(99);
    for (const s of [-1, 1]) {
        g.save(); g.scale(s, 1);
        _taurusInk(g, 'M46,-22 C70,-30 96,-22 112,-2 C88,12 62,6 48,-4 Z', _taurusLin(g, 48, -20, 104, 6, '#1c7a45', '#0b3a2e'), 4);
        _taurusInk(g, 'M54,-16 C72,-20 88,-14 98,-3 C82,3 66,1 55,-6 Z', _taurusLin(g, 54, 0, 98, 0, '#7a3a34', '#d98a6a'), 0);
        g.restore();
    }
    const head = new Path2D(_TAURUS_HEAD);
    _taurusRimGlow(g, _TAURUS_HEAD, '#9df07a');
    g.save(); g.clip(head);
    g.fillStyle = _taurusLin(g, -40, -120, 40, 14, '#3fa85a', '#17693f', '#0b3f33');
    g.fillRect(-70, -140, 140, 160);
    g.globalCompositeOperation = 'lighter';
    _taurusBlob(g, -20, -36, 34, 26, 0.4, 'rgba(180,255,150,0.45)');
    _taurusBlob(g, -10, -92, 18, 40, 0, 'rgba(180,255,150,0.35)');
    g.globalCompositeOperation = 'source-over';
    for (let i = 4; i > 0; i--) for (const s of [-1, 1]) _taurusLine(g, `M${s * 44},-46 C${s * 26},-60 ${s * 20},-84 ${s * 22},-104`, 'rgba(2,20,20,0.13)', i * 5);
    g.fillStyle = _taurusLin(g, 0, -134, 0, -96, '#e9c9a4', '#7c5a48', 'rgba(60,40,40,0)');
    g.fillRect(-40, -136, 80, 42);
    for (let i = 0; i < 46; i++) { const x = (rnd() + rnd() - 1) * 40, y = -22 + rnd() * 30; _taurusLine(g, `M${x},${y} q${x * 0.2},-10 ${x * 0.1},-22`, rnd() < 0.35 ? 'rgba(255,226,140,0.75)' : 'rgba(170,240,130,0.55)', 1.6); }
    g.restore();
    _taurusLine(g, _TAURUS_HEAD, '#eaffc9', 2.2);
    for (const s of [-1, 1]) { g.fillStyle = '#1b0f18'; g.beginPath(); g.ellipse(s * 15, -121, 6.5, 4, s * -0.5, 0, Math.PI * 2); g.fill(); }
    // brow plate, the four colours meet at its crest
    _taurusInk(g, 'M0,-6 L-40,-30 L-30,-52 L-12,-58 L0,-96 L12,-58 L30,-52 L40,-30 Z', _taurusLin(g, -34, -60, 34, -10, '#ffffff', '#ffdf8f', '#b5802c'), 3.4);
    _taurusLine(g, 'M0,-6 V-88 M-34,-32 L0,-44 L34,-32', 'rgba(110,70,16,0.7)', 1.6);
    [[-17, -39], [-7, -28], [7, -28], [17, -39]].forEach(([x, y], i) => { g.save(); g.translate(x, y); _taurusInk(g, 'M0,-7 L5,0 L0,7 L-5,0 Z', TAURUS_FX_ROLE[TAURUS_FX_ROLES[i]], 1.4); g.restore(); });
    return c;
}

function _taurusBakeHorns() {
    const [c, g] = _taurusCanvas(500, 460, TAURUS_FX_BULL_PX);
    for (const s of [-1, 1]) {
        g.save(); g.scale(s, 1);
        _taurusRimGlow(g, _TAURUS_HORN, '#ffcf6a');
        _taurusInk(g, _TAURUS_HORN, _taurusLin(g, 50, -20, 190, -190, '#7b4a1c', '#d99b3c', '#ffe9b0', '#ffffff'), 3.6);
        g.save(); g.clip(new Path2D(_TAURUS_HORN));
        for (let i = 4; i > 0; i--) _taurusLine(g, 'M46,-10 C108,-8 190,-18 214,-68 C236,-116 214,-168 168,-198', 'rgba(90,40,10,0.13)', i * 9);
        for (let i = 0; i < 7; i++) _taurusLine(g, `M${58 + i * 16},${-64 + i * 2} q12,24 4,60`, 'rgba(96,52,14,0.45)', 2.2);
        _taurusLine(g, 'M52,-42 C96,-56 146,-52 174,-92 C192,-120 192,-154 176,-186', 'rgba(255,255,255,0.85)', 4);
        g.restore();
        _taurusInk(g, 'M40,-48 L64,-58 L70,-6 L44,-4 Z', _taurusLin(g, 40, -50, 66, -4, '#ffffff', s < 0 ? '#3b82f6' : '#f59e0b', '#14204a'), 3);
        _taurusInk(g, 'M78,-60 L92,-62 L98,-8 L84,-6 Z', _taurusLin(g, 78, -60, 98, -6, '#ffffff', s < 0 ? '#22c55e' : '#a855f7', '#14204a'), 3);
        g.restore();
    }
    return c;
}

// Pivot at the bottom centre, hoof toward -Y
function _taurusBakeLeg() {
    const [c, g] = _taurusCanvas(80, 190, TAURUS_FX_BULL_PX);
    const d = 'M-24,88 C-32,40 -20,10 -14,-18 C-12,-36 -14,-48 -15,-58 L15,-58 C14,-48 12,-36 14,-18 C20,10 32,40 24,88 Z';
    _taurusRimGlow(g, d, '#7fd96a');
    _taurusInk(g, d, _taurusLin(g, -24, 0, 24, 0, '#4fbf62', '#16633c', '#0a3329'), 3);
    _taurusLine(g, 'M-6,70 C-12,36 -6,8 -4,-20', 'rgba(200,255,170,0.4)', 4);
    _taurusInk(g, 'M-16,-54 C-20,-70 -14,-86 -3,-88 L-2,-60 H2 L3,-88 C14,-86 20,-70 16,-54 Z', _taurusLin(g, -14, -84, 14, -54, '#ffffff', TAURUS_FX_GOLD, '#8a5a1c'), 3);
    _taurusLine(g, 'M-15,-46 H15', TAURUS_FX_IVORY, 3);
    return c;
}

// Shock cone pushed ahead of the horns
function _taurusBakeCone() {
    const [c, g] = _taurusCanvas(520, 300, 1);
    for (let i = 0; i < 4; i++) {
        const y = -128 + i * 34, w = 120 + i * 40, p = new Path2D(`M${-w},${130 + i * 4} C${-w * 0.8},${y + 70} ${-w * 0.3},${y} 0,${y} C${w * 0.3},${y} ${w * 0.8},${y + 70} ${w},${130 + i * 4}`);
        const l = _taurusLin(g, 0, y, 0, 140, i ? '#ffd36acc' : '#ffffffff', i ? '#9df07a66' : '#ffd36a99', '#9df07a00');
        g.strokeStyle = l;
        for (let k = 4; k > 0; k--) { g.globalAlpha = 0.12; g.lineWidth = k * 5; g.stroke(p); }
        g.globalAlpha = 1 - i * 0.2; g.lineWidth = 4 - i * 0.7; g.stroke(p);
    }
    g.globalAlpha = 1;
    g.fillStyle = _taurusLin(g, 0, -148, 0, 60, '#ffffffcc', '#ffe9a822', '#ffd36a00');
    g.fill(new Path2D('M0,-148 C10,-90 46,-20 70,60 L-70,60 C-46,-20 -10,-90 0,-148 Z'));
    return c;
}

function _taurusSprites() {
    if (_taurusFx.ready) return;
    const s = _taurusFx.s;
    s.gold = _taurusBakeGlow('#ffd36a', 64);
    s.green = _taurusBakeGlow('#7fe86a', 64);
    s.flare = _taurusBakeFlare('#ffd36a');
    s.eye = _taurusBakeFlare('#ff3c08', '#ff7a2e', 30);
    s.cut = _taurusBakeCut();
    s.sealWheel = _taurusBakeWheel(230, '#b36bff', 12, 1);
    s.sealRunes = _taurusBakeRunes(168, '#c99bff', 14, 1);
    s.sealCore = _taurusBakeCore(104);
    s.well = _taurusBakeWell(230);
    s.zoneWheel = _taurusBakeWheel(80, '#c084fc', 8, 1.5);
    s.zoneRunes = _taurusBakeRunes(56, '#e3c4ff', 9, 1.5);
    s.blade = _taurusBakeBlade(120);
    s.arrow = _taurusBakeArrow(64, 13, false);
    s.great = _taurusBakeArrow(190, 40, true);
    s.Tank = _taurusHero(_taurusPaintTank); s.shield = _taurusHero(_taurusPaintShield);
    s.Support = _taurusHero(_taurusPaintSupport); s.staff = _taurusHero(_taurusPaintStaff);
    s.Marksman = _taurusHero(_taurusPaintMarksman); s.bow = _taurusHero(_taurusPaintBow);
    s.Mage = _taurusHero(_taurusPaintMage); s.book = _taurusHero(_taurusPaintBook);
    s.disc = {}; s.aura = {};
    for (const r of TAURUS_FX_ROLES) { s.disc[r] = _taurusBakeDisc(TAURUS_FX_ROLE[r]); s.aura[r] = _taurusBakeGlow(TAURUS_FX_ROLE[r], 48); }
    s.body = _taurusBakeBody(); s.head = _taurusBakeHead(); s.horns = _taurusBakeHorns(); s.leg = _taurusBakeLeg(); s.cone = _taurusBakeCone();
    _taurusFx.ready = true;
}

function _taurusPut(ctx, spr, x, y, k = 1, ky = k) {
    ctx.drawImage(spr, x - spr.w * k / 2, y - spr.h * ky / 2, spr.w * k, spr.h * ky);
}

// Pools: glass shards, shock rings and cuts

function _taurusFxReset() {
    for (const p of _taurusFx.shards) p.life = 0;
    for (const r of _taurusFx.rings) r.life = 0;
    for (const c of _taurusFx.cuts) c.life = 0;
}

function _taurusShards(x, y, color, n, speed = 130, dir = 0, spread = Math.PI * 2) {
    const gfx = _saGfx();
    if (!gfx.particlesOn) return;
    n = Math.ceil(n * (gfx.reduced ? 0.25 : gfx.lvl >= 3 ? 0.4 : gfx.lvl ? 0.7 : 1));
    for (const p of _taurusFx.shards) {
        if (n <= 0) return;
        if (p.life > 0) continue;
        const a = dir + (Math.random() - 0.5) * spread, v = speed * (0.35 + Math.random());
        p.life = p.max = 0.4 + Math.random() * 0.45;
        p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
        p.rot = Math.random() * 6.28; p.spin = (Math.random() - 0.5) * 12;
        p.s = 4 + Math.random() * 8; p.skew = Math.random() - 0.5; p.quad = Math.random() < 0.4; p.c = color;
        n--;
    }
}

function _taurusRing(x, y, from, to, sec, color, w) {
    const r = _taurusFx.rings.find(q => q.life <= 0);
    if (!r) return;
    r.life = r.max = sec; r.x = x; r.y = y; r.from = from; r.to = to; r.c = color; r.w = w;
}

function _taurusCut(x, y, a, len, w, sec) {
    const c = _taurusFx.cuts.find(q => q.life <= 0);
    if (!c) return;
    c.life = c.max = sec; c.x = x; c.y = y; c.a = a; c.len = len; c.w = w;
}

function _taurusFxShatter(x, y, color) { _taurusShards(x, y, color, 20); _taurusRing(x, y, 8, 46, 0.35, color, 3); }
function _taurusFxArrowHit(x, y) { _taurusShards(x, y, '#ffc65c', 3, 90); }
function _taurusFxHeal(x, y) { _taurusRing(x, y, 34, 14, 0.5, '#4ade80', 2.5); _taurusShards(x, y, '#86efac', 5, 60, -Math.PI / 2, 2); }

function _taurusFxCrystal(x, y, strong) {
    _taurusRing(x, y, 10, strong ? 110 : 80, 0.35, '#d8b4fe', strong ? 4 : 2.5);
    _taurusShards(x, y, '#c084fc', strong ? 16 : 6, 120);
}

function _taurusFxSlashHit(x, y, angle) {
    _taurusCut(x, y, angle + Math.PI / 2 + (Math.random() - 0.5) * 0.5, 90, 0.7, 0.22);
    _taurusShards(x, y, '#93c5fd', 6, 150, angle, 1.6);
}

function _taurusFxSplit(x, y, heading) {
    _taurusRing(x, y, 20, TAURUS_GREAT_RADIUS, 0.35, TAURUS_FX_GOLD, 3.5);
    _taurusShards(x, y, TAURUS_FX_GOLD, 16, 200, heading, 2.4);
}

function _taurusFxBlast(x, y, angle) {
    _taurusCut(x, y, angle, TAURUS_BLAST_RADIUS * 2.3, 3, 0.4);
    _taurusCut(x, y, angle + 1.2, TAURUS_BLAST_RADIUS * 1.3, 1.5, 0.3);
    _taurusRing(x, y, 40, TAURUS_BLAST_RADIUS, 0.45, '#d8b4fe', 6);
    _taurusRing(x, y, 20, TAURUS_BLAST_RADIUS * 0.75, 0.6, '#93c5fd', 3);
    for (const c of ['#c084fc', '#93c5fd', TAURUS_FX_IVORY]) _taurusShards(x, y, c, 16, 330);
}

function _taurusFxRam(x, y, heading) {
    _taurusCut(x, y, heading + Math.PI / 4, 170, 1.4, 0.34);
    _taurusCut(x, y, heading - Math.PI / 4, 170, 1.4, 0.34);
    _taurusRing(x, y, 12, 84, 0.32, TAURUS_FX_GOLD, 4);
    _taurusShards(x, y, TAURUS_FX_GOLD, 9, 300, heading, 2);
}

function _taurusFxGather() { _taurusFx.hoof = 0; }

// The body bursts along its own outline, in the colours of the four who made it
function _taurusFxOutro() {
    const b = window._taurusView.bull, u = b.width / TAURUS_FX_BULL_UNITS, cos = Math.cos(b.angle), sin = Math.sin(b.angle);
    for (let i = 0; i < 20; i++) {
        const along = (Math.random() - 0.5) * 380 * u, side = (Math.random() - 0.5) * 230 * u;
        const c = i % 5 === 4 ? TAURUS_FX_GOLD : TAURUS_FX_ROLE[TAURUS_FX_ROLES[i % 5]];
        _taurusShards(b.x + cos * along - sin * side, b.y + sin * along + cos * side, c, 4, 190);
    }
    _taurusRing(b.x, b.y, 40 * u, 420 * u, 0.5, TAURUS_FX_GOLD, 5);
}

function _taurusFxUpdate(deltaTime) {
    const dt = deltaTime / 1000, drag = Math.pow(0.1, dt), v = window._taurusView;
    for (const p of _taurusFx.shards) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
        p.vx *= drag; p.vy *= drag;
    }
    for (const r of _taurusFx.rings) if (r.life > 0) r.life -= dt;
    for (const c of _taurusFx.cuts) if (c.life > 0) c.life -= dt;
    if (v.phase !== 'charge') return;
    // every stride kicks up glass behind the hooves
    const step = Math.floor(v.bull.dist / (TAURUS_FX_STRIDE / 2));
    if (step <= _taurusFx.hoof) return;
    _taurusFx.hoof = step;
    const b = v.bull, side = (step % 2 ? 1 : -1) * b.width * 0.2, back = b.length * 0.35;
    const x = b.x - Math.cos(b.angle) * back - Math.sin(b.angle) * side, y = b.y - Math.sin(b.angle) * back + Math.cos(b.angle) * side;
    _taurusShards(x, y, '#9df07a', 6, 220, b.angle + Math.PI, 1.6);
    _taurusRing(x, y, 6, 48, 0.4, '#9df07a', 2.5);
}

function _taurusDrawPools(ctx) {
    ctx.save();
    ctx.lineWidth = 1.1; ctx.strokeStyle = TAURUS_FX_IVORY;
    for (const p of _taurusFx.shards) {
        if (p.life <= 0) continue;
        const a = p.life / p.max, c = Math.cos(p.rot) * p.s, s = Math.sin(p.rot) * p.s;
        ctx.beginPath();
        ctx.moveTo(p.x + c, p.y + s);
        ctx.lineTo(p.x - s * (0.7 + p.skew), p.y + c * (0.7 + p.skew));
        if (p.quad) ctx.lineTo(p.x - c * 0.8, p.y - s * 0.8);
        ctx.lineTo(p.x + s * 0.55, p.y - c * 0.55);
        ctx.closePath();
        ctx.globalAlpha = a * 0.6; ctx.fillStyle = p.c; ctx.fill();
        ctx.globalAlpha = a; ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const r of _taurusFx.rings) {
        if (r.life <= 0) continue;
        const t = 1 - r.life / r.max, q = r.from + (r.to - r.from) * _taurusOut(t);
        ctx.strokeStyle = r.c;
        ctx.globalAlpha = (1 - t) * 0.9; ctx.lineWidth = Math.max(0.6, r.w * (1 - t));
        ctx.beginPath(); ctx.arc(r.x, r.y, q, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = (1 - t) * 0.25; ctx.lineWidth = r.w * 3;
        ctx.beginPath(); ctx.arc(r.x, r.y, q * 0.95, 0, Math.PI * 2); ctx.stroke();
    }
    for (const c of _taurusFx.cuts) {
        if (c.life <= 0) continue;
        const t = 1 - c.life / c.max, k = c.len / 300 * (0.5 + 0.5 * _taurusOut(t * 4));
        ctx.save();
        ctx.translate(c.x, c.y); ctx.rotate(c.a);
        ctx.globalAlpha = Math.min(1, (1 - t) * 1.6);
        _taurusPut(ctx, _taurusFx.s.cut, 0, 0, k, c.w * (1 - t));
        ctx.restore();
    }
    ctx.restore();
}

// Gravity Seal

function _taurusDrawSealWheels(ctx, seal, gfx) {
    const s = _taurusFx.s, lit = seal.blownMs < 0, spin = gfx.reduced ? 0.15 : 1, age = seal.age;
    // three wheels turn like a lock, each clicks into place a beat after the one before
    const a = _taurusOut(age / 260), b = _taurusOut((age - 90) / 260), c = _taurusOut((age - 180) / 280);
    ctx.save(); ctx.rotate((age / 2600 + (1 - a) * 1.4) * spin); ctx.globalAlpha *= a; _taurusPut(ctx, s.sealWheel, 0, 0, 1.25 - a * 0.25); ctx.restore();
    if (gfx.lvl < 4) { ctx.save(); ctx.rotate(-(age / 1700 + (1 - b) * 1.8) * spin); ctx.globalAlpha *= b; _taurusPut(ctx, s.sealRunes, 0, 0, 1.3 - b * 0.3); ctx.restore(); }
    ctx.save(); ctx.rotate(lit ? (1 - c) * 2 * spin : 0); ctx.globalAlpha *= c; _taurusPut(ctx, s.sealCore, 0, 0, 0.4 + c * 0.6); ctx.restore();
}

function _taurusDrawSeal(ctx, seal) {
    const gfx = _saGfx(), blown = seal.blownMs >= 0, R = TAURUS_PULL_RADIUS;
    const fade = blown ? 1 - _taurusClamp(seal.blownMs / 520) : 1 - _taurusClamp((seal.age - TAURUS_SEAL_FADE_MS) / TAURUS_SEAL_FADE_LEN_MS);
    if (fade <= 0) return;
    ctx.save();
    ctx.translate(seal.x, seal.y);
    ctx.globalAlpha = fade * 0.68 * gfx.bright;
    if (!blown) {
        _taurusPut(ctx, _taurusFx.s.well, 0, 0, _taurusOut(seal.age / 300) * (1 + Math.sin(seal.age / 130) * 0.02));
        _taurusDrawSealWheels(ctx, seal, gfx);
        // space runs down the well while the pull lasts
        if (seal.age < TAURUS_PULL_MS && gfx.lvl < 3) {
            ctx.strokeStyle = '#e3c4ff'; ctx.lineWidth = 1.6;
            const n = gfx.reduced ? 8 : 26;
            for (let i = 0; i < n; i++) {
                const t = (seal.age / 520 + i * 0.381) % 1, r = R * (1 - t * t), a = i * 2.4 + t * 1.1;
                ctx.globalAlpha = Math.sin(t * Math.PI) * 0.8;
                ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a + 0.1) * r * 0.82, Math.sin(a + 0.1) * r * 0.82); ctx.stroke();
            }
        }
        ctx.restore();
        return;
    }
    // cut in two: the halves slide apart along the blade, then fade
    const slip = _taurusOut(seal.blownMs / 300) * 34;
    for (let half = -1; half <= 1; half += 2) {
        ctx.save();
        ctx.rotate(seal.cut);
        ctx.translate(half * slip, half * slip * 0.45);
        ctx.beginPath(); ctx.rect(-R * 1.2, half < 0 ? -R * 1.2 : 0, R * 2.4, R * 1.2); ctx.clip();
        ctx.rotate(-seal.cut);
        _taurusDrawSealWheels(ctx, seal, gfx);
        ctx.restore();
    }
    ctx.restore();
}

// The bull

// Four ribbons in the hero colours, braided behind the body and as long as the run so far
function _taurusDrawBraid(ctx, b, u, gfx) {
    const len = Math.min(620 * u, Math.max(0, b.dist)), segs = gfx.lvl >= 3 ? 12 : 26, top = 120 * u;
    if (len < 20) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
        ctx.fillStyle = TAURUS_FX_ROLE[TAURUS_FX_ROLES[i]];
        for (let pass = 0; pass < 2; pass++) {
            const wide = (pass ? 5 : 17) * u;
            ctx.globalAlpha = pass ? 0.95 : 0.42;
            ctx.beginPath();
            // down one edge, back up the other, both close to a point at the far end
            for (let k = 0; k <= segs * 2 + 1; k++) {
                const down = k <= segs, t = (down ? k : segs * 2 + 1 - k) / segs;
                const x = Math.sin(t * 7 + i * Math.PI / 2 - b.dist / (150 * u)) * 78 * u * (1 - t * 0.55);
                ctx.lineTo(x + (down ? wide : -wide) * (1 - t), top + len * t);
            }
            ctx.fill();
        }
    }
    ctx.restore();
}

// Cells of cracked space, fixed where the bull passed
function _taurusDrawCracks(ctx, b, u) {
    const gap = 58 * u;
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 9; k++) {
        const at = Math.floor(b.dist / gap) - k;
        if (at < 0) break;
        const y = b.dist - at * gap - 120 * u, t = (k + 1) / 10;
        for (let side = -1; side <= 1; side += 2) {
            const x = side * (196 + ((at * 37) % 5) * 13) * u, r = (24 + (at * 53 % 3) * 8) * u * (1 + t * 0.4);
            ctx.save();
            ctx.translate(x + side * t * 26 * u, y); ctx.rotate(at * 1.7 * t);
            ctx.globalAlpha = (1 - t) * 0.75;
            ctx.beginPath();
            // each cell comes apart as it ages
            for (let i = 0; i < 6; i++) {
                const a = i * Math.PI / 3, m = a + Math.PI / 3 * (1 - t * 0.6);
                ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(m) * r, Math.sin(m) * r);
            }
            ctx.strokeStyle = at % 2 ? '#9df07a' : TAURUS_FX_GOLD; ctx.stroke();
            ctx.restore();
        }
    }
}

function _taurusDrawLeg(ctx, x, y, reach, splay, back, u) {
    ctx.save();
    ctx.translate(x * u, y * u);
    ctx.rotate((back ? Math.PI : 0) + splay);
    const k = 0.55 + 0.45 * reach;
    ctx.drawImage(_taurusFx.s.leg, -40 * u, -150 * u * k, 80 * u, 190 * u * k);
    ctx.restore();
}

function _taurusDrawLegs(ctx, v, u, gfx) {
    const run = v.phase === 'charge' && !gfx.reduced, p = v.bull.dist / (TAURUS_FX_STRIDE * Math.max(0.6, u)) * Math.PI * 2;
    // while it takes shape the right hoof scrapes the ground
    const paw = v.phase === 'gather' ? Math.max(0, Math.sin((v.phaseMs - 440) / 160 * Math.PI)) * (v.phaseMs > 440 ? 1 : 0) : 0;
    const wave = o => run ? 0.5 + 0.5 * Math.sin(p + o) : 0.35;
    _taurusDrawLeg(ctx, -66, 150, wave(Math.PI), 0.16, true, u);
    _taurusDrawLeg(ctx, 66, 150, wave(Math.PI + 0.7), -0.16, true, u);
    _taurusDrawLeg(ctx, -92, -58, wave(0), -0.2, false, u);
    _taurusDrawLeg(ctx, 92, -58, run ? wave(0.7) : 0.35 + paw * 0.65, 0.2, false, u);
}

function _taurusDrawTail(ctx, v, u) {
    const t = v.bull.dist / (90 * u) + v.phaseMs / 160, x = Math.sin(t) * 34 * u;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0c4234'; ctx.lineWidth = 11 * u;
    ctx.beginPath(); ctx.moveTo(0, 222 * u); ctx.quadraticCurveTo(-x * 0.6, 262 * u, x, 300 * u); ctx.stroke();
    ctx.strokeStyle = '#9df07a'; ctx.lineWidth = 4 * u; ctx.stroke();
    ctx.fillStyle = TAURUS_FX_GOLD;
    ctx.beginPath(); ctx.moveTo(x - 9 * u, 294 * u); ctx.quadraticCurveTo(x * 1.5, 320 * u, x * 1.9, 350 * u); ctx.quadraticCurveTo(x * 1.1 + 14 * u, 322 * u, x + 9 * u, 294 * u); ctx.fill();
}

// The constellation draws itself star by star before the body fills in
function _taurusDrawSketch(ctx, t, u) {
    const n = _TAURUS_EDGES.length, k = 1.55 * u, oy = 34 * u;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = TAURUS_FX_GOLD; ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
        const e = _taurusClamp(t * n - i);
        if (e <= 0) break;
        const a = _TAURUS_STARS[_TAURUS_EDGES[i][0]], b = _TAURUS_STARS[_TAURUS_EDGES[i][1]];
        ctx.moveTo(a[0] * k, a[1] * k + oy); ctx.lineTo((a[0] + (b[0] - a[0]) * e) * k, (a[1] + (b[1] - a[1]) * e) * k + oy);
    }
    ctx.stroke();
    for (let i = 0; i < _TAURUS_STARS.length; i++) {
        const e = _taurusClamp(t * n - i + 1);
        if (e <= 0) break;
        _taurusPut(ctx, i === _TAURUS_ALDEBARAN ? _taurusFx.s.eye : _taurusFx.s.flare, _TAURUS_STARS[i][0] * k, _TAURUS_STARS[i][1] * k + oy, i === _TAURUS_ALDEBARAN ? 0.8 : 0.75 - e * 0.45);
    }
    ctx.restore();
}

function _taurusDrawHead(ctx, v, u, horns, eyes) {
    const s = _taurusFx.s, charge = v.phase === 'charge' ? v.phaseMs / TAURUS_CHARGE_MS : 0;
    // head low through the windup and the run, thrown up at the end
    const duck = v.phase === 'gather' ? _taurusInOut((v.phaseMs - 440) / 160) : v.phase === 'charge' ? 1 : 1 - _taurusOut(v.phaseMs / 180) * 1.8;
    const nod = v.phase === 'charge' ? Math.sin(v.bull.dist / (TAURUS_FX_STRIDE * u) * Math.PI * 2) * 5 * u * charge : 0;
    ctx.save();
    ctx.translate(0, (TAURUS_FX_NECK_Y - duck * 12) * u + nod);
    ctx.scale(1, 0.92 + duck * 0.08);
    if (horns > 0) { ctx.save(); ctx.globalAlpha *= Math.min(1, horns * 1.5); _taurusPut(ctx, s.horns, 0, 0, u * (0.35 + 0.65 * horns)); ctx.restore(); }
    _taurusPut(ctx, s.head, 0, 0, u);
    if (eyes > 0) {
        ctx.globalCompositeOperation = 'lighter';
        const flick = 1 + Math.sin(v.phaseMs / 45) * 0.08;
        ctx.globalAlpha *= eyes;
        _taurusPut(ctx, s.eye, -41 * u, -50 * u, 1.1 * u * flick);
        // Aldebaran burns brighter than the other eye
        _taurusPut(ctx, s.eye, 41 * u, -50 * u, (1.9 + (1 - eyes) * 2) * u * flick);
    }
    ctx.restore();
}

function _taurusDrawBull(ctx, v) {
    const b = v.bull, gfx = _saGfx(), u = b.width / TAURUS_FX_BULL_UNITS, s = _taurusFx.s;
    const gather = v.phase === 'gather', out = v.phase === 'outro' ? _taurusClamp(v.phaseMs / 260) : 0;
    if (out >= 1) return;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle + Math.PI / 2);
    ctx.scale(1 + out * 0.08, 1 + out * 0.08);
    ctx.globalAlpha = 1 - out;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.4 * (gather ? v.phaseMs / TAURUS_GATHER_MS : 1); _taurusPut(ctx, s.green, 0, 20 * u, 5.4 * u); ctx.restore();
    if (gather && !gfx.reduced) _taurusDrawSketch(ctx, v.phaseMs / 330, u);
    const fill = gather ? _taurusInOut((v.phaseMs - 230) / 270) : 1;
    if (v.phase === 'charge' && gfx.lvl < 4) {
        _taurusDrawBraid(ctx, b, u, gfx);
        if (!gfx.reduced) _taurusDrawCracks(ctx, b, u);
    }
    ctx.globalAlpha = 1 - out;
    if (fill > 0) {
        ctx.save();
        if (gfx.reduced) ctx.globalAlpha *= fill;
        else if (fill < 1) { ctx.beginPath(); ctx.rect(-300 * u, -330 * u, 600 * u, 700 * u * fill); ctx.clip(); }
        _taurusDrawTail(ctx, v, u);
        _taurusDrawLegs(ctx, v, u, gfx);
        // the back rises and falls with the stride
        const heave = v.phase === 'charge' && !gfx.reduced ? 1 + Math.sin(b.dist / (TAURUS_FX_STRIDE * u) * Math.PI * 2) * 0.025 : 1;
        _taurusPut(ctx, s.body, 0, 0, u * (2 - heave), u * heave);
        _taurusDrawHead(ctx, v, u, gather ? _taurusOut((v.phaseMs - 360) / 200) : 1, gather ? _taurusClamp((v.phaseMs - 460) / 100) : 1);
        ctx.restore();
        if (fill < 1 && !gfx.reduced) { ctx.globalCompositeOperation = 'lighter'; _taurusPut(ctx, s.cut, 0, (-330 + 700 * fill) * u, 1.25 * u, 1.2); ctx.globalCompositeOperation = 'source-over'; }
    }
    if (v.phase === 'charge') {
        const go = _taurusClamp((v.phaseMs / TAURUS_CHARGE_MS - TAURUS_BULL_WINDUP) * 6);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = go * 0.85 * gfx.bright;
        _taurusPut(ctx, s.cone, 0, -250 * u, u * (1.02 + (gfx.reduced ? 0 : Math.sin(b.dist / 19) * 0.04)));
    }
    ctx.restore();
}

function _taurusDrawMeter(ctx, v) {
    const gfx = _saGfx(), n = 8, from = Math.PI * 0.16, span = Math.PI * 0.68, r = 54, full = v.meter >= 1;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.globalAlpha = gfx.bright;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,211,106,0.22)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, r, from, from + span); ctx.stroke();
    if (v.meter > 0.01) {
        ctx.strokeStyle = 'rgba(255,190,70,0.35)'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(0, 0, r, from + span * (1 - v.meter), from + span); ctx.stroke();
        ctx.strokeStyle = TAURUS_FX_GOLD; ctx.lineWidth = 2.5; ctx.stroke();
    }
    for (let i = 0; i < n; i++) {
        const a = from + span * (1 - i / (n - 1)), on = v.meter >= (i + 0.5) / n;
        const eye = i === 5;
        ctx.globalAlpha = gfx.bright * (on ? 1 : 0.35);
        _taurusPut(ctx, eye ? _taurusFx.s.eye : _taurusFx.s.flare, Math.cos(a) * r, Math.sin(a) * r, on ? 0.3 : 0.16);
    }
    if (full) {
        ctx.globalAlpha = gfx.bright; ctx.strokeStyle = TAURUS_FX_IVORY; ctx.lineWidth = 3.5;
        for (let side = -1; side <= 1; side += 2) {
            const x = side * Math.cos(from) * r, y = Math.sin(from) * r;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + side * 14, y - 12, x + side * 5, y - 34); ctx.stroke();
        }
    }
    ctx.restore();
}

function _taurusFxDrawUnder(ctx) {
    if (!_hasBuff('hiep_luc')) return;
    _taurusSprites();
    const v = window._taurusView;
    if (v.seal) _taurusDrawSeal(ctx, v.seal);
    for (const z of window._yuushaDotZones || []) _taurusDrawZone(ctx, z);
    if (v.phase !== 'off') _taurusDrawBull(ctx, v);
    _taurusDrawMeter(ctx, v);
}

// Mage zone: two rune wheels lying flat in space
function _taurusDrawZone(ctx, z) {
    const gfx = _saGfx(), age = z.maxLife - z.life, spin = gfx.reduced ? 0.2 : 1;
    const a = Math.min(1, age / 160, z.life / 500), k = 0.6 + 0.4 * _taurusOut(age / 240);
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.scale(k, k * 0.5);
    ctx.globalAlpha = a * 0.32; _taurusPut(ctx, _taurusFx.s.aura.Mage, 0, 0, 1.9);
    ctx.globalAlpha = a * (z._roleMatch ? 0.85 : 0.55) * gfx.bright;
    ctx.save(); ctx.rotate(age / 1500 * spin); _taurusPut(ctx, _taurusFx.s.zoneWheel, 0, 0); ctx.restore();
    ctx.rotate(-age / 1000 * spin); _taurusPut(ctx, _taurusFx.s.zoneRunes, 0, 0);
    ctx.restore();
    if (gfx.lvl >= 3 || gfx.reduced) return;
    // glyph sparks climb out of the ring
    ctx.save(); ctx.fillStyle = z._roleMatch ? '#f3ddff' : '#c99bff';
    for (let i = 0; i < 7; i++) {
        const t = (age / 900 + i * 0.37) % 1, q = i * 2.4 + 0.6;
        ctx.globalAlpha = Math.sin(t * Math.PI) * a * 0.9;
        ctx.fillRect(z.x + Math.cos(q) * z.radius * 0.75, z.y + Math.sin(q) * z.radius * 0.36 - t * 46, 2, 7);
    }
    ctx.restore();
}

// The squad

// Pose of an attack: a dip back, a snap forward, then a slow settle. Range about -0.4..1.
function _taurusKick(ms, len) {
    const t = ms / len;
    if (t < 0 || t >= 1) return 0;
    if (t < 0.2) return -0.4 * _taurusInOut(t / 0.2);
    if (t < 0.32) return -0.4 + 1.4 * _taurusOut((t - 0.2) / 0.12);
    return 1 - _taurusInOut((t - 0.32) / 0.68);
}

function _taurusHeroKick(s, v, now) {
    if (v.chain === s.role.toLowerCase()) return _taurusKick(v.chainMs, 460);
    if (s.state !== 'active' || s.role === 'Marksman') return 0;
    return _taurusKick(now - s.activeStart, s.role === 'Tank' ? 300 : s.role === 'Support' ? 550 : 700);
}

function _taurusDrawBowString(ctx, s, now, great) {
    const pull = great ? 1 : s.state === 'active' ? 0 : _taurusClamp((now - s.lastShot) / s.arrowCycle());
    const y = -23 + pull * 11;
    ctx.strokeStyle = TAURUS_FX_IVORY; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-29, -23); ctx.lineTo(0, y); ctx.lineTo(29, -23); ctx.stroke();
    if (pull < 0.25) return;
    ctx.save(); ctx.translate(0, y - 19); ctx.rotate(-Math.PI / 2); ctx.globalAlpha *= pull; _taurusPut(ctx, _taurusFx.s.arrow, -6, 0, 0.75); ctx.restore();
}

function _taurusDrawGear(ctx, s, v, now, kick) {
    const spr = _taurusFx.s;
    if (s.role === 'Tank') {
        _taurusPut(ctx, spr.shield, -17, -2 - kick * 9, 0.95);
        const charge = _taurusClamp((s.absorb || 0) / 100);
        if (charge > 0.02) {
            // the shield rim lights up as the Tank soaks
            ctx.save(); ctx.translate(-17, -2 - kick * 9); ctx.globalAlpha *= 0.35 + charge * 0.65; ctx.scale(0.95, 0.95); ctx.strokeStyle = 'rgba(255,211,106,0.4)'; ctx.lineWidth = 5; ctx.stroke(_TAURUS_SHIELD);
            ctx.strokeStyle = TAURUS_FX_GOLD; ctx.lineWidth = 2; ctx.stroke(_TAURUS_SHIELD); ctx.restore();
        }
    } else if (s.role === 'Support') {
        ctx.save(); ctx.translate(19, 3 - kick * 7); ctx.rotate(0.1 + kick * 0.18); _taurusPut(ctx, spr.staff, 0, 0); ctx.restore();
        const glow = Math.max(0, kick);
        if (glow > 0) { ctx.save(); ctx.globalAlpha *= glow; _taurusPut(ctx, spr.flare, 23, -34 - kick * 7, 0.9); ctx.restore(); }
        ctx.save(); ctx.translate(0, -36); ctx.strokeStyle = '#b8ffd0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, 13, 4.4, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(74,222,128,0.35)'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
    } else if (s.role === 'Marksman') {
        const recoil = s.state === 'active' ? (1 - _taurusClamp((now - s.activeStart) / 120)) * 3 : 0;
        ctx.save(); ctx.translate(0, recoil - kick * 5);
        _taurusPut(ctx, spr.bow, 0, -31);
        _taurusDrawBowString(ctx, s, now, v.chain === 'mage' && v.chainMs > 250);
        ctx.restore();
    } else {
        _taurusPut(ctx, spr.book, -23, 0 + Math.sin(now / 420) * 2.5 - kick * 8, 0.95);
        if (kick > 0) { ctx.save(); ctx.globalAlpha *= kick; _taurusPut(ctx, spr.aura.Mage, -23, -8, 0.5); ctx.restore(); }
    }
}

function _taurusDrawHero(ctx, s, v, now) {
    const spr = _taurusFx.s, gfx = _saGfx(), i = TAURUS_FX_ROLES.indexOf(s.role), col = TAURUS_FX_ROLE[s.role];
    const spawn = _taurusClamp((now - s.spawnStart) / 300);
    if (spawn <= 0) return;
    const kick = _taurusHeroKick(s, v, now), bob = Math.sin(now / 420 + i * 1.6) * 1.6;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.save(); ctx.translate(0, 25); ctx.scale(spawn, spawn * 0.36); ctx.rotate(now / 1800 * (i % 2 ? -1 : 1) * (gfx.reduced ? 0.2 : 1)); _taurusPut(ctx, spr.disc[s.role], 0, 0, 1 + Math.max(0, kick) * 0.35); ctx.restore();
    ctx.globalAlpha = 0.34 + Math.max(0, kick) * 0.5; _taurusPut(ctx, spr.aura[s.role], 0, 0, 0.85);
    ctx.globalAlpha = 1;
    ctx.save();
    // the scan line climbs from the disc, the hero exists only below it
    if (spawn < 1) { ctx.beginPath(); ctx.rect(-46, 34 - 86 * spawn, 92, 90 * spawn); ctx.clip(); }
    ctx.translate(0, bob - kick * 5);
    ctx.rotate((s.role === 'Tank' ? 0.1 : s.role === 'Mage' ? -0.05 : 0.04) * kick);
    _taurusPut(ctx, spr[s.role], 0, 0);
    _taurusDrawGear(ctx, s, v, now, kick);
    ctx.restore();
    if (spawn < 1) {
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineWidth = 1.4;
        for (let k = -2; k <= 2; k++) {
            ctx.beginPath();
            for (let q = 0; q <= 6; q++) { const a = q * Math.PI / 3 + Math.PI / 6; ctx.lineTo(k * 13 + Math.cos(a) * 7.5, 34 - 86 * spawn + Math.sin(a) * 7.5); }
            ctx.stroke();
        }
        _taurusPut(ctx, spr.cut, 0, 34 - 86 * spawn, 0.3, 0.6);
        ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = spawn;
    ctx.fillStyle = 'rgba(6,10,24,0.75)'; ctx.fillRect(-17, 35, 34, 5);
    const hp = _taurusClamp(s.hp / s.maxHp);
    ctx.fillStyle = hp < 0.35 ? '#ef4444' : col; ctx.fillRect(-16, 36, 32 * hp, 3);
    ctx.restore();
    if (s.role === 'Support' && s.state === 'active') _taurusDrawHealRibbons(ctx, s, now);
}

function _taurusDrawHealRibbons(ctx, s, now) {
    const t = (now - s.activeStart) / 550, head = _taurusInOut(t * 1.6), tail = _taurusInOut(t * 1.6 - 0.5);
    ctx.save(); ctx.lineCap = 'round';
    for (const g of s.healTargets || []) {
        const ax = s.x + 23, ay = s.y - 34, mx = (ax + g.x) / 2, my = Math.min(ay, g.y) - 46;
        for (let pass = 0; pass < 2; pass++) {
            ctx.strokeStyle = pass ? '#eafff0' : 'rgba(34,197,94,0.45)'; ctx.lineWidth = pass ? 1.8 : 6;
            ctx.beginPath();
            for (let k = 0; k <= 10; k++) {
                const q = tail + (head - tail) * k / 10, o = 1 - q;
                ctx.lineTo(o * o * ax + 2 * o * q * mx + q * q * g.x, o * o * ay + 2 * o * q * my + q * q * g.y);
            }
            ctx.stroke();
        }
    }
    ctx.restore();
}

// Mage crystal: circles the caster, then dives with a tail of its own echoes
function _taurusDrawCrystal(ctx, s) {
    const c = s.crystal;
    if (c.exploded) return;
    const t = c.active ? _taurusClamp((performance.now() - c.flyStart) / YUUSHA_CRYSTAL_FLY_MS) : 0, big = c.active && c._roleMatch ? 1.5 : 1;
    ctx.save();
    for (let i = c.active ? 5 : 0; i >= 0; i--) {
        const q = Math.max(0, t - i * 0.05), e = q * q, x = c.x + (c.targetX - c.x) * e, y = c.y + (c.targetY - c.y) * e, r = (c.active ? 9 - i : 5.5) * big;
        ctx.globalAlpha = i ? 0.4 - i * 0.06 : 1;
        if (!i) _taurusPut(ctx, _taurusFx.s.aura.Mage, x, y, 0.34 * big);
        ctx.fillStyle = i ? '#a855f7' : '#f3ddff';
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.6, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.6, y); ctx.closePath(); ctx.fill();
        if (!i) { ctx.fillStyle = '#9333ea'; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.6, y); ctx.lineTo(x, y + r); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
}

// Four lights twist round each other on the way into the bull, and fall straight home on the way out
function _taurusDrawStreams(ctx, squad, v) {
    const into = v.phase === 'gather', b = v.bull, t = v.phaseMs / (into ? 400 : 260), gfx = _saGfx();
    if (t > 1.5) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < squad.length; i++) {
        const s = squad[i];
        if (s.hp <= 0) continue;
        let px = 0, py = 0;
        ctx.strokeStyle = TAURUS_FX_ROLE[s.role];
        for (let k = 0; k <= 9; k++) {
            const q = _taurusInOut(t - k * 0.045), swirl = into && !gfx.reduced ? Math.sin(q * Math.PI) * 60 : 0, a = q * 7 + i * Math.PI / 2;
            const f = into ? q : 1 - q, x = s.x + (b.x - s.x) * f + Math.cos(a) * swirl, y = s.y + (b.y - s.y) * f + Math.sin(a) * swirl;
            if (k) { ctx.globalAlpha = 1 - k / 10; ctx.lineWidth = 11 - k; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); }
            else if (q < 1) { ctx.globalAlpha = 1; _taurusPut(ctx, _taurusFx.s.aura[s.role], x, y, 0.6); _taurusPut(ctx, _taurusFx.s.flare, x, y, 0.55); }
            px = x; py = y;
        }
    }
    ctx.restore();
}

function _taurusFxDrawSquad(ctx) {
    if (!_hasBuff('doi_hinh_chien')) return;
    _taurusSprites();
    const squad = window._yuushaSquad || [], v = window._taurusView, now = performance.now();
    if (v && (v.phase === 'gather' || v.phase === 'outro')) _taurusDrawStreams(ctx, squad, v);
    if (typeof _taurusSquadAway === 'function' && _taurusSquadAway()) return;
    for (const s of squad) {
        if (s.hp <= 0) continue;
        _taurusDrawHero(ctx, s, v, now);
        if (s.role === 'Mage' && now > s.spawnStart + 300) _taurusDrawCrystal(ctx, s);
    }
}

// Chain Strike

// The turn passes along a line with square corners, and the next hero lights up as it lands
function _taurusDrawRelay(ctx, v) {
    const i = TAURUS_FX_BEATS.indexOf(v.chain);
    if (i < 1 || v.chainMs > 420) return;
    const from = _taurusMember(TAURUS_FX_TURN[i - 1]), to = _taurusMember(TAURUS_FX_TURN[i]);
    if (!to) return;
    const t = _taurusOut(v.chainMs / 150), fade = 1 - _taurusClamp((v.chainMs - 150) / 270);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (from) {
        const y = Math.min(from.y, to.y) - 62, up = from.y - 30 - y, across = Math.abs(to.x - from.x), down = to.y - 30 - y;
        let left = (up + across + down) * t;
        const a = Math.min(up, left); left -= a;
        const b = Math.min(across, left); left -= b;
        for (let pass = 0; pass < 2; pass++) {
            ctx.strokeStyle = pass ? TAURUS_FX_IVORY : TAURUS_FX_GOLD; ctx.lineWidth = pass ? 1.6 : 6; ctx.globalAlpha = fade * (pass ? 1 : 0.35);
            ctx.beginPath(); ctx.moveTo(from.x, from.y - 30); ctx.lineTo(from.x, from.y - 30 - a);
            if (b > 0) ctx.lineTo(from.x + Math.sign(to.x - from.x) * b, y);
            if (left > 0) ctx.lineTo(to.x, y + left);
            ctx.stroke();
        }
    }
    ctx.globalAlpha = fade;
    _taurusPut(ctx, _taurusFx.s.flare, to.x, to.y - 30, 0.6 + (1 - fade) * 0.5);
    ctx.restore();
}

const TAURUS_FX_BEATS = ['mage', 'marksman', 'tank', 'support'];
const TAURUS_FX_TURN = ['Mage', 'Marksman', 'Tank', 'Support'];

function _taurusDrawArrow(ctx, spr, x, y, vx, vy, k = 1) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.atan2(vy, vx));
    _taurusPut(ctx, spr, -spr.w * k / 2 + 8, 0, k);
    ctx.restore();
}

function _taurusDrawBlade(ctx, x, y, angle, r, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle); ctx.globalAlpha = alpha;
    _taurusPut(ctx, _taurusFx.s.blade, 0, 0, r / 120);
    ctx.restore();
}

function _taurusDrawSlash(ctx, s) {
    if (s.hold <= 0) { _taurusDrawBlade(ctx, s.x, s.y, s.angle, TAURUS_SLASH_REACH * Math.min(1, 0.6 + s.age / 400), 1); return; }
    // the blade lights up before it leaves
    const t = 1 - s.hold / TAURUS_SLASH_WINDUP_MS;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = t;
    _taurusPut(ctx, _taurusFx.s.aura.Tank, s.x, s.y, 0.6 + t);
    ctx.translate(s.x + 22, s.y); ctx.rotate(-Math.PI / 2); _taurusPut(ctx, _taurusFx.s.cut, 0, 0, 0.2 + t * 0.35, 1);
    ctx.restore();
}

function _taurusDrawWave(ctx, w) {
    const a = 1 - _taurusClamp(w.r / w.reach);
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.globalAlpha = a * 0.22; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = a * 0.95; ctx.lineWidth = 2.4; ctx.stroke();
    // leaves ride the front
    ctx.fillStyle = '#bbf7d0';
    for (let i = 0; i < 18; i++) {
        const q = i / 18 * Math.PI * 2 + w.r / 500, x = w.x + Math.cos(q) * w.r, y = w.y + Math.sin(q) * w.r, tx = Math.cos(q), ty = Math.sin(q);
        ctx.beginPath(); ctx.moveTo(x + tx * 11, y + ty * 11); ctx.quadraticCurveTo(x - ty * 6, y + tx * 6, x - tx * 8, y - ty * 8); ctx.quadraticCurveTo(x + ty * 6, y - tx * 6, x + tx * 11, y + ty * 11); ctx.fill();
    }
    ctx.restore();
}

function _taurusFxDrawOver(ctx) {
    if (!_hasBuff('hiep_luc')) return;
    const v = window._taurusView, s = _taurusFx.s;
    for (const b of window._yuushaBlades || []) _taurusDrawBlade(ctx, b.x, b.y, b.angle, b.height / 2, Math.max(0, b.life));
    for (const p of window._yuushaProjectiles || []) _taurusDrawArrow(ctx, s.arrow, p.x, p.y, p.vx, p.vy);
    for (const a of v.arrows) _taurusDrawArrow(ctx, a.great ? s.great : s.arrow, a.x, a.y, a.vx, a.vy, a.great ? 1 : 1.5);
    if (v.slash) _taurusDrawSlash(ctx, v.slash);
    if (v.wave) _taurusDrawWave(ctx, v.wave);
    if (v.chain !== 'off') _taurusDrawRelay(ctx, v);
    _taurusDrawPools(ctx);
}
