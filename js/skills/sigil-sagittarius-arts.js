// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Sagittarius union arts: A, D and F each hold one special cast per union, and the Genesis tier turns the Great Spirit's power loose.

const SAG_MOON_MS = 4500;
const SAG_MOON_REHIT_MS = 180;
const SAG_COMET_MS = 950;
const SAG_COMET_REACH = 55;
const SAG_NOVA_MS = 900;
const SAG_NOVA_EDGE = 50;
const SAG_RAIN_MS = 2200;
const SAG_RAIN_GAP_MS = 55;
const SAG_RAIN_FALL_MS = 380;
const SAG_RAIN_RADIUS = 70;
const SAG_THUNDER_STRIKES = 4;
const SAG_THUNDER_GAP_MS = 130;
const SAG_GENESIS_KILL_ENERGY = 4;

// Everything the arts have in flight. The drawing code only reads it.
const _sagArts = {
    left: { A: 0, D: 0, F: 0 }, genesis: false,
    moons: null, comets: [], novas: [], rain: null, thunder: null,
};
window._sagArtsView = _sagArts;
const _sagArtCastAt = { A: -Infinity, D: -Infinity, F: -Infinity };

function _sagArtsRefill() {
    _sagArts.left.A = _sagArts.left.D = _sagArts.left.F = 1;
}

function _sagArtsReset() {
    _sagArts.left.A = _sagArts.left.D = _sagArts.left.F = 0;
    _sagArts.genesis = false;
    _sagArts.moons = null; _sagArts.rain = null; _sagArts.thunder = null;
    _sagArts.comets.length = 0; _sagArts.novas.length = 0;
    if (typeof _sagArtsFxReset === 'function') _sagArtsFxReset();
}

// A Phōtokrystos that has not powered a Genesis union yet
function _sagFreshPhoto() {
    return spirits.find(s => s.isPhotokrystos && !s._done && !s._sagGenesisSpent);
}

// Each Phōtokrystos opens one union in the Genesis tier. Later unions with it start normal and need a full meter again.
function _sagArtsBegin() {
    _sagArtsRefill();
    const great = _sagFreshPhoto();
    _sagArts.genesis = !!great;
    if (great) great._sagGenesisSpent = true;
    if (_sagArts.genesis && typeof _sagFxGenesis === 'function') _sagFxGenesis(player.x, player.y);
}

function _sagArtsEnd() {
    _sagArts.left.A = _sagArts.left.D = _sagArts.left.F = 0;
    _sagArts.genesis = false;
}

function _sagArtReady(key) {
    return _sagArts.left[key] > 0 && _sagUnionActive() && !_sag.finisher;
}

// True when the press was spent on an art, so the button's own skill stays untouched
function _sagCastArt(key) {
    if (gameState !== 'playing' || window._sigilPicker || window._kanadeCutscene) return false;
    const now = performance.now();
    // A held key repeats, and the repeat must not leak into the normal skill
    if (now - _sagArtCastAt[key] < 400) return true;
    if (!_sagArtReady(key)) return false;
    _sagArts.left[key]--;
    _sagArtCastAt[key] = now;
    if (key === 'A') _sagCastMoons();
    else if (key === 'D') _sagCastComet(false);
    else _sagCastRain();
    return true;
}

function _sagCanAscend() {
    return !_sagArts.genesis && _sagUnionActive() && !_sag.finisher && primevalEnergy >= 100
        && spirits.some(s => !s.isFinishing && !s._summoningUp);
}

// A full Primeval meter spent mid union: a normal Spirit becomes Phōtokrystos inside the ship and every art comes back
function _sagTryAscend() {
    if (!_sagCanAscend()) return false;
    const spirit = spirits.find(s => !s.isFinishing && !s._summoningUp);
    primevalEnergy = 0;
    if (!spirit.isPhotokrystos) _becomePhotokrystos(spirit);
    spirit._sagGenesisSpent = true;
    _sagArts.genesis = true;
    _sagArtsRefill();
    if (window.AudioMgr) window.AudioMgr.playSfxAt('photokrystos-summon-flash', player.x, player.y);
    if (typeof _sagFxGenesis === 'function') _sagFxGenesis(player.x, player.y);
    if (!window._fxOpts?.reducedMotion) _setShake(8, 260);
    return true;
}

function _sagSlow(enemy) {
    enemy._slowEnd = Math.max(enemy._slowEnd || 0, performance.now() + 2000);
    enemy._slowFactor = Math.max(enemy._slowFactor || 1, 1 / 0.70);
}

function _sagClearBullets(inside) {
    for (const e of enemies) {
        if (e.type.startsWith('enemy_bullet') && e.hp > 0 && inside(e.x, e.y, e.size || 8)) e.hp = 0;
    }
}

// Twin Moons (A): great crescents leave the ship, sweep the field in widening ellipses and come home
function _sagCastMoons() {
    const n = _sagArts.genesis ? 4 : 2, blades = [];
    for (let i = 0; i < n; i++) blades.push({ x: player.x, y: player.y, rot: 0, hits: new Map() });
    _sagArts.moons = { age: 0, blades, genesis: _sagArts.genesis, size: canvas.height > canvas.width * 1.15 ? 62 : 80 };
    if (window.AudioMgr) window.AudioMgr.playSfxAt('spirit-arc-slash', player.x, player.y);
}

function _sagUpdateMoons(deltaTime) {
    const m = _sagArts.moons;
    if (!m) return;
    m.age += deltaTime;
    if (m.age >= SAG_MOON_MS) { _sagArts.moons = null; return; }
    const env = Math.pow(Math.sin(Math.PI * m.age / SAG_MOON_MS), 0.7);
    const reach = env * (0.64 + 0.36 * Math.cos(m.age * 0.0021));
    const cx = player.x + (canvas.width / 2 - player.x) * 0.7 * env;
    const cy = player.y + (canvas.height * 0.40 - player.y) * env;
    const rx = 70 + (canvas.width * 0.42 - 70) * reach, ry = 70 + (canvas.height * 0.32 - 70) * reach;
    const targets = _sagTargets();
    m.blades.forEach((b, i) => {
        const a = m.age * 0.0072 + i * Math.PI * 2 / m.blades.length;
        b.x = cx + Math.cos(a) * rx; b.y = cy + Math.sin(a) * ry;
        b.rot = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx);
        for (const e of targets) {
            if (e.hp <= 0 || Math.hypot(e.x - b.x, e.y - b.y) > m.size + (e.size || 30) / 2) continue;
            if (m.age - (b.hits.has(e) ? b.hits.get(e) : -Infinity) < SAG_MOON_REHIT_MS) continue;
            b.hits.set(e, m.age);
            _sagHit(e, 0.90, 0.005);
            _sagSlow(e);
            if (typeof _sagFxArrowHit === 'function') _sagFxArrowHit(e.x, e.y);
        }
        _sagClearBullets((x, y, r) => Math.hypot(x - b.x, y - b.y) < m.size + r);
    });
}

// Falling Star (D): a comet threads up to five foes, links them into a constellation and detonates it on the way home
function _sagCastComet(second) {
    const want = _sagArts.genesis ? 7 : 5;
    const nodes = _sagTargets().sort((a, b) => (b.hp + (b.shield || 0)) - (a.hp + (a.shield || 0)))
        .slice(0, want).map(e => ({ enemy: e, x: e.x, y: e.y, lit: false }));
    // Empty sky still gets a full figure
    while (nodes.length < 5) {
        nodes.push({
            enemy: null, lit: false,
            x: canvas.width * (0.12 + Math.random() * 0.76), y: canvas.height * (0.10 + Math.random() * 0.42),
        });
    }
    let cx = player.x, cy = player.y;
    for (const n of nodes) { cx += n.x; cy += n.y; }
    cx /= nodes.length + 1; cy /= nodes.length + 1;
    const home = Math.atan2(player.y - cy, player.x - cx);
    const turn = n => { const a = Math.atan2(n.y - cy, n.x - cx) - home; return a < 0 ? a + Math.PI * 2 : a; };
    nodes.sort((a, b) => turn(a) - turn(b));
    // Around the figure once, so its lines never cross
    let length = 0, px = player.x, py = player.y;
    for (const n of nodes) { length += Math.hypot(n.x - px, n.y - py); px = n.x; py = n.y; }
    length += Math.hypot(player.x - px, player.y - py);
    _sagArts.comets.push({
        x: player.x, y: player.y, vx: 0, vy: -1, age: 0, wait: second ? 220 : 0,
        speed: Math.max(1.4, length / SAG_COMET_MS), nodes, next: 0, hit: new Set(),
        genesis: _sagArts.genesis, again: _sagArts.genesis && !second,
    });
    if (window.AudioMgr) window.AudioMgr.playSfxAt('photokrystos-boomerang-throw', player.x, player.y);
}

function _sagUpdateComets(deltaTime) {
    for (let i = _sagArts.comets.length - 1; i >= 0; i--) {
        const c = _sagArts.comets[i];
        if (c.wait > 0) { c.wait -= deltaTime; c.x = player.x; c.y = player.y; continue; }
        c.age += deltaTime;
        for (const n of c.nodes) {
            if (!n.lit && n.enemy && !_sagTargetLost(n.enemy)) { n.x = n.enemy.x; n.y = n.enemy.y; }
        }
        let step = c.speed * deltaTime, closed = false;
        const targets = _sagTargets();
        while (step > 0 && !closed) {
            const goal = c.next < c.nodes.length ? c.nodes[c.next] : player;
            const dx = goal.x - c.x, dy = goal.y - c.y, d = Math.hypot(dx, dy) || 0.001;
            const move = Math.min(step, d, 40);
            c.vx = dx / d; c.vy = dy / d;
            c.x += c.vx * move; c.y += c.vy * move;
            step -= move;
            for (const e of targets) {
                if (e.hp <= 0 || c.hit.has(e) || Math.hypot(e.x - c.x, e.y - c.y) > SAG_COMET_REACH + (e.size || 30) / 2) continue;
                c.hit.add(e);
                _sagHit(e, 1.50, 0.01);
                if (typeof _sagFxArrowHit === 'function') _sagFxArrowHit(e.x, e.y);
            }
            if (d > move + 0.5) continue;
            if (c.next < c.nodes.length) {
                goal.lit = true;
                c.next++;
                if (typeof _sagFxCometNode === 'function') _sagFxCometNode(goal.x, goal.y, c.genesis);
            } else closed = true;
        }
        if (!closed) continue;
        _sagArts.comets.splice(i, 1);
        _sagCloseFigure(c);
    }
    for (let i = _sagArts.novas.length - 1; i >= 0; i--) {
        _sagArts.novas[i].age += deltaTime;
        if (_sagArts.novas[i].age >= SAG_NOVA_MS) _sagArts.novas.splice(i, 1);
    }
}

function _sagInFigure(pts, x, y, reach) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const a = pts[i], b = pts[j];
        if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
        if (distToSegment({ x, y }, a, b) < reach) return true;
    }
    return inside;
}

function _sagCloseFigure(c) {
    const pts = [{ x: player.x, y: player.y }, ...c.nodes.map(n => ({ x: n.x, y: n.y }))];
    _sagArts.novas.push({ pts, age: 0, genesis: c.genesis });
    for (const e of _sagTargets()) {
        if (_sagInFigure(pts, e.x, e.y, SAG_NOVA_EDGE + (e.size || 30) / 2)) _sagHit(e, 2.50, 0.02);
    }
    _sagClearBullets((x, y, r) => _sagInFigure(pts, x, y, SAG_NOVA_EDGE + r));
    if (window.AudioMgr) window.AudioMgr.playSfxAt('sagittarius-union-end', canvas.width / 2, canvas.height / 2);
    if (!window._fxOpts?.reducedMotion) _setShake(9, 260);
    if (typeof _sagFxFigureClosed === 'function') _sagFxFigureClosed(pts, c.genesis);
    if (c.again && _sagUnionActive()) _sagCastComet(true);
}

// Star Rain (F): the sky opens over the field and drops stars, most of them on foes
function _sagCastRain() {
    _sagArts.rain = { age: 0, wait: 260, count: 0, stars: [], bolts: [], genesis: _sagArts.genesis };
    if (window.AudioMgr) window.AudioMgr.playSfxAt('sagittarius-volley', canvas.width / 2, canvas.height * 0.2);
}

function _sagUpdateRain(deltaTime) {
    const r = _sagArts.rain;
    if (!r) return;
    r.age += deltaTime;
    if (r.age < SAG_RAIN_MS) {
        r.wait -= deltaTime;
        while (r.wait <= 0) {
            r.wait += SAG_RAIN_GAP_MS;
            const targets = _sagTargets();
            const target = targets.length && Math.random() < 0.7 ? targets[(Math.random() * targets.length) | 0] : null;
            r.stars.push({
                target, age: 0, n: r.count++,
                x: target ? target.x : canvas.width * (0.05 + Math.random() * 0.9),
                y: target ? target.y : canvas.height * (0.10 + Math.random() * 0.55),
            });
        }
    }
    for (let i = r.stars.length - 1; i >= 0; i--) {
        const s = r.stars[i];
        s.age += deltaTime;
        if (s.target && !_sagTargetLost(s.target)) { s.x = s.target.x; s.y = s.target.y; }
        if (s.age < SAG_RAIN_FALL_MS) continue;
        r.stars.splice(i, 1);
        _sagStarLands(r, s);
    }
    for (let i = r.bolts.length - 1; i >= 0; i--) {
        r.bolts[i].age += deltaTime;
        if (r.bolts[i].age > 220) r.bolts.splice(i, 1);
    }
    if (r.age >= SAG_RAIN_MS + 500 && !r.stars.length && !r.bolts.length) _sagArts.rain = null;
}

function _sagStarLands(r, s) {
    const targets = _sagTargets();
    for (const e of targets) {
        if (Math.hypot(e.x - s.x, e.y - s.y) < SAG_RAIN_RADIUS + (e.size || 30) / 2) _sagHit(e, 0.50, 0.0015);
    }
    _sagClearBullets((x, y, size) => Math.hypot(x - s.x, y - s.y) < SAG_RAIN_RADIUS + size);
    if (typeof _sagFxStarLand === 'function') _sagFxStarLand(s.x, s.y, r.genesis);
    if (s.n % 5 === 0 && window.AudioMgr) window.AudioMgr.playSfxAt('sagittarius-volley', s.x, s.y);
    if (!r.genesis || s.n % 4) return;
    // Every fourth star of a Genesis rain throws lightning at the three closest foes
    targets.filter(e => e.hp > 0).map(e => ({ e, d: Math.hypot(e.x - s.x, e.y - s.y) })).sort((a, b) => a.d - b.d).slice(0, 3)
        .forEach(({ e }) => {
            r.bolts.push({ x0: s.x, y0: s.y, x1: e.x, y1: e.y, age: 0, seed: Math.random() * 1000 });
            _sagHit(e, 0.50, 0);
        });
}

// Genesis ends on Back to Motherland's thunder: four strikes on every foe in sight
function _sagCallThunder() {
    _sagArts.thunder = { age: 0, struck: 0, bolts: [] };
    if (window.AudioMgr) window.AudioMgr.playSfxAt('photokrystos-btm-shockwave', canvas.width / 2, canvas.height * 0.3);
}

function _sagUpdateThunder(deltaTime) {
    const t = _sagArts.thunder;
    if (!t) return;
    t.age += deltaTime;
    while (t.struck < SAG_THUNDER_STRIKES && t.age >= t.struck * SAG_THUNDER_GAP_MS) {
        t.struck++;
        t.bolts.length = 0;
        for (const e of _sagTargets()) {
            t.bolts.push({ x: e.x, y: e.y, seed: Math.random() * 1000 });
            _sagHit(e, 0.80, 0.02);
        }
        _sagClearBullets(() => true);
    }
    if (t.age >= SAG_THUNDER_STRIKES * SAG_THUNDER_GAP_MS + 320) _sagArts.thunder = null;
}

function _sagArtsUpdate(deltaTime) {
    _sagUpdateMoons(deltaTime);
    _sagUpdateComets(deltaTime);
    _sagUpdateRain(deltaTime);
    _sagUpdateThunder(deltaTime);
    if (typeof _sagArtsFxUpdate === 'function') _sagArtsFxUpdate(deltaTime);
}
