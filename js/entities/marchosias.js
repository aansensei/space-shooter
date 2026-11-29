// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// js/entities/marchosias.js — real Marchosias: spawn (+ its parasite
// minion), the arc barrier absorb/break/counter-sword kit. Extracted from
// entities.js. Must load after entities.js and before main.js.

const MARCH_SWORD_WINDUP_MS = 750, MARCH_SWORD_CYCLE_MAX = 5, MARCH_SWORD_RADIUS = 88;

// Returns true if the hit was fully absorbed by the arcBarrier (false = passes through)
function checkMarchosiasArcBarrier(enemy, source, bx, by) {
    if (enemy.type !== 'marchosias' || !enemy.arcBarrier || enemy.arcBarrier.hp <= 0) return false;
    const bulletAngle = Math.atan2(by - enemy.y, bx - enemy.x);
    let diff = bulletAngle - enemy.arcBarrier.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) >= Math.PI / 4) return false; // outside 90° arc

    // Arc barrier has +15% evade (stacks on top of Mar's body evade)
    if (Math.random() < 0.15) {
        _marchBarrierContact(enemy, bx, by, 'evade');
        _tryTriggerMarchosiasCounter(enemy);
        addExplosion(enemy.x, enemy.y, enemy.size * 0.45, '#aaddff');
        return true;
    }

    const effectiveHp = enemy.arcBarrier.maxHp;

    // Piercing attacks (spirit arc, boomerang, overload laser) partially
    // penetrate: barrier still eats the large majority (70% of the raw hit),
    // body eats a flat 20% share that still runs through the caller's own
    // dealDamage - DR/shield/everything else applies normally to that share.
    // Exception: if this exact hit is what breaks the barrier, there's
    // nothing left standing between it and the body, so the body eats the
    // full remaining damage instead of just its usual 20% cut.
    if (source._barrierPiercing) {
        _marchBarrierContact(enemy, bx, by, 'pierce');
        let barrierDmg = Math.ceil((source.damage || 0) * 0.70 + effectiveHp * (source.percentDamage || 0) * 0.70);
        if (gloryForJusticeActive) barrierDmg = Math.ceil(barrierDmg * 1.55); // docs/combat-scaling-rebalance.md Part 3
        barrierDmg = Math.min(barrierDmg, Math.ceil(enemy.arcBarrier.hp * 0.35));
        // docs/combat-scaling-rebalance.md Part 3: 3% of the actual barrier
        // loss, rate-capped at 2% of body Max HP per rolling 1s.
        const barrierHeal = _goliathDrawBucket(enemy, '_barrierRepairTokens', '_barrierRepairAt', 0.02 * enemy.maxHp, 1000, barrierDmg * 0.03);
        const barrierWasAlive = enemy.arcBarrier.hp > 0;
        enemy.arcBarrier.hp = Math.max(0, enemy.arcBarrier.hp - barrierDmg + barrierHeal);
        _applyArcBarrierBodyHeal(enemy, barrierDmg);
        const barrierBroke = barrierWasAlive && enemy.arcBarrier.hp <= 0;
        if (barrierBroke) {
            _triggerArcBarrierBreak(enemy);
            // Barrier just broke from this hit - leave source.damage/percentDamage untouched so the body takes the full amount.
        } else {
            source.damage = Math.ceil((source.damage || 0) * 0.20);
            if (source.percentDamage) source.percentDamage = source.percentDamage * 0.20;
        }
        if (Math.random() < 0.25) _tryTriggerMarchosiasCounter(enemy);
        createParticles(bx, by, 3, '#aaffaa', 1, 4);
        return false; // passes through, fully or at a reduced 20% depending on whether the barrier just broke
    }

    // Normal attack: fully absorbed by barrier, nothing reaches the body
    return _soakIntoArcBarrier(enemy, source, bx, by);
}

// Soaks a hit into the arc barrier with no facing check: the barrier takes 40% of it, at most 35% of its current HP, and nothing
// reaches the body. Chain lightning and Last Ward use it too, since an arc or a damage tick has no direction to check.
function _soakIntoArcBarrier(enemy, source, bx, by) {
    if (enemy.type !== 'marchosias' || !enemy.arcBarrier || enemy.arcBarrier.hp <= 0) return false;
    _marchBarrierContact(enemy, bx, by, 'soak');
    const effectiveHp = enemy.arcBarrier.maxHp;
    let dmg = Math.ceil((source.damage || 0) + (effectiveHp * (source.percentDamage || 0)));
    if (gloryForJusticeActive) dmg = Math.ceil(dmg * 1.55); // docs/combat-scaling-rebalance.md Part 3
    dmg = Math.ceil(dmg * 0.40);
    dmg = Math.min(dmg, Math.ceil(enemy.arcBarrier.hp * 0.35));
    // docs/combat-scaling-rebalance.md Part 3: 3% of the actual barrier
    // loss, rate-capped at 2% of body Max HP per rolling 1s.
    const barrierHeal = _goliathDrawBucket(enemy, '_barrierRepairTokens', '_barrierRepairAt', 0.02 * enemy.maxHp, 1000, dmg * 0.03);
    const barrierWasAlive = enemy.arcBarrier.hp > 0;
    enemy.arcBarrier.hp = Math.max(0, enemy.arcBarrier.hp - dmg + barrierHeal);
    _applyArcBarrierBodyHeal(enemy, dmg);
    if (Math.random() < 0.25) _tryTriggerMarchosiasCounter(enemy);
    if (barrierWasAlive && enemy.arcBarrier.hp <= 0) _triggerArcBarrierBreak(enemy);
    createParticles(bx === undefined ? enemy.x : bx, by === undefined ? enemy.y : by, 3, '#aaffaa', 1, 4);
    return true;
}

// Skill A (Thunder Orbs) treats Marchosias specially: its orbs home in and
// almost always land outside the barrier's rotating 90° facing arc, so the
// generic checkMarchosiasArcBarrier() above never triggers for them and
// every hit used to go straight to the body untouched. This always splits
// an orb hit 70% Arc Barrier / 20% body regardless of facing, so the
// barrier still meaningfully soaks Skill A instead of being irrelevant to it.
function applyMarchosiasSkillASplit(enemy, dmgProps) {
    if (enemy.type !== 'marchosias' || !enemy.arcBarrier || enemy.arcBarrier.hp <= 0) {
        dealDamage(enemy, dmgProps);
        return;
    }
    _marchBarrierContact(enemy, enemy.x + Math.cos(enemy.arcBarrier.angle) * (enemy.size / 2 + 16),
        enemy.y + Math.sin(enemy.arcBarrier.angle) * (enemy.size / 2 + 16), 'pierce');
    const barrierEffectiveHp = enemy.arcBarrier.maxHp;
    let barrierDmg = Math.ceil((dmgProps.damage || 0) * 0.70 + barrierEffectiveHp * (dmgProps.percentDamage || 0) * 0.70);
    barrierDmg = Math.min(barrierDmg, Math.ceil(enemy.arcBarrier.hp * 0.35));
    // docs/combat-scaling-rebalance.md Part 3
    const barrierHeal = _goliathDrawBucket(enemy, '_barrierRepairTokens', '_barrierRepairAt', 0.02 * enemy.maxHp, 1000, barrierDmg * 0.03);
    const barrierWasAlive = enemy.arcBarrier.hp > 0;
    enemy.arcBarrier.hp = Math.max(0, enemy.arcBarrier.hp - barrierDmg + barrierHeal);
    _applyArcBarrierBodyHeal(enemy, barrierDmg);
    const barrierBroke = barrierWasAlive && enemy.arcBarrier.hp <= 0;
    if (barrierBroke) _triggerArcBarrierBreak(enemy);

    dealDamage(enemy, Object.assign({}, dmgProps, barrierBroke ? null : {
        // Barrier already broke from this hit - let the full amount through
        // instead of the usual 20% share, same rule as the piercing branch above.
        damage: Math.ceil((dmgProps.damage || 0) * 0.20),
        percentDamage: (dmgProps.percentDamage || 0) * 0.20,
    }));
}

// docs/combat-scaling-rebalance.md Part 3: 5% of the actual barrier loss,
// rate-capped at 2% of body Max HP per rolling 1s via its own bucket.
function _applyArcBarrierBodyHeal(enemy, dmg) {
    const healAmt = _goliathDrawBucket(enemy, '_marchBodyHealTokens', '_marchBodyHealAt', 0.02 * enemy.maxHp, 1000, dmg * 0.05);
    const newHp = enemy.hp + healAmt;
    if (newHp > enemy.maxHp) {
        enemy.hp = enemy.maxHp;
        enemy.shield = (enemy.shield || 0) + Math.ceil((newHp - enemy.maxHp) * 0.25); // docs/combat-scaling-rebalance.md Part 3
    } else {
        enemy.hp = newHp;
    }
}

const MARCH_BREAK_IRON_BODY = 5, MARCH_BREAK_IRON_BODY_LOW = 7, MARCH_IRON_BODY_CAP = 7, MARCH_IRON_BODY_BEAT_MS = 250;

// barrier break shockwave, slows a ship within 420px by 25% for 1s
const MARCH_SHOCK_RANGE = 420, MARCH_SHOCK_MS = 1000, MARCH_SHOCK_SLOW = 0.75;
function _marchosiasBreakShock(enemy) {
    addExplosion(enemy.x, enemy.y, enemy.size * 2.2, '#ff9a3c');
    if (!window._fxOpts?.reducedMotion) createParticles(enemy.x, enemy.y, _mobPerf || _gfxLevel >= 2 ? 4 : 16, '#ffb070', 3, 10);
    if (!window._fxOpts?.reducedMotion && typeof _setShake === 'function') _setShake(5, 180);
    const _hitSlow = Math.hypot(player.x - enemy.x, player.y - enemy.y) <= MARCH_SHOCK_RANGE;
    if (_hitSlow) window._marchosiasShockUntil = performance.now() + MARCH_SHOCK_MS;
    if (typeof _marchVfxShockwave === 'function') _marchVfxShockwave(enemy.x, enemy.y, MARCH_SHOCK_RANGE, _hitSlow);
}
function _marchosiasShockSlowMult() {
    return performance.now() < (window._marchosiasShockUntil || 0) ? MARCH_SHOCK_SLOW : 1;
}

// pressure clock: no sword queued for a while -> casts one itself, so u cant ignore it by never hitting the barrier.
// wait gets shorter as hp drops
function _marchosiasPressureInterval(enemy) {
    const f = enemy.hp / enemy.maxHp;
    return f <= 0.30 ? 4500 : f <= 0.50 ? 6000 : 8000;
}
function _updateMarchosiasPressure(enemy, deltaTime) {
    if (enemy._thanMenhFrozen || enemy.hp <= 0 || enemy._markedForDeath) return;
    if (enemy.marchosiasWindups && enemy.marchosiasWindups.length > 0) { enemy._pressureClock = 0; return; }
    enemy._pressureClock = (enemy._pressureClock || 0) + deltaTime;
    if (enemy._pressureClock >= _marchosiasPressureInterval(enemy)) {
        enemy._pressureClock = 0;
        _tryTriggerMarchosiasCounter(enemy, true);
    }
}

function _triggerArcBarrierBreak(enemy) {
    const _fullCycle = (enemy._barrierSwordsThisCycle || 0) >= MARCH_SWORD_CYCLE_MAX;
    _marchPlaySfx(_fullCycle ? 'march-barrier-break-full' : 'march-barrier-break', enemy.x, enemy.y);
    if (_fullCycle) {
        addExplosion(enemy.x, enemy.y, enemy.size * 1.4, '#00ff88');
        addExplosion(enemy.x, enemy.y, enemy.size * 0.6, '#aaffd8');
        const low = _mobPerf || _gfxLevel >= 2, reduced = window._fxOpts?.reducedMotion;
        if (!reduced) createParticles(enemy.x, enemy.y, low ? 5 : 28, '#00ff88', 3, 12);
        if (!low && !reduced) createParticles(enemy.x, enemy.y, 10, '#ffffff', 2, 6);
        for (let i = 0; i < (low || reduced ? 0 : 3); i++) {
            const r = _acquireParticle();
            r.isBarrierBreakRing = true;
            r.x = enemy.x; r.y = enemy.y;
            r.lifetime = 580 - i * 90; r.maxLifetime = r.lifetime;
            r.radius = i * 20;
            particles.push(r);
        }
    } else {
        addExplosion(enemy.x, enemy.y, enemy.size * 0.7, '#00ff88');
    }
    marchoBarrierBursts.push({
        x: enemy.x, y: enemy.y, size: enemy.size, angle: enemy.arcBarrier.angle,
        lifetime: 650, maxLifetime: 650, fullCycle: _fullCycle,
    });
    _tryTriggerMarchosiasCounter(enemy);
    _marchosiasBreakShock(enemy);
    // 5 iron body layers (7 under 30% hp), cap 7. 1 per beat, dot ignored, see dealDamage in core.js
    enemy.ironBodyHits = Math.min(MARCH_IRON_BODY_CAP, (enemy.ironBodyHits || 0) + (enemy.hp < enemy.maxHp * 0.30 ? MARCH_BREAK_IRON_BODY_LOW : MARCH_BREAK_IRON_BODY));
    // docs/combat-scaling-rebalance.md Part 3
    const healAmt = Math.ceil(enemy.maxHp * 0.15);
    const newHp = enemy.hp + healAmt;
    if (newHp > enemy.maxHp) {
        enemy.hp = enemy.maxHp;
        enemy.shield = (enemy.shield || 0) + Math.ceil((newHp - enemy.maxHp) * 0.25);
    } else {
        enemy.hp = newHp;
    }
    const _breakShield = Math.ceil(enemy.maxHp * 0.15 + (enemy.maxHp - enemy.hp) * 0.10);
    _addEnemyShield(enemy, _breakShield);
    enemy.DR = Math.min(0.99, (enemy.DR || 0.45) + 0.20);
    const _reviveDelay = _fullCycle ? 3000 : Math.max(4000, 5000 - (gameElapsedTime / 180000) * 1000);
    enemy._arcBarrierReviveDuration = _reviveDelay;
    enemy._arcBarrierReviveAt = gameElapsedTime + _reviveDelay;
}

// I cap paid casts per barrier cycle and keep the 500ms cast gap.
// free cast (pressure clock) skips the cap and the counter, so it never shortens the barrier revive
const MARCH_SWORD_COOLDOWN_MS = 500;
function _tryTriggerMarchosiasCounter(enemy, free) {
    if (enemy._thanMenhFrozen) return; // petrified: no new casts
    const now = performance.now();
    if (enemy.hp <= 0 || enemy._markedForDeath) return;
    if (!enemy.marchosiasWindups) enemy.marchosiasWindups = [];
    if (enemy.lastSwordTriggerTime && now - enemy.lastSwordTriggerTime < MARCH_SWORD_COOLDOWN_MS) return;
    if (!free && (enemy._barrierSwordsThisCycle || 0) >= MARCH_SWORD_CYCLE_MAX) return;
    enemy.lastSwordTriggerTime = now;
    if (!free) enemy._barrierSwordsThisCycle = (enemy._barrierSwordsThisCycle || 0) + 1;
    const _wTx = player.x, _wTy = player.y;
    _marchPlaySfx('march-sword-charge', enemy.x, enemy.y);
    enemy.marchosiasWindups.push({ timer: MARCH_SWORD_WINDUP_MS, target: { x: _wTx, y: _wTy } });
    if (typeof _marchVfxSwordQueue === 'function') _marchVfxSwordQueue(enemy, _wTx, _wTy, !!free);
    if (!enemy._ghostWindups) enemy._ghostWindups = [];
    enemy._ghostWindups.push({
        targetX: _wTx, targetY: _wTy,
        originX: enemy.x, originY: enemy.y,
        freezeTimer: MARCH_SWORD_WINDUP_MS,
        fadeTimer: 1200, maxFade: 1200,
    });
}

// Khi HP Mar <= 1%, bắn tất cả Sword đang pending trong queue ngay lập tức
function _fireMarchosiasDeathSwords(enemy) {
    if (!enemy.marchosiasWindups || enemy.marchosiasWindups.length === 0) return;
    // Fire all queued windups instantly, spread slightly
    const count = enemy.marchosiasWindups.length;
    enemy.marchosiasWindups.forEach((windup, idx) => {
        if (!windup.target) return;
        const baseAngle = Math.atan2(windup.target.y - enemy.y, windup.target.x - enemy.x);
        const spread = (idx - (count - 1) / 2) * 0.18;
        const angle = baseAngle + spread;
        marchosiasBlades.push({
            owner: enemy,
            x: enemy.x, y: enemy.y,
            vx: Math.cos(angle) * 13.2, vy: Math.sin(angle) * 13.2,
            angle, radius: MARCH_SWORD_RADIUS,
            delay: 0, active: true, // fire immediately
            hitEnemies: [], hitPlayer: false,
            originX: enemy.x, originY: enemy.y,
            atk: enemy.atk,
        });
    });
    enemy.marchosiasWindups = [];
    if (typeof _marchVfxLastStandSwords === 'function') _marchVfxLastStandSwords(enemy, count);
    _marchPlaySfx('march-sword-launch', enemy.x, enemy.y);
    if (enemy._ghostWindups) for (let i = 0; i < enemy._ghostWindups.length; i++) {
        enemy._ghostWindups[i].freezeTimer = 0;
        enemy._ghostWindups[i].originX = enemy.x; enemy._ghostWindups[i].originY = enemy.y;
    }
}

function spawnMarchosias() {
    const baseSize = (20 + Math.random() * 10);
    const size = baseSize * 5;
    const speed = (1 + Math.random() * 2) * 0.4 * 0.9 * 1.067; // ~1.6 u/s
    const hpFromTime = Math.floor(gameElapsedTime / 10000);
    // Two separate +15% buff passes stacked here: the first 1.15 was an
    // earlier global enemy HP pass, the second is this pass's own body buff.
    let hp = Math.ceil(Math.min(4092, 2112 + hpFromTime * 55) * 1.15 * 1.15 * _walpurgisHpMult());

    // Arc Barrier carries 15% more HP than the body itself, plus a further
    // +35% on top of that, and another +20% on top of both.
    const shieldHp = Math.ceil(hp * 1.15 * 1.35 * 1.2);

    enemies.push({
        x: Math.random() * (canvas.width - size * 2) + size, y: -size,
        size, speed, hp, maxHp: hp,
        isTargetedByA: false, hitBySkillF: false, laserHit: false, shield: 0,
        type: 'marchosias',
        _ibThrottleMs: MARCH_IRON_BODY_BEAT_MS, _ibDotImmune: true, _ibCCImmune: true,
        shootTimer: 1000,
        DR: 0.45,
        arcBarrier: {
            hp: shieldHp,
            maxHp: shieldHp,
            angle: 0,
            hitCount: 0,
        },
        _arcBarrierReviveAt: null,
        _barrierSwordsThisCycle: 0,
        _marchSpawnMs: 650,
    });
    _enemySnapshotAtk(enemies[enemies.length - 1], 'marchosias');
    if (window.AudioMgr) window.AudioMgr.playSfxAt('march-enter', enemies[enemies.length - 1].x, 80);
}

// assimilation: 3 minions, 4 if the barrier was still up at death. each carries a ward (20% of the barrier
// marchosias had) and they spread over the hosts in range
const MARCH_MINION_WARD_FRAC = 0.20;
// hunting minion speeds up as it loses hp: +75% of the hp fraction lost, cap +50%
const MARCH_MINION_FRENZY_RATE = 0.75, MARCH_MINION_FRENZY_CAP = 0.50;
function _marchosiasMinionFrenzy(enemy) {
    const lost = enemy.maxHp > 0 ? Math.max(0, 1 - enemy.hp / enemy.maxHp) : 0;
    return 1 + Math.min(MARCH_MINION_FRENZY_CAP, lost * MARCH_MINION_FRENZY_RATE);
}
function _marchosiasAssimilate(enemy) {
    if (window.AudioMgr) {
        window.AudioMgr.playSfxAt('march-death', enemy.x, enemy.y);
        window.AudioMgr.playSfxAt('march-assimilate', enemy.x, enemy.y);
    }
    const barrierUp = !!(enemy.arcBarrier && enemy.arcBarrier.hp > 0);
    const wardHp = Math.ceil((enemy.arcBarrier ? enemy.arcBarrier.maxHp : enemy.maxHp) * MARCH_MINION_WARD_FRAC);
    const count = barrierUp ? 4 : 3;
    const taken = new Map();
    for (let k = 0; k < count; k++) {
        const a = (Math.PI * 2 / count) * k;
        spawnMarchosiasMinion(enemy.x + Math.cos(a) * enemy.size * 0.5, enemy.y + Math.sin(a) * enemy.size * 0.5, enemy.maxHp,
            { wardHp: wardHp, taken: taken, hpPct: k === 3 ? 0.25 : undefined });
    }
}

// host in range with the fewest minions so far, nearest wins a tie
function _pickMarchosiasHost(x, y, taken) {
    let best = null, bestN = Infinity, bestD = Infinity;
    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || e.hp <= 0 || e._markedForDeath || e.type === 'marchosias_minion' || e.type === 'marchosias' || e.type === 'veilshroud_echo' ||
            e.type === 'abyssal_chain' || e.type.startsWith('enemy_bullet')) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d >= 170) continue;
        const n = taken ? (taken.get(e) || 0) : 0;
        if (n < bestN || (n === bestN && d < bestD)) { best = e; bestN = n; bestD = d; }
    }
    return best;
}

function spawnMarchosiasMinion(parentX, parentY, parentMaxHp, opts) {
    opts = opts || {};
    const size = 20 + Math.random() * 10;
    const inheritPct = 0.25 + Math.random() * 0.10;
    const hp = opts.hpPct ? Math.ceil(parentMaxHp * opts.hpPct) : Math.ceil(parentMaxHp * inheritPct * 1.30); // +30% HP
    const wardHp = opts.wardHp || 0;

    const host = _pickMarchosiasHost(parentX, parentY, opts.taken);

    if (host) {
        if (opts.taken) opts.taken.set(host, (opts.taken.get(host) || 0) + 1);
        host._marchosiasParasiteHost = true;
        // capped at 15% host max hp (combat scaling doc part 3), ward adds up to 5% more
        _addEnemyShield(host, Math.min(hp, 0.15 * host.maxHp) + Math.min(wardHp, 0.05 * host.maxHp));
        createParticles(host.x, host.y, 20, '#00ff88', 2, 6);
        addExplosion(host.x, host.y, host.size * 0.8, '#00ff88');
        if (typeof _marchVfxMinionSplit === 'function') _marchVfxMinionSplit(parentX, parentY, host.x, host.y, true, wardHp > 0);
        if (typeof _marchVfxParasiteLatch === 'function') _marchVfxParasiteLatch(parentX, parentY, host);
    } else {
        const baseSpeed = (1 + Math.random() * 2) * 0.8;
        enemies.push({
            x: parentX + (Math.random() - 0.5) * 40,
            y: parentY + (Math.random() - 0.5) * 40,
            size, speed: baseSpeed * 2.10,
            hp, maxHp: hp,
            isTargetedByA: false, hitBySkillF: false, laserHit: false, shield: 0,
            type: 'marchosias_minion',
            DR: 0.75, // 75% innate DR
            shootTimer: 1000,
        });
        const _m = enemies[enemies.length - 1];
        _enemySnapshotAtk(_m, 'marchosias_minion');
        if (wardHp > 0) {
            // ward = shield that follows the minion, drawn as a small arc facing the ship
            _m._miniBarrier = true;
            _addEnemyShield(_m, wardHp);
        }
        if (typeof _marchVfxMinionSplit === 'function') _marchVfxMinionSplit(parentX, parentY, _m.x, _m.y, false, wardHp > 0);
    }
}

function _marchBarrierContact(enemy, x, y, kind) {
    enemy._barrierHitX = Number.isFinite(x) ? x : enemy.x;
    enemy._barrierHitY = Number.isFinite(y) ? y : enemy.y;
    enemy._barrierHitKind = kind;
    enemy._barrierHitMs = 180;
    if (typeof _marchVfxBarrierHit === 'function') _marchVfxBarrierHit(enemy, enemy._barrierHitX, enemy._barrierHitY, kind);
    if (kind !== 'evade') _marchPlaySfx('march-barrier-hit', enemy._barrierHitX, enemy._barrierHitY);
}
