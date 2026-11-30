// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Full screen stage of the two Spirit climaxes: a tinted veil under the battlefield, an ornate astral frame around the edges,
// the comet wake of the flight to the centre, and the nova of the Spirit's self destruction. Back to Motherland is verdant and
// gold, the normal Spirit's finale is crimson and rose. Everything heavy is baked once and then only moved and faded.

const _SS_THEMES = {
    verdant: {
        veil: '0,170,105', edge: '2,60,48', line: '#7dffc0', soft: '#2fe08a', gold: '#ffe9a0', pale: '#eafff4',
        gemDark: '#0f7a55', gemLight: '#c9ffe4', glow: 'rgba(70,255,170,',
    },
    crimson: {
        veil: '190,28,110', edge: '62,0,42', line: '#ff8fd0', soft: '#ff3d9a', gold: '#ffd9b0', pale: '#fff0f8',
        gemDark: '#8c0f55', gemLight: '#ffd3ec', glow: 'rgba(255,70,170,',
    },
};
const _SS_CORNER = 230, _SS_CREST_W = 460, _SS_CREST_H = 96, _SS_RUNE_W = 384, _SS_RUNE_H = 22;
const _SS_TRAIL = 26, _SS_TRAIL_MS = 520, _SS_NOVA_MS = 1250, _SS_ARRIVE_MS = 520, _SS_AFTERGLOW_MS = 650;
const _ssCache = {};
let _ssVeilW = 0, _ssVeilH = 0;
const _ssTrailX = new Float32Array(_SS_TRAIL), _ssTrailY = new Float32Array(_SS_TRAIL), _ssTrailT = new Float64Array(_SS_TRAIL);
let _ssTrailHead = 0, _ssTrailCount = 0, _ssTrailTheme = 'verdant';
const _ssArrive = { at: -1e9, x: 0, y: 0, theme: 'verdant' };
const _ssNova = { at: -1e9, x: 0, y: 0 };
const _ssAfter = { at: -1e9, k: 0, theme: 'crimson' };
const _ssState = { theme: 'verdant', k: 0, build: 0, spirit: null, flying: false, charge: 0 };
let _ssWasFlying = false, _ssSeenSpirit = null, _ssSeenAt = 0, _ssLiveK = 0;

function _ssClock() { return typeof _fxNow === 'function' ? _fxNow() : performance.now(); }
function _ssReduced() { return !!window._fxOpts?.reducedMotion; }
function _ssTier() { return typeof _gfxLevel !== 'undefined' ? _gfxLevel : 0; }
function _ssLow() { return (typeof _mobPerf !== 'undefined' && _mobPerf) || _ssTier() >= 2; }
function _ssEase(p) { const q = Math.max(0, Math.min(1, p)); return 1 - Math.pow(1 - q, 3); }

function _resetSkillSScreen() {
    _ssTrailCount = 0; _ssTrailHead = 0;
    _ssArrive.at = -1e9; _ssNova.at = -1e9; _ssAfter.at = -1e9;
    _ssState.k = 0; _ssState.spirit = null;
    _ssWasFlying = false; _ssSeenSpirit = null; _ssLiveK = 0;
}

function _spawnSpiritNova(x, y) {
    _ssNova.at = _ssClock(); _ssNova.x = x; _ssNova.y = y;
}

function _ssCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
}

function _ssGem(g, x, y, w, h, t) {
    g.save();
    g.translate(x, y);
    g.shadowColor = t.soft; g.shadowBlur = 16;
    g.fillStyle = t.gemDark;
    g.beginPath(); g.moveTo(0, -h); g.lineTo(w, 0); g.lineTo(0, h); g.lineTo(-w, 0); g.closePath(); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = t.gemLight;
    g.beginPath(); g.moveTo(0, -h); g.lineTo(0, 0); g.lineTo(-w, 0); g.closePath(); g.fill();
    g.globalAlpha = 0.55; g.fillStyle = t.line;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(0, h); g.closePath(); g.fill();
    g.globalAlpha = 1; g.strokeStyle = t.gold; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, -h - 3); g.lineTo(w + 3, 0); g.lineTo(0, h + 3); g.lineTo(-w - 3, 0); g.closePath(); g.stroke();
    g.restore();
}

// one blade of the wing filigree, from its root outward along angle a
function _ssFeather(g, x, y, a, len, wid, t, alpha) {
    g.save();
    g.translate(x, y); g.rotate(a);
    const grad = g.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, t.pale); grad.addColorStop(0.35, t.soft); grad.addColorStop(1, t.glow + '0)');
    g.globalAlpha = alpha; g.fillStyle = grad;
    g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.45, -wid, len, -wid * 0.18);
    g.quadraticCurveTo(len * 0.55, wid * 0.28, 0, wid * 0.34);
    g.closePath(); g.fill();
    g.strokeStyle = t.gold; g.lineWidth = 0.8; g.globalAlpha = alpha * 0.75;
    g.beginPath(); g.moveTo(2, 0); g.quadraticCurveTo(len * 0.45, -wid * 0.62, len * 0.9, -wid * 0.2); g.stroke();
    g.restore();
}

// the half of a corner that runs along the top edge; the other half is its mirror across the diagonal
function _ssCornerArm(g, t) {
    g.lineCap = 'round';
    g.strokeStyle = t.gold; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(22, 22); g.lineTo(46, 7); g.lineTo(196, 7); g.lineTo(206, 13); g.lineTo(228, 13); g.stroke();
    g.shadowColor = t.soft; g.shadowBlur = 9;
    g.strokeStyle = t.line; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(50, 16); g.lineTo(150, 16); g.lineTo(160, 24); g.lineTo(190, 24); g.stroke();
    g.shadowBlur = 0;
    // hud blocks that thin out away from the gem
    g.fillStyle = t.line;
    for (let i = 0; i < 9; i++) {
        g.globalAlpha = 0.85 - i * 0.08;
        g.fillRect(62 + i * 11, 10, 7 - i * 0.45, 3);
    }
    g.globalAlpha = 1;
    // curling vine under the rail
    g.strokeStyle = t.soft; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(44, 30); g.bezierCurveTo(82, 22, 96, 52, 128, 36); g.bezierCurveTo(146, 27, 140, 46, 130, 42); g.stroke();
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(84, 36); g.bezierCurveTo(90, 54, 108, 54, 108, 44); g.stroke();
    // wing blades fanning out of the gem
    _ssFeather(g, 34, 30, 0.08, 150, 17, t, 0.75);
    _ssFeather(g, 33, 34, 0.26, 112, 14, t, 0.6);
    _ssFeather(g, 32, 38, 0.46, 82, 12, t, 0.48);
    // node and stud
    g.strokeStyle = t.gold; g.lineWidth = 1.2;
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const px = 178 + Math.cos(a) * 6, py = 16 + Math.sin(a) * 6; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.closePath(); g.stroke();
    g.fillStyle = t.pale; g.beginPath(); g.arc(178, 16, 1.8, 0, Math.PI * 2); g.fill();
}

function _ssBakeCorner(t) {
    const c = _ssCanvas(_SS_CORNER, _SS_CORNER), g = c.getContext('2d');
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, _SS_CORNER);
    halo.addColorStop(0, t.glow + '0.42)'); halo.addColorStop(0.4, t.glow + '0.13)'); halo.addColorStop(1, t.glow + '0)');
    g.fillStyle = halo; g.fillRect(0, 0, _SS_CORNER, _SS_CORNER);
    _ssCornerArm(g, t);
    g.save(); g.transform(0, 1, 1, 0, 0, 0); _ssCornerArm(g, t); g.restore();
    g.strokeStyle = t.gold; g.lineWidth = 1.3;
    g.beginPath(); g.arc(30, 30, 20, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = t.line; g.globalAlpha = 0.7;
    g.beginPath(); g.arc(30, 30, 27, -0.25, Math.PI / 2 + 0.25); g.stroke();
    g.globalAlpha = 1;
    g.save(); g.translate(30, 30); g.rotate(-Math.PI / 4); _ssGem(g, 0, 0, 9, 17, t); g.restore();
    return c;
}

// the crown of the frame: a gem with two spread wings and a thin halo
function _ssBakeCrest(t) {
    const c = _ssCanvas(_SS_CREST_W, _SS_CREST_H), g = c.getContext('2d');
    const cx = _SS_CREST_W / 2;
    // squashed sideways so the glow dies out inside the sprite and shows no edge
    g.save(); g.translate(cx, 18); g.scale(2.7, 1);
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, 74);
    halo.addColorStop(0, t.glow + '0.4)'); halo.addColorStop(1, t.glow + '0)');
    g.fillStyle = halo; g.fillRect(-80, -18, 160, 96);
    g.restore();
    for (let side = -1; side <= 1; side += 2) {
        g.save(); g.translate(cx, 0); g.scale(side, 1);
        _ssFeather(g, 14, 24, -0.04, 196, 20, t, 0.85);
        _ssFeather(g, 13, 30, 0.11, 148, 16, t, 0.68);
        _ssFeather(g, 11, 36, 0.27, 102, 13, t, 0.52);
        g.strokeStyle = t.gold; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(24, 8); g.lineTo(150, 8); g.lineTo(166, 15); g.lineTo(224, 15); g.stroke();
        g.strokeStyle = t.line; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(20, 47); g.bezierCurveTo(52, 62, 78, 40, 112, 48); g.stroke();
        g.fillStyle = t.pale; g.beginPath(); g.arc(112, 48, 2.2, 0, Math.PI * 2); g.fill();
        g.restore();
    }
    g.strokeStyle = t.gold; g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx, 26, 25, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = t.line; g.lineWidth = 1;
    g.beginPath(); g.arc(cx, 26, 32, 0.15, Math.PI - 0.15); g.stroke();
    _ssGem(g, cx, 26, 11, 21, t);
    g.strokeStyle = t.pale; g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx, 54); g.lineTo(cx, 78); g.moveTo(cx - 9, 66); g.lineTo(cx + 9, 66); g.stroke();
    return c;
}

// a tiling strip of small invented runes that runs between the corners
function _ssBakeRunes(t) {
    const c = _ssCanvas(_SS_RUNE_W, _SS_RUNE_H), g = c.getContext('2d');
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.strokeStyle = t.line; g.lineWidth = 1.1; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
        const x = 8 + i * 32;
        g.globalAlpha = 0.45 + rnd() * 0.5;
        g.beginPath();
        let px = x + rnd() * 9, py = 5 + rnd() * 12;
        g.moveTo(px, py);
        for (let k = 0; k < 3; k++) { px = x + Math.round(rnd() * 2) * 5; py = 5 + Math.round(rnd() * 2) * 6; g.lineTo(px, py); }
        g.stroke();
        g.fillStyle = t.gold; g.globalAlpha = 0.65;
        g.beginPath(); g.moveTo(x + 21, 8); g.lineTo(x + 24, 11); g.lineTo(x + 21, 14); g.lineTo(x + 18, 11); g.closePath(); g.fill();
    }
    return c;
}

// the great star circle that turns slowly under the Spirit once it holds the centre
function _ssBakeCircle(t) {
    const S = 640, c = _ssCanvas(S, S), g = c.getContext('2d');
    g.translate(S / 2, S / 2);
    g.shadowColor = t.soft; g.shadowBlur = 6;
    g.strokeStyle = t.line;
    const rings = [[306, 2], [292, 0.8], [232, 1.4], [150, 1], [138, 0.6]];
    for (let i = 0; i < rings.length; i++) { g.lineWidth = rings[i][1]; g.beginPath(); g.arc(0, 0, rings[i][0], 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 1;
    for (let k = 0; k < 2; k++) {
        g.beginPath();
        for (let i = 0; i <= 3; i++) { const a = i * Math.PI * 2 / 3 + k * Math.PI / 3 - Math.PI / 2; const px = Math.cos(a) * 232, py = Math.sin(a) * 232; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
        g.stroke();
    }
    g.strokeStyle = t.gold;
    for (let i = 0; i < 72; i++) {
        const a = i * Math.PI / 36, inner = i % 6 === 0 ? 272 : 284;
        g.lineWidth = i % 6 === 0 ? 1.8 : 0.8;
        g.beginPath(); g.moveTo(Math.cos(a) * inner, Math.sin(a) * inner); g.lineTo(Math.cos(a) * 292, Math.sin(a) * 292); g.stroke();
    }
    for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        g.save(); g.rotate(a); g.translate(0, -253);
        g.strokeStyle = t.pale; g.lineWidth = 1;
        g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(0, -7); g.lineTo(2, -2); g.lineTo(7, 0); g.lineTo(2, 2); g.lineTo(0, 7); g.lineTo(-2, 2); g.lineTo(-7, 0); g.lineTo(-2, -2); g.closePath(); g.stroke();
        g.restore();
    }
    return c;
}

function _ssBakeVeil(t, w, h) {
    // a quarter size is plenty for a soft gradient and keeps the memory small
    const c = _ssCanvas(w / 4, h / 4), g = c.getContext('2d');
    g.scale(c.width / w, c.height / h);
    g.fillStyle = `rgba(${t.veil},0.12)`; g.fillRect(0, 0, w, h);
    const r = g.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.2, w / 2, h * 0.42, Math.hypot(w, h) * 0.6);
    r.addColorStop(0, `rgba(${t.veil},0)`); r.addColorStop(0.5, `rgba(${t.veil},0.16)`); r.addColorStop(1, `rgba(${t.edge},0.62)`);
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    const top = g.createLinearGradient(0, 0, 0, h);
    top.addColorStop(0, `rgba(${t.veil},0.22)`); top.addColorStop(0.22, `rgba(${t.veil},0)`);
    top.addColorStop(0.8, `rgba(${t.veil},0)`); top.addColorStop(1, `rgba(${t.veil},0.2)`);
    g.fillStyle = top; g.fillRect(0, 0, w, h);
    return c;
}

function _ssBakeGlow(rgb) {
    const c = _ssCanvas(64, 64), g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.25, rgb + '0.75)'); r.addColorStop(1, rgb + '0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return c;
}

function _ssArt(theme) {
    let art = _ssCache[theme];
    if (!art) {
        const t = _SS_THEMES[theme];
        art = _ssCache[theme] = {
            t, corner: _ssBakeCorner(t), crest: _ssBakeCrest(t), runes: _ssBakeRunes(t), circle: _ssBakeCircle(t),
            glow: _ssBakeGlow(t.glow), veil: null, veilW: 0, veilH: 0,
        };
    }
    return art;
}

function _ssVeil(art, w, h) {
    if (!art.veil || art.veilW !== w || art.veilH !== h) {
        art.veil = _ssBakeVeil(art.t, w, h); art.veilW = w; art.veilH = h;
    }
    return art.veil;
}

// reads the spirits each frame and works out which stage is playing and how strongly
function _ssReadState(now) {
    let found = null, theme = 'verdant', k = 0, build = 0, flying = false, charge = 0;
    for (let i = 0; i < spirits.length; i++) {
        const s = spirits[i];
        if (s.isPhotokrystos && s._btmStarted && !s._done) {
            found = s; theme = 'verdant';
            if (s._btmPhase === 'warming') { const p = (s._btmTimer || 0) / 1200; k = _ssEase(p); build = _ssEase(p * 1.15); flying = true; }
            else if (s._btmPhase === 'firing') { k = 1; build = 1; }
            else { const p = Math.min(1, (s._btmTimer || 0) / 500); k = 1 - 0.45 * p * p; build = 1; }
            break;
        }
        if (!s.isPhotokrystos && s.isFinishing) {
            found = s; theme = 'crimson';
            if (_ssSeenSpirit !== s) { _ssSeenSpirit = s; _ssSeenAt = now; }
            const intro = _ssEase((now - _ssSeenAt) / 700);
            if (s.finaleState === 'charging') charge = Math.max(0, Math.min(1, 1 - s.finaleChargeTime / 2500));
            flying = s.finaleState === 'moving';
            k = flying ? 0.45 * intro : s.finaleState === 'firing' ? 1 : 0.55 + 0.45 * charge;
            build = flying ? intro : 1;
            break;
        }
    }
    if (found) {
        _ssLiveK = k; _ssAfter.theme = theme;
    } else if (_ssLiveK > 0.02) {
        _ssAfter.at = now; _ssAfter.k = _ssLiveK; _ssLiveK = 0;
    }
    if (!found && now - _ssAfter.at < _SS_AFTERGLOW_MS && now >= _ssAfter.at) {
        const p = (now - _ssAfter.at) / _SS_AFTERGLOW_MS;
        theme = _ssAfter.theme; k = _ssAfter.k * (1 - p) * (1 - p); build = 1;
    }
    if (_ssWasFlying && !flying && found) { _ssArrive.at = now; _ssArrive.x = found.x; _ssArrive.y = found.y; _ssArrive.theme = theme; }
    _ssWasFlying = flying;
    if (flying && found) {
        if (_ssTrailTheme !== theme) { _ssTrailTheme = theme; _ssTrailCount = 0; }
        const last = (_ssTrailHead + _SS_TRAIL - 1) % _SS_TRAIL;
        if (!_ssTrailCount || now - _ssTrailT[last] >= 16) {
            _ssTrailX[_ssTrailHead] = found.x; _ssTrailY[_ssTrailHead] = found.y; _ssTrailT[_ssTrailHead] = now;
            _ssTrailHead = (_ssTrailHead + 1) % _SS_TRAIL;
            _ssTrailCount = Math.min(_SS_TRAIL, _ssTrailCount + 1);
        }
    }
    _ssState.theme = theme; _ssState.k = k; _ssState.build = build; _ssState.spirit = found; _ssState.flying = flying; _ssState.charge = charge;
}

function _ssDrawTrail(now) {
    if (!_ssTrailCount || _ssReduced()) return;
    const art = _ssArt(_ssTrailTheme), low = _ssLow();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    let px = 0, py = 0, has = false, alive = 0;
    for (let n = 0; n < _ssTrailCount; n++) {
        const i = (_ssTrailHead + _SS_TRAIL - _ssTrailCount + n) % _SS_TRAIL;
        const life = 1 - (now - _ssTrailT[i]) / _SS_TRAIL_MS;
        if (life <= 0) { has = false; continue; }
        alive++;
        const x = _ssTrailX[i], y = _ssTrailY[i], head = (n + 1) / _ssTrailCount;
        if (has) {
            ctx.strokeStyle = art.t.soft; ctx.globalAlpha = life * head * 0.42; ctx.lineWidth = 4 + head * 22;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
            ctx.strokeStyle = art.t.pale; ctx.globalAlpha = life * head * 0.75; ctx.lineWidth = 1 + head * 4;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
            if (!low) {
                // two thin ribbons weave around the core of the wake
                const dx = x - px, dy = y - py, len = Math.hypot(dx, dy) || 1;
                const sway = Math.sin(n * 0.75 + now / 90) * 15 * head;
                ctx.strokeStyle = art.t.gold; ctx.globalAlpha = life * head * 0.55; ctx.lineWidth = 1.3;
                for (let side = -1; side <= 1; side += 2) {
                    const ox = -dy / len * sway * side, oy = dx / len * sway * side;
                    ctx.beginPath(); ctx.moveTo(px + ox, py + oy); ctx.lineTo(x + ox, y + oy); ctx.stroke();
                }
            }
        }
        if (n % 4 === 0) {
            const s = 10 + head * 18;
            ctx.globalAlpha = life * 0.5;
            ctx.drawImage(art.glow, x - s, y - s, s * 2, s * 2);
        }
        px = x; py = y; has = true;
    }
    ctx.restore();
    if (!alive) _ssTrailCount = 0;
}

// drawn before the warnings, enemies and every bullet, so the battlefield stays readable on top of it
function _drawSkillSScreenUnder() {
    const now = _ssClock();
    _ssReadState(now);
    const { theme, k, spirit, flying } = _ssState;
    if (k > 0.01 && _ssTier() < 4) {
        const art = _ssArt(theme), w = canvas.width, h = canvas.height, reduced = _ssReduced();
        ctx.save();
        ctx.globalAlpha = k * (reduced ? 0.65 : 1);
        ctx.drawImage(_ssVeil(art, w, h), 0, 0, w, h);
        if (spirit && !flying && !_ssLow()) {
            const R = Math.min(w, h) * 0.46 * (0.86 + 0.14 * k);
            ctx.globalCompositeOperation = 'lighter';
            ctx.translate(spirit.x, spirit.y);
            ctx.globalAlpha = k * 0.26;
            ctx.rotate(reduced ? 0 : now / 5200);
            ctx.drawImage(art.circle, -R, -R, R * 2, R * 2);
            ctx.rotate(reduced ? 0 : -now / 2100);
            ctx.globalAlpha = k * 0.16;
            ctx.drawImage(art.circle, -R * 0.56, -R * 0.56, R * 1.12, R * 1.12);
        }
        ctx.restore();
    }
    _ssDrawTrail(now);
}

// a point at distance d along the inset rectangle the energy comets travel on
const _ssPerimeterPoint = { x: 0, y: 0 };
function _ssPerimeter(d, w, h, inset) {
    const rw = w - inset * 2, rh = h - inset * 2, total = (rw + rh) * 2;
    let q = ((d % total) + total) % total;
    const p = _ssPerimeterPoint;
    if (q < rw) { p.x = inset + q; p.y = inset; return p; }
    q -= rw;
    if (q < rh) { p.x = w - inset; p.y = inset + q; return p; }
    q -= rh;
    if (q < rw) { p.x = w - inset - q; p.y = h - inset; return p; }
    q -= rw;
    p.x = inset; p.y = h - inset - q;
    return p;
}

function _ssDrawFrame(now) {
    const { theme, k, build } = _ssState;
    if (k <= 0.01) return;
    const art = _ssArt(theme), t = art.t, w = canvas.width, h = canvas.height;
    const reduced = _ssReduced(), low = _ssLow();
    const b = reduced ? 1 : build;
    const alpha = Math.min(1, k * 1.15);
    // the guide draws this in a short card, so a small canvas may shrink the ornaments further
    const scale = Math.max(Math.min(w, h) < 360 ? 0.3 : 0.55, Math.min(1.1, Math.min(w, h) / 860));
    const corner = _SS_CORNER * scale, slide = (1 - b) * 90;
    ctx.save();

    // rails grow out of the corners until they meet in the middle
    const halfW = (w / 2) * b, halfH = (h / 2) * b;
    for (let pass = 0; pass < 2; pass++) {
        const inset = pass ? 12 * scale : 5 * scale;
        ctx.strokeStyle = pass ? t.line : t.gold;
        ctx.lineWidth = pass ? 1 : 2;
        ctx.globalAlpha = alpha * (pass ? 0.6 : 0.82);
        ctx.beginPath();
        ctx.moveTo(inset, inset); ctx.lineTo(halfW, inset); ctx.moveTo(w - inset, inset); ctx.lineTo(w - halfW, inset);
        ctx.moveTo(inset, h - inset); ctx.lineTo(halfW, h - inset); ctx.moveTo(w - inset, h - inset); ctx.lineTo(w - halfW, h - inset);
        ctx.moveTo(inset, inset); ctx.lineTo(inset, halfH); ctx.moveTo(inset, h - inset); ctx.lineTo(inset, h - halfH);
        ctx.moveTo(w - inset, inset); ctx.lineTo(w - inset, halfH); ctx.moveTo(w - inset, h - inset); ctx.lineTo(w - inset, h - halfH);
        ctx.stroke();
    }

    if (!low) {
        const rw = _SS_RUNE_W * scale, rh = _SS_RUNE_H * scale, drift = reduced ? 0 : (now / 55) % rw;
        ctx.globalAlpha = alpha * 0.5 * b;
        for (let x = corner * 0.92; x < w - corner * 0.92; x += rw) {
            const cut = Math.min(rw, w - corner * 0.92 - x);
            ctx.drawImage(art.runes, 0, 0, _SS_RUNE_W * cut / rw, _SS_RUNE_H, x, h - rh - 13 * scale, cut, rh);
            ctx.drawImage(art.runes, 0, 0, _SS_RUNE_W * cut / rw, _SS_RUNE_H, x, 13 * scale, cut, rh);
        }
        for (let side = 0; side < 2; side++) {
            ctx.save();
            ctx.translate(side ? w - 13 * scale : 13 * scale, h / 2); ctx.rotate(side ? Math.PI / 2 : -Math.PI / 2);
            const span = Math.max(0, h - corner * 1.84);
            for (let x = -span / 2; x < span / 2; x += rw) {
                const cut = Math.min(rw, span / 2 - x);
                ctx.drawImage(art.runes, 0, 0, _SS_RUNE_W * cut / rw, _SS_RUNE_H, x, 0, cut, rh);
            }
            ctx.restore();
        }
        // a shimmer walks the rune bands
        if (!reduced) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha * 0.4;
            const gx = corner + drift * (w - corner * 2) / rw;
            ctx.drawImage(art.glow, gx - 45, 24 * scale - 14, 90, 28);
            ctx.drawImage(art.glow, w - gx - 45, h - 24 * scale - 14, 90, 28);
            ctx.globalCompositeOperation = 'source-over';
        }
    }

    ctx.globalAlpha = alpha;
    for (let i = 0; i < 4; i++) {
        const right = i % 2 === 1, bottom = i >= 2;
        ctx.save();
        ctx.translate(right ? w + slide : -slide, bottom ? h + slide : -slide);
        ctx.scale(right ? -1 : 1, bottom ? -1 : 1);
        ctx.drawImage(art.corner, 0, 0, corner, corner);
        ctx.restore();
    }

    const cw = _SS_CREST_W * scale, ch = _SS_CREST_H * scale;
    ctx.globalAlpha = alpha * b;
    ctx.drawImage(art.crest, w / 2 - cw / 2, -(1 - b) * ch, cw, ch);
    ctx.save();
    ctx.translate(w / 2, h + (1 - b) * ch); ctx.scale(0.72, -0.72);
    ctx.drawImage(art.crest, -cw / 2, 0, cw, ch);
    ctx.restore();

    ctx.globalCompositeOperation = 'lighter';
    const pulse = reduced ? 0.7 : 0.6 + 0.4 * Math.sin(now / 240);
    const gem = 30 * scale, gs = (24 + 12 * pulse) * scale;
    ctx.globalAlpha = alpha * 0.55 * pulse;
    for (let i = 0; i < 4; i++) {
        const x = i % 2 ? w - gem + slide : gem - slide, y = i >= 2 ? h - gem + slide : gem - slide;
        ctx.drawImage(art.glow, x - gs, y - gs, gs * 2, gs * 2);
    }
    ctx.drawImage(art.glow, w / 2 - gs * 1.2, 26 * scale - gs * 1.2, gs * 2.4, gs * 2.4);

    if (!low && !reduced && b > 0.98) {
        const total = (w + h) * 2;
        for (let c = 0; c < 4; c++) {
            const head = now * 0.55 + c * total / 4;
            for (let j = 0; j < 9; j++) {
                const p = _ssPerimeter(head - j * 15, w, h, 6 * scale);
                const s = (15 - j * 1.3) * scale;
                ctx.globalAlpha = alpha * (0.85 - j * 0.09);
                ctx.drawImage(art.glow, p.x - s, p.y - s, s * 2, s * 2);
            }
        }
    }
    ctx.restore();
}

function _ssDrawArrival(now) {
    const age = now - _ssArrive.at;
    if (age < 0 || age >= _SS_ARRIVE_MS || _ssReduced()) return;
    const p = age / _SS_ARRIVE_MS, e = _ssEase(p), art = _ssArt(_ssArrive.theme);
    ctx.save();
    ctx.translate(_ssArrive.x, _ssArrive.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - p) * 0.9;
    ctx.strokeStyle = art.t.pale; ctx.lineWidth = 3 * (1 - p) + 0.5;
    ctx.beginPath(); ctx.arc(0, 0, 24 + e * 150, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = art.t.gold; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 12 + e * 96, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = art.t.pale;
    for (let i = 0; i < 4; i++) {
        const long = (i % 2 ? 110 : 170) * (0.4 + e * 0.6);
        ctx.save(); ctx.rotate(i * Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0, -4 * (1 - p)); ctx.lineTo(long, 0); ctx.lineTo(0, 4 * (1 - p)); ctx.closePath(); ctx.fill();
        ctx.restore();
    }
    const s = 70 * (1 - p) + 20;
    ctx.drawImage(art.glow, -s, -s, s * 2, s * 2);
    ctx.restore();
}

// the last 600ms of the charge pull light and shards back into the Spirit
function _ssDrawImplosion(now) {
    const s = _ssState.spirit;
    if (!s || s.isPhotokrystos || s.finaleState !== 'charging' || s.finaleChargeTime > 600 || _ssReduced()) return;
    const p = Math.max(0, Math.min(1, 1 - s.finaleChargeTime / 600)), art = _ssArt('crimson');
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.globalCompositeOperation = 'lighter';
    for (let r = 0; r < 3; r++) {
        const q = (p * 1.6 + r / 3) % 1;
        ctx.globalAlpha = q * 0.7 * p;
        ctx.strokeStyle = r % 2 ? art.t.gold : art.t.line; ctx.lineWidth = 1 + q * 2;
        ctx.beginPath(); ctx.arc(0, 0, 18 + (1 - q) * 190, 0, Math.PI * 2); ctx.stroke();
    }
    const count = _ssLow() ? 8 : 18;
    ctx.strokeStyle = art.t.pale; ctx.lineWidth = 1.6;
    for (let i = 0; i < count; i++) {
        const a = i * 2.39996, q = (p * 2.2 + i * 0.137) % 1;
        const far = 30 + (1 - q) * 230, near = Math.max(14, far - 26 - q * 20);
        ctx.globalAlpha = q * p * 0.85;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * far, Math.sin(a) * far); ctx.lineTo(Math.cos(a) * near, Math.sin(a) * near); ctx.stroke();
    }
    const core = 18 + p * 46 + Math.sin(now / 28) * 5 * p;
    ctx.globalAlpha = 0.35 + p * 0.55;
    ctx.drawImage(art.glow, -core, -core, core * 2, core * 2);
    ctx.restore();
}

// the Spirit gives itself up: a bright core, a star of light, crystal shards, two rings and a rose nebula that lingers
function _ssDrawNova(now) {
    const age = now - _ssNova.at;
    if (age < 0 || age >= _SS_NOVA_MS) return;
    const art = _ssArt('crimson'), t = art.t, reduced = _ssReduced(), low = _ssLow();
    const p = age / _SS_NOVA_MS;
    ctx.save();
    ctx.translate(_ssNova.x, _ssNova.y);
    ctx.globalCompositeOperation = 'lighter';

    const cloud = 90 + _ssEase(p * 1.4) * 190;
    ctx.globalAlpha = (1 - p) * (1 - p) * (reduced ? 0.25 : 0.5);
    ctx.drawImage(art.glow, -cloud, -cloud, cloud * 2, cloud * 2);

    if (age < 190) {
        const q = age / 190, s = 46 + _ssEase(q) * 105;
        ctx.globalAlpha = (1 - q) * (reduced ? 0.35 : 0.95);
        ctx.drawImage(art.glow, -s, -s, s * 2, s * 2);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, 26 * (1 - q) + 4, 0, Math.PI * 2); ctx.fill();
    }

    if (!reduced && age < 620) {
        const q = age / 620, e = _ssEase(q * 1.8);
        ctx.fillStyle = t.pale; ctx.globalAlpha = (1 - q) * 0.9;
        for (let i = 0; i < 8; i++) {
            const long = (i % 2 ? 150 : 290) * e, wide = (i % 2 ? 4 : 7) * (1 - q);
            ctx.save(); ctx.rotate(i * Math.PI / 4 + q * 0.18);
            ctx.beginPath(); ctx.moveTo(0, -wide); ctx.lineTo(long, 0); ctx.lineTo(0, wide); ctx.closePath(); ctx.fill();
            ctx.restore();
        }
    }

    for (let r = 0; r < 2; r++) {
        const q = (age - r * 130) / 720;
        if (q <= 0 || q >= 1) continue;
        const radius = 20 + _ssEase(q) * (r ? 240 : 330);
        ctx.globalAlpha = (1 - q) * 0.4; ctx.strokeStyle = r ? '#7ff0ff' : t.soft; ctx.lineWidth = 14 * (1 - q) + 1;
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = (1 - q) * 0.9; ctx.strokeStyle = t.pale; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
    }

    if (!reduced) {
        const shards = low ? 10 : 24;
        for (let i = 0; i < shards; i++) {
            const a = i * 2.39996, speed = 150 + (i * 53 % 7) * 30;
            const life = Math.min(1, age / (780 + (i % 5) * 110));
            if (life >= 1) continue;
            const d = _ssEase(life) * speed, drop = life * life * 38;
            const size = (7 + (i % 4) * 3) * (1 - life * 0.6);
            ctx.save();
            ctx.translate(Math.cos(a) * d, Math.sin(a) * d + drop);
            ctx.rotate(a + life * (i % 2 ? 3.4 : -3.4));
            ctx.globalAlpha = 1 - life;
            ctx.fillStyle = i % 3 === 0 ? '#bdf6ff' : i % 3 === 1 ? t.line : t.pale;
            ctx.beginPath(); ctx.moveTo(size * 1.7, 0); ctx.lineTo(0, size * 0.52); ctx.lineTo(-size, 0); ctx.lineTo(0, -size * 0.52); ctx.closePath(); ctx.fill();
            ctx.globalAlpha = (1 - life) * 0.55; ctx.strokeStyle = t.gold; ctx.lineWidth = 0.9; ctx.stroke();
            ctx.restore();
        }
    }
    ctx.restore();
}

// drawn over the battlefield but under the final enemy bullet pass
function _drawSkillSScreenOver() {
    if (_ssTier() >= 4) return;
    const now = _ssClock();
    _ssDrawFrame(now);
    _ssDrawImplosion(now);
    _ssDrawArrival(now);
    _ssDrawNova(now);
}

window._spawnSpiritNova = _spawnSpiritNova;
if (typeof _registerFxPoolReset === 'function') _registerFxPoolReset(_resetSkillSScreen);
