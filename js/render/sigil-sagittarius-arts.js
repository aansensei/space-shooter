// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Draws the Sagittarius union arts and the Genesis tier from window._sagArtsView.
// Every glow is baked into a sprite once, so a frame is only images, a few strokes and no shadowBlur.

const _SAG_GOLD = { main: '255,200,87', pale: '255,246,220', cool: '143,211,255', deep: '64,92,196' };
const _SAG_MINT = { main: '100,255,160', pale: '224,255,236', cool: '122,240,255', deep: '12,120,104' };
const _SAG_TRAIL_MAX = 15;
const _SAG_ART_RING_CAP = 56;
const _SAG_RAIN_SLOPE = 0.42;
const _SAG_STRIKE_MS = 1000;

const _sagArtFx = { time: 0, rings: [], ringAt: 0, burstMs: -1, auraMs: 0, strikeMs: -1, strikeX: 0, strikeY: 0, sprites: {}, pattern: { gold: null, mint: null }, patternCtx: null, volley: 0, volleyMs: 999 };
for (let i = 0; i < _SAG_ART_RING_CAP; i++) _sagArtFx.rings.push({ life: 0, max: 1, x: 0, y: 0, r0: 0, r1: 0, mint: false, spin: 0, star: 0 });

function _sagTone(c, a) { return 'rgba(' + c + ',' + a + ')'; }

function _sagSoftBlob(g, x, y, r, c, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, _sagTone(c, a));
    gr.addColorStop(0.5, _sagTone(c, a * 0.35));
    gr.addColorStop(1, _sagTone(c, 0));
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
}

function _sagSpike(g, x, y, r, w, c, a) {
    // needle arms, so the star reads as light and not as a cut out shape
    const n = w * 0.34;
    g.fillStyle = _sagTone(c, a);
    g.beginPath();
    g.moveTo(x, y - r); g.lineTo(x + n, y - n); g.lineTo(x + r, y); g.lineTo(x + n, y + n);
    g.lineTo(x, y + r); g.lineTo(x - n, y + n); g.lineTo(x - r, y); g.lineTo(x - n, y - n);
    g.fill();
}

// A great crescent facing +X: nebula flesh, a white hot outer edge and its own small constellation
function _sagBakeMoon(p) {
    const c = _sagMakeCanvas(300, 300), g = c.getContext('2d');
    g.translate(150, 150);
    const body = () => { g.beginPath(); g.arc(0, 0, 108, -1.948, 1.948); g.arc(-52, 0, 101.1, 1.45, -1.45, true); g.closePath(); };
    g.lineJoin = 'round';
    for (const [w, a] of [[34, 0.05], [22, 0.08], [12, 0.14], [6, 0.22]]) { body(); g.strokeStyle = _sagTone(p.main, a); g.lineWidth = w; g.stroke(); }
    const fill = g.createRadialGradient(-52, 0, 96, -52, 0, 162);
    fill.addColorStop(0, _sagTone(p.deep, 0.55)); fill.addColorStop(0.35, _sagTone(p.cool, 0.55));
    fill.addColorStop(0.72, _sagTone(p.main, 0.85)); fill.addColorStop(1, _sagTone(p.pale, 1));
    body(); g.fillStyle = fill; g.fill();
    g.save(); body(); g.clip();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
        const a = -1.5 + i * 0.375;
        _sagSoftBlob(g, Math.cos(a) * 78, Math.sin(a) * 82, 26 + _sagRand() * 18, i % 3 ? p.cool : '196,132,255', 0.34);
    }
    for (let i = 0; i < 46; i++) {
        const a = (_sagRand() - 0.5) * 3.4, r = 62 + _sagRand() * 44;
        g.fillStyle = _sagTone(p.pale, 0.35 + _sagRand() * 0.6);
        g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1.2, 1.2);
    }
    g.lineWidth = 1;
    for (let i = 0; i < 4; i++) { g.strokeStyle = _sagTone(p.pale, 0.30 - i * 0.05); g.beginPath(); g.arc(-10 - i * 12, 0, 103 - i * 1.5, -1.5, 1.5); g.stroke(); }
    g.strokeStyle = _sagTone(p.pale, 0.75); g.lineWidth = 1.2; g.beginPath();
    const beads = [];
    for (let i = 0; i < 7; i++) { const a = -1.26 + i * 0.42; beads.push([Math.cos(a) * (i % 2 ? 72 : 88), Math.sin(a) * (i % 2 ? 78 : 86)]); }
    beads.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    for (const [x, y] of beads) { _sagSoftBlob(g, x, y, 11, p.pale, 0.7); _sagSpike(g, x, y, 8, 5, '255,255,255', 0.95); }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.96)'; g.lineWidth = 3.2; g.beginPath(); g.arc(0, 0, 107, -1.78, 1.78); g.stroke();
    g.strokeStyle = _sagTone(p.main, 0.75); g.lineWidth = 1.4; g.beginPath(); g.arc(-52, 0, 101, -1.38, 1.38); g.stroke();
    for (const s of [-1, 1]) { _sagSoftBlob(g, -39, s * 100, 22, p.pale, 0.8); _sagSpike(g, -39, s * 100, 17, 7, '255,255,255', 0.9); }
    return c;
}

function _sagBakeStar(p) {
    const c = _sagMakeCanvas(160, 160), g = c.getContext('2d');
    _sagSoftBlob(g, 80, 80, 78, p.main, 0.55);
    _sagSoftBlob(g, 80, 80, 36, p.pale, 0.95);
    g.save(); g.translate(80, 80); g.rotate(Math.PI / 4); _sagSpike(g, 0, 0, 40, 9, p.cool, 0.75); g.restore();
    _sagSpike(g, 80, 80, 78, 11, p.pale, 0.95);
    _sagSoftBlob(g, 80, 80, 13, '255,255,255', 1);
    return c;
}

// Meteor facing +X with the head near the right end
function _sagBakeStreak(p) {
    const c = _sagMakeCanvas(440, 72), g = c.getContext('2d');
    const taper = (w, a, tone, from) => {
        const gr = g.createLinearGradient(from, 0, 412, 0);
        gr.addColorStop(0, _sagTone(tone, 0)); gr.addColorStop(0.6, _sagTone(tone, a * 0.45)); gr.addColorStop(1, _sagTone(tone, a));
        g.fillStyle = gr; g.beginPath(); g.moveTo(from, 36);
        g.quadraticCurveTo(330, 36 - w * 0.7, 404, 36 - w); g.arc(404, 36, w, -Math.PI / 2, Math.PI / 2); g.quadraticCurveTo(330, 36 + w * 0.7, from, 36); g.fill();
    };
    taper(26, 0.30, p.deep, 0); taper(17, 0.50, p.main, 30); taper(9, 0.80, p.cool, 90); taper(4, 1, '255,255,255', 170);
    for (let i = 0; i < 30; i++) {
        const u = _sagRand(); g.fillStyle = _sagTone(p.pale, 0.2 + u * 0.6);
        g.fillRect(40 + u * 340, 36 + (_sagRand() - 0.5) * (10 + u * 34), 1.6, 1.6);
    }
    _sagSoftBlob(g, 404, 36, 34, p.pale, 0.95);
    return c;
}

// Astral chart: graduated rings around an eight pointed star figure
function _sagBakeChart(p) {
    const c = _sagMakeCanvas(512, 512), g = c.getContext('2d');
    g.translate(256, 256);
    _sagSoftBlob(g, 0, 0, 250, p.main, 0.16);
    const ring = (r, w, a) => { g.strokeStyle = _sagTone(p.main, a * 0.28); g.lineWidth = w * 4; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); g.strokeStyle = _sagTone(p.pale, a); g.lineWidth = w; g.stroke(); };
    ring(236, 2.2, 0.9); ring(222, 1, 0.6); ring(170, 1.4, 0.75); ring(88, 1.2, 0.7);
    for (let i = 0; i < 96; i++) {
        const a = i * Math.PI / 48, big = i % 12 === 0, r = big ? 202 : i % 4 === 0 ? 210 : 216;
        g.strokeStyle = _sagTone(p.pale, big ? 0.9 : 0.5); g.lineWidth = big ? 2 : 1;
        g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * 222, Math.sin(a) * 222); g.stroke();
    }
    for (const [skip, r, a] of [[3, 170, 0.8], [2, 170, 0.35], [3, 88, 0.6]]) {
        g.strokeStyle = _sagTone(p.main, a); g.lineWidth = 1.6; g.beginPath();
        for (let i = 0; i < 8; i++) {
            const a0 = i * Math.PI / 4, a1 = (i + skip) * Math.PI / 4;
            g.moveTo(Math.cos(a0) * r, Math.sin(a0) * r); g.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
        }
        g.stroke();
    }
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, x = Math.cos(a) * 170, y = Math.sin(a) * 170;
        _sagSoftBlob(g, x, y, 24, p.main, 0.7); _sagSpike(g, x, y, 17, 7, '255,255,255', 0.95);
        g.save(); g.rotate(a + Math.PI / 8); g.strokeStyle = _sagTone(p.pale, 0.55); g.lineWidth = 1.2;
        g.beginPath(); g.arc(196, 0, 7, -2.2, 2.2); g.moveTo(189, 0); g.lineTo(206, 0); g.stroke(); g.restore();
    }
    return c;
}

function _sagBakeSky(p) {
    const c = _sagMakeCanvas(1024, 320), g = c.getContext('2d');
    const base = g.createLinearGradient(0, 0, 0, 320);
    base.addColorStop(0, 'rgba(8,8,44,0.92)'); base.addColorStop(0.5, 'rgba(12,16,66,0.55)'); base.addColorStop(1, 'rgba(12,16,66,0)');
    g.fillStyle = base; g.fillRect(0, 0, 1024, 320);
    g.globalCompositeOperation = 'lighter';
    const tones = [p.deep, '132,72,214', p.cool, p.main];
    for (let i = 0; i < 26; i++) _sagSoftBlob(g, _sagRand() * 1024, _sagRand() * 130, 60 + _sagRand() * 120, tones[i % 4], i % 4 === 3 ? 0.13 : 0.24);
    // a bright river of light runs through the band
    for (let i = 0; i < 40; i++) { const x = i * 27; _sagSoftBlob(g, x, 70 + Math.sin(x * 0.008) * 34, 46, i % 2 ? p.pale : p.cool, 0.13); }
    for (let i = 0; i < 230; i++) {
        const x = _sagRand() * 1024, y = Math.pow(_sagRand(), 1.5) * 250, s = 0.8 + _sagRand() * 1.5;
        g.fillStyle = _sagTone('255,255,255', (0.3 + _sagRand() * 0.7) * (1 - y / 290)); g.fillRect(x, y, s, s);
    }
    for (let i = 0; i < 16; i++) { const x = 30 + i * 64, y = 24 + _sagRand() * 100; _sagSoftBlob(g, x, y, 20, p.pale, 0.6); _sagSpike(g, x, y, 10 + _sagRand() * 12, 5, '255,255,255', 0.9); }
    // the band melts away toward the bottom and both ends
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 0, 0, 320);
    fade.addColorStop(0, '#000'); fade.addColorStop(0.45, 'rgba(0,0,0,0.8)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(0, 0, 1024, 320);
    return c;
}

// Seamless star cloud that fills a closed constellation
function _sagBakeCloud(p) {
    const c = _sagMakeCanvas(320, 320), g = c.getContext('2d');
    g.fillStyle = 'rgba(10,12,58,0.72)'; g.fillRect(0, 0, 320, 320);
    g.globalCompositeOperation = 'lighter';
    const tones = [p.deep, '132,72,214', p.cool, p.main, p.deep];
    for (let i = 0; i < 20; i++) {
        const x = _sagRand() * 320, y = _sagRand() * 320, r = 46 + _sagRand() * 60;
        for (let ox = -320; ox <= 320; ox += 320) for (let oy = -320; oy <= 320; oy += 320) _sagSoftBlob(g, x + ox, y + oy, r, tones[i % 5], 0.26);
    }
    for (let i = 0; i < 120; i++) { const s = 0.8 + _sagRand() * 1.6; g.fillStyle = _sagTone('255,255,255', 0.3 + _sagRand() * 0.7); g.fillRect(_sagRand() * 318, _sagRand() * 318, s, s); }
    for (let i = 0; i < 9; i++) _sagSpike(g, 24 + _sagRand() * 270, 24 + _sagRand() * 270, 6 + _sagRand() * 9, 4, p.pale, 0.9);
    return c;
}

function _sagBakeRays(p) {
    const c = _sagMakeCanvas(512, 512), g = c.getContext('2d');
    g.translate(256, 256);
    _sagSoftBlob(g, 0, 0, 200, p.main, 0.5); _sagSoftBlob(g, 0, 0, 80, '255,255,255', 0.8);
    for (let i = 0; i < 28; i++) {
        const len = 130 + _sagRand() * 120, w = 0.018 + _sagRand() * 0.05;
        const gr = g.createLinearGradient(0, 0, len, 0);
        gr.addColorStop(0, _sagTone(p.pale, 0.75)); gr.addColorStop(0.4, _sagTone(p.main, 0.32)); gr.addColorStop(1, _sagTone(p.main, 0));
        g.save(); g.rotate(i * Math.PI / 14 + _sagRand() * 0.16); g.fillStyle = gr;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(len, -len * w); g.lineTo(len, len * w); g.fill(); g.restore();
    }
    return c;
}

// The Spirit's own wing recoloured to Phōtokrystos green
function _sagBakeMintWing() {
    const src = _sagState.sprites.wing, c = _sagMakeCanvas(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(8, 0, 160, 0);
    gr.addColorStop(0, 'rgba(236,255,244,0.85)'); gr.addColorStop(0.35, 'rgba(100,255,160,0.8)'); gr.addColorStop(1, 'rgba(0,214,190,0.8)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    return c;
}

// Genesis star arrow facing +X, baked at twice its drawn 104 x 44: a gold veined lance head on a shaft of light, emerald feathers behind
function _sagBakeGenesisArrow() {
    const p = _SAG_MINT, c = _sagMakeCanvas(208, 88), g = c.getContext('2d');
    g.scale(2, 2); g.translate(74, 22);
    g.lineJoin = 'round'; g.lineCap = 'round';
    _sagSoftBlob(g, 8, 0, 21, p.main, 0.85);
    const shaft = g.createLinearGradient(-72, 0, 16, 0);
    shaft.addColorStop(0, _sagTone(p.cool, 0)); shaft.addColorStop(0.5, _sagTone(p.cool, 0.75)); shaft.addColorStop(1, _sagTone(p.pale, 1));
    g.fillStyle = shaft; g.beginPath(); g.moveTo(-72, 0); g.lineTo(12, -2.1); g.lineTo(12, 2.1); g.fill();
    for (const s of [-1, 1]) {
        // three feathers a side, the last one longest
        for (let i = 0; i < 3; i++) {
            const x = -18 - i * 8, r = 7 + i * 2.2;
            const f = g.createLinearGradient(x, 0, x - 12, s * r);
            f.addColorStop(0, _sagTone(p.pale, 1)); f.addColorStop(0.5, _sagTone(p.main, 1)); f.addColorStop(1, _sagTone('0,190,150', 0.7));
            g.fillStyle = f; g.beginPath(); g.moveTo(x + 7, 0); g.quadraticCurveTo(x - 1, s * r * 0.55, x - 13, s * r); g.quadraticCurveTo(x - 9, s * r * 0.35, x - 6, 0); g.fill();
        }
        // swept barbs
        g.fillStyle = s < 0 ? _sagTone(p.main, 1) : _sagTone('26,190,124', 1);
        g.beginPath(); g.moveTo(17, 0); g.quadraticCurveTo(6, s * 4.5, -9, s * 13); g.quadraticCurveTo(-3, s * 5, 0, s * 1.2); g.closePath(); g.fill();
        g.strokeStyle = _sagTone(_SAG_GOLD.main, 0.95); g.lineWidth = 0.9; g.stroke();
        // lance facets
        g.fillStyle = s < 0 ? '#ffffff' : _sagTone('255,232,160', 1);
        g.beginPath(); g.moveTo(28, 0); g.lineTo(8, s * 4.2); g.lineTo(-4, 0); g.closePath(); g.fill();
    }
    g.strokeStyle = _sagTone(_SAG_GOLD.main, 1); g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(28, 0); g.lineTo(8, -4.2); g.lineTo(-4, 0); g.lineTo(8, 4.2); g.closePath(); g.stroke();
    _sagSoftBlob(g, 6, 0, 7, '255,255,255', 0.9);
    _sagSpike(g, 24, 0, 9, 3, '255,255,255', 0.95);
    return c;
}

// The light bow that rides over the ship while the Genesis volleys leave it, drawn 150 x 70 around its string
function _sagBakeGenesisBow() {
    const p = _SAG_MINT, c = _sagMakeCanvas(300, 140), g = c.getContext('2d');
    g.scale(2, 2); g.translate(75, 56); g.lineCap = 'round';
    const limb = () => { g.beginPath(); g.moveTo(-66, -4); g.bezierCurveTo(-58, -18, -40, -16, -30, -26); g.quadraticCurveTo(0, -52, 30, -26); g.bezierCurveTo(40, -16, 58, -18, 66, -4); };
    for (const [w, col] of [[11, _sagTone(p.main, 0.10)], [6, _sagTone(p.main, 0.28)], [2.8, _sagTone(p.pale, 0.95)]]) { limb(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
    limb(); g.strokeStyle = _sagTone(_SAG_GOLD.main, 0.95); g.lineWidth = 1; g.stroke();
    for (const [x, y, r] of [[-66, -4, 8], [66, -4, 8], [-30, -26, 7], [30, -26, 7], [0, -39, 11]]) { _sagSoftBlob(g, x, y, r, p.main, 0.8); _sagSpike(g, x, y, r, r * 0.4, '255,255,255', 0.95); }
    return c;
}

const _SAG_ART_BAKES = [['genesisArrow', _sagBakeGenesisArrow], ['genesisBow', _sagBakeGenesisBow]];
for (const [suffix, p] of [['Gold', _SAG_GOLD], ['Mint', _SAG_MINT]]) {
    _SAG_ART_BAKES.push(['moon' + suffix, () => _sagBakeMoon(p)], ['star' + suffix, () => _sagBakeStar(p)], ['streak' + suffix, () => _sagBakeStreak(p)],
        ['chart' + suffix, () => _sagBakeChart(p)], ['sky' + suffix, () => _sagBakeSky(p)], ['cloud' + suffix, () => _sagBakeCloud(p)], ['rays' + suffix, () => _sagBakeRays(p)]);
}

function _sagArtSprite(name) {
    const sp = _sagArtFx.sprites;
    if (!sp[name]) sp[name] = name === 'mintWing' ? _sagBakeMintWing() : _SAG_ART_BAKES.find(b => b[0] === name)[1]();
    return sp[name];
}

function _sagArtRing(x, y, r0, r1, ms, mint, star) {
    const r = _sagArtFx.rings[_sagArtFx.ringAt];
    _sagArtFx.ringAt = (_sagArtFx.ringAt + 1) % _SAG_ART_RING_CAP;
    r.x = x; r.y = y; r.r0 = r0; r.r1 = r1; r.life = r.max = ms; r.mint = !!mint; r.star = star || 0; r.spin = _sagRand() * Math.PI;
}

function _sagArtSparks(x, y, count, speed, mint) {
    const lvl = _sagGfx();
    if (lvl >= 3 || _sagReduced()) return;
    const n = lvl === 0 ? count : Math.ceil(count / 2);
    for (let i = 0; i < n; i++) {
        const a = _sagRand() * Math.PI * 2, v = speed * (0.35 + _sagRand() * 0.8);
        _sagSpawnPt(x, y, Math.cos(a) * v, Math.sin(a) * v, 300 + _sagRand() * 320, 1.8 + _sagRand() * 2.4, mint ? 2 : i % 2, false, 0, 0);
    }
}

function _sagArtsFxReset() {
    for (const r of _sagArtFx.rings) r.life = 0;
    _sagArtFx.burstMs = -1; _sagArtFx.auraMs = 0; _sagArtFx.strikeMs = -1;
}

// Public game hooks
function _sagFxGenesis(x, y) {
    _sagArtFx.burstMs = 0;
    const reach = Math.max(canvas.width, canvas.height);
    _sagArtRing(x, y, 30, reach * 0.55, 700, true, 0);
    _sagArtRing(x, y, 20, reach * 0.85, 950, true, 0);
    _sagArtSparks(x, y, 30, 9, true);
}
// The Genesis great arrow lands: a chart opens on the struck foe
function _sagFxGenesisStrike(x, y) {
    const fx = _sagArtFx, reach = Math.min(canvas.width, canvas.height);
    fx.strikeMs = 0; fx.strikeX = x; fx.strikeY = y;
    _sagArtRing(x, y, 20, reach * 0.42, 520, true, 260);
    _sagArtRing(x, y, 10, reach * 0.68, 760, true, 0);
    _sagArtSparks(x, y, 34, 11, true);
}
function _sagFxCometNode(x, y, mint) { _sagArtRing(x, y, 12, 78, 420, mint, 120); _sagArtSparks(x, y, 9, 5.5, mint); }
function _sagFxFigureClosed(pts, mint) { for (const p of pts) { _sagArtRing(p.x, p.y, 10, 120, 560, mint, 150); _sagArtSparks(p.x, p.y, 7, 7, mint); } }
function _sagFxStarLand(x, y, mint) { _sagArtRing(x, y, 14, 84, 400, mint, 130); _sagArtSparks(x, y, 5, 6, mint); }

function _sagArtsFxUpdate(deltaTime) {
    const fx = _sagArtFx, phase = window._sagUnionView.phase;
    fx.time += deltaTime;
    if (fx.burstMs >= 0) { fx.burstMs += deltaTime; if (fx.burstMs > 900) fx.burstMs = -1; }
    if (fx.strikeMs >= 0) { fx.strikeMs += deltaTime; if (fx.strikeMs > _SAG_STRIKE_MS) fx.strikeMs = -1; }
    const aura = _sagArts.genesis && (phase === 'intro' || phase === 'active');
    fx.auraMs = Math.max(0, Math.min(500, fx.auraMs + (aura ? deltaTime : -deltaTime)));
    for (const r of fx.rings) if (r.life > 0) r.life -= deltaTime;
    fx.volleyMs += deltaTime;
    if (fx.volley !== _sag.volley) { fx.volley = _sag.volley; fx.volleyMs = 0; }
    // Star dust shed along the Genesis arrows
    if (_sagArts.genesis && _sagGfx() === 0 && !_sagReduced()) for (const a of _sag.arrows) {
        if (_sagRand() < 0.14) _sagSpawnPt(a.x - a.vx, a.y - a.vy, a.vx * 0.12 + (_sagRand() - 0.5) * 1.6, a.vy * 0.12 + (_sagRand() - 0.5) * 1.6, 260 + _sagRand() * 200, 1.6 + _sagRand() * 1.8, _sagRand() < 0.3 ? 1 : 2, false, 0, 0);
    }
    // One sprite a frame while the constellation is lit, so pressing S never pays for all of them
    if (phase === 'ready') {
        const next = _SAG_ART_BAKES.find(b => !fx.sprites[b[0]]);
        if (next) _sagArtSprite(next[0]);
    }
    const m = _sagArts.moons;
    if (m) for (const b of m.blades) {
        const t = b.trail || (b.trail = []);
        t.push(b.x, b.y);
        if (t.length > _SAG_TRAIL_MAX * 2) t.splice(0, 2);
    }
    for (const c of _sagArts.comets) if (c.wait <= 0 && _sagGfx() <= 1) _sagArtSparks(c.x, c.y, 2, 2.4, c.genesis);
}

function _sagArtDisc(ctx, img, x, y, size, rot, alpha) {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = Math.min(1, alpha);
    if (!rot) { ctx.drawImage(img, x - size / 2, y - size / 2, size, size); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.restore();
}

// Strokes the current path as a soft beam: wide haze, colour, white core
function _sagBeam(ctx, p, w, a, lvl) {
    ctx.globalAlpha = 1;
    if (lvl <= 2) { ctx.strokeStyle = _sagTone(p.main, 0.16 * a); ctx.lineWidth = w * 5; ctx.stroke(); }
    ctx.strokeStyle = _sagTone(p.main, 0.55 * a); ctx.lineWidth = w * 2; ctx.stroke();
    ctx.strokeStyle = _sagTone('255,255,255', 0.95 * a); ctx.lineWidth = w * 0.7; ctx.stroke();
}

function _sagBoltPath(ctx, x0, y0, x1, y1, seed, sway) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, n = Math.max(4, Math.min(14, (len / 46) | 0));
    ctx.moveTo(x0, y0);
    for (let i = 1; i < n; i++) {
        const h = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453, off = (h - Math.floor(h) - 0.5) * sway;
        const x = x0 + dx * i / n - dy / len * off, y = y0 + dy * i / n + dx / len * off;
        ctx.lineTo(x, y);
        // short forks peel off the main bolt
        if (i % 4 === 2) { ctx.lineTo(x + off * 0.9 + dx / n * 0.5, y + dy / n * 0.8 + 12); ctx.moveTo(x, y); }
    }
    ctx.lineTo(x1, y1);
}

// Trail of an arrow as points with their normals, oldest first and ending on the arrow itself
function _sagArrowSpine(a) {
    const n = a._tn, cap = _SAG_ARROW_TRAIL_LEN, pts = [];
    for (let k = 0; k <= n; k++) {
        const i = (a._th - n + k + cap) % cap;
        pts.push({ x: k < n ? a._tx[i] : a.x, y: k < n ? a._ty[i] : a.y, nx: 0, ny: 0 });
    }
    for (let k = 0; k <= n; k++) {
        const p = pts[Math.max(0, k - 1)], q = pts[Math.min(n, k + 1)], d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        pts[k].nx = (p.y - q.y) / d; pts[k].ny = (q.x - p.x) / d;
    }
    return pts;
}

// Smooth line through points shifted along their normals
function _sagSpineCurve(ctx, pts, offset, back) {
    const n = pts.length - 1, at = k => { const i = back ? n - k : k, p = pts[i], o = offset(i / n); return [p.x + p.nx * o, p.y + p.ny * o]; };
    const first = at(0);
    if (back) ctx.lineTo(first[0], first[1]); else ctx.moveTo(first[0], first[1]);
    for (let k = 1; k < n; k++) { const a = at(k), b = at(k + 1); ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    const last = at(n); ctx.lineTo(last[0], last[1]);
}

// Ribbon that swells from nothing at the tail to its full width at the arrow
function _sagFillRibbon(ctx, pts, width, tone) {
    ctx.beginPath();
    _sagSpineCurve(ctx, pts, u => width * 0.5 * Math.pow(u, 0.8), false);
    _sagSpineCurve(ctx, pts, u => -width * 0.5 * Math.pow(u, 0.8), true);
    ctx.closePath(); ctx.fillStyle = tone; ctx.fill();
}

function _sagDrawGenesisArrows(ctx, arrows, lvl) {
    const fx = _sagArtFx, still = _sagReduced();
    ctx.save();
    // The bow flares and its string snaps with every volley
    if (_sag.phase === 'active') {
        const kick = still ? 0 : Math.max(0, 1 - fx.volleyMs / 110), k = 1 + kick * 0.07, x = player.x, y = player.y - 24;
        ctx.globalAlpha = 0.62 + 0.38 * kick;
        ctx.drawImage(_sagArtSprite('genesisBow'), x - 75 * k, y - 56 * k, 150 * k, 70 * k);
        ctx.strokeStyle = _sagTone(_SAG_MINT.pale, 0.85); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x - 66 * k, y - 4 * k); ctx.quadraticCurveTo(x, y + 26 * (1 - kick), x + 66 * k, y - 4 * k); ctx.stroke();
        if (kick > 0) for (let side = -1; side <= 1; side++) _sagArtDisc(ctx, _sagArtSprite('starMint'), x + side * 30, y - (side ? 26 : 39), 34 + 34 * kick, 0, kick * 0.9);
    }
    if (lvl <= 1) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    for (const a of arrows) {
        if (!(a._tn >= 3)) continue;
        const w = a.shard ? 0.75 : 1, pts = _sagArrowSpine(a);
        _sagFillRibbon(ctx, pts, 22 * w, _sagTone(_SAG_MINT.main, 0.24));
        _sagFillRibbon(ctx, pts, 11 * w, _sagTone(_SAG_MINT.cool, 0.42));
        _sagFillRibbon(ctx, pts, 3.4 * w, _sagTone('255,255,255', 0.9));
        if (lvl > 1) continue;
        // two gold filaments bow away from the ribbon and meet again at the arrow
        const swell = still ? 8 : 8 + 2.5 * Math.sin(fx.time * 0.012 + a.vx);
        ctx.beginPath();
        for (const s of [-1, 1]) _sagSpineCurve(ctx, pts, u => s * swell * w * Math.sin(Math.PI * u), false);
        ctx.strokeStyle = _sagTone(_SAG_GOLD.main, 0.8); ctx.lineWidth = 1.1; ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    const img = _sagArtSprite('genesisArrow');
    for (const a of arrows) {
        // An arrow unfolds to full size in its first moments
        const k = (a.shard ? 0.76 : 1) * (0.55 + 0.45 * _sagClamp(a.age / 90, 0, 1));
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(a.vy, a.vx));
        ctx.drawImage(img, -74 * k, -22 * k, 104 * k, 44 * k); ctx.restore();
    }
    ctx.restore();
}

function _sagDrawSky(ctx, mint, alpha, lvl) {
    if (alpha <= 0.01 || lvl >= 4) return;
    const W = canvas.width, h = canvas.height * 0.46, drift = _sagReduced() ? 0 : Math.sin(_sagArtFx.time * 0.0004) * W * 0.04;
    ctx.globalAlpha = alpha;
    ctx.drawImage(_sagArtSprite(mint ? 'skyMint' : 'skyGold'), -W * 0.05 + drift, -h * 0.12 * (1 - alpha), W * 1.1, h);
}

// Genesis: an astral chart turns under the ship and green wings open above and below the golden pair
function _sagDrawGenesisAura(ctx, lvl) {
    const fx = _sagArtFx, a = _sagEaseOutCubic(fx.auraMs / 500);
    if (a <= 0.01) return;
    const still = _sagReduced(), t = still ? 0 : fx.time * 0.001, x = player.x, y = player.y;
    const k = canvas.height > canvas.width * 1.15 ? 0.78 : 1;
    ctx.save();
    if (lvl <= 3) {
        ctx.save(); ctx.translate(x, y + 16); ctx.scale(1, 0.40);
        _sagArtDisc(ctx, _sagArtSprite('chartMint'), 0, 0, 330 * k * a, t * 0.7 + 0.001, 0.85 * a);
        if (lvl <= 1) _sagArtDisc(ctx, _sagArtSprite('chartGold'), 0, 0, 210 * k * a, -t * 1.1, 0.6 * a);
        ctx.restore();
        if (lvl <= 1) _sagArtDisc(ctx, _sagArtSprite('raysMint'), x, y - 6, 300 * k * a, t * 0.25 + 0.001, 0.30 * a);
        if (!fx.sprites.mintWing && _sagState.sprites) _sagArtSprite('mintWing');
        const wing = fx.sprites.mintWing;
        if (wing) for (let side = -1; side <= 1; side += 2) {
            for (const [lift, size, phase] of [[-0.62, 1.22, 0], [0.52, 0.86, 1.4]]) {
                ctx.save(); ctx.translate(x, y); ctx.scale(side * k * size * a, k * size * a);
                ctx.rotate(lift + Math.sin(t * 3 + phase) * 0.06);
                ctx.globalAlpha = 0.82 * a; ctx.drawImage(wing, -8, -78, 168, 144); ctx.restore();
            }
        }
    }
    ctx.restore();
}

// Genesis archer: Phōtokrystos's wings open from its back and a chart turns around the drawn bow. Drawn in the archer's own space.
function _sagDrawGenesisArcher(ctx, s, alpha, charge, lvl) {
    const t = _sagReduced() ? 0 : _sagArtFx.time * 0.001, u = s.archerScale;
    ctx.save();
    if (lvl <= 1) _sagArtDisc(ctx, _sagArtSprite('raysMint'), s.gripX, s.gripY, 150 * u * (0.5 + 0.5 * charge), t * 0.4 + 0.001, 0.55 * alpha * charge);
    _sagArtDisc(ctx, _sagArtSprite('chartMint'), s.gripX, s.gripY, 104 * u * (0.5 + 0.5 * charge), t * 0.9 + 0.001, 0.8 * alpha * charge);
    if (_sagState.sprites) {
        const wing = _sagArtSprite('mintWing'), k = u * 0.62 * (0.35 + 0.65 * charge);
        // both wings sweep back from the shoulders, the lower one shorter
        for (const [lift, size, phase] of [[0.42, 1, 0], [-0.22, 0.72, 1.3]]) {
            ctx.save(); ctx.translate(s.chestX - 6 * u, s.chestY - 6 * u); ctx.scale(-k * size, k * size);
            ctx.rotate(-lift + Math.sin(t * 2.6 + phase) * 0.05);
            ctx.globalAlpha = 0.78 * alpha; ctx.drawImage(wing, -8, -78, 168, 144); ctx.restore();
        }
    }
    ctx.restore();
}

// Emerald and gold lance head worn by the great arrow
function _sagDrawGenesisHead(ctx, x, y, angle, k) {
    const size = 0.5 + 1.1 * k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.globalAlpha = _sagClamp(k * 1.4, 0, 1);
    ctx.drawImage(_sagArtSprite('genesisArrow'), -96 * size, -22 * size, 104 * size, 44 * size);
    ctx.restore();
}

// Emerald light around the great arrow and along the line it cut
function _sagDrawGenesisBeam(ctx, x0, y0, x1, y1, k, lvl) {
    if (lvl >= 4) return;
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 1) return;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
    if (lvl <= 1) ctx.globalCompositeOperation = 'lighter';
    for (const [w, tone] of [[58, _sagTone(_SAG_MINT.main, 0.20)], [30, _sagTone(_SAG_MINT.cool, 0.34)], [10, _sagTone('255,255,255', 0.8)]]) {
        ctx.globalAlpha = k; ctx.fillStyle = tone;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.65, -w * k, len, 0); ctx.quadraticCurveTo(len * 0.65, w * k, 0, 0); ctx.fill();
    }
    ctx.restore();
}

function _sagDrawFigure(ctx, n, lvl) {
    const mint = n.genesis, p = mint ? _SAG_MINT : _SAG_GOLD, u = n.age / SAG_NOVA_MS;
    const flare = 1 - _sagClamp(n.age / 220, 0, 1), fade = 1 - _sagEaseInOutQuad(_sagClamp((u - 0.35) / 0.65, 0, 1));
    let cx = 0, cy = 0, reach = 0;
    for (const q of n.pts) { cx += q.x; cy += q.y; }
    cx /= n.pts.length; cy /= n.pts.length;
    for (const q of n.pts) reach = Math.max(reach, Math.hypot(q.x - cx, q.y - cy));
    const grow = 1 + 0.07 * _sagEaseOutCubic(u);
    const trace = () => { ctx.beginPath(); n.pts.forEach((q, i) => { const x = cx + (q.x - cx) * grow, y = cy + (q.y - cy) * grow; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); };
    ctx.save();
    if (lvl <= 3) {
        ctx.save(); trace(); ctx.clip();
        const key = mint ? 'mint' : 'gold';
        if (_sagArtFx.patternCtx !== ctx) { _sagArtFx.patternCtx = ctx; _sagArtFx.pattern.gold = _sagArtFx.pattern.mint = null; }
        if (!_sagArtFx.pattern[key]) _sagArtFx.pattern[key] = ctx.createPattern(_sagArtSprite(mint ? 'cloudMint' : 'cloudGold'), 'repeat');
        ctx.globalAlpha = fade * 0.88; ctx.fillStyle = _sagArtFx.pattern[key];
        ctx.fillRect(cx - reach * 1.1, cy - reach * 1.1, reach * 2.2, reach * 2.2);
        if (lvl <= 2) {
            ctx.globalCompositeOperation = 'lighter';
            _sagArtDisc(ctx, _sagArtSprite(mint ? 'raysMint' : 'raysGold'), cx, cy, reach * (1.1 + 1.5 * _sagEaseOutCubic(u)), u * 0.5 + 0.001, fade * 0.9);
            _sagArtDisc(ctx, _sagArtSprite(mint ? 'chartMint' : 'chartGold'), cx, cy, reach * (0.7 + 0.8 * _sagEaseOutCubic(u)), -u * 1.1 - 0.001, fade * 0.85);
        }
        if (flare > 0 && !_sagReduced()) { ctx.globalAlpha = flare * 0.42; ctx.fillStyle = _sagTone(p.pale, 1); ctx.fillRect(cx - reach * 1.1, cy - reach * 1.1, reach * 2.2, reach * 2.2); }
        ctx.restore();
    }
    ctx.lineJoin = 'round'; trace(); _sagBeam(ctx, p, 2.2 + flare * 4, fade, lvl);
    ctx.restore();
}

// Beneath the enemies: sky, chart, wings, and the light inside a closed figure
// Drawn first of all, so the great arrow and its burst stay in front of the storm it calls
function _sagArtsDrawThunderSky(ctx) {
    const th = _sagArts.thunder;
    if (!th) return;
    ctx.save();
    _sagDrawSky(ctx, true, _sagClamp(th.age / 60, 0, 1) * _sagClamp((SAG_THUNDER_STRIKES * SAG_THUNDER_GAP_MS + 320 - th.age) / 320, 0, 1), _sagGfx());
    ctx.restore();
}

function _sagArtsDrawUnder(ctx) {
    const A = _sagArts, fx = _sagArtFx;
    if (!A.rain && !A.novas.length && fx.auraMs <= 0 && fx.burstMs < 0 && fx.strikeMs < 0) return;
    const lvl = _sagGfx();
    ctx.save();
    if (A.rain) _sagDrawSky(ctx, A.rain.genesis, _sagClamp(A.rain.age / 260, 0, 1) * _sagClamp((SAG_RAIN_MS + 500 - A.rain.age) / 450, 0, 1), lvl);
    for (const n of A.novas) _sagDrawFigure(ctx, n, lvl);
    _sagDrawGenesisAura(ctx, lvl);
    if (fx.strikeMs >= 0 && lvl <= 3) {
        const u = fx.strikeMs / _SAG_STRIKE_MS, size = Math.min(canvas.width, canvas.height) * (0.25 + 0.65 * _sagEaseOutCubic(u)), a = 1 - _sagEaseInOutQuad(u);
        if (lvl <= 2) _sagArtDisc(ctx, _sagArtSprite('raysMint'), fx.strikeX, fx.strikeY, size * 1.25, -u * 0.6 - 0.001, 0.8 * a);
        _sagArtDisc(ctx, _sagArtSprite('chartMint'), fx.strikeX, fx.strikeY, size, u * 1.1 + 0.001, a);
        if (lvl <= 1) _sagArtDisc(ctx, _sagArtSprite('chartGold'), fx.strikeX, fx.strikeY, size * 0.62, -u * 1.7 - 0.001, 0.9 * a);
    }
    if (fx.burstMs >= 0 && lvl <= 3) {
        const u = fx.burstMs / 900, size = Math.min(canvas.width, canvas.height) * (0.5 + 1.5 * _sagEaseOutCubic(u));
        if (lvl <= 2) ctx.globalCompositeOperation = 'lighter';
        _sagArtDisc(ctx, _sagArtSprite('raysMint'), player.x, player.y, size, u * 0.7 + 0.001, (1 - u) * (_sagReduced() ? 0.4 : 1));
        _sagArtDisc(ctx, _sagArtSprite('chartMint'), player.x, player.y, size * 0.8, -u * 1.4 - 0.001, (1 - u) * 0.9);
    }
    ctx.restore();
}

// Light band swept by a moon's edge, brightest right behind the blade
function _sagDrawMoonTrail(ctx, b, size, p, alpha, lvl) {
    const t = b.trail, n = t ? t.length / 2 : 0;
    if (n < 3 || lvl >= 3) return;
    const edge = (i, side) => {
        const j = Math.max(1, i), dx = t[j * 2] - t[j * 2 - 2], dy = t[j * 2 + 1] - t[j * 2 - 1], d = Math.hypot(dx, dy) || 1;
        const w = size * (0.25 + 0.72 * i / (n - 1)) * side;
        return [t[i * 2] - dy / d * w, t[i * 2 + 1] + dx / d * w];
    };
    let a0 = edge(0, 1), b0 = edge(0, -1);
    const tips = [[a0], [b0]];
    ctx.fillStyle = _sagTone(p.cool, 1);
    for (let i = 1; i < n; i++) {
        const a1 = edge(i, 1), b1 = edge(i, -1), u = i / (n - 1);
        ctx.globalAlpha = alpha * u * u * 0.34;
        ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b0[0], b0[1]); ctx.fill();
        a0 = a1; b0 = b1; tips[0].push(a1); tips[1].push(b1);
    }
    ctx.globalAlpha = alpha * 0.8; ctx.strokeStyle = _sagTone(p.pale, 1); ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const line of tips) for (let i = n >> 1; i < n; i++) if (i === n >> 1) ctx.moveTo(line[i][0], line[i][1]); else ctx.lineTo(line[i][0], line[i][1]);
    ctx.stroke();
}

function _sagDrawMoons(ctx, m, lvl) {
    const p = m.genesis ? _SAG_MINT : _SAG_GOLD, img = _sagArtSprite(m.genesis ? 'moonMint' : 'moonGold');
    const alpha = _sagClamp(m.age / 180, 0, 1) * _sagClamp((SAG_MOON_MS - m.age) / 260, 0, 1);
    ctx.save();
    if (lvl <= 1) ctx.globalCompositeOperation = 'lighter';
    for (const b of m.blades) _sagDrawMoonTrail(ctx, b, m.size, p, alpha, lvl);
    ctx.globalCompositeOperation = 'source-over';
    for (const b of m.blades) _sagArtDisc(ctx, img, b.x, b.y, m.size * 2.75, b.rot || 0.001, alpha);
    ctx.restore();
}

function _sagDrawComet(ctx, c, lvl) {
    if (c.wait > 0) return;
    const p = c.genesis ? _SAG_MINT : _SAG_GOLD, star = _sagArtSprite(c.genesis ? 'starMint' : 'starGold');
    const t = _sagReduced() ? 0 : _sagArtFx.time * 0.002;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // the part of the figure still to come
    ctx.globalAlpha = 0.35 * _sagClamp(c.age / 160, 0, 1); ctx.strokeStyle = _sagTone(p.cool, 1); ctx.lineWidth = 1.2; ctx.setLineDash([3, 9]);
    ctx.beginPath(); ctx.moveTo(c.x, c.y);
    for (let i = c.next; i < c.nodes.length; i++) ctx.lineTo(c.nodes[i].x, c.nodes[i].y);
    ctx.lineTo(player.x, player.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(player.x, player.y);
    for (let i = 0; i < c.next; i++) ctx.lineTo(c.nodes[i].x, c.nodes[i].y);
    ctx.lineTo(c.x, c.y);
    _sagBeam(ctx, p, 2.2, 1, lvl);
    if (lvl <= 2) ctx.globalCompositeOperation = 'lighter';
    c.nodes.forEach((n, i) => _sagArtDisc(ctx, star, n.x, n.y, n.lit ? 96 + Math.sin(t * 4 + i) * 8 : 40, n.lit ? t * 0.4 + i : 0, n.lit ? 1 : 0.5));
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.atan2(c.vy, c.vx));
    ctx.globalAlpha = 1; ctx.drawImage(_sagArtSprite(c.genesis ? 'streakMint' : 'streakGold'), -404, -44, 440, 88); ctx.restore();
    _sagArtDisc(ctx, star, c.x, c.y, 150, t * 3 + 0.001, 1);
    ctx.restore();
}

function _sagDrawRain(ctx, r, lvl) {
    const mint = r.genesis, chart = _sagArtSprite(mint ? 'chartMint' : 'chartGold'), streak = _sagArtSprite(mint ? 'streakMint' : 'streakGold');
    const tilt = Math.atan2(1, -_SAG_RAIN_SLOPE), t = _sagReduced() ? 0 : _sagArtFx.time * 0.004;
    ctx.save();
    for (const s of r.stars) {
        const u = _sagClamp(s.age / SAG_RAIN_FALL_MS, 0, 1), left = 1 - Math.pow(u, 1.35), drop = (s.y + 90) * left;
        if (lvl <= 2) _sagArtDisc(ctx, chart, s.x, s.y, 170 - 90 * u, t + s.n, 0.25 + 0.55 * u);
        ctx.save(); ctx.translate(s.x + drop * _SAG_RAIN_SLOPE, s.y - drop); ctx.rotate(tilt);
        ctx.globalAlpha = 1; ctx.drawImage(streak, -300, -25, 327, 50); ctx.restore();
    }
    if (r.bolts.length) {
        const a = 1 - r.bolts[r.bolts.length - 1].age / 220;
        ctx.lineJoin = 'round'; ctx.beginPath();
        for (const b of r.bolts) _sagBoltPath(ctx, b.x0, b.y0, b.x1, b.y1, b.seed, 46);
        _sagBeam(ctx, _SAG_MINT, 1.8, a, lvl);
    }
    ctx.restore();
}

function _sagDrawThunder(ctx, th, lvl) {
    const since = th.age - (th.struck - 1) * SAG_THUNDER_GAP_MS, a = _sagClamp(1 - since / (th.struck < SAG_THUNDER_STRIKES ? 150 : 320), 0, 1);
    if (a <= 0.01) return;
    ctx.save();
    if (!_sagReduced()) { ctx.globalAlpha = 0.13 * a; ctx.fillStyle = '#c8ffe0'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.lineJoin = 'round'; ctx.beginPath();
    for (const b of th.bolts) _sagBoltPath(ctx, b.x + Math.sin(b.seed) * 130, -10, b.x, b.y, b.seed, 90);
    _sagBeam(ctx, _SAG_MINT, 3, a, lvl);
    const star = _sagArtSprite('starMint');
    for (const b of th.bolts) _sagArtDisc(ctx, star, b.x, b.y, 110 + 70 * (1 - a), b.seed, a);
    ctx.restore();
}

// Above the enemies: blades, comets, falling stars, bolts and impact rings
function _sagArtsDrawOver(ctx) {
    const A = _sagArts, lvl = _sagGfx();
    if (A.moons) _sagDrawMoons(ctx, A.moons, lvl);
    for (const c of A.comets) _sagDrawComet(ctx, c, lvl);
    if (A.rain) _sagDrawRain(ctx, A.rain, lvl);
    if (A.thunder) _sagDrawThunder(ctx, A.thunder, lvl);
    ctx.save();
    for (const r of _sagArtFx.rings) {
        if (r.life <= 0) continue;
        const u = 1 - r.life / r.max, e = _sagEaseOutCubic(u), p = r.mint ? _SAG_MINT : _SAG_GOLD;
        if (r.star && lvl <= 2) ctx.globalCompositeOperation = 'lighter';
        if (r.star) _sagArtDisc(ctx, _sagArtSprite(r.mint ? 'starMint' : 'starGold'), r.x, r.y, r.star * (0.55 + 0.6 * e), r.spin + u * 0.5, (1 - u) * 1.1);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = (1 - u) * 0.8; ctx.strokeStyle = _sagTone(p.main, 1); ctx.lineWidth = 1 + 5 * (1 - u);
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * e, 0, Math.PI * 2); ctx.stroke();
        if (lvl <= 1) { ctx.globalAlpha = (1 - u) * 0.7; ctx.strokeStyle = _sagTone('255,255,255', 1); ctx.lineWidth = 1.2; ctx.stroke(); }
    }
    ctx.restore();
}

// Centre screen call while S can fuse the ship, or lift a running union to Genesis
function _drawSagReadyPrompt() {
    const fx = _sagArtFx, genesis = _sagCanAscend();
    if (!genesis && !_sagCanUnion()) { fx.promptAt = 0; return; }
    const now = performance.now(), vi = window._lang === 'vi';
    if (!fx.promptAt || fx.promptGenesis !== genesis) { fx.promptAt = now; fx.promptGenesis = genesis; }
    const mint = genesis || !!_sagFreshPhoto(), p = mint ? _SAG_MINT : _SAG_GOLD, age = now - fx.promptAt;
    const others = window._tidalSurgeReady || window._leoFateReady || window._muiReady || (window._bloodArrowStacks || 0) > 0
        || (typeof _greatSageGems !== 'undefined' && _greatSageGems.length > 0);
    const x = canvas.width / 2, y = canvas.height * 0.5 - (others ? 104 : 0);
    const label = genesis ? (vi ? 'KHỞI NGUYÊN SẴN SÀNG' : 'GENESIS READY') : (vi ? 'HỢP THỂ SẴN SÀNG' : 'UNION READY');
    const sub = genesis ? (vi ? 'S: thăng bậc Hợp Thể' : 'S: ascend the union')
        : mint ? (vi ? 'S: Hợp Thể Khởi Nguyên' : 'S: Genesis union') : (vi ? 'S: hợp thể với Tinh Linh' : 'S: fuse with the Spirit');
    const pulse = _sagReduced() ? 0.8 : 0.7 + 0.3 * Math.sin(now / 300), open = _sagEaseOutCubic(age / 320), w = 268 * open, h = 48;
    _beginScreenHud(x, canvas.height / 2);
    ctx.save();
    if (age < 700 && !_sagReduced()) _sagArtDisc(ctx, _sagArtSprite(mint ? 'chartMint' : 'chartGold'), x, y, 130 + 190 * _sagEaseOutCubic(age / 700), age * 0.0012 + 0.001, (1 - age / 700) * 0.9);
    const hold = genesis ? 1 - 0.45 * _sagClamp((age - 1600) / 500, 0, 1) : 1;
    ctx.globalAlpha = open * hold;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 8);
    ctx.fillStyle = 'rgba(8,10,34,0.78)'; ctx.fill();
    ctx.strokeStyle = _sagTone(p.main, 0.22 * pulse); ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = _sagTone(p.main, 0.55 + 0.45 * pulse); ctx.lineWidth = 1.5; ctx.stroke();
    const star = _sagArtSprite(mint ? 'starMint' : 'starGold');
    for (let side = -1; side <= 1; side += 2) _sagArtDisc(ctx, star, x + side * w / 2, y, 44 + 14 * pulse, now * 0.0006 * side, open * hold);
    ctx.globalAlpha = _sagClamp((age - 140) / 200, 0, 1) * hold;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px "Courier New", Consolas, monospace'; ctx.fillStyle = _sagTone(p.pale, 1);
    ctx.fillText(label, x, y - 9);
    ctx.font = '12px "Courier New", Consolas, monospace'; ctx.fillStyle = _sagTone(p.main, 0.95);
    ctx.fillText(sub, x, y + 11);
    ctx.restore();
    _endScreenHud();
}
