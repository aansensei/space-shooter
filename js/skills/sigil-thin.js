// Permanent Riftwyrm companion. Fixed 50k HP powers every art and protects allies.
const THIN_SIZE_MULT = 1;
const THIN_MAX_HP = 50000, THIN_DOMAIN_MULT = 1.18;
const THIN_LINK_SELF_SHARE = 0.10, THIN_LINK_DRAGON_SHARE = 0.90, THIN_LINK_DR = 0.30;
const THIN_COUNTER_THRESH = 0.08, THIN_COUNTER_CD = 1500, THIN_COUNTER_COST = 0.0025;
const THIN_HEAL_NORMAL = 0.0015, THIN_HEAL_ELITE = 0.02, THIN_HEAL_BOSS = 0.045, THIN_HEAL_BOSS_HIT = 0.0025;
const THIN_HEAL_EMPTY = 0.005, THIN_HEAL_CAP = 0.003, THIN_SOUL_MAX = 24;
const THIN_REBIRTH_MS = 12000, THIN_REBIRTH_MIN = 6000, THIN_REBIRTH_KILL = 300;
const THIN_GUARD_COST = 0.15, THIN_GUARD_IMMUNE_MS = 1000, THIN_GUARD_CD_MS = 0;
// Single damage table: [ATK multiplier, target MaxHP fraction], no hidden scale factors.
const THIN_DMG = {
    clawOpen: [16, 0.016],
    clawClose: [21, 0.026],
    breath: [
        [27, 0.034],
        [43, 0.056],
        [64, 0.09]
    ],
    tail: [25, 0.028],
    dive: [25, 0.028],
    rain: [16, 0.018],
    prismTick: [11, 0.014],
    prismBreak: [36, 0.045],
    prismBreakAoE: [21, 0.025],
    ultDash: [21, 0.025],
    ultSlam: [50, 0.07],
    beam: [84, 0.1],
    novaBlast: [52, 0.08],
    novaShard: [4.6, 0.006],
    rend: [1.7, 0.0023],
    counter: [4.6, 0.006],
    goliathMult: 4.0,
    rendGoliathMult: 3.6
};
const THIN_CAP_LEAK = 0.35, THIN_SPLASH_R = 110, THIN_SPLASH_MULT = 0.50;
const THIN_QI_CAP_PER_SEC = 9.0, THIN_QI_PASSIVE = 2.6, THIN_ULT_AUTO_MS = 4000;
const THIN_REND_MS = 2200, THIN_REND_TICK = 400;
const THIN_MIN_SPEED = 140, THIN_MAX_TURN_RAD = 2.65;
const THIN_ARTS = {
    claw: [800, 800, 0.005], breath: [1500, 3800, 0.010], tail: [900, 14500, 0.0065],
    dive: [2000, 15000, 0.0075], rain: [1800, 1500, 0.009], lock: [1700, 15500, 0.009],
    ult: [4000, 0, 0.0375], beam: [4400, 17000, 0.025]
};
const THIN_BREATH = [
    [1500, 350, 1200, 22, 0.010],
    [1600, 350, 1300, 26, 0.0125],
    [2400, 680, 1900, 34, 0.015]
];
// fourth breath: gathers for `charge` ms, then sweeps an arc of `arc` radians with a lance `half` px to each side
const THIN_BEAM = { charge: 2200, sweepEnd: 3800, arc: 1.92, half: 70 };
const THIN_REST_MS = 500;
// the swept fan stays torn open after the lance: foes inside crawl
const THIN_TEAR = { ms: 5000, slow: 0.4 };
const THIN_DASH_START = [300, 850, 1400];
const THIN_ULT_START = [500, 500 + 1400 / 3, 500 + 2800 / 3];
const THIN_ULT_SLAM = 3100, THIN_ULT_MARKS = [733, 1200, 1667, THIN_ULT_SLAM];
const THIN_ULT_STORM = [1900, 2000, 2100, 2200, 2300, 2380, 2460, 2540, 2620];
const THIN_WINDOW_SLOTS = 20, THIN_WINDOW_STEP_MS = 50;
let _thinM = null;
window._thinView = {
    phase: 'off', phaseMs: 0, act: 'idle', actMs: 0, step: 0,
    x: 0, y: 0, z: 0, vx: 160, vy: 0, vz: 0, ax: 0, ay: 0, az: 0,
    dir: 1, faceGoal: 1, size: 265,
    aim: 0, mx: 0, my: 0, px: 0, py: 0, tx: 0, ty: 0,
    chestX: 0, chestY: 0, tailX: 0, tailY: 0, clawLX: 0, clawLY: 0, clawRX: 0, clawRY: 0,
    hp: 1, hpGhost: 1, qi: 0, ultReady: false, ultAutoLeft: 0, primeval: false,
    rebirth: 0, rebirthLeftMs: 0, paths: [], ult: null, area: { x: 0, y: 0, r: 0 },
    headTilt: 0, idleMode: 'patrol3d', effort: 0.40, wingBeat: 0,
    rollSpin: 0, rollSpinRate: 0, forceYaw: null, forcePitch: null, forceRoll: null,
    reflections: [], souls: [], links: [], bonesReady: false, breathCharge: 0,
    divePortal: -1, portalInX: 0, portalInY: 0, portalOutX: 0, portalOutY: 0,
    hitStopMs: 0, recoilX: 0, recoilY: 0,
    lastHitX: 0, lastHitY: 0
};

function _thinMHas() { return typeof _hasBuff === 'function' && _hasBuff('tu_doat_long'); }
function _thinMAlive() { return !!_thinM && (window._thinView.phase === 'spawn' || window._thinView.phase === 'alive'); }
function _thinMColor() { return '#8B5CF6'; }
function _thinMMaxHp() { return THIN_MAX_HP; }
function _thinMSize() { return (canvas.width < 600 ? Math.min(160, canvas.width * 0.42) : 265) * THIN_SIZE_MULT; }
const THIN_SFX_VARIANTS = { claw: 3, wing: 3, hit: 3, shard: 3, idle: 2, purr: 2 };
// shortest time between two plays of the same sound, for events that can fire many times a second
const THIN_SFX_GAP = { hit: 90, shard: 60, rend: 320, cost: 400, soul: 700, link: 400, turn: 1500 };
const _thinSfxLast = {};
function _thinMSfx(name, x, y) {
    if (!window.AudioMgr) return;
    const now = performance.now();
    if (now - (_thinSfxLast[name] || -Infinity) < (THIN_SFX_GAP[name] || 0)) return;
    _thinSfxLast[name] = now;
    const n = THIN_SFX_VARIANTS[name];
    window.AudioMgr.playSfxAt('thin-' + name + (n ? '-' + (1 + Math.floor(Math.random() * n)) : ''), x, y);
}
// The living dragon rumbles as it flies, in combat too, and now and then throws back its head and roars
function _thinMVoice(v) {
    const m = _thinM;
    if (m.roarAt === undefined) { m.roarAt = m.clock + 14000 + Math.random() * 8000; m.purrAt = m.clock + 2500; }
    if (v.act === 'ult') return;
    if (m.clock >= m.roarAt) {
        _thinMSfx('growl', v.x, v.y);
        m.roarAt = m.clock + 22000 + Math.random() * 12000;
        m.purrAt = m.clock + 4500;
        m.idleSfxAt = m.clock + 4500;
    } else if (m.clock >= m.purrAt && v.act !== 'breath') {
        _thinMSfx('purr', v.x, v.y);
        m.purrAt = m.clock + 3600 + Math.random() * 2400;
    }
}
function _thinMEvent(type, x, y, x2, y2) { if (typeof _thinFxEvent === 'function') _thinFxEvent(type, x, y, x2, y2); }
function _thinMLocalStop(ms) {
    const v = window._thinView;
    const dur = Math.max(50, Math.min(90, ms));
    v.hitStopMs = Math.max(v.hitStopMs || 0, dur);
    if (typeof _thinFxHitStop === 'function') _thinFxHitStop(dur);
}

function _thinMRank(e) {
    if (!e || !e.type) return 0;
    const t = e.type;
    if (t === 'goliath' || t === 'dargruel' || t === 'leviathan') return 3;
    if (t === 'egregor' || t === 'raphael' || t === 'marchosias' || t === 'ammit') return 2;
    if (t === 'veilshroud' || t === 'thaelis' || t === 'thaelis_guard' || t === 'uriel') return 1;
    return 0;
}

function _thinMAdvanceWindow(buckets, state, clockMs) {
    const slot = Math.floor(clockMs / THIN_WINDOW_STEP_MS);
    const prev = state.slot;
    if (prev < 0) {
        for (let i = 0; i < THIN_WINDOW_SLOTS; i++) buckets[i] = 0;
        state.slot = slot;
        return;
    }
    const diff = slot - prev;
    if (diff <= 0) return;
    if (diff >= THIN_WINDOW_SLOTS) {
        for (let i = 0; i < THIN_WINDOW_SLOTS; i++) buckets[i] = 0;
    } else {
        for (let i = 1; i <= diff; i++) buckets[(prev + i) % THIN_WINDOW_SLOTS] = 0;
    }
    state.slot = slot;
}

function _thinMWindowSum(buckets) {
    let sum = 0;
    for (let i = 0; i < THIN_WINDOW_SLOTS; i++) sum += buckets[i];
    return sum;
}

function _thinMReset() {
    if (_thinM && _thinM.lock) _thinM.lock._thinLockEnd = 0;
    _thinM = null;
    const v = window._thinView;
    v.phase = 'off'; v.phaseMs = 0; v.act = 'idle'; v.actMs = 0;
    v.hp = 1; v.hpGhost = 1; v.qi = 0; v.ultReady = false; v.ultAutoLeft = 0;
    v.primeval = false; v.rebirth = 0; v.rebirthLeftMs = 0;
    v.paths.length = 0; v.ult = null; v.reflections.length = 0; v.souls.length = 0; v.links.length = 0;
    v.headTilt = 0; v.vx = 160; v.vy = 0; v.vz = 0; v.ax = 0; v.ay = 0; v.az = 0; v.z = 0;
    v.rollSpin = 0; v.rollSpinRate = 0; v.forceYaw = null; v.forcePitch = null; v.forceRoll = null;
    v.bonesReady = false; v.breathCharge = 0; v.hitStopMs = 0; v.recoilX = 0; v.recoilY = 0;
    window._thinReady = false;
    if (typeof _thinFxReset === 'function') _thinFxReset();
}

function _thinMSpawn() {
    const v = window._thinView;
    if (!_thinM) {
        _thinM = {
            clock: 0, qi: 0, health: 1, hpGhost: 1, ghostHold: 0, step: 1, ready: false, readyAt: 0, wantUlt: false,
            cd: {}, rest: 450, hit: 0, reflections: [], targetCache: [], targetsReady: false, updating: false,
            scar: null, scarUntil: 0, scarNext: 0,
            guardImmuneUntil: -Infinity, guardCdUntil: -Infinity, counter: -Infinity,
            healPrev: new WeakMap(), healWin: new Float64Array(THIN_WINDOW_SLOTS), healWinState: { slot: -1 },
            qiWin: new Float64Array(THIN_WINDOW_SLOTS), qiWinState: { slot: -1 },
            souls: [], links: [],
            lock: null, echoes: [], primeUntil: 0, primeLast: -Infinity,
            baseDamage: 0, echoDamage: 0, wingAt: 0,
            rebirthNeed: THIN_REBIRTH_MS,
            artId: 0, bossHealedArtId: -1,
            idleMode: 'patrol3d', idlePrevMode: 'patrol3d', idleBlend: 1, idleTimer: 4800, idleAngle: 0, rollCd: 6500,
            startX: 0, startY: 0, startZ: 0, startVx: 160, startVy: 0, startVz: 0,
            target: null, breathGoal: null, rain: null,
            demoLock: false
        };
    }
    const sx = canvas.width * 0.5, sy = canvas.height * 0.5;
    v.phase = 'spawn'; v.phaseMs = 0; v.act = 'idle'; v.actMs = 0;
    v.hp = 1; v.hpGhost = 1; v.x = sx; v.y = sy; v.z = 0;
    v.chestX = sx; v.chestY = sy; v.mx = sx + 80; v.my = sy - 16; v.tailX = sx - 160; v.tailY = sy;
    v.vx = 175; v.vy = -12; v.vz = 40; v.ax = 0; v.ay = 0; v.az = 0;
    v.dir = 1; v.faceGoal = 1; v.size = _thinMSize(); v.rebirth = 0; v.rebirthLeftMs = 0;
    v.paths.length = 0; v.ult = null; v.headTilt = 0; v.idleMode = 'patrol3d'; v.effort = 0.45;
    v.rollSpin = 0; v.rollSpinRate = 0; v.forceYaw = null; v.forcePitch = null; v.forceRoll = null;
    v.reflections = _thinM.reflections; v.souls = _thinM.souls; v.links = _thinM.links;
    v.bonesReady = false; v.breathCharge = 0; v.divePortal = -1; v.hitStopMs = 0; v.recoilX = 0; v.recoilY = 0;
    _thinM.health = 1; _thinM.hpGhost = 1; _thinM.ghostHold = 0;
    _thinM.rest = 300; _thinM.cd = {}; _thinM.lock = null; _thinM.scar = null; _thinM.echoes.length = 0;
    _thinM.tear = null; if (window._thinView) window._thinView.tear = null;
    _thinM.idleMode = 'patrol3d'; _thinM.idlePrevMode = 'patrol3d'; _thinM.idleBlend = 1;
    _thinM.idleTimer = 4800; _thinM.demoLock = false;
    _thinM.souls.length = 0; _thinM.links.length = 0;
    if (typeof _thinFxInit === 'function') _thinFxInit();
    if (typeof _thinFxOnSpawn === 'function') _thinFxOnSpawn(sx, sy);
    // the sigil can be granted while the battle is still held (starting station, picker), so the call waits for the first live frame
    _thinM.spawnCry = true;
}

function _thinMCharge(n, bypassCap) {
    if (!_thinM) return;
    const m = _thinM, v = window._thinView;
    let add = n;
    if (add > 0 && !bypassCap) {
        _thinMAdvanceWindow(m.qiWin, m.qiWinState, m.clock);
        const used = _thinMWindowSum(m.qiWin);
        const room = Math.max(0, THIN_QI_CAP_PER_SEC - used);
        add = Math.min(add, room);
        m.qiWin[m.qiWinState.slot % THIN_WINDOW_SLOTS] += add;
    }
    if (add !== 0) m.qi = Math.max(0, Math.min(100, m.qi + add));
    v.qi = m.qi / 100;
    if (m.qi >= 100 && !m.ready) {
        m.ready = true;
        m.readyAt = m.clock;
        _thinMSfx('qi-ready', player.x, player.y);
        _thinMEvent('qiReady', v.chestX || v.x, v.chestY || v.y);
    }
    const readyAlive = m.ready && v.phase === 'alive';
    v.ultReady = window._thinReady = readyAlive;
    v.ultAutoLeft = readyAlive ? Math.max(0, THIN_ULT_AUTO_MS - (m.clock - m.readyAt)) : 0;
}

function _thinMBurn(n) {
    if (!_thinM || n <= 0) return;
    const m = _thinM, v = window._thinView;
    const a = Math.min(n, m.health);
    m.health = Math.max(0, m.health - n);
    if (a > 0) m.ghostHold = 260;
    v.hp = m.health;
    _thinMCharge(a * 60);
    _thinMEvent('cost', v.chestX || v.x, v.chestY || v.y);
    _thinMSfx('cost', v.x, v.y);
}

function _thinMHeal(n) {
    if (!_thinMAlive() || _thinM.health <= 0 || n <= 0) return 0;
    const m = _thinM;
    _thinMAdvanceWindow(m.healWin, m.healWinState, m.clock);
    const used = _thinMWindowSum(m.healWin);
    const room = Math.max(0, THIN_HEAL_CAP - used);
    const gain = Math.min(n, room, 1 - m.health);
    if (gain > 0) {
        m.healWin[m.healWinState.slot % THIN_WINDOW_SLOTS] += gain;
        m.health = Math.min(1, m.health + gain);
        window._thinView.hp = m.health;
        if (m.health > m.hpGhost) m.hpGhost = m.health;
    }
    return gain;
}

function _thinMSpawnSoul(x, y, amount, tier) {
    const m = _thinM;
    if (!m || !_thinMAlive() || amount <= 0) return;
    const souls = m.souls;
    if (souls.length >= THIN_SOUL_MAX) {
        let best = souls[0], bestD = Infinity;
        for (let i = 0; i < souls.length; i++) {
            const s = souls[i], d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
            if (d < bestD) { bestD = d; best = s; }
        }
        best.amount += amount;
        if (tier > best.tier) best.tier = tier;
        best.scale = Math.min(2.3, best.scale + 0.16);
        return;
    }
    const tx = window._thinView.chestX || window._thinView.x, ty = window._thinView.chestY || window._thinView.y;
    const ang = Math.atan2(y - ty, x - tx);
    const side = (souls.length % 2 === 0 ? 1 : -1) * (0.65 + (souls.length % 3) * 0.25);
    souls.push({
        x, y, sx: x, sy: y,
        cx: x + Math.cos(ang + side) * 70, cy: y + Math.sin(ang + side) * 70,
        age: 0, life: 420 + (tier * 90) + ((souls.length % 4) * 35),
        amount, tier, scale: tier === 3 ? 1.7 : (tier === 2 ? 1.25 : 0.85)
    });
}

function _thinMUpdateSouls(dt) {
    const m = _thinM, v = window._thinView;
    const souls = m.souls;
    if (!souls.length) return;
    const tx = v.chestX || v.x, ty = v.chestY || v.y;
    for (let i = souls.length - 1; i >= 0; i--) {
        const s = souls[i];
        s.age += dt;
        const u = Math.min(1, s.age / s.life);
        const e = u * u * (3 - 2 * u), inv = 1 - e;
        s.x = inv * inv * s.sx + 2 * inv * e * s.cx + e * e * tx;
        s.y = inv * inv * s.sy + 2 * inv * e * s.cy + e * e * ty;
        if (u >= 1) {
            _thinMHeal(s.amount);
            _thinMEvent('soulHit', tx, ty);
            _thinMSfx('soul', tx, ty);
            souls.splice(i, 1);
        }
    }
}

function _thinMAddLink(x, y) {
    const m = _thinM, v = window._thinView;
    if (!m) return;
    const links = m.links;
    if (links.length >= 6) links.shift();
    links.push({ x, y, tx: v.chestX || v.x, ty: v.chestY || v.y, age: 0, life: 200 });
}

function _thinMUpdateLinks(dt) {
    const m = _thinM, v = window._thinView;
    const links = m.links;
    if (!links.length) return;
    const tx = v.chestX || v.x, ty = v.chestY || v.y;
    for (let i = links.length - 1; i >= 0; i--) {
        const l = links[i];
        l.age += dt; l.tx = tx; l.ty = ty;
        if (l.age >= l.life) links.splice(i, 1);
    }
}

function _thinMOnKill(e) {
    if (!_thinM || !e || !e.type || e.type.startsWith('enemy_bullet')) return;
    _thinMCharge(1);
    if (window._thinView.phase === 'rebirth') {
        _thinM.rebirthNeed = Math.max(THIN_REBIRTH_MIN, _thinM.rebirthNeed - THIN_REBIRTH_KILL);
        return;
    }
    const rank = _thinMRank(e);
    const tier = rank === 3 ? 3 : (rank === 2 ? 2 : 1);
    let healAmt = rank === 3 ? THIN_HEAL_BOSS : (rank === 2 ? THIN_HEAL_ELITE : THIN_HEAL_NORMAL);
    if (String(e._lastDamageSrc || '').startsWith('Sigil: Riftwyrm ')) healAmt *= 2;
    _thinMSpawnSoul(e.x, e.y, healAmt, tier);
}

function _thinMOnLifeLost() { _thinMCharge(25); }

function _thinMTargets() {
    const m = _thinM;
    if (m && m.updating && m.targetsReady) return m.targetCache;
    const a = m && m.updating ? m.targetCache : [];
    a.length = 0;
    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.hp > 0 && !e._markedForDeath && _isEnemyTargetable(e)) a.push(e);
    }
    if (m && m.updating) m.targetsReady = true;
    return a;
}

function _thinMNear(x, y, targets) {
    const list = targets || _thinMTargets();
    let best = null, d = Infinity;
    for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.hp <= 0 || e._markedForDeath) continue;
        const r = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
        if (r < d) { best = e; d = r; }
    }
    return best;
}

function _thinMDensest(foes, radius) {
    if (!foes.length) return null;
    const r2 = radius * radius;
    let best = foes[0], bestCount = -1, bestHp = -1;
    for (let i = 0; i < foes.length; i++) {
        const a = foes[i];
        let count = 0;
        for (let j = 0; j < foes.length; j++) {
            const b = foes[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            if (dx * dx + dy * dy <= r2) count++;
        }
        if (count > bestCount || (count === bestCount && a.hp > bestHp)) {
            best = a; bestCount = count; bestHp = a.hp;
        }
    }
    return best;
}

function _thinMClusterCenter(foes, anchor, radius) {
    if (!anchor) return null;
    const r2 = radius * radius;
    let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < foes.length; i++) {
        const f = foes[i];
        const dx = f.x - anchor.x, dy = f.y - anchor.y;
        if (dx * dx + dy * dy <= r2) { sx += f.x; sy += f.y; n++; }
    }
    return n ? { x: sx / n, y: sy / n } : { x: anchor.x, y: anchor.y };
}

// Blood rage: the less health the dragon has, the harder it hits, up to half again at a tenth of its health
function _thinMRage() { return _thinM ? 1 + 0.5 * Math.min(1, Math.max(0, 1 - _thinM.health) / 0.9) : 1; }

// The wounded dragon also reaches further, up to 15% at the same point rage peaks
function _thinMReach() { return _thinM ? 1 + 0.15 * Math.min(1, Math.max(0, 1 - _thinM.health) / 0.9) : 1; }

// All dragon hits are piercing and leak 35% past HP caps (max 2x base cap).
// Single-target hits with splash=true deal 50% AoE damage inside 110px without double-hitting or recursing.
function _thinMDamage(e, atk, pct, name, echo, isTrue, splash) {
    if (!e || e.hp <= 0 || e._markedForDeath || !_isEnemyTargetable(e)) return 0;
    const before = e.hp + (e.shield || 0);
    const boss = e.type === 'goliath' ? (name === 'Rend' ? THIN_DMG.rendGoliathMult : THIN_DMG.goliathMult) : 1;
    // the death blast always lands at zero health, so rage leaves it alone
    const rage = name === 'Supernova' ? 1 : _thinMRage();
    dealDamage(e, {
        damage: atk * player.atk * boss * rage,
        percentDamage: pct * boss * rage,
        isPiercing: true,
        isTrueDamage: !!isTrue,
        _capLeak: THIN_CAP_LEAK,
        _noBase60: true, _noHitSfx: true, _statSrc: 'Sigil: Riftwyrm ' + name
    });
    const loss = Math.max(0, before - Math.max(0, e.hp) - (e.shield || 0));
    if (echo) _thinM.echoDamage += loss; else _thinM.baseDamage += loss;
    if (loss > 0) {
        if (!echo && typeof _thinFxArtContact === 'function') _thinFxArtContact(e, name, _thinM.artId, _thinM.hit - 1);
        _thinMEvent('hit', e.x, e.y);
        _thinMSfx('hit', e.x, e.y);
        const rank = _thinMRank(e);
        if (rank === 3 && !echo && name !== 'Rend' && _thinM.bossHealedArtId !== _thinM.artId) {
            _thinM.bossHealedArtId = _thinM.artId;
            _thinMSpawnSoul(e.x, e.y, THIN_HEAL_BOSS_HIT, 2);
        }
        if (e.type === 'goliath' && name !== 'Rend' && !echo) {
            if (_thinM.scar !== e || _thinM.clock >= _thinM.scarUntil) _thinM.scarNext = _thinM.clock + THIN_REND_TICK;
            _thinM.scar = e;
            _thinM.scarUntil = _thinM.clock + THIN_REND_MS;
        }
    }
    if (splash) {
        const r2 = THIN_SPLASH_R * THIN_SPLASH_R, sx = e.x, sy = e.y;
        const foes = _thinMTargets();
        for (let i = 0; i < foes.length; i++) {
            const q = foes[i];
            if (q === e || q.hp <= 0 || q._markedForDeath) continue;
            if ((q.x - sx) * (q.x - sx) + (q.y - sy) * (q.y - sy) <= r2 * _thinMReach() ** 2) {
                _thinMDamage(q, atk * THIN_SPLASH_MULT, pct * THIN_SPLASH_MULT, name, echo, isTrue, false);
            }
        }
    }
    return loss;
}

function _thinMUpdateRend() {
    const m = _thinM, e = m.scar;
    if (!e) return;
    if (e.hp <= 0 || e._markedForDeath || !enemies.includes(e) || m.clock >= m.scarUntil) { m.scar = null; return; }
    while (m.clock >= m.scarNext && m.scarNext < m.scarUntil && e.hp > 0) {
        m.scarNext += THIN_REND_TICK;
        _thinMDamage(e, THIN_DMG.rend[0], THIN_DMG.rend[1], 'Rend', false, false, true);
        _thinMEvent('rend', e.x, e.y);
        _thinMSfx('rend', e.x, e.y);
    }
}

function _thinMLine(e, p, r) {
    const dx = p.x2 - p.x1, dy = p.y2 - p.y1;
    const u = Math.max(0, Math.min(1, ((e.x - p.x1) * dx + (e.y - p.y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(e.x - p.x1 - dx * u, e.y - p.y1 - dy * u) <= r + (e.size || 0) * 0.5;
}

function _thinMPush(e, x, y, n) {
    if (_isCCImmune(e)) return;
    const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
    e.x = Math.max(0, Math.min(canvas.width, e.x + dx / d * n));
    e.y = Math.max(0, Math.min(canvas.height, e.y + dy / d * n));
}

function _thinMClear(x, y, r, reflect) {
    const m = _thinM, r2 = r * r;
    for (let i = 0; i < enemies.length; i++) {
        const b = enemies[i];
        if (b.type !== 'enemy_bullet' || b.hp <= 0 || (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) > r2) continue;
        b.hp = 0;
        if (reflect && m && m.reflections.length < 48) {
            const target = b.ownerRef && b.ownerRef.hp > 0 && _isEnemyTargetable(b.ownerRef) ? b.ownerRef : null;
            m.reflections.push({
                x: b.x, y: b.y, px: b.x, py: b.y,
                target: target || _thinMNear(b.x, b.y), age: 0,
                speed: Math.max(700, Math.min(1900, Math.hypot(b.vx || 0, b.vy || 0) * 90))
            });
        }
    }
}

function _thinMClearLine(p, r) {
    for (let i = 0; i < enemies.length; i++) {
        const b = enemies[i];
        if (b.type === 'enemy_bullet' && b.hp > 0 && _thinMLine(b, p, r)) b.hp = 0;
    }
}

function _thinMClearTest(test) {
    for (let i = 0; i < enemies.length; i++) {
        const b = enemies[i];
        if (b.type === 'enemy_bullet' && b.hp > 0 && test(b)) b.hp = 0;
    }
}

function _thinMUpdateReflections(dt) {
    const a = _thinM.reflections;
    for (let i = a.length - 1; i >= 0; i--) {
        const p = a[i]; p.age += dt;
        const e = p.target;
        if (!e || e.hp <= 0 || e._markedForDeath || !enemies.includes(e)) {
            p.target = _thinMNear(p.x, p.y);
            if (!p.target || p.age > 1700) { a.splice(i, 1); continue; }
        }
        const t = p.target, dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy) || 1, travel = p.speed * dt / 1000;
        if (d <= travel + Math.max(8, (t.size || 0) * 0.25)) {
            _thinMDamage(t, THIN_DMG.counter[0], THIN_DMG.counter[1], 'Counter', false, false, true);
            _thinMEvent('hit', t.x, t.y);
            _thinMSfx('hit', t.x, t.y);
            a.splice(i, 1);
            continue;
        }
        p.px = p.x; p.py = p.y;
        p.x += dx / d * travel; p.y += dy / d * travel;
        if (p.age > 1700) a.splice(i, 1);
    }
}

function _thinMCounter(x, y, source) {
    if (!_thinMAlive() || _thinM.clock - _thinM.counter < THIN_COUNTER_CD) return;
    _thinM.counter = _thinM.clock;
    _thinMBurn(THIN_COUNTER_COST);
    const attack = (source && source._capSource) || source;
    const b = attack && (attack.ownerRef || attack.attacker || attack.enemy || attack);
    const normalBullet = attack && attack.type === 'enemy_bullet' && attack.hp > 0;
    if (!normalBullet && b && _isEnemyTargetable(b) && enemies.includes(b)) _thinMDamage(b, THIN_DMG.counter[0], THIN_DMG.counter[1], 'Counter', false, false, true);
    _thinMClear(x, y, 140 * _thinMReach(), true);
    _thinMEvent('counter', x, y, b ? b.x : window._thinView.x, b ? b.y : window._thinView.y);
    _thinMSfx('counter', x, y);
}

function _thinMLink(unit, damage, source) {
    if (!_thinMAlive() || _thinM.health <= 0 || !unit || !sentinels.includes(unit) || unit.hp <= 0 || damage <= 0) return damage;
    if (damage > (unit.maxHp || 100) * THIN_COUNTER_THRESH) _thinMCounter(unit.x, unit.y, source);
    const maxHp = THIN_MAX_HP;
    const selfPart = damage * THIN_LINK_SELF_SHARE;
    const share = damage * THIN_LINK_DRAGON_SHARE;
    const drMult = 1 - THIN_LINK_DR;
    const neededFrac = (share * drMult) / maxHp;
    let dragonLossFrac = 0, overflow = 0;
    if (_thinM.health >= neededFrac) {
        dragonLossFrac = neededFrac;
    } else {
        dragonLossFrac = _thinM.health;
        const absorbedShare = (dragonLossFrac * maxHp) / drMult;
        overflow = Math.max(0, share - absorbedShare);
    }
    _thinMBurn(dragonLossFrac);
    _thinMAddLink(unit.x, unit.y);
    _thinMSfx('link', unit.x, unit.y);
    _thinMEvent('link', unit.x, unit.y, window._thinView.chestX || window._thinView.x, window._thinView.chestY || window._thinView.y);
    return selfPart + overflow;
}

function _thinMGuard(source) {
    if (!_thinM) return false;
    if (_thinM.clock < _thinM.guardImmuneUntil) return true;
    if (!_thinMAlive() || _thinM.health <= 0) return false;
    _thinM.guardImmuneUntil = _thinM.clock + THIN_GUARD_IMMUNE_MS;
    _thinMBurn(THIN_GUARD_COST);
    _thinMCounter(player.x, player.y, source);
    _thinMSfx('save', player.x, player.y);
    _thinMEvent('save', player.x, player.y, source && Number.isFinite(source.x) ? source.x : player.x, source && Number.isFinite(source.y) ? source.y : player.y);
    _thinMLocalStop(60);
    return true;
}

function _thinMDomain(e) { return _thinMAlive() && e.type !== 'goliath' ? THIN_DOMAIN_MULT : 1; }
function _thinMPath(x1, y1, x2, y2) { return { x1, y1, x2, y2 }; }

function _thinMStart(act, step, force) {
    step = step || 0;
    if (!_thinM || window._thinView.phase !== 'alive') return false;
    const v = window._thinView, m = _thinM, foes = _thinMTargets(), target = _thinMNear(v.x, v.y, foes);
    if (!force && !target) return false;
    if (act === 'breath' && (step < 1 || step > 3)) step = (m.step >= 1 && m.step <= 3) ? m.step : 1;
    const W = canvas.width, H = canvas.height, tx = target ? target.x : W * 0.68, ty = target ? target.y : H * 0.30;
    v.act = act; v.actMs = 0; v.step = step; v.headTilt = 0; v.breathCharge = 0; v.divePortal = -1;
    v.forceYaw = null; v.forcePitch = null; v.forceRoll = null;
    m.startX = v.x; m.startY = v.y; m.startZ = v.z;
    m.startVx = v.vx; m.startVy = v.vy; m.startVz = v.vz;
    v.tx = tx; v.ty = ty; v.paths.length = 0;
    // fixed for the whole cast, so the shape on screen and the hit area agree
    v.reach = _thinMReach();
    v.area.x = tx; v.area.y = ty; v.area.r = 90;
    m.hit = 0; m.lock = null; m.cd[act] = m.clock + THIN_ARTS[act][1];
    m.target = target; m.artId++;
    const scale = v.size / 265;
    v.faceGoal = tx >= v.x ? 1 : -1;
    if (!v.bonesReady) {
        v.mx = v.x + 100 * v.dir * scale; v.my = v.y - 24 * scale;
        v.chestX = v.x + 14 * v.dir * scale; v.chestY = v.y;
        v.tailX = v.x - 160 * v.dir * scale; v.tailY = v.y;
    }
    v.aim = Math.atan2(ty - v.my, tx - v.mx);
    if (act === 'beam') {
        const dense = foes.find(e => _thinMRank(e) >= 3) || _thinMDensest(foes, 260) || target, cx = dense ? dense.x : tx, cy = dense ? dense.y : ty;
        const onRight = cx >= W * 0.5;
        const side = W < H ? 0.29 : 0.22;
        m.beamGoal = { x: W * (onRight ? side : 1 - side), y: H * 0.29 };
        // the fan stays ahead of the head so the lance never leaves backwards, and follows the mark while charging
        const mid = onRight ? THIN_BEAM.arc / 2 - 0.2 : Math.PI - THIN_BEAM.arc / 2 + 0.2;
        m.beamMark = dense;
        // the thick pack picks the side, and every second cast sweeps the other way round
        m.beamDir = -m.beamDir || 1;
        m.beamHit = new Set();
        v.beam = { stage: 'charge', charge: 0, sweep: 0, from: mid - m.beamDir * THIN_BEAM.arc / 2, to: mid + m.beamDir * THIN_BEAM.arc / 2, half: THIN_BEAM.half, length: Math.hypot(W, H) };
        v.beam.half *= v.reach;
        v.aim = v.beam.from; v.faceGoal = onRight ? 1 : -1; v.tx = cx; v.ty = cy;
    }
    if (act === 'breath') {
        const reach = 140 * scale;
        const halfRad = THIN_BREATH[step - 1][3] * v.reach * Math.PI / 180;
        const candidates = foes.filter(e => Math.abs(e.x - v.x) > reach + 40);
        const pool = candidates.length ? candidates : foes;
        let chosen = target, bestCount = -1, bestScore = -1;
        const edgePad = W < 600 ? W * 0.16 : W * 0.12;
        for (let i = 0; i < pool.length; i++) {
            const c = pool[i];
            const sign = c.x >= v.x ? 1 : -1;
            const gx = Math.max(edgePad, Math.min(W - edgePad, c.x - sign * (reach + 135)));
            const gy = Math.max(H * 0.22, Math.min(H * 0.60, c.y + 30 * scale));
            const aim = Math.atan2(c.y - gy, c.x - gx);
            let cnt = 0, hpSum = 0;
            for (let j = 0; j < foes.length; j++) {
                const f = foes[j];
                const a = Math.atan2(Math.sin(Math.atan2(f.y - gy, f.x - gx) - aim), Math.cos(Math.atan2(f.y - gy, f.x - gx) - aim));
                if (Math.abs(a) <= halfRad) { cnt++; hpSum += f.hp; }
            }
            if (cnt > bestCount || (cnt === bestCount && hpSum > bestScore)) {
                chosen = c; bestCount = cnt; bestScore = hpSum;
            }
        }
        const bx = chosen ? chosen.x : tx, by = chosen ? chosen.y : ty;
        const sign = bx >= v.x ? 1 : -1;
        const goalX = Math.max(edgePad, Math.min(W - edgePad, bx - sign * (reach + 135)));
        const goalY = Math.max(H * 0.22, Math.min(H * 0.60, by + 30 * scale));
        m.breathGoal = { x: goalX, y: goalY, tx: bx, ty: by, sign, target: chosen };
        v.faceGoal = sign; v.tx = bx; v.ty = by;
    }
    if (act === 'claw') {
        const dense = _thinMDensest(foes, 220) || target;
        const center = _thinMClusterCenter(foes, dense, 220) || { x: tx, y: ty };
        const anchor = _thinMNear(center.x, center.y, foes) || dense;
        const cx = anchor ? anchor.x : center.x, cy = anchor ? anchor.y : center.y;
        v.tx = cx; v.ty = cy; v.area.x = cx; v.area.y = cy;
        v.faceGoal = cx >= v.x ? 1 : -1;
        m.target = anchor;
        const len = Math.min(520, W * 0.85) * v.reach, gap = 48 * v.reach;
        let bestAng = Math.atan2(cy - v.y, cx - v.x), bestHits = -1;
        for (let s = 0; s < 8; s++) {
            const ang = s * Math.PI / 8, dx = Math.cos(ang), dy = Math.sin(ang);
            let hits = 0;
            for (let f = 0; f < foes.length; f++) {
                const e = foes[f];
                for (let i = -1; i <= 1; i++) {
                    const p = {
                        x1: cx - dx * len / 2 - dy * i * gap, y1: cy - dy * len / 2 + dx * i * gap,
                        x2: cx + dx * len / 2 - dy * i * gap, y2: cy + dy * len / 2 + dx * i * gap
                    };
                    if (_thinMLine(e, p, gap)) { hits++; break; }
                }
            }
            if (hits > bestHits) { bestHits = hits; bestAng = ang; }
        }
        const dx = Math.cos(bestAng), dy = Math.sin(bestAng);
        for (let i = -1; i <= 1; i++) {
            v.paths.push(_thinMPath(
                cx - dx * len / 2 - dy * i * gap, cy - dy * len / 2 + dx * i * gap,
                cx + dx * len / 2 - dy * i * gap, cy + dy * len / 2 + dx * i * gap
            ));
        }
    }
    if (act === 'tail') {
        v.area.x = v.x; v.area.y = v.y; v.area.r = 260 * v.reach;
        m.target = _thinMDensest(foes, 260) || target;
    }
    if (act === 'dive' || act === 'ult') {
        const ranked = foes.map(f => {
            let cnt = 0;
            for (let j = 0; j < foes.length; j++) {
                if (Math.abs(foes[j].y - f.y) <= 95) cnt++;
            }
            return { f, cnt };
        }).sort((a, b) => b.cnt - a.cnt || b.f.hp - a.f.hp);
        for (let i = 0; i < 3; i++) {
            const t = ranked.length ? ranked[i % ranked.length].f : { x: W * 0.5, y: H * (0.24 + i * 0.14) };
            const a = i % 2 === 0 ? 1 : -1;
            const margin = W < 600 ? 0.12 : 0.08;
            // Limit slope rather than each endpoint so the line still crosses its target.
            const left = Math.min(W * margin, t.x), right = Math.max(W * (1 - margin), t.x);
            const x1 = a === 1 ? left : right, x2 = a === 1 ? right : left;
            const lo = Math.min(H * 0.14, t.y), hi = Math.max(H * 0.70, t.y);
            let k = i % 2 ? -0.22 : 0.22, factor = 1;
            for (const x of [x1, x2]) {
                const dy = (x - t.x) * k;
                if (dy > 0) factor = Math.min(factor, (hi - t.y) / dy);
                else if (dy < 0) factor = Math.min(factor, (lo - t.y) / dy);
            }
            k *= Math.max(0, factor);
            const p = _thinMPath(x1, t.y + (x1 - t.x) * k, x2, t.y + (x2 - t.x) * k);
            p.targetX = t.x; p.targetY = t.y;
            v.paths.push(p);
        }
    }
    if (act === 'ult') v.ult = _thinMUltInit(foes, W, H);
    else v.ult = null;
    if (act === 'lock') {
        let best = target;
        for (let i = 0; i < foes.length; i++) if (!best || foes[i].hp > best.hp) best = foes[i];
        m.target = best;
        if (best) { v.area.x = best.x; v.area.y = best.y; v.area.r = 86 * v.reach; }
    }
    if (act === 'rain') {
        m.rain = [];
        const scored = foes.map(f => {
            let cnt = 0;
            for (let j = 0; j < foes.length; j++) {
                const o = foes[j];
                const dx = o.x - f.x, dy = o.y - f.y;
                if (dx * dx + dy * dy <= 100 * 100) cnt++;
            }
            return { f, cnt };
        }).sort((a, b) => b.cnt - a.cnt || b.f.hp - a.f.hp);
        const pickPool = scored;
        for (let i = 0; i < 14; i++) {
            const pick = pickPool.length ? pickPool[i % pickPool.length].f : null;
            const rx = pick ? pick.x : W * (0.14 + 0.72 * Math.random());
            const ry = pick ? pick.y : H * 0.36;
            m.rain.push({ x: rx, y: ry, target: pick });
            v.paths.push(_thinMPath(
                Math.max(18, Math.min(W - 18, rx + (i % 2 ? 1 : -1) * Math.min(95, W * 0.22))),
                Math.max(12, ry - 250), rx, ry
            ));
        }
    }
    if (act === 'breath') {
        if (step === 3 && m.clock - m.primeLast >= 20000 && typeof primevalEnergy !== 'undefined' && primevalEnergy >= 50) {
            primevalEnergy -= 15; m.primeUntil = m.clock + 6000; m.primeLast = m.clock;
        }
        m.step = step % 3 + 1;
    }
    _thinMBurn(act === 'breath' ? THIN_BREATH[step - 1][4] : THIN_ARTS[act][2]);
    if (act !== 'dive') _thinMSfx(act === 'breath' ? 'breath-' + step : act, v.x, v.y);
    return true;
}

function _thinMRelease() {
    if (!_thinM || !window._thinReady || player._silenced || gamePaused || window._sigilPicker || window._kanadeCutscene) return false;
    if (window._thinView.act !== 'idle') { _thinM.wantUlt = true; return true; }
    if (!_thinMStart('ult', 0, true)) return false;
    _thinM.ready = false; _thinM.wantUlt = false; _thinM.qi = 0;
    _thinMCharge(0, true);
    return true;
}

function _thinMArtHits(test, atk, pct, name, echo, isTrue) {
    let hit = false;
    const foes = _thinMTargets();
    for (let i = 0; i < foes.length; i++) {
        const e = foes[i];
        if (e.hp > 0 && !e._markedForDeath && test(e) && _thinMDamage(e, atk, pct, name, false, isTrue, false) > 0) hit = true;
    }
    if (echo && window._thinView.primeval && hit) {
        _thinM.echoes.push({ at: _thinM.clock + 350, test, atk: atk * 0.25, pct: pct * 0.25, isTrue: !!isTrue });
    }
}

function _thinMBreathTest(mx, my, aim, half) {
    return e => {
        const dx = e.x - mx, dy = e.y - my;
        const a = Math.atan2(Math.sin(Math.atan2(dy, dx) - aim), Math.cos(Math.atan2(dy, dx) - aim));
        return Math.abs(a) <= half;
    };
}

// everything the lance passed over between two angles, widened by its thickness and the target's size
// The fan starts just above level and tips higher when the mark is above the mouth, so a boss up top is not swept under
function _thinMBeamLift(v) {
    const m = _thinM, b = v.beam, mark = m.beamMark;
    if (!mark || mark.hp <= 0) return;
    const onRight = v.faceGoal > 0, ahead = Math.max(1, (mark.x - v.mx) * v.faceGoal);
    const top = Math.max(-0.95, Math.min(-0.2, Math.atan2(mark.y - v.my, ahead) - 0.1));
    const mid = onRight ? top + THIN_BEAM.arc / 2 : Math.PI - top - THIN_BEAM.arc / 2;
    b.from = mid - m.beamDir * THIN_BEAM.arc / 2; b.to = mid + m.beamDir * THIN_BEAM.arc / 2;
}

function _thinMSweepTest(mx, my, a0, a1, half) {
    const mid = (a0 + a1) / 2, span = Math.abs(a1 - a0) / 2;
    return e => {
        const dx = e.x - mx, dy = e.y - my, at = Math.atan2(dy, dx) - mid;
        return Math.abs(Math.atan2(Math.sin(at), Math.cos(at))) <= span + Math.atan2(half + (e.size || 0) * 0.4, Math.hypot(dx, dy) || 1);
    };
}

function _thinMTearSlow(v) {
    const m = _thinM, tear = m.tear;
    if (!tear) return;
    tear.left = tear.until - m.clock;
    if (tear.left <= 0) { m.tear = v.tear = null; return; }
    const inside = _thinMSweepTest(tear.x, tear.y, tear.from, tear.to, 0);
    const now = performance.now(), factor = 1 / (1 - THIN_TEAR.slow), foes = _thinMTargets();
    for (let i = 0; i < foes.length; i++) {
        const e = foes[i];
        if (_isCCImmune(e) || !inside(e)) continue;
        // refreshed every frame, so a foe that leaves the tear speeds up again at once
        e._slowFactor = now < (e._slowEnd || 0) ? Math.max(e._slowFactor || 1, factor) : factor;
        e._slowEnd = Math.max(e._slowEnd || 0, now + 150);
    }
}

function _thinMNova() {
    const v = window._thinView;
    v.phase = 'nova'; v.phaseMs = 0; v.act = 'idle'; v.actMs = 0; v.beam = null;
    v.hp = 0; v.hpGhost = 0; v.ultReady = false; v.ultAutoLeft = 0;
    _thinM.hit = 0; _thinM.lock = null; _thinM.souls.length = 0;
    window._thinReady = false;
    _thinMSfx('nova', v.x, v.y);
    _thinMSfx('death', v.x, v.y);
}

// Smooth curved steering with frame-rate independent damping and banking turn radius.
function _thinMSteer3D(v, tx, ty, tz, dt, targetSpd, accel, softClamp) {
    const sec = Math.min(0.05, dt / 1000);
    if (sec <= 0) return;
    const dx = tx - v.x, dy = ty - v.y, dz = tz - v.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    const dirX = dx / d, dirY = dy / d, dirZ = dz / d;

    const curSpd = Math.hypot(v.vx, v.vy, v.vz) || 1;
    const cx = v.vx / curSpd, cy = v.vy / curSpd, cz = v.vz / curSpd;

    // Limit turn rate smoothly with exponential damping so arcs feel identical at 30, 60 and 144fps.
    const dot = Math.max(-1, Math.min(1, cx * dirX + cy * dirY + cz * dirZ));
    const ang = Math.acos(dot);
    const maxStep = THIN_MAX_TURN_RAD * sec;
    let nx, ny, nz;
    if (ang > 0.001) {
        const damp = 1 - Math.exp(-5.2 * sec);
        const t = Math.min(1, Math.min(maxStep / ang, damp));
        nx = cx + (dirX - cx) * t;
        ny = cy + (dirY - cy) * t;
        nz = cz + (dirZ - cz) * t;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;
    } else {
        nx = dirX; ny = dirY; nz = dirZ;
    }
    const desiredSpd = Math.max(THIN_MIN_SPEED, Math.min(targetSpd, targetSpd * (0.50 + 0.50 * Math.min(1, d / 200))));
    const spdBlend = 1 - Math.exp(-(accel / Math.max(120, targetSpd)) * 2.2 * sec);
    const nextSpd = curSpd + Math.max(-accel * sec, Math.min(accel * sec, (desiredSpd - curSpd) * spdBlend));
    const nvx = nx * nextSpd, nvy = ny * nextSpd, nvz = nz * nextSpd;
    v.ax = (nvx - v.vx) / sec; v.ay = (nvy - v.vy) / sec; v.az = (nvz - v.vz) / sec;
    v.vx = nvx; v.vy = nvy; v.vz = nvz;

    const W = canvas.width, H = canvas.height;
    v.x += v.vx * sec; v.y += v.vy * sec; v.z = Math.max(-180, Math.min(180, v.z + v.vz * sec));
    if (softClamp) {
        const padX = W < H ? W * 0.27 : W * 0.16;
        const minY = H * 0.14, maxY = H * 0.44;
        if (v.x < padX) { v.x = padX; if (v.vx < 0) v.vx *= 0.2; }
        if (v.x > W - padX) { v.x = W - padX; if (v.vx > 0) v.vx *= 0.2; }
        if (v.y < minY) { v.y = minY; if (v.vy < 0) v.vy *= 0.2; }
        if (v.y > maxY) { v.y = maxY; if (v.vy > 0) v.vy *= 0.2; }
    }
}


function _thinMUltPriority(a, b) {
    return _thinMRank(b) - _thinMRank(a) || (b.maxHp || b.hp) - (a.maxHp || a.hp) || b.hp - a.hp;
}
function _thinMUltPrimary(foes) {
    let best = null;
    for (let i = 0; i < foes.length; i++) {
        const e = foes[i];
        if (e.hp > 0 && !e._markedForDeath && _thinMRank(e) >= 3 && (!best || _thinMUltPriority(e, best) < 0)) best = e;
    }
    return best || _thinMDensest(foes, 200);
}
function _thinMUltInit(foes, W, H) {
    const main = _thinMUltPrimary(foes);
    return { main, x: main ? main.x : W * 0.5, y: main ? main.y : H * 0.5, cuts: [], locks: [],
        hits: [], next: 0, cursor: 0, slam: false, hush: false, mainSize: main?.size || 40 };
}
function _thinMUltLock(u, target, at) {
    if (!target || u.locks.some(l => l.target === target)) return;
    u.locks.push({ target, at, size: target.size || 40 });
}
function _thinMUltFollow(u, foes, W, H, choose) {
    if (!foes.length) u.main = null;
    else if (choose || !u.main || u.main.hp <= 0 || u.main._markedForDeath || !foes.includes(u.main)) u.main = _thinMUltPrimary(foes);
    u.x = u.main ? u.main.x : W * 0.5;
    u.y = u.main ? u.main.y : H * 0.5;
    u.mainSize = u.main?.size || 40;
}
function _thinMUltStorm(v, t, W, H) {
    const u = v.ult;
    if (!u || u.slam) return;
    const foes = _thinMTargets();
    _thinMUltFollow(u, foes, W, H, t >= 2800 && !u.hush);
    if (t >= 2800) u.hush = true;
    while (u.next < THIN_ULT_STORM.length && t >= THIN_ULT_STORM[u.next]) {
        const i = u.next++;
        if (i === 0 || i === 8) _thinMUltFollow(u, foes, W, H, true);
        const primary = i % 2 === 0;
        let e = u.main;
        if (!primary) {
            const other = foes.filter(f => f !== u.main).sort(_thinMUltPriority);
            if (other.length) e = other[u.cursor++ % other.length];
        }
        const x = e ? e.x : u.x, y = e ? e.y : u.y;
        const ang = i === 8 ? -Math.PI * 0.25 : -0.88 + i * 1.83;
        const len = Math.hypot(W, H) * (0.47 + i * 0.042);
        u.cuts.push({ x, y, ang, len, wide: 0.80 + i * 0.09, at: THIN_ULT_STORM[i], variant: i % 3, cross: i === 8 });
        _thinMUltLock(u, e, THIN_ULT_STORM[i]);
    }
}
function _thinMUltFlight(v, t, dt, W, H) {
    const u = v.ult;
    if (!u) return;
    const sec = Math.max(0.001, dt * 0.001), oldX = v.x, oldY = v.y, oldZ = v.z;
    v.divePortal = -1;
    if (t < 2700 && u.cuts.length) {
        const c = u.cuts[u.cuts.length - 1], next = THIN_ULT_STORM[u.next] || 2800;
        const p = Math.max(0, Math.min(1, (t - c.at) / (next - c.at)));
        const run = 0.30 + 0.40 * p;
        v.x = Math.max(W * 0.10, Math.min(W * 0.90, c.x + Math.cos(c.ang) * c.len * (run - 0.5)));
        v.y = Math.max(H * 0.10, Math.min(H * 0.77, c.y + Math.sin(c.ang) * c.len * (run - 0.5)));
        v.z = 42 + 48 * Math.sin(p * Math.PI); v.effort = 0.18;
        v.faceGoal = Math.cos(c.ang) >= 0 ? 1 : -1;
    } else if (t < THIN_ULT_SLAM) {
        const lift = Math.min(H * 0.19, Math.max(85, u.mainSize * 0.65));
        const x = Math.max(W * 0.13, Math.min(W * 0.87, u.x));
        const y = Math.max(H * 0.10, Math.min(H * 0.66, u.y - lift));
        const blend = 1 - Math.exp(-sec * (t < 2800 ? 15 : 20));
        v.x += (x - v.x) * blend; v.y += (y - v.y) * blend; v.z += (95 - v.z) * blend;
        v.effort = t >= 2800 ? 0.04 : 0.45;
        v.faceGoal = u.x >= v.x ? 1 : -1;
    } else {
        const p = Math.max(0, Math.min(1, (t - THIN_ULT_SLAM) / 900));
        const x = Math.max(W * 0.19, Math.min(W * 0.81, u.x)), y = Math.max(H * 0.12, u.y - H * (0.18 + p * 0.22));
        const blend = 1 - Math.exp(-sec * 5);
        v.x += (x - v.x) * blend; v.y += (y - v.y) * blend; v.z += (150 - v.z) * blend;
        v.effort = 0.68;
    }
    v.vx = Math.max(-1800, Math.min(1800, (v.x - oldX) / sec));
    v.vy = Math.max(-1800, Math.min(1800, (v.y - oldY) / sec));
    v.vz = Math.max(-600, Math.min(600, (v.z - oldZ) / sec));
}
function _thinMUltSlam(v, W, H) {
    const u = v.ult;
    if (!u) return;
    const foes = _thinMTargets().filter(e => e.hp > 0 && !e._markedForDeath && _isEnemyTargetable(e));
    _thinMUltFollow(u, foes, W, H, true);
    const ranked = foes.slice().sort(_thinMUltPriority);
    // Freeze impact coordinates before damage can remove the targets.
    if (u.main && _thinMRank(u.main) >= 3) {
        const i = ranked.indexOf(u.main);
        if (i > 0) { ranked.splice(i, 1); ranked.unshift(u.main); }
    }
    for (let i = 0; i < Math.min(24, ranked.length); i++) {
        const e = ranked[i];
        u.hits.push({ x: e.x, y: e.y, size: e.size || 40, rank: _thinMRank(e), target: e });
    }
    u.slam = true;
}

function _thinMAdvanceArt(dt) {
    const v = window._thinView, m = _thinM, a = v.act;
    if (!THIN_ARTS[a]) return;
    const t = (v.actMs += dt);
    const prevT = t - dt;
    let marks = null, duration = THIN_ARTS[a][0];
    const W = canvas.width, H = canvas.height;
    v.recoilX *= Math.pow(0.08, dt / 1000);
    v.recoilY *= Math.pow(0.08, dt / 1000);

    if (a === 'claw') {
        marks = [240, 520];
        v.effort = 0.72;
        if (m.target && m.target.type === 'goliath' && m.target.hp > 0 && !m.target._markedForDeath && t < 520) {
            const ox = m.target.x - v.area.x, oy = m.target.y - v.area.y;
            for (let k = 0; k < v.paths.length; k++) {
                v.paths[k].x1 += ox; v.paths[k].x2 += ox;
                v.paths[k].y1 += oy; v.paths[k].y2 += oy;
            }
            v.area.x = m.target.x; v.area.y = m.target.y;
            v.tx = m.target.x; v.ty = m.target.y;
        }
        const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy) || 1;
        v.faceGoal = dx >= 0 ? 1 : -1;
        const coil = t < 150 ? -55 : (t >= 310 && t < 440 ? -42 : 0);
        const goalX = Math.max(W * 0.16, Math.min(W * 0.84, v.tx - dx / d * (95 - coil)));
        const goalY = Math.max(H * 0.14, Math.min(H * 0.44, v.ty - dy / d * 45));
        _thinMSteer3D(v, goalX, goalY, 30, dt, 240, 520, true);
    }
    if (a === 'breath' && m.breathGoal) {
        const b = m.breathGoal, cfg = THIN_BREATH[v.step - 1];
        const windup = cfg[1], stop = cfg[2];
        duration = cfg[0];
        marks = [windup, windup + (stop - windup) * 0.2, windup + (stop - windup) * 0.4, windup + (stop - windup) * 0.6, windup + (stop - windup) * 0.8, stop];
        if (!b.target || b.target.hp <= 0 || b.target._markedForDeath || !enemies.includes(b.target)) {
            b.target = _thinMDensest(_thinMTargets(), 200);
        }
        if (b.target) { b.tx = b.target.x; b.ty = b.target.y; }
        v.tx = b.tx; v.ty = b.ty;
        v.faceGoal = b.tx >= v.x ? 1 : -1;
        const sec = Math.min(0.05, dt / 1000);
        if (t < windup) {
            const p = t / windup;
            v.effort = 0.52 + p * 0.36;
            v.breathCharge = Math.min(1, p);
            const rawDx = b.tx - v.mx, rawDy = b.ty - v.my;
            const aimRaw = Math.atan2(rawDy, rawDx);
            const aimBlend = 1 - Math.exp(-sec * 22);
            const diff = Math.atan2(Math.sin(aimRaw - v.aim), Math.cos(aimRaw - v.aim));
            v.aim += diff * aimBlend;
            // Anticipation: draw smoothly back and slightly up away from the aim direction.
            const pull = p * (v.step === 3 ? 52 : 34);
            const ax = b.x - Math.cos(v.aim) * pull;
            const ay = Math.max(H * 0.14, Math.min(H * 0.48, b.y - Math.sin(v.aim) * pull * 0.55 - p * 14));
            _thinMSteer3D(v, ax, ay, 30 + p * 40, dt, 240, 520, true);
            v.headTilt = Math.max(-1.05, Math.min(1.05, -Math.atan2(rawDy, Math.max(90, Math.abs(rawDx)))));
        } else if (t <= stop) {
            // Braced beam discharge with crisp initial recoil impulse and smooth tracking.
            v.effort = 0.78; v.breathCharge = 1;
            const rawDx = b.tx - v.mx, rawDy = b.ty - v.my;
            const aimRaw = Math.atan2(rawDy, rawDx);
            const aimBlend = 1 - Math.exp(-sec * 11);
            const diff = Math.atan2(Math.sin(aimRaw - v.aim), Math.cos(aimRaw - v.aim));
            v.aim += diff * aimBlend;
            const rx = Math.cos(v.aim), ry = Math.sin(v.aim);
            if (prevT < windup) {
                const kick = v.step === 3 ? 230 : (v.step === 2 ? 155 : 115);
                v.recoilX = -rx * kick;
                v.recoilY = -ry * kick * 0.7;
            }
            const thrust = t < windup + 140 ? (v.step === 3 ? -85 : -55) : -14;
            const damp = Math.exp(-sec * 4.5);
            v.vx = v.vx * damp + rx * thrust * (1 - damp);
            v.vy = v.vy * damp + ry * thrust * 0.55 * (1 - damp);
            v.vz *= Math.exp(-sec * 5.0);
            const padX = W < H ? W * 0.27 : W * 0.16;
            v.x = Math.max(padX, Math.min(W - padX, v.x + (v.vx + v.recoilX) * sec));
            v.y = Math.max(H * 0.13, Math.min(H * 0.44, v.y + (v.vy + v.recoilY) * sec));
            _thinMClearTest(_thinMBreathTest(v.mx, v.my, v.aim, cfg[3] * v.reach * Math.PI / 180));
        } else {
            // Follow-through glide carrying momentum smoothly back into idle.
            const fade = Math.max(0, 1 - (t - stop) / Math.max(1, duration - stop));
            v.breathCharge = fade * fade;
            v.effort = 0.44 + (1 - fade) * 0.10;
            _thinMSteer3D(v, v.x + v.faceGoal * 220, Math.min(H * 0.42, Math.max(H * 0.16, v.y - 24)), 15, dt, 190, 320, true);
        }
    }
    if (a === 'beam' && v.beam) {
        const b = v.beam, sec = Math.min(0.05, dt / 1000);
        const aimBefore = prevT < THIN_BEAM.charge ? b.from : v.aim;
        if (t < THIN_BEAM.charge) {
            b.stage = 'charge'; b.charge = v.breathCharge = t / THIN_BEAM.charge;
            _thinMBeamLift(v);
            v.aim = b.from;
            v.effort = 0.5 + b.charge * 0.4;
            // glides in and stops on the firing spot without circling past it
            const ease = 1 - Math.exp(-sec * 8);
            v.vx += ((m.beamGoal.x - v.x) * 2 - v.vx) * ease;
            v.vy += ((m.beamGoal.y - v.y) * 2 - v.vy) * ease;
            v.vz += ((30 - v.z) * 2 - v.vz) * ease;
            v.x += v.vx * sec; v.y += v.vy * sec; v.z += v.vz * sec;
        } else if (t <= THIN_BEAM.sweepEnd) {
            const u = (t - THIN_BEAM.charge) / (THIN_BEAM.sweepEnd - THIN_BEAM.charge);
            v.aim = b.from + (b.to - b.from) * u * u * (3 - 2 * u);
            b.stage = 'sweep'; b.charge = v.breathCharge = 1; b.sweep = u;
            v.effort = 0.8;
            const hold = Math.exp(-sec * 5);
            v.vx *= hold; v.vy *= hold; v.vz *= hold;
            const swept = _thinMSweepTest(v.mx, v.my, aimBefore, v.aim, b.half);
            const foes = _thinMTargets();
            for (let i = 0; i < foes.length; i++) {
                const e = foes[i];
                if (!m.beamHit.has(e) && swept(e)) { m.beamHit.add(e); _thinMDamage(e, THIN_DMG.beam[0], THIN_DMG.beam[1], 'Worldbreaker', false, false, false); }
            }
            _thinMClearTest(swept);
            if (prevT < THIN_BEAM.charge) {
                _thinMLocalStop(90);
                m.tear = v.tear = { x: v.mx, y: v.my, from: b.from, to: b.from, length: b.length, reach: v.reach, until: m.clock + THIN_TEAR.ms, left: THIN_TEAR.ms };
            }
            if (m.tear) m.tear.to = v.aim;
        } else {
            b.stage = 'fade';
            v.breathCharge = Math.max(0, 1 - (t - THIN_BEAM.sweepEnd) / (duration - THIN_BEAM.sweepEnd));
            v.effort = 0.45;
            _thinMSteer3D(v, v.x + v.faceGoal * 220, Math.min(H * 0.42, Math.max(H * 0.16, v.y)), 15, dt, 190, 320, true);
        }
        v.headTilt = Math.max(-1.05, Math.min(1.05, -Math.atan2(Math.sin(v.aim), Math.max(0.35, Math.abs(Math.cos(v.aim))))));
    }
    if (a === 'tail') {
        marks = [620];
        v.effort = 0.65;
        if (m.target && m.target.hp > 0 && !m.target._markedForDeath && enemies.includes(m.target)) {
            v.tx = m.target.x; v.ty = m.target.y;
        }
        const safeY = Math.max(H * 0.28, Math.min(H * 0.46, v.ty));
        const safeX = Math.max(W * 0.18, Math.min(W * 0.82, v.tx));
        if (t < 620) {
            _thinMSteer3D(v, safeX, safeY, 60, dt, 380, 1000, true);
            v.y = Math.max(H * 0.26, v.y);
            v.area.x = v.x; v.area.y = v.y;
        } else {
            const ang = m.clock * 0.0055 + Math.PI;
            _thinMSteer3D(v, v.area.x + Math.cos(ang) * 140, Math.max(H * 0.28, v.area.y + Math.sin(ang) * 90), 90 * Math.sin(t * 0.007), dt, 240, 560, true);
        }
    }
    if (a === 'rain') {
        marks = new Array(14);
        for (let i = 0; i < 14; i++) marks[i] = 650 + i * 850 / 13;
        v.effort = 1.15;
        if (m.rain) {
            const liveFoes = _thinMTargets();
            for (let i = m.hit; i < m.rain.length; i++) {
                const p = m.rain[i];
                if (!p.target || p.target.hp <= 0 || p.target._markedForDeath || !enemies.includes(p.target)) {
                    p.target = _thinMNear(p.x, p.y, liveFoes);
                }
                if (p.target) {
                    p.x = p.target.x; p.y = p.target.y;
                    if (v.paths[i]) { v.paths[i].x2 = p.x; v.paths[i].y2 = p.y; }
                }
            }
        }
        const px = W * 0.5 + Math.sin(t * 0.0032) * W * 0.28;
        const py = H * 0.30 + Math.cos(t * 0.0052) * H * 0.05;
        _thinMSteer3D(v, px, py, Math.sin(t * 0.0025) * 110, dt, 260, 540, true);
    }
    if (a === 'lock') {
        marks = [250, 500, 800, 1100, 1350];
        v.effort = 0.46;
        if (m.target && m.target.hp > 0 && !m.target._markedForDeath) { v.area.x = m.target.x; v.area.y = m.target.y; }
        v.faceGoal = v.area.x >= v.x ? 1 : -1;
        const oa = t * 0.0028;
        _thinMSteer3D(v, v.area.x + Math.cos(oa) * 240, Math.max(H * 0.16, v.area.y + Math.sin(oa) * 110), 80 * Math.cos(oa), dt, 210, 440, true);
    }
    if (a === 'dive' || a === 'ult') {
        marks = a === 'dive' ? [475, 1025, 1575] : THIN_ULT_MARKS;
        if (a === 'ult' && t >= THIN_ULT_STORM[0]) _thinMUltStorm(v, t, W, H);
        if (a === 'dive') {
            for (let i = 0; i < THIN_DASH_START.length; i++) {
                if (prevT < THIN_DASH_START[i] && t >= THIN_DASH_START[i]) _thinMSfx('dive', v.x, v.y);
            }
        }
        const starts = a === 'dive' ? THIN_DASH_START : THIN_ULT_START;
        const len = a === 'dive' ? 350 : 1400 / 3;
        v.effort = 0.08;
        let inDash = false;
        for (let i = 0; i < 3; i++) {
            const p = v.paths[i];
            const from = i ? v.paths[i - 1] : { x2: m.startX, y2: m.startY };
            const prevEnd = i ? starts[i - 1] + len : 0;
            if (t >= prevEnd && t < starts[i]) {
                let u = Math.max(0, Math.min(1, (t - prevEnd) / (starts[i] - prevEnd || 1)));
                u = u * u * (3 - 2 * u);
                const nx = from.x2 + (p.x1 - from.x2) * u, ny = from.y2 + (p.y1 - from.y2) * u;
                const nz = -220 * Math.sin(u * Math.PI);
                v.vx = (nx - v.x) / (dt / 1000 || 0.016); v.vy = (ny - v.y) / (dt / 1000 || 0.016); v.vz = (nz - v.z) / (dt / 1000 || 0.016);
                v.x = nx; v.y = ny; v.z = nz;
                v.faceGoal = p.x2 >= p.x1 ? 1 : -1;
                v.divePortal = i; v.portalInX = from.x2; v.portalInY = from.y2; v.portalOutX = p.x1; v.portalOutY = p.y1;
                inDash = true; break;
            } else if (t >= starts[i] && t <= starts[i] + len) {
                const raw = (t - starts[i]) / len;
                const u = raw < 0.78 ? (raw / 0.78) * (raw / 0.78) * (3 - 2 * (raw / 0.78)) * 0.92 : 0.92 + ((raw - 0.78) / 0.22) * 0.08;
                const nx = p.x1 + (p.x2 - p.x1) * u;
                const ny = p.y1 + (p.y2 - p.y1) * u + Math.sin(raw * Math.PI) * (i % 2 ? -24 : 24);
                // Burst out of the portal toward the camera (z-pop) on middle pass!
                const nz = i === 1 ? Math.sin(raw * Math.PI) * 210 : Math.sin(raw * Math.PI) * 120 - 40;
                v.vx = (nx - v.x) / (dt / 1000 || 0.016); v.vy = (ny - v.y) / (dt / 1000 || 0.016); v.vz = (nz - v.z) / (dt / 1000 || 0.016);
                v.x = nx; v.y = ny; v.z = nz;
                v.faceGoal = p.x2 >= p.x1 ? 1 : -1;
                v.divePortal = -1;
                inDash = true; break;
            }
        }
        if (!inDash) {
            if (a === 'ult' && t >= THIN_ULT_STORM[0]) _thinMUltFlight(v, t, dt, W, H);
            else {
                v.effort = 0.95;
                _thinMSteer3D(v, W * 0.5, H * 0.34, 0, dt, 220, 420, true);
            }
        }
    }

    while (marks && m.hit < marks.length && t >= marks[m.hit]) {
        const i = m.hit++;
        if (a === 'claw') {
            const d = i ? THIN_DMG.clawClose : THIN_DMG.clawOpen;
            for (let k = 0; k < v.paths.length; k++) {
                const p = v.paths[k];
                _thinMArtHits(e => _thinMLine(e, p, 52 * v.reach), d[0], d[1], 'Claw', true, false);
                _thinMClearLine(p, 52 * v.reach);
                if (i) {
                    const foes = _thinMTargets();
                    for (let j = 0; j < foes.length; j++) if (_thinMLine(foes[j], p, 52 * v.reach)) _thinMPush(foes[j], (p.x1 + p.x2) / 2, (p.y1 + p.y2) / 2, -40);
                }
            }
            if (i) _thinMLocalStop(65);
        } else if (a === 'breath') {
            const b = THIN_BREATH[v.step - 1];
            const bd = THIN_DMG.breath[v.step - 1];
            const bTest = _thinMBreathTest(v.mx, v.my, v.aim, b[3] * v.reach * Math.PI / 180);
            _thinMArtHits(bTest, bd[0] / 6, bd[1] / 6, 'Breath', true, v.step === 3);
            _thinMClearTest(bTest);
            if (i === 0 && v.step === 3) _thinMLocalStop(75);
        } else if (a === 'tail') {
            _thinMArtHits(e => Math.hypot(e.x - v.area.x, e.y - v.area.y) <= v.area.r, THIN_DMG.tail[0], THIN_DMG.tail[1], 'Tail', false, false);
            const foes = _thinMTargets();
            for (let j = 0; j < foes.length; j++) if (Math.hypot(foes[j].x - v.area.x, foes[j].y - v.area.y) <= v.area.r) _thinMPush(foes[j], v.area.x, v.area.y, 90);
            _thinMClear(v.area.x, v.area.y, v.area.r);
            _thinMLocalStop(70);
        } else if (a === 'dive' || (a === 'ult' && i < 3)) {
            const p = v.paths[i];
            const dd = a === 'dive' ? THIN_DMG.dive : THIN_DMG.ultDash;
            _thinMArtHits(e => _thinMLine(e, p, 110 * v.reach), dd[0], dd[1], a === 'dive' ? 'Dive' : 'Convergence', false, false);
            _thinMClearLine(p, 110 * v.reach);
            _thinMEvent('slash', p.x1, p.y1, p.x2, p.y2);
            if (a === 'ult') {
                if (typeof _thinFxHitStop === 'function') _thinFxHitStop(55);
            } else _thinMLocalStop(55);
        } else if (a === 'rain') {
            const p = m.rain[i];
            _thinMArtHits(e => Math.hypot(e.x - p.x, e.y - p.y) <= 96 * v.reach, THIN_DMG.rain[0], THIN_DMG.rain[1], 'Rain', false, false);
            _thinMClear(p.x, p.y, 96 * v.reach);
            _thinMEvent('rainHit', p.x, p.y);
            _thinMSfx('shard', p.x, p.y);
        } else if (a === 'lock') {
            const e = m.target;
            if (i === 0 && e && e.hp > 0 && !_isCCImmune(e)) { m.lock = e; e._thinLockEnd = m.clock + 1100; }
            if (i >= 1 && i <= 3) {
                _thinMDamage(e, THIN_DMG.prismTick[0], THIN_DMG.prismTick[1], 'Prism', false, false, true);
                _thinMClear(v.area.x, v.area.y, v.area.r);
            }
            if (i === 4) {
                _thinMDamage(e, THIN_DMG.prismBreak[0], THIN_DMG.prismBreak[1], 'Prism', false, true, false);
                _thinMArtHits(q => q !== e && Math.hypot(q.x - v.area.x, q.y - v.area.y) <= 240 * v.reach, THIN_DMG.prismBreakAoE[0], THIN_DMG.prismBreakAoE[1], 'Prism', false, true);
                _thinMClear(v.area.x, v.area.y, 240 * v.reach);
                _thinMEvent('lockBreak', v.area.x, v.area.y);
                _thinMLocalStop(65);
            }
        } else if (a === 'ult') {
            _thinMUltSlam(v, W, H);
            _thinMArtHits(() => true, THIN_DMG.ultSlam[0], THIN_DMG.ultSlam[1], 'Convergence', false, true);
            _thinMClear(v.x, v.y, Infinity);
            _thinMEvent('ultSlam', v.ult ? v.ult.x : W * 0.5, v.ult ? v.ult.y : H * 0.5);
            if (typeof _thinFxHitStop === 'function') _thinFxHitStop(90);
        }
    }
    if (t >= duration) {
        if (a === 'ult') v.ult = null;
        v.act = 'idle'; v.actMs = 0; v.breathCharge = 0; v.divePortal = -1; v.beam = null;
        m.rest = THIN_REST_MS;
        if (m.lock) m.lock._thinLockEnd = 0;
        m.lock = null;
        const curV = Math.hypot(v.vx, v.vy, v.vz);
        if (curV < THIN_MIN_SPEED) {
            const blend = 1 - Math.exp(-Math.min(0.05, dt / 1000) * 8);
            v.vx += (v.faceGoal * THIN_MIN_SPEED - v.vx) * blend;
            v.vy += (-16 - v.vy) * blend;
        }
        if (m.health <= 0) _thinMNova();
    }
}

function _thinMIdleGoal(mode, ph, W, H) {
    if (mode === 'diveCam') {
        return [
            W * (0.50 + Math.sin(ph * 1.0) * 0.28),
            H * (0.26 + Math.cos(ph * 1.2) * 0.08),
            Math.sin(ph * 1.1) * 90, 200, 300, 0.34
        ];
    }
    if (mode === 'climbRoll') {
        return [
            W * (0.50 + Math.cos(ph * 1.05) * 0.27),
            H * (0.21 + Math.sin(ph * 1.25) * 0.07),
            Math.cos(ph * 1.0) * 80, 220, 340, 0.90
        ];
    }
    return [
        W * (0.50 + Math.sin(ph * 0.85) * 0.30),
        H * (0.25 + Math.sin(ph * 1.70) * 0.07),
        Math.cos(ph * 0.85) * 70, 185, 270, 0.46
    ];
}

function _thinMUpdateIdleFlight(dt) {
    const v = window._thinView, m = _thinM, W = canvas.width, H = canvas.height;
    if (!m.demoLock) {
        m.idleTimer -= dt;
        m.rollCd -= dt;
        if (m.idleTimer <= 0) {
            const modes = ['patrol3d', 'diveCam', 'climbRoll'];
            const next = modes[(modes.indexOf(m.idleMode) + 1) % modes.length];
            m.idlePrevMode = m.idleMode;
            m.idleMode = v.idleMode = next;
            m.idleBlend = 0;
            m.idleTimer = next === 'patrol3d' ? 6200 : (next === 'diveCam' ? 4800 : 4200);
            v.rollSpin = 0; v.rollSpinRate = 0;
        }
    }
    m.idleAngle += dt * 0.00084;
    // Cross-fade smoothly between old and new idle trajectories over 850ms.
    m.idleBlend = Math.min(1, (m.idleBlend ?? 1) + dt / 850);
    const e = m.idleBlend * m.idleBlend * (3 - 2 * m.idleBlend);
    const a = _thinMIdleGoal(m.idlePrevMode || m.idleMode, m.idleAngle, W, H);
    const b = _thinMIdleGoal(m.idleMode, m.idleAngle, W, H);
    let gx = a[0] + (b[0] - a[0]) * e;
    let gy = a[1] + (b[1] - a[1]) * e;
    const gz = a[2] + (b[2] - a[2]) * e;
    const spd = a[3] + (b[3] - a[3]) * e;
    const acc = a[4] + (b[4] - a[4]) * e;
    v.effort = a[5] + (b[5] - a[5]) * e;

    const pdx = v.x - player.x, pdy = v.y - player.y, pd = Math.hypot(pdx, pdy);
    if (pd < 220) {
        const push = (220 - pd) * 2.1;
        gx += (pdx / (pd || 1)) * push;
        gy -= push * 0.95;
    }
    const padX = W < H ? W * 0.27 : W * 0.16;
    gx = Math.max(padX, Math.min(W - padX, gx));
    gy = Math.max(H * 0.16, Math.min(H * 0.39, gy));
    _thinMSteer3D(v, gx, gy, gz, dt, spd, acc, true);

    if (v.rollSpinRate > 0) {
        v.rollSpin += v.rollSpinRate * dt / 1000;
        if (v.rollSpin >= Math.PI * 2) { v.rollSpin = 0; v.rollSpinRate = 0; }
    }
    if (Math.abs(v.vx) > 35) v.faceGoal = v.vx > 0 ? 1 : -1;
}

function _thinMUpdate(dt) {
    if (!_thinMHas()) { if (_thinM) _thinMReset(); return; }
    if (gamePaused || window._sigilPicker || window._kanadeCutscene || gameState !== 'playing' || window._runGameMode === 'showdown') return;
    if (!_thinM) _thinMSpawn();
    const v = window._thinView, m = _thinM;
    m.updating = true; m.targetsReady = false;
    m.clock += dt; v.phaseMs += dt;
    if (m.spawnCry) { m.spawnCry = false; _thinMSfx('spawn', v.x, v.y); }
    v.px = player.x; v.py = player.y; v.size = _thinMSize();

    if (m.ghostHold > 0) m.ghostHold -= dt;
    else if (m.hpGhost > m.health) m.hpGhost = Math.max(m.health, m.hpGhost - dt * 0.00085);
    else m.hpGhost = m.health;
    v.hp = m.health; v.hpGhost = m.hpGhost;

    _thinMCharge(THIN_QI_PASSIVE * dt / 1000);
    v.primeval = m.clock < m.primeUntil;
    const foes = _thinMTargets();
    _thinMUpdateReflections(dt);
    _thinMUpdateRend();
    _thinMUpdateSouls(dt);
    _thinMUpdateLinks(dt);

    if (_thinMAlive()) {
        if (!foes.length) _thinMHeal(THIN_HEAL_EMPTY * dt / 1000);
        for (let i = 0; i < sentinels.length; i++) {
            const ally = sentinels[i];
            const prev = m.healPrev.get(ally);
            if (prev != null && ally.hp > prev) _thinMHeal((ally.hp - prev) / Math.max(1, ally.maxHp) / 4);
            m.healPrev.set(ally, ally.hp);
        }
    }

    // Local hitstop freezes BOTH dragon pose AND world position (never pauses the game!).
    if (v.hitStopMs > 0) {
        v.hitStopMs = Math.max(0, v.hitStopMs - dt);
        _thinMCharge(0);
        m.updating = false;
        if (typeof _thinFxUpdate === 'function') _thinFxUpdate(dt);
        return;
    }

    if (v.phase === 'spawn' && v.phaseMs >= 1800) {
        v.phase = 'alive'; v.phaseMs = 0;
        _thinMCharge(0);
    }
    if (v.phase === 'alive') {
        // one flap sound per drawn downstroke, which starts 62% of the way through the renderer's wing cycle
        const draw = typeof _thinState !== 'undefined' ? _thinState : null;
        if (draw && Number.isFinite(draw.phase)) {
            const beat = Math.floor(draw.phase / (Math.PI * 2) - 0.62);
            const gliding = v.act === 'idle' && (v.effort || 0.45) < 0.52 && Math.floor(draw.phase / (Math.PI * 2)) % 3 === 2;
            if (m.wingBeat !== undefined && beat !== m.wingBeat && !gliding) _thinMSfx('wing', v.x, v.y);
            m.wingBeat = beat;
        }
        if (m.ready && !player._silenced && (m.wantUlt || m.clock - m.readyAt >= THIN_ULT_AUTO_MS) && v.act === 'idle') {
            _thinMRelease();
            m.updating = false;
            if (typeof _thinFxUpdate === 'function') _thinFxUpdate(dt);
            return;
        }
        _thinMVoice(v);
        if (m.health <= 0 && v.act === 'idle') {
            _thinMNova();
        } else if (v.act !== 'idle') {
            _thinMAdvanceArt(dt);
        } else {
            _thinMUpdateIdleFlight(dt);
            const target = _thinMNear(v.x, v.y, foes);
            v.tx = target ? target.x : player.x;
            v.ty = target ? target.y : player.y;
            if (m.sfxFace !== v.faceGoal) {
                if (m.sfxFace !== undefined) _thinMSfx('turn', v.x, v.y);
                m.sfxFace = v.faceGoal;
            }
            // resting breaths while nothing else is going on
            if (m.clock >= (m.idleSfxAt || 0)) {
                m.idleSfxAt = m.clock + 3400 + Math.random() * 1600;
                _thinMSfx('idle', v.x, v.y);
            }
            if (m.health < 0.3 && m.clock >= (m.lowAt || 0)) {
                m.lowAt = m.clock + 2600;
                _thinMSfx('low', v.x, v.y);
            }
            m.rest -= dt;
            if (!m.demoLock && m.rest <= 0 && foes.length && _hasBuff('van_gioi_liet_khong')) {
                const arts = ['claw', 'breath', 'tail', 'dive', 'rain', 'lock', 'beam'].filter(a => {
                    if ((m.cd[a] || 0) > m.clock) return false;
                    // the big breath waits for a pack or a heavy target
                    if (a === 'beam') return foes.length >= 3 || foes.some(e => _thinMRank(e) >= 3);
                    if (a === 'tail') {
                        let c = 0, near = false;
                        for (let i = 0; i < foes.length; i++) {
                            const d = Math.hypot(foes[i].x - v.x, foes[i].y - v.y);
                            if (d <= 260) c++;
                            if (d <= 450 && _thinMRank(foes[i]) >= 3) near = true;
                        }
                        return c >= 2 || (foes.length === 1 && c >= 1) || near;
                    }
                    return true;
                });
                arts.sort((a, b) => (m.cd[a] || 0) - (m.cd[b] || 0));
                if (arts.length) _thinMStart(arts[0], arts[0] === 'breath' ? m.step : 0);
            }
        }
    } else if (v.phase === 'nova') {
        if (m.hit === 0 && v.phaseMs >= 1000) {
            m.hit++;
            _thinMArtHits(() => true, THIN_DMG.novaBlast[0], THIN_DMG.novaBlast[1], 'Supernova', false, true);
            _thinMClear(v.x, v.y, Infinity);
            for (let i = 0; i < sentinels.length; i++) {
                const s = sentinels[i];
                if (s.hp > 0) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.2);
            }
            _thinMLocalStop(85);
        }
        while (m.hit >= 1 && m.hit <= 8 && v.phaseMs >= 1900 + (m.hit - 1) * 100) {
            const e = _thinMNear(v.x, v.y, foes);
            if (e) { _thinMDamage(e, THIN_DMG.novaShard[0], THIN_DMG.novaShard[1], 'Supernova', false, false, true); _thinMEvent('shard', v.x, v.y, e.x, e.y); _thinMSfx('shard', e.x, e.y); }
            m.hit++;
        }
        if (v.phaseMs >= 3000) {
            v.phase = 'rebirth'; v.phaseMs = 0; m.rebirthNeed = THIN_REBIRTH_MS;
        }
    } else if (v.phase === 'rebirth') {
        v.rebirth = Math.min(1, v.phaseMs / m.rebirthNeed);
        v.rebirthLeftMs = Math.max(0, m.rebirthNeed - v.phaseMs);
        // the egg heartbeat quickens as hatching nears, and the shell cracks just before it opens
        if (m.clock >= (m.beatAt || 0)) {
            m.beatAt = m.clock + 1500 - 800 * v.rebirth;
            _thinMSfx('egg-beat', player.x, player.y);
        }
        if (v.rebirthLeftMs > 1500) m.cracked = false;
        else if (!m.cracked) {
            m.cracked = true;
            _thinMSfx('egg-crack', player.x, player.y);
        }
        if (v.rebirth >= 1) _thinMSpawn();
    }

    _thinMTearSlow(v);

    for (let i = m.echoes.length - 1; i >= 0; i--) {
        const q = m.echoes[i];
        if (m.clock < q.at) continue;
        m.echoes.splice(i, 1);
        if (m.echoDamage >= m.baseDamage / 10) continue;
        const list = _thinMTargets();
        for (let j = 0; j < list.length; j++) {
            const e = list[j];
            if (q.test(e) && m.echoDamage < m.baseDamage / 10) {
                const estimated = (q.atk * player.atk + q.pct * e.maxHp) * (e.type === 'goliath' ? THIN_DMG.goliathMult : THIN_DOMAIN_MULT);
                const mult = Math.min(1, (m.baseDamage / 10 - m.echoDamage) / (estimated || 1));
                _thinMDamage(e, q.atk * mult, q.pct * mult, 'Afterglow', true, q.isTrue, false);
            }
        }
        _thinMEvent('echo', v.x, v.y, v.tx, v.ty);
        _thinMSfx('echo', v.x, v.y);
    }

    _thinMCharge(0);
    m.updating = false;
    if (typeof _thinFxUpdate === 'function') _thinFxUpdate(dt);
}

function _thinDebug(action) {
    if (!_thinM) _thinMSpawn();
    const v = window._thinView;
    _thinM.demoLock = false; v.forceYaw = null; v.forcePitch = null; v.forceRoll = null;
    if (action === 'spawn' || action === 'reborn') { _thinMSpawn(); return; }
    if (action === 'die') { _thinM.health = 0; _thinMNova(); return; }
    if (action === 'hurt') { _thinM.health = v.hp = 0.2; _thinM.hpGhost = 0.82; v.hpGhost = 0.82; _thinM.ghostHold = 260; return; }
    if (action === 'qi') { _thinMCharge(100, true); return; }
    if (action === 'counter') { _thinM.counter = -Infinity; _thinMCounter(player.x, player.y, _thinMNear(player.x, player.y)); return; }
    if (action === 'ult') { v.phase = 'alive'; _thinMCharge(100, true); _thinMStart('ult', 0, true); _thinM.ready = false; _thinM.qi = 0; _thinMCharge(0, true); return; }
    if (action === 'turn') { v.phase = 'alive'; v.act = 'idle'; _thinM.demoLock = true; v.vx = -v.dir * 200; v.vy = -25; v.vz = 150; v.effort = 0.45; return; }
    if (action === 'glide') { v.phase = 'alive'; v.act = 'idle'; _thinM.demoLock = true; _thinM.idleMode = v.idleMode = 'patrol3d'; v.effort = 0.10; return; }
    if (action === 'flap' || action === 'climb') { v.phase = 'alive'; v.act = 'idle'; _thinM.demoLock = true; v.vx = 95; v.vy = -210; v.vz = 75; v.effort = 1.15; return; }
    if (action === 'dive-cam') { v.phase = 'alive'; v.act = 'idle'; _thinM.demoLock = true; v.z = -180; v.vx = 25; v.vy = 45; v.vz = 260; v.effort = 0.2; return; }
    if (action === 'dive-away') { v.phase = 'alive'; v.act = 'idle'; _thinM.demoLock = true; v.z = 120; v.vx = 35; v.vy = 95; v.vz = -250; v.effort = 0.2; return; }
    if (action === 'roll') { v.phase = 'alive'; v.act = 'idle'; _thinM.demoLock = true; v.vx = 210; v.vy = -30; v.vz = 80; v.rollSpin = 0; v.rollSpinRate = Math.PI * 2 / 0.60; v.effort = 0.35; return; }
    if (action === 'rot8') { v.phase = 'alive'; v.act = 'idle'; _thinM.demoLock = true; v.vx = 180; v.vy = 0; v.vz = 0; v.effort = 0.30; v.forceYaw = 0; v.forcePitch = 0; v.forceRoll = 0; return; }
    if (action === 'heal') { _thinM.health = v.hp = _thinM.hpGhost = v.hpGhost = 1; return; }
    if (action === 'egg') { v.phase = 'rebirth'; v.phaseMs = 0; v.act = 'idle'; v.rebirth = 0; _thinM.rebirthNeed = THIN_REBIRTH_MS; return; }
    if (action === 'save') { v.phase = 'alive'; _thinM.guardImmuneUntil = 0; _thinM.counter = -Infinity; _thinMGuard({}); return; }
    if (action === 'link') { v.phase = 'alive'; _thinMAddLink(player.x, player.y - 60); _thinMEvent('link', player.x, player.y - 60, v.chestX || v.x, v.chestY || v.y); return; }
    if (action === 'soul') { v.phase = 'alive'; _thinMSpawnSoul(v.x - 220, v.y + 90, 0.02, 2); return; }
    const name = action.startsWith('breath') ? 'breath' : action;
    if (THIN_ARTS[name]) { v.phase = 'alive'; _thinMStart(name, name === 'breath' ? Number(action.slice(-1)) || 1 : 0, true); }
}
