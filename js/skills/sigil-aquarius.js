// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Aquarius sigil logic: Twin Pole Verdict, Storm Authority, Celestial Libation,
// and Astral Storm Matrix synergies. Uses simulation time (deltaTime) only.

const AQ_POLE_NEG = -1;
const AQ_POLE_POS = 1;
const AQ_POLE_DEADZONE_PX = 2.5;
const AQ_POLE_SWITCH_DELAY_MS = 90;

const AQ_MARK_DURATION_MS = 4000;
const AQ_BREAK_PAIR_RANGE = 200;
const AQ_BREAK_SCAN_MS = 100;
const AQ_BREAK_MAX_PAIRS = 4;
const AQ_BREAK_BEAM_HALF_W = 9;
const AQ_BREAK_END_ATK = 1.30;
const AQ_BREAK_END_HP_PCT = 0.01;
const AQ_BREAK_LINE_ATK = 1.20;
const AQ_BREAK_ENEMY_CD_MS = 1500;

const AQ_SHIP_BULLET_SLOW_RADIUS = 120;
const AQ_SHIP_BULLET_SLOW_MULT = 0.70;

const AQ_SURGE_ATK_PER_STACK = 0.03;
const AQ_SURGE_MAX_STACKS = 10;
const AQ_SURGE_DURATION_MS = 6000;

const AQ_AMPHORA_CHARGE_MAX = 80;
const AQ_AMPHORA_KILL_CHARGE = 1;
const AQ_AMPHORA_PASSIVE_PER_SEC = 1.5;
const AQ_AMPHORA_OVERKILL_MAX = 1;
const AQ_AMPHORA_BREAK_CHARGE = 1;
const AQ_AMPHORA_TELEGRAPH_MS = 800;
const AQ_AMPHORA_START_OFFSET_Y = 80;
const AQ_AMPHORA_TARGET_Y_FRAC = 0.12;
const AQ_AMPHORA_DURATION_MS = 8000;
const AQ_AMPHORA_ORB_EXTEND_MS = 500;
const AQ_AMPHORA_KILL_EXTEND_MS = 300;
const AQ_AMPHORA_ORB_EXTEND_MAX_MS = 4000;
const AQ_AMPHORA_RADIUS = 320;
const AQ_AMPHORA_PHONE_MAX_WIDTH_FRAC = 0.55;
const AQ_AMPHORA_SLOW_MULT = 0.65;
const AQ_AMPHORA_CC_IMMUNE_BONUS = 1.15;

const AQ_LASH_INTERVAL_MS = 400;
const AQ_LASH_MAX_TARGETS = 6;
const AQ_LASH_ATK = 0.66;
const AQ_LASH_HP_PCT = 0.0025;

const AQ_POUR_INTERVAL_MS = 2000;
const AQ_POUR_TELEGRAPH_MS = 350;
const AQ_POUR_ACTIVE_MS = 480;
const AQ_POUR_SPLASH_R = 120;
const AQ_POUR_ATK = 3.30;
const AQ_POUR_HP_PCT = 0.02;
const AQ_DRINK_PER_POUR = 12;
const AQ_BONUS_POUR_MAX = 2;

const AQ_PULSE_CD_MS = 1200;
const AQ_PULSE_ATK = 1.65;

const AQ_CRACK_MS = 600;
const AQ_CONSTELLATION_MS = 700;
const AQ_FINALE_MAX_TARGETS = 10;
const AQ_FINALE_STRIKES_PER_TARGET = 3;
const AQ_FINALE_ATK = 4.40;
const AQ_FINALE_HP_PCT = 0.03;
const AQ_FINALE_STAGGER_MS = 60;

const AQ_SKILLG_ATK_MULT = 1.40;
const AQ_SKILLG_ZONE_BONUS = 1.25;
const AQ_COIL_LINK_INTERVAL_MS = 300;
const AQ_COIL_LINK_ATK = 0.50;

const AQ_STAT_BREAK = 'Aquarius: Polarity Break';
const AQ_STAT_AMPHORA = 'Aquarius: Astral Amphora';

function _aqCreateState() {
    return {
        clock: 0,
        pole: AQ_POLE_NEG,
        poleBlend: -1,
        prevPlayerX: NaN,
        pendingPole: 0,
        pendingMs: 0,
        lastDirection: 0,
        unchangedMs: 0,
        autoPoleShots: 0,
        surgeStacks: 0,
        surgeRemainMs: 0,
        pairScanMs: 0,
        charge: 0,
        lastSfxAt: { break: -1000, lash: -1000, pour: -1000, pulse: -1000, finale: -1000, summon: -1000, orb: -1000 },
        amphora: {
            phase: 'idle',
            phaseMs: 0,
            x: 0,
            y: 0,
            startX: 0,
            startY: 0,
            targetY: 0,
            radius: AQ_AMPHORA_RADIUS,
            pole: AQ_POLE_NEG,
            poleBlend: -1,
            lifeMs: 0,
            maxLifeMs: AQ_AMPHORA_DURATION_MS,
            extendMs: 0,
            lashMs: 0,
            pourMs: 0,
            pourTelegraphMs: 0,
            pourActiveMs: 0,
            pourTilt: 0,
            pourTarget: null,
            pourX: 0,
            pourY: 0,
            drunk: 0,
            bonusPours: 0,
            pulseCdMs: 0,
            resonatedCoils: new Set(),
            coilLinkTimers: new Map(),
            finaleTargets: [],
            finaleIndex: 0,
            finaleTimerMs: 0,
            finaleDone: false,
            stoppedByBarrier: false,
        },
    };
}

function _aqResetState(state) {
    state.clock = 0;
    state.pole = AQ_POLE_NEG;
    state.poleBlend = -1;
    state.prevPlayerX = NaN;
    state.pendingPole = 0;
    state.pendingMs = 0;
    state.lastDirection = 0;
    state.unchangedMs = 0;
    state.autoPoleShots = 0;
    state.surgeStacks = 0;
    state.surgeRemainMs = 0;
    state.pairScanMs = 0;
    state.charge = 0;
    for (const k in state.lastSfxAt) state.lastSfxAt[k] = -1000;
    const a = state.amphora;
    a.phase = 'idle';
    a.phaseMs = 0;
    a.x = 0;
    a.y = 0;
    a.startX = 0;
    a.startY = 0;
    a.targetY = 0;
    a.radius = AQ_AMPHORA_RADIUS;
    a.pole = AQ_POLE_NEG;
    a.poleBlend = -1;
    a.lifeMs = 0;
    a.maxLifeMs = AQ_AMPHORA_DURATION_MS;
    a.extendMs = 0;
    a.lashMs = 0;
    a.pourMs = 0;
    a.pourTelegraphMs = 0;
    a.pourActiveMs = 0;
    a.pourTilt = 0;
    a.pourTarget = null;
    a.pourX = 0;
    a.pourY = 0;
    a.drunk = 0;
    a.bonusPours = 0;
    a.pulseCdMs = 0;
    a.resonatedCoils.clear();
    a.coilLinkTimers.clear();
    a.finaleTargets.length = 0;
    a.finaleIndex = 0;
    a.finaleTimerMs = 0;
    a.finaleDone = false;
    a.stoppedByBarrier = false;
}

function _aqIsValidTarget(e, targetableFn) {
    if (!e || e.hp <= 0 || e._markedForDeath || e._stealthed || e.inCoronation) return false;
    if (e._deathPhase || e.dyingLaserPhase) return false;
    // Cocoon Guards are fair game: they only shrug off damage over time, and every hit here is direct
    if (e.type === 'thaelis_cocoon' || e.type === 'abyssal_chain' || e.type === 'veilshroud_echo') return false;
    if (e.type && e.type.startsWith('enemy_bullet')) return false;
    if (typeof targetableFn === 'function' && !targetableFn(e)) return false;
    return true;
}

function _aqIsChargeEnemy(e) {
    if (!e || e._tut) return false;
    // sentinels and skill D ships die through dealDamage too, they never feed the amphora
    if (Object.prototype.hasOwnProperty.call(e, 'shotsFiredSinceSpecial') || e.role) return false;
    if (typeof window !== 'undefined' && window.skillDSpaceships?.includes(e)) return false;
    if (e.type === 'abyssal_chain' || e.type === 'veilshroud_echo') return false;
    if (e.type && e.type.startsWith('enemy_bullet')) return false;
    return true;
}

function _aqDistToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    if (l2 <= 1e-6) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / l2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function _aqStepPolarity(state, playerX, deltaTime) {
    if (!Number.isFinite(playerX)) return false;
    if (!Number.isFinite(state.prevPlayerX)) {
        state.prevPlayerX = playerX;
        return false;
    }
    // movement per 60Hz frame, so the deadzone means the same at any refresh rate
    const dx = (playerX - state.prevPlayerX) * (1000 / 60) / deltaTime;
    state.prevPlayerX = playerX;

    let want = 0;
    if (dx <= -AQ_POLE_DEADZONE_PX) want = AQ_POLE_NEG;
    else if (dx >= AQ_POLE_DEADZONE_PX) want = AQ_POLE_POS;

    if (want && want !== state.lastDirection) {
        state.lastDirection = want;
        state.unchangedMs = 0;
        state.autoPoleShots = 0;
    } else state.unchangedMs += deltaTime;

    let flipped = false;
    if (want !== 0 && want !== state.pole && state.unchangedMs < 2500) {
        if (state.pendingPole === want) {
            state.pendingMs += deltaTime;
        } else {
            state.pendingPole = want;
            state.pendingMs = deltaTime;
        }
        if (state.pendingMs >= AQ_POLE_SWITCH_DELAY_MS) {
            state.pole = want;
            state.pendingPole = 0;
            state.pendingMs = 0;
            flipped = true;
        }
    } else {
        state.pendingPole = 0;
        state.pendingMs = 0;
    }

    const blendStep = Math.min(1, deltaTime / 180);
    state.poleBlend += (state.pole - state.poleBlend) * blendStep;
    return flipped;
}

function _aqAddSurgeStack(state, cap) {
    const limit = Number.isFinite(cap) ? Math.max(0, cap) : Infinity;
    if (state.surgeStacks < limit) state.surgeStacks += 1;
    state.surgeRemainMs = AQ_SURGE_DURATION_MS;
    return state.surgeStacks;
}

function _aqStepSurge(state, deltaTime) {
    if (state.surgeStacks <= 0) return false;
    if (state.amphora.phase !== 'idle') return false;
    state.surgeRemainMs -= deltaTime;
    if (state.surgeRemainMs <= 0) {
        state.surgeStacks = 0;
        state.surgeRemainMs = 0;
        return true;
    }
    return false;
}

function _aqComputeSurgeMult(state) {
    return 1 + (state.surgeStacks || 0) * AQ_SURGE_ATK_PER_STACK;
}

function _aqComputeOverkillCharge(overkill, maxHp) {
    if (!Number.isFinite(overkill) || !Number.isFinite(maxHp) || overkill <= 0 || maxHp <= 0) return 0;
    return Math.min(AQ_AMPHORA_OVERKILL_MAX, Math.min(overkill, maxHp) / maxHp);
}

function _aqComputeZoneRadius(baseRadius, skillGOn, canvasWidth, isPhone) {
    let r = baseRadius * (skillGOn ? AQ_SKILLG_ZONE_BONUS : 1);
    if (isPhone && Number.isFinite(canvasWidth) && canvasWidth > 0) {
        r = Math.min(r, (canvasWidth * AQ_AMPHORA_PHONE_MAX_WIDTH_FRAC) * 0.5);
    }
    return r;
}

function _aqStartAmphoraSummon(state, playerX, playerY, canvasH) {
    const a = state.amphora;
    const sx = Number.isFinite(playerX) ? playerX : 0;
    const sy = Number.isFinite(playerY) ? playerY - AQ_AMPHORA_START_OFFSET_Y : 120;
    const ty = Number.isFinite(canvasH) && canvasH > 0 ? canvasH * AQ_AMPHORA_TARGET_Y_FRAC : 96;
    a.phase = 'telegraph';
    a.phaseMs = 0;
    a.x = sx;
    a.y = sy;
    a.startX = sx;
    a.startY = sy;
    a.targetY = Math.min(sy, ty);
    a.pole = -state.pole;
    a.poleBlend = -state.pole;
    a.lifeMs = 0;
    a.maxLifeMs = AQ_AMPHORA_DURATION_MS;
    a.extendMs = 0;
    a.lashMs = 0;
    a.pourMs = 0;
    a.pourTelegraphMs = 0;
    a.pourActiveMs = 0;
    a.pourTilt = 0;
    a.pourTarget = null;
    a.drunk = 0;
    a.bonusPours = 0;
    a.pulseCdMs = 0;
    a.resonatedCoils.clear();
    a.coilLinkTimers.clear();
    a.finaleTargets.length = 0;
    a.finaleIndex = 0;
    a.finaleTimerMs = 0;
    a.finaleDone = false;
    a.stoppedByBarrier = false;
    state.charge = 0;
}

function _aqAddCharge(state, amount, canSummon, playerX, playerY, canvasH) {
    if (!Number.isFinite(amount) || amount <= 0) return false;
    if (state.amphora.phase !== 'idle') return false;
    state.charge = Math.min(AQ_AMPHORA_CHARGE_MAX, state.charge + amount);
    if (canSummon && state.charge >= AQ_AMPHORA_CHARGE_MAX) {
        _aqStartAmphoraSummon(state, playerX, playerY, canvasH);
        return true;
    }
    return false;
}

// the meter also fills on its own while no amphora is out, a steady trickle on top of kills and Breaks
function _aqPassiveCharge(state, deltaTime) {
    if (typeof window !== 'undefined' && window._runGameMode === 'showdown') return;
    if (state.amphora.phase !== 'idle') return;
    state.charge = Math.min(AQ_AMPHORA_CHARGE_MAX, state.charge + AQ_AMPHORA_PASSIVE_PER_SEC * deltaTime / 1000);
}

// every few bullets the vessel drinks buys one extra pour
function _aqDrink(a) {
    a.drunk++;
    if (a.drunk < AQ_DRINK_PER_POUR) return false;
    a.drunk = 0;
    a.bonusPours = Math.min(AQ_BONUS_POUR_MAX, a.bonusPours + 1);
    return true;
}

// Energy Orbs and kills inside the ring share one extension cap
function _aqExtendAmphora(state, ms) {
    const a = state.amphora;
    if (a.phase !== 'active') return 0;
    const room = AQ_AMPHORA_ORB_EXTEND_MAX_MS - a.extendMs;
    if (room <= 0) return 0;
    const add = Math.min(room, ms);
    a.extendMs += add;
    a.maxLifeMs += add;
    return add;
}

function _aqExtendAmphoraFromOrb(state) {
    return _aqExtendAmphora(state, AQ_AMPHORA_ORB_EXTEND_MS);
}

function _aqApplyMark(state, enemy, pole, atk, cap, canChargeAmphora, onBreak) {
    if (!enemy || (pole !== AQ_POLE_NEG && pole !== AQ_POLE_POS)) return 'none';
    const hasMark = enemy._aqPole !== 0 && (enemy._aqPoleEnd || 0) > state.clock;
    if (hasMark && enemy._aqPole !== pole) {
        if (state.clock >= (enemy._aqBreakCdEnd || 0)) {
            enemy._aqPole = 0;
            enemy._aqPoleEnd = 0;
            enemy._aqBreakCdEnd = state.clock + AQ_BREAK_ENEMY_CD_MS;
            _aqAddSurgeStack(state, cap);
            if (canChargeAmphora && state.amphora.phase === 'idle') {
                state.charge = Math.min(AQ_AMPHORA_CHARGE_MAX, state.charge + AQ_AMPHORA_BREAK_CHARGE);
            }
            const dmg = AQ_BREAK_END_ATK * atk + AQ_BREAK_END_HP_PCT * (enemy.maxHp || 0);
            if (typeof onBreak === 'function') onBreak('single', enemy, null, dmg, 0, []);
            return 'break';
        }
    }
    enemy._aqPole = pole;
    enemy._aqPoleEnd = state.clock + AQ_MARK_DURATION_MS;
    return 'mark';
}

const _aqNegScratch = [];
const _aqPosScratch = [];
const _aqPairScratch = [];
const _aqLineScratch = [];

function _aqScanPairs(state, enemyList, atk, cap, canChargeAmphora, targetableFn, onBreak) {
    _aqNegScratch.length = 0;
    _aqPosScratch.length = 0;
    for (let i = 0; i < enemyList.length; i++) {
        const e = enemyList[i];
        if (!_aqIsValidTarget(e, targetableFn)) continue;
        if (!e._aqPole || (e._aqPoleEnd || 0) <= state.clock) continue;
        if (state.clock < (e._aqBreakCdEnd || 0)) continue;
        if (e._aqPole === AQ_POLE_NEG) _aqNegScratch.push(e);
        else if (e._aqPole === AQ_POLE_POS) _aqPosScratch.push(e);
    }
    if (_aqNegScratch.length === 0 || _aqPosScratch.length === 0) return 0;

    const maxDistSq = AQ_BREAK_PAIR_RANGE * AQ_BREAK_PAIR_RANGE;
    _aqPairScratch.length = 0;
    for (let i = 0; i < _aqNegScratch.length; i++) {
        const a = _aqNegScratch[i];
        for (let j = 0; j < _aqPosScratch.length; j++) {
            const b = _aqPosScratch[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d2 = dx * dx + dy * dy;
            if (d2 <= maxDistSq) _aqPairScratch.push({ a, b, d2 });
        }
    }
    if (_aqPairScratch.length === 0) return 0;
    _aqPairScratch.sort((u, v) => u.d2 - v.d2);

    let fired = 0;
    for (let p = 0; p < _aqPairScratch.length && fired < AQ_BREAK_MAX_PAIRS; p++) {
        const pair = _aqPairScratch[p];
        const a = pair.a;
        const b = pair.b;
        if (!a._aqPole || !b._aqPole) continue;
        if (state.clock < (a._aqBreakCdEnd || 0) || state.clock < (b._aqBreakCdEnd || 0)) continue;

        a._aqPole = 0;
        a._aqPoleEnd = 0;
        b._aqPole = 0;
        b._aqPoleEnd = 0;
        a._aqBreakCdEnd = state.clock + AQ_BREAK_ENEMY_CD_MS;
        b._aqBreakCdEnd = state.clock + AQ_BREAK_ENEMY_CD_MS;

        _aqAddSurgeStack(state, cap);
        if (canChargeAmphora && state.amphora.phase === 'idle') {
            state.charge = Math.min(AQ_AMPHORA_CHARGE_MAX, state.charge + AQ_AMPHORA_BREAK_CHARGE);
        }

        const dmgA = AQ_BREAK_END_ATK * atk + AQ_BREAK_END_HP_PCT * (a.maxHp || 0);
        const dmgB = AQ_BREAK_END_ATK * atk + AQ_BREAK_END_HP_PCT * (b.maxHp || 0);
        const lineDmg = AQ_BREAK_LINE_ATK * atk;

        _aqLineScratch.length = 0;
        for (let k = 0; k < enemyList.length; k++) {
            const c = enemyList[k];
            if (c === a || c === b || !_aqIsValidTarget(c, targetableFn)) continue;
            const d = _aqDistToSegment(c.x, c.y, a.x, a.y, b.x, b.y);
            if (d <= (c.size || 20) * 0.5 + AQ_BREAK_BEAM_HALF_W) _aqLineScratch.push(c);
        }
        if (typeof onBreak === 'function') {
            onBreak('pair', a, b, dmgA, dmgB, _aqLineScratch.slice(), lineDmg);
        }
        fired++;
    }
    return fired;
}

// Runtime singleton and bridge to game globals.
const _aqState = _aqCreateState();
if (typeof window !== 'undefined') window._aqState = _aqState;

function _aqCanTargetLive(e) {
    return _aqIsValidTarget(e, typeof _teslaBoltTargetable === 'function' ? _teslaBoltTargetable : null);
}

function _aqSyncPlayerAtk() {
    if (typeof player === 'undefined' || typeof PLAYER_BASE_ATK === 'undefined') return;
    if (typeof _playerAtkWaveMult !== 'function' || typeof _sigilAtkMult !== 'function') return;
    if (typeof _playerAtkDebuffMult !== 'function' || typeof _playerAtkBuffMult !== 'function') return;
    player.atk = PLAYER_BASE_ATK * _playerAtkWaveMult(_waveNumber) * _sigilAtkMult() * _playerAtkDebuffMult() * _playerAtkBuffMult();
}

function _aqPlaySfx(tag, soundId, x, y, minGapMs) {
    if (typeof window === 'undefined' || !window.AudioMgr) return;
    const prev = _aqState.lastSfxAt[tag] || -1000;
    if (_aqState.clock - prev < minGapMs) return;
    _aqState.lastSfxAt[tag] = _aqState.clock;
    if (Number.isFinite(x) && Number.isFinite(y) && typeof window.AudioMgr.playSfxAt === 'function') {
        window.AudioMgr.playSfxAt(soundId, x, y);
    } else if (typeof window.AudioMgr.playSfx === 'function') {
        window.AudioMgr.playSfx(soundId);
    }
}

function _aqDealHit(target, dmg, statSrc, fromX, fromY, extraProps) {
    if (!target || !(dmg > 0) || !Number.isFinite(dmg)) return false;
    if (typeof dealDamage !== 'function') return false;
    const props = {
        damage: dmg,
        _statSrc: statSrc,
        _aqNoMark: true,
        _noHitSfx: true,
    };
    if (extraProps) {
        for (const k in extraProps) props[k] = extraProps[k];
    }
    // every hit of this sigil pierces, apart from the Break endpoints which are true damage
    if (!props.isTrueDamage) props.isPiercing = true;
    if (typeof checkMarchosiasArcBarrier === 'function' && Number.isFinite(fromX) && Number.isFinite(fromY)) {
        if (checkMarchosiasArcBarrier(target, props, fromX, fromY)) return false;
    } else if (typeof _soakIntoArcBarrier === 'function' && target.type === 'marchosias') {
        if (_soakIntoArcBarrier(target, props)) return false;
    }
    dealDamage(target, props);
    return true;
}

const AQ_TRUE_HIT = { isTrueDamage: true };

function _aqHandleBreak(kind, a, b, dmgA, dmgB, lineHits, lineDmg) {
    _aqSyncPlayerAtk();
    if (typeof _aqEmitSurgeVfx === 'function' && typeof player !== 'undefined') _aqEmitSurgeVfx(player.x, player.y, _aqState.surgeStacks, false);
    if (typeof _aqEmitChargeVfx === 'function' && _aqState.amphora.phase === 'idle' && typeof _hasBuff === 'function' && _hasBuff('thien_ha_quan_dinh')) {
        _aqEmitChargeVfx(a.x, a.y);
        if (kind !== 'single' && b) _aqEmitChargeVfx(b.x, b.y);
    }
    if (kind === 'single') {
        _aqDealHit(a, dmgA, AQ_STAT_BREAK, a.x, a.y, AQ_TRUE_HIT);
        if (typeof _aqEmitBreakVfx === 'function') _aqEmitBreakVfx(a.x, a.y, a.x, a.y, true);
        _aqPlaySfx('break', 'aquarius-polarity-break', a.x, a.y, 90);
        return;
    }
    const blockedAB = typeof _chainBlocked === 'function' && (_chainBlocked(a, b) || _chainBlocked(b, a));
    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    _aqDealHit(a, dmgA, AQ_STAT_BREAK, midX, midY, AQ_TRUE_HIT);
    if (!blockedAB) _aqDealHit(b, dmgB, AQ_STAT_BREAK, midX, midY, AQ_TRUE_HIT);
    if (lineHits && lineHits.length > 0 && lineDmg > 0) {
        for (let i = 0; i < lineHits.length; i++) {
            const c = lineHits[i];
            if (typeof _chainBlocked === 'function' && (_chainBlocked(a, c) || _chainBlocked(b, c))) continue;
            _aqDealHit(c, lineDmg, AQ_STAT_BREAK, midX, midY);
        }
    }
    if (typeof _aqEmitBreakVfx === 'function') _aqEmitBreakVfx(a.x, a.y, b.x, b.y, false);
    _aqPlaySfx('break', 'aquarius-polarity-break', midX, midY, 90);
}

function _aqAmphoraDmgMult(enemy) {
    return (typeof _isCCImmune === 'function' && _isCCImmune(enemy)) ? AQ_AMPHORA_CC_IMMUNE_BONUS : 1;
}

// the drawn ring is the reach of the lashes and pulses, an enemy counts once its edge is inside
function _aqInZone(a, e) {
    return Math.hypot(e.x - a.x, e.y - a.y) <= a.radius + (e.size || 20) * 0.5;
}

function _aqFireAmphoraLash(a, atk, hasTwinPole) {
    if (typeof enemies === 'undefined') return;
    const inRange = [];
    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!_aqCanPourOn(e) || !_aqInZone(a, e)) continue;
        inRange.push({ e, d: Math.hypot(e.x - a.x, e.y - a.y) });
    }
    if (inRange.length === 0) return;
    inRange.sort((u, v) => u.d - v.d);
    const count = Math.min(AQ_LASH_MAX_TARGETS, inRange.length);
    const cap = typeof _stackCap === 'function' ? _stackCap('aquariusSurge') : AQ_SURGE_MAX_STACKS;
    for (let i = 0; i < count; i++) {
        const t = inRange[i].e;
        const dmg = (AQ_LASH_ATK * atk + AQ_LASH_HP_PCT * (t.maxHp || 0)) * _aqAmphoraDmgMult(t);
        _aqDealHit(t, dmg, AQ_STAT_AMPHORA, a.x, a.y);
        if (typeof _aqEmitLashVfx === 'function') _aqEmitLashVfx(a.x, a.y, t.x, t.y, a.pole, i);
        if (hasTwinPole && t.hp > 0 && !t._markedForDeath) _aqApplyMark(_aqState, t, a.pole, atk, cap, false, _aqHandleBreak);
    }
    _aqPlaySfx('lash', 'aquarius-lash', a.x, a.y, 260);
}

// on screen and not hidden behind a Uriel barrier, so a pour is never spent on nothing
function _aqCanPourOn(e) {
    if (!_aqCanTargetLive(e)) return false;
    if (typeof canvas !== 'undefined' && (e.x < 0 || e.x > canvas.width || e.y < 0 || e.y > canvas.height)) return false;
    return !(typeof _urielBarrierShields === 'function' && _urielBarrierShields(e));
}

function _aqPickPourTarget(list, canPourOn) {
    let best = null;
    for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (canPourOn(e) && (!best || e.hp > best.hp)) best = e;
    }
    return best;
}

// keeps the locked target while it lasts and remembers where the stream lands
function _aqTrackPourTarget(a) {
    if (typeof enemies === 'undefined') return null;
    if (!a.pourTarget || !_aqCanPourOn(a.pourTarget)) a.pourTarget = _aqPickPourTarget(enemies, _aqCanPourOn);
    if (a.pourTarget) {
        a.pourX = a.pourTarget.x;
        a.pourY = a.pourTarget.y;
    }
    return a.pourTarget;
}

function _aqFireAmphoraPour(a, atk, hasTwinPole) {
    if (!_aqTrackPourTarget(a)) return;
    const cap = typeof _stackCap === 'function' ? _stackCap('aquariusSurge') : AQ_SURGE_MAX_STACKS;
    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!_aqCanTargetLive(e)) continue;
        if (Math.hypot(e.x - a.pourX, e.y - a.pourY) > AQ_POUR_SPLASH_R + (e.size || 20) * 0.5) continue;
        const dmg = (AQ_POUR_ATK * atk + AQ_POUR_HP_PCT * (e.maxHp || 0)) * _aqAmphoraDmgMult(e);
        _aqDealHit(e, dmg, AQ_STAT_AMPHORA, a.pourX, 0);
        if (hasTwinPole && e.hp > 0 && !e._markedForDeath) {
            _aqApplyMark(_aqState, e, a.pole, atk, cap, false, _aqHandleBreak);
        }
    }
    a.pourActiveMs = AQ_POUR_ACTIVE_MS;
    if (typeof _aqEmitPourVfx === 'function') _aqEmitPourVfx(a.pourX, a.pourY, AQ_POUR_SPLASH_R, a.pole);
    _aqPlaySfx('pour', 'aquarius-pour', a.pourX, a.pourY, 300);
}

function _aqFireAmphoraPulse(a, atk, hasTwinPole) {
    if (typeof enemies === 'undefined') return;
    const cap = typeof _stackCap === 'function' ? _stackCap('aquariusSurge') : AQ_SURGE_MAX_STACKS;
    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!_aqCanPourOn(e) || !_aqInZone(a, e)) continue;
        const dmg = AQ_PULSE_ATK * atk * _aqAmphoraDmgMult(e);
        _aqDealHit(e, dmg, AQ_STAT_AMPHORA, a.x, a.y);
        if (hasTwinPole && e.hp > 0 && !e._markedForDeath) {
            _aqApplyMark(_aqState, e, a.pole, atk, cap, false, _aqHandleBreak);
        }
    }
    if (typeof _aqEmitPulseVfx === 'function') _aqEmitPulseVfx(a.x, a.y, a.radius, a.pole);
    _aqPlaySfx('pulse', 'aquarius-pole-pulse', a.x, a.y, 400);
}

// with fewer enemies than strikes they take turns, up to a few strikes each
function _aqSpreadStrikes(sorted, count, perTarget) {
    const out = [];
    const total = Math.min(count, sorted.length * perTarget);
    for (let i = 0; i < total; i++) out.push(sorted[i % sorted.length]);
    return out;
}

function _aqSelectFinaleTargets() {
    if (typeof enemies === 'undefined') return [];
    const list = [];
    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!_aqCanTargetLive(e)) continue;
        list.push(e);
    }
    list.sort((u, v) => (v.hp || 0) - (u.hp || 0));
    return _aqSpreadStrikes(list, AQ_FINALE_MAX_TARGETS, AQ_FINALE_STRIKES_PER_TARGET);
}

function _aqUpdateSkillGSynergy(a, deltaTime, atk) {
    if (typeof teslaCoils !== 'undefined' && teslaCoils.length > 0) {
        const liveNow = typeof performance !== 'undefined' ? performance.now() : 0;
        const stackMax = typeof TESLA_STACK_MAX !== 'undefined' ? TESLA_STACK_MAX : 5;
        const stackMs = typeof TESLA_STACK_MS !== 'undefined' ? TESLA_STACK_MS : 3500;
        for (let i = 0; i < teslaCoils.length; i++) {
            const coil = teslaCoils[i];
            if (!coil || coil.hp <= 0) continue;
            const d = Math.hypot(coil.x - a.x, coil.y - a.y);
            if (d > a.radius + (coil.size || 20)) continue;
            if (!a.resonatedCoils.has(coil.id)) {
                a.resonatedCoils.add(coil.id);
                coil.stackCount = stackMax;
                coil.stackExpireAt = liveNow + stackMs;
                if (typeof _aqEmitCoilResonanceVfx === 'function') _aqEmitCoilResonanceVfx(a.x, a.y, coil.x, coil.y);
            }
            const tPrev = (a.coilLinkTimers.get(coil.id) || 0) + deltaTime;
            if (tPrev >= AQ_COIL_LINK_INTERVAL_MS) {
                a.coilLinkTimers.set(coil.id, tPrev - AQ_COIL_LINK_INTERVAL_MS);
                if (typeof enemies !== 'undefined') {
                    for (let j = 0; j < enemies.length; j++) {
                        const e = enemies[j];
                        if (!_aqCanTargetLive(e)) continue;
                        const segD = _aqDistToSegment(e.x, e.y, a.x, a.y, coil.x, coil.y);
                        if (segD <= (e.size || 20) * 0.5 + 12) {
                            const dmg = AQ_COIL_LINK_ATK * atk * _aqAmphoraDmgMult(e);
                            _aqDealHit(e, dmg, AQ_STAT_AMPHORA, a.x, a.y);
                        }
                    }
                }
            } else {
                a.coilLinkTimers.set(coil.id, tPrev);
            }
        }
    }

    if (typeof energyOrbs !== 'undefined' && energyOrbs.length > 0) {
        for (let i = energyOrbs.length - 1; i >= 0; i--) {
            const orb = energyOrbs[i];
            if (!orb || orb.linkedTo || orb.isMerging) continue;
            const d = Math.hypot(orb.x - a.x, orb.y - a.y);
            if (d <= a.radius + (orb.size || 12)) {
                const addedMs = _aqExtendAmphoraFromOrb(_aqState);
                if (typeof _aqEmitOrbSiphonVfx === 'function') _aqEmitOrbSiphonVfx(orb.x, orb.y, a.x, a.y, 0, a.drunk);
                if (addedMs > 0 && typeof _aqEmitExtendVfx === 'function') _aqEmitExtendVfx(a.x, a.y, addedMs);
                _aqPlaySfx('orb', 'tesla-coil-form', orb.x, orb.y, 180);
                energyOrbs.splice(i, 1);
            }
        }
    }
}

function _aqUpdateAmphora(deltaTime, hasTwinPole, hasLibation) {
    const a = _aqState.amphora;
    if (a.phase === 'idle') {
        if (hasLibation) _aqPassiveCharge(_aqState, deltaTime);
        if (hasLibation && _aqState.charge >= AQ_AMPHORA_CHARGE_MAX && typeof player !== 'undefined') {
            const ch = typeof canvas !== 'undefined' ? canvas.height : 900;
            _aqStartAmphoraSummon(_aqState, player.x, player.y, ch);
            _aqPlaySfx('summon', 'aquarius-summon', a.x, a.y, 500);
        }
        return;
    }

    const atk = typeof player !== 'undefined' ? (player.atk || 0) : 0;
    const cw = typeof canvas !== 'undefined' ? canvas.width : 1280;
    const ch = typeof canvas !== 'undefined' ? canvas.height : 900;
    const isPhone = typeof window !== 'undefined' && window._deviceTier === 'phone';
    const gOn = typeof skillGActive !== 'undefined' && !!skillGActive;
    a.radius = _aqComputeZoneRadius(AQ_AMPHORA_RADIUS, gOn, cw, isPhone);

    if (a.phase === 'telegraph') {
        a.phaseMs += deltaTime;
        if (typeof player !== 'undefined') {
            const t = Math.min(1, a.phaseMs / AQ_AMPHORA_TELEGRAPH_MS);
            const ease = 1 - Math.pow(1 - t, 3);
            a.startX = player.x;
            a.x = player.x;
            a.y = player.y + 34 - (34 + AQ_AMPHORA_START_OFFSET_Y) * ease;
            a.startY = player.y - AQ_AMPHORA_START_OFFSET_Y;
            a.targetY = Math.min(a.startY, ch * AQ_AMPHORA_TARGET_Y_FRAC);
        }
        a.pole = -_aqState.pole;
        a.poleBlend = -_aqState.poleBlend;
        if (a.phaseMs >= AQ_AMPHORA_TELEGRAPH_MS) {
            a.phase = 'active';
            a.phaseMs = 0;
            a.lifeMs = 0;
            a.x = a.startX;
            a.y = a.startY;
            if (typeof _aqEmitSummonBurstVfx === 'function') _aqEmitSummonBurstVfx(a.x, a.y, a.radius);
        }
        return;
    }

    if (a.phase === 'active') {
        a.lifeMs += deltaTime;
        a.phaseMs += deltaTime;
        if (a.pulseCdMs > 0) a.pulseCdMs = Math.max(0, a.pulseCdMs - deltaTime);
        if (a.pourActiveMs > 0) a.pourActiveMs = Math.max(0, a.pourActiveMs - deltaTime);

        // Steady upward rise over 8s toward 12% screen height, stopping beneath any Uriel barrier.
        const riseT = Math.min(1, a.lifeMs / AQ_AMPHORA_DURATION_MS);
        const wantY = a.startY + (a.targetY - a.startY) * riseT;
        const blocked = typeof _urielBarrierBlocksPoint === 'function' && _urielBarrierBlocksPoint(a.x, wantY - 26);
        if (!blocked) {
            a.y = wantY;
            a.stoppedByBarrier = false;
        } else {
            a.stoppedByBarrier = true;
        }

        // Hold the pole opposite the ship; emit a pulse when it switches (1200ms cooldown).
        if (a.pole !== -_aqState.pole) {
            a.pole = -_aqState.pole;
            if (a.pulseCdMs <= 0) {
                a.pulseCdMs = AQ_PULSE_CD_MS;
                _aqFireAmphoraPulse(a, atk, hasTwinPole);
            }
        }
        a.poleBlend += (a.pole - a.poleBlend) * Math.min(1, deltaTime / 200);

        // Slow enemies inside the zone and drink their bullets (CC-immune enemies ignore the slow in the movement loop).
        if (typeof enemies !== 'undefined') {
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                if (!e || e.hp <= 0 || e.type === 'abyssal_chain' || e.type === 'veilshroud_echo') continue;
                const d = Math.hypot(e.x - a.x, e.y - a.y);
                if (e.type && e.type.startsWith('enemy_bullet')) {
                    // Goliath's shots pass, as they do through Mountainfall
                    if (d <= a.radius && !(typeof _capIsGoliath === 'function' && _capIsGoliath(e))) {
                        e.hp = 0;
                        const earnedPour = _aqDrink(a);
                        if (typeof _aqEmitOrbSiphonVfx === 'function') _aqEmitOrbSiphonVfx(e.x, e.y, a.x, a.y, 1, a.drunk);
                        if (earnedPour && typeof _aqEmitBonusPourReadyVfx === 'function') _aqEmitBonusPourReadyVfx(a.x, a.y, a.bonusPours, a.pole);
                    }
                    continue;
                }
                if (d <= a.radius + (e.size || 20) * 0.5) {
                    e._aqSlowEnd = _aqState.clock + 180;
                }
            }
        }

        // Lightning lash every 400ms.
        a.lashMs += deltaTime;
        while (a.lashMs >= AQ_LASH_INTERVAL_MS) {
            a.lashMs -= AQ_LASH_INTERVAL_MS;
            _aqFireAmphoraLash(a, atk, hasTwinPole);
        }

        // Pour every 2000ms onto the highest HP enemy, with a 350ms tilt telegraph toward it.
        const pourSide = a.pourX >= a.x ? 1 : -1;
        if (a.pourTelegraphMs > 0) {
            a.pourTelegraphMs -= deltaTime;
            _aqTrackPourTarget(a);
            const prog = 1 - Math.max(0, a.pourTelegraphMs) / AQ_POUR_TELEGRAPH_MS;
            a.pourTilt = prog * 0.55 * pourSide;
            if (a.pourTelegraphMs <= 0) {
                a.pourTelegraphMs = 0;
                _aqFireAmphoraPour(a, atk, hasTwinPole);
            }
        } else {
            a.pourMs += deltaTime;
            if (a.pourActiveMs > 0) {
                if (a.pourTarget && _aqCanPourOn(a.pourTarget)) {
                    a.pourX = a.pourTarget.x;
                    a.pourY = a.pourTarget.y;
                }
                a.pourTilt += (0.42 * pourSide - a.pourTilt) * Math.min(1, deltaTime / 90);
            } else {
                a.pourTilt *= Math.max(0, 1 - deltaTime / 160);
            }
            // a full vessel waits for a target instead of wasting the cycle
            const regular = a.pourMs >= AQ_POUR_INTERVAL_MS - AQ_POUR_TELEGRAPH_MS;
            if (regular || (a.bonusPours > 0 && a.pourActiveMs <= 0)) {
                a.pourTarget = null;
                if (_aqTrackPourTarget(a)) {
                    if (regular) a.pourMs = 0;
                    else {
                        a.bonusPours--;
                        a.pourMs += AQ_POUR_TELEGRAPH_MS; // an extra pour never delays the regular one
                    }
                    a.pourTelegraphMs = AQ_POUR_TELEGRAPH_MS;
                    _aqPlaySfx('tilt', 'aquarius-pour-tilt', a.x, a.y, 300);
                }
            }
        }

        _aqUpdateSkillGSynergy(a, deltaTime, atk);

        if (a.lifeMs >= a.maxLifeMs) {
            a.phase = 'cracking';
            a.phaseMs = 0;
            // one clip covers the cracking and the burst into the constellation
            _aqPlaySfx('shatter', 'aquarius-shatter', a.x, a.y, 300);
            a.pourTelegraphMs = 0;
            a.pourActiveMs = 0;
            a.pourTarget = null;
            if (typeof _aqEmitCrackStartVfx === 'function') _aqEmitCrackStartVfx(a.x, a.y);
        }
        return;
    }

    if (a.phase === 'cracking') {
        a.phaseMs += deltaTime;
        if (a.phaseMs >= AQ_CRACK_MS) {
            a.phase = 'constellation';
            a.phaseMs = 0;
            a.finaleTargets = _aqSelectFinaleTargets();
            a.finaleIndex = 0;
            a.finaleTimerMs = 0;
            a.finaleDone = false;
            if (typeof _aqEmitShatterVfx === 'function') _aqEmitShatterVfx(a.x, a.y);
            if (typeof _setShake === 'function') _setShake(7, 260);
        }
        return;
    }

    if (a.phase === 'constellation') {
        a.phaseMs += deltaTime;
        if (a.phaseMs >= AQ_CONSTELLATION_MS && !a.finaleDone) {
            a.finaleTimerMs += deltaTime;
            while (a.finaleIndex < a.finaleTargets.length && a.finaleTimerMs >= a.finaleIndex * AQ_FINALE_STAGGER_MS) {
                const target = a.finaleTargets[a.finaleIndex];
                a.finaleIndex++;
                if (!target || !_aqCanTargetLive(target)) continue;
                const dmg = (AQ_FINALE_ATK * atk + AQ_FINALE_HP_PCT * (target.maxHp || 0)) * _aqAmphoraDmgMult(target);
                _aqDealHit(target, dmg, AQ_STAT_AMPHORA, target.x, 0);
                if (typeof _aqEmitFinaleStrikeVfx === 'function') _aqEmitFinaleStrikeVfx(target.x, target.y, a.finaleIndex);
                if (typeof _setShake === 'function') _setShake(6, 160);
                _aqPlaySfx('strike', 'aquarius-strike', target.x, target.y, 110);
            }
            if (a.finaleIndex >= a.finaleTargets.length) {
                a.finaleDone = true;
            }
        }
        const totalEnd = AQ_CONSTELLATION_MS + Math.max(1, a.finaleTargets.length) * AQ_FINALE_STAGGER_MS + 420;
        if (a.phaseMs >= totalEnd) {
            a.phase = 'idle';
            a.phaseMs = 0;
            a.resonatedCoils.clear();
            a.coilLinkTimers.clear();
            a.finaleTargets.length = 0;
        }
    }
}

let _aqIdleSoundOn = false;
function _aqSetIdleSound(on) {
    const mgr = typeof window !== 'undefined' ? window.AudioMgr : null;
    if (!mgr || !mgr.startAquariusIdle) return;
    if (on) mgr.startAquariusIdle();
    else if (_aqIdleSoundOn) mgr.stopAquariusIdle();
    _aqIdleSoundOn = on;
}

function _aqUpdate(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime <= 0) return;
    const t0 = (typeof window !== 'undefined' && window._aqPerfOn && typeof performance !== 'undefined') ? performance.now() : 0;

    const hasTwinPole = typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an');
    const hasLibation = typeof _hasBuff === 'function' && _hasBuff('thien_ha_quan_dinh');
    if (!hasTwinPole && !hasLibation) {
        if (_aqState.clock > 0 || _aqState.surgeStacks > 0 || _aqState.charge > 0 || _aqState.amphora.phase !== 'idle') {
            _aqReset();
        }
        return;
    }

    _aqState.clock += deltaTime;

    if (typeof player !== 'undefined') {
        if (_aqStepPolarity(_aqState, player.x, deltaTime) && typeof _aqEmitPoleFlipVfx === 'function') {
            _aqEmitPoleFlipVfx(player.x, player.y, _aqState.pole);
        }
    }

    if (_aqStepSurge(_aqState, deltaTime)) {
        _aqSyncPlayerAtk();
        if (typeof _aqEmitSurgeVfx === 'function' && typeof player !== 'undefined') _aqEmitSurgeVfx(player.x, player.y, 0, true);
    }

    if (hasTwinPole && typeof enemies !== 'undefined' && typeof player !== 'undefined') {
        if (typeof _aqEmitMarkExpireVfx === 'function') {
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                if (!e || e.hp <= 0 || !e._aqPole || !e._aqPoleEnd) continue;
                if (_aqState.clock >= e._aqPoleEnd && e._aqExpireVfxAt !== e._aqPoleEnd) {
                    e._aqExpireVfxAt = e._aqPoleEnd;
                    _aqEmitMarkExpireVfx(e.x, e.y, e._aqPole);
                }
            }
        }
        _aqState.pairScanMs += deltaTime;
        if (_aqState.pairScanMs >= AQ_BREAK_SCAN_MS) {
            _aqState.pairScanMs -= AQ_BREAK_SCAN_MS;
            const cap = typeof _stackCap === 'function' ? _stackCap('aquariusSurge') : AQ_SURGE_MAX_STACKS;
            _aqScanPairs(_aqState, enemies, player.atk || 0, cap, hasLibation, _aqCanTargetLive, _aqHandleBreak);
        }
    }

    if (hasLibation || _aqState.amphora.phase !== 'idle') {
        _aqUpdateAmphora(deltaTime, hasTwinPole, hasLibation);
    }
    _aqSetIdleSound(_aqState.amphora.phase === 'active');

    if (t0 > 0 && typeof _aqRecordPerf === 'function') {
        _aqRecordPerf('update', performance.now() - t0);
    }
}

function _aqTagPlayerBullet(bullet) {
    if (!bullet) return;
    if (typeof _hasBuff !== 'function' || !_hasBuff('luong_nghi_loi_an')) return;
    if (typeof window !== 'undefined' && window._runGameMode === 'showdown') return;
    bullet._aqPole = _aqState.pole;
    if (_aqState.unchangedMs >= 2500 && ++_aqState.autoPoleShots >= 8) {
        _aqState.autoPoleShots = 0;
        _aqState.pole = -_aqState.pole;
        if (typeof _aqEmitPoleFlipVfx === 'function') _aqEmitPoleFlipVfx(player.x, player.y, _aqState.pole);
    }
}

function _aqOnShipBulletHit(enemy, source) {
    if (!enemy || !source || source._aqNoMark) return;
    if (typeof window !== 'undefined' && window._runGameMode === 'showdown') return;
    if (typeof _hasBuff !== 'function' || !_hasBuff('luong_nghi_loi_an')) return;
    if (source.type !== 'player_auto' && source.type !== 'player_charged') return;
    if (!_aqCanTargetLive(enemy)) return;
    const pole = source._aqPole === AQ_POLE_POS ? AQ_POLE_POS : (source._aqPole === AQ_POLE_NEG ? AQ_POLE_NEG : _aqState.pole);
    const atk = typeof player !== 'undefined' ? (player.atk || 0) : 0;
    const cap = typeof _stackCap === 'function' ? _stackCap('aquariusSurge') : AQ_SURGE_MAX_STACKS;
    const hasLibation = _hasBuff('thien_ha_quan_dinh');
    _aqApplyMark(_aqState, enemy, pole, atk, cap, hasLibation, _aqHandleBreak);
}

function _aqOnEnemyKill(enemy) {
    if (typeof window !== 'undefined' && window._runGameMode === 'showdown') return;
    if (typeof _hasBuff !== 'function' || !_hasBuff('thien_ha_quan_dinh')) return;
    if (!_aqIsChargeEnemy(enemy)) return;
    const a = _aqState.amphora;
    if (a.phase === 'active' && _aqInZone(a, enemy)) {
        const killExt = _aqExtendAmphora(_aqState, AQ_AMPHORA_KILL_EXTEND_MS);
        if (killExt > 0) {
            if (typeof _aqEmitOrbSiphonVfx === 'function') _aqEmitOrbSiphonVfx(enemy.x, enemy.y, a.x, a.y, 2, a.drunk);
            if (typeof _aqEmitExtendVfx === 'function') _aqEmitExtendVfx(a.x, a.y, killExt);
        }
    }
    const px = typeof player !== 'undefined' ? player.x : 0;
    const py = typeof player !== 'undefined' ? player.y : 0;
    const ch = typeof canvas !== 'undefined' ? canvas.height : 900;
    if (a.phase === 'idle' && typeof _aqEmitChargeVfx === 'function') _aqEmitChargeVfx(enemy.x, enemy.y);
    if (_aqAddCharge(_aqState, AQ_AMPHORA_KILL_CHARGE, true, px, py, ch)) {
        if (typeof _aqEmitSummonStartVfx === 'function') _aqEmitSummonStartVfx(px, py, _aqState.amphora.radius);
        _aqPlaySfx('summon', 'aquarius-summon', px, py, 500);
    }
}

function _aqOnOverkill(enemy, overkill) {
    if (typeof window !== 'undefined' && window._runGameMode === 'showdown') return;
    if (typeof _hasBuff !== 'function' || !_hasBuff('thien_ha_quan_dinh')) return;
    if (!_aqIsChargeEnemy(enemy)) return;
    const gain = _aqComputeOverkillCharge(overkill, enemy.maxHp || 0);
    if (gain <= 0) return;
    const px = typeof player !== 'undefined' ? player.x : 0;
    const py = typeof player !== 'undefined' ? player.y : 0;
    const ch = typeof canvas !== 'undefined' ? canvas.height : 900;
    if (_aqAddCharge(_aqState, gain, true, px, py, ch)) {
        if (typeof _aqEmitSummonStartVfx === 'function') _aqEmitSummonStartVfx(px, py, _aqState.amphora.radius);
        _aqPlaySfx('summon', 'aquarius-summon', px, py, 500);
    }
}

function _aqEnemySlowMult(enemy) {
    if (!enemy || !enemy._aqSlowEnd) return 1;
    return _aqState.clock < enemy._aqSlowEnd ? AQ_AMPHORA_SLOW_MULT : 1;
}

function _aqHasDebuff(enemy) {
    if (!enemy) return false;
    if (enemy._aqSlowEnd && _aqState.clock < enemy._aqSlowEnd) return true;
    if (enemy._aqPole && enemy._aqPoleEnd && _aqState.clock < enemy._aqPoleEnd) return true;
    return false;
}

function _aqBulletSlowMult(bullet) {
    if (!bullet || (typeof window !== 'undefined' && window._runGameMode === 'showdown')) return 1;
    let mul = 1;
    if (typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an') && typeof player !== 'undefined') {
        const dx = bullet.x - player.x;
        const dy = bullet.y - player.y;
        if (dx * dx + dy * dy <= AQ_SHIP_BULLET_SLOW_RADIUS * AQ_SHIP_BULLET_SLOW_RADIUS) {
            mul *= AQ_SHIP_BULLET_SLOW_MULT;
        }
    }
    const a = _aqState.amphora;
    if (a.phase === 'active') {
        const dx = bullet.x - a.x;
        const dy = bullet.y - a.y;
        if (dx * dx + dy * dy <= a.radius * a.radius) {
            mul *= AQ_AMPHORA_SLOW_MULT;
        }
    }
    return mul;
}

function _aqSurgeAtkMult() {
    if (typeof _hasBuff !== 'function' || !_hasBuff('luong_nghi_loi_an')) return 1;
    // stacks gained past 10 during Stack Overflow drop as soon as it ends
    if (typeof _stackCap === 'function') _aqState.surgeStacks = Math.min(_aqState.surgeStacks, _stackCap('aquariusSurge'));
    return _aqComputeSurgeMult(_aqState);
}

function _aqSkillGAtkMult() {
    if (typeof _hasBuff === 'function' && _hasBuff('luong_nghi_loi_an')) return AQ_SKILLG_ATK_MULT;
    return 1;
}

function _aqReset() {
    _aqResetState(_aqState);
    _aqSetIdleSound(false);
    if (typeof enemies !== 'undefined') {
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e) continue;
            e._aqPole = 0;
            e._aqPoleEnd = 0;
            e._aqBreakCdEnd = 0;
            e._aqSlowEnd = 0;
            e._aqOverkillCounted = false;
        }
    }
    if (typeof _aqResetVfx === 'function') _aqResetVfx();
    if (typeof document !== 'undefined') {
        const crest = document.getElementById('skillg-crest');
        if (crest) crest.classList.remove('aq-matrix');
    }
    _aqSyncPlayerAtk();
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        AQ_POLE_NEG, AQ_POLE_POS, AQ_POLE_DEADZONE_PX, AQ_POLE_SWITCH_DELAY_MS,
        AQ_MARK_DURATION_MS, AQ_BREAK_PAIR_RANGE, AQ_BREAK_SCAN_MS, AQ_BREAK_MAX_PAIRS,
        AQ_BREAK_BEAM_HALF_W, AQ_BREAK_END_ATK, AQ_BREAK_END_HP_PCT, AQ_BREAK_LINE_ATK,
        AQ_BREAK_ENEMY_CD_MS, AQ_SHIP_BULLET_SLOW_RADIUS, AQ_SHIP_BULLET_SLOW_MULT,
        AQ_SURGE_ATK_PER_STACK, AQ_SURGE_MAX_STACKS, AQ_SURGE_DURATION_MS,
        AQ_AMPHORA_CHARGE_MAX, AQ_AMPHORA_KILL_CHARGE, AQ_AMPHORA_PASSIVE_PER_SEC, _aqPassiveCharge, AQ_AMPHORA_OVERKILL_MAX,
        AQ_AMPHORA_BREAK_CHARGE, AQ_AMPHORA_TELEGRAPH_MS, AQ_AMPHORA_START_OFFSET_Y,
        AQ_AMPHORA_TARGET_Y_FRAC, AQ_AMPHORA_DURATION_MS, AQ_AMPHORA_ORB_EXTEND_MS,
        AQ_AMPHORA_ORB_EXTEND_MAX_MS, AQ_AMPHORA_KILL_EXTEND_MS, AQ_AMPHORA_RADIUS, AQ_AMPHORA_PHONE_MAX_WIDTH_FRAC,
        AQ_AMPHORA_SLOW_MULT, AQ_AMPHORA_CC_IMMUNE_BONUS, AQ_LASH_INTERVAL_MS,
        AQ_LASH_MAX_TARGETS, AQ_LASH_ATK, AQ_LASH_HP_PCT, AQ_POUR_INTERVAL_MS,
        AQ_POUR_TELEGRAPH_MS, AQ_POUR_ACTIVE_MS, AQ_POUR_SPLASH_R, AQ_POUR_ATK,
        AQ_POUR_HP_PCT, AQ_PULSE_CD_MS, AQ_PULSE_ATK, AQ_CRACK_MS,
        AQ_CONSTELLATION_MS, AQ_FINALE_MAX_TARGETS, AQ_FINALE_ATK, AQ_FINALE_HP_PCT,
        AQ_FINALE_STAGGER_MS, AQ_SKILLG_ATK_MULT, AQ_SKILLG_ZONE_BONUS,
        AQ_COIL_LINK_INTERVAL_MS, AQ_COIL_LINK_ATK, AQ_STAT_BREAK, AQ_STAT_AMPHORA,
        _aqCreateState, _aqResetState, _aqIsValidTarget, _aqIsChargeEnemy,
        _aqDistToSegment, _aqStepPolarity, _aqAddSurgeStack, _aqStepSurge,
        _aqComputeSurgeMult, _aqComputeOverkillCharge, _aqComputeZoneRadius,
        _aqStartAmphoraSummon, _aqAddCharge, _aqExtendAmphora, _aqExtendAmphoraFromOrb,
        _aqApplyMark, _aqScanPairs, _aqDrink, _aqSpreadStrikes,
    };
}
