// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Taurus, Squad Synergy: the Yuusha Party strikes in a four beat Chain Strike, and a full meter fuses it into the charging bull.

const TAURUS_CHAIN_GAP_MS = 4500;
const TAURUS_CHAIN_FIRST_MS = 1700;
const TAURUS_BEAT_MARKSMAN_MS = 600;
const TAURUS_BEAT_TANK_MS = 1100;
const TAURUS_BEAT_SUPPORT_MS = 1600;
const TAURUS_CHAIN_END_MS = 2300;
const TAURUS_AIM_MARGIN = 60;
const TAURUS_DEBUG_AIM = 300;

const TAURUS_PULL_RADIUS = 280;
const TAURUS_PULL_MS = 900;
const TAURUS_PULL_SPEED = 0.34;
const TAURUS_SEAL_FADE_MS = 2000;
const TAURUS_SEAL_FADE_LEN_MS = 400;
const TAURUS_BLAST_RADIUS = 300;
const TAURUS_BLAST_ATK = 36;
const TAURUS_BLAST_HP = 0.015;
const TAURUS_BLAST_SHOW_MS = 700;
const TAURUS_SEAL_TICK_MS = 400;
const TAURUS_SEAL_ATK = 0.7;
const TAURUS_SEAL_HP = 0.001;

const TAURUS_ARROW_SPEED = 30;
const TAURUS_ARROW_REACH = 6;
const TAURUS_GREAT_ATK = 10;
const TAURUS_GREAT_HP = 0.01;
const TAURUS_GREAT_RADIUS = 160;
const TAURUS_GREAT_CORE = 24;
const TAURUS_SPLIT_COUNT = 3;
const TAURUS_SPLIT_ATK = 9;
const TAURUS_SPLIT_HP = 0.012;
const TAURUS_SPLIT_SPEED = 19;
const TAURUS_SPLIT_FAN = 0.9;
const TAURUS_SPLIT_TURN = 0.12;
const TAURUS_SPLIT_REACH = 9;
const TAURUS_SPLIT_LIFE_MS = 1600;

const TAURUS_SLASH_SPEED = 28;
const TAURUS_SLASH_REACH = 120;
const TAURUS_SLASH_ATK = 14;
const TAURUS_SLASH_HP = 0.014;
const TAURUS_SLASH_LIFE_MS = 1400;
const TAURUS_SLASH_WINDUP_MS = 120;

const TAURUS_WAVE_SPEED = 1.1;
const TAURUS_WAVE_SENTINELS = 4;
const TAURUS_WAVE_TAIL = 80;

const TAURUS_METER_MAX = 100;
const TAURUS_METER_BEAT = 14;
const TAURUS_METER_BLAST_FOE = 3;
const TAURUS_METER_BLAST_CAP = 12;
const TAURUS_METER_PER_HP = 0.14;
const TAURUS_METER_HURT_PER_SEC = 8;

const TAURUS_GATHER_MS = 600;
const TAURUS_CHARGE_MS = 900;
const TAURUS_OUTRO_MS = 500;
const TAURUS_RETURN_MS = 200;
const TAURUS_BULL_REST_MS = 10000;
const TAURUS_BULL_WIDTH = 0.34;
const TAURUS_BULL_WIDTH_PORTRAIT = 0.60;
const TAURUS_BULL_ASPECT = 0.92;
const TAURUS_BULL_SEAT = 0.12;
const TAURUS_BULL_TOP = 0.04;
const TAURUS_BULL_MIN_RUN = 120;
const TAURUS_BULL_MAX_TILT = 35 * Math.PI / 180;
const TAURUS_BULL_HIT_PAD = 36;
const TAURUS_BULL_WINDUP = 0.18;
const TAURUS_BULL_STEP_BACK = 0.10;
const TAURUS_BULL_ATK = 60;
const TAURUS_BULL_HP = 0.08;
const TAURUS_BULL_HP_GOLIATH = 0.015;
const TAURUS_KNOCK_PX = 120;
const TAURUS_KNOCK_MS = 250;
const TAURUS_KNOCK_EDGE = 20;
const TAURUS_SHAKE = 10;
const TAURUS_SHAKE_MS = 300;

const TAURUS_SRC_CHAIN = 'Sigil: Squad Synergy';
const TAURUS_SRC_BULL = 'Sigil: Taurus Charge';
const TAURUS_SFX = {
    seal: 'dimensional-rift', arrow: 'charged-shot', blast: 'spirit-arc-slash',
    gather: 'photokrystos-summon-converge', charge: 'photokrystos-btm-shockwave', ram: 'great-sage-hit',
};

// Read by the drawing code: the chain beat, everything in flight, the meter and the bull
const _taurus = {
    phase: 'off', phaseMs: 0, meter: 0, chain: 'off', chainMs: 0,
    aim: { x: 0, y: 0 }, seal: null, arrows: [], slash: null, wave: null, knocks: [],
    bull: { x: 0, y: 0, angle: -Math.PI / 2, heading: -Math.PI / 2, x0: 0, y0: 0, run: 0, dist: 0, width: 0, length: 0, hits: new Set(), rammed: false },
};
window._taurusView = _taurus;

let _taurusChainAgeMs = 0, _taurusChainWaitMs = TAURUS_CHAIN_GAP_MS, _taurusRestMs = 0, _taurusHurtPool = 0;
const _taurusScored = { mage: false, marksman: false, tank: false };

function _taurusReset() {
    _taurus.phase = 'off'; _taurus.phaseMs = 0; _taurus.meter = 0;
    _taurus.chain = 'off'; _taurus.chainMs = 0;
    _taurus.seal = null; _taurus.slash = null; _taurus.wave = null;
    _taurus.arrows.length = 0; _taurus.knocks.length = 0;
    _taurus.bull.hits.clear(); _taurus.bull.rammed = false; _taurus.bull.dist = 0;
    _taurusChainAgeMs = 0; _taurusChainWaitMs = TAURUS_CHAIN_FIRST_MS; _taurusRestMs = 0; _taurusHurtPool = 0;
    _taurusScored.mage = _taurusScored.marksman = _taurusScored.tank = false;
    if (typeof _taurusFxReset === 'function') _taurusFxReset();
}

// The squad rides inside the bull: no attacks, no damage, and nothing is soaked for the ship
function _taurusSquadAway() {
    return _taurus.phase === 'gather' || _taurus.phase === 'charge';
}

function _taurusMember(role) {
    return (window._yuushaSquad || []).find(s => s.role === role && s.hp > 0) || null;
}

function _taurusFoe(e) {
    return _isEnemyTargetable(e) && e.hp > 0;
}

function _taurusSfx(name, x, y) {
    if (window.AudioMgr) window.AudioMgr.playSfxAt(name, x, y);
}

function _taurusAddMeter(points) {
    if (_taurus.phase !== 'off') return;
    _taurus.meter = Math.min(1, _taurus.meter + points / TAURUS_METER_MAX);
}

function _taurusScore(beat) {
    if (_taurusScored[beat]) return;
    _taurusScored[beat] = true;
    _taurusAddMeter(TAURUS_METER_BEAT);
}

// Called with the HP a squad member really lost. The pool holds one second of charge at most.
function _taurusOnSquadHurt(hpLost) {
    _taurusHurtPool = Math.min(TAURUS_METER_HURT_PER_SEC, _taurusHurtPool + hpLost * TAURUS_METER_PER_HP);
}

function _taurusDrainHurt(deltaTime) {
    const points = Math.min(_taurusHurtPool, TAURUS_METER_HURT_PER_SEC * deltaTime / 1000);
    _taurusHurtPool -= points;
    _taurusAddMeter(points);
}

// Centre of the biggest pack: the foe with the most neighbours inside one seal, ties go to the one nearest the ship
function _taurusCluster() {
    const foes = enemies.filter(_taurusFoe);
    let best = null, bestCount = 0, bestDist = Infinity;
    for (const a of foes) {
        let count = 0;
        for (const b of foes) if (Math.hypot(a.x - b.x, a.y - b.y) <= TAURUS_PULL_RADIUS) count++;
        const d = Math.hypot(a.x - player.x, a.y - player.y);
        if (count > bestCount || (count === bestCount && d < bestDist)) { best = a; bestCount = count; bestDist = d; }
    }
    if (!best) return null;
    let x = 0, y = 0;
    for (const b of foes) {
        if (Math.hypot(best.x - b.x, best.y - b.y) > TAURUS_PULL_RADIUS) continue;
        x += b.x; y += b.y;
    }
    return { x: x / bestCount, y: y / bestCount };
}

function _taurusStartChain(force) {
    if (!(window._yuushaSquad || []).some(s => s.hp > 0)) return;
    const pack = _taurusCluster();
    if (!pack && !force) return;
    const x = pack ? pack.x : player.x, y = pack ? pack.y : player.y - TAURUS_DEBUG_AIM;
    _taurus.aim.x = Math.max(TAURUS_AIM_MARGIN, Math.min(canvas.width - TAURUS_AIM_MARGIN, x));
    _taurus.aim.y = Math.max(TAURUS_AIM_MARGIN, Math.min(canvas.height - TAURUS_AIM_MARGIN, y));
    _taurusChainAgeMs = 0; _taurusChainWaitMs = TAURUS_CHAIN_GAP_MS;
    _taurusScored.mage = _taurusScored.marksman = _taurusScored.tank = false;
    _taurusEnterBeat('mage');
}

function _taurusEnterBeat(beat) {
    _taurus.chain = beat; _taurus.chainMs = 0;
    if (beat === 'mage') _taurusBeatMage();
    else if (beat === 'marksman') _taurusBeatMarksman();
    else if (beat === 'tank') _taurusBeatTank();
    else if (beat === 'support') _taurusBeatSupport();
}

// Gravity Seal opens on the pack and drags it to the centre
function _taurusBeatMage() {
    if (!_taurusMember('Mage')) return;
    const seal = _taurus.seal = { x: _taurus.aim.x, y: _taurus.aim.y, age: 0, blownMs: -1, cut: 0, tick: 0 };
    if (enemies.some(e => _taurusFoe(e) && Math.hypot(e.x - seal.x, e.y - seal.y) <= TAURUS_PULL_RADIUS + (e.size || 30) / 2)) _taurusScore('mage');
    _taurusSfx(TAURUS_SFX.seal, seal.x, seal.y);
}

function _taurusBeatMarksman() {
    const m = _taurusMember('Marksman');
    if (!m) return;
    const x = m.x, y = m.y - m.radius, angle = Math.atan2(_taurus.aim.y - y, _taurus.aim.x - x);
    _taurus.arrows.push({ x, y, vx: Math.cos(angle) * TAURUS_ARROW_SPEED, vy: Math.sin(angle) * TAURUS_ARROW_SPEED, age: 0, great: true, split: false, target: null });
    _taurusSfx(TAURUS_SFX.arrow, x, y);
}

function _taurusBeatTank() {
    const t = _taurusMember('Tank');
    if (!t) return;
    const angle = Math.atan2(_taurus.aim.y - (t.y - t.radius), _taurus.aim.x - t.x);
    // the blade lights up on the Tank, then leaves after the windup
    _taurus.slash = { x: t.x, y: t.y - t.radius, vx: 0, vy: 0, angle, age: 0, hit: new Set(), passed: false, hold: TAURUS_SLASH_WINDUP_MS };
}

// The blessing heals each ally as the wave front reaches it
function _taurusBeatSupport() {
    if (!_taurusMember('Support')) return;
    const x = _taurus.aim.x, y = _taurus.aim.y;
    const weakest = (typeof sentinels !== 'undefined' ? sentinels : []).filter(s => s.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, TAURUS_WAVE_SENTINELS);
    const targets = window._yuushaSquad.filter(s => s.hp > 0).concat(weakest);
    let reach = 0;
    for (const t of targets) reach = Math.max(reach, Math.hypot(t.x - x, t.y - y));
    _taurus.wave = { x, y, r: 0, reach: reach + TAURUS_WAVE_TAIL, targets };
}

function _taurusUpdateChain(deltaTime) {
    if (_taurusChainWaitMs > 0) _taurusChainWaitMs -= deltaTime;
    if (_taurus.chain === 'off') {
        // a full meter goes first, the chain would only hold the bull back
        if (_taurusChainWaitMs <= 0 && _taurus.phase === 'off' && !_taurusBullDue()) _taurusStartChain(false);
        return;
    }
    _taurusChainAgeMs += deltaTime;
    _taurus.chainMs += deltaTime;
    const beat = _taurus.chain, age = _taurusChainAgeMs;
    if (beat === 'mage' && age >= TAURUS_BEAT_MARKSMAN_MS) _taurusEnterBeat('marksman');
    else if (beat === 'marksman' && age >= TAURUS_BEAT_TANK_MS) _taurusEnterBeat('tank');
    else if (beat === 'tank' && age >= TAURUS_BEAT_SUPPORT_MS) _taurusEnterBeat('support');
    else if (beat === 'support' && age >= TAURUS_CHAIN_END_MS) { _taurus.chain = 'off'; _taurus.chainMs = 0; }
}

function _taurusPull(zone, deltaTime) {
    for (const e of enemies) {
        // goliath and cc immune stay put, the pull only gathers small fry
        if (!_isEnemyTargetable(e) || e.type === 'goliath' || _isCCImmune(e)) continue;
        const dx = zone.x - e.x, dy = zone.y - e.y, d = Math.hypot(dx, dy);
        if (d < 8 || d > TAURUS_PULL_RADIUS) continue;
        const step = Math.min(d, TAURUS_PULL_SPEED * deltaTime);
        e.x += dx / d * step; e.y += dy / d * step;
    }
}

function _taurusUpdateSeal(deltaTime) {
    const seal = _taurus.seal;
    if (!seal) return;
    seal.age += deltaTime;
    if (seal.blownMs >= 0) {
        seal.blownMs += deltaTime;
        if (seal.blownMs >= TAURUS_BLAST_SHOW_MS) _taurus.seal = null;
        return;
    }
    if (seal.age < TAURUS_PULL_MS) _taurusPull(seal, deltaTime);
    seal.tick += deltaTime;
    if (seal.tick >= TAURUS_SEAL_TICK_MS) {
        seal.tick -= TAURUS_SEAL_TICK_MS;
        for (const e of enemies) {
            if (!_taurusFoe(e) || Math.hypot(e.x - seal.x, e.y - seal.y) > TAURUS_PULL_RADIUS + (e.size || 30) / 2) continue;
            dealDamage(e, {
                damage: TAURUS_SEAL_ATK * player.atk, percentDamage: TAURUS_SEAL_HP,
                isTrueDamage: true, isPiercing: true, _ignoreEvade: true,
                _statSrc: TAURUS_SRC_CHAIN, _isYuushaParty: true,
            });
        }
    }
    // no Tank came to blow it: it fades on its own
    if (seal.age >= TAURUS_SEAL_FADE_MS + TAURUS_SEAL_FADE_LEN_MS) _taurus.seal = null;
}

// The Tank's slash reached the centre: the whole seal goes off
function _taurusDetonate(seal, angle) {
    seal.blownMs = 0; seal.cut = angle;
    let struck = 0;
    for (const e of enemies) {
        if (!_taurusFoe(e) || Math.hypot(e.x - seal.x, e.y - seal.y) > TAURUS_BLAST_RADIUS + (e.size || 30) / 2) continue;
        dealDamage(e, {
            damage: TAURUS_BLAST_ATK * player.atk, percentDamage: TAURUS_BLAST_HP,
            isTrueDamage: true, isPiercing: true, _ignoreEvade: true,
            _statSrc: TAURUS_SRC_CHAIN, _isYuushaParty: true,
        });
        struck++;
    }
    if (struck) {
        _taurusScore('tank');
        _taurusAddMeter(Math.min(TAURUS_METER_BLAST_CAP, struck * TAURUS_METER_BLAST_FOE));
    }
    _taurusSfx(TAURUS_SFX.blast, seal.x, seal.y);
    if (typeof _taurusFxBlast === 'function') _taurusFxBlast(seal.x, seal.y, angle);
}

function _taurusSplit(a) {
    a.split = true;
    const aim = _taurus.aim, heading = Math.atan2(a.vy, a.vx);
    let struck = 0;
    for (const e of enemies) {
        if (!_taurusFoe(e) || Math.hypot(e.x - a.x, e.y - a.y) > TAURUS_GREAT_RADIUS + (e.size || 30) / 2) continue;
        dealDamage(e, {
            damage: TAURUS_GREAT_ATK * player.atk, percentDamage: TAURUS_GREAT_HP,
            isTrueDamage: true, isPiercing: true, _ignoreEvade: true,
            _statSrc: TAURUS_SRC_CHAIN, _isYuushaParty: true,
        });
        struck++;
    }
    if (struck) _taurusScore('marksman');
    const marks = enemies.filter(_taurusFoe).sort((p, q) => Math.hypot(p.x - aim.x, p.y - aim.y) - Math.hypot(q.x - aim.x, q.y - aim.y)).slice(0, TAURUS_SPLIT_COUNT);
    for (let i = 0; i < TAURUS_SPLIT_COUNT; i++) {
        const angle = heading + (i - (TAURUS_SPLIT_COUNT - 1) / 2) * TAURUS_SPLIT_FAN;
        _taurus.arrows.push({
            x: a.x, y: a.y, vx: Math.cos(angle) * TAURUS_SPLIT_SPEED, vy: Math.sin(angle) * TAURUS_SPLIT_SPEED,
            age: 0, great: false, split: true, target: marks.length ? marks[i % marks.length] : null,
        });
    }
    if (typeof _taurusFxSplit === 'function') _taurusFxSplit(a.x, a.y, heading);
}

// True once the arrow is spent
function _taurusFlySplit(a, dt) {
    if (_sagTargetLost(a.target)) a.target = findClosestEnemy(a.x, a.y);
    const t = a.target;
    if (t) _sagSteer(a, TAURUS_SPLIT_TURN + a.age / 2000, dt);
    // sub-steps keep a fast arrow from jumping over a small foe
    for (let s = 0; s < 2; s++) {
        a.x += a.vx * dt / 2; a.y += a.vy * dt / 2;
        if (!t || Math.hypot(t.x - a.x, t.y - a.y) > (t.size || 30) / 2 + TAURUS_SPLIT_REACH) continue;
        dealDamage(t, {
            damage: TAURUS_SPLIT_ATK * player.atk, percentDamage: TAURUS_SPLIT_HP,
            isTrueDamage: true, isPiercing: true, _ignoreEvade: true,
            _statSrc: TAURUS_SRC_CHAIN, _isYuushaParty: true,
        });
        _taurusScore('marksman');
        if (typeof _taurusFxArrowHit === 'function') _taurusFxArrowHit(a.x, a.y);
        return true;
    }
    return a.age > TAURUS_SPLIT_LIFE_MS;
}

function _taurusUpdateArrows(deltaTime) {
    const dt = deltaTime / 16.67, aim = _taurus.aim;
    for (let i = _taurus.arrows.length - 1; i >= 0; i--) {
        const a = _taurus.arrows[i], fromX = a.x, fromY = a.y;
        a.age += deltaTime;
        let spent = false;
        if (a.great) {
            a.x += a.vx * dt; a.y += a.vy * dt;
            // it bursts at the heart of the seal, where the pull has packed the foes
            if (!a.split && (Math.hypot(aim.x - a.x, aim.y - a.y) <= TAURUS_GREAT_CORE || (aim.x - a.x) * a.vx + (aim.y - a.y) * a.vy <= 0)) _taurusSplit(a);
        } else spent = _taurusFlySplit(a, dt);
        const gone = a.x < -60 || a.x > canvas.width + 60 || a.y < -60 || a.y > canvas.height + 60;
        if (spent || gone || _marchCutsShot(a, fromX, fromY, TAURUS_ARROW_REACH)) _taurus.arrows.splice(i, 1);
    }
}

function _taurusUpdateSlash(deltaTime) {
    const s = _taurus.slash;
    if (!s) return;
    const dt = deltaTime / 16.67, fromX = s.x, fromY = s.y, aim = _taurus.aim;
    s.age += deltaTime;
    if (s.hold > 0) {
        s.hold -= deltaTime;
        const t = _taurusMember('Tank');
        if (t) { s.x = t.x; s.y = t.y - t.radius; }
        if (s.hold > 0) return;
        s.vx = Math.cos(s.angle) * TAURUS_SLASH_SPEED;
        s.vy = Math.sin(s.angle) * TAURUS_SLASH_SPEED;
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.age >= TAURUS_SLASH_LIFE_MS || _marchCutsShot(s, fromX, fromY, TAURUS_SLASH_REACH)) { _taurus.slash = null; return; }
    for (const e of enemies) {
        if (s.hit.has(e) || !_taurusFoe(e) || Math.hypot(e.x - s.x, e.y - s.y) > TAURUS_SLASH_REACH + (e.size || 30) / 2) continue;
        s.hit.add(e);
        dealDamage(e, {
            damage: TAURUS_SLASH_ATK * player.atk, percentDamage: TAURUS_SLASH_HP,
            isTrueDamage: true, isPiercing: true, _ignoreEvade: true,
            _statSrc: TAURUS_SRC_CHAIN, _isYuushaParty: true,
        });
        _taurusScore('tank');
        if (typeof _taurusFxSlashHit === 'function') _taurusFxSlashHit(e.x, e.y, s.angle);
    }
    const seal = _taurus.seal;
    if (!s.passed && (aim.x - s.x) * s.vx + (aim.y - s.y) * s.vy <= 0) {
        s.passed = true;
        if (seal && seal.blownMs < 0) _taurusDetonate(seal, s.angle);
    }
}

function _taurusUpdateWave(deltaTime) {
    const w = _taurus.wave;
    if (!w) return;
    w.r += TAURUS_WAVE_SPEED * deltaTime;
    for (let i = w.targets.length - 1; i >= 0; i--) {
        const t = w.targets[i];
        if (Math.hypot(t.x - w.x, t.y - w.y) > w.r) continue;
        w.targets.splice(i, 1);
        if (t.hp > 0) _yuushaHeal(t);
    }
    if (w.r >= w.reach) _taurus.wave = null;
}

function _taurusUpdateKnocks(deltaTime) {
    for (let i = _taurus.knocks.length - 1; i >= 0; i--) {
        const k = _taurus.knocks[i], e = k.e;
        const from = 1 - Math.pow(1 - k.ms / TAURUS_KNOCK_MS, 2);
        k.ms = Math.min(TAURUS_KNOCK_MS, k.ms + deltaTime);
        const step = (1 - Math.pow(1 - k.ms / TAURUS_KNOCK_MS, 2) - from) * TAURUS_KNOCK_PX;
        e.x = Math.max(TAURUS_KNOCK_EDGE, Math.min(canvas.width - TAURUS_KNOCK_EDGE, e.x + k.dx * step));
        e.y = Math.max(TAURUS_KNOCK_EDGE, e.y + k.dy * step);
        if (k.ms >= TAURUS_KNOCK_MS || e.hp <= 0) _taurus.knocks.splice(i, 1);
    }
}

function _taurusBullDue() {
    return _taurus.meter >= 1 && _taurus.phase === 'off' && _taurus.chain === 'off' && _taurusRestMs <= 0
        && (window._yuushaSquad || []).some(s => s.hp > 0);
}

function _taurusEnterPhase(phase) {
    _taurus.phase = phase; _taurus.phaseMs = 0;
    if (phase === 'gather') _taurusBeginGather();
    else if (phase === 'charge') _taurusBeginCharge();
    else if (phase === 'outro') _taurusBeginOutro();
}

function _taurusBeginGather() {
    const b = _taurus.bull, portrait = canvas.height > canvas.width * 1.15;
    _taurus.meter = 0;
    b.width = canvas.width * (portrait ? TAURUS_BULL_WIDTH_PORTRAIT : TAURUS_BULL_WIDTH);
    b.length = b.width * TAURUS_BULL_ASPECT;
    b.angle = b.heading = -Math.PI / 2; b.dist = 0; b.rammed = false; b.hits.clear();
    _taurusSeatBull();
    _taurusSfx(TAURUS_SFX.gather, b.x, b.y);
    if (typeof _taurusFxGather === 'function') _taurusFxGather();
}

// The ship rides on the shoulders while the bull takes shape
function _taurusSeatBull() {
    const b = _taurus.bull;
    b.x = player.x;
    // keep the head on screen even when the ship sits near the bottom
    b.y = Math.min(canvas.height - b.length * 0.22, player.y + b.length * TAURUS_BULL_SEAT);
}

function _taurusBeginCharge() {
    const b = _taurus.bull;
    // empty field: still run, straight up the middle
    const mark = _taurusCluster() || { x: canvas.width / 2, y: 0 };
    b.x0 = b.x; b.y0 = b.y;
    // heading locks here, steering mid charge looked like sliding
    const tilt = Math.atan2(mark.x - b.x0, Math.max(1, b.y0 - mark.y));
    const held = Math.max(-TAURUS_BULL_MAX_TILT, Math.min(TAURUS_BULL_MAX_TILT, tilt));
    b.heading = -Math.PI / 2 + held;
    // the run ends with the head just inside the top edge
    const endY = canvas.height * TAURUS_BULL_TOP + b.length / 2;
    b.run = Math.max(TAURUS_BULL_MIN_RUN, (b.y0 - endY) / Math.cos(held));
    _taurusSfx(TAURUS_SFX.charge, b.x, b.y);
}

function _taurusBeginOutro() {
    if (typeof _taurusFxOutro === 'function') _taurusFxOutro();
    // the squad steps back out where the four lights land
    const at = performance.now() + TAURUS_RETURN_MS;
    for (const s of window._yuushaSquad || []) if (s.hp > 0) { s.spawnStart = at; s.scale = 0; }
}

// A short step back, then the lunge. Returns the distance run along the heading.
function _taurusChargeDist(t) {
    const b = _taurus.bull, back = b.length * TAURUS_BULL_STEP_BACK;
    if (t < TAURUS_BULL_WINDUP) return -back * (1 - Math.pow(1 - t / TAURUS_BULL_WINDUP, 2));
    const u = Math.min(1, (t - TAURUS_BULL_WINDUP) / (1 - TAURUS_BULL_WINDUP));
    return -back + (b.run + back) * u * u * (3 - 2 * u);
}

function _taurusRam(e) {
    const b = _taurus.bull;
    b.hits.add(e);
    dealDamage(e, {
        damage: TAURUS_BULL_ATK * player.atk, percentDamage: e.type === 'goliath' ? TAURUS_BULL_HP_GOLIATH : TAURUS_BULL_HP,
        isTrueDamage: true, isPiercing: true, _ignoreEvade: true,
        _statSrc: TAURUS_SRC_BULL, _isYuushaParty: true,
    });
    if (e.type !== 'goliath' && !_isCCImmune(e)) _taurus.knocks.push({ e, dx: Math.cos(b.heading), dy: Math.sin(b.heading), ms: 0 });
    if (typeof _taurusFxRam === 'function') _taurusFxRam(e.x, e.y, b.heading);
    if (b.rammed) return;
    b.rammed = true;
    _taurusSfx(TAURUS_SFX.ram, e.x, e.y);
    if (!window._fxOpts?.reducedMotion) _setShake(TAURUS_SHAKE, TAURUS_SHAKE_MS);
}

// Everything inside the body: foes are rammed once, ordinary enemy bullets are wiped
function _taurusTrample() {
    const b = _taurus.bull, cos = Math.cos(b.angle), sin = Math.sin(b.angle);
    for (const e of enemies) {
        if (!e || !e.type) continue;
        const bullet = e.type.startsWith('enemy_bullet');
        if (bullet ? e.hp <= 0 : b.hits.has(e) || !_taurusFoe(e)) continue;
        const dx = e.x - b.x, dy = e.y - b.y, r = (e.size || 30) / 2;
        if (Math.abs(dx * cos + dy * sin) > b.length / 2 + r || Math.abs(dy * cos - dx * sin) > b.width / 2 + r + TAURUS_BULL_HIT_PAD) continue;
        if (bullet) e.hp = 0;
        else _taurusRam(e);
    }
}

function _taurusUpdateCharge() {
    const b = _taurus.bull, t = Math.min(1, _taurus.phaseMs / TAURUS_CHARGE_MS);
    b.dist = _taurusChargeDist(t);
    // the body swings round to the heading while it steps back
    const turn = 1 - Math.pow(1 - Math.min(1, t / TAURUS_BULL_WINDUP), 2);
    b.angle = -Math.PI / 2 + (b.heading + Math.PI / 2) * turn;
    b.x = b.x0 + Math.cos(b.heading) * b.dist;
    b.y = b.y0 + Math.sin(b.heading) * b.dist;
    _taurusTrample();
}

function _taurusUpdateBull(deltaTime) {
    if (_taurus.phase === 'off') {
        if (_taurusBullDue()) _taurusEnterPhase('gather');
        return;
    }
    _taurus.phaseMs += deltaTime;
    if (_taurus.phase === 'gather') {
        _taurusSeatBull();
        if (_taurus.phaseMs >= TAURUS_GATHER_MS) _taurusEnterPhase('charge');
    } else if (_taurus.phase === 'charge') {
        _taurusUpdateCharge();
        if (_taurus.phaseMs >= TAURUS_CHARGE_MS) _taurusEnterPhase('outro');
    } else if (_taurus.phaseMs >= TAURUS_OUTRO_MS) {
        _taurus.phase = 'off'; _taurus.phaseMs = 0;
        _taurusRestMs = TAURUS_BULL_REST_MS;
    }
}

function _taurusUpdate(deltaTime) {
    if (!_hasBuff('hiep_luc')) return;
    _taurusDrainHurt(deltaTime);
    if (_taurusRestMs > 0) _taurusRestMs -= deltaTime;
    _taurusUpdateChain(deltaTime);
    _taurusUpdateSeal(deltaTime);
    _taurusUpdateArrows(deltaTime);
    _taurusUpdateSlash(deltaTime);
    _taurusUpdateWave(deltaTime);
    _taurusUpdateKnocks(deltaTime);
    _taurusUpdateBull(deltaTime);
    if (typeof _taurusFxUpdate === 'function') _taurusFxUpdate(deltaTime);
}

// Debug console: the meter is full and nothing holds the bull back
function _taurusDebugFill() {
    _taurus.chain = 'off'; _taurus.chainMs = 0;
    _taurus.meter = 1; _taurusRestMs = 0;
}

function _taurusDebugChain() {
    if (_taurus.phase === 'off') _taurusStartChain(true);
}
