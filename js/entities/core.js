// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Real Marchosias's arc-barrier kit moved to js/entities/marchosias.js.

// Sigil: Circuit Engineer — true if the enemy currently carries any recognized debuff
function _hasAnyDebuff(enemy) {
    const now = performance.now();
    if ((enemy.vulnStacks || 0) > 0) return true;
    if (enemy.soulReaver) return true;
    if (enemy._slowEnd && now < enemy._slowEnd) return true;
    if (typeof _aqHasDebuff === 'function' && _aqHasDebuff(enemy)) return true;
    if ((enemy._nocToiStacks || 0) > 0) return true;
    if (enemy._yogMark) return true;
    if (enemy._inDimensionalRift) return true;
    if (window._sthBurning && window._sthBurning.has(enemy)) return true;
    if (typeof _dauHasDaybreak === 'function' && _dauHasDaybreak(enemy)) return true;
    if (enemy._tySlowEnd > window._tyClock || enemy._tyLiftMs > 0) return true;
    return false;
}

// Đếm TỔNG số tầng debuff (mọi sigil/skill nào áp được lên Goliath, dù
// CC-immune không chặn nổi) đang dính trên enemy — dùng cho trần damage
// động của Inevitable. Cùng danh sách nguồn với _hasAnyDebuff ở trên, chỉ
// khác là ĐẾM tầng thay vì chỉ true/false, + thêm Tesla Coil aura riêng.
function _goliathDebuffStackCount(enemy) {
    const now = performance.now();
    let n = enemy.vulnStacks || 0;
    if (enemy.soulReaver) n += 1;
    if (enemy._slowEnd && now < enemy._slowEnd) n += 1;
    if (typeof _aqHasDebuff === 'function' && _aqHasDebuff(enemy)) n += 1;
    n += enemy._nocToiStacks || 0;
    if (enemy._yogMark) n += 1;
    if (enemy._inDimensionalRift) n += 1;
    if (window._sthBurning && window._sthBurning.has(enemy)) n += window._sthBurning.get(enemy).stacks || 1;
    if (typeof teslaCoils !== 'undefined') {
        for (const _coil of teslaCoils) {
            if (Math.hypot(enemy.x - _coil.x, enemy.y - _coil.y) < _coil.auraRadius + enemy.size / 2) { n += 1; break; }
        }
    }
    return n;
}

// VULNERABILITY (Trọng Thương)
// true-dmg window length, shared with the decay calc in dealDamage and the
// expiry burst in updateVulnerabilityWindows - keep all 3 in sync
const VULN_TRUE_DMG_WINDOW_MS = 2500;

function applyVulnerability(enemy) {
    if (enemy.type === 'uriel') return; // Covenant King: immune to every debuff
    // Goliath's post-Unbroken Will window refuses new debuffs outright, and
    // this one has an immediate side effect (the 20% shield shave below), so
    // it has to be stopped here rather than cleaned up a frame later.
    if (_goliathDebuffImmune(enemy)) return;
    // Phase Purge: a phased Veilshroud refuses new stacks.
    if (enemy.type === 'veilshroud' && enemy.inPhantom) return;
    const now = performance.now();
    const stacks = (enemy.vulnStacks || 0);
    if (stacks < _stackCap('vulnerability')) {
        // Lập tức giảm 20% khiên hiện tại (docs/combat-scaling-rebalance.md Part 3)
        // Veilshroud's Phantom shield is not shaved.
        if (enemy.shield > 0 && enemy.type !== 'veilshroud') {
            enemy.shield = Math.max(0, Math.floor(enemy.shield * 0.80));
        }
        enemy.vulnStacks = stacks + 1;
        // full stack -> 2.5s true dmg window. goliath: 5s cd, starts counting
        // once the window ends (not at trigger) so it's a real dead gap
        // >= rather than ==: an exact-equality trigger silently stops firing
        // the moment anything lets the count past 4, and then nothing ever
        // resets the stacks again.
        if (enemy.vulnStacks >= 4 && (enemy.type !== 'goliath' || now >= (enemy._vulnTrueDmgCooldownEnd || 0))) {
            enemy.vulnTrueDmgEnd = now + VULN_TRUE_DMG_WINDOW_MS;
            if (enemy.type === 'goliath') enemy._vulnTrueDmgCooldownEnd = enemy.vulnTrueDmgEnd + 5000;
        }
    }
    // Reset lại thời gian 3 giây mỗi khi cộng dồn
    enemy.vulnEndTime = now + 3000;
}

// window ends -> 500 base true dmg burst + full stack reset (not just the
// dmg-amp stacks, the true-dmg window itself gets a clean slate too), so
// non-goliath enemies actually get a real gap before it can fire again
// instead of just sitting pinned at 4 stacks under continuous fire
function updateVulnerabilityWindows() {
    const now = performance.now();
    for (const enemy of enemies) {
        if (enemy.vulnTrueDmgEnd && now >= enemy.vulnTrueDmgEnd) {
            enemy.vulnTrueDmgEnd = 0;
            enemy.vulnStacks = 0;
            enemy.vulnEndTime = 0;
            dealDamage(enemy, { damage: 0.575 * player.atk, isTrueDamage: true, _noHitSfx: true, _statSrc: 'Vulnerability' });
        }
    }
}

function _spawnBloodFlower(x, y, size) {
    const petalCount = 12;
    const lifeMs = 700 + Math.random() * 200;
    for (let i = 0; i < petalCount; i++) {
        const angle = (i / petalCount) * Math.PI * 2;
        const speed = 1.8 + Math.random() * 2.2;
        const r = size * (0.35 + Math.random() * 0.4);
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            lifetime: lifeMs + Math.random() * 150,
            maxLifetime: lifeMs + 150,
            size: r,
            color: Math.random() < 0.6 ? '#cc0022' : '#ff2244',
            _bloodPetal: true,
            _angle: angle,
        });
    }
    addExplosion(x, y, size * 1.4, '#cc0022');
    createParticles(x, y, 18, '#ff1133', 2, 6);
}

function distToSegment(p, v, w) {
    const l2 = Math.pow(v.x - w.x, 2) + Math.pow(v.y - w.y, 2);
    if (l2 == 0) return Math.hypot(p.x - v.x, p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    const projX = v.x + t * (w.x - v.x);
    const projY = v.y + t * (w.y - v.y);
    return Math.hypot(p.x - projX, p.y - projY);
}

function handleEnemyKill(enemy) {
    // Hit stop: the world holds still for a beat when Goliath falls (main.js
    // skips update() until _hitStopUntil).
    if (enemy.type === 'goliath') window._hitStopUntil = performance.now() + 120;
    _recordKill(_enemyTypeLabel(enemy.type));
    if (enemy.type === 'ammit') _ammitOnDeath(enemy); else _ammitHoard(enemy.x, enemy.y, enemy);
    _leoOnEnemyKill(enemy);
    _dauOnEnemyKill(enemy);
    _tyOnEnemyKill(enemy);
    _tidalOnEnemyKill(enemy);
    if (typeof _sagOnKill === 'function') _sagOnKill(enemy);
    if (typeof _aqOnEnemyKill === 'function') _aqOnEnemyKill(enemy);
    if (typeof _muiOnEnemyKill === 'function') _muiOnEnemyKill(enemy);
    if (typeof _thinMOnKill === 'function') _thinMOnKill(enemy);
    if (window.AudioMgr) {
        window.AudioMgr.playSfxAt('enemy-death', enemy.x, enemy.y);
        // Layered on top of the generic death sfx for enemies killed by
        // Phōtokrystos's Back to Motherland (lightning ticks or the final
        // shockwave) — covers both kill sources in one dedicated cue.
        if (enemy._btmKilled) window.AudioMgr.playSfxAt('photokrystos-btm-kill', enemy.x, enemy.y);
    }
    // Galactic Spaceships (Skill D passive): ANY enemy that dies within
    // radius of an active Death Star spawns an allied spaceship, no matter
    // what killed it — an ally, the player, or the Death Star itself. This
    // is separate from _skillDOnKill's cooldown refund (js/skills/skill-d.js), which
    // only fires for the Death Star's own 3 kill sources.
    if (deathStar) {
        const _dsSpawnR = deathStar.size * SKILLD_CONTACT_MULT + 180;
        if (Math.hypot(enemy.x - deathStar.x, enemy.y - deathStar.y) <= _dsSpawnR) {
            spawnSkillDSpaceship(enemy.x, enemy.y);
        }
    }
    // Great Sage: a gem drops off an Elite-or-higher kill no matter what
    // killed it - auto-fire, another skill, a sentinel, anything - not just
    // a Skill F sweep. This universal hook also catches Goliath once its own
    // multi-phase death sequence finally brings its hp to 0 for real.
    if (typeof _grantGreatSageGem === 'function') _grantGreatSageGem(enemy);
    // Kill score per point of Max HP: 4 on wave 1, easing down to 3 by wave 10.
    const _killScoreMult = 4 - Math.min(1, Math.max(0, (_waveNumber - 1) / 9));
    // Goliath's Max HP dwarfs a whole wave, so his kill is worth 500,000 at most.
    const _killScore = enemy.maxHp * _killScoreMult;
    score = Math.ceil(score + (enemy.type === 'goliath' ? Math.min(500000, _killScore) : _killScore));
    // Primeval Creation: +1.25% energy per kill from non-spirit sources
    if (!enemy._spiritKillCounted) {
        const _peGainMult = _hasBuff('dong_chay_luan_hoi') ? 1.50 : 1; // Cycle of Flow: +50% charge rate
        if (_hasBuff('dong_chay_luan_hoi') && (primevalEnergy || 0) < 100) _piscesChargeBoost('S');
        primevalEnergy = Math.min(100, (primevalEnergy || 0) + 1.25 * _peGainMult);
    }
    // Blessing HP regen handled in main.js update loop
    if (score >= nextLifeMilestone) {
        lives = Math.min(MAX_LIVES, lives + 1);
        nextLifeMilestone += _hasBuff('hoan_sinh') ? 300000 : 500000; // docs/combat-scaling-rebalance.md Part 5
        createParticles(player.x, player.y, 50, 'lime', 3, 8);
    }
    // Egregor and Leviathan get their own dedicated death bursts below
    // instead of the generic explosion, so each signature monster's death
    // reads distinctly.
    if (enemy.type !== 'egregor' && enemy.type !== 'leviathan') addExplosion(enemy.x, enemy.y, enemy.size);
    if (enemy.type === 'leviathan') {
        window._lastLeviathanKillTime = performance.now();
        // The actual burst fires later, in main.js, once this instance's
        // own death lasers finish playing out (~2.1s from now) — not here,
        // since this whole function runs the instant hp hits 0, the same
        // frame the laser sequence starts, well before it's actually done.
    }
    if (enemy.type === 'veilshroud') _phantomStopVoices(enemy);
    if (enemy.type === 'goliath' && enemy._jokerState && enemy._jokerState['Veilshroud']) _phantomStopVoices(enemy._jokerState['Veilshroud']);
    if (enemy.type === 'egregor') {
        window._lastEgregorKillTime = performance.now();
        if (!window._egregorDeathBursts) window._egregorDeathBursts = [];
        let tentMask = 0;
        for (let i = 0; i < 10; i++) if (!enemy._tentacleHps || enemy._tentacleHps[i] > 0) tentMask |= 1 << i;
        window._egregorDeathBursts.push({ x: enemy.x, y: enemy.y, size: enemy.size, spawnAt: performance.now(), duration: 900, rage: enemy._rageStacks || 0, tentMask });
        createParticles(enemy.x, enemy.y, 40, '#aa44ff', 3, 11);
        createParticles(enemy.x, enemy.y, 20, '#ffffff', 2, 7);
        _setShake(16, 420);
        if (window.AudioMgr) {
            window.AudioMgr.playSfxAt('egregor-death-roar', enemy.x, enemy.y);
            // Chỉ dừng windup nếu CHÍNH con Egregor này đang vận — windup là 1
            // audio element dùng chung, nếu dừng vô điều kiện sẽ cắt luôn
            // windup của Goliath Joker-copy Egregor (hoặc 1 Egregor khác) đang
            // vận cùng lúc ở nơi khác trên màn hình.
            if (enemy._nullSlashPhase === 'charging') window.AudioMgr.stopNullSlashWindup();
        }
    }

    // Leviathan AFO: mỗi kill tăng counter cho tất cả Leviathan đang có khiên
    enemies.forEach(lev => {
        if (lev.type === 'leviathan' && lev.afoShieldActive && !lev.afoShieldBroken) {
            lev.afoKillCount = (lev.afoKillCount || 0) + 1;
        }
    });

    // Thaelis Cocoon Guards: killing one doesn't feed the Sentinel-per-4-kills
    // passive - there are always 4 of them respawning on a short timer, so
    // farming them would spawn Sentinels far faster than any other enemy
    // ever could.
    if (enemy.type !== 'thaelis_guard') {
        killCountForPassive++;
        // 30% cơ hội nhận thêm 1 điểm kill (tiến nhanh hơn tới mốc 3)
        if (Math.random() < 0.30) killCountForPassive++;
        if (killCountForPassive % 4 === 0) {
            spawnSentinel(player.x, player.y, false);
        }
    }

    if (skillGCharge < 100) {
        const _gChargeGain = 0.5 * (_hasBuff('luong_nghi_loi_an') ? 1.35 : 1) * (_hasBuff('dong_chay_luan_hoi') ? 1.35 : 1) * (_hasBuff('ky_su_dien') ? 1.10 : 1); // Twin Pole Verdict: +35%, Cycle of Flow: +35%, Circuit Engineer: +10%
        if (_hasBuff('dong_chay_luan_hoi')) _piscesChargeBoost('G');
        skillGCharge = Math.min(100, skillGCharge + _gChargeGain);
    }
    if (skillGActive) {
        spawnEnergyOrb(enemy.x, enemy.y);
    }

    const _now = performance.now();

    if (_hasBuff('lai_kep')) {
        // Compound Interest: every kill is one stack (js/skills/sigil-capricorn.js).
        _capAddStacks(1);
        const _peGain = 0.008;
        const _prevAccum = window._laiKepPEAccum || 0;
        window._laiKepPEAccum = _prevAccum + _peGain;
        primevalEnergy = Math.min(100, primevalEnergy + _peGain * 100);
        const _milestones = Math.floor(window._laiKepPEAccum * 20) - Math.floor(_prevAccum * 20);
        if (_milestones > 0 && (window._laiKepFireRateBonus || 0) < 0.40) {
            window._laiKepFireRateBonus = Math.min(0.40, (window._laiKepFireRateBonus || 0) + _milestones * 0.015);
        }
    }

    if (_hasBuff('dong_chay_luan_hoi')) {
        // docs/combat-scaling-rebalance.md Part 5: in-scope skills (A, S,
        // Overload Laser) get smaller per-kill reductions, each capped at a
        // rolling 2s of total reduction per real second so a rapid-kill
        // streak can't reset them near-instantly. Skill D and F are
        // protected and keep their original larger, uncapped reduction.
        let _cdReduc = 0, _cdReducProtected = 0;
        const _t = enemy.type;
        if (_t === 'apostle') { _cdReduc = 750; _cdReducProtected = 1000; }
        else if (_t === 'egregor') { _cdReduc = 2000; _cdReducProtected = 3000; }
        else if (_t === 'thaelis' || _t === 'veilshroud' || _t === 'marchosias' || _t === 'raphael') { _cdReduc = 1000; _cdReducProtected = 1500; }
        else if (_t === 'dargruel' || _t === 'leviathan') { _cdReduc = 1500; _cdReducProtected = 2000; }
        if (_cdReduc > 0) {
            const _grantA = _goliathDrawBucket(window, '_pofCdTokensA', '_pofCdAtA', 2000, 1000, _cdReduc);
            const _grantS = _goliathDrawBucket(window, '_pofCdTokensS', '_pofCdAtS', 2000, 1000, _cdReduc);
            const _grantLaser = _goliathDrawBucket(window, '_pofCdTokensLaser', '_pofCdAtLaser', 2000, 1000, _cdReduc);
            if (_grantA > 0 && _now - lastSkillA < _skillACooldown()) _markCdGlow('A', _now, Math.min(_grantA, _skillACooldown() - (_now - lastSkillA)));
            if (_grantS > 0 && _now - lastSkillS < skillSCooldown) _markCdGlow('S', _now, Math.min(_grantS, skillSCooldown - (_now - lastSkillS)));
            if (_grantLaser > 0 && laserCooldownEnd > _now) _markCdGlow('SPC', _now, Math.min(_grantLaser, laserCooldownEnd - _now));
            lastSkillA = Math.min(_now, lastSkillA - _grantA);
            lastSkillS = Math.min(_now, lastSkillS - _grantS);
            laserCooldownEnd = Math.max(0, laserCooldownEnd - _grantLaser);
        }
        if (_cdReducProtected > 0) {
            if (_now - lastSkillD < skillDCooldown) _markCdGlow('D', _now, Math.min(_cdReducProtected, skillDCooldown - (_now - lastSkillD)));
            if (_now - lastSkillF < skillFCooldown) _markCdGlow('F', _now, Math.min(_cdReducProtected, skillFCooldown - (_now - lastSkillF)));
            lastSkillD = Math.min(_now, lastSkillD - _cdReducProtected);
            lastSkillF = Math.min(_now, lastSkillF - _cdReducProtected);
        }
        _flushPiscesRefund(enemy.x, enemy.y);
    }
}

function fireAutoShot() {
    if (window._runGameMode === 'showdown') {
        if (typeof window._duelFireAutoShot === 'function') window._duelFireAutoShot();
        return;
    }
    const fireRateMultiplier = (gloryForJusticeActive ? 1.20 : 1) * (1 + (window._laiKepFireRateBonus || 0));
    if (performance.now() - lastAutoFire < autoFireInterval / fireRateMultiplier) return;
    lastAutoFire = performance.now();
    if (window.AudioMgr) window.AudioMgr.playSfx('autoshot');
    _checkMirrorLaserProc();

    const speedMultiplier = gloryForJusticeActive ? 1.25 : 1;
    const numBullets = 5, spreadAngle = Math.PI / 4;
    const startAngle = -spreadAngle / 2, angleStep = spreadAngle / (numBullets - 1);
    const baseAngle = -Math.PI / 2;

    let _isCritVolley = false;
    if (_hasBuff('mui_ten_vang')) {
        window._muiTenVangVolleyCount = (window._muiTenVangVolleyCount || 0) + 1;
        if (window._muiTenVangVolleyCount % 6 === 0) _isCritVolley = true;
    }

    for (let i = 0; i < numBullets; i++) {
        const angle = baseAngle + startAngle + (i * angleStep);
        const _autoBullet = {
            x: player.x, y: player.y - player.height / 2,
            vx: Math.cos(angle) * 13.44 * speedMultiplier, vy: Math.sin(angle) * 13.44 * speedMultiplier,
            damage: 0.16 * player.atk, size: 6.5, type: 'player_auto',
            applyVuln: true, vulnChance: 0.28,
            _muiTenVangCrit: _isCritVolley,
        };
        if (typeof _aqTagPlayerBullet === 'function') _aqTagPlayerBullet(_autoBullet);
        if (typeof _sagShipShot === 'function') _sagShipShot(_autoBullet);
        bullets.push(_autoBullet);
    }

    // Twin Blades: every seventh auto-fire volley throws an arc blade (same as the spirit's)
    if (_hasBuff('song_luoi') && _sagAutoBladeDue()) {
        const _abClosest = findClosestEnemy(player.x, player.y);
        let _abvx = 0, _abvy = -15.84;
        if (_abClosest) {
            const _abd = Math.hypot(_abClosest.x - player.x, _abClosest.y - player.y);
            _abvx = (_abClosest.x - player.x) / _abd * 15.84;
            _abvy = (_abClosest.y - player.y) / _abd * 15.84;
        }
        bladeArcProjectiles.push({
            x: player.x, y: player.y, vx: _abvx, vy: _abvy, radius: 125,
            damage: 0.345 * player.atk, hitEnemies: [], isSpirit: true, isPiercing: true, _barrierPiercing: true // docs/combat-scaling-rebalance.md Part 5
        });
        if (window.AudioMgr) window.AudioMgr.playSfxAt('spirit-arc-slash', player.x, player.y);
    }
}

function fireChargedBullet(multiplier) {
    if (window._tutorialActive) window._tutorialChargeFired?.();
    if (window.AudioMgr) window.AudioMgr.playSfx('charged-shot');
    const baseSize = 5;
    const _chargedBullet = {
        x: player.x, y: player.y - player.height / 2,
        vx: 0, vy: -10,
        damage: multiplier, size: (baseSize * multiplier) * 1.1,
        type: 'player_charged', hitEnemies: []
    };
    if (typeof _aqTagPlayerBullet === 'function') _aqTagPlayerBullet(_chargedBullet);
    bullets.push(_chargedBullet);
    createParticles(player.x, player.y - player.height / 2, 3, 'yellow', 2, 4);
}

function spawnEnemy() {
    const elapsedSec = gameElapsedTime / 1000; // Dùng game time (bị slow bởi Yog-Sothoth)

    const dargruelCount = enemies.filter(e => e.type === 'dargruel').length;
    const thaelisCount = enemies.filter(e => e.type === 'thaelis').length;
    const raphaelCount = enemies.filter(e => e.type === 'raphael').length;
    const marchosiasCount = enemies.filter(e => e.type === 'marchosias').length;
    const leviathanCount = enemies.filter(e => e.type === 'leviathan').length;
    const veilshroudCount = enemies.filter(e => e.type === 'veilshroud').length;
    const egregorCount = enemies.filter(e => e.type === 'egregor').length;
    const totalElite = dargruelCount + thaelisCount + raphaelCount + marchosiasCount + leviathanCount + veilshroudCount + egregorCount;

    if (elapsedSec < 20) {
        spawnApostle();
        return;
    }

    if (elapsedSec < 30) {
        const marchosiasCountEarly = enemies.filter(e => e.type === 'marchosias').length;
        const tEarly = Math.min(1, (elapsedSec - 20) / 10);
        if (marchosiasCountEarly < 1 && Math.random() < 0.04 + tEarly * 0.04) {
            spawnMarchosias(); return;
        }
        spawnApostle();
        return;
    }

    const t = Math.min(1, (elapsedSec - 30) / 210);

    const dargruelRate = 0.04 + t * 0.09;
    const raphaelRate = 0.06 + t * 0.08;
    const thaelisRate = 0.12 + t * 0.13;
    const marchosiasRate = 0.05 + t * 0.08;

    // Leviathan: unlock sau 36s, cooldown 8s giữa mỗi lần spawn/chết
    const _now = performance.now();
    const levCooldownOk = !window._lastLeviathanKillTime ||
        (_now - window._lastLeviathanKillTime) >= 8000;
    const leviathanRate = (elapsedSec >= 36 && levCooldownOk) ? (0.02 + t * 0.04) : 0;

    // Egregor: cooldown 6s sau khi bị tiêu diệt
    const egrCooldownOk = !window._lastEgregorKillTime ||
        (_now - window._lastEgregorKillTime) >= 6000;

    const canSpawnDargruel = dargruelCount < 2 && totalElite < 6;
    const canSpawnRaphael = raphaelCount < 2 && totalElite < 6;
    const canSpawnThaelis = thaelisCount < 3 && totalElite < 6;
    const canSpawnMarchosias = marchosiasCount < 2 && totalElite < 6;
    const canSpawnLeviathan = leviathanCount < 1 && totalElite < 6 && levCooldownOk;
    const canSpawnVeilshroud = veilshroudCount < 2 && totalElite < 6 && egregorCount === 0;
    const canSpawnEgregor = egregorCount < 1 && totalElite < 6 && veilshroudCount === 0 && egrCooldownOk;
    const egregorRate = (elapsedSec >= 35) ? (0.035 + t * 0.085) : 0;

    // Veilshroud: unlock sau 25s, tỉ lệ spawn bằng Thaelis
    const veilshroudRate = (elapsedSec >= 25) ? (0.12 + t * 0.13) : 0;

    const rand = Math.random();
    let cursor = 0;

    if (canSpawnLeviathan && leviathanRate > 0 && rand < (cursor += leviathanRate)) {
        spawnLeviathan(); return;
    }
    if (canSpawnDargruel && rand < (cursor += dargruelRate)) {
        spawnDargruel(); return;
    }
    if (canSpawnRaphael && rand < (cursor += raphaelRate)) {
        spawnRaphael(); return;
    }
    if (canSpawnThaelis && rand < (cursor += thaelisRate)) {
        spawnThaelis(); return;
    }
    if (canSpawnMarchosias && rand < (cursor += marchosiasRate)) {
        spawnMarchosias(); return;
    }
    if (canSpawnVeilshroud && veilshroudRate > 0 && rand < (cursor += veilshroudRate)) {
        spawnVeilshroud(); return;
    }
    if (canSpawnEgregor && egregorRate > 0 && rand < (cursor += egregorRate)) {
        spawnEgregor(); return;
    }

    spawnApostle();
}

// spawnDargruel / spawnThaelis / spawnRaphael / spawnApostle moved to
// js/entities/misc-enemies.js. spawnMarchosias / spawnMarchosiasMinion
// moved to js/entities/marchosias.js.

// spawnVeilshroud (real + Echo) moved to js/entities/veilshroud.js.

function createRaphaelTelegraph(startX, startY, target, atk, owner) {
    let angle = Math.atan2(target.y - startY, target.x - startX);
    let length = Math.hypot(canvas.width, canvas.height);
    let endX = startX + Math.cos(angle) * length;
    let endY = startY + Math.sin(angle) * length;
    raphaelLasers.push({
        owner, type: 'raphael',
        start: { x: startX, y: startY },
        end: { x: endX, y: endY },
        delay: 1000,
        fired: false,
        duration: 0,
        atk: atk || 0, // snapshotted at telegraph time, independent of Raphael's later state
    });
}

// Particle Object Pool
const _particlePool = [];
function _acquireParticle() {
    const p = _particlePool.length > 0 ? _particlePool.pop() : {};
    p.isSummonRing = false; p.isLaserLine = false; p.isSkillGAura = false; p._isTriangle = false;
    p.isBarrierBreakRing = false;
    p.vx = 0; p.vy = 0;
    return p;
}
function _releaseParticle(p) {
    if (_particlePool.length < 600) _particlePool.push(p);
}

function createParticles(x, y, count, color, minSpeed, maxSpeed) {
    // Advanced Graphics: Debris and Sparks off.
    if (window._fxOpts && window._fxOpts.particles === false) return;
    const _qualityScale = window._particleScale !== undefined ? window._particleScale : 1;
    const _phoneParticleScale = window._deviceTier === 'phone' ? 0.75 : 1;
    const _actualCount = Math.ceil(count * _qualityScale * _phoneParticleScale);
    for (let i = 0; i < _actualCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * (maxSpeed - minSpeed) + minSpeed;
        const lt = 300 + Math.random() * 200;
        const p = _acquireParticle();
        p.x = x; p.y = y;
        p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed;
        p.lifetime = lt; p.maxLifetime = lt;
        p.size = 1 + Math.random() * 2; p.color = color;
        particles.push(p);
    }
}

function addExplosion(x, y, size, color = 'orange') {
    // fx.js's createRadialGradient throws (and freezes the whole render loop,
    // since nothing here is wrapped in try/catch) if any of x/y/size is
    // non-finite — a bad caller upstream (NaN position/size on some enemy)
    // must never be able to take down the entire game from this one shared
    // choke point every explosion effect passes through.
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(size)) return;
    let finalColor = color;
    if (color === 'electric_blue') {
        finalColor = '#00FFFF';
    }
    // Advanced Graphics: Explosions off keeps only the sparks (if those are on).
    if (!window._fxOpts || window._fxOpts.explosions !== false) {
        explosions.push({ x, y, size, lifetime: 500, maxLifetime: 500, color: finalColor });
    }
    createParticles(x, y, 8, finalColor, 1, 5);
}

// spawnSentinel / destroySentinel / updateSentinels moved to
// js/entities-sentinel.js (loaded right after this file).

function _isEnemyTargetable(enemy) {
    return !!enemy && !!enemy.type && !enemy.type.startsWith('enemy_bullet')
        && enemy.type !== 'abyssal_chain' && enemy.type !== 'veilshroud_echo'
        && !enemy.inCoronation && !enemy._stealthed
        && !(enemy.type === 'ammit' && _ammitAbsorbHit(enemy));
}

function _isCCImmune(enemy) {
    return enemy.type === 'egregor' || enemy.type === 'dargruel' || enemy.type === 'leviathan'
        || (enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0)
        || (enemy.type === 'raphael' && enemy.raphaelInvulnerable) || !!enemy._urielCCImmune
        || (enemy._ibCCImmune && enemy.ironBodyHits > 0);
}

function findClosestEnemy(x, y) {
    let closest = null, closestDist = Infinity;
    for (let enemy of enemies) {
        if (!_isEnemyTargetable(enemy)) continue;
        let d = Math.hypot(enemy.x - x, enemy.y - y);
        if (d < closestDist) { closest = enemy; closestDist = d; }
    }
    return closest;
}

function findClosestSentinelOrPlayer(x, y) {
    let targets = [...sentinels, player];
    let closest = null, closestDist = Infinity;
    for (const target of targets) {
        const d = Math.hypot(target.x - x, target.y - y);
        if (d < closestDist) { closest = target; closestDist = d; }
    }
    return closest;
}

// Helper: add shield to an enemy. Every defensive "extra HP layer" that
// isn't a genuinely separate object (Marchosias's rotating arc barrier,
// Goliath's Joker copy of it) lives in this one field, Thaelis's Tenacity
// included: see the standardization note near effectiveHp below.
function _addEnemyShield(enemy, amount) {
    if (!amount || amount <= 0) return;
    if (enemy.type === 'thaelis_cocoon') return; // no shield from any outside source, only its own HP pool matters
    amount *= _walpurgisHealShieldMult(); // Walpurgis (Huyết Dạ): +5% shield effectiveness per stack
    if (enemy.type === 'thaelis') amount *= _thaelisSustainMult(enemy); // Penelope's Shroud
    // docs/combat-scaling-rebalance.md Part 3: ordinary enemy shields have an
    // aggregate cap of 50% Max HP. Goliath's own stricter 30% Hentry cap is
    // already enforced upstream by _goliathGrantShield before this runs.
    const room = Math.max(0, enemy.maxHp * 0.50 - (enemy.shield || 0));
    amount = Math.min(amount, room);
    if (amount <= 0) return;
    _goliathTrackResourceGain(enemy, amount);
    enemy.shield = (enemy.shield || 0) + amount;
    if (enemy.type === 'thaelis') enemy._shieldPeak = (enemy._shieldPeak || 0) + amount; // the shield ring measures itself against every shield it was given
}

// Aggregate shield cap for friendly units (docs/combat-scaling-rebalance.md
// Part 3): allies (Sentinel, Yuusha squad, Skill D spaceships) cap total
// shield at 30% Max HP, mirroring _addEnemyShield's 50% cap above. Returns
// the amount actually granted, since callers that track their own sub-budget
// (e.g. Blessing of the Primordial's per-tick shield) need the clamped value.
function _addAllyShield(unit, amount) {
    if (!amount || amount <= 0) return 0;
    const cap = (unit.maxHp || 0) * 0.30;
    const room = Math.max(0, cap - (unit.shield || 0));
    const grant = Math.min(amount, room);
    if (grant <= 0) return 0;
    unit.shield = (unit.shield || 0) + grant;
    return grant;
}

// triggerDemonGift moved to js/entities/misc-enemies.js.

function spawnBossShockwave(x, y, ownerType, dmg) {
    bossShockwaves.push({
        x: x, y: y,
        radius: 0,
        maxRadius: Math.hypot(canvas.width, canvas.height),
        speed: 12,
        hitSentinels: new Set(),
        active: true,
        _ownerType: ownerType || null,
        // Own-Max-HP category (docs/combat-scaling-rebalance.md Part 2):
        // computed once at cast time from the caster's own Hs, since the same
        // wave/collision code serves both Dargruel's real Maou Haki and
        // Goliath's Joker copy of it, at different coefficients.
        _dmg: dmg || 0,
    });
    _setShake(20, 600);
    if (window.AudioMgr) window.AudioMgr.startMaouHaki();
}

// Marchosias (Arc Barrier still up) and Egregor (still has any live tentacle)
// share a rolling 700ms piercing-damage cap: 20% MaxHP total, tracked per
// enemy so a burst of piercing hits landing within the same window (e.g.
// Blood Arrow's 5-arrow volley) can't add up to more than that regardless of
// how many separate hits it takes to get there. Once the barrier/tentacles
// are gone this cap no longer applies at all.
function _applyCapLeak(raw, cap, source) {
    if (!(raw > cap)) return raw;
    if (source && source._sagUnion) return raw;
    const leak = source && source._capLeak;
    if (leak > 0) return Math.min(raw, Math.ceil(cap * 2), Math.ceil(cap + (raw - cap) * leak));
    return Math.ceil(cap);
}

function _capPierceBurstDamage(enemy, dmg, source) {
    const now = performance.now();
    enemy._pierceBurstHits = (enemy._pierceBurstHits || []).filter(h => now - h.t < 700);
    const dealtSoFar = enemy._pierceBurstHits.reduce((s, h) => s + h.dmg, 0);
    const room = Math.max(0, Math.ceil(enemy.maxHp * 0.20) - dealtSoFar);
    const allowed = Math.max(0, _applyCapLeak(dmg, room, source));
    enemy._pierceBurstHits.push({ t: now, dmg: allowed });
    return allowed;
}

function _timelineFavorArmored(enemy) {
    return window._administratorsFavorActive && enemy._adminBlessing && enemy.type !== 'goliath';
}

function _updateTimelineFavorRegen(enemy, deltaTime) {
    if (!_timelineFavorArmored(enemy) || enemy.hp <= 0 || enemy._markedForDeath || enemy._deathPhase
        || enemy.dyingLaserPhase || enemy.dying || (enemy.type === 'uriel' && enemy._stealthed)) return;
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * TD_FAVOR_REGEN * deltaTime / 1000);
}

function _chainBlocked(from, to) {
    return to.type === 'marchosias' && from.type.startsWith('enemy_bullet') && from.ownerRef === to;
}

function dealDamage(enemy, source) {
    if (enemy._amScarab) {
        if (!(enemy.hp > 0) || !Number.isFinite(source.damage) || !(source.damage > 0)) return;
        if (source.type !== 'player_auto' && source.type !== 'player_charged' && source._statSrc !== 'Overload Laser' && source._statSrc !== 'Overload Laser: Mirror') return;
        enemy.hp = 0; _ammitSound('ammit-scarab-pop', enemy.x, enemy.y); enemy.ownerRef = null; return;
    }
    if (enemy.type === 'ammit' && ((!Number.isFinite(source.damage) && source.damage !== undefined) || (!Number.isFinite(source.percentDamage) && source.percentDamage !== undefined))) return;
    if (source.type === 'player_auto' || source.type === 'player_charged') _tyOnShipHit(enemy, source);
    if (window._capMountain && (enemy.hasOwnProperty('shotsFiredSinceSpecial') || enemy.role || window.skillDSpaceships.includes(enemy))
        && _capBlocksSource(source, enemy)) return;
    if (enemy.type === 'abyssal_chain') return;
    // Nothing from the player's side gets past a Uriel barrier. Damage over time already on a target keeps ticking, and the
    // Overload Laser checks each beam against the barrier itself, since every clone fires from its own spot.
    if (window._urielBarriers?.length && !source._isSthDot && !source._isTyVenomDot && source._statSrc !== 'Overload Laser'
        && !(enemy.hasOwnProperty('shotsFiredSinceSpecial') || enemy.role || window.skillDSpaceships?.includes(enemy))
        && _urielBarrierShields(enemy)) return;
    if (enemy.type === 'ammit' && _ammitAbsorbHit(enemy)) return;

    // Marchosias, Last Ward: below 30% HP with the barrier up, the barrier soaks every hit meant for the body, true damage and damage over time included
    if (enemy.type === 'marchosias' && enemy.hp < enemy.maxHp * 0.30 && (source.damage > 0 || source.percentDamage > 0) && _soakIntoArcBarrier(enemy, source)) {
        if (typeof _muiTryRollSunder === 'function') _muiTryRollSunder(enemy, source);
        return;
    }

    // GOLIATH Alpha/Transforming: bất khả xâm phạm tuyệt đối (Iron Body vĩnh
    // viễn) — không có ngoại lệ nào được xuyên thủng trong pha này.
    if (enemy.type === 'goliath' && enemy.phase !== 'true_form') return;
    if ((source.type === 'player_auto' || source.type === 'player_charged') && typeof _aqOnShipBulletHit === 'function') _aqOnShipBulletHit(enemy, source);

    // GOLIATH đang chạy chuỗi hiệu ứng nổ chết: bỏ qua mọi damage tới thêm.
    if (enemy.type === 'goliath' && enemy._deathPhase) return;

    if (enemy.type === 'goliath' && enemy.phase === 'true_form') {
        // Inevitable (NEW): Iron Body tuyệt đối 1.5s ngay sau khi biến hình
        // xong — bất khả xâm phạm hoàn toàn, không ngoại lệ nào xuyên nổi
        // (kể cả true damage/xuyên), giống hệt luật Alpha/Transforming.
        if (enemy._transformIronBodyEnd && performance.now() < enemy._transformIronBodyEnd) {
            createParticles(enemy.x, enemy.y, 6, '#f59e0b', 2, 7);
            if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', enemy.x, enemy.y);
            return;
        }
        // Fracture Step: lớp Iron Body vừa nhận lúc dịch chuyển, hấp thụ trọn
        // từng đòn (giống Coronation ironBodyHits đã có sẵn trong codebase)
        if (enemy._fractureIronBodyHits > 0 && (source.damage > 0 || source.percentDamage > 0)) {
            enemy._fractureIronBodyHits--;
            createParticles(enemy.x, enemy.y, 6, '#f59e0b', 2, 7);
            if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', enemy.x, enemy.y);
            return;
        }
        // Warding Palm: đòn tới từ Skill F/D/tia Photokrystos — sức mạnh khởi
        // nguyên của những đòn này quá mạnh nên KHÔNG BAO GIỜ bị chặn đứng
        // hoàn toàn, kể cả khi đỡ thành công. 35% mỗi đòn đỡ được (chỉ ăn 10%
        // MaxHP), 65% đỡ hụt (ăn 22% MaxHP) — tính PER HIT, không phải trần
        // cộng dồn cho cả trận.
        if (source._isSkillF || source._isSkillD || source.isSpiritLaser) {
            const _blocked = Math.random() < 0.35;
            enemy._wardingPalmFlash = { end: performance.now() + 500, success: _blocked };
            // Per AanSensei: trimmed down a bit (was 15%/35%) - still a
            // meaningful chunk of Goliath's HP bar per hit, just not quite
            // as brutal against a Skill F/D-heavy loadout.
            const dmg = enemy.maxHp * (_blocked ? 0.10 : 0.22) * _adaptiveSkillMult(source, enemy) * _tyDamageMult();
            if (_blocked) createParticles(enemy.x, enemy.y, 14, '#c084fc', 3, 9);
            // This branch computes its own damage and returns before the main
            // pipeline below, so it has to go through the shared lethal path
            // itself. Subtracting HP straight here (and flagging
            // _markedForDeath) skipped Unbroken Will completely, which is why
            // a Skill F / Skill D / Photokrystos-laser finishing blow killed
            // Goliath outright with no save and no death animation.
            _goliathApplyTrueFormDamage(enemy, dmg);
            if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', enemy.x, enemy.y);
            // Warding Palm alone means a Goliath fight eats several full Skill
            // F cooldowns - landing a Skill F hit on it refunds 1.5s off Skill
            // F's own cooldown to make the fight less of a slog.
            if (source._isSkillF && typeof lastSkillF !== 'undefined') {
                lastSkillF = Math.min(performance.now(), lastSkillF - 1500);
            }
            return;
        }
        // Joker Marchosias: Arc Barrier hấp thụ đòn TRƯỚC KHI chạm thân (nếu
        // đang sống) — 'evaded'/'absorbed' thì return luôn (0 dame vào thân),
        // 'passthrough' (đòn xuyên) thì source.damage/percentDamage đã bị trừ
        // 30% ngay trong hàm, tiếp tục chảy xuống pipeline chung bên dưới.
        if (enemy._jokerState['Marchosias']) {
            const _barrierResult = _goliathMarchosiasBarrier(enemy, source);
            if (_barrierResult === 'evaded') return;
            if (_barrierResult === 'absorbed') {
                if (typeof _muiTryRollSunder === 'function') _muiTryRollSunder(enemy, source);
                return;
            }
        }
    }

    // Circuit Link: enemy đang bị Goliath (còn ở pha Alpha) liên kết — thiệt
    // hại 1 đòn bị giới hạn tối đa 80% Max HP của CHÍNH enemy đó (để nó
    // không bị one-shot xoá sổ trước khi Damage Pull kịp ghi sổ), và phần
    // thiệt hại thực nhận được cộng dồn vào sổ ghi của Goliath.
    if (enemy._goliathLinkedTo && enemy._goliathLinkedTo.phase === 'alpha') {
        const g = enemy._goliathLinkedTo;
        const cap = enemy.maxHp * 0.8;
        let dmg = Math.ceil((source.damage || 0) + (enemy.maxHp * (source.percentDamage || 0)));
        if (dmg > cap) {
            source = Object.assign({}, source, { damage: cap, percentDamage: 0 });
            dmg = cap;
        }
        g._linkedLedger.set(enemy, (g._linkedLedger.get(enemy) || 0) + dmg);
        // Ngoại lệ Damage Pull: nếu đòn KẾT LIỄU tới từ Skill F/D/tia laser tối
        // thượng Photokrystos (sát thương lý thuyết gần như vô hạn), đánh dấu
        // lại để death-hook ở main.js cộng phẳng +50,000 thay vì % ledger thật.
        if (source.isSpiritLaser || source._isSkillF || source._isSkillD) enemy._goliathLethalWasUncapped = true;
    }
    // Coronation: apostle undergoing transformation, immortal, cannot take damage
    if (enemy.type === 'apostle' && enemy.inCoronation) return;

    if (enemy.type === 'leviathan' && enemy.afoShieldActive) {
        // Shield blocks ALL damage, chỉ đếm hit (max 200)
        if (source.damage > 0 || source.percentDamage > 0) {
            enemy.afoHitCount = Math.min(250, (enemy.afoHitCount || 0) + 1);
            // Local flash at the actual impact point instead of the shield
            // just sitting still while it's being shot — purely visual,
            // doesn't change what the shield blocks or how it breaks.
            if (!window._levShieldRipples) window._levShieldRipples = [];
            if (window._levShieldRipples.length < 24) {
                const _hx = source.x !== undefined ? source.x : enemy.x;
                const _hy = source.y !== undefined ? source.y : enemy.y;
                window._levShieldRipples.push({ owner: enemy, x: _hx, y: _hy, spawnAt: performance.now(), duration: 380 });
            }
        }
        return;
    }

    // Leviathan đang dying: chặn mọi damage VÀ không cho HP thay đổi
    if (enemy.type === 'leviathan' && enemy.dyingLaserPhase) {
        return; // ignore all damage during death sequence
    }

    // Thaelis fresh out of its Cocoon: brief invulnerability so it isn't
    // punished for the exact frame it reappears on.
    if (enemy.type === 'thaelis' && enemy._reviveInvulnEnd && performance.now() < enemy._reviveInvulnEnd) {
        return;
    }

    // Thaelis Cocoon: CC immune, absolute Iron Body, and fully untargetable
    // all in one gate - cannot be damaged directly by anything, from any
    // source (Skill F/D's own hp=0 shortcuts still bypass this, same as
    // every other enemy). The only way to hurt it is to kill enough of its
    // Guards within the timer - see the guard-death handling in main.js.
    if (enemy.type === 'thaelis_cocoon') {
        return;
    }

    // Thaelis Cocoon Guards: fully immune to every DoT source in the game
    // (Tesla Coil, Dimensional Rift's Soul Devourer, Solar Flare) - only a
    // direct hit counts against them, so a Guard can't just be tagged with a
    // tick and left to melt on its own.
    if (enemy.type === 'thaelis_guard' && (source.isTeslaDot || source._isDtuDot || source._isNocToiDot || source._isSthDot || source._isSrDot || source._isTyVenomDot)) {
        return;
    }
    // Uriel: immune to every DOT source (Tesla Coil, Dimensional Rift's Soul
    // Devourer, Solar Flare, Yog-Sothoth's own tick, Soul Reaver) - a
    // Covenant King never gets whittled down by a lingering tick, only a
    // direct hit counts.
    if (enemy.type === 'uriel' && (source.isTeslaDot || source._isDtuDot || source._isNocToiDot || source._isSthDot || source._isSrDot || source._isTyVenomDot)) {
        return;
    }
    // Raphael's Custos Aeternus shield, while its layers are still up, is
    // fully immune to every DoT/lingering-effect source in the game (Tesla
    // Coil, Dimensional Rift's Soul Devourer, Solar Flare, Yog-Sothoth's own
    // tick, Soul Reaver) - same immunity Uriel and Thaelis Guards get.
    // Without this, a Dimensional Rift tick still carried source.damage>0
    // and silently chipped a Custos layer per tick even though the shield
    // read as "invulnerable" - a rift left sitting on Raphael could burn
    // through all its layers on its own, no direct hit needed.
    if (enemy.type === 'raphael' && enemy.raphaelInvulnerable
        && (source.isTeslaDot || source._isDtuDot || source._isNocToiDot || source._isSthDot || source._isSrDot || source._isTyVenomDot)) {
        // Small cyan ward spark, throttled to once every ~200ms per enemy -
        // a DoT ticks far faster than that, and a full particle burst on
        // every single tick would be both wasteful and visually noisy.
        // Reads as "this tick did nothing" distinct from the bigger white
        // flash a real absorbed hit gets below.
        const _wardNow = performance.now();
        if (!enemy._lastWardSparkAt || _wardNow - enemy._lastWardSparkAt > 200) {
            enemy._lastWardSparkAt = _wardNow;
            createParticles(enemy.x, enemy.y, 4, '#7fe6ff', 1, 3);
        }
        // Wisdom King: every tick landed while Custos is up still counts
        // toward the 80-hit Wisdom Orb tally below (see the direct-hit
        // branch), completely separate from the throttled 20-hit Custos
        // counter - a DoT sitting on Raphael "teaches" it just as much as a
        // real attack would, even though it can't chip the shield itself.
        if (typeof _raphaelRegisterWisdomHit === 'function') _raphaelRegisterWisdomHit(enemy);
        return;
    }
    if (enemy.type === 'raphael' && enemy.raphaelInvulnerable) {
        if (source.damage > 0 || source.percentDamage > 0) {
            if (typeof _raphaelRegisterWisdomHit === 'function') _raphaelRegisterWisdomHit(enemy);
            // Throttled to at most 1 counted hit per ~175ms, same spirit as
            // the DoT ward-spark above. Skill A's Thunder Orbs fire up to 20
            // orbs a cast, each landing as 2 separate dealDamage calls (a
            // main hit + a true-damage follow-up) - unthrottled, a single
            // cast that converges on Raphael could burn through the entire
            // 20-hit pool in one burst, making the "20 hits" figure
            // meaningless against burst sources while still working as
            // intended against single-hit attacks. Damage is still fully
            // absorbed either way (the function returns below regardless);
            // this only throttles how fast the counter itself moves.
            const _custosNow = performance.now();
            const _custosThrottled = enemy._lastCustosHitAt && _custosNow - enemy._lastCustosHitAt < 175;
            if (_custosThrottled) return;
            enemy._lastCustosHitAt = _custosNow;
            enemy.raphaelCustosHits = (enemy.raphaelCustosHits || 0) + 1;
            // A short, non-overlapping flash instead of the generic 500ms
            // addExplosion() this used to call - at sustained fire rate the
            // 175ms throttle above still lets a new hit land well before a
            // 500ms explosion finishes, so up to ~3 of them used to stack
            // and cross-fade at once, reading as a screen-wide strobe/
            // flicker rather than a single clean "hit blocked" pulse.
            // Shorter than the throttle window itself, so at most one is
            // ever on screen (see the flash render, render/enemy-raphael.js).
            enemy._custosFlashUntil = _custosNow + 140;
            createParticles(enemy.x, enemy.y, 6, 'white', 1, 4);
            if (enemy.raphaelCustosHits >= 20) {
                enemy.raphaelInvulnerable = false;
                enemy._custosExpired = true;
                // One-time defensive grant based on allies in support aura when Custos breaks
                {
                    const _aR = canvas.width / 2;
                    const _inAura = enemies.filter(a =>
                        a !== enemy && a.hp > 0 && !a._markedForDeath &&
                        !a.type.startsWith('enemy_bullet') && a.type !== 'veilshroud_echo' &&
                        Math.hypot(a.x - enemy.x, a.y - enemy.y) <= _aR
                    ).length;
                    // docs/combat-scaling-rebalance.md Part 3
                    if (_inAura === 0) {
                        _addEnemyShield(enemy, enemy.maxHp * 0.08);
                    } else {
                        const _bPct = _inAura >= 4 ? 0.25 : _inAura >= 3 ? 0.20 : _inAura >= 2 ? 0.15 : 0.10;
                        _addEnemyShield(enemy, enemy.maxHp * _bPct);
                    }
                }
            }
            return;
        }
    }

    if (enemy.absoluteShield) {
        if (source.damage > 0 || source.percentDamage > 0) {
            enemy.absoluteShield = false;
            addExplosion(enemy.x, enemy.y, enemy.size * 2, 'gold');
            if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', enemy.x, enemy.y);
            return;
        }
    }

    // Evade scales from min to max over 3 minutes: lesser 1–2%, abnormal 3–5%, elite 5–10%, dominator 10–15%
    let _skillDEvadeDmgBonus = 0;
    {
        const _t = Math.min(1, gameElapsedTime / 180000);
        const _evadeLesser   = 0.01 + _t * 0.01;
        const _evadeAbnormal = 0.03 + _t * 0.02;
        const _evadeElite    = 0.05 + _t * 0.05;
        const _evadeDom      = 0.10 + _t * 0.05;
        let _evade = ({
            'apostle': _evadeLesser,
            'veilshroud': _evadeAbnormal, 'thaelis': _evadeAbnormal, 'thaelis_guard': _evadeAbnormal, 'uriel': _evadeAbnormal,
            'raphael': _evadeElite, 'marchosias': _evadeElite, 'egregor': _evadeElite, 'ammit': _evadeElite,
            'dargruel': _evadeDom, 'leviathan': _evadeDom
        })[enemy.type] || 0;
        // Marchosias: +10% extra body evade while arc barrier is alive
        if (enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0) _evade += 0.10;
        // Inevitable (Dargruel): +5% evade per 6% MaxHP lost, cap +30%
        if (enemy.type === 'dargruel') {
            const _hpLostPct = (1 - enemy.hp / enemy.maxHp) * 100;
            _evade += Math.min(0.30, Math.floor(_hpLostPct / 6) * 0.05);
        }
        // Goliath (NEW): riêng, không dùng bảng tier chung ở trên (giữ 0 nếu
        // chưa vào True Form). 40% ngay lúc vừa biến hình xong, decay tuyến
        // tính về 33% trong 15s rồi giữ nguyên 33%. Cộng thêm +10% (không cộng
        // dồn dù trigger nhiều mốc cùng lúc — chỉ 1 lớp +10% duy nhất, refresh
        // lại 3.5s) mỗi lần HP tụt xuyên qua 75/50/25% — có thể lặp lại vô hạn
        // lần nếu hồi lên rồi tụt lại đúng mốc đó, khác hẳn khiên Threshold
        // Ward (chỉ phát 1 lần/mốc trong cả trận). Không áp dụng cho Skill F/
        // D/tia Photokrystos — 3 nguồn đó đã return sớm qua Warding Palm,
        // không bao giờ chạy tới khối evade này.
        if (enemy.type === 'goliath' && enemy.phase === 'true_form') {
            const _gDecayT = Math.min(1, (performance.now() - (enemy._trueFormEnteredAt || performance.now())) / 15000);
            _evade = 0.40 - _gDecayT * 0.07;
            if (enemy._evadeThresholdBuffEnd && performance.now() < enemy._evadeThresholdBuffEnd) _evade += 0.10;
            // Per AanSensei: a further permanent +10% evade once Unbroken
            // Will has actually triggered, on top of everything else above.
            if (enemy._unbrokenWillUsed) _evade += 0.10;
        }
        // Against Chaos (Uriel): own formula entirely replaces the tier
        // table above, scaling with the current living horde size and
        // self-decaying every successful dodge (see _urielOnDodge).
        if (enemy.type === 'uriel' && typeof _urielCurrentEvade === 'function') {
            _evade = _urielCurrentEvade(enemy);
        }
        // Wisdom King (Raphael): once Custos Aeternus has broken, replaces
        // the elite-tier evade entirely with a flat 20%, +5% more (25%
        // total) specifically against player/Sentinel/spirit fire - the
        // sources a real fight is mostly made of - rather than every
        // source equally. While Custos is still up this doesn't apply at
        // all; the shield is already absorbing everything outright.
        if (enemy.type === 'raphael' && !enemy.raphaelInvulnerable) {
            _evade = 0.20;
            const _isPlayerSideFire = source.type === 'player_auto' || source.type === 'player_charged'
                || source.type === 'sentinel_auto' || source.type === 'sentinel_special'
                || source.isSpirit || source.isPhoto;
            if (_isPlayerSideFire) _evade += 0.05;
        }
        // Walpurgis (Huyết Dạ): +5% evade per stack, applies on top of every
        // enemy's own tier/type evade (including types with 0 base evade).
        _evade += _walpurgisEvadeBonus();
        // Veilshroud keeps a small evade edge over the abnormal tier.
        if (enemy.type === 'veilshroud') _evade += 0.02;
        // Thaelis: evade from the Ulysses' Return boon while it lasts.
        if (enemy.type === 'thaelis') _evade += _thaelisReturnBoonEvade(enemy);
        // SKILL D Mark & Annihilate: -10% evade for 2s. Evade can never go
        // negative, so any reduction past the enemy's current evade converts
        // 1:1 into bonus damage taken on this hit instead of being wasted.
        if (enemy._skillDEvadeDebuffEnd && performance.now() < enemy._skillDEvadeDebuffEnd) {
            _skillDEvadeDmgBonus = Math.max(0, 0.10 - _evade);
            _evade = Math.max(0, _evade - 0.10);
        }
        if (source._dauReflect || (typeof _dauHasDaybreak === 'function' && _dauHasDaybreak(enemy))) {
            if (enemy.type === 'goliath') {
                _evade = Math.max(0, _evade - DAU_GOLIATH_EVADE_CUT);
            } else {
                _evade = 0;
            }
        }
        if (_evade > 0 && !source._ignoreEvade && Math.random() < _evade) {
            if (enemy.type === 'goliath') {
                // Riêng cho Goliath: vòng lục giác tím giãn ra + thân nhấp
                // nháy nhanh (xem _drawGoliathEvadeFlash, enemy-goliath.js) —
                // khác hẳn flash xanh nhạt generic, để "phase né đòn" rõ ràng
                // dễ nhận ra hơn thay vì lẫn với flash chung của mọi enemy.
                enemy._evadeFlashEnd = performance.now() + 400;
                createParticles(enemy.x, enemy.y, 16, '#c084fc', 3, 8);
            } else {
                addExplosion(enemy.x, enemy.y, enemy.size * 0.55, '#aaddff');
            }
            // Evaded body hits on Marchosias can still trigger sword
            if (enemy.type === 'marchosias') _tryTriggerMarchosiasCounter(enemy);
            if (enemy.type === 'uriel' && typeof _urielOnDodge === 'function') _urielOnDodge(enemy);
            return;
        }
    }

    if (source.applySoulReaver && enemy.type !== 'uriel') {
        enemy.soulReaver = true;
        enemy.soulReaverEnd = performance.now() + 2000;
    }

    const currentTime = performance.now();
    if (enemy.vulnStacks && enemy.vulnEndTime && currentTime > enemy.vulnEndTime) {
        enemy.vulnStacks = 0;
        enemy.vulnEndTime = 0;
        enemy.vulnTrueDmgEnd = 0;
    }

    const oldHP = enemy.hp;
    const _wasAliveBeforeHit = oldHP > 0 && !enemy._markedForDeath;
    enemy.shield = enemy.shield || 0;
    const isSentinel = enemy.hasOwnProperty('shotsFiredSinceSpecial');
    const isSpaceship = window.skillDSpaceships.includes(enemy);
    const enemyMaxHp = enemy.maxHp || enemy.hp;
    // percentDamage always scales off raw MaxHP now, never current shield -
    // a big shield used to inflate every %-based hit landing on it, which
    // punished healers/shield-grantors for helping and rewarded whoever
    // stacked the most temporary shield. "EP" (MaxHP+Shield) as a separate
    // scaling basis is retired; MaxHP alone is the only number that matters here.
    const effectiveHp = enemyMaxHp;
    let totalDamage = Math.ceil(((source.damage === undefined ? 0 : source.damage) + (effectiveHp * (source.percentDamage || 0))) * _adaptiveSkillMult(source, enemy));
    if (isSentinel) totalDamage = Math.ceil(totalDamage * _sentinelIncomingMult(source));

    // Warding Palm (NEW, thử nghiệm): mọi sát thương từ Phōtokrystos (đạn
    // homing gắn isPhoto, boomerang gắn _isPhotoSourced) giảm thẳng 40% khi
    // đánh Goliath True Form — áp dụng SỚM, trước DR/Inevitable cap/true-dmg
    // bypass, để đè lên cả 2 loại sát thương thường lẫn true damage (boomerang).
    // Back to Motherland (đại kỹ của Remembrance Spirit) mượn cờ isPhoto cho
    // mục đích khác, không phải đòn Photokrystos thật, nên loại trừ riêng.
    if (enemy.type === 'goliath' && enemy.phase === 'true_form' && !(enemy._muiSunderMs > 0) && (source.isPhoto || source._isPhotoSourced)
        && source._statSrc !== 'Skill S: Back to Motherland') {
        // docs/combat-scaling-rebalance.md Part 3: partly offsets removing
        // the double Glory application while keeping boss resistance.
        totalDamage = Math.ceil(totalDamage * 0.80);
    }

    if (!isSentinel && !source._vanguardTag && !source._noBase60
        && (source.damage > 0 || (source.percentDamage || 0) > 0)
        && !source.isTeslaDot && !source._isNocToiDot
        && !source._isDtuDot && !source._isSthDot && !source._isSrDot && !source._isTyVenomDot && !source._yogExplosion) {
        // Flat impact bonus, expressed as a coefficient of the player's ATK
        // stat (docs/combat-scaling-rebalance.md, Part 1) instead of a bare
        // constant - at the conversion baseline (player.atk = 100) this is
        // exactly the same +60 as before.
        totalDamage += 0.069 * player.atk;
        // Sigil: Lion's Roar — every eligible primary hit also deals 1% of
        // the enemy's own lost HP as bonus dmg (docs/combat-scaling-rebalance.md Part 5)
        if (_hasBuff('su_tu_hong')) {
            totalDamage += Math.ceil((enemy.maxHp - enemy.hp) * 0.01);
        }
    }

    // docs/combat-scaling-rebalance.md Part 5: none of this outgoing-buff
    // chain (Glory, Parry, Yuuki, Compound Interest, Chain Lightning, Circuit
    // Engineer, Death Mark, Divine Fate, Vulnerability stacks, Skill D
    // evade overflow, Dimensional Rift) re-applies to the Yog-Sothoth marked
    // explosion - its accumulated damage already had each of these applied
    // once, when the contributing hit that fed it actually landed. It also
    // never applies when the target is a Sentinel (isSentinel) - every one
    // of these is a bonus for the player's own side's outgoing damage, and
    // without this guard an enemy attacking a Sentinel while e.g. Glory or
    // Yuuki was active picked up the same bonuses meant for allies.
    if (!source._yogExplosion && !isSentinel) {
    if (gloryForJusticeActive) {
        // docs/combat-scaling-rebalance.md Part 3: one shared x1.55 for
        // in-scope outgoing damage, replacing the old core x1.70.
        totalDamage = Math.ceil(totalDamage * 1.55);
    }

    // Accurate Parry buff: +25% tất cả damage đầu ra trong 4s
    if (accurateParryActive && performance.now() < accurateParryEndTime) {
        totalDamage = Math.ceil(totalDamage * 1.25);
    }

    if (_yuukiBonus > 0) {
        totalDamage = Math.ceil(totalDamage * (1 + _yuukiBonus));
    }

    if (!isSentinel && !isSpaceship) totalDamage = Math.ceil(totalDamage * _tyDamageMult());
    if (!isSentinel && !isSpaceship && typeof _thinMDomain === 'function') totalDamage = Math.ceil(totalDamage * _thinMDomain(enemy));

    // Compound Interest stacks: +0.5% damage each, up to +40%.
    if (_hasBuff('lai_kep') && window._capStacks > 0) {
        totalDamage = Math.ceil(totalDamage * _capDamageMult());
    }

    // Sigil: Circuit Engineer — any active debuff on the target (slow, DoT, Vulnerability,
    // Soul Reaver, Dimensional Rift, Yog mark, ...) grants +25% dmg taken (docs/combat-scaling-rebalance.md Part 5)
    if (_hasBuff('ky_su_dien') && !isSentinel && _hasAnyDebuff(enemy)) {
        totalDamage = Math.ceil(totalDamage * 1.25);
    }

    // Sigil: Daybreak Crow (Dawn Herald) bonus incoming damage
    if (!isSentinel && typeof _dauHasDaybreak === 'function' && _dauHasDaybreak(enemy)) {
        totalDamage = Math.ceil(totalDamage * DAU_DAYBREAK_DAMAGE_MULT);
    }

    // Sigil: Wraith Warden Spirit Array doubles sigil-sourced damage on targets inside the array.
    if (totalDamage > 0 && (source.damage > 0 || (source.percentDamage || 0) > 0)
        && enemy._muiArrayUntil > currentTime
        && typeof _isSigilDamageSource === 'function' && _isSigilDamageSource(source)) {
        totalDamage = Math.ceil(totalDamage * 2);
    }

    // Sigil: Death Mark — linear 0%→40% from 100%→21% HP; flat +50% at ≤20% (docs/combat-scaling-rebalance.md Part 5)
    if (_hasBuff('tu_huyet') && !isSentinel) {
        const _tuFrac = enemy.hp / (enemy.maxHp || enemy.hp);
        if (_tuFrac <= 0.20) {
            totalDamage = Math.ceil(totalDamage * 1.65);
        } else {
            totalDamage = Math.ceil(totalDamage * (1 + (1 - _tuFrac) / 0.79 * 0.50));
        }
    }

    // Sigil: Divine Fate: +60% dmg while enemies are petrified, at wave start or from the Fate meter (docs/combat-scaling-rebalance.md Part 5)
    if (_hasBuff('than_menh') && window._leoPetrifyMs > 0) {
        totalDamage = Math.ceil(totalDamage * LEO_FATE_DAMAGE_MULT);
    }

    // Trọng Thương: +12% mỗi stack (max 4 stacks = +48%), docs/combat-scaling-rebalance.md Part 3
    if (enemy.vulnStacks && enemy.vulnStacks > 0) {
        totalDamage = Math.ceil(totalDamage * (1 + enemy.vulnStacks * 0.12));
    }

    // SKILL D Mark & Annihilate: evade debuff overflow (computed above, in the
    // evade check) becomes bonus damage taken on this same hit.
    if (_skillDEvadeDmgBonus > 0) {
        totalDamage = Math.ceil(totalDamage * (1 + _skillDEvadeDmgBonus));
    }

    // Dimensional Rift zone: +20% incoming damage (docs/combat-scaling-rebalance.md Part 3)
    if (enemy._inDimensionalRift) {
        totalDamage = Math.ceil(totalDamage * 1.20);
    }

    // Yuuki's target-Max-HP bonus: +0.35% per tier, maxing out at 15 tiers
    // (+5.25%) by wave 20, on its own schedule separate from the damage
    // multiplier further up, which keeps growing to wave 36.
    //
    // Added here, after every multiplier above, rather than in the middle of
    // them. Sitting mid-chain it was itself multiplied by everything
    // downstream (Compound Interest, Chain Lightning, Circuit Engineer, Death Mark,
    // Divine Fate, Vulnerability, Skill D's evade overflow, Dimensional
    // Rift), so on a stacked build +5.25% Max HP landed as roughly ten times
    // that and the weapon's own damage stopped mattering. It still goes
    // through the target's DR below like any other damage.
    //
    // Charged at most once per YUUKI_HP_PCT_INTERVAL_MS per target, so a
    // stream of small hits no longer collects it once per hit.
    if (_yuukiHpPctTiers > 0) {
        const _yNow = performance.now();
        if (!enemy._yuukiHpPctAt || _yNow - enemy._yuukiHpPctAt >= YUUKI_HP_PCT_INTERVAL_MS) {
            enemy._yuukiHpPctAt = _yNow;
            totalDamage += Math.ceil(enemy.maxHp * 0.0035 * _yuukiHpPctTiers);
        }
    }
    }

    // vuln 4 stacks -> 2.5s window. hit still eats shield/barrier as normal,
    // just gets +50% incoming dmg tacked on as true dmg (see _vulnTrueBonus
    // near the end). no longer a full convert-to-true-dmg like before
    const inTrueDmgWindow = enemy.vulnTrueDmgEnd && performance.now() < enemy.vulnTrueDmgEnd;

    // Egregor, Collective Mind
    if (enemy.type === 'egregor' && !source.isTrueDamage) {
        if (!isSentinel && !isSpaceship && !(enemy.ironBodyHits > 0 && !source._bypassIronBody) && !(enemy._urielIB && !source._bypassIronBody) && typeof _muiTryRollSunder === 'function') {
            _muiTryRollSunder(enemy, source);
        }
        const _egSundered = enemy._muiSunderMs > 0;
        const _allTentDead = !enemy._tentacleHps || enemy._tentacleHps.every(hp => hp <= 0);
        if (!_allTentDead) {
            const _applyTentacleDmg = () => {
                // Mind Link rage: +5% tentacle DR per stack, max +25%
                const _rageTentDR = _egSundered ? 0 : Math.min(_stackCap('egregorRageDR'), (enemy._rageStacks || 0) * 0.05);
                const _tenDmg = Math.ceil(totalDamage * 0.35 * 0.75 * (1 - _rageTentDR));
                if (!enemy._tentacleHps) return;
                const _ti = enemy._tentacleHps.findIndex(hp => hp > 0);
                if (_ti === -1) return;
                const _tentMaxHp = Math.ceil(enemy.maxHp * 0.80);
                const _wasAlive = enemy._tentacleHps[_ti] > 0;
                if (enemy._tentHitAt) enemy._tentHitAt[_ti] = performance.now();
                enemy._tentacleHps[_ti] = Math.max(0, enemy._tentacleHps[_ti] - _tenDmg);
                if (_wasAlive && enemy._tentacleHps[_ti] <= 0) {
                    if (enemy._tentLostAt) enemy._tentLostAt[_ti] = performance.now();
                    enemy._ragePulseAt = performance.now();
                    enemy._tentaclesLost = (enemy._tentaclesLost || 0) + 1;
                    const _hpBefore = enemy.hp;
                    enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.ceil(enemy.maxHp * 0.04 * _walpurgisHealShieldMult())); // docs/combat-scaling-rebalance.md Part 3
                    _goliathTrackResourceGain(enemy, enemy.hp - _hpBefore);
                    enemy.maxHp += Math.ceil(_tentMaxHp * 0.20);
                    const _sc = (enemy.size / 2) / 110;
                    const _tiAngle = (_ti / 10) * Math.PI * 2;
                    const _tipDist = (44 + 150 + (_ti % 5) * 16) * _sc;
                    const _tipX = enemy.x + Math.cos(_tiAngle) * _tipDist;
                    const _tipY = enemy.y + Math.sin(_tiAngle) * _tipDist;
                    addExplosion(_tipX, _tipY, 55, '#00ffaa');
                    createParticles(_tipX, _tipY, 20, '#00ffcc', 2, 7);
                    createParticles(_tipX, _tipY, 10, '#ffffff', 1, 4);
                }
            };

            if (!source.isPiercing) {
                const _aliveTents = enemy._tentacleHps.filter(hp => hp > 0).length;
                if (Math.random() < (_aliveTents / 10) * 0.60) {
                    if (enemy._tentHitAt) enemy._tentHitAt[enemy._tentacleHps.findIndex(hp => hp > 0)] = performance.now();
                    return;
                }
                _applyTentacleDmg();
                // ≥4 tentacles lost: normal hits bleed through — 88% DR, hard cap 12% MaxHP
                if ((enemy._tentaclesLost || 0) >= 4) {
                    const _bleedDmg = Math.ceil(Math.min(_egSundered ? totalDamage : totalDamage * 0.12, enemy.maxHp * 0.12));
                    enemy.hp = Math.max(0, enemy.hp - _bleedDmg);
                    if (_wasAliveBeforeHit && _bleedDmg > 0) enemy._lastDamageSrc = (source && typeof source._statSrc === 'string') ? source._statSrc : '';
                    enemy._egBodyHitAt = performance.now();
                }
                return;
            }

            // Piercing: graze tentacle, then body takes 30% (capped 20% MaxHP)
            _applyTentacleDmg();
            if (enemy.hp <= 0) return;
            if (Math.random() < 0.05) return;
            let _pierceDmg = Math.min(
                _egSundered ? Math.ceil(totalDamage) : Math.ceil(totalDamage * 0.30),
                Math.ceil(enemy.maxHp * 0.20)
            );
            if (!_egSundered && enemy._nullSlashPhase === 'charging') _pierceDmg = Math.ceil(_pierceDmg * 0.70);
            if (!source._sagUnion) _pierceDmg = _capPierceBurstDamage(enemy, _pierceDmg, source);
            enemy.hp = Math.max(0, enemy.hp - _pierceDmg);
            if (_wasAliveBeforeHit && _pierceDmg > 0) enemy._lastDamageSrc = (source && typeof source._statSrc === 'string') ? source._statSrc : '';
            enemy._egBodyHitAt = performance.now();
            return;
        }
        // All tentacles dead: normal attacks — 50% DR, hard cap 20% MaxHP, applied directly
        if (!source.isPiercing) {
            const _bodyDmg = Math.min(_egSundered ? Math.ceil(totalDamage) : Math.ceil(totalDamage * 0.50), Math.ceil(enemy.maxHp * 0.20));
            enemy.hp = Math.max(0, enemy.hp - _bodyDmg);
            if (_wasAliveBeforeHit && _bodyDmg > 0) enemy._lastDamageSrc = (source && typeof source._statSrc === 'string') ? source._statSrc : '';
            enemy._egBodyHitAt = performance.now();
            return;
        }
    }

    let combinedDR = 0;
    // docs/combat-scaling-rebalance.md Part 3: the old code applied Null
    // Slash's charging DR twice (once here, once further below), a real
    // double-application bug - it's now a single +25% applied only in the
    // block further below.
    if (enemy.type === 'egregor') {
        combinedDR += 0.40;
        combinedDR += Math.min(0.15, (enemy._tentaclesLost || 0) * 0.03); // +3% DR per tentacle lost, max 15%
    }
    if (enemy.demonGiftEndTime && currentTime < enemy.demonGiftEndTime) {
        combinedDR += (enemy.demonGiftStacks === 2) ? 0.20 : 0.10;
    }

    if (enemy.type === 'dargruel' && enemy.hp < enemy.maxHp * 0.6) {
        const hpPercent = (enemy.hp / enemy.maxHp) * 100;
        const percentPointsLost = 60 - hpPercent;
        combinedDR += Math.min(0.30, (percentPointsLost * 0.75 / 100));
    }

    // Tenacity: +1% DR per 1% HP lost, cap 65% (docs/combat-scaling-rebalance.md Part 3)
    if (enemy.type === 'thaelis') {
        const hpLostPct = (1 - enemy.hp / enemy.maxHp) * 100;
        combinedDR += Math.min(0.65, hpLostPct * 0.01);
        // A Thaelis that climbed back out of its Cocoon is tougher than the
        // one that went in: +10% DR on top of Tenacity's own scaling.
        if (enemy.reincarnated) combinedDR += 0.10;
    }

    // Thaelis Cocoon Guards: the real damage sink now that the Cocoon
    // itself can't be hit directly at all (see the early return above) -
    // some DR keeps them from melting in one shot.
    if (enemy.type === 'thaelis_guard') {
        combinedDR += THAELIS_COCOON_GUARD_DR;
    }

    if (enemy.type === 'raphael') {
        combinedDR += 0.50; // docs/combat-scaling-rebalance.md Part 3
    }

    if (enemy.shield > 0 && enemy.raphaelShieldReceived) {
        combinedDR += 0.12; // docs/combat-scaling-rebalance.md Part 3
    }

    // Administrator's Blessing: the DR rides on the granted shield, not on the
    // mark itself, so breaking the shield is what actually strips it.
    if (enemy._adminBlessing && enemy.shield > 0) {
        combinedDR += ADMIN_BLESSING_DR;
    }
    if (_timelineFavorArmored(enemy)) combinedDR += TD_FAVOR_DR;

    if (enemy.type === 'marchosias') {
        combinedDR += 0.45;
        // docs/combat-scaling-rebalance.md Part 3: an explicit +10% while the
        // arc barrier is broken, replacing a stale enemy.DR field the core
        // resolver never actually read.
        if (enemy.arcBarrier && enemy.arcBarrier.hp <= 0) combinedDR += 0.10;
    }

    if (enemy.type === 'uriel') {
        combinedDR += 0.40;
    }

    if (enemy.type === 'ammit') combinedDR += _ammitDR(enemy);

    if (enemy.type === 'marchosias_minion' && enemy.DR) {
        combinedDR += enemy.DR;
    }

    if (enemy.type === 'dargruel') {
        // Maître suprême: 45% base + 1% per sentinel, capped at 55% (docs/combat-scaling-rebalance.md Part 3)
        const maitreDR = Math.min(0.55, 0.45 + sentinels.length * 0.01);
        combinedDR += maitreDR;
    }

    if (enemy.type === 'goliath' && enemy.phase === 'true_form') {
        combinedDR += 0.70 * _goliathWaningMult(0.90, _goliathWaningStacks(enemy)); // Inevitable: 70% base DR, x0.90 per Waning Might stack (docs/combat-scaling-rebalance.md Part 3)
        // Second phase, permanently tougher: once Unbroken Will has actually
        // triggered (not just its temporary 6s reinforcement window, which
        // ends), Goliath keeps a flat +12% DR for the rest of the fight -
        // surviving its own death should make the back half of the encounter
        // meaningfully harder, not just a brief buff window.
        if (enemy._unbrokenWillUsed) combinedDR += 0.12;

        // Joker copies — mỗi cái chỉ cộng DR nếu Goliath THẬT SỰ có bảo thạch
        // đó (enemy._jokerState[name] chỉ tồn tại khi đã hấp thụ đúng viên)
        const js = enemy._jokerState;
        if (js['Veilshroud'] && js['Veilshroud'].phantomEnd && currentTime < js['Veilshroud'].phantomEnd) {
            combinedDR += 0.99; // Alteration: 99% DR trong Phantom
        }
        if (js['Thaelis']) {
            const hpLostPct = (1 - enemy.hp / enemy.maxHp) * 100;
            combinedDR += Math.max(0.10, 0.25 - hpLostPct * 0.0015); // Tenacity, docs/combat-scaling-rebalance.md Part 3
        }
        if (js['Marchosias'] && js['Marchosias'].barrierDown) {
            combinedDR += 0.10; // Barrier vừa vỡ: +10% DR tạm (docs/combat-scaling-rebalance.md Part 3)
        }
        if (js['Egregor'] && (js['Egregor'].phase === 'charging' || js['Egregor'].phase === 'striking')) {
            combinedDR += 0.15; // Null Slash đang vận/đánh: +15% DR (docs/combat-scaling-rebalance.md Part 3)
        }
        // Tempered Resolve: đang vận bất kỳ skill nào (của chính Goliath hay
        // Joker copy) thì +12% DR, bù lại cho việc bị chậm 35% + cấm dịch chuyển.
        if (_goliathIsCasting(enemy)) {
            combinedDR += 0.12;
        }
    }

    if (enemy.type === 'leviathan') {
        combinedDR += 0.55; // Inevitable: 55% base DR (docs/combat-scaling-rebalance.md Part 3)
        // Grace period right as the AFO shield breaks: 90% DR for 1s
        if (enemy._afoBreakGraceEnd && currentTime < enemy._afoBreakGraceEnd) {
            combinedDR = Math.max(combinedDR, 0.90);
        }
    }

    // Egregor Null Slash charging: +25% DR on body hits, applied exactly
    // once (docs/combat-scaling-rebalance.md Part 3 - this used to also be
    // added above, doubling it to +80%)
    if (enemy.type === 'egregor' && enemy._nullSlashPhase === 'charging') {
        combinedDR += 0.25;
    }
    if (enemy.type === 'embryo') {
        combinedDR += 0.85; // docs/combat-scaling-rebalance.md Part 3
    }

    // Veilshroud has 99% Phantom DR, 70% Veil Guard DR and 45% normal DR.
    // Phantom comes only from its own cycle, so a hit never sends it into Phantom.
    if (enemy.type === 'veilshroud') {
        // render reads these to shudder, flash and ripple the body: cyan when the hit passed through a Phantom
        enemy._hitAt = gameElapsedTime;
        enemy._hitPhantom = !!enemy.inPhantom;
        if (!_mobPerf && Math.random() < 0.3) {
            createParticles(enemy.x + (Math.random() - 0.5) * enemy.size * 0.6, enemy.y + (Math.random() - 0.5) * enemy.size * 0.6, 2, enemy.inPhantom ? '#00e5ff' : '#c58bff', 1.5, 5);
        }
        if (enemy._veilHealDRExpiry && currentTime < enemy._veilHealDRExpiry) {
            combinedDR += 0.10; // Alteration heal DR buff: +10% for 3s after receiving heal (docs/combat-scaling-rebalance.md Part 3)
        }
        combinedDR += enemy.inPhantom ? 0.99 : (gameElapsedTime < (enemy._veilGuardUntil || 0) ? 0.70 : 0.45);
    }

    // Echo Mantle: an enemy inside a Phantom Portal's radius, or the zone it leaves, takes 10% less damage.
    if (!isSentinel && typeof _veilEchoMantle === 'function' && _veilEchoMantle(enemy)) combinedDR += VEIL_ECHO_MANTLE_DR;

    // veilshroud_echo: hoàn toàn bất tử
    if (enemy.type === 'veilshroud_echo') return;

    // Thủ Lĩnh Bầy Đàn (Envy): +25% DR, cộng dồn với mọi nguồn
    if (enemy.levEnvy) {
        combinedDR += 0.15; // docs/combat-scaling-rebalance.md Part 3
        // Envy 0.75% MaxHP/s regen handled in main loop
    }

    // Iron Body (Bất tử tuyệt đối), bypass all damage
    if (isSentinel && enemy.ironBody && performance.now() < enemy.ironBodyEnd) {
        return; // hoàn toàn miễn sát thương
    }

    // Great Sage: 1s of untargetable phase-out after every real Annihilation
    // Sweep, same rule as Veilshroud's own ghost (undetectable, every hit
    // passes through with no damage). Matching check for the player is in
    // playerTakesHit, main.js.
    if (isSentinel && window._greatSageStealthEnd && performance.now() < window._greatSageStealthEnd) {
        return;
    }

    // Great Sage (stolen Tenacity Barrier gem): sentinels get a duration
    // window of 40% dodge chance per hit instead of the player's single
    // Iron Body layer (see playerTakesHit, main.js). docs/combat-scaling-rebalance.md Part 5
    if (isSentinel && window._greatSageShieldEnd && performance.now() < window._greatSageShieldEnd && Math.random() < 0.4) {
        createParticles(enemy.x, enemy.y, 6, '#c4b5fd', 2, 6);
        return;
    }

    // Tidal Flow: 1-hit iron body layer per sentinel, cooldown starts after
    // consumed. The whole blocked hit feeds the tide meter (Riptide Surge).
    if (isSentinel && enemy._trieuIronBody && _hasBuff('trieu_hoi')) {
        enemy._trieuIronBody = false;
        enemy._trieuIronBodyCooldownEnd = performance.now() + 8000;
        createParticles(enemy.x, enemy.y, 4, '#22c55e', 2, 5);
        _feedTidalSurgeMeter(totalDamage);
        return;
    }

    // Penelope's Shroud: Thaelis may parry the hit with its axe (see _thaelisTryParry, entities/misc-enemies.js).
    // Rolled before Iron Body, so a parry does not spend a layer.
    if (enemy.type === 'thaelis' && _thaelisTryParry(enemy, source)) return;

    // Coronation Iron Body perk, 1-hit block on spawned enemy (tu_huyet blade arc bypasses)
    if (!isSentinel && enemy.ironBodyHits > 0 && !source._bypassIronBody) {
        if (enemy._ibThrottleMs) {
            // marchosias + thaelis count layers like raphael's custos: max 1 per beat so a burst (skill a) only eats one,
            // dot ticks never eat any. marchosias wards dot off fully, thaelis keeps the layers but still takes the tick
            const _ibDot = source.isTeslaDot || source._isDtuDot || source._isNocToiDot || source._isSthDot || source._isSrDot || source._isTyVenomDot;
            const _ibReal = source.damage > 0 || source.percentDamage > 0;
            const _ibNow = performance.now();
            if (_ibDot && enemy._ibDotImmune) {
                if (!enemy._lastWardSparkAt || _ibNow - enemy._lastWardSparkAt > 200) {
                    enemy._lastWardSparkAt = _ibNow;
                    createParticles(enemy.x, enemy.y, 4, '#7fe6ff', 1, 3);
                }
                return;
            }
            if (_ibReal && !_ibDot) {
                if (!(enemy._ibLastAt && _ibNow - enemy._ibLastAt < enemy._ibThrottleMs)) {
                    enemy._ibLastAt = _ibNow;
                    enemy.ironBodyHits--;
                    enemy._ironBodyHitAt = _ibNow; // thaelis draws the layer that just broke off
                    enemy._ibFlashUntil = _ibNow + 140;
                    createParticles(enemy.x, enemy.y, 6, '#ffd700', 2, 7);
                }
                return; // absorbed whole, counted or not
            }
        } else {
            enemy.ironBodyHits--;
            enemy._ironBodyHitAt = performance.now(); // thaelis draws the layer that just broke off
            createParticles(enemy.x, enemy.y, 6, '#ffd700', 2, 7);
            return; // 1 hit absorbed
        }
    }

    // Uriel's Covenant King: a granted Uriel Iron Body layer fully negates
    // the hit, then starts its own 5s re-grant timer and feeds the shared
    // Judgment/Camouflage trigger counter.
    if (!isSentinel && enemy._urielIB && !source._bypassIronBody) {
        enemy._urielIB = false;
        enemy._urielIBAt = performance.now();
        createParticles(enemy.x, enemy.y, 6, '#ffe27a', 2, 7);
        if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', enemy.x, enemy.y);
        if (typeof _urielOnIBConsumed === 'function') _urielOnIBConsumed();
        return;
    }

    // Wraith Warden Soul Sunder rolls after evade and Iron Body checks, before DR is applied.
    if (!isSentinel && !isSpaceship && typeof _muiTryRollSunder === 'function') {
        _muiTryRollSunder(enemy, source);
    }

    // Sentinel Parry (khi Glory for Justice active)
    if (isSentinel && gloryForJusticeActive && (source.damage > 0 || source.percentDamage > 0)
        && !source.isTeslaDot && !source.isChainLightning && !source._isWisdomZoneDot) {
        if (Math.random() < 0.20) {
            _triggerSentinelParry(enemy);
            return;
        }
    }

    // Vanguard Network (Liên kết Vanguard), 5+ sentinels
    if (isSentinel && sentinels.length >= 5 && (source.damage > 0 || source.percentDamage > 0)) {
        const effHp = enemy.maxHp || enemy.hp;
        // Glory/Parry/Vulnerability are outgoing buffs for the player's own
        // side's damage - this is an enemy attack landing on a Sentinel, so
        // none of them apply here (matches the main isSentinel guard above).
        let rawDmg = Math.ceil((source.damage || 0) + effHp * (source.percentDamage || 0));
        rawDmg = Math.ceil(rawDmg * _sentinelIncomingMult(source));
        rawDmg = Math.max(0, rawDmg);
        // BUG A fix: apply vanguard DR (each source 10%, max 30%)
        const _vIsTrueDmg = source.isTrueDamage || inTrueDmgWindow;
        if (!_vIsTrueDmg) {
            // docs/combat-scaling-rebalance.md Part 3: base and herd-tier DR
            // now match the solo route exactly (8% base, +8% herd tier 2);
            // Glory DR unified to 25% on both routes.
            let _vDR = 0.08; // base sentinel DR
            if (gloryForJusticeActive) _vDR += 0.25;
            if (sentinels.length >= 12) _vDR += 0.12;
            else if (sentinels.length >= 5) _vDR += 0.08;
            if (enemy.sentinelParryBuff && performance.now() < enemy.sentinelParryBuffEnd) _vDR += 0.10;
            if (enemy._blessingDR) _vDR += enemy._blessingDR; // docs/combat-scaling-rebalance.md Part 3
            rawDmg = Math.ceil(rawDmg * (1 - _vDR));
        }
        rawDmg = Math.max(0, rawDmg);
        _applyVanguardDamage(rawDmg, source._vanguardTag || 'generic', _vIsTrueDmg, enemy, source._attackerType || null, !!source._noAoeDamp, source);
        return;
    }

    if (isSentinel) combinedDR += 0.08; // base sentinel DR
    if (isSentinel && gloryForJusticeActive) {
        combinedDR += 0.25; // Glory for Justice sentinel DR (docs/combat-scaling-rebalance.md Part 3)
    }
    // Tier 2 Herd Mentality: +8% DR thêm khi có 5-11 sentinels (docs/combat-scaling-rebalance.md Part 3)
    // A full swarm of twelve keeps that and adds more, +12% in total.
    if (isSentinel && sentinels.length >= 12) combinedDR += 0.12;
    else if (isSentinel && sentinels.length >= 5) combinedDR += 0.08;
    // Sentinel Parry buff: +10% DR (có thể cộng dồn)
    if (isSentinel && enemy.sentinelParryBuff && performance.now() < enemy.sentinelParryBuffEnd) {
        combinedDR += 0.10;
    }
    // Blessing of the Primordial DR (docs/combat-scaling-rebalance.md Part 3):
    // was only ever applied to recoil cost, never to actual incoming damage.
    if (isSentinel && enemy._blessingDR) {
        combinedDR += enemy._blessingDR;
    }

    if (enemy._debugDR) combinedDR += enemy._debugDR;
    // docs/combat-scaling-rebalance.md Part 3: additive DR is capped at 85%
    // for sustained enemy defense and 65% for friendly summons, except the
    // two timed states explicitly allowed to keep their own higher limit
    // (Veilshroud's own 3s Phantom, its Goliath Joker copy's Phantom, and
    // Leviathan's 1s AFO-break grace).
    const _drTimedException = (enemy.type === 'veilshroud' && enemy.inPhantom)
        || (enemy.type === 'goliath' && enemy.phase === 'true_form' && enemy._jokerState['Veilshroud']
            && enemy._jokerState['Veilshroud'].phantomEnd && currentTime < enemy._jokerState['Veilshroud'].phantomEnd)
        || (enemy.type === 'leviathan' && enemy._afoBreakGraceEnd && currentTime < enemy._afoBreakGraceEnd);
    const _drCap = _drTimedException ? 0.99 : (isSentinel ? 0.65 : 0.85);
    combinedDR = Math.min(_drCap, combinedDR);
    if (!isSentinel && enemy._muiSunderMs > 0) combinedDR = 0;
    const _veilPreDr = (enemy.type === 'veilshroud' && enemy.inPhantom) ? totalDamage : 0;
    // True damage skips DR; Lion's Roar Burn uses 50% of DR; normal damage uses full DR
    if (!source.isTrueDamage) {
        // Tesla Coil aura: strips 5% DR and 100 flat DR from enemies inside
        // it. Whatever a target has too little of to strip is paid back as
        // bonus damage instead (5% per missing DR point, 1:1 for flat), so
        // an unarmored enemy still takes extra from standing in the aura.
        const _teslaShred = !isSentinel && enemy._teslaAuraUntil && currentTime < enemy._teslaAuraUntil;
        let _teslaDmgMult = 1;
        let _teslaFlatBonus = 0;

        if (_teslaShred) {
            const _drCut = Math.min(TESLA_AURA_DR_SHRED, combinedDR);
            combinedDR -= _drCut;
            _teslaDmgMult += TESLA_AURA_DR_SHRED - _drCut;
        }
        const _drMul = source._isSthDot ? combinedDR * 0.5 : combinedDR;
        const _postDR = Math.ceil(totalDamage * (1 - _drMul));

        // Every flat-armor source is summed here, then capped as one pool
        // against this hit's own post-DR value (docs/combat-scaling-
        // rebalance.md Part 3: armorLoss = min(flatArmor, 0.60*postDR)).
        // Stacking flat armor sources used to each subtract in full,
        // sequentially, with no relationship to the hit's own size - a
        // small hit against a heavily-armored target could be zeroed out
        // entirely and stay that way forever as more armor sources piled
        // on. Capping the combined total at 60% of what survives % DR
        // means armor can always be worn down by a large enough hit.
        let _flatArmor = _walpurgisFlatDR();
        // Inevitable (Leviathan): flat armor on top of its 55% DR above.
        if (enemy.type === 'leviathan') _flatArmor += 150;
        // Ammit: heavy hide, thinned while it is Exposed or staggered.
        if (enemy.type === 'ammit') _flatArmor += _ammitArmor(enemy);
        // Uriel, right after a Camouflage reappear: +100 flat DR for 2s.
        if (enemy.type === 'uriel' && enemy._camoFlatDREnd && currentTime < enemy._camoFlatDREnd) _flatArmor += 100;
        // Administrator's Blessing, same shield-gated window as its % DR above.
        if (enemy._adminBlessing && enemy.shield > 0) _flatArmor += ADMIN_BLESSING_FLAT_DR;
        if (_timelineFavorArmored(enemy)) _flatArmor += TD_FAVOR_FLAT_DR;
        // Thaelis Cocoon Guards: flat armor on top of the % DR above - still
        // fully bypassed by true damage, same as the % DR right above it.
        if (enemy.type === 'thaelis_guard') _flatArmor += THAELIS_COCOON_GUARD_FLAT_DR;
        // A revived Thaelis also gets flat armor on top of its extra 10% DR above.
        if (enemy.type === 'thaelis') _flatArmor += enemy.reincarnated ? 150 : 60;
        // Veilshroud carries a little flat armor on top of its % DR.
        if (enemy.type === 'veilshroud') _flatArmor += VEILSHROUD_FLAT_DR;
        // Unified Front (Goliath True Form): flat armor recomputed every 1s
        // off the current ally count, same base and rate against both
        // normal and %MaxHP-scaling hits now. The leading 200 is Goliath's own
        // standing armor and stays out of the ally-count multiplier, so it
        // holds at the same value whether or not he has anyone left alive.
        if (enemy.type === 'goliath' && enemy.phase === 'true_form') {
            _flatArmor += 200 + 340 * (source.percentDamage > 0
                ? (enemy._unifiedFrontScalingDRMult || 1)
                : (enemy._unifiedFrontDRMult || 1));
        }
        // Tempered Resolve (Goliath True Form): flat armor while channeling
        // any skill (its own or a Joker copy's), on top of the +10% DR
        // already applied above. Bigger number than the other two sources
        // since it's gone the instant the cast ends, not a standing bonus.
        if (enemy.type === 'goliath' && enemy.phase === 'true_form' && _goliathIsCasting(enemy)) {
            _flatArmor += 600;
        }
        // Per AanSensei: a permanent flat-armor bump on top of the +12% DR
        // above, once Unbroken Will has actually triggered.
        if (enemy.type === 'goliath' && enemy.phase === 'true_form' && enemy._unbrokenWillUsed) {
            _flatArmor += 550;
        }

        if (!isSentinel && enemy._muiSunderMs > 0) _flatArmor = 0;

        if (_teslaShred) {
            const _flatCut = Math.min(TESLA_AURA_FLAT_DR_SHRED, _flatArmor);
            _flatArmor -= _flatCut;
            _teslaFlatBonus = TESLA_AURA_FLAT_DR_SHRED - _flatCut;
        }

        // Goliath True Form's armor can take up to 75% of a hit; every other
        // enemy stays at 60%.
        const _armorCap = (enemy.type === 'goliath' && enemy.phase === 'true_form') ? 0.75 : 0.60;
        const _armorLoss = Math.min(_flatArmor, _armorCap * _postDR);
        totalDamage = Math.max(0, _postDR - _armorLoss);
        if (_teslaShred) totalDamage = Math.ceil(totalDamage * _teslaDmgMult) + _teslaFlatBonus;
    }

    // Damage caps apply regardless of true damage

    // Marchosias (barrier still up) / Egregor (tentacles still up): piercing
    // damage capped at 20% MaxHP total per rolling 700ms window, see
    // _capPierceBurstDamage above. Marchosias's own body-only DR/split
    // already ran before this point (checkMarchosiasArcBarrier /
    // applyMarchosiasSkillASplit, called by the attacker before dealDamage),
    // so every piercing hit on it lands here regardless of true damage.
    // Egregor's non-true piercing hits are already handled (and return
    // early) inside the tentacle block above; this only catches the
    // true-damage piercing hits that skip that block entirely.
    if (source.isPiercing && !source._sagUnion) {
        const _mkPierceGuard = enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0;
        const _egPierceGuard = enemy.type === 'egregor' && enemy._tentacleHps && enemy._tentacleHps.some(hp => hp > 0);
        if (_mkPierceGuard || _egPierceGuard) {
            totalDamage = _capPierceBurstDamage(enemy, totalDamage, source);
        }
    }

    // Inevitable (Goliath, True Form): CHỈ sát thương xuyên (isPiercing),
    // CHUẨN (true damage), và DOT mới được đánh full — sát thương BÌNH
    // THƯỜNG (%MaxHP, ăn shield trước — gồm cả đạn auto-fire cơ bản) bị
    // giới hạn cứng 1.1% MaxHP/đòn (tính SAU khi đã trừ DR ở trên), +0.25%
    // trần cho MỖI tầng debuff đang dính (bất kỳ sigil nào áp được lên
    // Goliath — vd 2 tầng Vulnerability = 1.1%+0.5%=1.6%), trần tối đa 2.6%.
    // Không áp dụng cho Skill F/D/tia Photokrystos finale — 3 nguồn đó đã
    // return sớm qua Warding Palm ở đầu hàm, không bao giờ chạy tới đây.
    if (enemy.type === 'goliath' && enemy.phase === 'true_form' && !source._sagUnion
        && !source.isTrueDamage && !source.isPiercing
        && !source.isTeslaDot && !source._isDtuDot && !source._isNocToiDot && !source._isSthDot && !source._isSrDot && !source._isTyVenomDot) {
        // A low base keeps sustained rapid-fire chip damage from carrying
        // the fight on its own.
        const _capPct = Math.min(0.026, 0.0121 + _goliathDebuffStackCount(enemy) * 0.0025);
        totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * _capPct), source);
    }
    // Piercing/true/DoT hits skip the cap above, so they get their own:
    // without it only base DR would stand between them and Goliath's HP
    // bar, and a true-damage-heavy loadout would clear True Form far faster
    // than the intended fight length. Same shape as the cap above with a
    // higher ceiling, so these sources stay stronger than a capped normal
    // hit instead of becoming identical to it.
    if (enemy.type === 'goliath' && enemy.phase === 'true_form' && !source._sagUnion
        && (source.isTrueDamage || source.isPiercing || source.isTeslaDot || source._isDtuDot || source._isNocToiDot || source._isSthDot || source._isSrDot || source._isTyVenomDot)) {
        // This is the cap governing Tesla/Leo/Aquarius/Soul-Reaver-style DoT
        // ticks: 3% base, +0.25% per debuff stack, 5% at most.
        const _capPctTrue = Math.min(0.05, 0.030 + _goliathDebuffStackCount(enemy) * 0.0025);
        totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * _capPctTrue), source);
    }

    // Veilshroud Phantom: damage capped at 15% maxHP per hit
    if (enemy.type === 'veilshroud' && enemy.inPhantom) {
        if (!source._sagUnion) totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * 0.15), source);
        // Energy Accumulation: record absorbed damage
        enemy._phantomAbsorb = (enemy._phantomAbsorb || 0) + Math.max(0, _veilPreDr - totalDamage);
        // Phantom Portal (Void Echo): lifetime tally of real damage actually
        // taken while Phantom, carried over to the Echo on death so its
        // spawned apostles scale off how much punishment this Veilshroud
        // actually soaked up, not just its base MaxHP.
        enemy._totalPhantomDamageReceived = (enemy._totalPhantomDamageReceived || 0) + totalDamage;
        // one soft thud per ~90ms, so a barrage of bullets does not turn into a buzz
        if (currentTime - (enemy._phDeflectAt || 0) >= 90) {
            enemy._phDeflectAt = currentTime;
            _phantomCue('phantom-deflect', enemy, enemy.x, enemy.y);
        }
    }

    // Ammit: no single hit takes more than 18% of its Max HP, and the linen wrap soaks what is left before it reaches the body.
    if (enemy.type === 'ammit') {
        if (!source._sagUnion) totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * AMMIT_TUNE_HIT_CAP), source);
        totalDamage = _ammitWrapSoak(enemy, source, totalDamage);
        if (totalDamage <= 0) return;
    }

    // Egregor: no single hit takes more than 15% of its Max HP. Its own Vessel backlash is never capped.
    if (enemy.type === 'egregor' && !source._boonBaneBacklash && !source._sagUnion) {
        totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * 0.15), source);
    }

    // Per-hit cap 30% MaxHP, always on (Covenant King never lets a single
    // hit through for more than a slice of its pool).
    if (enemy.type === 'uriel') {
        if (!source._sagUnion) totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * 0.30), source);
        if (typeof _urielOnHitLanded === 'function') _urielOnHitLanded(enemy);
    }

    // Inevitable (Leviathan): if hit > 20% maxHP, cap at 10% for 3s (2s cooldown after it ends)
    if (enemy.type === 'leviathan') {
        const now_ine = currentTime;
        if (enemy._inevitableActive && now_ine >= (enemy._inevitableEnd || 0)) {
            enemy._inevitableActive = false;
        }
        if (totalDamage > enemy.maxHp * 0.20) {
            if (!enemy._inevitableActive && now_ine >= (enemy._inevitableCooldownEnd || 0)) {
                enemy._inevitableActive = true;
                enemy._inevitableEnd = now_ine + 3000;
                enemy._inevitableCooldownEnd = now_ine + 5000;
            }
        }
        if (enemy._inevitableActive && !source._sagUnion) {
            totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * 0.10), source);
        }
    }

    // Inevitable (Dargruel): if hit > 25% maxHP, cap at 11% for 3.5s (2s cooldown)
    if (enemy.type === 'dargruel') {
        const now_ms = currentTime;
        if (enemy._maitreProtActive && now_ms >= (enemy._maitreProtEnd || 0)) {
            enemy._maitreProtActive = false;
        }
        if (totalDamage > enemy.maxHp * 0.25) {
            if (!enemy._maitreProtActive && now_ms >= (enemy._maitreProtCooldownEnd || 0)) {
                enemy._maitreProtActive = true;
                enemy._maitreProtEnd = now_ms + 3500;
                enemy._maitreProtCooldownEnd = now_ms + 5500;
            }
        }
        if (enemy._maitreProtActive && !source._sagUnion) {
            totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * 0.11), source);
        }
    }

    // Tenacity Bulwark (Thaelis): per-hit cap = max(35%, 90% - 5% per 1% HP lost) × maxHp
    if (enemy.type === 'thaelis' && !source._sagUnion) {
        const _hpLostPct = (1 - enemy.hp / enemy.maxHp) * 100;
        const _tCap = Math.max(0.35, 0.90 - _hpLostPct * 0.05);
        totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * _tCap), source);
    }

    // Collective Mind (Egregor): body per-hit cap for true damage
    // Cap = max(25%, 90% - 10% per lost tentacle) of body MaxHP
    // Boon and Bane backlash bypasses this cap (has its own 40% MaxHP cap)
    if (enemy.type === 'egregor' && !source._boonBaneBacklash && !source._sagUnion) {
        const _lost = enemy._tentaclesLost || 0;
        const _capPct = Math.max(0.25, 0.90 - 0.10 * _lost);
        totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * _capPct), source);
    }

    // Reincarnation, embryo per-hit damage cap: 10% of MaxHP
    if (enemy.type === 'embryo' && !source._sagUnion) {
        totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * 0.10), source);
    }

    // Marchosias minion: per-hit cap 50% of MaxHP
    if (enemy.type === 'marchosias_minion' && !source._sagUnion) {
        totalDamage = _applyCapLeak(totalDamage, Math.ceil(enemy.maxHp * 0.50), source);
    }

    // A NaN or infinite hit would poison shield and hp for good (NaN never
    // passes hp <= 0, so the target could no longer die). Drop it as a miss
    // and name the source once so it can be traced.
    if (!Number.isFinite(totalDamage)) {
        if (!window._badDamageWarned) {
            window._badDamageWarned = true;
            console.warn('[dealDamage] non-finite damage dropped on ' + enemy.type + ': ' + JSON.stringify(source, (k, v) => (k && typeof v === 'object') ? undefined : v));
        }
        return;
    }

    // Tenacity (Thaelis): its own Shield stacks block MỌI đòn (kể cả
    // piercing và true damage). Ngoại lệ duy nhất: isSpiritLaser xuyên qua -
    // so this early check drains it before the generic Shield absorb further
    // down even gets a chance to run. True damage used to skip this outright
    // (matching the generic Shield rule everywhere else in the game), which
    // let sources like Skill A's bonus true-damage hit punch straight through
    // a fully-stacked Shield and finish Thaelis off in a couple of hits -
    // Thaelis's own Shield is meant to be a harder block than that.
    if (enemy.type === 'thaelis') enemy._ordealShieldHit = 0;
    if (enemy.type === 'thaelis' && (enemy.shield || 0) > 0 && !source.isSpiritLaser) {
        const _absorbed = Math.min(totalDamage, enemy.shield);
        // Penelope's Shroud heals before the shield shrinks, so the shield still counts as standing for the effectiveness bonus
        _thaelisShroudAbsorb(enemy, _absorbed);
        enemy.shield -= _absorbed;
        enemy.shield = Math.max(0, enemy.shield);
        if (enemy.shield <= 0) {
            // Shield break: a crack effect (see _drawThaelis, render/
            // enemy-thaelis.js) instead of a bright explosion/particle flash.
            enemy._shieldBreakCrackAt = performance.now();
        }
        totalDamage -= _absorbed;
        enemy._ordealShieldHit = _absorbed;
        if (totalDamage <= 0) { enemy.hp = Math.max(0, enemy.hp); _thaelisOrdealGain(enemy, _absorbed); return; }
    }

    // Gaia Barrier (Sentinel): absorbs only what its pool actually has,
    // never more than the hit itself; true damage bypasses it entirely
    // (docs/combat-scaling-rebalance.md Part 3 - a 1-point barrier can no
    // longer discard 99% of a 1000-point hit down to a flat 1% floor).
    if (isSentinel && (enemy._gaiaBarrier || 0) > 0 && !source.isTrueDamage) {
        const _gAbsorb = Math.min(totalDamage, enemy._gaiaBarrier);
        enemy._gaiaBarrier -= _gAbsorb;
        if (enemy._gaiaBarrier <= 0) {
            addExplosion(enemy.x, enemy.y, enemy.size * 1.2, '#00ff88');
            createParticles(enemy.x, enemy.y, 14, '#00ff88', 2, 7);
        }
        // Tidal Flow: whatever the Barrier just soaked feeds the tide meter
        if (_hasBuff('trieu_hoi')) _feedTidalSurgeMeter(_gAbsorb);
        totalDamage -= _gAbsorb;
    }

    // Boon and Bane (Egregor passive, its own Vessel - not Shield, not
    // Barrier): during Null Slash charge, each body hit fills a temporary
    // pool that both absorbs non-true hits AND separately tracks its full
    // running total, which slams back into Egregor as true damage backlash
    // once the windup ends (see js/entities/egregor.js). Nothing else in
    // the game works this way, so it doesn't belong in either standard bucket.
    if (enemy.type === 'egregor' && enemy._nullSlashPhase === 'charging' && !source._boonBaneBacklash && totalDamage > 0) {
        const _bbGain = Math.ceil(totalDamage * 0.75);
        enemy._boonBaneVessel      = (enemy._boonBaneVessel      || 0) + _bbGain;
        enemy._boonBaneVesselTotal = (enemy._boonBaneVesselTotal || 0) + _bbGain;
        if (!source.isTrueDamage) {
            const _bbAbsorb = Math.min(totalDamage, enemy._boonBaneVessel);
            enemy._boonBaneVessel = Math.max(0, enemy._boonBaneVessel - _bbAbsorb);
            totalDamage -= _bbAbsorb;
            if (totalDamage <= 0) return;
        }
    }

    // Goliath Inevitable damage window: hit > 8% MaxHP (post-DR) opens a
    // 2s window capping every hit at 2.5% MaxHP; 0.5s CD after window ends
    // (CD cleared in updateGoliath). True damage bypasses this cap entirely.
    if (enemy.type === 'goliath' && enemy.phase === 'true_form' && !source.isTrueDamage) {
        const _gNow = performance.now();
        if (enemy._inevitableWindowEnd && _gNow < enemy._inevitableWindowEnd) {
            totalDamage = _applyCapLeak(totalDamage, enemy.maxHp * 0.025, source);
        } else if (totalDamage > enemy.maxHp * 0.08 && !(enemy._inevitableCooldownEnd && _gNow < enemy._inevitableCooldownEnd)) {
            enemy._inevitableWindowEnd = _gNow + 2000;
            totalDamage = _applyCapLeak(totalDamage, enemy.maxHp * 0.025, source);
        }
    }

    // Goliath clutch armor: a single hit worth more than 30% of its CURRENT
    // hp (not MaxHp, unlike Inevitable above) gets 8% MaxHp shaved off flat,
    // floored so it never drops below that same 30% current-hp threshold —
    // blunts an execute swing without ever making the hit harmless outright.
    // No cooldown: the current-hp condition already only fires rarely, when
    // Goliath is genuinely low and about to eat something huge.
    if (enemy.type === 'goliath' && enemy.phase === 'true_form' && !source.isTrueDamage
        && totalDamage > enemy.hp * 0.30) {
        totalDamage = Math.max(totalDamage - enemy.maxHp * 0.08, enemy.hp * 0.30);
    }

    // Bùng nổ khiên (Inevitable): dồn TOÀN BỘ sát thương nhận trong 1 giây
    // (mọi loại, kể cả piercing/true/DOT) — dùng đúng độ lớn của đòn TRƯỚC
    // khi bị true-dmg/shield/barrier trừ, nên phải chụp lại ở đây. Trigger
    // thật nằm dưới (sau khi hp đã trừ xong), xem khối "Inevitable — bùng
    // nổ khiên" phía dưới.
    const _hitSizeForBurst = totalDamage;
    // match stats: log the actual damage applied, capped at the enemy's
    // current HP - instakill tricks (Death Star's damage: maxHp*999999999)
    // use an intentionally absurd raw value to guarantee a kill through any
    // mitigation, and logging that raw value would blow the leaderboard up
    // to a meaningless number instead of real damage dealt.
    _recordStat(
        (isSentinel || isSpaceship) ? 'enemyDamage' : 'allyDamage',
        _classifyDamageSource(source, !(isSentinel || isSpaceship)),
        Math.min(_hitSizeForBurst, Math.max(0, enemy.hp))
    );

    // Buff Phōtokrystos (NEW): đánh 1 kẻ địch >50,000 MaxHP (thực tế chỉ có
    // Goliath True Form đạt mức này) — mỗi 1% MaxHP của nó gây được thành sát
    // thương thì nạp thêm 1.5% năng lượng triệu hồi Phōtokrystos.
    if (enemy.maxHp > 50000 && typeof primevalEnergy !== 'undefined' && _hitSizeForBurst > 0) {
        const _pePctDealt = (_hitSizeForBurst / enemy.maxHp) * 100;
        primevalEnergy = Math.min(100, primevalEnergy + _pePctDealt * 1.5);
        _capOnPEGain(_pePctDealt * 1.5);
    }

    // Vết chém (NEW): riêng cho Goliath, khi bị arc blade/boomerang trúng
    // thật (đã qua evade/Iron Body/Warding Palm ở trên) — vẽ 1 đường chém
    // sáng ngang thân, khác hẳn hiệu ứng nổ tròn generic. Xem enemy-goliath.js.
    if (enemy.type === 'goliath' && source._isSlashVfx) {
        enemy._slashVfx = { end: performance.now() + 350, angle: Math.random() * Math.PI * 2 };
    }

    // Thaelis Cocoon Guards: a piercing hit that's already punched through
    // one Guard this same pass loses 40% damage on every Guard after the
    // first, so one piercing shot can't shred the whole formation at full
    // value in a single line. Approximated by a short shared cooldown on the
    // Cocoon itself (any piercing hit on ANY of its Guards within 60ms of
    // the last one counts as "already pierced through"), since piercing
    // projectiles are built too many different ways across the codebase to
    // thread a real per-shot hit-index through every one of them.
    if (enemy.type === 'thaelis_guard' && source.isPiercing && enemy._guardCocoon) {
        const _gNow = performance.now();
        const _cocoon = enemy._guardCocoon;
        if (_cocoon._lastGuardPierceAt && _gNow - _cocoon._lastGuardPierceAt < 60) {
            totalDamage = Math.ceil(totalDamage * 0.60);
        }
        _cocoon._lastGuardPierceAt = _gNow;
    }

    // Apply damage: true damage bypasses shield/barrier entirely (same rule
    // as Joker Marchosias's Arc Barrier). Vuln true-dmg window doesn't do
    // that anymore — hit still eats shield/barrier, just gets a % of its
    // damage tacked on separately as guaranteed true dmg. that % decays
    // 40% -> 20% linearly across the window instead of a flat rate.
    let _hpDamageDealt = 0;
    // Goliath Shield Burst (docs/combat-scaling-rebalance.md Part 4) reads
    // actual resource loss, not raw incoming damage - shield absorption
    // counts toward its trigger the same as HP loss does. True damage
    // bypasses shield entirely, so this stays 0 on that path.
    let _shieldDamageDealt = 0;
    if (source.isTrueDamage) {
        if (isSentinel && typeof _yuushaTankAbsorbFromSentinelDamage === 'function') {
            totalDamage -= _yuushaTankAbsorbFromSentinelDamage(totalDamage);
        }
        totalDamage = _ammitClampHpLoss(enemy, _goliathClampHpLoss(enemy, totalDamage, source), source);
        if (!_goliathTryUnbrokenWill(enemy, totalDamage)) {
            if (isSentinel && typeof _thinMLink === 'function') totalDamage = _thinMLink(enemy, totalDamage, source);
            _hpDamageDealt = totalDamage;
            enemy.hp -= totalDamage;
        }
    } else {
        let _vulnTrueBonus = 0;
        if (inTrueDmgWindow) {
            const _vulnElapsed = VULN_TRUE_DMG_WINDOW_MS - (enemy.vulnTrueDmgEnd - performance.now());
            const _vulnFrac = Math.min(1, Math.max(0, _vulnElapsed / VULN_TRUE_DMG_WINDOW_MS));
            // docs/combat-scaling-rebalance.md Part 3: 30% declining to 15% over the window
            const _vulnPct = 0.30 - _vulnFrac * 0.15;
            _vulnTrueBonus = Math.ceil(totalDamage * _vulnPct);
        }
        // Thaelis's own Tenacity check above already drained its Shield for
        // any hit that isn't isSpiritLaser - skip this generic drain for
        // that exact case so Spirit Laser still cuts through Thaelis's
        // Shield untouched, same as before the fields were unified.
        const _shieldBypass = enemy.type === 'thaelis' && source.isSpiritLaser;
        if (!_shieldBypass) {
            const damageToShield = Math.min(enemy.shield, totalDamage);
            _consumeTimelineFavorShield(enemy, damageToShield);
            enemy.shield -= damageToShield;
            enemy.shield = Math.max(0, enemy.shield);
            totalDamage -= damageToShield;
            _shieldDamageDealt = damageToShield;
        }
        totalDamage += _vulnTrueBonus;
        if (isSentinel && typeof _yuushaTankAbsorbFromSentinelDamage === 'function') {
            totalDamage -= _yuushaTankAbsorbFromSentinelDamage(totalDamage);
        }
        totalDamage = _ammitClampHpLoss(enemy, _goliathClampHpLoss(enemy, totalDamage, source), source);
        if (!_goliathTryUnbrokenWill(enemy, totalDamage)) {
            if (isSentinel && typeof _thinMLink === 'function') totalDamage = _thinMLink(enemy, totalDamage, source);
            _hpDamageDealt = totalDamage;
            enemy.hp -= totalDamage;
        }
    }

    if (_wasAliveBeforeHit && _hpDamageDealt > 0) {
        enemy._lastDamageSrc = (source && typeof source._statSrc === 'string') ? source._statSrc : '';
    }

    if (enemy.type === 'ammit' && _hpDamageDealt > 0) _ammitRecordLoss(enemy, _hpDamageDealt);

    if (enemy.type === 'egregor' && _hpDamageDealt > 0) enemy._egBodyHitAt = performance.now();

    // Divine Fate: every hit that lands on a Digiform enemy charges the meter.
    if (enemy.type === 'goliath' && !enemy._deathPhase && _hpDamageDealt + _shieldDamageDealt > 0) {
        _leoChargeFate(LEO_FATE_DIGIFORM_HIT_CHARGE);
    }

    // Pisces Dream Realm: enemies marked by black hole accumulate the
    // actual HP+shield loss from this hit (docs/combat-scaling-rebalance.md
    // Part 5 - was the pre-shield raw damage attempt, which could overcount
    // when a later shield absorption this same call would have soaked some
    // of it).
    if (_hasBuff('coi_mong') && enemy._yogMark && !source._yogExplosion) {
        enemy._yogMarkAccum = (enemy._yogMarkAccum || 0) + _hpDamageDealt + _shieldDamageDealt;
    }

    // Clamp and, for Goliath, hold the 1 HP floor or hand off to the death
    // sequence. Pinning it here inside dealDamage rather than waiting for the
    // next updateGoliath() matters: a caller that kills and splices the enemy
    // immediately after this same call still sees the settled value.
    const _aqPreSettleHp = enemy.hp;
    _goliathSettleLethalHp(enemy);
    if (enemy.hp <= 0) {
        enemy._markedForDeath = true;
        if (_wasAliveBeforeHit && !enemy._aqOverkillCounted) {
            enemy._aqOverkillCounted = true;
            if (typeof _aqOnOverkill === 'function') _aqOnOverkill(enemy, Math.max(0, -_aqPreSettleHp));
        }
    }
    // _noHitSfx: caller already plays its own dedicated hit sound for this
    // exact hit (e.g. skill-a-orb-hit, phantom-strike) — the generic
    // enemy-hit fallback would just stack on top of it.
    else if (window.AudioMgr && !source._noHitSfx) window.AudioMgr.playSfxAt('enemy-hit', enemy.x, enemy.y);

    // Damage-fed Threshold shield (docs/combat-scaling-rebalance.md Part 4):
    // 10% of the actual HP just lost, capped at 0.5% Hentry per hit, drawn
    // from the shared repeatable shield budget - an oversized true-damage
    // spike can no longer mint an unbounded shield off one hit.
    if (enemy.type === 'goliath' && enemy.phase === 'true_form' && _hpDamageDealt > 0) {
        const _tReq = _goliathHealBoost(enemy, Math.min(0.10 * _hpDamageDealt, 0.005 * enemy._hentry));
        _goliathGrantShield(enemy, _goliathDrawBudget(enemy, 'shield', _tReq));
    }

    // Shield Burst (docs/combat-scaling-rebalance.md Part 4): rolling 1s
    // window of actual HP+shield loss (not raw incoming damage), >12%
    // Hentry triggers a shield grant of 20% of that window's loss (capped
    // at 8% Hentry) plus a heal that consumes up to 10% Hentry of current
    // shield at 50% efficiency - both drawn from their shared repeatable
    // budgets. 3s cooldown between triggers.
    if (enemy.type === 'goliath' && enemy.phase === 'true_form') {
        const _burstLoss = _hpDamageDealt + _shieldDamageDealt;
        if (_burstLoss > 0) {
            const _gNow3 = performance.now();
            if (!enemy._burstWindowStart || _gNow3 - enemy._burstWindowStart >= 1000) {
                enemy._burstWindowStart = _gNow3;
                enemy._burstWindowDmg = 0;
            }
            enemy._burstWindowDmg = (enemy._burstWindowDmg || 0) + _burstLoss;
            if (enemy._burstWindowDmg > enemy._hentry * 0.12 && !(enemy._burstCooldownEnd && _gNow3 < enemy._burstCooldownEnd)) {
                enemy._burstCooldownEnd = _gNow3 + 3000;
                const _shieldReq = _goliathHealBoost(enemy, Math.min(enemy._burstWindowDmg * 0.20, enemy._hentry * 0.08));
                _goliathGrantShield(enemy, _goliathDrawBudget(enemy, 'shield', _shieldReq));
                const _shieldConsumed = Math.min(enemy.shield || 0, enemy._hentry * 0.10);
                enemy.shield -= _shieldConsumed;
                const _healReq = _goliathHealBoost(enemy, _shieldConsumed * 0.50);
                enemy.hp = Math.min(enemy.maxHp, enemy.hp + _goliathDrawBudget(enemy, 'heal', _healReq));
                enemy._burstWindowDmg = 0;
                enemy._burstWindowStart = _gNow3;
                createParticles(enemy.x, enemy.y, 16, '#38bdf8', 3, 9);
            }
        }
    }

    // Inevitable emergency trigger: the instant Leviathan first crosses 50%
    // HP, immediately activate the protection window regardless of this
    // hit's size or the normal cooldown — a one-time guaranteed proc.
    if (enemy.type === 'leviathan' && !enemy._levHalfHpTriggered && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.50) {
        enemy._levHalfHpTriggered = true;
        enemy._inevitableActive = true;
        enemy._inevitableEnd = currentTime + 3000;
        enemy._inevitableCooldownEnd = currentTime + 5000;
        createParticles(enemy.x, enemy.y, 20, '#9d00ff', 2, 7);
    }

    // Gate of Babylon (cong_babylon): every landed ally hit (except Skill D/F,
    // and not a blade's own impact) can open gates around the player and
    // fire a fan of 14 piercing blades, 1.5s CD. Timeline/collision runs in
    // updateGateOfBabylon (js/skills/sigil-aries.js); this just spawns the sequence.
    if (_hasBuff('cong_babylon') && !isSentinel && !source._isSkillF && !source._isSkillD && !source._isGobBlade && !source._isYuushaParty && totalDamage > 0) {
        const _gobNow = performance.now();
        if (_gobNow >= (window._gobCooldownEnd || 0)) {
            window._gobCooldownEnd = _gobNow + 1500;
            window._gobSequences = window._gobSequences || [];
            window._gobSequences.push(_createGobSequence(_gobNow));
            if (window.AudioMgr) window.AudioMgr.playSfxAt('gate-of-babylon', player.x, player.y);
        }
    }

    // Enuma Elish: every 30th landed ally hit (except Skill D/F, and not the
    // spear's own impact) summons a phantom double of the player at its
    // current position that hurls a giant piercing spear toward whichever
    // enemy is the current highest priority (Dominator/Digiform first, else
    // highest HP), locked in at trigger time, 1s CD. Timeline/collision
    // runs in updateEnumaElish (js/skills/sigil-aries.js).
    if (_hasBuff('enuma_elish') && !isSentinel && !source._isSkillF && !source._isSkillD && !source._isEeSpear && !source._isYuushaParty && totalDamage > 0) {
        window._eeHitCounter = (window._eeHitCounter || 0) + 1;
        const _eeNow = performance.now();
        if (window._eeHitCounter >= 30 && _eeNow >= (window._eeCooldownEnd || 0)) {
            window._eeHitCounter = 0;
            const _eeTarget = _eeFindPriorityTarget();
            if (_eeTarget) {
                window._eeCooldownEnd = _eeNow + 1000;
                window._eeSequences = window._eeSequences || [];
                window._eeSequences.push(_createEeSequence(_eeNow, _eeTarget));
                if (window.AudioMgr) window.AudioMgr.playSfxAt('enuma-elish-charge', player.x, player.y);
            }
        }
    }

    // Lion's Roar (su_tu_hong): while GfJ is active, any landed allied hit
    // adds or refreshes a Burn stack. Ticks run in main.js (_updateSigilPassives).
    if (_hasBuff('su_tu_hong') && !isSentinel && gloryForJusticeActive && !source._isSthDot
        && !isSpaceship && !source._isSkillF && !source._isSkillD && totalDamage > 0) {
        _leoAddBurn(enemy, 1, performance.now());
    }

    // Compound Interest (docs/combat-scaling-rebalance.md Part 5): 0.225A true
    // damage (bypasses shield and DR, like isTrueDamage elsewhere in this
    // function) on primary hits only, gated to once per 250ms per target so
    // it can't be procced many times a second by fast multi-hit sources -
    // while Photokrystos is alive. Goliath luật riêng (Inevitable/Warding
    // Palm) phải luôn trên mọi sigil, kể cả bypass nhỏ này.
    if (_hasBuff('lai_kep') && !isSentinel && enemy.type !== 'goliath'
        && !source._vanguardTag && !source._noBase60 && (source.damage > 0 || (source.percentDamage || 0) > 0)
        && !source.isTeslaDot && !source._isNocToiDot && !source._isDtuDot && !source._isSthDot && !source._isSrDot && !source._isTyVenomDot && !source._yogExplosion
        && typeof spirits !== 'undefined' && spirits.some(s => s.isPhotokrystos && !s._done)) {
        const _laiKepNow = performance.now();
        if (!enemy._laiKepLastAt || _laiKepNow - enemy._laiKepLastAt >= 250) {
            enemy._laiKepLastAt = _laiKepNow;
            const _lkBefore = enemy.hp;
            enemy.hp = Math.max(0, enemy.hp - 0.225 * player.atk);
            if (_lkBefore > 0 && enemy.hp <= 0) enemy._lastDamageSrc = 'Capricorn: Compound Interest';
            if (enemy.hp <= 0) enemy._markedForDeath = true;
        }
    }

    // Sigil: Death Mark — enemy at ≤5% HP triggers lightning instakill. LOẠI
    // TRỪ Goliath — mọi luật riêng của Goliath (Inevitable, Fracture Step,
    // Warding Palm) phải luôn ở TRÊN mọi sigil, kể cả sigil "xuyên Iron Body"
    // này; Goliath không được phép chết vì 1 rule instakill chung như vậy.
    if (_hasBuff('tu_huyet') && !isSentinel && enemy.type !== 'goliath' && enemy.hp > 0
        && enemy.hp / (enemy.maxHp || enemy.hp) <= 0.05
        && !enemy.inCoronation && enemy.type !== 'veilshroud_echo') {
        enemy._lastDamageSrc = 'Scorpio: Death Mark';
        enemy.hp = 0;
        enemy._markedForDeath = true;
        _spawnBloodFlower(enemy.x, enemy.y, enemy.size);
        // Lightning bolt visual: vertical streak particles from above
        const lx = enemy.x, ly = enemy.y;
        for (let _li = 0; _li < 18; _li++) {
            const segY = ly - enemy.size * 3 - _li * 14;
            createParticles(lx + (Math.random() - 0.5) * 8, segY, 1, '#aaddff', 1, 3);
        }
        createParticles(lx, ly, 16, '#ffffff', 3, 8);
        createParticles(lx, ly, 10, '#88ccff', 2, 6);
    }

    // Sigil: Ocean Hunter (Cancer) — same shape as Death Mark above, own
    // threshold. Sentinels never get finished off by their own sigil.
    if (!isSentinel) {
        const _ohBefore = enemy.hp;
        _tryOceanHunterExecute(enemy);
        if (_ohBefore > 0 && enemy.hp <= 0) enemy._lastDamageSrc = 'Cancer: Ocean Hunter';
    }

    // Leviathan: khi HP về 0 (hoặc đã ≤ 1), spawn death lasers ngay nếu chưa spawn
    if (enemy.type === 'leviathan' && enemy.hp <= 1 && !enemy._deathLaserSpawned) {
        enemy._deathLaserSpawned = true;
        enemy.dyingLaserPhase = true; // freezes the real 9 wings' own idle rotation so they don't fight the aiming animation drawn per-laser, and gates out further damage below
        enemy.hp = 0;
        if (!window._levDeathLasers) window._levDeathLasers = [];
        const hits = enemy.afoHitCount || 1;
        const lx = enemy.x, ly = enemy.y;
        const NUM_WINGS = 9;

        // Build target angles: mỗi sentinel nhận 1 laser, player nhận phần còn lại
        const angles = [];
        const sentCopy = [...sentinels].slice(0, NUM_WINGS - 1);
        sentCopy.forEach(s => angles.push(Math.atan2(s.y - ly, s.x - lx)));

        // Player luôn nhận ít nhất 1
        const pAngle = Math.atan2(player.y - ly, player.x - lx);
        angles.push(pAngle);

        // Spread nếu còn thiếu
        let si = 1;
        while (angles.length < NUM_WINGS) {
            const side = si % 2 === 0 ? 1 : -1;
            angles.push(pAngle + side * Math.ceil(si / 2) * 0.28);
            si++;
        }

        // Cánh ban đầu ở góc đều nhau (như bình thường)
        // Chúng sẽ quay về targetAngle trong warnTime (animation trong render)
        angles.slice(0, NUM_WINGS).forEach((targetAngle, k) => {
            const defaultAngle = (Math.PI * 2 / NUM_WINGS) * k - Math.PI / 2;
            window._levDeathLasers.push({
                ox: lx, oy: ly, type: 'leviathan',
                ownerRef: enemy,
                angle: targetAngle,          // góc cuối (nơi laser bắn)
                startAngle: defaultAngle,     // góc đầu (vị trí cánh ban đầu)
                warnTime: 1200,              // ms animation cánh xoay + warning
                activeTime: 900,
                elapsed: 0,
                hitPlayer: false, hitSentinels: new Set(),
                levHits: hits
            });
        });
        _setShake(12, 400);
        // Tiếng laser-fire phải phát đúng lúc các tia THỰC SỰ bắn (elapsed
        // >= warnTime, xem main.js), không phải ngay lúc này — lúc này các
        // cánh mới bắt đầu xoay dò/tracking mục tiêu trong 1200ms warnTime.
        window._levDeathLaserSoundPending = true;
    }

    // only player-side hits chain; an enemy shot landing on a Sentinel or a
    // Skill D ship is not something to arc into the enemy horde
    const isChainable = gloryForJusticeActive && !isSentinel && !isSpaceship && !source.isChainLightning && !source.isTeslaDot && !source._teslaBolt;

    if (isChainable && currentTime > chainLightningCooldownEnd) {
        chainLightningCooldownEnd = currentTime + 150;
        const chainDamage = totalDamage * 0.50;
        let chainedCount = 0;
        for (const otherEnemy of enemies) {
            if (chainedCount >= 8) break;
            if (_chainBlocked(enemy, otherEnemy)) continue;
            if (otherEnemy.type === 'veilshroud_echo' || otherEnemy.inCoronation) continue; // untargetable
            if (otherEnemy.type === 'thaelis_cocoon' || otherEnemy.type === 'thaelis_guard') continue; // immune to chain lightning, same as Skill A's
            if (otherEnemy !== enemy && !otherEnemy.type.startsWith('enemy_bullet') && Math.hypot(enemy.x - otherEnemy.x, enemy.y - otherEnemy.y) < 150) {
                let debuff = Math.random() < 0.60;
                const _chainSrc = { damage: chainDamage, isChainLightning: true, applySoulReaver: debuff, _noHitSfx: true };
                if (!_soakIntoArcBarrier(otherEnemy, _chainSrc)) dealDamage(otherEnemy, _chainSrc);
                chainLightningEffects.push({
                    x1: enemy.x, y1: enemy.y, x2: otherEnemy.x, y2: otherEnemy.y, lifetime: 250, maxLifetime: 250
                });
                if (window.AudioMgr) window.AudioMgr.playSfxAt('chain-lightning', enemy.x, enemy.y);
                chainedCount++;
            }
        }
    }

    // Trigger Trọng thương: player auto 25%, tất cả nguồn khác 15% (bao gồm chain lightning và tesla)
    // Vulnerability is an enemy debuff, so friendly units taking hits never roll it
    if (!isSentinel && !isSpaceship) {
        if (source.applyVuln && Math.random() < (source.vulnChance || 0)) {
            applyVulnerability(enemy);
        } else if (!source.applyVuln && Math.random() < 0.15) {
            applyVulnerability(enemy);
        }
    }

    // Sigil: Shadow Twin trigger — every 10th hit from any player-ally source (sentinels excluded)
    if (_hasBuff('bong_doi') && !isSentinel && source.type !== 'sentinel_auto' && source.type !== 'sentinel_special') {
        window._bongDoiHitCount = (window._bongDoiHitCount || 0) + 1;
        if (window._bongDoiHitCount % 10 === 0 && !window._bongDoiCharging
            && currentTime >= (window._bongDoiCooldownEnd || 0)) {
            window._bongDoiCharging = true;
            window._bongDoiChargeStart = currentTime;
        }
    }

    if (enemy.type === 'dargruel') {
        const oldPercent = oldHP / enemy.maxHp;
        const newPercent = enemy.hp / enemy.maxHp;
        const _demonTrigger = () => {
            triggerDemonGift(enemy);
            enemy.ironBodyHits = (enemy.ironBodyHits || 0) + 3;
            // Render-side hook (_drawDargruel) - a big one-shot body
            // flash right as a threshold fires, instead of every Demon
            // Gift trigger looking the same as the passive low-HP crackle.
            enemy._demonGiftFlashAt = performance.now();
        };
        if (oldPercent > 0.90 && newPercent <= 0.90 && !enemy.demonGift90Triggered) { _demonTrigger(); if (!enemy._thanMenhFrozen) spawnBossShockwave(enemy.x, enemy.y, 'dargruel', 0.0095 * _enemyHs(enemy)); enemy.demonGift90Triggered = true; }
        if (oldPercent > 0.70 && newPercent <= 0.70 && !enemy.demonGift70Triggered) { _demonTrigger(); enemy.demonGift70Triggered = true; }
        if (oldPercent > 0.50 && newPercent <= 0.50 && !enemy.demonGift50Triggered) { _demonTrigger(); if (!enemy._thanMenhFrozen) spawnBossShockwave(enemy.x, enemy.y, 'dargruel', 0.0095 * _enemyHs(enemy)); enemy.demonGift50Triggered = true; }
        if (oldPercent > 0.30 && newPercent <= 0.30 && !enemy.demonGift30Triggered) { _demonTrigger(); enemy.demonGift30Triggered = true; }
        if (oldPercent > 0.01 && newPercent <= 0.01 && !enemy.demonGift1Triggered) { _demonTrigger(); enemy.demonGift1Triggered = true; }
    }

    // Tenacity, mỗi khi mất 30% HP, nhận Shield (35% MaxHP + 10% HP đã mất +
    // 100), docs/combat-scaling-rebalance.md Part 3
    if (enemy.type === 'thaelis') {
        _thaelisOrdealGain(enemy, Math.max(0, oldHP - enemy.hp) + (enemy._ordealShieldHit || 0));
        enemy._ordealShieldHit = 0;
        const oldPct = oldHP / enemy.maxHp;
        const newPct = enemy.hp / enemy.maxHp;
        const _hpLost = enemy.maxHp - enemy.hp;
        const shieldGrant = Math.ceil(enemy.maxHp * 0.35 + _hpLost * 0.10 + 100);
        const _grantShield = () => {
            // Penelope's Shroud: a shield made while bare is 35% stronger, while another still stands 10%
            const grant = Math.ceil(shieldGrant * _thaelisSustainMult(enemy));
            enemy._shieldGrantAt = performance.now(); // render weaves the new shield in from this moment
            enemy.shield = (enemy.shield || 0) + grant;
            enemy._shieldPeak = (enemy._shieldPeak || 0) + grant;
            createParticles(enemy.x, enemy.y, 35, '#ffe066', 3, 12);
            createParticles(enemy.x, enemy.y, 18, '#ffffff', 2, 8);
        };
        if (oldPct > 0.70 && newPct <= 0.70 && !enemy._tenacityBarrier70) { _grantShield(); enemy._tenacityBarrier70 = true; }
        if (oldPct > 0.40 && newPct <= 0.40 && !enemy._tenacityBarrier40) { _grantShield(); enemy._tenacityBarrier40 = true; }
        if (oldPct > 0.10 && newPct <= 0.10 && !enemy._tenacityBarrier10) { _grantShield(); enemy._tenacityBarrier10 = true; }
    }
}
// Leviathan moved to js/entities/leviathan.js.

// Vanguard Network central damage handler
// Mọi nguồn damage vào sentinel đều đi qua đây khi network active (5+ sentinels)
// rawDmg: damage đã tính (sau multipliers), sourceTag: string unique per source instance
// targetSentinel: sentinel bị nhắm trực tiếp (nhận thêm 50% damage gốc)
// attackerType: enemy.type gây damage, nếu có sẽ ghi Match Stats theo tên boss
// thật (vd "Leviathan") thay vì rơi về nhãn chung chung "Boss Attack"
// noDamp skips both AoE dampening steps, for a single blow meant to land on every Sentinel at full weight
function _applyVanguardDamage(rawDmg, sourceTag, isTrueDamage = false, targetSentinel = null, attackerType = null, noDamp = false, attackSource = null) {
    if (!window._vanguardState || sentinels.length < 5) return;
    if (rawDmg <= 0) return;
    const vs = window._vanguardState;
    const now = performance.now();

    // Per-source AoE Dampening
    if (!vs.tagHitCount) vs.tagHitCount = {};
    if (!vs.tagHitTime) vs.tagHitTime = {};

    if (!vs.tagHitCount[sourceTag] || now - (vs.tagHitTime[sourceTag] || 0) > 200) {
        vs.tagHitCount[sourceTag] = 0;
    }
    vs.tagHitCount[sourceTag]++;
    vs.tagHitTime[sourceTag] = now;

    const hitIdx = vs.tagHitCount[sourceTag];
    let perSourceDamp = 1.0;
    if (hitIdx >= 4) perSourceDamp = 0.32;
    else if (hitIdx === 3) perSourceDamp = 0.62;

    // Multi-source AoE Dampening
    // Track unique sources hitting in last 100ms (1 frame window)
    if (!vs.frameSources) vs.frameSources = {};
    if (!vs.frameSourcesTime) vs.frameSourcesTime = now;
    // Reset frame bucket every 100ms
    if (now - vs.frameSourcesTime > 100) {
        vs.frameSources = {};
        vs.frameSourcesTime = now;
    }
    vs.frameSources[sourceTag] = true;
    const uniqueSources = Object.keys(vs.frameSources).length;
    let multiSourceDamp = 1.0;
    if (uniqueSources >= 9) multiSourceDamp = 0.52;
    else if (uniqueSources >= 7) multiSourceDamp = 0.62;
    else if (uniqueSources >= 5) multiSourceDamp = 0.72;
    else if (uniqueSources >= 3) multiSourceDamp = 0.84;

    const dampenedDmg = noDamp ? Math.ceil(rawDmg) : Math.ceil(rawDmg * perSourceDamp * multiSourceDamp);

    // Option A: 60% thẳng vào target, 40% chia đều toàn đàn
    const n = sentinels.length;
    const sharedHalf = Math.ceil(dampenedDmg * 0.4);
    const targetExtra = Math.ceil(dampenedDmg * 0.6);
    const dmgPerSentinel = Math.ceil(sharedHalf / n); // phần chia đều cho mỗi con

    let _vanguardStatTotal = 0;
    sentinels.forEach(s => {
        if (_capBlocksSource(attackSource, s)) return;
        if (s.ironBody && now < s.ironBodyEnd) return;
        const isTarget = targetSentinel !== null && s === targetSentinel;
        let totalDmg = dmgPerSentinel + (isTarget ? targetExtra : 0);

        // Gaia Barrier: absorbs only what its pool actually has, never more
        // than the hit itself; true damage bypasses it entirely and
        // consistently (docs/combat-scaling-rebalance.md Part 3).
        if (!isTrueDamage && (s._gaiaBarrier || 0) > 0) {
            const _gAbsorb = Math.min(totalDmg, s._gaiaBarrier);
            s._gaiaBarrier -= _gAbsorb;
            if (s._gaiaBarrier <= 0) {
                addExplosion(s.x, s.y, s.size * 1.2, '#00ff88');
                createParticles(s.x, s.y, 14, '#00ff88', 2, 7);
            }
            totalDmg -= _gAbsorb;
        }

        _vanguardStatTotal += totalDmg;
        if (isTrueDamage) {
            s.hp = Math.max(0, s.hp - (typeof _thinMLink === 'function' ? _thinMLink(s, totalDmg, attackSource) : totalDmg));
        } else {
            const shieldAbsorb = Math.min(s.shield || 0, totalDmg);
            _consumeTimelineFavorShield(s, shieldAbsorb);
            s.shield = Math.max(0, (s.shield || 0) - shieldAbsorb);
            const remainingDmg = totalDmg - shieldAbsorb;
            s.hp = Math.max(0, s.hp - (typeof _thinMLink === 'function' ? _thinMLink(s, remainingDmg, attackSource) : remainingDmg));
        }
        if (s.hp <= 0) s._markedForDeath = true;
    });
    _recordStat('enemyDamage', _classifyDamageSource({ _vanguardTag: sourceTag, _attackerType: attackerType }, false), _vanguardStatTotal);

    // Track cho Fuse Protocol (26% threshold). docs/combat-scaling-
    // rebalance.md Part 3: count the damage actually accepted into the
    // network - after source damping, before the 60/40 distribution split -
    // not the raw pre-dampening value, which overcounted a heavily-damped
    // repeated or multi-source hit as if the network had taken it in full.
    vs.recentDamage = vs.recentDamage.filter(d => now - d.time < 500);
    vs.recentDamage.push({ time: now, damage: dampenedDmg });

    const totalRecentDmg = vs.recentDamage.reduce((a, b) => a + b.damage, 0);
    const totalNetworkMaxHp = sentinels.reduce((a, s) => a + s.maxHp, 0);
    if (totalRecentDmg > totalNetworkMaxHp * 0.26
        && !vs.fuseTriggered
        && now > (vs.fuseCooldownEnd || 0)) {
        vs.fuseTriggered = true;
        vs.fuseCooldownEnd = now + 3000;
        _triggerVanguardFuse();
    }
}

// Vanguard Fuse Protocol (Cầu Chì Hy Sinh)
function _triggerVanguardFuse() {
    const now = performance.now();
    window._vanguardState.fuseTriggered = false;

    if (sentinels.length < 2) return;

    // Tìm sentinel HP thấp nhất
    let weakestIdx = 0;
    for (let i = 1; i < sentinels.length; i++) {
        if (sentinels[i].hp < sentinels[weakestIdx].hp) weakestIdx = i;
    }
    const weakest = sentinels[weakestIdx];

    // Phát nổ, bung đạn như chết thường
    destroySentinel(weakest);
    sentinels.splice(weakestIdx, 1);

    // Iron Body 1.25s cho tất cả sentinel còn lại, hoàn toàn bất khả xâm phạm
    sentinels.forEach(s => {
        s.ironBody = true;
        s.ironBodyEnd = now + 1250;
    });

    // Visual: flash trắng mạnh
    addExplosion(weakest.x, weakest.y, 100, '#ffffff');
    addExplosion(weakest.x, weakest.y, 60, '#ffcc00');
    _setShake(12, 350);
    createParticles(weakest.x, weakest.y, 30, '#ffffff', 4, 12);

    // Reset damage window
    window._vanguardState.recentDamage = [];
}

// CORONATION (Đăng Cơ), Apostle transformation passive
// At most one start per 8 seconds, subject to the shared specialist capacity.
// Death bonus: mỗi apostle chết +0.67% base chance (reset khi có 1 đứa trigger)
if (!window._coronationHistory) window._coronationHistory = [];
if (window._coronationDeathBonus === undefined) window._coronationDeathBonus = 0;

function _getCoronationTransformType() {
    if (_waveNumber < 2) return null;
    const _cn = performance.now();
    const _levCount  = enemies.filter(e => e.type === 'leviathan').length;
    const _veilCount = enemies.filter(e => e.type === 'veilshroud').length;
    const _egrCount  = enemies.filter(e => e.type === 'egregor').length;
    const _levCdOk   = !window._lastLeviathanKillTime || (_cn - window._lastLeviathanKillTime) >= 8000;
    const _egrCdOk   = !window._lastEgregorKillTime   || (_cn - window._lastEgregorKillTime)   >= 6000;
    const pool = [];
    if (enemies.filter(e => _isLiveWaveBody(e) && e.type === 'marchosias').length < 2) pool.push('marchosias');
    if (enemies.filter(e => _isLiveWaveBody(e) && e.type === 'thaelis').length < 3) pool.push('thaelis');
    if (_waveNumber >= 3 && enemies.filter(e => _isLiveWaveBody(e) && e.type === 'dargruel').length < 2) pool.push('dargruel');
    if (_veilCount < 2 && _egrCount === 0) pool.push('veilshroud');
    if (_waveNumber >= 3 && _levCdOk && _levCount < 1) pool.push('leviathan');
    if (_egrCdOk && _egrCount < 1 && _veilCount === 0) pool.push('egregor');
    const load = _waveSpawnLoad();
    const eligible = pool.filter(type => _canSpawnWaveTier(_waveTierForType(type), load, true));
    return eligible.length ? eligible[Math.floor(Math.random() * eligible.length)] : null;
}

function _spawnCoronationResult(enemy) {
    const type = enemy._coronationType || _getCoronationTransformType();
    if (!type) return false;
    if (type === 'marchosias') spawnMarchosias();
    else if (type === 'veilshroud') spawnVeilshroud();
    else if (type === 'thaelis') spawnThaelis();
    else if (type === 'leviathan') spawnLeviathan();
    else if (type === 'egregor') spawnEgregor();
    else spawnDargruel();

    // Place the new enemy at the apostle's position
    const spawned = enemies[enemies.length - 1];
    if (spawned) {
        spawned.x = enemy.x;
        spawned.y = enemy.y;
        spawned.ironBodyHits = 1; // Coronation perk: blocks exactly 1 hit
    }
    // If Coronation produced a Leviathan, ensure enough killable enemies exist for its AFO quota
    if (type === 'leviathan' && spawned) _ensureLeviathanQuota(spawned);
    _recordWaveSpawn(_waveTierForType(type));
    return true;
}

// GOLIATH — Digiform prototype boss, tầng giữa Dominator và
// Administrator (class tương lai). Spec đầy đủ: xem design doc đã duyệt.
// PHẦN NÀY (đợt code đầu): Alpha phase, Circuit Link, Corrupted Genesis,
// Transition, True Form spawn-in + Inevitable (DR + damage window). CÒN
// THIẾU (đợt sau): Fracture Step teleport thật, Absolute Verdict damage
// thật, Warding Palm block, Threshold Ward shield-mốc, hệ Joker 7 kỹ năng
// copy — field trạng thái đã khai báo sẵn bên dưới nhưng chưa có logic kích
// hoạt thật, để tránh code nửa vời gây lỗi khi test.
// Goliath moved to js/entities/goliath.js.


// updateApostleCoronation moved to js/entities/misc-enemies.js.


// Egregor moved to js/entities/egregor.js.
