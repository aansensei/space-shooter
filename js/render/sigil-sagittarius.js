// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Sagittarius Eight Stars & Celestial Union VFX renderer.
// Reads window._sagUnionView only. Zero per-frame allocations, zero shadowBlur, zero ctx.filter.

// Real Sagittarius "Teapot" asterism coordinates in local pixels around center (0, 0).
// 0: Kaus Australis, 1: Ascella, 2: Tau, 3: Nunki, 4: Phi, 5: Kaus Borealis, 6: Kaus Media, 7: Alnasl.
const _SAG_POS = [
    [-11, 15], [13, 13], [28, -1], [20, -11],
    [7, -4], [-5, -17], [-16, -1], [-30, 3]
];
const _SAG_STAR_WEIGHT = [1.14, 1.04, 0.92, 1.16, 0.96, 1.08, 1.04, 1.12];
const _SAG_LINES = [
    [7, 6], [7, 0], [6, 0], [6, 5], [5, 4], [6, 4],
    [4, 1], [0, 1], [4, 3], [3, 2], [2, 1]
];

// Original astral archer constellation nodes framing the ship (center kept hollow for hull readability).
const _SAG_ARCHER_NODES = [
    [-54, -22], [-38, -36], [-24, -46], [0, -54], [24, -46], [38, -36], [54, -22],
    [-46, 6], [-62, 22], [-34, 24], [34, 24], [62, 22], [46, 6]
];
const _SAG_ARCHER_EDGES = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6],
    [0, 7], [7, 8], [7, 9], [6, 12], [12, 11], [12, 10]
];

const _SAG_FX_CAP = 64;
const _SAG_PT_CAP = 128;
const _SAG_MANE_LEN = 10;

// Deterministic fast xorshift PRNG for reproducible sparkles without GC.
let _sagRngState = 0x51a7f3c9;
function _sagRand() {
    _sagRngState ^= _sagRngState << 13;
    _sagRngState ^= _sagRngState >>> 17;
    _sagRngState ^= _sagRngState << 5;
    return (_sagRngState >>> 0) / 4294967296;
}

function _sagGfxLevel() {
    const raw = typeof _gfxLevel !== 'undefined' ? _gfxLevel : (window._gfxLevel || 0);
    return raw < 0 ? 0 : (raw > 4 ? 4 : raw | 0);
}

function _sagFxCalm() {
    if (typeof _saGfx === 'function' && _saGfx().reduced) return true;
    const o = window._fxOpts;
    return !!(o && o.reducedMotion);
}

function _sagEaseOutCubic(t) {
    const u = 1 - (t < 0 ? 0 : t > 1 ? 1 : t);
    return 1 - u * u * u;
}

function _sagEaseOutQuad(t) {
    const u = 1 - (t < 0 ? 0 : t > 1 ? 1 : t);
    return 1 - u * u;
}

// Pre-allocated state and fixed pools; never reallocated during gameplay.
const _sagFx = {
    time: 0,
    sprites: null,
    fxPool: [],
    fxCursor: 0,
    ptPool: [],
    ptCursor: 0,
    maneX: new Float32Array(_SAG_MANE_LEN),
    maneY: new Float32Array(_SAG_MANE_LEN),
    maneInit: false,
    maneTimer: 0,
    ptsX: new Float32Array(8),
    ptsY: new Float32Array(8),
    starFlash: new Float32Array(8),
    aimAngle: -Math.PI / 2,
    prevPhase: 'off',
    extendFlash: 0,
    wakeTimer: 0,
    lastPx: 0,
    lastPy: 0,
    velX: 0,
    velY: 0,
    hasLastPos: false
};

for (let i = 0; i < _SAG_FX_CAP; i++) {
    _sagFx.fxPool.push({
        active: false, kind: 0, x: 0, y: 0, tx: 0, ty: 0,
        cx: 0, cy: 0, life: 0, max: 1, index: 0, angle: 0, scale: 1
    });
}
for (let i = 0; i < _SAG_PT_CAP; i++) {
    _sagFx.ptPool.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0,
        life: 0, max: 1, size: 4, kind: 0, angle: 0
    });
}

// Transient effect kind codes (integers avoid string comparisons in hot loops).
const _SAG_K_FLY = 1;
const _SAG_K_STAR_POP = 2;
const _SAG_K_WAVE = 3;
const _SAG_K_SHATTER = 4;
const _SAG_K_FLARE = 5;
const _SAG_K_EXTEND_WISP = 6;
const _SAG_K_FIN_BURST = 7;

// Particle kind codes: 0 = gold star dust, 1 = blue-white mote, 2 = fire ember, 3 = shatter shard.
function _sagSpawnPt(x, y, vx, vy, life, size, kind, angle) {
    const p = _sagFx.ptPool[_sagFx.ptCursor];
    _sagFx.ptCursor = (_sagFx.ptCursor + 1) % _SAG_PT_CAP;
    p.active = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.max = life > 0 ? life : 1;
    p.size = size; p.kind = kind; p.angle = angle || 0;
}

function _sagAllocFx(kind, x, y, life) {
    const f = _sagFx.fxPool[_sagFx.fxCursor];
    _sagFx.fxCursor = (_sagFx.fxCursor + 1) % _SAG_FX_CAP;
    f.active = true;
    f.kind = kind;
    f.x = x; f.y = y;
    f.tx = x; f.ty = y;
    f.cx = x; f.cy = y;
    f.life = life;
    f.max = life > 0 ? life : 1;
    f.index = 0;
    f.angle = 0;
    f.scale = 1;
    return f;
}

// Offscreen sprite helpers (invoked once during lazy sprite bake).
function _sagMakeCanvas(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'), w, h);
    return c;
}

function _sagPaintRadial(g, cx, cy, r, c0, c1, c2) {
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, c0);
    grad.addColorStop(0.38, c1);
    grad.addColorStop(1, c2);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
}

function _sagPaint4Star(g, x, y, rOuter, rInner, color) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI * 0.25;
        const r = (i & 1) ? rInner : rOuter;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
}

// Bakes every glow, star, crescent, arrow, finisher, bow, and archer crest once.
function _sagFxSprites() {
    if (_sagFx.sprites) return _sagFx.sprites;

    // 1. Radiant amber-gold star (40x40)
    const starGold = _sagMakeCanvas(40, 40, (g) => {
        _sagPaintRadial(g, 20, 20, 19, 'rgba(255,248,220,0.95)', 'rgba(245,168,42,0.42)', 'rgba(255,110,30,0)');
        _sagPaintRadial(g, 20, 20, 9, 'rgba(255,255,255,1)', 'rgba(255,212,110,0.75)', 'rgba(255,165,45,0)');
        g.save();
        g.translate(20, 20);
        g.rotate(Math.PI / 4);
        _sagPaint4Star(g, 0, 0, 9, 1.4, 'rgba(185,228,255,0.75)');
        g.restore();
        _sagPaint4Star(g, 20, 20, 16, 2.3, '#fff9e6');
        _sagPaint4Star(g, 20, 20, 10, 1.6, '#ffffff');
    });

    // 2. Celestial blue-white star (36x36)
    const starBlue = _sagMakeCanvas(36, 36, (g) => {
        _sagPaintRadial(g, 18, 18, 17, 'rgba(235,248,255,0.95)', 'rgba(125,198,255,0.45)', 'rgba(60,130,255,0)');
        _sagPaint4Star(g, 18, 18, 14, 2.0, '#dff3ff');
        _sagPaint4Star(g, 18, 18, 8, 1.4, '#ffffff');
    });

    // 3. Dim unlit star socket for teapot charging slots (20x20)
    const starDim = _sagMakeCanvas(20, 20, (g) => {
        _sagPaintRadial(g, 10, 10, 7, 'rgba(210,230,255,0.28)', 'rgba(245,190,100,0.12)', 'rgba(0,0,0,0)');
        g.strokeStyle = 'rgba(255,222,155,0.34)';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(10, 10, 3.2, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(255,244,215,0.42)';
        g.beginPath();
        g.arc(10, 10, 1.1, 0, Math.PI * 2);
        g.fill();
    });

    // 4. Autoshot piercing crescent (30x42, pointing +X).
    // Gold core, crisp white cutting edge, blue-white outer rim, star glint at tip.
    // Kept translucent on outer halo so dense volleys never hide enemy bullets.
    const crescent = _sagMakeCanvas(30, 42, (g) => {
        const drawArcBlade = (fill, outerX, outerR, innerX, innerR) => {
            g.fillStyle = fill;
            g.beginPath();
            g.arc(outerX, 21, outerR, -1.36, 1.36);
            g.arc(innerX, 21, innerR, 1.08, -1.08, true);
            g.closePath();
            g.fill();
        };
        // Outer blue-white astral rim
        drawArcBlade('rgba(115,198,255,0.34)', 7, 20.5, -5, 24.5);
        // Warm fiery-amber inner wash
        const goldGrad = g.createLinearGradient(6, 3, 27, 39);
        goldGrad.addColorStop(0, 'rgba(255,214,96,0.92)');
        goldGrad.addColorStop(0.5, 'rgba(255,154,48,0.88)');
        goldGrad.addColorStop(1, 'rgba(255,214,96,0.92)');
        drawArcBlade(goldGrad, 7, 18.5, 0, 20.2);
        // Razor-sharp white cutting edge along the leading arc
        drawArcBlade('rgba(255,253,242,0.96)', 7.5, 17.6, 5.2, 16.4);
        // Blue-white specular hairline on the leading rim
        g.strokeStyle = 'rgba(200,236,255,0.75)';
        g.lineWidth = 1.0;
        g.beginPath();
        g.arc(7.5, 21, 18.1, -1.18, 1.18);
        g.stroke();
        // Crisp star glint at the leading upper tip
        _sagPaintRadial(g, 22, 8.5, 5.5, 'rgba(255,255,255,0.95)', 'rgba(175,225,255,0.4)', 'rgba(0,0,0,0)');
        _sagPaint4Star(g, 22, 8.5, 5.2, 1.0, '#ffffff');
    });

    // 5. Star comet arrow (88x26, pointing +X, anchor near head at (73, 13))
    const arrow = _sagMakeCanvas(88, 26, (g) => {
        // Outer blue-white comet tail
        const outerTail = g.createLinearGradient(2, 13, 76, 13);
        outerTail.addColorStop(0, 'rgba(95,180,255,0)');
        outerTail.addColorStop(0.45, 'rgba(135,208,255,0.45)');
        outerTail.addColorStop(0.82, 'rgba(255,196,82,0.82)');
        outerTail.addColorStop(1, 'rgba(255,252,235,0.98)');
        g.fillStyle = outerTail;
        g.beginPath();
        g.moveTo(2, 13);
        g.quadraticCurveTo(44, 6, 74, 8.5);
        g.lineTo(86, 13);
        g.lineTo(74, 17.5);
        g.quadraticCurveTo(44, 20, 2, 13);
        g.closePath();
        g.fill();

        // Inner fiery-gold core streak
        const coreTail = g.createLinearGradient(18, 13, 82, 13);
        coreTail.addColorStop(0, 'rgba(255,120,40,0)');
        coreTail.addColorStop(0.5, 'rgba(255,168,58,0.85)');
        coreTail.addColorStop(1, 'rgba(255,255,248,1)');
        g.fillStyle = coreTail;
        g.beginPath();
        g.moveTo(18, 13);
        g.lineTo(72, 10.5);
        g.lineTo(84, 13);
        g.lineTo(72, 15.5);
        g.closePath();
        g.fill();

        // Sleek astral fletching chevrons
        g.strokeStyle = 'rgba(190,232,255,0.72)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(30, 7.5); g.lineTo(40, 12.2);
        g.moveTo(30, 18.5); g.lineTo(40, 13.8);
        g.stroke();

        // Blazing star-tip arrowhead
        _sagPaintRadial(g, 73, 13, 12, 'rgba(255,255,255,0.98)', 'rgba(255,192,76,0.58)', 'rgba(255,110,30,0)');
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(86.5, 13);
        g.lineTo(72, 8.2);
        g.lineTo(75.5, 13);
        g.lineTo(72, 17.8);
        g.closePath();
        g.fill();
        _sagPaint4Star(g, 73.5, 13, 8.5, 1.5, '#fffdf4');
    });

    // 6. Finisher split shard arrow (68x22, pointing +X, anchor at (55, 11))
    const shardArrow = _sagMakeCanvas(68, 22, (g) => {
        const tail = g.createLinearGradient(2, 11, 60, 11);
        tail.addColorStop(0, 'rgba(100,190,255,0)');
        tail.addColorStop(0.55, 'rgba(155,222,255,0.68)');
        tail.addColorStop(0.88, 'rgba(255,214,120,0.92)');
        tail.addColorStop(1, 'rgba(255,255,255,1)');
        g.fillStyle = tail;
        g.beginPath();
        g.moveTo(2, 11);
        g.lineTo(54, 7);
        g.lineTo(66, 11);
        g.lineTo(54, 15);
        g.closePath();
        g.fill();
        _sagPaintRadial(g, 55, 11, 10, 'rgba(255,255,255,0.98)', 'rgba(145,215,255,0.58)', 'rgba(80,160,255,0)');
        _sagPaint4Star(g, 55, 11, 7.5, 1.4, '#ffffff');
    });

    // 7. Monumental finisher star-lance (256x84, pointing +X, head at (216, 42))
    const finisher = _sagMakeCanvas(256, 84, (g) => {
        // Wide celestial plasma sheath (blue-white + amber)
        const sheath = g.createLinearGradient(4, 42, 240, 42);
        sheath.addColorStop(0, 'rgba(90,175,255,0)');
        sheath.addColorStop(0.35, 'rgba(120,202,255,0.34)');
        sheath.addColorStop(0.75, 'rgba(255,180,62,0.62)');
        sheath.addColorStop(1, 'rgba(255,248,220,0.88)');
        g.fillStyle = sheath;
        g.beginPath();
        g.moveTo(4, 42);
        g.quadraticCurveTo(130, 14, 220, 26);
        g.lineTo(252, 42);
        g.lineTo(220, 58);
        g.quadraticCurveTo(130, 70, 4, 42);
        g.closePath();
        g.fill();

        // Fiery amber-orange core beam
        const fireCore = g.createLinearGradient(34, 42, 246, 42);
        fireCore.addColorStop(0, 'rgba(255,105,30,0)');
        fireCore.addColorStop(0.45, 'rgba(255,148,45,0.82)');
        fireCore.addColorStop(0.82, 'rgba(255,224,125,0.96)');
        fireCore.addColorStop(1, '#ffffff');
        g.fillStyle = fireCore;
        g.beginPath();
        g.moveTo(34, 42);
        g.lineTo(212, 32.5);
        g.lineTo(248, 42);
        g.lineTo(212, 51.5);
        g.closePath();
        g.fill();

        // Swept twin celestial wing-fletchings
        const wingGrad = g.createLinearGradient(64, 10, 134, 42);
        wingGrad.addColorStop(0, 'rgba(155,222,255,0.2)');
        wingGrad.addColorStop(0.6, 'rgba(255,204,92,0.85)');
        wingGrad.addColorStop(1, 'rgba(255,252,235,0.95)');
        g.fillStyle = wingGrad;
        g.beginPath();
        g.moveTo(64, 12); g.lineTo(126, 35); g.lineTo(106, 39); g.lineTo(74, 24); g.closePath();
        g.moveTo(64, 72); g.lineTo(126, 49); g.lineTo(106, 45); g.lineTo(74, 60); g.closePath();
        g.fill();

        // White-hot lance shaft and embedded constellation star nodes
        g.strokeStyle = 'rgba(255,254,244,0.95)';
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(54, 42);
        g.lineTo(244, 42);
        g.stroke();
        _sagPaint4Star(g, 118, 42, 7.5, 1.5, '#e8f6ff');
        _sagPaint4Star(g, 162, 42, 9.5, 1.8, '#fff4cf');

        // Monumental star-spearhead
        _sagPaintRadial(g, 214, 42, 36, 'rgba(255,255,255,0.98)', 'rgba(255,192,72,0.62)', 'rgba(255,110,30,0)');
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(254, 42);
        g.lineTo(202, 23);
        g.lineTo(214, 42);
        g.lineTo(202, 61);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(170,224,255,0.9)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(252, 42); g.lineTo(206, 26);
        g.moveTo(252, 42); g.lineTo(206, 58);
        g.stroke();
        _sagPaint4Star(g, 214, 42, 24, 3.6, '#ffffff');
    });

    // 8. Celestial Recurve Greatbow (220x150, aimed -Y, ship pivot at (110, 96))
    const bow = _sagMakeCanvas(220, 150, (g) => {
        g.lineCap = 'round';
        g.lineJoin = 'round';
        const traceLimbs = () => {
            g.beginPath();
            // Left recurve horn -> upper crest -> right recurve horn
            g.moveTo(18, 92);
            g.bezierCurveTo(22, 48, 52, 18, 86, 26);
            g.quadraticCurveTo(100, 30, 110, 18);
            g.quadraticCurveTo(120, 30, 134, 26);
            g.bezierCurveTo(168, 18, 198, 48, 202, 92);
        };
        // Soft fiery-amber outer energy sheath
        traceLimbs();
        g.strokeStyle = 'rgba(255,126,38,0.22)';
        g.lineWidth = 15;
        g.stroke();
        // Rich amber-gold limb glow
        traceLimbs();
        g.strokeStyle = 'rgba(255,192,72,0.58)';
        g.lineWidth = 7;
        g.stroke();
        // Crisp white-gold inner core
        traceLimbs();
        g.strokeStyle = '#fff7dc';
        g.lineWidth = 2.4;
        g.stroke();

        // Inner parallel blue-white celestial filigree arc
        g.beginPath();
        g.moveTo(30, 86);
        g.bezierCurveTo(36, 52, 62, 30, 92, 35);
        g.quadraticCurveTo(110, 38, 128, 35);
        g.bezierCurveTo(158, 30, 184, 52, 190, 86);
        g.strokeStyle = 'rgba(155,218,255,0.68)';
        g.lineWidth = 1.4;
        g.stroke();

        // Abstract star-chart tick notches along the upper limbs (no text)
        g.strokeStyle = 'rgba(255,235,175,0.72)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(56, 30); g.lineTo(61, 39);
        g.moveTo(74, 24); g.lineTo(77, 34);
        g.moveTo(146, 24); g.lineTo(143, 34);
        g.moveTo(164, 30); g.lineTo(159, 39);
        g.stroke();

        // Pulled celestial bowstring (blue-white luminous thread)
        g.strokeStyle = 'rgba(165,222,255,0.72)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(18, 92);
        g.lineTo(110, 126);
        g.lineTo(202, 92);
        g.stroke();

        // Nocked starlight arrow shaft (starts above ship center so hull stays open)
        const shaft = g.createLinearGradient(110, 66, 110, 4);
        shaft.addColorStop(0, 'rgba(140,210,255,0.35)');
        shaft.addColorStop(0.55, 'rgba(255,218,125,0.92)');
        shaft.addColorStop(1, '#ffffff');
        g.strokeStyle = shaft;
        g.lineWidth = 2.8;
        g.beginPath();
        g.moveTo(110, 64);
        g.lineTo(110, 8);
        g.stroke();

        // Apex riser crown + nocked star arrowhead
        _sagPaintRadial(g, 110, 18, 16, 'rgba(255,255,255,0.92)', 'rgba(255,196,76,0.45)', 'rgba(0,0,0,0)');
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(110, 2);
        g.lineTo(117, 17);
        g.lineTo(110, 13.5);
        g.lineTo(103, 17);
        g.closePath();
        g.fill();

        // Star-pin glows on bow horns and apex
        _sagPaintRadial(g, 18, 92, 11, 'rgba(255,248,220,0.95)', 'rgba(255,160,55,0.45)', 'rgba(0,0,0,0)');
        _sagPaint4Star(g, 18, 92, 9, 1.6, '#fff8e0');
        _sagPaintRadial(g, 202, 92, 11, 'rgba(255,248,220,0.95)', 'rgba(255,160,55,0.45)', 'rgba(0,0,0,0)');
        _sagPaint4Star(g, 202, 92, 9, 1.6, '#fff8e0');
        _sagPaint4Star(g, 110, 18, 11, 1.8, '#ffffff');
    });

    // 9. Astral Archer Mantle & Celestial Astrolabe Crest (200x180, hollow center r < 34)
    const archerCrest = _sagMakeCanvas(200, 180, (g) => {
        const cx = 100, cy = 90;
        // Faint broken celestial compass arcs outside the ship
        g.strokeStyle = 'rgba(155,216,255,0.34)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(cx, cy, 58, -2.55, -0.59);
        g.stroke();
        g.beginPath();
        g.arc(cx, cy, 58, 0.59, 2.55);
        g.stroke();

        // Twin swept golden-starlight flank plumes (original astral silhouette, never solid)
        for (let side = -1; side <= 1; side += 2) {
            g.strokeStyle = 'rgba(255,188,72,0.48)';
            g.lineWidth = 2.6;
            g.beginPath();
            g.moveTo(cx + side * 34, cy - 12);
            g.bezierCurveTo(cx + side * 62, cy - 22, cx + side * 78, cy + 4, cx + side * 66, cy + 36);
            g.stroke();

            g.strokeStyle = 'rgba(255,246,214,0.85)';
            g.lineWidth = 1.1;
            g.beginPath();
            g.moveTo(cx + side * 34, cy - 12);
            g.bezierCurveTo(cx + side * 62, cy - 22, cx + side * 78, cy + 4, cx + side * 66, cy + 36);
            g.stroke();

            g.strokeStyle = 'rgba(145,212,255,0.52)';
            g.lineWidth = 1.4;
            g.beginPath();
            g.moveTo(cx + side * 38, cy + 2);
            g.bezierCurveTo(cx + side * 64, cy + 2, cx + side * 84, cy + 22, cx + side * 76, cy + 52);
            g.stroke();
        }
    });

    // 10. Pre-baked radial blooms and fire ember
    const flareGold = _sagMakeCanvas(128, 128, (g) => {
        _sagPaintRadial(g, 64, 64, 62, 'rgba(255,252,235,0.92)', 'rgba(255,176,58,0.38)', 'rgba(255,95,20,0)');
    });
    const flareBlue = _sagMakeCanvas(96, 96, (g) => {
        _sagPaintRadial(g, 48, 48, 46, 'rgba(235,248,255,0.9)', 'rgba(115,196,255,0.36)', 'rgba(40,120,255,0)');
    });
    const ember = _sagMakeCanvas(16, 16, (g) => {
        _sagPaintRadial(g, 8, 8, 7.5, 'rgba(255,245,200,0.98)', 'rgba(255,132,42,0.65)', 'rgba(255,70,15,0)');
    });

    _sagFx.sprites = {
        starGold, starBlue, starDim, crescent, arrow, shardArrow,
        finisher, bow, archerCrest, flareGold, flareBlue, ember
    };
    return _sagFx.sprites;
}

// Computes teapot star slot position above the ship, clamped inside narrow portrait viewports.
function _sagTeapotOrigin(view, cw, ch) {
    const px = view.player.x;
    const py = view.player.y;
    const marginX = 40;
    const ox = px < marginX ? marginX : (px > cw - marginX ? cw - marginX : px);
    // Keep above the ship normally; tuck cleanly below if the ship hugs the top edge.
    const oy = py < 96 ? Math.min(ch - 32, py + 62) : py - 74;
    return [ox, oy];
}

function _sagFillTeapotPts(ox, oy, scale) {
    const px = _sagFx.ptsX;
    const py = _sagFx.ptsY;
    for (let i = 0; i < 8; i++) {
        px[i] = ox + _SAG_POS[i][0] * scale;
        py[i] = oy + _SAG_POS[i][1] * scale;
    }
}

// Public Event Hooks (called by js/skills/sigil-sagittarius.js)

function _sagFxStarLit(fromX, fromY, index) {
    const idx = (index | 0) & 7;
    const f = _sagAllocFx(_SAG_K_FLY, fromX, fromY, 400);
    f.index = idx;
    // Slight curved arc control offset for a celestial comet path.
    const side = (idx & 1) ? 1 : -1;
    f.cx = side * (34 + (idx % 3) * 14);
    f.cy = -28;
    _sagFx.starFlash[idx] = 1;
}

function _sagFxStart(x, y) {
    const w = _sagAllocFx(_SAG_K_WAVE, x, y, 640);
    w.scale = 285; // Matches bullet-clear radius (~260px) with slight celestial overrun.
    w.index = 1;   // Primary intro shockwave style.
    const fl = _sagAllocFx(_SAG_K_FLARE, x, y, 480);
    fl.scale = 1.35;

    const lvl = _sagGfxLevel();
    const calm = _sagFxCalm();
    const count = calm ? 8 : (lvl <= 1 ? 26 : lvl === 2 ? 14 : 6);
    // Outward star-sparks + inward emerald-gold fusion wisps (Spirit merging with ship).
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + _sagRand() * 0.25;
        const spd = calm ? 0.08 : (0.22 + _sagRand() * 0.34);
        _sagSpawnPt(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 420 + _sagRand() * 240, 5 + _sagRand() * 5, i % 3, a);
    }
    if (!calm && lvl <= 2) {
        const wispCount = lvl === 0 ? 12 : 6;
        for (let i = 0; i < wispCount; i++) {
            const a = (i / wispCount) * Math.PI * 2;
            const dist = 76 + _sagRand() * 28;
            const sx = x + Math.cos(a) * dist;
            const sy = y + Math.sin(a) * dist;
            _sagSpawnPt(sx, sy, -Math.cos(a) * (dist / 360), -Math.sin(a) * (dist / 360), 340, 6, i & 1 ? 1 : 0, a);
        }
    }
}

function _sagFxExtend(x, y) {
    _sagFx.extendFlash = 1;
    const w = _sagAllocFx(_SAG_K_WAVE, x, y, 320);
    w.scale = 76;
    w.index = 2; // Golden-fire extend ripple.
    const wisp = _sagAllocFx(_SAG_K_EXTEND_WISP, x, y, 300);
    wisp.cx = (_sagRand() - 0.5) * 60;
    wisp.cy = -25;
}

function _sagFxArrowHit(x, y) {
    const s = _sagAllocFx(_SAG_K_SHATTER, x, y, 220);
    s.angle = _sagRand() * Math.PI;
    const lvl = _sagGfxLevel();
    if (lvl <= 1 && !_sagFxCalm()) {
        const n = lvl === 0 ? 4 : 2;
        for (let i = 0; i < n; i++) {
            const a = s.angle + (i / n) * Math.PI * 2 + (_sagRand() - 0.5) * 0.5;
            const spd = 0.14 + _sagRand() * 0.18;
            _sagSpawnPt(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 200 + _sagRand() * 90, 4.5 + _sagRand() * 3, 3, a);
        }
    }
}

function _sagFxFinisherHit(x, y) {
    const b = _sagAllocFx(_SAG_K_FIN_BURST, x, y, 780);
    b.angle = (_sagRand() - 0.5) * 0.25;
    const w = _sagAllocFx(_SAG_K_WAVE, x, y, 680);
    w.scale = 240;
    w.index = 3; // Finisher shatter shockwave.
    const fl = _sagAllocFx(_SAG_K_FLARE, x, y, 500);
    fl.scale = 1.65;

    const lvl = _sagGfxLevel();
    const calm = _sagFxCalm();
    const count = calm ? 8 : (lvl === 0 ? 28 : lvl === 1 ? 18 : lvl === 2 ? 10 : 0);
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (_sagRand() - 0.5) * 0.2;
        const spd = calm ? 0.08 : (0.16 + _sagRand() * 0.34);
        _sagSpawnPt(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 460 + _sagRand() * 280, 5 + _sagRand() * 5, i % 4, a);
    }
}

function _sagFxReset() {
    _sagFx.time = 0;
    _sagFx.fxCursor = 0;
    _sagFx.ptCursor = 0;
    _sagFx.maneInit = false;
    _sagFx.maneTimer = 0;
    _sagFx.aimAngle = -Math.PI / 2;
    _sagFx.prevPhase = 'off';
    _sagFx.extendFlash = 0;
    _sagFx.wakeTimer = 0;
    _sagFx.hasLastPos = false;
    _sagFx.velX = 0;
    _sagFx.velY = 0;
    for (let i = 0; i < 8; i++) _sagFx.starFlash[i] = 0;
    for (let i = 0; i < _SAG_FX_CAP; i++) _sagFx.fxPool[i].active = false;
    for (let i = 0; i < _SAG_PT_CAP; i++) _sagFx.ptPool[i].active = false;
}

// Per-Frame Simulation Update (driven strictly by dt so pause freezes everything)

function _sagFxUpdate(dt) {
    if (!(dt > 0)) return;
    const step = dt > 100 ? 100 : dt;
    _sagFx.time += step;
    if (_sagFx.extendFlash > 0) {
        _sagFx.extendFlash -= step / 420;
        if (_sagFx.extendFlash < 0) _sagFx.extendFlash = 0;
    }
    for (let i = 0; i < 8; i++) {
        if (_sagFx.starFlash[i] > 0) {
            _sagFx.starFlash[i] -= step / 360;
            if (_sagFx.starFlash[i] < 0) _sagFx.starFlash[i] = 0;
        }
    }

    const view = window._sagUnionView;
    const lvl = _sagGfxLevel();
    const calm = _sagFxCalm();

    if (view && view.player) {
        const px = view.player.x;
        const py = view.player.y;
        if (_sagFx.hasLastPos) {
            const inv = 16.67 / step;
            _sagFx.velX = _sagFx.velX * 0.72 + (px - _sagFx.lastPx) * inv * 0.28;
            _sagFx.velY = _sagFx.velY * 0.72 + (py - _sagFx.lastPy) * inv * 0.28;
        } else {
            _sagFx.hasLastPos = true;
        }
        _sagFx.lastPx = px;
        _sagFx.lastPy = py;

        // Detect transition into outro to dissolve the archer silhouette into starlight dust.
        if (view.phase === 'outro' && _sagFx.prevPhase !== 'outro' && lvl <= 3) {
            const count = calm ? 8 : (lvl === 0 ? 28 : lvl === 1 ? 18 : 10);
            for (let i = 0; i < count; i++) {
                const a = (i / count) * Math.PI * 2 + _sagRand() * 0.4;
                const r = 24 + _sagRand() * 44;
                const spd = calm ? 0.03 : (0.05 + _sagRand() * 0.09);
                _sagSpawnPt(
                    px + Math.cos(a) * r,
                    py + Math.sin(a) * r,
                    Math.cos(a) * spd,
                    Math.sin(a) * spd - 0.03,
                    380 + _sagRand() * 180,
                    4 + _sagRand() * 4,
                    i % 3,
                    a
                );
            }
        }
        _sagFx.prevPhase = view.phase;

        // Smoothly steer the celestial bow aim toward the finisher or newest star arrow.
        let targetAngle = -Math.PI / 2;
        if (view.finisher) {
            targetAngle = Math.atan2(view.finisher.vy, view.finisher.vx);
        } else if (view.phase === 'active' && view.arrows && view.arrows.length > 0) {
            const lead = view.arrows[view.arrows.length - 1];
            const raw = Math.atan2(lead.vy, lead.vx);
            // Keep bow aim within a graceful forward cone around -PI/2 so it reads like an archer aiming ahead.
            let delta = Math.atan2(Math.sin(raw + Math.PI / 2), Math.cos(raw + Math.PI / 2));
            if (delta > 0.65) delta = 0.65;
            if (delta < -0.65) delta = -0.65;
            targetAngle = -Math.PI / 2 + delta * 0.55;
        }
        let diff = Math.atan2(Math.sin(targetAngle - _sagFx.aimAngle), Math.cos(targetAngle - _sagFx.aimAngle));
        const turnRate = calm ? 0.004 : 0.011;
        _sagFx.aimAngle += diff * Math.min(1, step * turnRate);

        // Update flowing starlight mane trail during active union.
        const unionOn = view.phase === 'intro' || view.phase === 'active' || view.phase === 'finisher';
        if (unionOn) {
            if (!_sagFx.maneInit) {
                for (let i = 0; i < _SAG_MANE_LEN; i++) {
                    _sagFx.maneX[i] = px;
                    _sagFx.maneY[i] = py + 16 + i * 5.5;
                }
                _sagFx.maneInit = true;
            } else {
                _sagFx.maneTimer += step;
                // Anchor head behind the ship and let trailing nodes stream downward with ship velocity sway.
                _sagFx.maneX[0] = px;
                _sagFx.maneY[0] = py + 16;
                const follow = Math.min(1, step * 0.022);
                const driftY = step * 0.14;
                for (let i = 1; i < _SAG_MANE_LEN; i++) {
                    const sway = calm ? 0 : Math.sin(_sagFx.time * 0.008 - i * 0.65) * (1.2 + i * 0.35);
                    const tx = _sagFx.maneX[i - 1] - _sagFx.velX * 0.55 + sway;
                    const ty = _sagFx.maneY[i - 1] + 5.6;
                    _sagFx.maneX[i] += (tx - _sagFx.maneX[i]) * follow;
                    _sagFx.maneY[i] += (ty - _sagFx.maneY[i]) * follow + driftY * 0.12;
                }
            }

            // Sparse ambient mane & arrow wake sparkles at high graphics levels.
            if (!calm && lvl <= 1) {
                _sagFx.wakeTimer += step;
                const interval = lvl === 0 ? 42 : 76;
                if (_sagFx.wakeTimer >= interval) {
                    _sagFx.wakeTimer -= interval;
                    // Mane ember/starlight spark
                    _sagSpawnPt(
                        px + (_sagRand() - 0.5) * 26,
                        py + 22 + _sagRand() * 14,
                        (_sagRand() - 0.5) * 0.05 - _sagFx.velX * 0.015,
                        0.09 + _sagRand() * 0.08,
                        280 + _sagRand() * 180,
                        3.5 + _sagRand() * 3,
                        _sagRand() < 0.35 ? 2 : 0,
                        0
                    );
                    // Finisher lance wake sparks
                    if (view.finisher) {
                        const f = view.finisher;
                        const a = Math.atan2(f.vy, f.vx) + Math.PI;
                        _sagSpawnPt(
                            f.x + (_sagRand() - 0.5) * 18,
                            f.y + (_sagRand() - 0.5) * 18,
                            Math.cos(a) * 0.12 + (_sagRand() - 0.5) * 0.06,
                            Math.sin(a) * 0.12 + (_sagRand() - 0.5) * 0.06,
                            260 + _sagRand() * 160,
                            5 + _sagRand() * 4,
                            _sagRand() < 0.45 ? 2 : 1,
                            a
                        );
                    } else if (lvl === 0 && view.arrows && view.arrows.length > 0) {
                        const a = view.arrows[(_sagRand() * view.arrows.length) | 0];
                        _sagSpawnPt(
                            a.x, a.y,
                            -a.vx * 0.004 + (_sagRand() - 0.5) * 0.03,
                            -a.vy * 0.004 + (_sagRand() - 0.5) * 0.03,
                            180 + _sagRand() * 90,
                            3.2,
                            a.shard ? 1 : 0,
                            0
                        );
                    }
                }
            }
        } else {
            _sagFx.maneInit = false;
        }
    }

    // Advance pooled transient effects.
    for (let i = 0; i < _SAG_FX_CAP; i++) {
        const f = _sagFx.fxPool[i];
        if (!f.active) continue;
        f.life -= step;
        if (f.life <= 0) {
            // When a charging comet arrives at its star slot, trigger a crisp star-pop bloom.
            if (f.kind === _SAG_K_FLY) {
                const pop = _sagAllocFx(_SAG_K_STAR_POP, 0, 0, 280);
                pop.index = f.index;
            }
            f.active = false;
        }
    }

    // Advance pooled particles.
    const drag = Math.pow(0.985, step / 16.67);
    for (let i = 0; i < _SAG_PT_CAP; i++) {
        const p = _sagFx.ptPool[i];
        if (!p.active) continue;
        p.life -= step;
        if (p.life <= 0) {
            p.active = false;
            continue;
        }
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vx *= drag;
        p.vy *= drag;
    }
}

// Constellation Drawing Helper

function _sagDrawConstellationLines(ctx, litCount, alpha, lineWidth, color) {
    if (alpha <= 0.005) return;
    const px = _sagFx.ptsX;
    const py = _sagFx.ptsY;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < _SAG_LINES.length; i++) {
        const a = _SAG_LINES[i][0];
        const b = _SAG_LINES[i][1];
        if (a >= litCount || b >= litCount) continue;
        ctx.moveTo(px[a], py[a]);
        ctx.lineTo(px[b], py[b]);
    }
    ctx.stroke();
}

// Layer 1: Under Enemies & Bullets (Time Dilation Field)

function _sagFxDrawUnder(ctx) {
    const view = window._sagUnionView;
    const lvl = _sagGfxLevel();
    if (!view || lvl >= 4) return;
    if (view.phase !== 'intro' && view.phase !== 'active' && view.phase !== 'finisher') return;

    const cw = (ctx.canvas && ctx.canvas.width) || 800;
    const ch = (ctx.canvas && ctx.canvas.height) || 600;
    let fade = 1;
    if (view.phase === 'intro') fade = Math.min(1, view.phaseMs / 600);
    else if (view.phase === 'finisher') fade = Math.max(0.35, 1 - view.phaseMs / 1500);
    else if (view.remainMs < 550) fade = Math.max(0.25, view.remainMs / 550);

    ctx.save();
    // Light cool celestial-indigo veil strictly beneath bullets so hostile projectiles stay high-contrast.
    ctx.fillStyle = `rgba(16,38,104,${(0.105 * fade).toFixed(4)})`;
    ctx.fillRect(0, 0, cw, ch);

    if (lvl <= 2) {
        const px = view.player.x;
        const py = view.player.y;
        const calm = _sagFxCalm();
        const maxSpan = Math.min(cw, ch) * 0.85;

        if (calm) {
            // Reduced motion: calm stationary celestial horizon ring.
            ctx.strokeStyle = `rgba(145,205,255,${(0.16 * fade).toFixed(4)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(px, py, Math.min(220, maxSpan * 0.55), 0, Math.PI * 2);
            ctx.stroke();
        } else {
            // Slow concentric time-dilation ripples expanding from the fused archer.
            const ringCount = lvl === 0 ? 3 : (lvl === 1 ? 2 : 1);
            for (let i = 0; i < ringCount; i++) {
                const t = ((_sagFx.time / 2200) + i / ringCount) % 1;
                const r = 56 + t * Math.max(280, maxSpan);
                const a = (1 - t) * (1 - t) * 0.22 * fade;
                ctx.strokeStyle = i === 0
                    ? `rgba(255,214,125,${(a * 0.85).toFixed(4)})`
                    : `rgba(135,202,255,${a.toFixed(4)})`;
                ctx.lineWidth = 1.8 - t * 0.9;
                ctx.beginPath();
                ctx.arc(px, py, r, 0, Math.PI * 2);
                ctx.stroke();

                // Subtle celestial meridian arc ticks on the outermost ripple at level 0.
                if (lvl === 0 && i === 0 && a > 0.03) {
                    const rot = _sagFx.time * 0.00025;
                    ctx.strokeStyle = `rgba(180,224,255,${(a * 0.7).toFixed(4)})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    for (let k = 0; k < 8; k++) {
                        const ang = rot + k * Math.PI * 0.25;
                        ctx.moveTo(px + Math.cos(ang) * (r - 6), py + Math.sin(ang) * (r - 6));
                        ctx.lineTo(px + Math.cos(ang) * (r + 4), py + Math.sin(ang) * (r + 4));
                    }
                    ctx.stroke();
                }
            }
        }

        // Golden-fire time surge ripple when union duration is extended on kill.
        if (_sagFx.extendFlash > 0.02) {
            const ef = _sagFx.extendFlash;
            const r = 64 + (1 - ef) * 180;
            ctx.strokeStyle = `rgba(255,196,76,${(ef * 0.28).toFixed(4)})`;
            ctx.lineWidth = 2.4 * ef + 0.8;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    ctx.restore();
}

// Layer 2: Star Arrows & Monumental Finisher (After Enemies)

function _sagFxDrawArrows(ctx) {
    const view = window._sagUnionView;
    if (!view || ((!view.arrows || !view.arrows.length) && !view.finisher)) return;
    const sp = _sagFxSprites();
    const lvl = _sagGfxLevel();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const arrows = view.arrows;
    if (arrows && arrows.length) {
        for (let i = 0; i < arrows.length; i++) {
            const a = arrows[i];
            ctx.save();
            ctx.translate(a.x, a.y);
            ctx.rotate(Math.atan2(a.vy, a.vx));
            if (a.shard) {
                ctx.drawImage(sp.shardArrow, -55, -11);
            } else {
                ctx.drawImage(sp.arrow, -73, -13);
            }
            ctx.restore();
        }
    }

    const f = view.finisher;
    if (f) {
        const ang = Math.atan2(f.vy, f.vx);
        ctx.save();
        ctx.translate(f.x, f.y);
        if (lvl <= 2) {
            ctx.globalAlpha = 0.72;
            ctx.drawImage(sp.flareGold, -64, -64);
            ctx.globalAlpha = 1;
        }
        ctx.rotate(ang);
        ctx.drawImage(sp.finisher, -216, -42);
        ctx.restore();
    }
    ctx.restore();
}

// Layer 3: Fused Celestial Archer Around Ship (Right After drawPlayer())

function _sagFxDrawShip(ctx) {
    const view = window._sagUnionView;
    if (!view) return;
    const phase = view.phase;
    if (phase !== 'intro' && phase !== 'active' && phase !== 'finisher' && phase !== 'outro') return;

    const sp = _sagFxSprites();
    const lvl = _sagGfxLevel();
    const calm = _sagFxCalm();
    const px = view.player.x;
    const py = view.player.y;

    let alpha = 1;
    let grow = 1;
    if (phase === 'intro') {
        grow = _sagEaseOutCubic(view.phaseMs / 600);
        alpha = Math.min(1, view.phaseMs / 260);
    } else if (phase === 'outro') {
        const t = Math.min(1, view.phaseMs / 500);
        alpha = 1 - t;
        grow = 1 + t * 0.14;
    }
    if (alpha <= 0.01) return;

    const beat = calm ? 0 : Math.sin(_sagFx.time * 0.0075);
    const finBoost = phase === 'finisher' ? 1 + 0.22 * _sagEaseOutQuad(Math.min(1, view.phaseMs / 240)) : 1;
    const extBoost = _sagFx.extendFlash;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Flowing starlight comet-mane streaming behind the ship (levels 0..2).
    if (lvl <= 2 && _sagFx.maneInit && phase !== 'outro') {
        const segs = lvl === 0 ? _SAG_MANE_LEN : (lvl === 1 ? 8 : 6);
        for (let strand = -1; strand <= 1; strand++) {
            const offset = strand * 11;
            ctx.strokeStyle = strand === 0
                ? `rgba(255,214,118,${(0.42 * alpha).toFixed(4)})`
                : `rgba(135,204,255,${(0.32 * alpha).toFixed(4)})`;
            ctx.lineWidth = strand === 0 ? 3.2 : 1.7;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let i = 0; i < segs; i++) {
                const spread = offset * (1 + i * 0.14);
                const mx = _sagFx.maneX[i] + spread;
                const my = _sagFx.maneY[i] + Math.abs(strand) * 3;
                if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
            }
            ctx.stroke();
        }
        // Subtle ember stars woven into the mane at levels 0..1.
        if (lvl <= 1) {
            ctx.globalAlpha = 0.65 * alpha;
            for (let i = 2; i < segs; i += 2) {
                const sz = 11 - i * 0.7;
                ctx.drawImage(sp.ember, _sagFx.maneX[i] - sz * 0.5, _sagFx.maneY[i] - sz * 0.5, sz, sz);
            }
        }
    }

    // 2. Astral archer mantle & constellation frame (hollow center keeps ship clear).
    if (lvl <= 2) {
        ctx.save();
        ctx.translate(px, py);
        const crestScale = (0.72 + 0.28 * grow) * (1 + 0.015 * beat) * finBoost;
        ctx.globalAlpha = (0.72 + extBoost * 0.25) * alpha;
        ctx.drawImage(sp.archerCrest, -100 * crestScale, -90 * crestScale, 200 * crestScale, 180 * crestScale);

        // Draw constellation edges of the archer silhouette progressive during intro, steady in active.
        const edgeProg = phase === 'intro' ? Math.min(1, view.phaseMs / 420) : 1;
        const edgeCount = Math.ceil(_SAG_ARCHER_EDGES.length * edgeProg);
        ctx.strokeStyle = 'rgba(255,222,138,0.52)';
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.72 * alpha;
        ctx.beginPath();
        for (let i = 0; i < edgeCount; i++) {
            const a = _SAG_ARCHER_NODES[_SAG_ARCHER_EDGES[i][0]];
            const b = _SAG_ARCHER_NODES[_SAG_ARCHER_EDGES[i][1]];
            ctx.moveTo(a[0] * crestScale, a[1] * crestScale);
            ctx.lineTo(b[0] * crestScale, b[1] * crestScale);
        }
        ctx.stroke();

        // Key shoulder & crest star pinpoints
        if (lvl <= 1) {
            ctx.globalAlpha = 0.82 * alpha;
            for (let i = 0; i < _SAG_ARCHER_NODES.length; i += 2) {
                const n = _SAG_ARCHER_NODES[i];
                const sz = (i === 3 ? 16 : 11) * crestScale;
                ctx.drawImage(i % 4 === 0 ? sp.starBlue : sp.starGold, n[0] * crestScale - sz * 0.5, n[1] * crestScale - sz * 0.5, sz, sz);
            }
        }
        ctx.restore();
    }

    // 3. Celestial Recurve Bow aiming smoothly toward the firing direction.
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(_sagFx.aimAngle + Math.PI / 2);
    const bowScale = (0.58 + 0.42 * grow + 0.018 * beat) * finBoost;
    ctx.globalAlpha = (0.86 + extBoost * 0.14) * alpha;
    // Pivot aligns ship hull cleanly at (110, 96) inside the 220x150 bow sprite.
    ctx.drawImage(sp.bow, -110 * bowScale, -96 * bowScale, 220 * bowScale, 150 * bowScale);

    // Extra glowing greatbow charge ring during finisher phase.
    if (phase === 'finisher' && lvl <= 3) {
        const ft = Math.min(1, view.phaseMs / 350);
        ctx.strokeStyle = 'rgba(255,220,120,0.65)';
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = (1 - ft * 0.55) * alpha;
        ctx.beginPath();
        ctx.arc(0, -44 * bowScale, 18 + ft * 16, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();

    // 4. Eight orbiting constellation stars around the archer (4 at level 4 for minimal cost).
    const orbitStep = lvl >= 4 ? 2 : 1;
    const orbitSpeed = calm ? 0.0002 : 0.00145;
    for (let i = 0; i < 8; i += orbitStep) {
        const a = i * (Math.PI * 0.25) + _sagFx.time * orbitSpeed;
        const rx = (44 + (i & 1 ? 8 : 14)) * grow * finBoost;
        const ry = (22 + (i & 1 ? 5 : 9)) * grow * finBoost;
        const ox = px + Math.cos(a) * rx;
        const oy = py + Math.sin(a) * ry + 4;
        const depth = 0.78 + 0.28 * (0.5 + 0.5 * Math.sin(a));
        const sz = (lvl >= 3 ? 13 : 17) * depth;
        ctx.globalAlpha = (0.62 + 0.34 * depth) * alpha;
        ctx.drawImage((i % 3 === 0) ? sp.starBlue : sp.starGold, ox - sz * 0.5, oy - sz * 0.5, sz, sz);
    }

    // 5. Remaining-time celestial dial around the ship (base 6000ms + overcharge extension arc up to 9000ms).
    if (phase !== 'outro') {
        const baseFrac = phase === 'intro' ? grow : Math.min(1, Math.max(0, view.remainMs / 6000));
        const overFrac = phase === 'active' && view.remainMs > 6000
            ? Math.min(1, (view.remainMs - 6000) / 3000)
            : 0;
        const ringR = 47;
        // Faint track ring
        ctx.globalAlpha = 0.22 * alpha;
        ctx.strokeStyle = '#9fd4ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, ringR, 0, Math.PI * 2);
        ctx.stroke();
        // Active amber-gold countdown arc
        if (baseFrac > 0.005) {
            ctx.globalAlpha = (0.76 + extBoost * 0.24) * alpha;
            ctx.strokeStyle = extBoost > 0.25 ? '#fff3c4' : '#ffd573';
            ctx.lineWidth = 2.2 + extBoost * 1.4;
            ctx.beginPath();
            ctx.arc(px, py, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * baseFrac);
            ctx.stroke();
        }
        // Extended-duration fiery-blue outer arc when remainMs > 6000ms
        if (overFrac > 0.005 && lvl <= 3) {
            ctx.globalAlpha = 0.82 * alpha;
            ctx.strokeStyle = '#9be0ff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(px, py, ringR + 4.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * overFrac);
            ctx.stroke();
        }
    }

    // 6. Brief golden crown flash on duration extension.
    if (extBoost > 0.04 && lvl <= 3) {
        const sz = 92 + (1 - extBoost) * 44;
        ctx.globalAlpha = extBoost * 0.62 * alpha;
        ctx.drawImage(sp.flareGold, px - sz * 0.5, py - sz * 0.5, sz, sz);
    }

    ctx.restore();
}

// Layer 4: Constellation Overhead, Star-Charge Trails, Shatter Hits & Particles

function _sagFxDrawOver(ctx) {
    const view = window._sagUnionView;
    if (!view) return;
    const sp = _sagFxSprites();
    const lvl = _sagGfxLevel();
    const calm = _sagFxCalm();
    const cw = (ctx.canvas && ctx.canvas.width) || 800;
    const ch = (ctx.canvas && ctx.canvas.height) || 600;

    // Quick bail when completely idle with no active effects.
    const showConstellation = view.stars > 0 && (view.phase === 'off' || view.phase === 'ready' || view.phase === 'intro');
    let hasFx = false;
    if (!showConstellation) {
        for (let i = 0; i < _SAG_FX_CAP; i++) { if (_sagFx.fxPool[i].active) { hasFx = true; break; } }
        if (!hasFx) {
            for (let i = 0; i < _SAG_PT_CAP; i++) { if (_sagFx.ptPool[i].active) { hasFx = true; break; } }
        }
        if (!hasFx) return;
    }

    const origin = _sagTeapotOrigin(view, cw, ch);
    const ox = origin[0];
    const oy = origin[1];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Sagittarius Teapot constellation above the ship (charging, ready, and intro expansion).
    if (showConstellation) {
        const isReady = view.phase === 'ready';
        const isIntro = view.phase === 'intro';
        const openT = isIntro ? Math.min(1, view.phaseMs / 600) : 0;
        const openEase = _sagEaseOutCubic(openT);
        const scale = isIntro ? (1 + openEase * 3.1) : 1;
        const cx = isIntro ? ox + (view.player.x - ox) * openEase : ox;
        const cy = isIntro ? oy + (view.player.y - oy) * openEase : oy;
        _sagFillTeapotPts(cx, cy, scale);

        const readyProg = isReady ? Math.min(1, view.phaseMs / 480) : 1;
        const pulse = isReady && !calm ? (0.5 + 0.5 * Math.sin(_sagFx.time * 0.0068)) : 0.45;
        const fadeOut = 1 - openT;

        // Ready breathing halo behind the teapot (clear non-text "ready to activate" signal).
        if (isReady && lvl <= 3) {
            const haloR = 32 + pulse * 10;
            ctx.strokeStyle = `rgba(255,212,112,${((0.26 + 0.28 * pulse) * readyProg).toFixed(4)})`;
            ctx.lineWidth = 1.6;
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.ellipse(cx, cy, haloR * 1.28, haloR * 0.85, -0.1, 0, Math.PI * 2);
            ctx.stroke();

            if (!calm && lvl <= 1) {
                const waveT = (_sagFx.time % 1400) / 1400;
                ctx.strokeStyle = `rgba(165,222,255,${((1 - waveT) * 0.34).toFixed(4)})`;
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.ellipse(cx, cy, (34 + waveT * 26) * 1.25, (34 + waveT * 26) * 0.82, -0.1, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        // Constellation edges: subtle while charging, illuminated & shimmering when ready.
        if (view.stars >= 2) {
            const lineAlpha = isReady
                ? (0.48 + 0.42 * pulse) * readyProg * fadeOut
                : 0.34 * fadeOut;
            if (isReady && lvl <= 2) {
                // Soft blue-white under-stroke on ready teapot
                _sagDrawConstellationLines(ctx, view.stars, lineAlpha * 0.48, 3.2, '#7ec8ff');
            }
            _sagDrawConstellationLines(ctx, view.stars, lineAlpha, isReady ? 1.55 : 1.15, '#ffe094');
        }

        // Unlit dim star sockets while charging (1..7 stars) so total progress out of 8 is legible.
        if (view.phase === 'off' && view.stars < 8 && lvl <= 3) {
            ctx.globalAlpha = 0.72;
            for (let i = view.stars; i < 8; i++) {
                ctx.drawImage(sp.starDim, _sagFx.ptsX[i] - 8, _sagFx.ptsY[i] - 8, 16, 16);
            }
        }

        // Lit stars with individual magnitude weights and freshly-lit bloom.
        for (let i = 0; i < view.stars && i < 8; i++) {
            const flash = _sagFx.starFlash[i];
            const w = _SAG_STAR_WEIGHT[i];
            const twinkle = calm ? 0 : Math.sin(_sagFx.time * 0.0055 + i * 1.7) * 1.2;
            const baseSize = isReady ? (17 + pulse * 4.5) : 14.5;
            const sz = (baseSize * w + twinkle + flash * 10) * (1 + openEase * 0.85);
            ctx.globalAlpha = Math.min(1, (0.9 + flash * 0.1) * fadeOut);
            const spr = (i === 3 || i === 7) && isReady ? sp.starBlue : sp.starGold;
            ctx.drawImage(spr, _sagFx.ptsX[i] - sz * 0.5, _sagFx.ptsY[i] - sz * 0.5, sz, sz);
        }
    }

    // 2. Pooled transient effects (charging comets, shockwaves, barrier-shatter hits, finisher burst).
    for (let i = 0; i < _SAG_FX_CAP; i++) {
        const f = _sagFx.fxPool[i];
        if (!f.active) continue;
        const t = 1 - f.life / f.max;
        const ease = _sagEaseOutCubic(t);

        if (f.kind === _SAG_K_FLY) {
            // Curved golden-blue comet trail flying from enemy hit point to exact teapot star slot.
            const tx = ox + _SAG_POS[f.index][0];
            const ty = oy + _SAG_POS[f.index][1];
            const mx = (f.x + tx) * 0.5 + f.cx;
            const my = (f.y + ty) * 0.5 + f.cy;
            const steps = lvl >= 3 ? 2 : 5;
            for (let k = 0; k < steps; k++) {
                const u = t - k * 0.055;
                if (u < 0 || u > 1) continue;
                const eu = _sagEaseOutQuad(u);
                const inv = 1 - eu;
                const bx = inv * inv * f.x + 2 * inv * eu * mx + eu * eu * tx;
                const by = inv * inv * f.y + 2 * inv * eu * my + eu * eu * ty;
                const sz = (19 - k * 2.8) * (1 - u * 0.2);
                ctx.globalAlpha = (1 - k / (steps + 1)) * (1 - u * 0.25);
                ctx.drawImage(k === 0 ? sp.starGold : sp.starBlue, bx - sz * 0.5, by - sz * 0.5, sz, sz);
            }
        } else if (f.kind === _SAG_K_STAR_POP) {
            // Star arrival flare & micro-ring at the lit teapot slot.
            const tx = ox + _SAG_POS[f.index][0];
            const ty = oy + _SAG_POS[f.index][1];
            const a = 1 - t;
            const sz = 20 + ease * 22;
            ctx.globalAlpha = a * 0.95;
            ctx.drawImage(sp.starGold, tx - sz * 0.5, ty - sz * 0.5, sz, sz);
            if (lvl <= 2) {
                ctx.strokeStyle = '#ffe59e';
                ctx.lineWidth = 1.6 * a + 0.4;
                ctx.globalAlpha = a * 0.75;
                ctx.beginPath();
                ctx.arc(tx, ty, 5 + ease * 18, 0, Math.PI * 2);
                ctx.stroke();
            }
        } else if (f.kind === _SAG_K_WAVE) {
            const a = (1 - t) * (1 - t);
            const r = 18 + ease * f.scale;
            ctx.globalAlpha = a * 0.88;
            ctx.strokeStyle = f.index === 2 ? '#ffb84d' : '#ffe399';
            ctx.lineWidth = (f.index === 2 ? 3.5 : 5.5) * (1 - t) + 1;
            ctx.beginPath();
            ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
            ctx.stroke();
            // Secondary blue-white celestial refraction ring on intro & finisher shockwaves.
            if (f.index !== 2 && lvl <= 2) {
                ctx.globalAlpha = a * 0.58;
                ctx.strokeStyle = '#9ad8ff';
                ctx.lineWidth = 2.2 * (1 - t) + 0.6;
                ctx.beginPath();
                ctx.arc(f.x, f.y, r * 0.84, 0, Math.PI * 2);
                ctx.stroke();
            }
        } else if (f.kind === _SAG_K_SHATTER) {
            // "Rule-breaking / barrier-shatter" impact burst on star arrow hit.
            const a = 1 - t;
            const sz = 16 + ease * 18;
            ctx.globalAlpha = a * 0.92;
            ctx.drawImage(sp.starGold, f.x - sz * 0.5, f.y - sz * 0.5, sz, sz);

            if (lvl <= 3) {
                const rInner = 4 + ease * 10;
                const rOuter = 12 + ease * 24;
                ctx.strokeStyle = '#e8f6ff';
                ctx.lineWidth = 1.8 * a + 0.5;
                ctx.globalAlpha = a * 0.88;
                ctx.beginPath();
                // 4 angled fracture rays evoking a cracked barrier
                for (let k = 0; k < 4; k++) {
                    const ang = f.angle + k * (Math.PI * 0.5) + (k & 1 ? 0.22 : -0.18);
                    ctx.moveTo(f.x + Math.cos(ang) * rInner, f.y + Math.sin(ang) * rInner);
                    ctx.lineTo(f.x + Math.cos(ang) * rOuter, f.y + Math.sin(ang) * rOuter);
                }
                ctx.stroke();
                if (lvl <= 1) {
                    ctx.strokeStyle = '#ffd06b';
                    ctx.lineWidth = 1.2 * a + 0.4;
                    ctx.globalAlpha = a * 0.7;
                    ctx.beginPath();
                    ctx.arc(f.x, f.y, 7 + ease * 16, f.angle, f.angle + 1.8);
                    ctx.stroke();
                }
            }
        } else if (f.kind === _SAG_K_FLARE) {
            const a = (1 - t) * (1 - t);
            const sz = (110 + ease * 150) * f.scale;
            ctx.globalAlpha = a * 0.72;
            ctx.drawImage(sp.flareGold, f.x - sz * 0.5, f.y - sz * 0.5, sz, sz);
        } else if (f.kind === _SAG_K_EXTEND_WISP) {
            // Golden-fire siphon wisp flying from killed enemy back to the ship.
            const tx = view.player.x;
            const ty = view.player.y;
            const mx = (f.x + tx) * 0.5 + f.cx;
            const my = (f.y + ty) * 0.5 + f.cy;
            const eu = _sagEaseOutQuad(t);
            const inv = 1 - eu;
            const bx = inv * inv * f.x + 2 * inv * eu * mx + eu * eu * tx;
            const by = inv * inv * f.y + 2 * inv * eu * my + eu * eu * ty;
            ctx.globalAlpha = 1 - t * 0.5;
            ctx.drawImage(sp.ember, bx - 9, by - 9, 18, 18);
            ctx.drawImage(sp.starGold, bx - 7, by - 7, 14, 14);
        } else if (f.kind === _SAG_K_FIN_BURST) {
            // Finisher impact explodes into the full 8-star Sagittarius Teapot constellation before shards scatter.
            const a = 1 - t * t;
            const burstScale = 1.15 + ease * 3.85;
            _sagFillTeapotPts(f.x, f.y, burstScale);
            if (lvl <= 2) {
                _sagDrawConstellationLines(ctx, 8, a * 0.55, 3.6, '#7cc8ff');
            }
            _sagDrawConstellationLines(ctx, 8, a * 0.95, 1.8, '#ffe39a');
            ctx.globalAlpha = a;
            const sz = 20 + (1 - t) * 14;
            for (let k = 0; k < 8; k++) {
                ctx.drawImage(k % 3 === 0 ? sp.starBlue : sp.starGold, _sagFx.ptsX[k] - sz * 0.5, _sagFx.ptsY[k] - sz * 0.5, sz, sz);
            }
        }
    }

    // 3. Pooled particles (mane embers, arrow wake, barrier-shatter shards, outro dust).
    if (lvl <= 3) {
        for (let i = 0; i < _SAG_PT_CAP; i++) {
            const p = _sagFx.ptPool[i];
            if (!p.active) continue;
            const t = 1 - p.life / p.max;
            const a = 1 - t;
            ctx.globalAlpha = a * 0.9;
            if (p.kind === 3) {
                // Crisp angular shatter prism shard
                const len = p.size * (1.2 - t * 0.4);
                ctx.strokeStyle = '#d8f1ff';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(p.x - Math.cos(p.angle) * len, p.y - Math.sin(p.angle) * len);
                ctx.lineTo(p.x + Math.cos(p.angle) * len, p.y + Math.sin(p.angle) * len);
                ctx.stroke();
            } else {
                const sz = p.size * (1.15 - t * 0.45);
                const spr = p.kind === 2 ? sp.ember : (p.kind === 1 ? sp.starBlue : sp.starGold);
                ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
            }
        }
    }

    ctx.restore();
}

// Layer 5: Autoshot Piercing Crescent (single drawImage per blade, called inside ctx.save())

function _sagFxDrawCrescent(ctx, shot) {
    const sp = _sagFxSprites();
    ctx.translate(shot.x, shot.y);
    ctx.rotate(Math.atan2(shot.vy, shot.vx));
    ctx.drawImage(sp.crescent, -16, -21);
}
