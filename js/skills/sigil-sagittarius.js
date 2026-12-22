// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Sagittarius, Eight Stars: blade and boomerang cuts light stars, and a full constellation fuses the ship with its Spirit.

const SAG_STARS = 8;
const SAG_STAR_GAP_MS = 1500;
const SAG_INTRO_MS = 600;
const SAG_UNION_MS = 6000;
const SAG_EXTEND_MS = 500;
const SAG_EXTEND_MAX_MS = 3000;
const SAG_DRAW_MS = 1000;
const SAG_FINISHER_MAX_MS = 1500;
const SAG_OUTRO_MS = 900;
const SAG_REST_MS = 10000;
const SAG_VOLLEY_MS = 120;
const SAG_ARROW_LIFE_MS = 1800;
const SAG_FOE_SPEED = 0.5;
const SAG_GREAT_ARROW = { atk: 3.00, hp: 0.06, shard: 0.40 };
const SAG_GREAT_ARROW_GENESIS = { atk: 4.50, hp: 0.09, shard: 0.60 };
const SAG_CLEAR_RADIUS = 260;

// Read by the drawing code: stars lit, the phase the union is in, and everything in flight
const _sag = {
    stars: 0, phase: 'off', phaseMs: 0, remainMs: 0,
    player: { x: 0, y: 0 }, arrows: [], finisher: null, volley: 0, aim: null,
};
window._sagUnionView = _sag;

let _sagStarWaitMs = 0, _sagRestMs = 0, _sagVolleyMs = 0, _sagExtendedMs = 0, _sagVolleyCount = 0;

function _sagUnionActive() {
    return _sag.phase === 'intro' || _sag.phase === 'active' || _sag.phase === 'finisher';
}

// The Spirit is the archer, so it stays away from the ship until the archer has faded
function _sagSpiritAway() {
    return _sagUnionActive() || (_sag.phase === 'outro' && _sag.phaseMs < SAG_OUTRO_MS);
}

// Hostile things run at half speed during the union. Skill Shift already slows the world further, so it does not stack.
function _sagFoeScale() {
    const slowing = _sag.phase === 'intro' || _sag.phase === 'active' || (_sag.phase === 'finisher' && !_sag.finisher);
    return slowing && !skillShiftActive ? SAG_FOE_SPEED : 1;
}

function _sagReset() {
    _sag.stars = 0; _sag.phase = 'off'; _sag.phaseMs = 0; _sag.remainMs = 0;
    _sag.arrows.length = 0; _sag.finisher = null; _sag.volley = 0; _sag.aim = null;
    _sagStarWaitMs = 0; _sagRestMs = 0; _sagVolleyMs = 0; _sagExtendedMs = 0; _sagVolleyCount = 0;
    _sagArtsReset();
    if (typeof _sagFxReset === 'function') _sagFxReset();
}

// Debug console: drops the wait between stars and the rest after a union
function _sagSkipWait() { _sagStarWaitMs = 0; _sagRestMs = 0; }

// A blade or a boomerang cut an enemy
function _sagCharge(enemy) {
    if (!_hasBuff('tam_sao') || window._runGameMode === 'showdown') return;
    if (_sag.phase !== 'off' || _sagRestMs > 0 || _sagStarWaitMs > 0 || _sag.stars >= SAG_STARS) return;
    if (!enemy || enemy.type.startsWith('enemy_bullet')) return;
    _sagStarWaitMs = SAG_STAR_GAP_MS;
    if (typeof _sagFxStarLit === 'function') _sagFxStarLit(enemy.x, enemy.y, _sag.stars);
    _sag.stars++;
    if (_sag.stars >= SAG_STARS) { _sag.phase = 'ready'; _sag.phaseMs = 0; }
}

function _sagCleanse() {
    player._silenced = false; player._silenceEnd = 0; player._rooted = false;
    player._urielJudgedEnd = 0; player._nullSlashSlowed = false;
}

// Skill S with all eight stars lit. A Spirit busy with its finale or a beam has to finish first.
function _sagCanUnion() {
    return _sag.phase === 'ready' && _hasBuff('tam_sao') && window._runGameMode !== 'showdown'
        && !spirits.some(s => s.isFinishing || s._dntState || s._btmStarted || s._summoningUp);
}

function _sagTryUnion() {
    if (!_sagCanUnion()) return false;
    _sag.phase = 'intro'; _sag.phaseMs = 0; _sag.remainMs = SAG_UNION_MS;
    _sag.arrows.length = 0; _sag.finisher = null; _sag.volley = 0; _sag.aim = null;
    _sagVolleyMs = 0; _sagExtendedMs = 0;
    _sag.player.x = player.x; _sag.player.y = player.y;
    _sagArtsBegin();
    _sagCleanse();
    for (const e of enemies) {
        if (e.type.startsWith('enemy_bullet') && Math.hypot(e.x - player.x, e.y - player.y) < SAG_CLEAR_RADIUS) e.hp = 0;
    }
    if (typeof _sagFxStart === 'function') _sagFxStart(player.x, player.y);
    if (window.AudioMgr) window.AudioMgr.playSfxAt('sagittarius-union', player.x, player.y);
    return true;
}

// Every ship shot fired during the union leaves as a small piercing crescent
function _sagShipShot(shot) {
    if (!_sagUnionActive()) return;
    shot.damage = 0.22 * player.atk;
    shot.size = 14;
    shot.isPiercing = true;
    shot.hitEnemies = [];
    shot._sagUnion = true;
    shot._sagArc = true;
}

// Twin Blades: auto fire throws its arc blade every seventh volley
function _sagAutoBladeDue() {
    _sagVolleyCount = (_sagVolleyCount + 1) % 7;
    return _sagVolleyCount === 0;
}

function _sagOnKill(enemy) {
    if (_sagUnionActive() && !_sagArts.genesis && !enemy.type.startsWith('enemy_bullet')) {
        primevalEnergy = Math.min(100, primevalEnergy + SAG_GENESIS_KILL_ENERGY);
    }
    if (_sag.phase !== 'active' || _sagExtendedMs >= SAG_EXTEND_MAX_MS || enemy.type.startsWith('enemy_bullet')) return;
    const add = Math.min(SAG_EXTEND_MS, SAG_EXTEND_MAX_MS - _sagExtendedMs);
    _sagExtendedMs += add;
    _sag.remainMs += add;
    if (typeof _sagFxExtend === 'function') _sagFxExtend(enemy.x, enemy.y);
}

function _sagTargets() {
    return _solArrowValidTargets().filter(e => !e._stealthed);
}

function _sagStrongest(list) {
    let best = null, bestHp = -1;
    for (const e of list) {
        const hp = e.hp + (e.shield || 0);
        if (hp > bestHp) { best = e; bestHp = hp; }
    }
    return best;
}

function _sagNearest(list) {
    let best = null, bestD = Infinity;
    for (const e of list) {
        const d = Math.hypot(e.x - player.x, e.y - player.y);
        if (d < bestD) { best = e; bestD = d; }
    }
    return best;
}

function _sagFireVolley() {
    const targets = _sagTargets();
    _sag.volley++;
    if (_sag.volley % 3 === 1 && window.AudioMgr) window.AudioMgr.playSfxAt('sagittarius-volley', player.x, player.y);
    // Three arrows: the left one hunts the strongest foe, the middle one the nearest, the right one any foe
    for (let side = -1; side <= 1; side++) {
        const angle = -Math.PI / 2 + side * (0.6 + Math.random() * 0.7);
        const target = side < 0 ? _sagStrongest(targets) : side === 0 ? _sagNearest(targets) : targets[(Math.random() * targets.length) | 0];
        _sag.arrows.push({
            x: player.x + side * 16, y: player.y - 10,
            vx: Math.cos(angle) * 19, vy: Math.sin(angle) * 19,
            target: target || null, age: 0, shard: false,
        });
    }
}

// Turns an arrow toward its mark, tighter the longer it has flown so it cannot circle forever
function _sagSteer(a, rate, dt, mark = a.target) {
    const speed = Math.hypot(a.vx, a.vy);
    const from = Math.atan2(a.vy, a.vx);
    let diff = Math.atan2(mark.y - a.y, mark.x - a.x) - from;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const turn = Math.max(-rate * dt, Math.min(rate * dt, diff));
    a.vx = Math.cos(from + turn) * speed;
    a.vy = Math.sin(from + turn) * speed;
}

function _sagTargetLost(t) {
    return !t || t.hp <= 0 || t._markedForDeath || t.inCoronation || t._stealthed || !enemies.includes(t);
}

function _sagHit(enemy, atkShare, hpShare) {
    dealDamage(enemy, {
        damage: atkShare * player.atk, percentDamage: hpShare,
        isTrueDamage: true, isPiercing: true, _barrierPiercing: true,
        _sagUnion: true, _statSrc: 'Eight Stars',
    });
}

function _sagUpdateArrows(deltaTime) {
    const dt = deltaTime / 16.67;
    for (let i = _sag.arrows.length - 1; i >= 0; i--) {
        const a = _sag.arrows[i];
        a.age += deltaTime;
        if (_sagTargetLost(a.target)) a.target = findClosestEnemy(a.x, a.y);
        if (a.target && !_sagTargetLost(a.target)) _sagSteer(a, Math.min(0.4, 0.05 + a.age / 2000), dt);
        // Sub-steps keep a fast arrow from jumping over a small target
        let hit = false;
        for (let s = 0; s < 2 && !hit; s++) {
            a.x += a.vx * dt / 2; a.y += a.vy * dt / 2;
            const t = a.target;
            if (t && !_sagTargetLost(t) && Math.hypot(t.x - a.x, t.y - a.y) < (t.size || 30) / 2 + 9) hit = true;
        }
        if (hit) {
            _sagHit(a.target, a.shard || 0.40, a.shard ? 0 : 0.0025);
            if (typeof _sagFxArrowHit === 'function') _sagFxArrowHit(a.x, a.y);
        }
        const gone = a.age > SAG_ARROW_LIFE_MS || a.x < -60 || a.x > canvas.width + 60 || a.y < -60 || a.y > canvas.height + 60;
        if (hit || gone) _sag.arrows.splice(i, 1);
    }
}

function _sagSplitFinisher(x, y, struck, atkShare) {
    const targets = _sagTargets().filter(e => e !== struck);
    for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 2 + i * Math.PI / 3;
        _sag.arrows.push({
            x, y, vx: Math.cos(angle) * 17, vy: Math.sin(angle) * 17,
            target: targets.length ? targets[i % targets.length] : null, age: 0, shard: atkShare,
        });
    }
}

function _sagEnterPhase(phase) {
    _sag.phase = phase;
    _sag.phaseMs = 0;
    if (phase !== 'finisher') { _sag.aim = null; return; }
    // With every foe already dead the archer still rises and looses into open sky
    const target = _sagStrongest(_sagTargets());
    _sag.aim = target ? { x: target.x, y: target.y }
        : { x: player.x + (player.x < canvas.width / 2 ? 0.18 : -0.18) * canvas.width, y: canvas.height * 0.16 };
    // The arrow sound starts with the bow draw: its first hit lands as the pull begins and its second as the arrow strikes
    if (window.AudioMgr) {
        window.AudioMgr.playSfxAt('sagittarius-union-end', player.x, player.y);
        window.AudioMgr.playSfxAt('sagittarius-arrow', player.x, player.y);
    }
}

// The great arrow leaves from the drawn bow, already heading for its mark
function _sagLoose() {
    const bow = typeof _sagFxBowPoint === 'function' ? _sagFxBowPoint() : null;
    const x = bow ? Math.max(0, Math.min(canvas.width, bow.x)) : player.x;
    const y = bow ? Math.max(20, Math.min(canvas.height, bow.y)) : player.y - 20;
    const angle = Math.atan2(_sag.aim.y - y, _sag.aim.x - x);
    _sag.finisher = { x, y, vx: Math.cos(angle) * 22, vy: Math.sin(angle) * 22 };
}

function _sagUpdateFinisher(deltaTime) {
    const dt = deltaTime / 16.67;
    const f = _sag.finisher, aim = _sag.aim;
    if (!f || _sagTargetLost(f.target)) {
        const target = _sagStrongest(_sagTargets());
        if (f) f.target = target;
        else {
            // The bow stays drawn for a beat before the arrow exists
            if (target) { aim.x = target.x; aim.y = target.y; }
            if (_sag.phaseMs >= SAG_DRAW_MS) _sagLoose();
            return;
        }
    }
    // Without a foe left the arrow flies on to where it was last aimed and bursts there
    const struck = f.target;
    if (struck) { aim.x = struck.x; aim.y = struck.y; }
    _sagSteer(f, 0.3, dt, aim);
    f.x += f.vx * dt; f.y += f.vy * dt;
    const landed = Math.hypot(aim.x - f.x, aim.y - f.y) < (struck ? struck.size || 30 : 0) / 2 + 24;
    if (landed) {
        const power = _sagArts.genesis ? SAG_GREAT_ARROW_GENESIS : SAG_GREAT_ARROW;
        if (struck) _sagHit(struck, power.atk, power.hp);
        if (typeof _sagFxFinisherHit === 'function') _sagFxFinisherHit(aim.x, aim.y);
        _setShake(14, 350);
        _sagSplitFinisher(aim.x, aim.y, struck, power.shard);
        if (_sagArts.genesis) _sagCallThunder();
    }
    if (landed || _sag.phaseMs >= SAG_DRAW_MS + SAG_FINISHER_MAX_MS) {
        _sag.finisher = null;
        _sagEnterPhase('outro');
    }
}

function _sagUpdate(deltaTime) {
    _sag.player.x = player.x; _sag.player.y = player.y;
    if (_sagStarWaitMs > 0) _sagStarWaitMs -= deltaTime;
    if (_sagRestMs > 0) _sagRestMs -= deltaTime;
    if (typeof _sagFxUpdate === 'function') _sagFxUpdate(deltaTime);
    _sagArtsUpdate(deltaTime);
    if (_sag.phase === 'off') return;

    _sag.phaseMs += deltaTime;
    if (_sag.phase === 'ready') return;
    if (_sagUnionActive()) _sagCleanse();
    // Enemy spawns wait along with the rest of the slowed world
    lastEnemySpawn += deltaTime * (1 - _sagFoeScale());

    if (_sag.phase === 'intro' && _sag.phaseMs >= SAG_INTRO_MS) _sagEnterPhase('active');
    else if (_sag.phase === 'active') {
        _sag.remainMs -= deltaTime;
        _sagVolleyMs -= deltaTime;
        if (_sagVolleyMs <= 0) { _sagVolleyMs += SAG_VOLLEY_MS; _sagFireVolley(); }
        if (_sag.remainMs <= 0) { _sag.remainMs = 0; _sagEnterPhase('finisher'); }
    } else if (_sag.phase === 'finisher') _sagUpdateFinisher(deltaTime);
    else if (_sag.phase === 'outro' && _sag.phaseMs >= SAG_OUTRO_MS && !_sag.arrows.length) {
        _sag.phase = 'off'; _sag.stars = 0; _sagRestMs = SAG_REST_MS;
        _sagArtsEnd();
    }
    _sagUpdateArrows(deltaTime);
}
