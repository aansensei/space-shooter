// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.

// Catches main-thread blocking tasks the [PROF] rawGap/thisCallback split
// can't see: anything that runs between two rAF callbacks (GC pause, a
// setInterval/setTimeout handler, layout/paint, browser-internal work)
// shows up here regardless of which code triggered it, unlike the manual
// performance.now() checkpoints in gameLoop()/update() which only measure
// what's explicitly bracketed inside them.
if (typeof PerformanceObserver !== 'undefined') {
    try {
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
                if (entry.duration < 50) continue;
                let attr = '';
                if (entry.attribution && entry.attribution.length) {
                    attr = entry.attribution.map(a => a.name + '@' + a.containerType).join(', ');
                }
                if (window._runGameMode !== 'showdown' || window._debugSessionActive) console.warn('[LONGTASK] ' + entry.duration.toFixed(0) + 'ms at t=' + entry.startTime.toFixed(0) + (attr ? ' (' + attr + ')' : ''));
            }
        }).observe({ entryTypes: ['longtask'] });
    } catch (e) {}
}

function loseLife(cause, attacker) {
    if (window._runGameMode === 'showdown') { if (typeof window._duelOnHit === 'function') window._duelOnHit(cause); return; }
    if (window._tutorialActive) { if (typeof window._tutorialOnHit === 'function') window._tutorialOnHit(cause); return; }
    // Debug invuln guard here too (not just playerTakesHit()): an enemy
    // reaching the bottom boundary calls loseLife() directly, bypassing
    // playerTakesHit() entirely.
    if (window._debugPlayerInvuln || _sagUnionActive()) return;

    if (playerAbsoluteShield) {
        playerAbsoluteShield = false;
        addExplosion(player.x, player.y, 150, 'gold');
        _setShake(15, 400);
        if (window.AudioMgr) window.AudioMgr.playSfx('shield-hit');
        return;
    }

    // Wraith Warden Iron Body blocks direct boundary life loss.
    if (typeof _muiConsumeIronLayer === 'function' && _muiConsumeIronLayer()) return;

    if (lives === 1 && !hasTriggeredLastStand) {
        hasTriggeredLastStand = true;
        playerAbsoluteShield = true;
        sentinels.forEach(s => s.absoluteShield = true);
        (window._yuushaSquad || []).forEach(s => s.absoluteShield = true);

        _setShake(25, 800);
        createParticles(player.x, player.y, 150, 'gold', 4, 12);
        addExplosion(player.x, player.y, 250, 'gold');
        if (window.AudioMgr) window.AudioMgr.playSfx('shield-hit');
        return;
    }

    if (typeof _thinMGuard === 'function' && _thinMGuard(attacker)) return;
    if (typeof _thinMOnLifeLost === 'function') _thinMOnLifeLost();
    lives--;
    window._matchStats.livesLost++;
    // Uriel's Judged debuff: any life lost while it's active costs 1 extra
    // life on top of the one just taken (net -2), a hard punish for
    // getting hit again inside its 3s window.
    if (player._urielJudgedEnd && performance.now() < player._urielJudgedEnd) {
        lives--;
        window._matchStats.livesLost++;
        createParticles(player.x, player.y, 14, '#ffd76b', 3, 8);
    }
    _recordStat('lifeLoss', cause || 'Unknown');
    window._matchStats.lastCause = cause || 'Unknown';
    window._hitVignetteStart = performance.now(); // trigger red border flash
    if (window.AudioMgr) window.AudioMgr.playSfx('life-lost');
}

// Returns true if the hit actually landed (a life was lost), false if it was
// negated/absorbed/deflected by any layer below - callers that gate a side
// effect on "did the player actually get hit" (e.g. Goliath's on-hit
// silence) need this instead of assuming every call costs a life.
function playerTakesHit(attacker) {
    if (window._debugPlayerInvuln || _sagUnionActive()) return false;

    // Dream Realm: 20% chance to negate a hit while active
    if (_hasBuff('coi_mong') && performance.now() < (window._coiMongEndTime || 0)) {
        if (typeof _piscesDreamBlock === 'function') _piscesDreamBlock();
        return false;
    }

    // Mountainfall: a hit from beyond a standing rock wall is stopped by it.
    if (_capWallBlocksHit(attacker)) return false;

    // Great Sage: 1s of untargetable phase-out after every real Annihilation
    // Sweep, same rule as Veilshroud's own ghost (undetectable, every hit
    // passes through with no damage). Sentinels get the matching check in
    // dealDamage, entities/core.js.
    if (window._greatSageStealthEnd && performance.now() < window._greatSageStealthEnd) {
        return false;
    }

    // Great Sage (stolen Tenacity Barrier gem): the player gets a single
    // Iron Body layer that blocks the next hit outright. Sentinels get
    // the duration-based 50% dodge chance instead (see dealDamage, core.js)
    if (window._greatSageIronBody) {
        window._greatSageIronBody = false;
        createParticles(player.x, player.y, 10, '#c4b5fd', 2, 6);
        return false;
    }

    // Wraith Warden Iron Body blocks one hit per layer during the windup and Legion.
    if (typeof _muiConsumeIronLayer === 'function' && _muiConsumeIronLayer()) return false;

    // ƯU TIÊN 0: Yog-Sothoth - Miễn mọi sát thương trong Lãnh địa Thời Gian
    if (skillShiftActive) {
        // ACCURATE PARRY: đỡ được 1 đòn trong domain → kích hoạt buff
        _triggerAccurateParry();
        // Pisces plays its Dream Realm parry for every hit the domain stops
        if (_hasBuff('coi_mong')) _piscesDreamBlock();
        return false;
    }

    // ƯU TIÊN 1: Hy sinh Lôi Quang Cầu VÀNG (Chiêu A)
    if (skillAActive && skillADefensiveCharges > 0 && skillAOrbs.length > 0) {
        skillADefensiveCharges--;
        if (window.AudioMgr) window.AudioMgr.playSfx('shield-hit');

        let orbIndex = skillAOrbs.findIndex(orb => orb.isDefensive && !orb.target);
        if (orbIndex === -1) orbIndex = skillAOrbs.findIndex(orb => orb.isDefensive);
        if (orbIndex === -1) orbIndex = skillAOrbs.length - 1;

        if (orbIndex !== -1) {
            let orb = skillAOrbs.splice(orbIndex, 1)[0];

            if (typeof _vfxSkillAOrbSacrifice === 'function') _vfxSkillAOrbSacrifice(orb.x, orb.y, player.x, player.y);
            createParticles(player.x, player.y, 20, 'yellow', 2, 6);

            // Orb Retaliation: curse the host of the attacker if targetable
            // abyssal_chain and veilshroud_echo never propagate curse, even to host
            // enemy_bullet traces to ownerRef (the enemy that fired it)
            let _curseTarget = attacker;
            if (attacker) {
                if (attacker.type === 'abyssal_chain' || attacker.type === 'veilshroud_echo') {
                    _curseTarget = null;
                } else if (attacker.type && attacker.type.startsWith('enemy_bullet')) {
                    _curseTarget = attacker.ownerRef || null;
                }
            }
            if (_curseTarget && _curseTarget.hp > 0
                && !(_curseTarget.type && _curseTarget.type.startsWith('enemy_bullet'))
                && _curseTarget.type !== 'abyssal_chain'
                && _curseTarget.type !== 'veilshroud_echo'
                && _curseTarget.type !== 'leviathan'
                && _curseTarget.type !== 'uriel'
                && !_curseTarget.inCoronation
                && !(_curseTarget.type === 'marchosias' && _curseTarget.arcBarrier && _curseTarget.arcBarrier.hp > 0)
                && !(_curseTarget.type === 'raphael' && _curseTarget.raphaelInvulnerable)) {
                _curseTarget.soulReaver = true;
                _curseTarget.soulReaverEnd = performance.now() + 2000;
                _curseTarget._orbRetaliationSlowEnd = performance.now() + 3000;
                createParticles(_curseTarget.x, _curseTarget.y, 12, '#d800ff', 2, 5);
                if (typeof _vfxSkillAAttackerCurse === 'function') _vfxSkillAAttackerCurse(_curseTarget, player.x, player.y);
            }

            if (skillAOrbs.length === 0) skillAActive = false;
            else {
                updateDefensiveOrbs();
                rebalanceSkillAOrbs();
            }
            return false;
        }
    }

    if (window._administratorsFavorActive && window._tdFavorPlayerShield) {
        window._tdFavorPlayerShield = false;
        window._tdFavorRecharge = TD_FAVOR_SHIELD_RECHARGE;
        if (attacker && attacker._tdMultiHit) attacker._tdFavorBlocked = true;
        createParticles(player.x, player.y, 10, '#bb88ff', 2, 6);
        if (window.AudioMgr) window.AudioMgr.playSfx('shield-hit');
        return false;
    }

    // ƯU TIÊN 2: Khiên phòng hộ cuối cùng (Final Defense)
    if (_tyBlockHit(attacker)) return false;

    if (finalDefense.playerShield) {
        finalDefense.playerShield = false;
        finalDefense.playerCooldownEnd = performance.now() + 25000;
        addExplosion(player.x, player.y, 50, 'cyan');
        if (window.AudioMgr) window.AudioMgr.playSfx('shield-hit');
        return false;
    }

    // Goliath weaken: any of its damage that actually lands cuts player.atk
    // 30% for 1.5s (see _playerAtkDebuffMult, config.js). Non-stacking:
    // this just resets the window, never extends or deepens it.

    // ƯU TIÊN 3: Last Stand -> Mất mạng
    const livesBefore = lives;
    loseLife(_classifyAttacker(attacker), attacker);
    if (lives < livesBefore && attacker && attacker.type === 'goliath') player._goliathAtkDebuffEnd = performance.now() + 1500;
    return lives < livesBefore;
}

function _triggerAccurateParry() {
    const now = performance.now();
    accurateParryActive = true;
    accurateParryEndTime = now + 4000;

    if (window.AudioMgr) window.AudioMgr.playSfx('yog-parry');

    // Visual feedback — "Temporal Fracture": a dedicated Yog-Sothoth-themed
    // burst (violet/white rings + clock spokes) instead of the flat gold
    // explosion shared with Sentinel Parry, so the Domain's own dodge reads
    // distinctly from a normal deflect.
    if (!window._parryBursts) window._parryBursts = [];
    window._parryBursts.push({ x: player.x, y: player.y, spawnAt: now, duration: 500 });
    createParticles(player.x, player.y, 18, '#c080ff', 3, 9);
    _setShake(8, 200);

    // Tất cả sentinel nhận Iron Body 1.25s
    sentinels.forEach(s => {
        s.ironBody = true;
        s.ironBodyEnd = now + 1250;
    });
    (window._yuushaSquad || []).forEach(s => {
        s.ironBody = true;
        s.ironBodyEnd = now + 1250;
    });
}

// Sentinel Parry buff
function _triggerSentinelParry(parrySentinel) {
    const now = performance.now();

    accurateParryActive = true;
    accurateParryEndTime = now + 4000;

    // Bright gold burst at the sentinel that parried
    addExplosion(parrySentinel.x, parrySentinel.y, parrySentinel.size * 3, '#ffdd00');
    addExplosion(parrySentinel.x, parrySentinel.y, parrySentinel.size * 1.5, '#ffffff');
    // Radial gold particles bursting outward
    for (let i = 0; i < 22; i++) {
        const a = (Math.PI * 2 / 22) * i;
        const spd = 5 + Math.random() * 7;
        particles.push({
            x: parrySentinel.x, y: parrySentinel.y,
            vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            color: i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffe066' : '#ffaa00'),
            size: 3 + Math.random() * 4,
            lifetime: 400 + Math.random() * 200, maxLifetime: 600
        });
    }
    // Gold ring ripple at player
    addExplosion(player.x, player.y, 70, '#ffcc00');
    createParticles(player.x, player.y, 18, '#ffdd00', 2, 7);
    _setShake(7, 200);

    // All sentinels: DR buff 10% for 4s
    sentinels.forEach(s => {
        s.sentinelParryBuff = true;
        s.sentinelParryBuffEnd = now + 4000;
    });
    (window._yuushaSquad || []).forEach(s => {
        s.sentinelParryBuff = true;
        s.sentinelParryBuffEnd = now + 4000;
    });
}

// Detects the false→true transition per skill cooldown / charge meter and
// fires a single sfx chime. Trackers are seeded in startGame() so the
// initial ready state doesn't chime on frame 1.
function _updateSkillReadySfx(now) {
    if (!window.AudioMgr) return;
    const r = window._sfxReady;
    if (!r) return;
    const check = (key, isReady) => {
        const slot = key === 'Shift' ? 'SH' : key === 'Laser' ? 'SPC' : key;
        if (isReady && !r[key] && !window._tutorialLocked?.(slot)) {
            if (window._tutorialActive) window.AudioMgr.playTutorialSfx('tut-skill-ready');
            else window.AudioMgr.playSfx('skill-ready');
        }
        r[key] = isReady;
    };
    // Charged skills use activation timestamp + fixed cooldown constants.
    // Shift uses the tiered cooldown selected in cancelSkillShift.
    check('A',     now - lastSkillA     >= _skillACooldown());
    check('S',     now - lastSkillS     >= skillSCooldown);
    check('D',     now - lastSkillD     >= skillDCooldown);
    check('F',     now - lastSkillF     >= skillFCooldown);
    check('Shift', now - lastSkillShift >= skillShiftCooldown);
    check('Laser', now >= laserCooldownEnd);

    const u = window._sfxUnlocked;
    if (u) {
        const primevalFull = (typeof primevalEnergy !== 'undefined') && primevalEnergy >= 100;
        const teslaFull    = (typeof skillGCharge    !== 'undefined') && skillGCharge    >= 100;
        if (primevalFull && !u.primeval) window.AudioMgr.playSfx('skill-unlocked');
        if (teslaFull && !u.tesla && !window._tutorialLocked?.('G')) window.AudioMgr.playSfx('skill-unlocked');
        u.primeval = primevalFull;
        u.tesla    = teslaFull;
    }
}

// Spatial grid for the bullet<->enemy collision broad-phase in update()
// below. `enemies` holds both real enemies AND enemy bullets (anything
// with type.startsWith('enemy_bullet')), so in dense waves the old
// for-each-bullet -> for-each-enemy nested loop was O(bullets * enemies)
// every frame — the classic bullet-hell bottleneck, worst on mobile.
// Rebuilt fresh every frame (enemies move every frame, so a persistent
// structure would need per-frame maintenance anyway); each bullet then
// only checks entities in its own + 8 neighboring cells instead of the
// whole array. Cell size must be >= the largest possible (enemy radius +
// bullet size) pair or a 3x3 neighborhood could miss a real collision —
// Dargruel's spawn size can reach 300 (radius 150), so 220 leaves a
// comfortable margin over any bullet size in the game.
const _COLLISION_CELL = 220;
// Reused every frame instead of allocated fresh — on-device profiling
// (F3 panel's [PROF] readout) showed update() alone costing 100+ms even
// with a near-empty scene (2 enemies, 37 bullets), pointing at GC
// pressure from per-frame garbage rather than algorithmic cost. A fresh
// Map + a fresh array per occupied cell, discarded every single frame
// forever regardless of scene complexity, was exactly that kind of
// always-on allocation source.
const _enemyGridMap = new Map();
const _enemyGridBucketPool = [];
// Also reused every frame (was a fresh `[]` per update() call before).
const _gridCandidates = [];
// Signed cell coordinates share an exact numeric key within the safe integer range.
function _enemyGridKey(x, y) {
    const sx = x < 0 ? -x * 2 - 1 : x * 2;
    const sy = y < 0 ? -y * 2 - 1 : y * 2;
    const sum = sx + sy;
    return sum <= 67108863 ? sum * (sum + 1) / 2 + sy : x + ',' + y;
}
function _buildEnemyGrid() {
    _enemyGridMap.clear();
    let _bucketsUsed = 0;
    for (const enemy of enemies) {
        const key = _enemyGridKey(Math.floor(enemy.x / _COLLISION_CELL), Math.floor(enemy.y / _COLLISION_CELL));
        let bucket = _enemyGridMap.get(key);
        if (!bucket) {
            bucket = _enemyGridBucketPool[_bucketsUsed];
            if (!bucket) { bucket = []; _enemyGridBucketPool[_bucketsUsed] = bucket; }
            bucket.length = 0;
            _bucketsUsed++;
            _enemyGridMap.set(key, bucket);
        }
        bucket.push(enemy);
    }
    return _enemyGridMap;
}
// Writes candidates into `out` (caller-owned scratch array, reused across
// bullets so this doesn't allocate a new array per bullet per frame).
function _queryEnemyGrid(grid, x, y, out) {
    out.length = 0;
    const cx = Math.floor(x / _COLLISION_CELL);
    const cy = Math.floor(y / _COLLISION_CELL);
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            const bucket = grid.get(_enemyGridKey(cx + dx, cy + dy));
            if (bucket) for (const e of bucket) out.push(e);
        }
    }
    return out;
}

function _activateOverloadLaser(currentTime) {
    if (window._tutorialActive) window._tutorialChargeFired?.();
    charging = false;
    laserActive = true; laserStartTime = currentTime;
    lastLaserTick = 0;
    playerClones = [];
    const cloneSpacing = 150;
    for (let i = -2; i <= 2; i++) {
        if (i === 0) continue;
        playerClones.push({ xOffset: i * cloneSpacing });
    }
    if (_hasBuff('guong_laze')) {
        window._mirrorLaserEntities = [
            { y: 0, vy: 5, side: 'left' },
            { y: canvas.height, vy: -5, side: 'right' }
        ];
    }
    if (window.AudioMgr) { window.AudioMgr.stopCharging(); window.AudioMgr.startLaser(); }
}

// Ends the run and opens the Voyage Recap with the gameover voice. Death
// passes quit = false; the pause screen's Main Menu passes true, which marks
// the recap as a quit.
function _endRun(quit) {
    if (quit && window._tutorialActive) {
        if (typeof window._tutorialAbort === 'function') window._tutorialAbort();
        if (typeof window._goToMenuImmediate === 'function') window._goToMenuImmediate();
        window.AudioMgr?.playTutorialSfx('tut-exit');
        return;
    }
    if (window.Zenith) window.Zenith.reset();
    _ammitReset();
    _resetMarchosiasEffects();
    if (typeof _runFxPoolResets === 'function') _runFxPoolResets();
    if (typeof _muiReset === 'function') _muiReset();
    if (typeof _thinMReset === 'function') _thinMReset();
    gameState = "gameover";
    if (window._timelineDistortion && window._timelineDistortion.id !== 'stack_overflow') _clearTimelineDistortion();
    _gameOverPlayTime = performance.now() - gameStartTime;
    if (quit) {
        window._matchStats.quit = true;
        // Leaving mid sigil pick skips _completeSigilPicker, the only place
        // that hides its overlay.
        window._sigilPicker = null;
        const sov = document.getElementById('sigil-pick-overlay');
        if (sov) sov.style.display = 'none';
        // Leaving mid Kanade cutscene skips its teardown, so the freeze she
        // put on the stage is undone here.
        if (window._kanadeCutscene) {
            window._kanadeCutscene = null;
            window._kanadeSnapAlpha = 1;
            if (window._pixiApp && window._pixiApp.stage) window._pixiApp.stage.alpha = 1;
            if (window.AudioMgr && window.AudioMgr.stopCutsceneAmbience) window.AudioMgr.stopCutsceneAmbience();
        }
        const po = document.getElementById('pause-overlay');
        if (po) po.style.display = 'none';
        gamePaused = false;
        window._bgPaused = false;
        lastTimeStamp = _realNow();
    }
    if (typeof window._openVoyageRecap === 'function') window._openVoyageRecap();
    window._lowHpActive = false;
    // The run can end mid any sustained loop (engine, a skill charge, Maou
    // Haki, Egregor's crawl, the low-hp heartbeat...), so every one of them
    // stops here and only the gameover voice is left playing.
    if (window.AudioMgr) {
        // Kanade's time stop gates every sfx; lift it (without restarting
        // the frozen loops) so the gameover voice is heard.
        if (window.AudioMgr.setTimeFrozen) window.AudioMgr.setTimeFrozen(false, false);
        window.AudioMgr.stopAmbient();
        window.AudioMgr.stopEngine();
        window.AudioMgr.stopLaser();
        window.AudioMgr.stopCharging();
        window.AudioMgr.stopSkillDCharge();
        window.AudioMgr.stopSkillFCharge();
        window.AudioMgr.stopSkillFFire();
        window.AudioMgr.stopDeathStar();
        window.AudioMgr.stopMaouHaki();
        window.AudioMgr.stopLowHp();
        window.AudioMgr.stopNullSlashWindup();
        window.AudioMgr.stopEgregorCrawl();
        window.AudioMgr.stopPhotokrystosIdle();
        window.AudioMgr.stopSkillGLoop();
        window.AudioMgr.stopAquariusIdle();
        window.AudioMgr.exitGoliathTransformDuck();
        window.AudioMgr.exitTimeDomain();
        if (typeof _thaelisAudioReset === 'function') _thaelisAudioReset();
        window.AudioMgr.stopBgm();
        window._gameoverVoice = window.AudioMgr.playSfx('gameover');
    }
}

const _updateProfileScratch = [], _updateProfileScratch2 = [], _updateProfileScratch3 = [];
const _updateAllyScratch = [];
function update(rawDeltaTime) {
    if (gameState !== "playing" || gamePaused) return;
    const currentTime = performance.now();

    // GOLIATH True Form — lưới an toàn tổng quát (NEW): quét TRƯỚC MỌI xử lý
    // khác trong frame (kể cả bossShockwaves/BTM) để bắt hp<=0 và ghim ngay
    // — phòng bất kỳ đường bypass dealDamage() nào khác chưa lần ra hết. Nếu
    // sequence đã đang chạy (core/crumble) mà hp lỡ bị 1 chỗ nào đó kéo
    // xuống 0 sớm, ghim lại về 1 luôn (trừ phi enemy._btmKilled — cờ đó
    // nghĩa là BTM CỐ Ý kết liễu, không phải lỗi kéo hp xuống ngoài ý muốn).
    for (let _gi = 0; _gi < enemies.length; _gi++) {
        const _g = enemies[_gi];
        if (_g.type !== 'goliath' || _g.phase !== 'true_form') continue;
        if (!_g._deathPhase && _g.hp <= 0) {
            _goliathBeginDeath(_g);
        } else if ((_g._deathPhase === 'core' || _g._deathPhase === 'crumble') && _g.hp <= 0) {
            _g.hp = 1;
        }
    }
    // Fine-grained section timing for the still-unexplained slowdown (now
    // confirmed present in PC mode on the same iPhone too, not mobile-
    // specific) — cheap (a few performance.now() reads), always collected,
    // only logged via console.warn (which the F3 panel already surfaces
    // on-screen) when this frame's update() is actually slow. Pinpoints
    // which section — the audit of update()'s own body plus dealDamage/
    // createParticles/fireAutoShot found nothing that scales with the
    // current tiny enemy/bullet counts, so the cost must be hiding in one
    // of these calls specifically.
    const _profChk = _updateProfileScratch;
    _profChk.length = 1; _profChk[0] = performance.now();
    _updateSkillReadySfx(currentTime);

    // Recomputed every frame (not just at wave transitions) so Goliath's
    // on-hit weaken decays smoothly 1.5s after the last hit instead of
    // only updating on the next wave boundary.
    player.atk = PLAYER_BASE_ATK * _playerAtkWaveMult(_waveNumber) * _sigilAtkMult() * _playerAtkDebuffMult() * _playerAtkBuffMult();

    // Mobile: pin player.y to boundaryY every frame, triệt để fix position
    if (typeof _platform !== 'undefined' && _platform === 'mobile') {
        player.y = boundaryY - 18;
    }

    // KIỂM TRA LÃNH ĐỊA THỜI GIAN: Tự hủy sau 8 giây
    if (skillShiftActive && currentTime - skillShiftChargeStart >= skillShiftMaxHold) {
        cancelSkillShift();
    }

    // THUẬT TOÁN BẺ CONG THỜI GIAN: Giảm 85% tốc độ mô phỏng
    // slowing deltaTime here auto-slows everything that uses it, no per-entity guards needed
    const timeScale = skillShiftActive ? 0.15 : 1.0;
    const deltaTime = rawDeltaTime * timeScale; // Bẻ cong deltaTime vật lý
    const dt = deltaTime / 16.67;
    // hostile updates use these, so the player keeps full speed while the world is held back
    const foeMs = deltaTime * _sagFoeScale(), foeDt = foeMs / 16.67;

    if (typeof _advanceVfxClock === 'function') _advanceVfxClock(deltaTime);
    _marchBeginFrame(deltaTime);
    _leoBeginFrame(deltaTime, currentTime);
    if (typeof _dauBeginFrame === 'function') _dauBeginFrame(deltaTime, currentTime);
    if (typeof _muiBeginFrame === 'function') _muiBeginFrame(deltaTime, currentTime);
    _capricornBeginFrame(deltaTime);
    _tyBeginFrame(deltaTime);

    // Tích lũy thời gian game thực tế (dùng cho HUD timer và spawn rate)
    if (window._runGameMode !== 'showdown') gameElapsedTime += deltaTime;
    _ammitTickWorld(deltaTime);

    // Bẻ cong (kéo dài) các Timer hồi chiêu của phe người chơi và Enemy Spawn
    if (skillShiftActive) {
        // push timestamps forward so player cooldowns tick at real speed, not slowed speed
        let delay = rawDeltaTime * 0.85;
        lastAutoFire += delay;
        if (charging) chargeStartTime += delay;
        if (laserActive) {
            laserStartTime += delay;
            lastLaserTick += delay;
        }
        lastSkillA += delay;
        lastSkillS += delay;
        lastSkillD += delay;
        lastSkillF += delay;
        finalDefense.playerCooldownEnd += delay;
        finalDefense.boundaryCooldownEnd += delay;
        lastEnemySpawn += delay;
    }

    _updateTimelineDistortion(deltaTime, currentTime);
    const _tdBulletSpeed = window._spacetimeFlowActive ? TD_FLOW_ENEMY_BULLET : 1;

    // recalc every frame bc enemies spawn and die constantly
    // Counted in one pass, without building a filtered array every frame.
    let _gfjBodies = 0, _gfjBoss = false;
    for (let _gi = 0; _gi < enemies.length; _gi++) {
        const t = enemies[_gi].type;
        if (t === 'dargruel' || t === 'thaelis' || t === 'raphael' || t === 'marchosias' || t === 'veilshroud' || t === 'egregor' || t === 'ammit' || t === 'leviathan' || t === 'goliath') { _gfjBoss = true; break; }
        if (!t.startsWith('enemy_bullet') && t !== 'abyssal_chain') _gfjBodies++;
    }
    gloryForJusticeActive = _gfjBodies > 4 || _gfjBoss || skillGActive ||
        (typeof spirits !== 'undefined' && spirits.some(s => s.isPhotokrystos && !s._done));

    // Accurate Parry expiry
    if (accurateParryActive && performance.now() >= accurateParryEndTime) {
        accurateParryActive = false;
    }

    // Low-HP heartbeat: lives can change from several places (loseLife,
    // Scorpio sigil +5, score-milestone +1), so rather than hooking every
    // call site this just watches for the lives<5 threshold crossing each
    // frame — same threshold the HUD's blinking heart / red vignette pulse
    // already use.
    // A finished duel (defeat, victory or its result screen) never keeps the heartbeat going.
    const _duelOver = window._runGameMode === 'showdown' && window._duelSession &&
        (!window._duelSession.active || window._duelSession.state === 'result' ||
         window._duelSession.state === 'victory_burst' || window._duelSession.state === 'defeat_burst');
    const _lowHpNow = gameState === "playing" && lives > 0 && lives < 5 && !_duelOver;
    if (_lowHpNow !== window._lowHpActive) {
        window._lowHpActive = _lowHpNow;
        if (window.AudioMgr) {
            if (_lowHpNow) window.AudioMgr.startLowHp();
            else window.AudioMgr.stopLowHp();
        }
    } else if (_lowHpNow && window.AudioMgr && window.AudioMgr.lowHpNeedsRestart && window.AudioMgr.lowHpNeedsRestart()) {
        // the heartbeat flag is already set but the loop died (pause, time stop), so bring it back
        window.AudioMgr.startLowHp();
    }

    // Egregor crawl texture is started per-frame from updateEgregor while one
    // is alive; this just catches the falling edge (death/despawn) to stop it.
    const _egregorPresent = enemies.some(e => e.type === 'egregor');
    if (_egregorPresent !== window._egregorCrawlActive) {
        window._egregorCrawlActive = _egregorPresent;
        if (!_egregorPresent && window.AudioMgr) window.AudioMgr.stopEgregorCrawl();
    }

    bossShockwaves.forEach(wave => {
        if (!wave.active) return;
        wave.radius += wave.speed * foeDt;

        if (wave._isBTMWave) {
            // BTM final shockwave: 10 + 99% MaxHP, bypasses ALL shields/Iron Body
            for (let i = enemies.length - 1; i >= 0; i--) {
                const e = enemies[i];
                if (wave._hitEnemies.has(e)) continue;
                if (e.type === 'veilshroud_echo') continue; // untargetable
                if (e.inCoronation) continue;              // untargetable during coronation
                // GOLIATH đang chạy chuỗi hiệu ứng chết (hp đã bị ghim = 1) —
                // BTM né hẳn dealDamage() nên không tự biết luật này, phải tự
                // chặn ở đây, y hệt guard `if (enemy._deathPhase) return;`
                // trong dealDamage. Không thì sóng quét qua giữa lúc đang
                // chạy sequence sẽ trừ thẳng hp xuống 0 (thay vì giữ 1),
                // phá vỡ hiệu ứng đang chạy dở.
                if (e.type === 'goliath' && e._deathPhase) continue;
                // Both of Goliath's absolute Iron Body windows are "no
                // exception can pierce it" (the initial 4s post-transform
                // window and Unbroken Will's own 4s invuln), so BTM's own
                // bypass-everything hit has to respect them too, same as
                // dealDamage's _transformIronBodyEnd check (entities/core.js)
                // already does for every other damage source. This used to
                // only check _unbrokenWillInvulnEnd, letting BTM occasionally
                // land on Goliath during the first 4s after transforming if
                // the finale's ~37s cycle happened to line up with it.
                if (e.type === 'goliath' && (
                    (e._transformIronBodyEnd && performance.now() < e._transformIronBodyEnd)
                    || (e._unbrokenWillInvulnEnd && performance.now() < e._unbrokenWillInvulnEnd)
                )) {
                    createParticles(e.x, e.y, 6, '#f59e0b', 2, 7);
                    continue;
                }
                const d = Math.hypot(e.x - wave.x, e.y - wave.y);
                if (d < wave.radius + 20) {
                    wave._hitEnemies.add(e);
                    if (e.type.startsWith('enemy_bullet') && e.type !== 'abyssal_chain') {
                        e.hp = 0; // clear bullets
                    } else if (e.type !== 'abyssal_chain') {
                        // Bypass everything: shields, DR, Iron Body, Absolute Shield
                        const maxHp = e.maxHp || e.hp;
                        const rawDmg = Math.ceil(((wave._damage || 10) + maxHp * (wave._percentDamage || 0.99)) * _tyDamageMult());
                        // Goliath True Form: this raw hp subtraction skips dealDamage
                        // entirely, so it goes through the shared lethal path
                        // directly - Unbroken Will, the 1 HP floor and the death
                        // sequence all live in there, and BTM must not be able to
                        // bypass any of them.
                        const _isGoliathTF = e.type === 'goliath' && e.phase === 'true_form';
                        if (_isGoliathTF && typeof _goliathApplyTrueFormDamage === 'function') {
                            _goliathApplyTrueFormDamage(e, rawDmg);
                        } else if (e.type === 'ammit') {
                            dealDamage(e, { damage: rawDmg, isTrueDamage: true, _noBase60: true, _statSrc: 'Skill S: Back to Motherland' });
                        } else {
                            e.hp = Math.max(0, e.hp - rawDmg);
                        }
                        _recordStat('allyDamage', 'Skill S: Back to Motherland', rawDmg);
                        e.shield = 0;
                        e.absoluteShield = false;
                        e.raphaelInvulnerable = false;
                        e.afoShieldActive = false; // AFO shield also bypassed
                        // GOLIATH True Form: BTM cố tình xuyên thủng MỌI thứ bằng
                        // cách chỉnh thẳng e.hp ở đây, hoàn toàn KHÔNG đi qua
                        // dealDamage() — nên phải tự ghim death-phase ngay tại
                        // chỗ này luôn, không thì chuỗi hiệu ứng chết (sống
                        // trong dealDamage) sẽ không bao giờ được kích hoạt.
                        if (e.hp <= 0 && !_isGoliathTF) { e._markedForDeath = true; e._btmKilled = true; }
                        // Leviathan: Phōtokrystos BTM wave bypasses dealDamage → trigger last rites
                        if (e.type === 'leviathan' && e.hp <= 0 && !e._deathLaserSpawned) {
                            dealDamage(e, { damage: 0, percentDamage: 0 });
                        }
                        createParticles(e.x, e.y, 6, '#00ffaa', 1, 4);
                    }
                }
            }
            if (wave.radius >= wave.maxRadius) wave.active = false;
            return;
        }

        // Unbroken Will release wave: same speed and reach as Maou Haki and
        // sweeps the player's and the spirit's bullets inside it. It never
        // costs the player a life, but every Sentinel it reaches takes half
        // of its own Max HP as true damage (plus Goliath's Sentinel bonus),
        // and the Vanguard AoE dampening doesn't shave it, so surviving his
        // death really costs the player's side something.
        if (wave._isUnbrokenWave) {
            for (let i = bullets.length - 1; i >= 0; i--) {
                const d = Math.hypot(bullets[i].x - wave.x, bullets[i].y - wave.y);
                if (d < wave.radius + 20 && _isOrdinaryShot(bullets[i])) {
                    createParticles(bullets[i].x, bullets[i].y, 3, '#fb923c', 1, 3);
                    bullets.splice(i, 1);
                }
            }
            for (let i = spiritBullets.length - 1; i >= 0; i--) {
                if (spiritBullets[i].isPhoto) continue;
                const d = Math.hypot(spiritBullets[i].x - wave.x, spiritBullets[i].y - wave.y);
                if (d < wave.radius + 20 && _isOrdinaryShot(spiritBullets[i])) {
                    createParticles(spiritBullets[i].x, spiritBullets[i].y, 3, '#fb923c', 1, 3);
                    spiritBullets.splice(i, 1);
                }
            }
            if (!wave._id) wave._id = 'unbrokenwave_' + performance.now().toFixed(0);
            sentinels.forEach(sentinel => {
                if (!wave.hitSentinels.has(sentinel)) {
                    const d = Math.hypot(sentinel.x - wave.x, sentinel.y - wave.y);
                    if (d <= wave.radius) {
                        dealDamage(sentinel, { damage: 0, percentDamage: 0.50, isTrueDamage: true, _noAoeDamp: true, _vanguardTag: wave._id, _attackerType: 'goliath' });
                        wave.hitSentinels.add(sentinel);
                        addExplosion(sentinel.x, sentinel.y, 40, '#f97316');
                    }
                }
            });
            if (wave.radius >= wave.maxRadius) wave.active = false;
            return;
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
            let d = Math.hypot(bullets[i].x - wave.x, bullets[i].y - wave.y);
            if (d < wave.radius + 20 && _isOrdinaryShot(bullets[i]) && !_capBlocksSource(wave, bullets[i], 'area')) {
                createParticles(bullets[i].x, bullets[i].y, 3, 'purple', 1, 3);
                bullets.splice(i, 1);
            }
        }
        for (let i = spiritBullets.length - 1; i >= 0; i--) {
            if (spiritBullets[i].isPhoto) continue; // Phōtokrystos bullets immune to Maou Haki
            let d = Math.hypot(spiritBullets[i].x - wave.x, spiritBullets[i].y - wave.y);
            if (d < wave.radius + 20 && _isOrdinaryShot(spiritBullets[i]) && !_capBlocksSource(wave, spiritBullets[i], 'area')) {
                createParticles(spiritBullets[i].x, spiritBullets[i].y, 3, 'purple', 1, 3);
                spiritBullets.splice(i, 1);
            }
        }
        // photoBrangs are immune to Maou Haki (like bladeArcProjectiles).
        // Sol Arrow (window._solArrows) and Shadow Twin orbs (window._shadowOrbs) live in
        // their own arrays and are never touched by this loop — also immune.

        if (!wave._id) wave._id = 'shockwave_' + performance.now().toFixed(0);
        sentinels.forEach(sentinel => {
            if (!wave.hitSentinels.has(sentinel)) {
                let d = Math.hypot(sentinel.x - wave.x, sentinel.y - wave.y);
                if (d <= wave.radius && !_capBlocksSource(wave, sentinel, 'area')) {
                    dealDamage(sentinel, { damage: wave._dmg, _vanguardTag: wave._id, _attackerType: wave._ownerType, _capSource: wave, _capKind: 'area' });
                    wave.hitSentinels.add(sentinel);
                    addExplosion(sentinel.x, sentinel.y, 40, 'purple');
                }
            }
        });

        if (wave.radius >= wave.maxRadius) {
            if (!wave._lingerUntil) wave._lingerUntil = performance.now() + 500;
            if (performance.now() >= wave._lingerUntil) {
                wave.active = false;
            }
        }
    });
    if (bossShockwaves.length) bossShockwaves = bossShockwaves.filter(w => w.active);
    // Maou Haki dùng chung 1 audio element cho MỌI nguồn (Dargruel thật +
    // Joker copy của Goliath) — chỉ dừng khi KHÔNG còn sóng xung nào đang
    // chạy, tránh trường hợp 2 sóng chồng nhau mà sóng xong trước lỡ tắt
    // tiếng của sóng còn lại vẫn đang lan ra.
    if (bossShockwaves.length === 0 && window.AudioMgr) window.AudioMgr.stopMaouHaki();

    raphaelLasers.forEach(laser => {
        if (!laser.fired) {
            if (laser.owner && laser.owner._thanMenhFrozen) return; // telegraph holds while Raphael is stone
            laser.delay -= foeMs;
            if (laser.delay <= 0) {
                laser.fired = true;
                laser.duration = 200;
                _setShake(8, 200);
                if (window.AudioMgr) window.AudioMgr.playSfxAt('laser-fire', laser.start.x, laser.start.y);

                if (distToSegment(player, laser.start, laser.end) < player.hitRadius + 15) {
                    // Feed the squad the same snapshotted atk-based payload real
                    // Sentinels take (docs/combat-scaling-rebalance.md Part 2),
                    // not a fraction of each member's own maxHp.
                    if (!_yuushaPierceRedirect(laser.atk || 0, false, laser)) playerTakesHit(laser);
                }

                if (!laser._id) laser._id = 'raphael_laser_' + performance.now().toFixed(0);
                sentinels.forEach(s => {
                    if (distToSegment(s, laser.start, laser.end) < s.size + 15 && !_capBlocksSource(laser, s)) {
                        dealDamage(s, { damage: laser.atk, _vanguardTag: laser._id, _noHitSfx: true, _attackerType: 'raphael', _capSource: laser });
                        addExplosion(s.x, s.y, 20, 'red');
                    }
                });
            }
        } else {
            laser.duration -= deltaTime; // Laze mờ đi cũng chậm lại
        }
    });
    if (raphaelLasers.length) raphaelLasers = raphaelLasers.filter(l => !l.fired || l.duration > 0);

    if (skillGActive && gameElapsedTime > skillGEndTime) {
        endSkillG();
    }
    if (skillGActive) {
        if (skillGBorderOpacity < 0.5) {
            skillGBorderOpacity = Math.min(0.5, skillGBorderOpacity + 0.01 * dt);
        }
    } else {
        if (skillGBorderOpacity > 0) {
            skillGBorderOpacity = Math.max(0, skillGBorderOpacity - 0.01 * dt);
        }
    }

    if (currentTime > finalDefense.playerCooldownEnd) {
        if (!finalDefense.playerShield) finalDefense.playerShield = true;
    }
    if (currentTime > finalDefense.boundaryCooldownEnd) {
        if (!finalDefense.boundaryShield) finalDefense.boundaryShield = true;
    }

    // Silence/Root expiry
    if (player._silenced && currentTime >= player._silenceEnd) {
        player._silenced = false;
        player._rooted = false;
        player._silenceEnd = 0;
    }

    // Null Slash slow expiry
    if (player._nullSlashSlowed && currentTime >= player._nullSlashSlowEnd) {
        player._nullSlashSlowed = false;
    }
    const _nullSlashSpeedMult = (player._nullSlashSlowed) ? 0.50 : 1.0;
    // Leviathan's death laser: 30% slow while on the beam and for 1s after,
    // one flat multiplier that never stacks with itself. The same window also
    // silences and cuts player ATK 20% (see _playerAtkDebuffMult).
    const _levLaserSlowMult = (player._levLaserSlowEnd && currentTime < player._levLaserSlowEnd) ? 0.70 : 1.0;

    // Raphael's Wisdom Orb: 50% slow for 1s on a direct hit, 25% continuous
    // while standing in a scorched-ground zone the orb left behind
    if (player._wisdomOrbSlowed && currentTime >= player._wisdomOrbSlowEnd) {
        player._wisdomOrbSlowed = false;
    }
    let _wisdomOrbSpeedMult = (player._wisdomOrbSlowed) ? 0.50 : 1.0;
    if (player._inWisdomZone) _wisdomOrbSpeedMult *= 0.75;

    // Dimension Break zone: 20% slow when player stands on the lingering rift arc
    if (window._egregorDeathBursts && window._egregorDeathBursts.length) {
        window._egregorDeathBursts = window._egregorDeathBursts.filter(b => currentTime - b.spawnAt < b.duration);
    }
    if (window._levDeathBursts && window._levDeathBursts.length) {
        window._levDeathBursts = window._levDeathBursts.filter(b => currentTime - b.spawnAt < b.duration);
    }
    if (window._levShieldBreaks && window._levShieldBreaks.length) {
        window._levShieldBreaks = window._levShieldBreaks.filter(b => currentTime - b.spawnAt < b.duration);
    }
    if (window._levShieldRipples && window._levShieldRipples.length) {
        window._levShieldRipples = window._levShieldRipples.filter(rp => currentTime - rp.spawnAt < rp.duration);
    }
    if (window._parryBursts && window._parryBursts.length) {
        window._parryBursts = window._parryBursts.filter(pb => currentTime - pb.spawnAt < pb.duration);
    }
    if (window._teleportBursts && window._teleportBursts.length) {
        window._teleportBursts = window._teleportBursts.filter(tb => currentTime - tb.spawnAt < tb.duration);
    }
    if (window._domainCloseBursts && window._domainCloseBursts.length) {
        window._domainCloseBursts = window._domainCloseBursts.filter(cb => currentTime - cb.spawnAt < cb.duration);
    }
    if (window._yogBulletClearBursts && window._yogBulletClearBursts.length) {
        window._yogBulletClearBursts = window._yogBulletClearBursts.filter(cb => currentTime - cb.spawnAt < cb.duration);
    }

    let _dimBreakMult = 1.0;
    if (window._dimBreakZones && window._dimBreakZones.length) {
        window._dimBreakZones = window._dimBreakZones.filter(dbz => currentTime < (dbz.fxEnd || dbz.expireAt));
        for (const dbz of window._dimBreakZones) {
            if (currentTime >= dbz.expireAt) continue;
            const _dbDx = player.x - dbz.cx, _dbDy = player.y - dbz.cy;
            const _dbDist = Math.hypot(_dbDx, _dbDy);
            if (Math.abs(_dbDist - dbz.arcR) < 45) {
                let _dbAng = Math.atan2(_dbDy, _dbDx) - dbz.angle;
                while (_dbAng >  Math.PI) _dbAng -= 2 * Math.PI;
                while (_dbAng < -Math.PI) _dbAng += 2 * Math.PI;
                if (Math.abs(_dbAng) <= Math.PI / 2 + 0.15 && !_capBlocksSource(dbz, player, 'debuff')) { _dimBreakMult = 0.80; }
            }
        }
    }

    // Duat sand pits drag at the ship while they last
    if (window._ammitSandPits) {
        for (let i = 0; i < window._ammitSandPits.length; i++) {
            const pit = window._ammitSandPits[i];
            if (_ammitTime - pit.born < pit.life && Math.hypot(player.x - pit.x, player.y - pit.y) < 110) _dimBreakMult = Math.min(_dimBreakMult, AMMIT_TUNE_SAND_SLOW);
        }
    }

    if (typeof _thaelisLaneSlowMult === 'function') _dimBreakMult = Math.min(_dimBreakMult, _thaelisLaneSlowMult());
    if (typeof _marchosiasShockSlowMult === 'function') _dimBreakMult = Math.min(_dimBreakMult, _marchosiasShockSlowMult());
    _dimBreakMult = Math.min(_dimBreakMult, _marchRainSlowMult(deltaTime));
    _updateMarchosiasRain(foeMs);

    const _xBeforeMove = player.x;
    // A phone's play area is narrow enough that full speed crosses most of
    // the screen in one sweep - trimmed a bit so lateral movement feels
    // proportional to the smaller width. PC/tablet unaffected. A landscape
    // phone widens the world by _hudScale, so the ship speeds up by the same
    // ratio and still crosses the screen in the same time.
    const _phoneMoveMult = window._deviceTier === 'phone' ? 0.90 * (window._hudScale || 1) : 1;
    const _muiCCImm = _sagUnionActive() || (typeof _muiPlayerCCImmune === 'function' && _muiPlayerCCImmune());
    if (_muiCCImm) { _dimBreakMult = 1.0; _wisdomOrbSpeedMult = 1.0; player._silenced = false; player._rooted = false; }
    const _muiMoveMult = typeof _muiMoveSpeedMult === 'function' ? _muiMoveSpeedMult() : 1;
    const _effNullSlow = _muiCCImm ? 1.0 : _nullSlashSpeedMult;
    const _effLevSlow = _muiCCImm ? 1.0 : _levLaserSlowMult;
    const _tyMoveMult = window._tyClock < window._tySpeedEnd ? 1.5 : 1;
    const _duelCanMove = window._runGameMode !== 'showdown' || (window._duelSession && window._duelSession.state === 'playing' && !window._duelSession.shiftActive);
    if (_duelCanMove && keys.left && player.x > player.width / 2 && !player._rooted) player.x -= player.speed * _tyMoveMult * _muiMoveMult * _phoneMoveMult * _effNullSlow * _effLevSlow * _dimBreakMult * _wisdomOrbSpeedMult * dt;
    if (_duelCanMove && keys.right && player.x < canvas.width - player.width / 2 && !player._rooted) player.x += player.speed * _tyMoveMult * _muiMoveMult * _phoneMoveMult * _effNullSlow * _effLevSlow * _dimBreakMult * _wisdomOrbSpeedMult * dt;

    // Uriel's Holy Sword aims at the player's position ~100ms ago instead of
    // the live position, so it can't be launched dead-on-arrival - keep a
    // short ring buffer of recent positions.
    player._posHistory = player._posHistory || [];
    player._posHistory.push({ t: currentTime, x: player.x, y: player.y });
    while (player._posHistory.length && currentTime - player._posHistory[0].t > 400) player._posHistory.shift();

    // Cycle of Flow (Pisces, dong_chay_luan_hoi): actual on-screen movement
    // (not just holding a direction key against the boundary) accumulates —
    // once it adds up to a full screen width, -0.5s off every skill
    // cooldown. Tied to canvas.width rather than a flat pixel count so it
    // takes the same amount of real dodging on any device/window size.
    if (_hasBuff('dong_chay_luan_hoi')) {
        window._cofMoveDist = (window._cofMoveDist || 0) + Math.abs(player.x - _xBeforeMove);
        if (window._cofMoveDist >= canvas.width) {
            window._cofMoveDist -= canvas.width;
            const _cofNow = performance.now();
            // docs/combat-scaling-rebalance.md Part 5: same 0.5s reduction,
            // but A/S/Laser now share the same rolling 2s-per-real-second
            // budget as the kill-based reduction above (entities/core.js),
            // so movement and rapid kills together still can't reset a
            // skill faster than that combined cap. D and F stay unchanged.
            const _grantA = _goliathDrawBucket(window, '_pofCdTokensA', '_pofCdAtA', 2000, 1000, 500);
            const _grantS = _goliathDrawBucket(window, '_pofCdTokensS', '_pofCdAtS', 2000, 1000, 500);
            const _grantLaser = _goliathDrawBucket(window, '_pofCdTokensLaser', '_pofCdAtLaser', 2000, 1000, 500);
            if (_grantA > 0 && _cofNow - lastSkillA < _skillACooldown()) _markCdGlow('A', _cofNow, Math.min(_grantA, _skillACooldown() - (_cofNow - lastSkillA)));
            if (_grantS > 0 && _cofNow - lastSkillS < skillSCooldown) _markCdGlow('S', _cofNow, Math.min(_grantS, skillSCooldown - (_cofNow - lastSkillS)));
            if (_grantLaser > 0 && laserCooldownEnd > _cofNow) _markCdGlow('SPC', _cofNow, Math.min(_grantLaser, laserCooldownEnd - _cofNow));
            if (_cofNow - lastSkillD < skillDCooldown) _markCdGlow('D', _cofNow, Math.min(500, skillDCooldown - (_cofNow - lastSkillD)));
            if (_cofNow - lastSkillF < skillFCooldown) _markCdGlow('F', _cofNow, Math.min(500, skillFCooldown - (_cofNow - lastSkillF)));
            if (_cofNow - lastSkillShift < skillShiftCooldown) _markCdGlow('SH', _cofNow, Math.min(500, skillShiftCooldown - (_cofNow - lastSkillShift)));
            lastSkillA = Math.min(_cofNow, lastSkillA - _grantA);
            lastSkillS = Math.min(_cofNow, lastSkillS - _grantS);
            lastSkillD = Math.min(_cofNow, lastSkillD - 500);
            lastSkillF = Math.min(_cofNow, lastSkillF - 500);
            lastSkillShift = Math.min(_cofNow, lastSkillShift - 500);
            // laserCooldownEnd is a "ready when now >= this" end-timestamp,
            // not a "last used" one like the others above — subtracting
            // then clamping to _cofNow would force it fully ready off a
            // single screen-width of movement instead of shaving 0.5s.
            laserCooldownEnd -= _grantLaser;
            _flushPiscesRefund(NaN, NaN);
        }
    }

    // The engine flame shows in every mode, and in the duel only while the fight itself is on screen
    const _flameOn = window._runGameMode !== 'showdown' ||
        (window._duelSession && (window._duelSession.state === 'playing' || window._duelSession.state === 'spell_transition' || window._duelSession.state === 'phase_transition'));
    if (_flameOn && Math.random() < 0.6) {
        particles.push({
            x: player.x - 5.5 + (Math.random() * 2 - 1),
            y: player.y + 26,
            vx: (Math.random() - 0.5) * 0.5,
            vy: 4 + Math.random() * 3,
            lifetime: 100 + Math.random() * 100, maxLifetime: 200,
            size: Math.random() * 2 + 1, color: 'rgba(0, 255, 255, 0.7)'
        });
        particles.push({
            x: player.x + 5.5 + (Math.random() * 2 - 1),
            y: player.y + 26,
            vx: (Math.random() - 0.5) * 0.5,
            vy: 4 + Math.random() * 3,
            lifetime: 100 + Math.random() * 100, maxLifetime: 200,
            size: Math.random() * 2 + 1, color: 'rgba(0, 255, 255, 0.7)'
        });
    }

    if (window._debugNoCooldown) {
        lastSkillA = -Infinity; lastSkillS = -Infinity;
        lastSkillD = -Infinity; lastSkillF = -Infinity;
        lastSkillShift = -Infinity; laserCooldownEnd = 0;
        if (typeof skillGCharge !== 'undefined') skillGCharge = 100;
    }

    // Block auto-fire while silenced
    const muteAutoshot = window._runGameMode === 'showdown'
        ? window._debugSessionActive && window._debugAutoshotOff : window._debugAutoshotOff;
    if (!player._silenced && !muteAutoshot) fireAutoShot();
    _profChk.push(performance.now()); // pre-section (up to & including fireAutoShot)

    if (charging && !laserActive && currentTime - chargeStartTime >= overloadChargeTime && currentTime >= laserCooldownEnd) {
        _activateOverloadLaser(currentTime);
    }

    if (laserActive) {
        if (currentTime - laserStartTime >= laserDuration) {
            laserActive = false; laserCooldownEnd = currentTime + laserCooldownDuration; playerClones = [];
            window._mirrorLaserEntities = null;
            if (window.AudioMgr) window.AudioMgr.stopLaser();
        } else {
            const allLasers = [{ xOffset: 0 }, ...playerClones];

            if (_hasBuff('guong_laze') && window._mirrorLaserEntities) {
                for (const ent of window._mirrorLaserEntities) {
                    ent.y += ent.vy * dt;
                    if (ent.y <= 0) { ent.y = 0; ent.vy = Math.abs(ent.vy); }
                    if (ent.y >= canvas.height) { ent.y = canvas.height; ent.vy = -Math.abs(ent.vy); }
                }
            }

            if (currentTime - lastLaserTick > laserTickInterval) {
                lastLaserTick = currentTime;
                // Mirror Laser: original beam +20% dmg; mirror entity beams
                // inherit 60% of that (docs/combat-scaling-rebalance.md Part 5)
                const _mlBuffed = _hasBuff('guong_laze');
                const _laserDmg = LASER_ATK_RATIO * player.atk * (_mlBuffed ? 1.20 : 1);
                const _laserPct = LASER_MAXHP_RATIO * (_mlBuffed ? 1.20 : 1);
                enemies.forEach(enemy => {
                    if (enemy.type === 'abyssal_chain') return;
                    if (enemy.type === 'veilshroud_echo') return;
                    if (enemy.inCoronation) return;
                    if (enemy._stealthed) return; // Uriel mid-Camouflage: fully invisible and untargetable
                    for (const clone of allLasers) {
                        const laserX = player.x + clone.xOffset;
                        if (enemy.y < player.y && Math.abs(enemy.x - laserX) < 100 / 2) {
                            // Uriel's death barrier occludes the beam like a flashlight hitting a wall.
                            if (typeof _urielBarrierBlocksSegment === 'function' && _urielBarrierBlocksSegment(laserX, player.y, enemy.x, enemy.y)) continue;
                            // Laser vs Mar arc barrier: piercing — 30% body DR, barrier takes +15%, sword 25%
                            if (enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0) {
                                const _lSrc = { damage: _laserDmg, percentDamage: _laserPct, isPiercing: true, _barrierPiercing: true, _statSrc: 'Overload Laser' };
                                // return true means the barrier's own 15% evade proc fired
                                // (a full miss) - dealDamage must not run in that case, or the
                                // laser deals full unreduced body damage right through what's
                                // supposed to be a clean dodge.
                                if (!checkMarchosiasArcBarrier(enemy, _lSrc, enemy.x, enemy.y)) dealDamage(enemy, _lSrc);
                                break;
                            } else if (enemy.type === 'leviathan' && enemy.afoShieldActive) {
                                enemy.afoHitCount = (enemy.afoHitCount || 0) + 1;
                            } else {
                                dealDamage(enemy, { damage: _laserDmg, percentDamage: _laserPct, isPiercing: true, _statSrc: 'Overload Laser' });
                            }
                            break;
                        }
                    }
                });

                if (_mlBuffed && window._mirrorLaserEntities) {
                    const _mlMirrorDmg = _laserDmg * 0.60; // docs/combat-scaling-rebalance.md Part 5
                    const _mlMirrorPct = _laserPct * 0.60;
                    for (const ent of window._mirrorLaserEntities) {
                        enemies.forEach(enemy => {
                            if (enemy.type === 'abyssal_chain') return;
                            if (enemy.type === 'veilshroud_echo') return;
                            if (enemy.inCoronation) return;
                            if (Math.abs(enemy.y - ent.y) < 50) {
                                if (enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0) {
                                    const _mlSrc = { damage: _mlMirrorDmg, percentDamage: _mlMirrorPct, isPiercing: true, _barrierPiercing: true, _statSrc: 'Overload Laser: Mirror' };
                                    if (!checkMarchosiasArcBarrier(enemy, _mlSrc, enemy.x, enemy.y)) dealDamage(enemy, _mlSrc);
                                } else if (enemy.type === 'leviathan' && enemy.afoShieldActive) {
                                    enemy.afoHitCount = (enemy.afoHitCount || 0) + 1;
                                } else {
                                    dealDamage(enemy, { damage: _mlMirrorDmg, percentDamage: _mlMirrorPct, isPiercing: true, _statSrc: 'Overload Laser: Mirror' });
                                }
                            }
                        });
                    }
                }
            }

            const pullRadius = 200, pullStrength = 0.05;
            enemies.forEach(enemy => {
                if (enemy.type.startsWith('enemy_bullet') || enemy.type === 'embryo' || enemy.type === 'abyssal_chain' || enemy.type === 'leviathan' || enemy.type === 'goliath') return;
                if (enemy.type === 'veilshroud_echo') return;
                if (enemy.inCoronation) return;
                const _laserCCImmune = enemy.type === 'egregor' || enemy.type === 'dargruel'
                    || enemy.type === 'uriel' || enemy.type === 'thaelis_cocoon' || enemy.type === 'thaelis_guard'
                    || (enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0)
                    || (enemy.type === 'raphael' && enemy.raphaelInvulnerable)
                    || enemy._urielCCImmune;
                if (_laserCCImmune) return;

                let closestLaserX = player.x + allLasers.reduce((prev, curr) =>
                    Math.abs(enemy.x - (player.x + curr.xOffset)) < Math.abs(enemy.x - (player.x + prev.xOffset)) ? curr : prev, { xOffset: 0 }).xOffset;
                let dist = Math.abs(enemy.x - closestLaserX);
                if (dist < pullRadius && enemy.y < player.y) {
                    enemy.x += (closestLaserX - enemy.x) * pullStrength * dt;
                }
            });
        }
    }
    _profChk.push(performance.now()); // laser section (charge-trigger + active tick + pull)

    for (let i = enemies.length - 1; i >= 0; i--) {
        let enemy = enemies[i];
        if (enemy && enemy._debugStill) { enemy.x = enemy._stillX; enemy.y = enemy._stillY; } // debug console: pinned enemies stay put
        const deltaTime = foeMs, dt = foeDt;
        const capMoveX = enemy.x, capMoveY = enemy.y;
        const _dauPinned = enemy._dauPinEnd > currentTime && typeof _dauPinAllowed === 'function' && _dauPinAllowed(enemy);
        const _dauPinX = enemy.x, _dauPinY = enemy.y;

        // GOLIATH True Form: bắt hp<=0 NGAY ĐẦU vòng lặp, trước MỌI xử lý
        // khác trong frame này — không để bất kỳ đoạn code nào (kể cả những
        // chỗ chưa lường trước) có cơ hội chen ngang xử lý "chết" theo kiểu
        // chung trước khi chuỗi hiệu ứng chết theo pha kịp ghim hp=1. Đây là
        // lớp phòng thủ kép cùng với updateGoliath()'s own check bên dưới.
        if (enemy.type === 'goliath' && enemy.phase === 'true_form' && enemy.hp <= 0 && !enemy._deathPhase) {
            _goliathBeginDeath(enemy);
        }

        // Divine Fate petrification: the enemy's own movement, attacks and
        // casts are skipped. Outside pulls still move it. Goliath's UNIQUE
        // SKILLs (Endless Echo and Joker) are not affected and keep running.
        const _tyBeforeX = enemy.x, _tyBeforeY = enemy.y;
        if (_leoFreezeEnemy(enemy, currentTime, deltaTime)) {
            if (enemy.type === 'goliath') {
                _goliathEchoUpdate(enemy, deltaTime, currentTime);
                _goliathUpdateJoker(enemy, deltaTime, currentTime);
                _goliathSyncSkillGap(enemy, currentTime);
            }
            continue;
        }

        if (enemy.type === 'debug_dummy') {
            // The dummy heals back instead of dying, so a killing blow must not leave it marked for death:
            // the targeting of every skill skips enemies carrying that mark.
            enemy._markedForDeath = false;
            // What the dummy lost this frame feeds its DPS meter, a killing blow counted through the overkill.
            const _dummyPrevHp = enemy._lastHpBeforeFrame, _dummyHpNow = enemy.hp;
            const _dummyBlocks = enemy._isImmune || enemy._ironActive;
            if (enemy.hp <= 0) { enemy.hp = enemy.maxHp; enemy._state = 'idle'; enemy._stateTime = 0; }
            if (_dummyBlocks && enemy._lastHpBeforeFrame !== undefined && enemy.hp < enemy._lastHpBeforeFrame) {
                enemy.hp = enemy._lastHpBeforeFrame;
            }
            if (!_dummyBlocks && _dummyPrevHp !== undefined && _dummyHpNow < _dummyPrevHp) _dummyDpsRecord(enemy, _dummyPrevHp - _dummyHpNow, currentTime);
            enemy._lastHpBeforeFrame = enemy.hp;
            continue;
        }

        if (enemy.type === 'thaelis_cocoon' && enemy.hp > 0) {
            enemy._cocoonTimer -= deltaTime;
            updateThaelisOrdeal(enemy, deltaTime, currentTime);

            // Guard respawns: each dead Guard queued a timer here (see the
            // guard-death handling below) - count them down and spawn a
            // replacement the instant one hits 0, keeping up to
            // THAELIS_COCOON_GUARD_COUNT alive without a fixed schedule.
            if (enemy._cocoonGuardRespawnTimers && enemy._cocoonGuardRespawnTimers.length) {
                for (let ti = enemy._cocoonGuardRespawnTimers.length - 1; ti >= 0; ti--) {
                    const _rt = enemy._cocoonGuardRespawnTimers[ti];
                    _rt.ms -= deltaTime;
                    if (_rt.ms <= 0) {
                        enemy._cocoonGuardRespawnTimers.splice(ti, 1);
                        _spawnThaelisCocoonGuard(enemy, _rt.angle);
                    }
                }
            }

            if (enemy._cocoonTimer <= 0) {
                _reviveThaelis(enemy);
                enemy.hp = 0;
                enemy._cocoonHatched = true;
                _despawnCocoonGuards(enemy);
            }
        }

        // Thaelis Cocoon Guard, killed: counts toward the random kill quota
        // that actually destroys the Cocoon for good (it has no HP of its
        // own - see _spawnThaelisCocoon), then queues a replacement after a
        // short delay. Also banks flat Shield per kill - see _reviveThaelis
        // for where that Shield ends up if the Cocoon survives to revive;
        // it's a reward, not part of the kill-count win condition.
        // a cocoon can be finished off directly (Skill F, Back to Motherland,
        // Danger Not Today) without going through the guard kill quota; its
        // guards have nothing left to protect, so they clear out with it
        if (enemy.type === 'thaelis_guard' && enemy.hp > 0 && enemy._guardCocoon && enemy._guardCocoon.hp <= 0) {
            enemy._guardConsumed = true;
            enemy._noKillReward = true;
            enemy.hp = 0;
        }

        if (enemy.type === 'thaelis_guard' && enemy.hp <= 0 && enemy._guardCocoon && !enemy._guardConsumed) {
            enemy._guardConsumed = true;
            const cocoon = enemy._guardCocoon;
            if (cocoon.hp > 0 && !cocoon._markedForDeath) {
                cocoon._cocoonKillsSoFar++;
                cocoon.shield = (cocoon.shield || 0) + THAELIS_COCOON_GUARD_SHIELD_GRANT;
                if (cocoon._cocoonKillsSoFar >= cocoon._cocoonKillsNeeded) {
                    cocoon.hp = 0;
                    _despawnCocoonGuards(cocoon);
                } else {
                    cocoon._cocoonGuardRespawnTimers = cocoon._cocoonGuardRespawnTimers || [];
                    cocoon._cocoonGuardRespawnTimers.push({ ms: THAELIS_COCOON_GUARD_RESPAWN_MS, angle: enemy._guardAngle });
                }
            }
        }

        if (enemy.type === 'raphael') {
            // docs/combat-scaling-rebalance.md Part 3: lower caster-side rate,
            // capped per-recipient below so a big Raphael can't fully
            // restore a small ally every second.
            let healAmt = enemy.maxHp * 0.04 * (deltaTime / 1000);
            if (enemy._custosExpired) healAmt *= 1.20;
            let shieldAmt = enemy.maxHp * 0.20;
            let tickShieldAmt = enemy.maxHp * 0.02 * (deltaTime / 1000); // 2% caster MaxHP shield/s, capped per-recipient below
            let auraRadius = canvas.width / 2;

            enemies.forEach(ally => {
                if (ally === enemy) {
                    // Raphael tự heal 55% hiệu quả (không heal khi đang chết)
                    if (!ally._markedForDeath && enemy.hp > 0) {
                        const _hpBefore = enemy.hp;
                        enemy.hp = Math.min(enemy.maxHp, enemy.hp + healAmt * 0.55);
                        _goliathTrackResourceGain(enemy, enemy.hp - _hpBefore);
                    }
                    return;
                }
                // Không heal/shield kẻ địch đã chết hoặc đang chết
                if (ally.hp <= 0 || ally._markedForDeath) return;
                // Leviathan đã kích hoạt death laser → không heal/shield
                if (ally.type === 'leviathan' && ally._deathLaserSpawned) return;
                // Void Echo không nhận heal/shield
                if (ally.type === 'veilshroud_echo') return;
                // Thaelis Cocoon: chỉ tự hồi máu của chính nó, không nhận heal/shield từ bên ngoài
                if (ally.type === 'thaelis_cocoon') return;
                let d = Math.hypot(ally.x - enemy.x, ally.y - enemy.y);
                if (d <= auraRadius) {
                    let finalHeal = ally.soulReaver ? healAmt * 0.60 : healAmt;
                    if (ally.levEnvy) finalHeal *= 1.15; // Envy: +15% heal (docs/combat-scaling-rebalance.md Part 3)
                    // docs/combat-scaling-rebalance.md Part 3: capped at 3% of the recipient's own Max HP per second
                    finalHeal = Math.min(finalHeal, 0.03 * ally.maxHp * (deltaTime / 1000));
                    if (ally.type === 'thaelis') {
                        finalHeal *= _thaelisSustainMult(ally); // Penelope's Shroud
                        if (finalHeal > 0 && ally.hp < ally.maxHp) ally._shroudHealAt = performance.now();
                    }
                    if (ally.hp <= 0) return; // cannot heal at 0 HP
                    const veilNormal = ally.type === 'veilshroud' && !ally.inPhantom;
                    // An allied Goliath in True Form routes all external heal/shield
                    // through its own sustain budget (docs/combat-scaling-rebalance.md
                    // Part 4) instead of receiving Raphael's grants directly.
                    const isGoliathTrueForm = ally.type === 'goliath' && ally.phase === 'true_form';
                    if (isGoliathTrueForm) {
                        const granted = _goliathDrawBudget(ally, 'heal', _goliathHealBoost(ally, finalHeal));
                        ally.hp = Math.min(ally.maxHp, ally.hp + granted);
                    } else {
                        const newHp = ally.hp + finalHeal;
                        if (newHp > ally.maxHp) {
                            // Overheal: 50% of excess → shield
                            const overheal = newHp - ally.maxHp;
                            _goliathTrackResourceGain(ally, ally.maxHp - ally.hp);
                            ally.hp = ally.maxHp;
                            let overshield = overheal * 0.25; // docs/combat-scaling-rebalance.md Part 3
                            if (veilNormal) overshield *= 1.20; // Alteration: +20% shield (docs/combat-scaling-rebalance.md Part 3)
                            if (ally.type === 'thaelis') _thaelisOverhealToShield(ally, overheal); // Penelope's Shroud: 55% of the excess instead
                            else _addEnemyShield(ally, overshield);
                        } else {
                            _goliathTrackResourceGain(ally, finalHeal);
                            ally.hp = Math.max(0, newHp);
                            // Alteration: khiên bằng 50% lượng HP thực tế hồi được (docs/combat-scaling-rebalance.md Part 3)
                            if (veilNormal) _addEnemyShield(ally, finalHeal * 0.50);
                        }
                    }
                    if (veilNormal && finalHeal > 0) ally._veilHealDRExpiry = performance.now() + 3000;

                    // docs/combat-scaling-rebalance.md Part 3
                    if (!ally.raphaelShieldReceived) {
                        let finalShield = ally.soulReaver ? shieldAmt * 0.60 : shieldAmt;
                        finalShield = Math.min(finalShield, 0.25 * ally.maxHp);
                        if (veilNormal) finalShield *= 1.20; // Alteration: +20% shield
                        if (isGoliathTrueForm) {
                            _goliathGrantShield(ally, _goliathDrawBudget(ally, 'shield', _goliathHealBoost(ally, finalShield)));
                        } else {
                            _addEnemyShield(ally, finalShield);
                        }
                        ally.raphaelShieldReceived = true;
                    }
                    // caster-side 2%/s, capped at 2% of the recipient's own Max HP per second
                    const tsAmt = Math.min(ally.soulReaver ? tickShieldAmt * 0.60 : tickShieldAmt, 0.02 * ally.maxHp * (deltaTime / 1000));
                    const finalTs = veilNormal ? tsAmt * 1.20 : tsAmt; // Alteration: +20% shield
                    if (isGoliathTrueForm) {
                        _goliathGrantShield(ally, _goliathDrawBudget(ally, 'shield', _goliathHealBoost(ally, finalTs)));
                    } else {
                        _addEnemyShield(ally, finalTs);
                    }
                }
            });


            enemy.shootTimer -= deltaTime;
            if (enemy.shootTimer <= 0) {
                enemy.shootTimer = 5000;
                createRaphaelTelegraph(enemy.x, enemy.y, player, enemy.atk, enemy);
                let availableSents = _shuffleArray(sentinels).slice(0, 3);
                availableSents.forEach(s => createRaphaelTelegraph(enemy.x, enemy.y, s, enemy.atk, enemy));
            }
        }

        let teslaSpeedMultiplier = 1.0;
        let teslaAttackSpeedMultiplier = 1.0;
        let inTeslaAura = false;
        let enemyRadius = enemy.type.startsWith('enemy_bullet') ? enemy.size : enemy.size / 2;

        let raphaelSpeedMultiplier = 1.0;
        const raphaelEnemies = enemies;
        for (let ri = 0; ri < raphaelEnemies.length; ri++) {
            const raphael = raphaelEnemies[ri];
            if (raphael.type === 'raphael') {
                if (Math.hypot(enemy.x - raphael.x, enemy.y - raphael.y) <= canvas.width / 2) {
                    raphaelSpeedMultiplier = 1.05;
                    break;
                }
            }
        }

        let _auraSlowCoils = 0;
        for (const coil of teslaCoils) {
            if (coil.hp <= 0) continue;
            if (enemy.type === 'veilshroud_echo') continue; // echo miễn CC

            const distToCoil = Math.hypot(enemy.x - coil.x, enemy.y - coil.y);

            if (distToCoil < TESLA_AURA_RADIUS + enemyRadius) {
                inTeslaAura = true;
                _auraSlowCoils++;

                if (enemy.type.startsWith('enemy_bullet')) {
                    teslaSpeedMultiplier = 0.50;
                    // One roll per bullet, on first entering any coil's aura.
                    if (!enemy._teslaBulletRolled) {
                        enemy._teslaBulletRolled = true;
                        if (Math.random() < TESLA_AURA_BULLET_VANISH_CHANCE) {
                            createParticles(enemy.x, enemy.y, 5, '#7ff3ff', 1, 5);
                            enemy.hp = 0;
                        }
                    }
                } else if (enemy.type === 'leviathan' && enemy.afoShieldActive) {
                    // Leviathan immune to CC while shield active, no slow, still takes dot
                    teslaSpeedMultiplier = 1.0;
                } else if (enemy.type === 'egregor' || enemy.type === 'dargruel') {
                    // CC immune, no slow
                    teslaSpeedMultiplier = 1.0;
                } else if ((enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0)
                    || (enemy.type === 'raphael' && enemy.raphaelInvulnerable)) {
                    // CC immune, no slow
                    teslaSpeedMultiplier = 1.0;
                } else {
                    teslaSpeedMultiplier = 0.40;
                    if (enemy.type === 'dargruel' || enemy.type === 'thaelis' || enemy.type === 'raphael') {
                        teslaAttackSpeedMultiplier = 2.0;
                    }
                }

                if (enemy.hp <= 0) break;

                // Standing in the aura strips DR and flat DR (applied inside
                // dealDamage while this stamp is live). Refreshed every frame
                // spent inside, so it lapses shortly after leaving. The
                // coil's own damage is the homing bolt volley in skill-g.js.
                enemy._teslaAuraUntil = currentTime + 250;
            }
            if (enemy.hp <= 0) break;
        }
        // Overlapping auras: the first coil's slow is full strength, each
        // extra coil only adds TESLA_OVERLAP_SLOW_EFFECT of its slow.
        if (_auraSlowCoils > 1 && teslaSpeedMultiplier < 1) {
            teslaSpeedMultiplier *= Math.pow(1 - (1 - teslaSpeedMultiplier) * TESLA_OVERLAP_SLOW_EFFECT, _auraSlowCoils - 1);
        }

        // GOLIATH True Form: KHÔNG xử lý chết ở đây — updateGoliath() (chạy
        // sau, xa hơn trong vòng lặp này) cần bắt hp<=0 trước để ghim
        // enemy.hp = 1 và chạy chuỗi hiệu ứng chết theo pha (mắt/bảo thạch
        // nổ -> thân tan rã -> hoá bụi). Nếu để nhánh generic bên dưới xử lý
        // trước, nó splice enemy ngay lập tức — Goliath biến mất trắng trơn,
        // không có hiệu ứng gì, vì updateGoliath() không bao giờ còn được
        // gọi nữa để bắt kịp. Khối check hp<=0 THỨ HAI (xa hơn nữa trong
        // vòng lặp, sau updateGoliath) vẫn xử lý chết thật bình thường khi
        // chuỗi hiệu ứng đã chạy xong và tự đưa hp về 0 thật.
        // hp or maxHp gone NaN/Infinity from any source would leave an
        // enemy that can never die and break every hp-based draw. Roll it
        // back to the last good value and name it once so it can be traced.
        if (Number.isFinite(enemy.hp) && Number.isFinite(enemy.maxHp)) {
            enemy._lastGoodHp = enemy.hp;
            enemy._lastGoodMaxHp = enemy.maxHp;
        } else {
            if (!window._badHpWarned) {
                window._badHpWarned = true;
                console.warn('[enemy] non-finite hp repaired on ' + enemy.type + ' (hp ' + enemy.hp + ', maxHp ' + enemy.maxHp + ')');
            }
            enemy.maxHp = Number.isFinite(enemy.maxHp) ? enemy.maxHp : (enemy._lastGoodMaxHp || 1);
            enemy.hp = Number.isFinite(enemy.hp) ? enemy.hp : (enemy._lastGoodHp !== undefined ? enemy._lastGoodHp : enemy.maxHp);
        }

        // a Uriel that has dodged everything for 90s just dies, so one lucky
        // survivor can't hang over the run for wave after wave. Counted in
        // game time, and checked here rather than in updateUriel so it goes
        // through Uriel's own death handling below (barrier, buff strip).
        if (enemy.type === 'uriel') {
            enemy._urielAliveMs = (enemy._urielAliveMs || 0) + deltaTime;
            if (enemy._urielAliveMs >= 90000) { enemy.hp = 0; enemy._noKillReward = true; }
        }
        if (enemy.hp <= 0 && enemy.type !== 'goliath') {
            // LEVIATHAN: death laser đã được spawn trong dealDamage khi HP→0
            // Không cần spawn thêm ở đây nữa

            // GOLIATH Circuit Link / Corrupted Genesis: enemy này vừa chết
            // trong lúc còn bị Goliath (Alpha) liên kết — chốt sổ Damage Pull
            // và rơi 1 viên bảo thạch đúng màu nguồn gốc nếu là quái elite/boss.
            if (enemy._goliathLinkedTo) {
                const g = enemy._goliathLinkedTo;
                if (g.phase === 'alpha' || g.phase === 'transforming') {
                    if (enemy._goliathLethalWasUncapped) {
                        g.damagePull += 50000;
                    } else {
                        const ledgerDmg = g._linkedLedger.get(enemy) || 0;
                        g.damagePull += Math.ceil(0.75 * ledgerDmg) * 10;
                    }
                    g._linkedLedger.delete(enemy);
                    const _goliathBossTypes = {
                        veilshroud: 0, thaelis: 1, raphael: 2, marchosias: 3,
                        egregor: 4, dargruel: 5, leviathan: 6,
                    };
                    if (_goliathBossTypes.hasOwnProperty(enemy.type) && (g._pendingGems || []).length + (g._flyingGems || []).length < 12) {
                        // Viên bảo thạch RỚT RA ở vị trí enemy vừa chết rồi BAY
                        // vào khe (giống test-goliath.html) — không dí thẳng
                        // vào _pendingGems ngay như trước (thiếu hẳn hiệu ứng).
                        const idx = _goliathBossTypes[enemy.type];
                        g._flyingGems = g._flyingGems || [];
                        g._flyingGems.push({ x: enemy.x, y: enemy.y, gem: GOLIATH_GEM_COLORS[idx], t: 0, dur: 1.3 });
                        g.gemPoints = (g.gemPoints || 0) + 1;
                        addExplosion(enemy.x, enemy.y, 50, GOLIATH_GEM_COLORS[idx].mid);
                        createParticles(enemy.x, enemy.y, 14, GOLIATH_GEM_COLORS[idx].mid, 3, 8);
                    }
                }
            }

            // a Thaelis falls into its Cocoon or is slain for good, a Cocoon that did not hatch is slain: each leaves its own effect
            if (enemy.type === 'thaelis' || enemy.type === 'thaelis_cocoon') _thaelisOnDeath(enemy);

            if (enemy.type === 'abyssal_chain') {
                // Chain consumed, no kill, no life loss, no explosion
                enemies.splice(i, 1); continue;
            }

            // VEILSHROUD: save pending Void Strike so it fires even after host dies
            if (enemy.type === 'veilshroud' && enemy.lightningPending) {
                if (!window._veilshroudPendingStrikes) window._veilshroudPendingStrikes = [];
                window._veilshroudPendingStrikes.push({
                    countdown: enemy.lightningCountdown,
                    duration: enemy.lightningCountdownDuration || 1500,
                    targetRef: enemy.lightningTargetRef,
                    originX: enemy.x, originY: enemy.y,
                    targetX: enemy.lightningTargetX,
                    targetY: enemy.lightningTargetY,
                    targetX2: enemy.lightningTarget2X,
                    targetY2: enemy.lightningTarget2Y,
                    kind1: enemy.lightningTargetKind, kind2: enemy.lightningTarget2Kind,
                    atk: enemy.atk,
                });
            }

            // VEILSHROUD: Void Echo, để lại bóng ma khi chết
            if (enemy.type === 'veilshroud' && !enemy._echoSpawned) {
                enemy._echoSpawned = true;
                const _portal = {
                    x: enemy.x, y: enemy.y,
                    size: enemy.size,
                    hp: 9999, maxHp: 9999,
                    isTargetedByA: false, hitBySkillF: false, laserHit: false, shield: 0,
                    type: 'veilshroud_echo',
                    speed: 0,
                    echoTimer: 0,
                    echoShootTimer: 0,
                    echoShootInterval: 600,
                    echoOriginMaxHp: enemy.maxHp,
                    echoPhantomDmg: enemy._totalPhantomDamageReceived || 0,
                    echoExplosionDone: false,
                    atk: enemy.atk, _h0: enemy._h0, // snapshot of the original host's own offense, not a fresh roll
                };
                enemies.push(_portal);
                // render folds the body into its core as the portal opens
                (window._veilshroudDeathFx || (window._veilshroudDeathFx = [])).push({ x: enemy.x, y: enemy.y, size: enemy.size, born: gameElapsedTime });
                // Echo Mantle reads live portals from this list
                (window._veilPortals || (window._veilPortals = [])).push(_portal);
            }

            // VEILSHROUD ECHO: đã xử lý explosion trong updateVeilshroudEcho, chỉ cần xóa entity
            if (enemy.type === 'veilshroud_echo') {
                enemies.splice(i, 1); continue;
            }

            // RAPHAEL: a bright divine-light burst instead of the plain
            // generic explosion - the halo shatters into scattering light
            // rays and falling embers, matching the archangel presence its
            // aura carries while alive.
            if (enemy.type === 'raphael') {
                addExplosion(enemy.x, enemy.y, enemy.size * 1.6, '#ffd76b');
                createParticles(enemy.x, enemy.y, 50, '#ffcc66', 2, 9);
                raphaelDeathBursts.push({ x: enemy.x, y: enemy.y, size: enemy.size, lifetime: 1100, maxLifetime: 1100 });
                if (window.AudioMgr) window.AudioMgr.stopRaphaelIdle();
            }

            // URIEL: Protection, a stationary barrier at the death spot; the
            // whole horde also loses the Covenant King buffs (CC immunity +
            // any unspent Uriel Iron Body layer) the same frame it dies.
            if (enemy.type === 'uriel') {
                _urielSpawnBarrier(enemy);
                for (const e of enemies) {
                    if (e === enemy) continue;
                    e._urielCCImmune = false;
                    e._urielIB = false;
                }
                addExplosion(enemy.x, enemy.y, enemy.size * 1.2, '#fff4cc');
                createParticles(enemy.x, enemy.y, 40, '#ffe27a', 2, 8);
                if (window.AudioMgr) { window.AudioMgr.stopUrielIdle(); window.AudioMgr.playSfxAt('uriel-death-roar', enemy.x, enemy.y); }
            }

            // MARCHOSIAS: convert pending windups → blades on death (Skill F / Black Hole path)
            if (enemy.type === 'marchosias') {
                if (enemy.marchosiasWindups && enemy.marchosiasWindups.length > 0) {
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
                            delay: windup.timer > 0 ? windup.timer : 0,
                            active: windup.timer <= 0,
                            originX: enemy.x, originY: enemy.y,
                            targetX: windup.target.x, targetY: windup.target.y, // cho corridor style
                            hitEnemies: [], hitPlayer: false,
                            atk: enemy.atk,
                        });
                    });
                    enemy.marchosiasWindups = [];
                }
                addExplosion(enemy.x, enemy.y, enemy.size * 1.2, '#00ff88');
                createParticles(enemy.x, enemy.y, 40, '#00ff88', 2, 8);
                marchoDeathBursts.push({ x: enemy.x, y: enemy.y, size: enemy.size, lifetime: 900, maxLifetime: 900 });
                _marchosiasAssimilate(enemy);
            }

            if (!enemy.type.startsWith('enemy_bullet') && enemy.type !== 'embryo' && enemy.type !== 'veilshroud_echo') {
                if (!enemy.hatched && !enemy._cocoonHatched && !enemy._coronationConsumed && !enemy._noKillReward) handleEnemyKill(enemy);
            } else if (enemy.type !== 'embryo') {
                if (!enemy.isSplit) addExplosion(enemy.x, enemy.y, enemy.size, 'red');
            }
            // Apostle chết bình thường → cộng bonus coronation theo vị trí
            if (enemy.type === 'apostle' && !enemy.inCoronation && !enemy._coronationConsumed) {
                if (window._coronationDeathBonus === undefined) window._coronationDeathBonus = 0;
                window._coronationDeathBonus += enemy.y < canvas.height / 2 ? 0.0067 : 0.01;
            }

            // Egregor, Mind Link: rage stack on nearby death → immediate Tempest
            if (!enemy.type.startsWith('enemy_bullet') && enemy.type !== 'egregor') {
                const _dNow = performance.now();
                for (const _eg of enemies) {
                    if (_eg.type !== 'egregor' || _eg === enemy) continue;
                    if (Math.hypot(_eg.x - enemy.x, _eg.y - enemy.y) < 600) {
                        if (!_eg._rageEndTimes) _eg._rageEndTimes = [];
                        if (_eg._rageEndTimes.length < 5) {
                            _eg._rageEndTimes.push(_dNow + 8000);
                            _eg._rageStacks = _eg._rageEndTimes.length;
                            _egregorMindLinkVisual(_eg, enemy.x, enemy.y, _dNow);
                            // +15% MaxHP and heal 12% of new Max HP (docs/combat-scaling-rebalance.md Part 3)
                            _eg.maxHp = Math.ceil(_eg.maxHp * 1.15);
                            _eg.hp = Math.min(_eg.maxHp, _eg.hp + Math.ceil(_eg.maxHp * 0.12));
                            // Heal alive tentacles 10% of their max HP (docs/combat-scaling-rebalance.md Part 3)
                            if (_eg._tentacleHps) {
                                const _tMax = Math.ceil(_eg.maxHp * 0.80);
                                for (let _ti = 0; _ti < _eg._tentacleHps.length; _ti++) {
                                    if (_eg._tentacleHps[_ti] > 0)
                                        _eg._tentacleHps[_ti] = Math.min(_tMax, _eg._tentacleHps[_ti] + Math.ceil(_tMax * 0.10));
                                }
                            }
                        }
                        // Rage gained → fire Tempest immediately on next frame
                        if (_eg._tempestPhase === 'ready') _eg._tempestCooldownEnd = 0;
                    }
                }
            }

            // Egregor: fire pending Tempest even if body dies mid-telegraph
            if (enemy.type === 'egregor' && enemy._tempestPhase === 'telegraphing') {
                _forceFireEgregorTempest(enemy);
            }

            enemies.splice(i, 1);
            continue;
        }

        // Abyssal Chain movement + collision
        if (enemy.type === 'abyssal_chain') {
            enemy.x += enemy.vx * dt;
            enemy.y += enemy.vy * dt;
            if (_capStopProjectile(enemy, capMoveX, capMoveY, 'skill', false, enemy.size)) { enemy.hp = 0; continue; }

            // Triangle molecule particles, spawn + update
            if (!enemy.molParticles) enemy.molParticles = [];
            // Spawn new triangle every ~80ms
            if (!enemy._lastMolSpawn || currentTime - enemy._lastMolSpawn > 80) {
                enemy._lastMolSpawn = currentTime;
                const perpAngle = Math.atan2(enemy.vy, enemy.vx) + Math.PI / 2;
                const side = Math.random() < 0.5 ? 1 : -1;
                enemy.molParticles.push({
                    x: enemy.x + Math.cos(perpAngle) * side * (Math.random() * 6),
                    y: enemy.y + Math.sin(perpAngle) * side * (Math.random() * 6),
                    vx: (Math.random() - 0.5) * 1.5 - enemy.vx * 0.08,
                    vy: (Math.random() - 0.5) * 1.5 - enemy.vy * 0.08,
                    life: 500 + Math.random() * 300,
                    maxLife: 700,
                    size: 3 + Math.random() * 3,
                    angle: Math.random() * Math.PI * 2,
                    spin: (Math.random() - 0.5) * 0.12,
                    col: enemy.isDarkened ? (Math.random() < 0.5 ? '#880000' : '#330000') : (Math.random() < 0.5 ? '#cc44ff' : '#8800cc')
                });
            }
            // Update existing particles
            for (let mi = enemy.molParticles.length - 1; mi >= 0; mi--) {
                const mp = enemy.molParticles[mi];
                mp.x += mp.vx * dt;
                mp.y += mp.vy * dt;
                mp.angle += mp.spin * dt;
                mp.life -= deltaTime;
                if (mp.life <= 0) { enemy.molParticles.splice(mi, 1); }
            }

            // Hit player
            if (!enemy._hitPlayer && Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.size + player.hitRadius && !_capBlocksSource(enemy, player, 'debuff')) {
                enemy._hitPlayer = true;
                if (enemy.isDarkened) {
                    // Darkened chain: costs 1 life, no root/silence
                    playerTakesHit(enemy);
                } else {
                    // Normal chain: root & silence (blocked by Wraith Warden CC immunity)
                    if (!(typeof _muiPlayerCCImmune === 'function' && _muiPlayerCCImmune())) {
                        player._silenced = true;
                        player._silenceEnd = currentTime + 1000;
                        player._rooted = true;
                    }
                    _setShake(6, 250);
                    if (window.AudioMgr) window.AudioMgr.playSfxAt('dargruel-chain-root', player.x, player.y);
                    try { window._vibrateEnabled !== false && navigator.vibrate && navigator.vibrate(30); } catch (e) { }
                }
                // Chain is NOT consumed by hitting player, can still hit sentinel
            }

            // Hit sentinel
            if (enemy.hp > 0) {
                for (const s of sentinels) {
                    if (Math.hypot(enemy.x - s.x, enemy.y - s.y) < enemy.size + s.size && !_capBlocksSource(enemy, s, 'skill')) {
                        if (_hasBuff('giap_nguyet') && Math.random() < 0.15) {
                            // Lunar Aegis: 15% sentinel evade — chain consumed, no damage (docs/combat-scaling-rebalance.md Part 5)
                        } else if (s.ironBody && currentTime < s.ironBodyEnd) {
                            // Iron Body: absorb but still consume chain
                        } else if (_hasBuff('trieu_hoi') && s._trieuIronBody) {
                            s._trieuIronBody = false;
                            s._trieuIronBodyCooldownEnd = currentTime + 8000;
                        } else {
                            // ATK category (docs/combat-scaling-rebalance.md Part 2):
                            // true damage off the launching Dargruel's own atk,
                            // read through ownerRef since it outlives the chain.
                            const _chainAtkMult = enemy.isDarkened ? 2.40 : 1.80;
                            const rawDmgChain = (enemy.ownerRef && enemy.ownerRef.atk || 0) * _chainAtkMult;
                            if (sentinels.length >= 5) {
                                _applyVanguardDamage(rawDmgChain, 'chain_' + enemy.originX, true, s, null, false, enemy);
                            } else {
                                // True damage bypasses Gaia consistently
                                // (docs/combat-scaling-rebalance.md Part 3) -
                                // no partial mitigation/absorption here.
                                const _chainDmg = typeof _thinMLink === 'function' ? _thinMLink(s, rawDmgChain, enemy) : rawDmgChain;
                                s.hp = Math.max(0, s.hp - _chainDmg);
                                _recordStat('enemyDamage', 'Enemy Chain Lightning', _chainDmg);
                                if (s.hp <= 0) s._markedForDeath = true;
                            }
                        }
                        addExplosion(enemy.x, enemy.y, 30, enemy.isDarkened ? '#880011' : '#660033');
                        enemy.hp = 0; // consume chain
                        break;
                    }
                }
            }
            // Also consume chain if hit player but no sentinel nearby
            if (enemy._hitPlayer && enemy.hp > 0) { enemy.hp = 0; }

            // Incoming chains can start above the arena while Dargruel enters.
            // Outgoing chains expire beyond the 200 pixel margin.
            if ((enemy.x < -200 && enemy.vx <= 0) || (enemy.x > canvas.width + 200 && enemy.vx >= 0)
                || (enemy.y < -200 && enemy.vy <= 0) || (enemy.y > canvas.height + 200 && enemy.vy >= 0)) {
                enemies.splice(i, 1);
            }

        } else if (enemy.type.startsWith('enemy_bullet')) {
            const _aqBulSlow = typeof _aqBulletSlowMult === 'function' ? _aqBulletSlowMult(enemy) : 1;
            enemy.x += enemy.vx * dt * teslaSpeedMultiplier * raphaelSpeedMultiplier * _tdBulletSpeed * _aqBulSlow;
            enemy.y += enemy.vy * dt * teslaSpeedMultiplier * raphaelSpeedMultiplier * _tdBulletSpeed * _aqBulSlow;

            if (_capStopProjectile(enemy, capMoveX, capMoveY, 'bullet', false, enemy.size)) { enemy.hp = 0; continue; }

            if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.size + player.hitRadius) {
                playerTakesHit(enemy);
                enemy.hp = 0;
            }

            for (const sentinel of sentinels) {
                if (enemy.hp > 0 && Math.hypot(enemy.x - sentinel.x, enemy.y - sentinel.y) < enemy.size + sentinel.size) {
                    if (_hasBuff('giap_nguyet') && Math.random() < 0.15) {
                        // Lunar Aegis: 15% sentinel evade — bullet consumed, no damage (docs/combat-scaling-rebalance.md Part 5)
                    } else if (enemy.type === 'enemy_bullet_small') {
                        dealDamage(sentinel, { damage: sentinel.maxHp * 0.15, _capSource: enemy, _capKind: 'bullet', _vanguardTag: 'bsm_' + Math.round(enemy.x) + '_' + Math.round(enemy.y) });
                    } else {
                        dealDamage(sentinel, { damage: enemy.damage, _capSource: enemy, _capKind: 'bullet', _vanguardTag: 'blt_' + Math.round(enemy.x) + '_' + Math.round(enemy.y) });
                    }
                    enemy.hp = 0;
                    break;
                }
            }

            // Skill D spaceships can be shot down mid-flight, same collision
            // shape as the sentinel check above (plain overlap, no dedicated
            // AI targeting — see the plan's rationale for why).
            if (enemy.hp > 0) {
                for (const ship of window.skillDSpaceships) {
                    if (Math.hypot(enemy.x - ship.x, enemy.y - ship.y) < enemy.size + ship.size / 2 && !_capBlocksSource(enemy, ship, 'bullet')) {
                        enemy.hp = 0;
                        // Lunar Aegis: same 15% evade allied units get vs enemy bullets (docs/combat-scaling-rebalance.md Part 5)
                        if (_hasBuff('giap_nguyet') && Math.random() < 0.15) break;
                        let _shipDmg = (enemy.type === 'enemy_bullet_small') ? Math.ceil(ship.maxHp * 0.15) : (enemy.damage || 0);
                        if ((ship._gaiaBarrier || 0) > 0) {
                            const _gAbsorb = Math.min(_shipDmg, ship._gaiaBarrier);
                            ship._gaiaBarrier -= _gAbsorb;
                            _shipDmg -= _gAbsorb;
                            if (ship._gaiaBarrier <= 0) { addExplosion(ship.x, ship.y, ship.size * 1.2, '#00ff88'); }
                        }
                        ship.hp -= _shipDmg;
                        _recordStat('enemyDamage', 'Enemy Bullet', _shipDmg);
                        if (ship.hp <= 0) {
                            addExplosion(ship.x, ship.y, ship.size * 0.8, '#ff4444');
                            window.skillDSpaceships.splice(window.skillDSpaceships.indexOf(ship), 1);
                        }
                        break;
                    }
                }
            }


        } else if (enemy.type === 'egregor') {
            updateEgregor(enemy, deltaTime);

        } else if (enemy.type === 'ammit') {
            updateAmmit(enemy, deltaTime, teslaSpeedMultiplier * raphaelSpeedMultiplier);

        } else if (enemy.type === 'leviathan') {
            // Leviathan update handled by updateLeviathan()
            updateLeviathan(enemy, deltaTime);

        } else if (enemy.type === 'goliath') {
            _tickTimelineFlowBoss(enemy, deltaTime, currentTime);
            updateGoliath(enemy, deltaTime);

        } else if (enemy.type === 'veilshroud') {
            updateVeilshroud(enemy, deltaTime);

        } else if (enemy.type === 'veilshroud_echo') {
            updateVeilshroudEcho(enemy, deltaTime);

        } else if (enemy.type === 'uriel') {
            _updateTimelineFavorRegen(enemy, deltaTime);
            updateUriel(enemy, deltaTime);

        } else if (enemy.type !== 'embryo' && enemy.type !== 'marchosias_minion') {
            const _coronaSlow = (enemy.type === 'apostle' && enemy.inCoronation) ? 0.55 : 1.0;
            const _ccImmune = _isCCImmune(enemy);
            const _riftSlowMul = (enemy._riftSlow && !_ccImmune) ? 0.65 : 1.0;
            const _orbSlowMul = (!_ccImmune && (enemy._orbRetaliationSlowEnd || 0) > currentTime) ? 0.75 : 1.0;
            const _thanMenhMul = enemy._thanMenhFrozen ? 0 : 1.0;
            const _aqSlowMul = (!_ccImmune && typeof _aqEnemySlowMult === 'function') ? _aqEnemySlowMult(enemy) : 1.0;
            const _cucHanMul = (!_ccImmune && enemy._slowEnd && currentTime < enemy._slowEnd) ? (1 / (enemy._slowFactor || 1)) : 1.0;
            const _rootMul = (!_ccImmune && enemy._rootEnd && currentTime < enemy._rootEnd) ? 0 : 1.0;
            const _teslaBoltSlowMul = _ccImmune ? 1.0 : teslaBoltSlowMult(enemy, currentTime);
            // Vine Bind (Phōtokrystos DNT): vines take 1s to grow in, then a
            // flat 2s 50% slow follows — no effect during the growth window.
            const _vineSlowMul = (!_ccImmune && enemy._vineStart && currentTime >= enemy._vineStart + 1000 && currentTime < enemy._vineStart + 3000) ? 0.50 : 1.0;
            // Phone screens are cramped enough that enemies closing distance
            // at full speed feels unfair versus PC/tablet - trimmed a bit.
            const _phoneSpeedMul = window._deviceTier === 'phone' ? 0.88 : 1.0;
            enemy.y += enemy.speed * _phoneSpeedMul * dt * teslaSpeedMultiplier * raphaelSpeedMultiplier * _coronaSlow * _riftSlowMul * _orbSlowMul * _thanMenhMul * _aqSlowMul * _cucHanMul * _rootMul * _vineSlowMul * _teslaBoltSlowMul;
            _capHoldBody(enemy, capMoveX, capMoveY);

            if (enemy._tut) enemy.y = Math.min(enemy.y, player.y - Math.max(64, enemy.size * 2));

            if (!enemy.inCoronation && Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.size / 2 + player.hitRadius) {
                playerTakesHit(enemy);
                if (enemy.type === 'dargruel' || enemy.type === 'thaelis') {
                } else {
                    enemy.hp = 0;
                }
            }

            if (enemy.type === 'thaelis') { updateThaelisOrdeal(enemy, deltaTime, currentTime); updateThaelisShroud(enemy, deltaTime); }
            if (enemy.type === 'dargruel' || enemy.type === 'thaelis') {
                let currentShootTimer = (autoFireInterval * 2) * 0.75;
                if (gloryForJusticeActive) currentShootTimer *= 1.25;
                currentShootTimer *= teslaAttackSpeedMultiplier;

                // Maître suprême: normal attack +5% speed per sentinel, max +20%
                if (enemy.type === 'dargruel') {
                    const speedBonus = Math.min(0.20, sentinels.length * 0.05);
                    currentShootTimer *= (1 - speedBonus);
                }

                enemy.shootTimer -= deltaTime;
                const _silenced = !_ccImmune && enemy._silencedEnd && currentTime < enemy._silencedEnd;
                if (enemy.type === 'dargruel' && enemy.shootTimer <= 0 && !_silenced) {
                    enemy.shootTimer = currentShootTimer;
                    const target = findClosestSentinelOrPlayer(enemy.x, enemy.y);
                    if (target) {
                        const angle = Math.atan2(target.y - enemy.y, target.x - enemy.x);
                        const bulletHp = Math.ceil(10 + Math.random() * 30);
                        const _dargruelBulletDmg = enemy.atk * (0.4 + Math.random() * 1.2); // uniform(0.4, 1.6) x E
                        enemies.push({ x: enemy.x, y: enemy.y, vx: Math.cos(angle) * (player.speed / 3), vy: Math.sin(angle) * (player.speed / 3), damage: _dargruelBulletDmg, size: 15, hp: bulletHp, maxHp: bulletHp, type: 'enemy_bullet', shield: 0, ownerRef: enemy });
                    }
                }

                // Purple aura VFX for enemies affected by Demon Gift DR buff
                if (enemy._demonGiftAuraEnd && performance.now() < enemy._demonGiftAuraEnd && Math.random() < 0.25) {
                    const _ax = enemy.x + (Math.random() - 0.5) * (enemy.size || 40) * 0.8;
                    const _ay = enemy.y + (Math.random() - 0.5) * (enemy.size || 40) * 0.8;
                    createParticles(_ax, _ay, 1, '#aa00ff', 1, 4);
                }

                // Hắc Ám Xiềng Xích (Abyssal Chains), Dargruel only
                if (enemy.type === 'dargruel') {
                    if (!enemy.chainTimer && enemy.chainTimer !== 0) enemy.chainTimer = 0; // fire immediately on spawn
                    enemy.chainTimer -= deltaTime;
                    // Red threat ring for the last 400ms before it fires (see
                    // _drawDargruel, render/enemy-dargruel.js) - the fan angle
                    // itself is locked here too, at windup start, instead of
                    // being recomputed the instant it fires.
                    const CHAIN_WINDUP = 400;
                    if (!enemy._chainWindupActive && enemy.chainTimer > 0 && enemy.chainTimer <= CHAIN_WINDUP) {
                        enemy._chainWindupActive = true;
                        enemy._chainWindupAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
                    }
                    if (enemy.chainTimer <= 0) {
                        enemy.chainTimer = 2100;
                        if (window.AudioMgr) window.AudioMgr.playSfxAt('dargruel-chain-launch', enemy.x, enemy.y);
                        const baseAngle = enemy._chainWindupActive ? enemy._chainWindupAngle : Math.atan2(player.y - enemy.y, player.x - enemy.x);
                        enemy._chainWindupActive = false;
                        const spread = 0.28;
                        const angles4 = [-spread * 1.5, -spread * 0.5, spread * 0.5, spread * 1.5];
                        const chainSpeed = 10.75 * 0.9;
                        const darkenTriggered = Math.random() < (enemy._chainDarkenChance || 0.18);
                        if (darkenTriggered) enemy._chainDarkenChance = 0.18;
                        else enemy._chainDarkenChance = Math.min(1, (enemy._chainDarkenChance || 0.18) + 0.02);
                        const darkenIdx = darkenTriggered ? Math.floor(Math.random() * 4) : -1;
                        for (let ki = 0; ki < angles4.length; ki++) {
                            const a = baseAngle + angles4[ki];
                            enemies.push({
                                x: enemy.x, y: enemy.y,
                                vx: Math.cos(a) * chainSpeed,
                                vy: Math.sin(a) * chainSpeed,
                                size: 16, hp: 9999, maxHp: 9999,
                                type: 'abyssal_chain',
                                shield: 0, damage: 0,
                                originX: enemy.x, originY: enemy.y,
                                ownerRef: enemy,
                                piercing: true,
                                isDarkened: ki === darkenIdx
                            });
                        }
                    }
                    // hp=1 burst: fire immediately extra volley
                    if (enemy.hp <= 1 && !enemy._chainDeath) {
                        enemy._chainDeath = true;
                        if (window.AudioMgr) window.AudioMgr.playSfxAt('dargruel-chain-launch', enemy.x, enemy.y);
                        const baseAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
                        const spread = 0.28;
                        const _burstSpeed = 10.75 * 0.9;
                        [-spread * 1.5, -spread * 0.5, spread * 0.5, spread * 1.5].forEach(k => {
                            enemies.push({
                                x: enemy.x, y: enemy.y,
                                vx: Math.cos(baseAngle + k) * _burstSpeed,
                                vy: Math.sin(baseAngle + k) * _burstSpeed,
                                size: 16, hp: 9999, maxHp: 9999,
                                type: 'abyssal_chain', shield: 0, damage: 0,
                                originX: enemy.x, originY: enemy.y, ownerRef: enemy, piercing: true
                            });
                        });
                    }
                }
            }

            if (enemy.type === 'apostle' && !enemy._tut) {
                // Coronation passive, runs every frame, handles its own 1s tick
                updateApostleCoronation(enemy, deltaTime);

                // Frozen during coronation animation
                if (!enemy.inCoronation) {
                    enemy.shootTimer -= deltaTime;
                    const _apostleSilenced = !_ccImmune && enemy._silencedEnd && currentTime < enemy._silencedEnd;
                    if (enemy.shootTimer <= 0 && !_apostleSilenced) {
                        enemy.shootTimer = 1000;
                        const target = findClosestSentinelOrPlayer(enemy.x, enemy.y);
                        if (target) {
                            const angle = Math.atan2(target.y - enemy.y, target.x - enemy.x);
                            enemies.push({ x: enemy.x, y: enemy.y, vx: Math.cos(angle) * (player.speed / 3), vy: Math.sin(angle) * (player.speed / 3), damage: enemy.atk, size: 10, hp: enemy.hp, maxHp: enemy.hp, type: 'enemy_bullet', shield: 0, ownerRef: enemy });
                        }
                    }
                }
            }

            // MARCHOSIAS
            if (enemy.type === 'marchosias') {
                enemy._barrierHitMs = Math.max(0, (enemy._barrierHitMs || 0) - deltaTime);
                enemy._barrierReviveFxMs = Math.max(0, (enemy._barrierReviveFxMs || 0) - deltaTime);
                enemy._marchSpawnMs = Math.max(0, (enemy._marchSpawnMs || 0) - deltaTime);
                enemy._marchShotFxMs = Math.max(0, (enemy._marchShotFxMs || 0) - deltaTime);
                // Trigger Sword khi HP còn <= 1% lần đầu tiên
                if (!enemy.swordLastStandTriggered && enemy.hp <= enemy.maxHp * 0.01) {
                    enemy.swordLastStandTriggered = true;
                    if ((enemy._barrierSwordsThisCycle || 0) >= MARCH_SWORD_CYCLE_MAX && enemy.arcBarrier && enemy.arcBarrier.hp > 0) {
                        enemy.arcBarrier.hp = 0;
                        _triggerArcBarrierBreak(enemy);
                    }
                    _fireMarchosiasDeathSwords(enemy);
                }

                // Arc barrier tracks player; tracking speed scales 0.08→0.133 over 3 minutes
                if (enemy.arcBarrier) {
                    if (enemy._arcBarrierReviveAt && gameElapsedTime >= enemy._arcBarrierReviveAt) {
                        enemy._arcBarrierReviveAt = null;
                        _goliathTrackResourceGain(enemy, enemy.maxHp - (enemy.arcBarrier.hp || 0));
                        enemy.arcBarrier = { hp: enemy.maxHp, maxHp: enemy.maxHp, angle: enemy.arcBarrier.angle, hitCount: 0 };
                        enemy.DR = Math.max(0.45, (enemy.DR || 0.45) - 0.20);
                        enemy._barrierSwordsThisCycle = 0;
                        enemy._barrierReviveFxMs = 400;
                        addExplosion(enemy.x, enemy.y, enemy.size * 0.9, '#00ff88');
                        createParticles(enemy.x, enemy.y, 25, '#00ff88', 2, 6);
                    }
                    if (enemy.arcBarrier.hp > 0) {
                        const targetAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
                        let diff = targetAngle - enemy.arcBarrier.angle;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        const _trackSpeed = 0.08 + 0.053 * Math.min(1, gameElapsedTime / 180000);
                        enemy.arcBarrier.angle += diff * _trackSpeed * dt;
                    }
                }

                // Tấn công bình thường: 2 đạn/giây, target vị trí player hoặc sentinel gần nhất
                enemy.shootTimer -= deltaTime;
                if (enemy.shootTimer <= 0) {
                    enemy.shootTimer = 1000;
                    const bulletHp = Math.ceil(enemy.hp * 0.0125);
                    const target = findClosestSentinelOrPlayer(enemy.x, enemy.y);
                    if (target) {
                        enemy._marchShotFxMs = 150;
                        enemy._marchShotAngle = Math.atan2(target.y - enemy.y, target.x - enemy.x);
                        for (let bshot = 0; bshot < 2; bshot++) {
                            const spreadA = (bshot - 0.5) * 0.18;
                            const baseA = Math.atan2(target.y - enemy.y, target.x - enemy.x);
                            const angle = baseA + spreadA;
                            enemies.push({
                                x: enemy.x, y: enemy.y,
                                vx: Math.cos(angle) * (player.speed / 3),
                                vy: Math.sin(angle) * (player.speed / 3),
                                // ATK category (docs/combat-scaling-rebalance.md Part 2):
                                // damage is the enemy's own snapshotted atk, decoupled
                                // from bulletHp, which stays a pure interception pool.
                                damage: enemy.atk, size: 10,
                                hp: bulletHp, maxHp: bulletHp,
                                type: 'enemy_bullet', shield: 0, ownerRef: enemy
                            });
                        }
                    }
                }

                _updateMarchosiasPressure(enemy, deltaTime);

                // Counter windups, xử lý nhiều đòn song song, không giới hạn
                if (!enemy.marchosiasWindups) enemy.marchosiasWindups = [];
                for (let wi = enemy.marchosiasWindups.length - 1; wi >= 0; wi--) {
                    const windup = enemy.marchosiasWindups[wi];
                    windup.timer -= deltaTime;
                    if (windup.timer <= 0) {
                        if (!windup.target) { enemy.marchosiasWindups.splice(wi, 1); continue; }
                        const tx = windup.target.x, ty = windup.target.y;
                        const angle = Math.atan2(ty - enemy.y, tx - enemy.x);
                        marchosiasBlades.push({
                            owner: enemy,
                            x: enemy.x, y: enemy.y,
                            vx: Math.cos(angle) * 13.2, vy: Math.sin(angle) * 13.2,
                            angle: angle, radius: MARCH_SWORD_RADIUS,
                            delay: 0, active: true,
                            originX: enemy.x, originY: enemy.y,
                            targetX: tx, targetY: ty, // corridor edge persistence
                            _fireTime: performance.now(), // launch aura
                            hitEnemies: [], hitPlayer: false,
                            atk: enemy.atk,
                        });
                        _marchPlaySfx('march-sword-launch', enemy.x, enemy.y);
                        // Ghost đã được push khi windup bắt đầu, chỉ cần xoá windup
                        enemy.marchosiasWindups.splice(wi, 1);
                    }
                }
                // Ghost timers: freezeTimer trước, rồi mới fadeTimer
                if (enemy._ghostWindups) {
                    for (let gi = enemy._ghostWindups.length - 1; gi >= 0; gi--) {
                        const gw = enemy._ghostWindups[gi];
                        if (gw.freezeTimer > 0) {
                            gw.freezeTimer -= deltaTime;
                            // Khi freeze vừa kết thúc: lock origin vào vị trí Mar hiện tại
                            if (gw.freezeTimer <= 0) {
                                gw.originX = enemy.x;
                                gw.originY = enemy.y;
                            }
                        } else {
                            gw.fadeTimer -= deltaTime;
                            if (gw.fadeTimer <= 0) enemy._ghostWindups.splice(gi, 1);
                        }
                    }
                }
            }

            // MARCHOSIAS MINION (handled in separate else-if below)
        } else if (enemy.type === 'marchosias_minion') {
            // Periodically scan for a valid host to attach to as parasite
            enemy._hostScanTimer = (enemy._hostScanTimer || 0) - deltaTime;
            if (enemy._hostScanTimer <= 0) {
                enemy._hostScanTimer = 500;
                const _nearHost = enemies.find(e =>
                    e !== enemy && e.hp > 0 && !e._markedForDeath &&
                    e.type !== 'marchosias_minion' && e.type !== 'marchosias' &&
                    e.type !== 'veilshroud_echo' &&
                    e.type !== 'abyssal_chain' &&
                    !e.type.startsWith('enemy_bullet') &&
                    Math.hypot(e.x - enemy.x, e.y - enemy.y) < 170
                );
                if (_nearHost) {
                    _nearHost._marchosiasParasiteHost = true;
                    if (typeof _marchVfxParasiteLatch === 'function') _marchVfxParasiteLatch(enemy.x, enemy.y, _nearHost);
                    // docs/combat-scaling-rebalance.md Part 3: capped at 15% host Max HP
                    _addEnemyShield(_nearHost, Math.min(enemy.hp, 0.15 * _nearHost.maxHp) + (enemy._miniBarrier ? Math.min(enemy.shield || 0, 0.05 * _nearHost.maxHp) : 0));
                    createParticles(_nearHost.x, _nearHost.y, 12, '#00ff88', 2, 5);
                    enemy.hp = 0;
                    continue;
                }
            }
            const mmdx = player.x - enemy.x, mmdy = player.y - enemy.y;
            const mmd = Math.hypot(mmdx, mmdy);
            const _mmRiftSlow = enemy._riftSlow ? 0.65 : 1.0;
            const _mmOrbSlow = (enemy._orbRetaliationSlowEnd || 0) > currentTime ? 0.75 : 1.0;
            const _mmSlowMul = _mmRiftSlow * _mmOrbSlow * _marchosiasMinionFrenzy(enemy);
            const _mmPhoneMul = window._deviceTier === 'phone' ? 0.88 : 1.0;
            if (mmd > 0) { enemy.x += (mmdx / mmd) * enemy.speed * _mmPhoneMul * dt * _mmSlowMul; enemy.y += (mmdy / mmd) * enemy.speed * _mmPhoneMul * dt * _mmSlowMul; }
            _capHoldBody(enemy, capMoveX, capMoveY);
            enemy.shootTimer -= deltaTime;
            if (enemy.shootTimer <= 0) {
                enemy.shootTimer = 1000;
                const tgt = findClosestSentinelOrPlayer(enemy.x, enemy.y);
                if (tgt) {
                    const ang = Math.atan2(tgt.y - enemy.y, tgt.x - enemy.x);
                    enemies.push({ x: enemy.x, y: enemy.y, vx: Math.cos(ang) * (player.speed / 3), vy: Math.sin(ang) * (player.speed / 3), damage: enemy.atk, size: 10, hp: enemy.hp, maxHp: enemy.hp, type: 'enemy_bullet', shield: 0, ownerRef: enemy });
                }
            }
            if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.size / 2 + player.hitRadius) {
                playerTakesHit(enemy); enemy.hp = 0;
            }
        }

        if (enemy._tySlowEnd > window._tyClock && !_isCCImmune(enemy) && !_capIsGoliath(enemy)) {
            enemy.x = _tyBeforeX + (enemy.x - _tyBeforeX) * 0.5;
            enemy.y = _tyBeforeY + (enemy.y - _tyBeforeY) * 0.5;
        }
        if (typeof _thinM !== 'undefined' && _thinM && enemy._thinLockEnd > _thinM.clock && !_isCCImmune(enemy)) { enemy.x = _tyBeforeX; enemy.y = _tyBeforeY; }
        if (enemy._muiSlowEnd > currentTime && enemy.type !== 'goliath') {
            const _muiSF = enemy._muiSlowFactor || 0.55;
            enemy.x = _tyBeforeX + (enemy.x - _tyBeforeX) * _muiSF;
            enemy.y = _tyBeforeY + (enemy.y - _tyBeforeY) * _muiSF;
        }
        if (enemy._adminBlessing && enemy.hp > 0) _updateAdminBlessingGuard(enemy);
        if (enemy.type !== 'uriel') _updateTimelineFavorRegen(enemy, deltaTime);

        // Envy 0.75% MaxHP/s regen (docs/combat-scaling-rebalance.md Part 3, applied to all envy-marked non-bullet enemies)
        if (enemy.levEnvy && enemy.hp > 0 && !enemy._markedForDeath &&
            !enemy.type.startsWith('enemy_bullet') && enemy.type !== 'embryo') {
            if (enemy.type === 'goliath' && enemy.phase === 'true_form') {
                // Routed through Goliath's own heal budget (docs/combat-scaling-rebalance.md Part 4)
                // instead of a direct regen, same as every other external heal source.
                const granted = _goliathDrawBudget(enemy, 'heal', _goliathHealBoost(enemy, enemy.maxHp * 0.0075 * (deltaTime / 1000)));
                enemy.hp = Math.min(enemy.maxHp, enemy.hp + granted);
            } else {
                const _hpBefore = enemy.hp;
                enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * 0.0075 * (deltaTime / 1000));
                _goliathTrackResourceGain(enemy, enemy.hp - _hpBefore);
            }
        }

        if (_dauPinned) { enemy.x = _dauPinX; enemy.y = _dauPinY; }

        if (enemy.hp <= 0) {
            // LEVIATHAN: laser đã spawn trong dealDamage → die bình thường
            if (enemy.type === 'abyssal_chain') {
                enemies.splice(i, 1); continue;
            }

            // a Thaelis falls into its Cocoon or is slain for good, a Cocoon that did not hatch is slain: each leaves its own effect
            if (enemy.type === 'thaelis' || enemy.type === 'thaelis_cocoon') _thaelisOnDeath(enemy);

            // ASSIMILATION: Marchosias tách 3 robot nhỏ khi chết
            if (enemy.type === 'marchosias') {
                if (enemy.marchosiasWindups && enemy.marchosiasWindups.length > 0) {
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
                            delay: windup.timer > 0 ? windup.timer : 0,
                            active: windup.timer <= 0,
                            originX: enemy.x, originY: enemy.y,
                            targetX: windup.target.x, targetY: windup.target.y, // cho corridor style
                            hitEnemies: [], hitPlayer: false,
                            atk: enemy.atk,
                        });
                    });
                    enemy.marchosiasWindups = [];
                }
                addExplosion(enemy.x, enemy.y, enemy.size * 1.2, '#00ff88');
                createParticles(enemy.x, enemy.y, 40, '#00ff88', 2, 8);
                marchoDeathBursts.push({ x: enemy.x, y: enemy.y, size: enemy.size, lifetime: 900, maxLifetime: 900 });
                _marchosiasAssimilate(enemy);
            }

            // Egregor, Mind Link: rage stack on nearby death → immediate Tempest
            if (!enemy.type.startsWith('enemy_bullet') && enemy.type !== 'egregor') {
                const _dNow = performance.now();
                for (const _eg of enemies) {
                    if (_eg.type !== 'egregor' || _eg === enemy) continue;
                    if (Math.hypot(_eg.x - enemy.x, _eg.y - enemy.y) < 600) {
                        if (!_eg._rageEndTimes) _eg._rageEndTimes = [];
                        if (_eg._rageEndTimes.length < 5) {
                            _eg._rageEndTimes.push(_dNow + 8000);
                            _eg._rageStacks = _eg._rageEndTimes.length;
                            _egregorMindLinkVisual(_eg, enemy.x, enemy.y, _dNow);
                            // +15% MaxHP and heal 12% of new Max HP (docs/combat-scaling-rebalance.md Part 3)
                            _eg.maxHp = Math.ceil(_eg.maxHp * 1.15);
                            _eg.hp = Math.min(_eg.maxHp, _eg.hp + Math.ceil(_eg.maxHp * 0.12));
                            // Heal alive tentacles 10% of their max HP (docs/combat-scaling-rebalance.md Part 3)
                            if (_eg._tentacleHps) {
                                const _tMax = Math.ceil(_eg.maxHp * 0.80);
                                for (let _ti = 0; _ti < _eg._tentacleHps.length; _ti++) {
                                    if (_eg._tentacleHps[_ti] > 0)
                                        _eg._tentacleHps[_ti] = Math.min(_tMax, _eg._tentacleHps[_ti] + Math.ceil(_tMax * 0.10));
                                }
                            }
                        }
                        // Rage gained → fire Tempest immediately on next frame
                        if (_eg._tempestPhase === 'ready') _eg._tempestCooldownEnd = 0;
                    }
                }
            }

            if (!enemy.type.startsWith('enemy_bullet') && enemy.type !== 'embryo' && enemy.type !== 'veilshroud_echo') {
                if (!enemy.hatched && !enemy._cocoonHatched && !enemy._coronationConsumed && !enemy._noKillReward) handleEnemyKill(enemy);
            } else if (enemy.type !== 'embryo') {
                if (!enemy.isSplit) addExplosion(enemy.x, enemy.y, enemy.size, 'red');
            }
            // Apostle chết bình thường → cộng bonus coronation theo vị trí
            if (enemy.type === 'apostle' && !enemy.inCoronation && !enemy._coronationConsumed) {
                if (window._coronationDeathBonus === undefined) window._coronationDeathBonus = 0;
                window._coronationDeathBonus += enemy.y < canvas.height / 2 ? 0.0067 : 0.01;
            }

            // Egregor: fire pending Tempest even if body dies mid-telegraph
            if (enemy.type === 'egregor' && enemy._tempestPhase === 'telegraphing') {
                _forceFireEgregorTempest(enemy);
            }

            enemies.splice(i, 1);
            continue;
        }

        if (enemy.y > boundaryY + enemy.size / 2) {
            if (enemy.type === 'abyssal_chain') { enemies.splice(i, 1); continue; }
            if (enemy.type === 'veilshroud_echo') { /* echo stays at spawn, không xuống boundary */ continue; }
            if (!enemy.type.startsWith('enemy_bullet')) {
                if (finalDefense.boundaryShield) {
                    finalDefense.boundaryShield = false;
                    finalDefense.boundaryCooldownEnd = performance.now() + 25000;
                    addExplosion(enemy.x, enemy.y, 100, 'cyan');
                    enemies.splice(i, 1);
                } else {
                    loseLife(_classifyAttacker(enemy), enemy);
                    enemies.splice(i, 1);
                }
            } else {
                enemies.splice(i, 1);
            }
        }
    }
    // debug console: whatever a pinned enemy's own movement did this frame is undone before it is drawn
    if (window._debugStillAny) {
        for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e._debugStill) { e.x = e._stillX; e.y = e._stillY; } }
    }
    if (typeof _dauEndFrame === 'function') _dauEndFrame();

    // Checked once per frame regardless of enemies.length: lives can hit 0
    // from any loseLife() call site (playerTakesHit, boundary crossing,
    // etc), including the exact frame enemies is empty - putting this check
    // inside the enemies loop above meant it silently skipped that frame,
    // delaying gameover and leaving the low-hp heartbeat looping under the
    // gameover voice on a fast death.
    if (window._runGameMode !== 'showdown' && lives <= 0 && gameState === "playing") _endRun(false);

    _profChk.push(performance.now()); // end of enemies loop
    // Splits the 'wave+sigil+bulletsLoop' bucket further — that bucket is
    // the one consistently showing 100-200ms+ spikes in on-device [PROF2]
    // logs, pin down exactly which piece inside it is the real cost.
    const _profChk3 = _updateProfileScratch3;
    _profChk3.length = 1; _profChk3[0] = performance.now();
    // Skill Shift (Lãnh Địa): xóa toàn bộ enemy bullet, không cho spawn mới
    if (skillShiftActive) {
        // Abyssal Chains survive YOG, piercing, cannot be cleared by any means.
        // Each bullet actually wiped gets a small paint-streak burst at its
        // spot (see _drawYogBulletClearBursts, fx.js) instead of just
        // vanishing with no effect.
        if (!window._yogBulletClearBursts) window._yogBulletClearBursts = [];
        const _yogClearNow = performance.now();
        enemies = enemies.filter(e => {
            if (e.type === 'abyssal_chain' || !e.type.startsWith('enemy_bullet')) return true;
            window._yogBulletClearBursts.push({ x: e.x, y: e.y, spawnAt: _yogClearNow, duration: 260 });
            return false;
        });
    }

    // A debug session normally freezes the wave system, but the "Spawn
    // Wave's Full Roster" button flips _debugWaveRosterActive to drive one
    // real wave through it (countdown, banner, trickle) then flips it back.
    if ((!window._debugSessionActive || window._debugWaveRosterActive) && !window._tutorialActive && window._runGameMode !== 'showdown') _updateWaveSystem(deltaTime, currentTime);
    if (!window._tutorialActive && window._runGameMode !== 'showdown') _updateLeviathanQuota(deltaTime);
    if (window._tutorialActive && typeof updateTutorial === 'function') updateTutorial(deltaTime, currentTime);
    if (window._runGameMode === 'showdown' && typeof window._duelUpdate === 'function') window._duelUpdate(deltaTime / 1000, currentTime);
    _profChk3.push(performance.now());
    if (window._runGameMode !== 'showdown') _updateSigilPassives(currentTime, deltaTime);
    _profChk3.push(performance.now());

    // Unlike `particles` (capped in render/core.js's draw() via
    // _GFX_PARTICLE_CAP), `bullets` had no size cap at all — if bullets
    // ever accumulate faster than they clear (e.g. mobile's inflated
    // canvas resolution means a bullet travels further, so survives more
    // frames, before crossing the off-screen check below), the array can
    // grow unbounded. Every extra bullet costs a full collision scan, so
    // this is the kind of cost the quality-tier system can never reduce no
    // matter how low it goes. Trim the oldest excess (front of the array,
    // since new bullets are always pushed to the end) before it can.
    const _BULLET_CAP = 400;
    if (bullets.length > _BULLET_CAP) bullets.splice(0, bullets.length - _BULLET_CAP);
    _profChk3.push(performance.now());

    updateMarchosiasBlades(foeMs);
    const _enemyGrid = _buildEnemyGrid();
    _profChk3.push(performance.now());
    _gridCandidates.length = 0;
    for (let i = bullets.length - 1; i >= 0; i--) {
        let b = bullets[i];
        const _marchAx = b.x, _marchAy = b.y;
        if (b.type === 'sentinel_special') {
            // The spear homes in on its target. When that target dies or hides (Uriel in Camouflage) it turns to the nearest enemy it
            // has not pierced yet, and with nothing in reach it keeps flying along its heading.
            const speed = 11 * (b.speedMultiplier || 1);
            if (!(b.target && enemies.includes(b.target) && !b.target.inCoronation && !b.target._stealthed && b.target.hp > 0)) {
                b.target = _spearNextTarget(b);
            }
            if (b.target) {
                const dx = b.target.x - b.x, dy = b.target.y - b.y;
                if (dx !== 0 || dy !== 0) b._heading = Math.atan2(dy, dx);
            }
            b.x += Math.cos(b._heading) * speed * dt; b.y += Math.sin(b._heading) * speed * dt;
            if (!_mobPerf && ((b._trail = (b._trail || 0) + dt) > 1.1)) { b._trail = 0; createParticles(b.x - Math.cos(b._heading) * 22, b.y - Math.sin(b._heading) * 22, 1, '#ffd98a', 1, 4); }
        } else { b.x += b.vx * dt; b.y += b.vy * dt; }

        if (_marchCutsShot(b, _marchAx, _marchAy, b.size || 4)) { bullets.splice(i, 1); continue; }
        if (b.y < -b.size || b.y > canvas.height + b.size || b.x < -b.size || b.x > canvas.width + b.size) { bullets.splice(i, 1); continue; }

        // Uriel's death barrier blocks everything player-side: normal
        // bullets die on contact, piercing bullets stop instead of passing through.
        if (typeof _urielBarrierBlocksPoint === 'function' && _urielBarrierBlocksPoint(b.x, b.y)) { bullets.splice(i, 1); continue; }

        _queryEnemyGrid(_enemyGrid, b.x, b.y, _gridCandidates);
        for (let enemy of _gridCandidates) {
            let enemyRadius = enemy.type.startsWith('enemy_bullet') ? enemy.size : enemy.size / 2;
            if (Math.hypot(enemy.x - b.x, enemy.y - b.y) < enemyRadius + b.size) {

                // URIEL MID-CAMOUFLAGE: fully invisible and untargetable. Its
                // own absolute Iron Body would've silently eaten the hit
                // anyway, but not skipping the collision outright still
                // consumed the bullet and spawned Iron Body's gold particles
                // at its exact position, betraying a spot that's supposed to
                // be completely hidden.
                if (enemy._stealthed) { continue; }
                // ABYSSAL CHAIN: piercing, immune to all player attacks
                if (enemy.type === 'abyssal_chain') { continue; }
                // VEILSHROUD ECHO: untargetable / immune
                if (enemy.type === 'veilshroud_echo') { continue; }
                // CORONATION: apostle is immortal and untargetable
                if (enemy.inCoronation) { continue; }
                if (enemy.type === 'leviathan' && enemy.afoShieldActive) {
                    enemy.afoHitCount = (enemy.afoHitCount || 0) + 1;
                    createParticles(b.x, b.y, 2, '#00e5ff', 1, 3);
                    bullets.splice(i, 1);
                    break;
                }

                // MARCHOSIAS ARC BARRIER CHECK — true damage bypasses barrier
                if (enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0 && !b.isTrueDamage) {
                    if (checkMarchosiasArcBarrier(enemy, b, b.x, b.y)) {
                        bullets.splice(i, 1);
                        break;
                    }
                }

                if (b.type === 'player_charged') {
                    if (!b.hitEnemies) b.hitEnemies = [];
                    if (b.hitEnemies.includes(enemy)) continue;
                    // b.damage holds the charge multiplier (1-10, see
                    // fireChargedBullet). Small target-Max-HP term kept
                    // deliberately (per AanSensei): a deliberate hold-and-release
                    // burst is exactly the kind of anti-tank tool meant to keep some.
                    dealDamage(enemy, { damage: 0.08 * player.atk * b.damage, percentDamage: 0.006 * b.damage, type: 'player_charged', _aqPole: b._aqPole });
                    b.hitEnemies.push(enemy);
                } else {
                    if (b._spear && b._hitList.indexOf(enemy) !== -1) continue;
                    if (b.isPiercing && b.hitEnemies) {
                        if (b.hitEnemies.includes(enemy)) continue;
                        b.hitEnemies.push(enemy);
                    }

                    const _preHitHp = enemy.hp, _preHitShield = enemy.shield || 0;
                    // spears do a quarter of their damage to Goliath
                    const _spearFullDmg = b.damage, _spearGoliath = b._spear && enemy.type === 'goliath';
                    if (_spearGoliath) b.damage = _spearFullDmg * 0.25;
                    dealDamage(enemy, b);
                    if (_spearGoliath) b.damage = _spearFullDmg;

                    // docs/combat-scaling-rebalance.md Part 3: min(0.02A, 1%
                    // own T), and only when this hit actually landed (real
                    // HP/shield loss), not unconditionally on every collision
                    // even if the hit was fully blocked or evaded.
                    const _actualLoss = (_preHitHp - enemy.hp) + (_preHitShield - (enemy.shield || 0));
                    if (b.type === 'sentinel_special' && b.sourceSentinel && b.sourceSentinel.hp > 0 && _actualLoss > 0) {
                        const _healAmt = b.sourceSentinel.maxHp * (b._healPct || 0.02);
                        b.sourceSentinel.hp = Math.min(b.sourceSentinel.maxHp, b.sourceSentinel.hp + _healAmt);
                        createParticles(b.sourceSentinel.x, b.sourceSentinel.y, 5, 'lime', 1, 3);
                    }

                    // a spear goes on through up to 3 enemies (4 with a full swarm of twelve), turning to the next one after each hit
                    if (b._spear) {
                        b._hitList.push(enemy);
                        _spearImpact(b.x, b.y, b._volley);
                        b._through--;
                        if (b._through <= 0) bullets.splice(i, 1); else b.target = _spearNextTarget(b);
                        break;
                    }

                    if ((b.type === 'player_auto' || b.type === 'sentinel_auto') && enemy.hp > 0) {
                        const _hn = performance.now();

                        if (b._muiTenVangCrit && enemy.hp > 0) {
                            // docs/combat-scaling-rebalance.md Part 5: normal hit + 2x payload (was +3x)
                            dealDamage(enemy, { damage: b.damage * 2, percentDamage: (b.percentDamage || 0) * 2, isTrueDamage: true, _noBase60: true, type: b.type });
                            // +2 stacks via applyVulnerability (not a direct field set) so this
                            // respects goliath's true-dmg-window cooldown like every other source
                            applyVulnerability(enemy);
                            applyVulnerability(enemy);
                            enemy.vulnEndTime = Math.max(enemy.vulnEndTime || 0, _hn + 5000); // longer duration bonus, kept from before
                            enemy._rootEnd = _hn + 1000;
                            enemy._silencedEnd = _hn + 1000;
                            createParticles(enemy.x, enemy.y, 20, '#ffd700', 3, 8);
                        }
                    }

                    // Leviathan bullets can pop even piercing player/sentinel
                    // shots on contact — regular enemies' bullets don't have
                    // this, a piercing shot normally passes straight through.
                    const _leviathanBulletPop = enemy.type === 'enemy_bullet' && enemy.ownerRef && enemy.ownerRef.type === 'leviathan'
                        && (b.type === 'player_auto' || b.type === 'sentinel_auto');
                    if (!b.isPiercing || _leviathanBulletPop) {
                        bullets.splice(i, 1);
                        break;
                    }
                }
            }
        }
    }

    _profChk.push(performance.now()); // end of wave-system/sigil-passives/bullets-collision
    _profChk3.push(performance.now());
    const _profChk3Total = _profChk3[_profChk3.length - 1] - _profChk3[0];
    if (_profChk3Total > 30) {
        const _labels3 = ['waveSystem', 'sigilPassives', 'bulletCapTrim', 'gridBuild', 'bulletsCollisionLoop'];
        const _parts3 = [];
        for (let i = 0; i < _labels3.length; i++) _parts3.push(_labels3[i] + ' ' + (_profChk3[i + 1] - _profChk3[i]).toFixed(0) + 'ms');
        if (window._runGameMode !== 'showdown' || window._debugSessionActive) console.warn('[PROF3] wave+sigil+bulletsLoop ' + _profChk3Total.toFixed(0) + 'ms — ' + _parts3.join(', ') + ' (bullets=' + bullets.length + ', enemies=' + enemies.length + ')');
    }
    // Removes expired entries in place instead of `.filter()`ing into a
    // brand new array every single frame — these 3 lists run unconditionally
    // every frame regardless of what's happening in the run, so the extra
    // array allocation was a steady source of GC pressure (particle objects
    // themselves were already pooled via _releaseParticle, only the
    // container array wasn't).
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.lifetime -= deltaTime;
        if (p.lifetime <= 0) { _releaseParticle(p); particles.splice(i, 1); }
    }
    for (let i = explosions.length - 1; i >= 0; i--) {
        if ((explosions[i].lifetime -= deltaTime) <= 0) explosions.splice(i, 1);
    }
    for (let i = chainLightningEffects.length - 1; i >= 0; i--) {
        if ((chainLightningEffects[i].lifetime -= deltaTime) <= 0) chainLightningEffects.splice(i, 1);
    }
    for (let i = marchoDeathBursts.length - 1; i >= 0; i--) {
        if ((marchoDeathBursts[i].lifetime -= deltaTime) <= 0) marchoDeathBursts.splice(i, 1);
    }
    for (let i = marchoBarrierBursts.length - 1; i >= 0; i--) {
        if ((marchoBarrierBursts[i].lifetime -= deltaTime) <= 0) marchoBarrierBursts.splice(i, 1);
    }
    for (let i = raphaelDeathBursts.length - 1; i >= 0; i--) {
        if ((raphaelDeathBursts[i].lifetime -= deltaTime) <= 0) raphaelDeathBursts.splice(i, 1);
    }

    updateSentinels(deltaTime);
    _grantTimelineFavorSentinels();
    // Blessing of the Primordial: passive while Phōtokrystos is active.
    // now also spaceships - any ally-wide buff not tied to sentinel-squad
    // stuff (Vanguard Network, Herd Mentality, recoil) applies to them too
    const _photoActive = typeof spirits !== 'undefined' && spirits.some(s => s.isPhotokrystos && !s._done);
    const _levOnField = enemies.some(e => e.type === 'leviathan' && e.hp > 0);
    const _allyUnits = _updateAllyScratch;
    let allyCount = 0;
    for (let i = 0; i < sentinels.length; i++) _allyUnits[allyCount++] = sentinels[i];
    for (let i = 0; i < window.skillDSpaceships.length; i++) _allyUnits[allyCount++] = window.skillDSpaceships[i];
    const squad = window._yuushaSquad;
    if (squad) for (let i = 0; i < squad.length; i++) if (squad[i].hp > 0) _allyUnits[allyCount++] = squad[i];
    _allyUnits.length = allyCount;
    _allyUnits.forEach(s => {
        // Base blessing DR: +10%, +5% more if Leviathan on field (docs/combat-scaling-rebalance.md Part 3)
        s._blessingDR = _photoActive ? (0.10 + (_levOnField ? 0.05 : 0)) : 0;
        s._blessingDmg = _photoActive ? 0.15 : 0;
        // Keep _blessingShield in sync, can't exceed actual shield
        if (s._blessingShield && s._blessingShield > (s.shield || 0)) {
            s._blessingShield = s.shield || 0;
        }
        if (!_photoActive) s._blessingShield = 0;
    });
    if (_photoActive) {
        // Leviathan on field: one min(0.40A, 15% T) shield grant per presence
        // episode (docs/combat-scaling-rebalance.md Part 3) - the flag now
        // only resets when Leviathan actually leaves the field (below),
        // not every 3s alongside the ordinary shield tick, which used to
        // let this same grant repeat indefinitely while Leviathan stayed.
        if (_levOnField && !window._blessingLevShieldGiven) {
            window._blessingLevShieldGiven = true;
            _allyUnits.forEach(s => {
                const grant = Math.min(0.046 * player.atk, 0.15 * (s.maxHp || 100));
                _addAllyShield(s, grant);
            });
        } else if (!_levOnField) {
            window._blessingLevShieldGiven = false;
        }

        // +1.50% maxHp every 0.75s to all allied units (docs/combat-scaling-rebalance.md Part 3)
        if (!window._blessingRegenTimer) window._blessingRegenTimer = 0;
        window._blessingRegenTimer += deltaTime;
        if (window._blessingRegenTimer >= 750) {
            window._blessingRegenTimer = 0;
            const _nowBless = typeof _fxNow === 'function' ? _fxNow() : performance.now();
            _allyUnits.forEach(s => {
                if (s.hp < (s.maxHp || 100)) s._blessingHealAt = _nowBless;
                const healAmt2 = (s.maxHp || 100) * 0.015;
                s.hp = Math.min(s.maxHp || 100, s.hp + healAmt2);
            });
        }
        // Shield tops up to min(0.40A, 15% T) every 3s (docs/combat-scaling-rebalance.md Part 3)
        if (!window._blessingShieldTimer) window._blessingShieldTimer = 0;
        window._blessingShieldTimer += deltaTime;
        if (window._blessingShieldTimer >= 3000) {
            window._blessingShieldTimer = 0;
            const _nowBless = typeof _fxNow === 'function' ? _fxNow() : performance.now();
            _allyUnits.forEach(s => {
                const cap = Math.min(0.046 * player.atk, 0.15 * (s.maxHp || 100));
                const current = s._blessingShield || 0;
                const toAdd = Math.min(cap - current, cap);
                if (toAdd > 0) {
                    const actualAdded = _addAllyShield(s, toAdd);
                    s._blessingShield = Math.min(cap, current + actualAdded);
                    if (actualAdded > 0) s._blessingShieldAt = _nowBless;
                }
            });
        }
    } else {
        window._blessingShieldTimer = 0;
        window._blessingLevShieldGiven = false;
    }
    // Gaia Protection: wave-based Max HP scaling, cap +60%. sentinels +
    // spaceships both scale now (mid-match spawn catches up, see
    // spawnSkillDSpaceship)
    if (!window._sentinelHpMilestone) window._sentinelHpMilestone = 0;
    if (!window._gaiaHpBonusPct) window._gaiaHpBonusPct = 0;
    if (!window._gaiaHpCumMult) window._gaiaHpCumMult = 1;
    if (!window._gaiaLastWaveApplied) window._gaiaLastWaveApplied = 0;
    const _applyGaia = (pct) => {
        if (window._gaiaHpBonusPct >= 60) return;
        const add = Math.min(pct, 60 - window._gaiaHpBonusPct);
        const factor = 1 + add / 100;
        window._gaiaHpBonusPct += add;
        window._gaiaHpCumMult *= factor;
        [...sentinels, ...window.skillDSpaceships, ...(window._yuushaSquad || [])].forEach(s => {
            const old = s.maxHp;
            s.maxHp = Math.ceil(old * factor);
            s.hp = Math.min(s.maxHp, Math.ceil(s.hp * (s.maxHp / old)));
        });
    };
    if (_waveNumber >= 2 && window._sentinelHpMilestone < 1) {
        window._sentinelHpMilestone = 1;
        _applyGaia(5);
    }
    if (_waveNumber >= 6 && window._sentinelHpMilestone < 2) {
        window._sentinelHpMilestone = 2;
        _applyGaia(10);
    }
    if (_waveNumber >= 10 && window._sentinelHpMilestone < 3) {
        window._sentinelHpMilestone = 3;
        window._gaiaLastWaveApplied = 10;
        _applyGaia(15);
    }
    if (_waveNumber > 10 && window._gaiaHpBonusPct < 60) {
        if (window._gaiaLastWaveApplied < 10) window._gaiaLastWaveApplied = 10;
        while (window._gaiaLastWaveApplied < _waveNumber && window._gaiaHpBonusPct < 60) {
            window._gaiaLastWaveApplied++;
            _applyGaia(3);
        }
    }

    // Gaia Barrier pulse (GfJ): fires immediately on activation, then every 8s (5s after wave 10)
    // Barrier = 20% HP lost + 10% Max HP, non-stacking, replaces previous pulse; NOT part of shield
    if (!window._gfjShieldTimer) window._gfjShieldTimer = 0;
    if (!window._gfjWasActive) window._gfjWasActive = false;
    const _gaiaActive = gloryForJusticeActive || _hasBuff('giap_nguyet');
    if (_gaiaActive) {
        const _gfjJustActivated = !window._gfjWasActive;
        window._gfjWasActive = true;
        if (!_gfjJustActivated) window._gfjShieldTimer += deltaTime;
        const _gfjInterval = _waveNumber >= 10 ? 5000 : 8000;
        if (_gfjJustActivated || window._gfjShieldTimer >= _gfjInterval) {
            window._gfjShieldTimer = 0;
            const _shieldBonus = _hasBuff('giap_nguyet') ? 1.30 : 1; // docs/combat-scaling-rebalance.md Part 5
            [...sentinels, ...window.skillDSpaceships, ...(window._yuushaSquad || [])].forEach(s => {
                const lostHp = Math.max(0, Math.floor((s.maxHp || 100) - s.hp));
                // docs/combat-scaling-rebalance.md Part 3
                const newBarrier = Math.floor((lostHp * 0.20 + (s.maxHp || 100) * 0.12) * _shieldBonus);
                s._gaiaBarrier = newBarrier;
                s._gaiaBarrierMax = newBarrier;
            });
        }
    } else {
        window._gfjWasActive = false;
        window._gfjShieldTimer = 0;
    }

    _profChk.push(performance.now()); // end of sentinels+blessing+gaia section
    // Split further — the coarser "skillA-D-F+spirits+etc" bucket was the
    // dominant cost in 2 of 3 on-device samples (100-125ms), pin down
    // exactly which of these 13 calls it actually is.
    const _profChk2 = _updateProfileScratch2;
    _profChk2.length = 1; _profChk2[0] = performance.now();
    updateVulnerabilityWindows(); _profChk2.push(performance.now());
    updateSoulReaverDoT(deltaTime); _profChk2.push(performance.now());
    updateSkillA(deltaTime); _profChk2.push(performance.now());
    updateSolArrows(deltaTime); _profChk2.push(performance.now());
    updateShadowTwin(deltaTime); _profChk2.push(performance.now());
    updateShadowOrbs(deltaTime); _profChk2.push(performance.now());
    updateGateOfBabylon(deltaTime); _profChk2.push(performance.now());
    if (typeof updateSoulBlades === 'function') updateSoulBlades(deltaTime);
    updateEnumaElish(deltaTime); _profChk2.push(performance.now());
    updateMirrorLaserColumns(deltaTime); _profChk2.push(performance.now());
    updateGoldenArrowSweep(deltaTime); _profChk2.push(performance.now());
    updateDimensionalRifts(deltaTime); _profChk2.push(performance.now());
    updateScatteredProjectiles(deltaTime); _profChk2.push(performance.now());
    updateSpirits(deltaTime); _profChk2.push(performance.now());
    updateSpiritSpinners(deltaTime); _profChk2.push(performance.now());
    updateBladeArcProjectiles(deltaTime); _profChk2.push(performance.now());
    _updateGreatSageEffects(deltaTime);
    _updateTidalSurge(deltaTime);
    updateSpiritBullets(deltaTime); _profChk2.push(performance.now());
    updatePhotoBrangs(deltaTime); _profChk2.push(performance.now());
    if (window._runGameMode !== 'showdown') {
        updateSkillD(deltaTime);
        updateSkillF(deltaTime);
    }
    _profChk2.push(performance.now());
    _profChk2.push(performance.now());
    updateEnergyOrbs(deltaTime, gameElapsedTime); _profChk2.push(performance.now());
    updateTeslaCoils(deltaTime, currentTime); _profChk2.push(performance.now());
    updateTeslaBolts(deltaTime, currentTime);
    _profChk2.push(performance.now());
    updateThaelisWaves(foeMs);
    updateRaphaelWisdomOrbs(foeMs); _profChk2.push(performance.now());
    updateRaphaelWisdomZones(foeMs); _profChk2.push(performance.now());
    if (_profChk2[_profChk2.length - 1] - _profChk2[0] > 60) {
        const _labels2 = ['vulnWindows', 'soulReaverDoT', 'skillA', 'solArrows', 'shadowTwin', 'shadowOrbs', 'dimRifts', 'scatteredProj', 'spirits', 'bladeArc', 'spiritBullets', 'photoBrangs', 'skillD', 'skillF', 'energyOrbs', 'teslaCoils', 'marchosiasBlades', 'raphaelWisdomOrbs', 'raphaelWisdomZones'];
        const _parts2 = [];
        for (let _i2 = 1; _i2 < _profChk2.length; _i2++) {
            _parts2.push(_labels2[_i2 - 1] + ' ' + (_profChk2[_i2] - _profChk2[_i2 - 1]).toFixed(0) + 'ms');
        }
        if (window._runGameMode !== 'showdown' || window._debugSessionActive) console.warn('[PROF3] skills-batch ' + (_profChk2[_profChk2.length - 1] - _profChk2[0]).toFixed(0) + 'ms — ' + _parts2.join(', '));
    }

    // Update Leviathan handled inside enemies for loop above

    _piscesUpdate(deltaTime);
    _sagUpdate(deltaTime);

    _profChk.push(performance.now()); // end of updateSkillA/D/F/spirits/etc. batch
    // Goliath Absolute Verdict orb (independent object) — xuyên phá, không
    // thể bị chặn/deflect/CC (không check gì ngoài va chạm trực tiếp),
    // 35% MaxHP true damage vào Sentinel, -5 mạng người chơi.
    if (window._goliathOrbs && window._goliathOrbs.length) {
        window._goliathOrbs = window._goliathOrbs.filter(orb => {
            const capX = orb.x, capY = orb.y;
            orb.life -= foeMs;
            orb.x += orb.vx * (foeMs / 1000) * _tdBulletSpeed;
            orb.y += orb.vy * (foeMs / 1000) * _tdBulletSpeed;
            _capStopProjectile(orb, capX, capY, 'skill', true, 108);
            if (orb.life <= 0 || orb.x < -100 || orb.x > canvas.width + 100 || orb.y < -100 || orb.y > canvas.height + 100) return false;
            if (!orb._hitPlayer && Math.hypot(orb.x - player.x, orb.y - player.y) < 108 + (player.hitRadius || 15)) {
                orb._hitPlayer = true;
                // playerTakesHit() (không phải loseLife() thẳng) để tôn trọng
                // Yog-Sothoth Domain, Dream Realm né, khiên Skill A, v.v.
                const _orbAttacker = { type: 'goliath', _tdMultiHit: true };
                for (let li = 0; li < 5; li++) {
                    if (!_yuushaPierceRedirect(orb.dmg, true) && playerTakesHit(_orbAttacker) && !(typeof _muiPlayerCCImmune === 'function' && _muiPlayerCCImmune())) _goliathApplySilence(1250);
                    if (_orbAttacker._tdFavorBlocked) break;
                }
                addExplosion(orb.x, orb.y, 80, '#9d00ff');
                if (window.AudioMgr) window.AudioMgr.playSfxAt('goliath-verdict-impact', orb.x, orb.y);
                return false;
            }
            for (const s of sentinels) {
                if (s.hp > 0 && Math.hypot(orb.x - s.x, orb.y - s.y) < 108 + (s.size || 20) / 2) {
                    dealDamage(s, { damage: orb.dmg, isTrueDamage: true, _noHitSfx: true, _attackerType: 'goliath' });
                    addExplosion(orb.x, orb.y, 80, '#9d00ff');
                    if (window.AudioMgr) window.AudioMgr.playSfxAt('goliath-verdict-impact', orb.x, orb.y);
                    return false;
                }
            }
            return true;
        });
    }

    // Goliath Joker (Marchosias copy) sword projectiles (independent objects)
    if (window._goliathSwords && window._goliathSwords.length) {
        window._goliathSwords = window._goliathSwords.filter(sw => {
            sw.life -= foeMs;
            sw.x += sw.vx * (foeMs / 1000) * _tdBulletSpeed;
            sw.y += sw.vy * (foeMs / 1000) * _tdBulletSpeed;
            if (sw.life <= 0 || sw.x < -50 || sw.x > canvas.width + 50 || sw.y < -50 || sw.y > canvas.height + 50) return false;
            if (Math.hypot(sw.x - player.x, sw.y - player.y) < (sw.radius || 88) + (player.hitRadius || 15)) {
                const _yHitsAlready = (sw.hitEnemies || []).length;
                const _yCoeff = _yHitsAlready === 0 ? 0.675 : _yHitsAlready === 1 ? 0.575 : 0.525;
                if (!_yuushaPierceRedirect(_yCoeff * (sw.atk || 0), false) && playerTakesHit({ type: 'goliath' }) && !(typeof _muiPlayerCCImmune === 'function' && _muiPlayerCCImmune())) _goliathApplySilence();
                addExplosion(sw.x, sw.y, 50, '#ff8c1a');
                if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', sw.x, sw.y);
                return false;
            }
            // Sentinel: ĐÚNG công thức thật (updateMarchosiasBlades) — 27%/
            // 23%/21% Max HP giảm dần theo thứ tự Sentinel bị trúng, xuyên qua
            // (không biến mất) như đúng bản gốc, chỉ trừ đúng 1 lần/Sentinel.
            if (!sw.hitEnemies) sw.hitEnemies = [];
            for (const s of sentinels) {
                if (!sw.hitEnemies.includes(s) && Math.hypot(sw.x - s.x, sw.y - s.y) < (sw.radius || 88) + s.size) {
                    const hitsAlready = sw.hitEnemies.length;
                    const coeff = hitsAlready === 0 ? 0.675 : hitsAlready === 1 ? 0.575 : 0.525;
                    dealDamage(s, { damage: coeff * (sw.atk || 0), _noHitSfx: true, _attackerType: 'goliath' });
                    sw.hitEnemies.push(s);
                    addExplosion(s.x, s.y, 20, '#ff6600');
                    if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', s.x, s.y);
                }
            }
            return true;
        });
    }

    // Goliath Corrupted Meteor (independent objects) — trúng người chơi trừ
    // 1 mạng qua playerTakesHit() (tôn trọng mọi lớp bảo vệ), trúng Sentinel
    // thì nổ gây sát thương lan 25% Max HP true damage cho các Sentinel gần đó.
    if (window._goliathMeteors && window._goliathMeteors.length) {
        window._goliathMeteors = window._goliathMeteors.filter(m => {
            const capX = m.x, capY = m.y;
            m.life -= foeMs;
            m.x += m.vx * (foeMs / 1000) * _tdBulletSpeed;
            m.y += m.vy * (foeMs / 1000) * _tdBulletSpeed;
            _capStopProjectile(m, capX, capY, 'skill', true, 46);
            if (m.life <= 0 || m.x < -80 || m.x > canvas.width + 80 || m.y < -80 || m.y > canvas.height + 80) return false;
            if (Math.hypot(m.x - player.x, m.y - player.y) < 46 + (player.hitRadius || 15)) {
                if (!_yuushaPierceRedirect(0.625 * (m.atk || 0), true) && playerTakesHit({ type: 'goliath' }) && !(typeof _muiPlayerCCImmune === 'function' && _muiPlayerCCImmune())) _goliathApplySilence();
                addExplosion(m.x, m.y, 70, '#f59e0b');
                if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', m.x, m.y);
                return false;
            }
            for (const s of sentinels) {
                if (s.hp > 0 && Math.hypot(m.x - s.x, m.y - s.y) < 46 + (s.size || 20) / 2) {
                    addExplosion(m.x, m.y, 90, '#f59e0b');
                    if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', m.x, m.y);
                    sentinels.forEach(s2 => {
                        if (s2.hp > 0 && Math.hypot(m.x - s2.x, m.y - s2.y) < 140) {
                            // ATK category (docs/combat-scaling-rebalance.md Part 2):
                            // fixes a pre-existing bug where this call had no `damage`
                            // field, so the shared resolver added undefined and the
                            // final damage came out nonfinite.
                            dealDamage(s2, { damage: 0.625 * (m.atk || 0), isTrueDamage: true, _noHitSfx: true, _attackerType: 'goliath' });
                        }
                    });
                    return false;
                }
            }
            return true;
        });
    }

    // Endless Echo ghosts replay a recorded player path. a hit costs 1 life via
    // playerTakesHit like the meteor does. a ghost only hurts once it is running
    // its path: before that it is flying out of Kanade's palm or waiting its turn.
    if (window._goliathEchoes && window._goliathEchoes.length) {
        window._goliathEchoes = window._goliathEchoes.filter(g => {
            if (g._slashed) return false;
            if (!g.owner || g.owner._deathPhase || !enemies.includes(g.owner)) return false;
            g.age += deltaTime;
            if (g.age < g.startAt) {
                const f = Math.min(1, g.age / GOLIATH_ECHO_FLIGHT_MS);
                const e = f * f * (3 - 2 * f);
                g.x = g.ox + (g.path[0].x - g.ox) * e;
                g.y = g.oy + (g.path[0].y - g.oy) * e;
                _trySlashEchoBySweep(g);
                _trySlashEchoByProjectiles(g);
                return !g._slashed;
            }
            g.t += deltaTime * GOLIATH_ECHO_GHOST_SPEED;
            if (g.t >= (g.path.length - 1) * GOLIATH_ECHO_SAMPLE_MS) {
                const end = g.path[g.path.length - 1];
                _echoQueueBurst(end.x, end.y, currentTime, false); return false;
            }
            const p = _goliathEchoPointAt(g.path, g.t);
            g.x = p.x; g.y = p.y;
            _trySlashEchoBySweep(g);
            _trySlashEchoByProjectiles(g);
            if (g._slashed) return false;
            if (Math.hypot(g.x - player.x, g.y - player.y) < GOLIATH_ECHO_HIT_RADIUS + (player.hitRadius || 15)) {
                if (!_yuushaPierceRedirect(0.625 * (g.atk || 0), true) && playerTakesHit({ type: 'goliath' }) && !(typeof _muiPlayerCCImmune === 'function' && _muiPlayerCCImmune())) _goliathApplySilence();
                _echoQueueBurst(player.x, player.y, currentTime, true);
                addExplosion(g.x, g.y, 60, '#a855f7');
                if (window.AudioMgr) window.AudioMgr.playSfxAt('metal-hit', g.x, g.y);
                return false;
            }
            return true;
        });
    }

    // Leviathan Perseverance beams (independent objects)
    if (!window._levPersBeams) window._levPersBeams = [];
    if (window._levPersBeams.length) window._levPersBeams = window._levPersBeams.filter(beam => {
        if (beam.done) return false;
        const now2 = performance.now();
        const elapsed = now2 - beam.sweepStart;
        const progress = Math.min(1, elapsed / beam.duration); // 0→1 in 1800ms
        // 360° sweep: -π → +π
        beam.sweepCurrent = beam.sweepOrigin + progress * Math.PI * 2;
        beam.progress = progress;

        // Reset player hit flag each full rotation start
        if (progress < 0.02) beam.hitPlayer = false;

        // Angular hit check từ beam origin
        const angHit = (px, py, halfDeg) => {
            const tx = px - beam.ox, ty = py - beam.oy;
            if (tx * tx + ty * ty < 4) return false;
            let diff = Math.atan2(ty, tx) - beam.sweepCurrent;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            return Math.abs(diff) < (halfDeg * Math.PI / 180);
        };

        // The sweep only burns ordinary shots in its path.
        bullets = bullets.filter(b => !_isOrdinaryShot(b) || !angHit(b.x, b.y, 14) || _capBlocksSource(beam, b));

        // Hit sentinels, route qua Vanguard Network nếu active, else direct true damage
        if (!beam.hitSentinels) beam.hitSentinels = new Map();
        const nowMs2 = performance.now();
        if (!beam.id) beam.id = 'pers_' + nowMs2;
        const ownerHits = Math.min(250, beam.ownerRef ? (beam.ownerRef.afoHitCount || 0) : 0);
        // ATK category (docs/combat-scaling-rebalance.md Part 2): charge from
        // hit count still saturates the same way, basis is now the
        // Leviathan's own atk instead of the target's maxHp.
        const _persAtk = (beam.ownerRef && beam.ownerRef.atk) || 0;

        // Hit player
        if (angHit(player.x, player.y, 18)) {
            if (!beam.hitPlayer) {
                beam.hitPlayer = true;
                if (!_yuushaPierceRedirect(_persAtk * Math.min(5 / 6, ownerHits / 12), true, beam)) playerTakesHit(beam);
            }
        } else {
            beam.hitPlayer = false;
        }
        sentinels.forEach(s => {
            if (angHit(s.x, s.y, 20) && !_capBlocksSource(beam, s)) {
                const last = beam.hitSentinels.get(s) || 0;
                if (nowMs2 - last > 80) {
                    beam.hitSentinels.set(s, nowMs2);
                    const dmg = _persAtk * Math.min(5 / 6, ownerHits / 12);

                    if (sentinels.length >= 5) {
                        // Vanguard Network: dùng beam.id làm sourceTag cho AoE dampening
                        // Unified to true damage, same route as the direct branch below.
                        _applyVanguardDamage(dmg, beam.id, true, s, 'leviathan', false, beam);
                    } else {
                        // Trực tiếp (< 5 sentinels)
                        if (!(s.ironBody && nowMs2 < s.ironBodyEnd)) {
                            // True damage bypasses Gaia consistently (docs/combat-scaling-rebalance.md Part 3)
                            const _levDmg = typeof _thinMLink === 'function' ? _thinMLink(s, dmg, beam) : dmg;
                            s.hp = Math.max(0, s.hp - _levDmg);
                            _recordStat('enemyDamage', 'Leviathan', _levDmg);
                            if (s.hp <= 0) s._markedForDeath = true;
                        }
                    }
                    // Visual effect
                    addExplosion(s.x, s.y, s.size * 0.9, '#ff2200');
                    for (let p = 0; p < 6; p++) {
                        const a = beam.sweepCurrent + (Math.random() - 0.5) * 0.9;
                        particles.push({
                            x: s.x, y: s.y,
                            vx: Math.cos(a) * (3 + Math.random() * 6),
                            vy: Math.sin(a) * (3 + Math.random() * 6),
                            color: p < 2 ? '#ffffff' : '#ff3300',
                            size: 2 + Math.random() * 3,
                            lifetime: 200 + Math.random() * 100, maxLifetime: 300
                        });
                    }
                }
            }
        });

        if (progress >= 1) {
            beam.done = true;
            if (beam.ownerRef && !beam.ownerRef._deathLaserSpawned) {
                beam.ownerRef.perseveranceCooldown = performance.now() + 2000;
            }
            return false;
        }
        return true;
    });

    // Leviathan death lasers (independent objects)
    if (!window._levDeathLasers) window._levDeathLasers = [];
    // handleEnemyKill() fires the instant hp hits 0 — the same frame this
    // sequence spawns, well before the ~2.1s of wings-aiming-then-firing
    // actually plays out — so the death burst can't be triggered from
    // there without showing up before the lasers even fire. Instead, fire
    // it here, the moment the last of this instance's own lasers finishes
    // (matched by ownerRef, since multiple Leviathans could die at once).
    const _levDeathLasersBefore = window._levDeathLasers;
    window._levDeathLasers = window._levDeathLasers.filter(laser => {
        laser.elapsed = (laser.elapsed || 0) + foeMs;
        const warnTime = laser.warnTime || 1200;
        const activeTime = laser.activeTime || 800;
        const isActive = laser.elapsed >= warnTime;
        const elapsedSinceFire = laser.elapsed - warnTime;
        const isDone = laser.elapsed >= warnTime + activeTime;
        if (isDone) return false;

        // Only deal damage during active phase
        if (isActive) {
            if (window._levDeathLaserSoundPending) {
                window._levDeathLaserSoundPending = false;
                if (window.AudioMgr) window.AudioMgr.playSfxAt('laser-fire', laser.ox, laser.oy);
            }
            const dx = Math.cos(laser.angle), dy = Math.sin(laser.angle);

            // Angular hit: reliable at any distance
            const angHitLaser = (px, py, halfDeg) => {
                const tx = px - laser.ox, ty = py - laser.oy;
                const proj = tx * dx + ty * dy;
                if (proj < 0) return false;
                const dist = Math.hypot(tx, ty);
                if (dist < 1) return true;
                return (proj / dist) >= Math.cos(halfDeg * Math.PI / 180);
            };

            // Hit sentinels, true damage: (hits/2) × (1%→3%), cap 50%
            if (!laser.hitSentinels) laser.hitSentinels = new Set();
            if (!laser.id) laser.id = 'lastrites_' + laser.angle.toFixed(4);
            const hits = laser.levHits || 1;
            // Own-Max-HP category (docs/combat-scaling-rebalance.md Part 2):
            // Hs read straight off ownerRef, which outlives the Leviathan's
            // own removal from the enemies array (its fields stay intact).
            const _lastRitesHs = _enemyHs(laser.ownerRef || {});

            // Hit player (pixel distance OK, player is large target).
            // Only the shot itself, the first 150ms after it fires, costs a
            // life, and only 1 for the whole volley. Touching the beam after
            // that just slows 30% and silences, refreshed while on it for 1s.
            const perpPlayer = Math.abs((player.x - laser.ox) * dy - (player.y - laser.oy) * dx);
            const inShot = !laser._shotDone || elapsedSinceFire < 150;
            laser._shotDone = true;
            if (perpPlayer < player.hitRadius + 25 && !_capBlocksSource(laser, player)) {
                const owner = laser.ownerRef || laser;
                if (inShot) {
                    if (!owner._deathShotHitPlayer) {
                        owner._deathShotHitPlayer = true;
                        if (!_yuushaPierceRedirect(_lastRitesHs * Math.min(0.01375, 0.000375 * hits), true, laser)) playerTakesHit(laser);
                    }
                } else {
                    if (!(typeof _muiPlayerCCImmune === 'function' && _muiPlayerCCImmune())) {
                        player._levLaserSlowEnd = currentTime + 1000;
                        player._silenced = true;
                        player._silenceEnd = Math.max(player._silenceEnd || 0, currentTime + 1000);
                    }
                }
            }

            sentinels.forEach(s => {
                if (!laser.hitSentinels.has(s) && angHitLaser(s.x, s.y, 15) && !_capBlocksSource(laser, s)) {
                    laser.hitSentinels.add(s);
                    const dmg = _lastRitesHs * Math.min(0.01375, 0.000375 * hits);
                    if (sentinels.length >= 5) {
                        // Resolved as true damage on every route per spec.
                        _applyVanguardDamage(dmg, laser.id, true, s, 'leviathan', false, laser);
                    } else {
                        if (!(s.ironBody && performance.now() < s.ironBodyEnd)) {
                            // True damage bypasses Gaia consistently (docs/combat-scaling-rebalance.md Part 3)
                            const _levBeamDmg = typeof _thinMLink === 'function' ? _thinMLink(s, dmg, laser) : dmg;
                            s.hp = Math.max(0, s.hp - _levBeamDmg);
                            if (s.hp <= 0) s._markedForDeath = true;
                        }
                    }
                }
            });
        }
        return true;
    });
    if (_levDeathLasersBefore.length) {
        const _stillOwners = new Set(window._levDeathLasers.map(l => l.ownerRef).filter(Boolean));
        const _finishedOwners = new Set(_levDeathLasersBefore.map(l => l.ownerRef).filter(o => o && !_stillOwners.has(o)));
        _finishedOwners.forEach(owner => {
            if (!window._levDeathBursts) window._levDeathBursts = [];
            window._levDeathBursts.push({ x: owner.x, y: owner.y, size: owner.size, spawnAt: performance.now(), duration: 1300, _seed: Math.random() * Math.PI * 2 });
            _setShake(20, 550);
            if (window.AudioMgr) {
                window.AudioMgr.playSfxAt('leviathan-death-roar', owner.x, owner.y);
                window.AudioMgr.stopLeviathanIdle();
            }
        });
    }

    if (screenShake.duration > 0) screenShake.duration -= deltaTime;

    // Veilshroud lightning effects (visual timer decay)
    if (!window._veilshroudLightnings) window._veilshroudLightnings = [];
    if (window._veilshroudLightnings.length) window._veilshroudLightnings = window._veilshroudLightnings.filter(lt => {
        lt.life -= deltaTime;
        return lt.life > 0;
    });

    // Veilshroud pending Void Strikes (persist after host death)
    if (!window._veilshroudPendingStrikes) window._veilshroudPendingStrikes = [];
    if (window._veilshroudPendingStrikes.length) window._veilshroudPendingStrikes = window._veilshroudPendingStrikes.filter(ps => {
        ps.countdown += deltaTime;
        if (ps.countdown >= ps.duration) {
            _veilshroudStrike({ x: ps.originX, y: ps.originY, type: 'veilshroud', lightningTargetX: ps.targetX, lightningTargetY: ps.targetY, lightningTarget2X: ps.targetX2, lightningTarget2Y: ps.targetY2, lightningTargetKind: ps.kind1, lightningTarget2Kind: ps.kind2, atk: ps.atk });
            return false;
        }
        return true;
    });

    // Veilshroud Phantom Portal: apostle spawn telegraphs (dark patch marking
    // where each one will appear, resolved into a real apostle once the
    // countdown ends)
    if (!window._veilshroudPendingApostles) window._veilshroudPendingApostles = [];
    if (window._veilshroudPendingApostles.length) window._veilshroudPendingApostles = window._veilshroudPendingApostles.filter(pa => {
        pa.countdown -= deltaTime;
        if (pa.countdown <= 0) {
            enemies.push({
                x: pa.x, y: pa.y, size: pa.size,
                speed: (1 + Math.random() * 2) * 0.8 * 0.9, // 10% slower than a normal wave Apostle
                hp: pa.hp, maxHp: pa.hp,
                isTargetedByA: false, hitBySkillF: false, laserHit: false, shield: 0,
                type: 'apostle', shootTimer: 1000,
            });
            addExplosion(pa.x, pa.y, pa.size * 1.1, '#aa44ff');
            createParticles(pa.x, pa.y, 16, '#cc66ff', 2, 7);
            createParticles(pa.x, pa.y, 8, '#ffffff', 1, 5);
            return false;
        }
        return true;
    });

    // Veilshroud echo explosion zones
    if (!window._veilshroudExplosions) window._veilshroudExplosions = [];
    if (window._veilshroudExplosions.length) window._veilshroudExplosions = window._veilshroudExplosions.filter(ez => {
        ez.life -= foeMs;
        ez._shockwaveAge = (ez._shockwaveAge || 0) + foeMs;
        ez.tickTimer += foeMs;
        if (ez.tickTimer >= ez.tickInterval) {
            ez.tickTimer -= ez.tickInterval;
            ez.hitPlayerThisTick = false;

            // Damage ticks: sentinels
            for (const s of sentinels) {
                if (Math.hypot(s.x - ez.x, s.y - ez.y) < ez.radius && !_capBlocksSource(ez, s, 'area')) {
                    // 1.5% of the host's scaled HP per tick, about 6% of a Sentinel's Max HP early in a run
                    const dmg = 0.015 * (ez.hs || 0);
                    dealDamage(s, { damage: dmg, percentDamage: 0, _vanguardTag: 'veil_echo_expl', _capSource: ez, _capKind: 'area' });
                    createParticles(s.x, s.y, 6, '#cc44ff', 1, 4);
                }
            }
            // Damage ticks: player, visual hit only, no life loss
            if (!ez.hitPlayerThisTick && Math.hypot(player.x - ez.x, player.y - ez.y) < ez.radius && !_capBlocksSource(ez, player, 'area')) {
                ez.hitPlayerThisTick = true;
                createParticles(player.x, player.y, 8, '#cc44ff', 2, 6);
            }
        }
        return ez.life > 0;
    });

    if (typeof _updateUrielEffects === 'function') _updateUrielEffects(foeMs);
    if (typeof _urielBarrierSwallow === 'function') _urielBarrierSwallow();

    _profChk.push(performance.now()); // end of leviathan beams/veilshroud fx tail
    const _profTotal = _profChk[_profChk.length - 1] - _profChk[0];
    if (_profTotal > 80) {
        const _labels = ['pre+autoshot', 'laserSection', 'enemiesLoop', 'wave+sigil+bulletsLoop', 'sentinels+blessing+gaia', 'skillA-D-F+spirits+etc', 'levBeams+veilshroudFx'];
        const _parts = [];
        for (let _i = 1; _i < _profChk.length; _i++) {
            _parts.push(_labels[_i - 1] + ' ' + (_profChk[_i] - _profChk[_i - 1]).toFixed(0) + 'ms');
        }
        if (window._runGameMode !== 'showdown' || window._debugSessionActive) console.warn('[PROF2] update ' + _profTotal.toFixed(0) + 'ms — ' + _parts.join(', '));
    }
}

// Nominal roster timeline. Admission limits can extend it while enemies live.
const WAVE_SPAWN_DURATION = 36000;
const WAVE_REST_DURATION = 4000;
const WAVE_TEMPLATES = [
    { normals: 32, abnormals: 0,  elites: 0,  dominators: 0 },
    { normals: 38, abnormals: 6,  elites: 4,  dominators: 0 },
    { normals: 40, abnormals: 7,  elites: 6,  dominators: 2 },
    { normals: 44, abnormals: 8,  elites: 7,  dominators: 3 },
    { normals: 48, abnormals: 9,  elites: 8,  dominators: 4 },
    { normals: 52, abnormals: 11, elites: 9,  dominators: 5 },
    { normals: 56, abnormals: 12, elites: 10, dominators: 6 },
    { normals: 60, abnormals: 13, elites: 11, dominators: 7 },
    { normals: 64, abnormals: 14, elites: 12, dominators: 8 },
];

function _getWaveTemplate(waveNum) {
    if (waveNum <= WAVE_TEMPLATES.length) return WAVE_TEMPLATES[waveNum - 1];
    const extra = waveNum - WAVE_TEMPLATES.length;
    const last = WAVE_TEMPLATES[WAVE_TEMPLATES.length - 1];
    return {
        normals:    last.normals    + extra * 5,
        abnormals:  last.abnormals  + extra,
        elites:     last.elites     + extra,
        dominators: last.dominators + extra,
    };
}

function _buildWaveQueue(waveNum) {
    // Warm the next roster during the preceding wave.
    if (window.AudioMgr) {
        const next = _getWaveTemplate(waveNum + 1);
        if (next.abnormals) ['marchosias', 'veilshroud', 'uriel'].forEach(AudioMgr.prepareEnemy);
        if (next.elites) ['thaelis', 'raphael', 'egregor', 'ammit'].forEach(AudioMgr.prepareEnemy);
        if (next.dominators) ['dargruel', 'leviathan'].forEach(AudioMgr.prepareEnemy);
        if ((waveNum + 1) % 5 === 0) ['goliath', 'kanade'].forEach(AudioMgr.prepareEnemy);
    }
    const tmpl = _getWaveTemplate(waveNum);
    // Wave 1 is Apostles only (no abnormals/elites/dominators) - no reason
    // to stretch that across the full window, so it crams into 15s instead.
    const T = waveNum === 1 ? 15000 : WAVE_SPAWN_DURATION;
    const queue = [];

    // Normals: trickle mix throughout the full window
    let remaining = tmpl.normals;
    const events = [];
    while (remaining > 0) {
        const isBurst = remaining >= 3 && Math.random() < 0.38;
        const count = isBurst ? Math.min(remaining, 2 + Math.floor(Math.random() * 3)) : 1;
        events.push(count);
        remaining -= count;
    }
    const normalGap = T / (events.length + 1);
    events.forEach((count, idx) => {
        const baseAt = Math.round(normalGap * (idx + 1));
        for (let j = 0; j < count; j++)
            queue.push({ tier: 'apostle', at: baseAt + j * 100 });
    });

    // Abnormals: 15%-72% of T, pair if 4+
    const abnPair = tmpl.abnormals >= 4;
    const abnGroups = abnPair ? Math.ceil(tmpl.abnormals / 2) : tmpl.abnormals;
    const abnStart = T * 0.15, abnEnd = T * 0.72;
    const abnSpan = abnGroups > 1 ? (abnEnd - abnStart) / (abnGroups - 1) : 0;
    for (let i = 0; i < tmpl.abnormals; i++) {
        const groupIdx = abnPair ? Math.floor(i / 2) : i;
        const pairOff = abnPair && (i % 2 === 1) ? 500 : 0;
        queue.push({ tier: 'abnormal', at: Math.round(abnStart + groupIdx * abnSpan + pairOff) });
    }

    // Elites: 20%-82% of T, min 2500ms gap so skills don't stack
    const ELITE_MIN_GAP = 2500;
    const eStart = T * 0.20, eEnd = T * 0.82;
    const eSpan = tmpl.elites > 1 ? (eEnd - eStart) / (tmpl.elites - 1) : 0;
    let eAt = 0;
    for (let i = 0; i < tmpl.elites; i++) {
        const natural = Math.round(eStart + i * eSpan);
        eAt = i === 0 ? natural : Math.max(natural, eAt + ELITE_MIN_GAP);
        queue.push({ tier: 'elite', at: eAt });
    }

    // Dominators: 35%-90% of T, min 3500ms gap
    const DOM_MIN_GAP = 3500;
    const dStart = T * 0.35, dEnd = T * 0.90;
    const dSpan = tmpl.dominators > 1 ? (dEnd - dStart) / (tmpl.dominators - 1) : 0;
    let dAt = 0;
    for (let i = 0; i < tmpl.dominators; i++) {
        const natural = Math.round(dStart + i * dSpan);
        dAt = i === 0 ? natural : Math.max(natural, dAt + DOM_MIN_GAP);
        queue.push({ tier: 'dominator', at: dAt });
    }

    // Goliath (Digiform): chỉ xuất hiện ở các wave bội số của 5 (5, 10, 15...),
    // ĐÚNG 1 LẦN mỗi wave đó, spawn NGAY khi wave vừa bắt đầu — không phải
    // giữa/cuối khung 15s spawn, và không liên quan gì tới 15s đó (đó là
    // khung spawn chung của cả wave, không phải "cooldown" riêng của Goliath).
    if (waveNum % 5 === 0) {
        queue.push({ tier: 'goliath', at: 0 });
    }

    return queue.sort((a, b) => a.at - b.at);
}

function _spawnWaveTier(tier) {
    const _now = performance.now();
    if (tier === 'abnormal') {
        const pool = [];
        if (enemies.filter(e => e.type === 'marchosias').length < 2) pool.push('marchosias');
        const vc = enemies.filter(e => e.type === 'veilshroud').length;
        const ec = enemies.filter(e => e.type === 'egregor').length;
        if (vc < 2 && ec === 0) pool.push('veilshroud');
        // Uriel: never on a Goliath wave, 5s spawn cooldown, only 1 on screen.
        if (_waveNumber % 5 !== 0 && (_now - (window._lastUrielSpawn || 0)) >= 5000
            && enemies.filter(e => e.type === 'uriel').length < 1) pool.push('uriel');
        if (!pool.length) { spawnApostle(); return; }
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick === 'marchosias') spawnMarchosias();
        else if (pick === 'uriel') spawnUriel();
        else spawnVeilshroud();
    } else if (tier === 'elite') {
        const pool = [];
        if (enemies.filter(e => e.type === 'thaelis').length < 3) pool.push('thaelis');
        if (enemies.filter(e => e.type === 'raphael').length < 2) pool.push('raphael');
        const ec = enemies.filter(e => e.type === 'egregor').length;
        const vc = enemies.filter(e => e.type === 'veilshroud').length;
        const egrOk = !window._lastEgregorKillTime || (_now - window._lastEgregorKillTime) >= 6000;
        if (ec < 1 && vc === 0 && egrOk) pool.push('egregor');
        // Ammit: never on a Goliath wave, 15s spawn cooldown, only 1 on screen.
        if (_waveNumber % 5 !== 0 && (!window._lastAmmitSpawn || _now - window._lastAmmitSpawn >= 15000)
            && enemies.filter(e => e.type === 'ammit').length < 1) pool.push('ammit');
        if (!pool.length) { spawnApostle(); return; }
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick === 'thaelis') spawnThaelis();
        else if (pick === 'raphael') spawnRaphael();
        else if (pick === 'ammit') spawnAmmit();
        else spawnEgregor();
    } else if (tier === 'dominator') {
        const pool = [];
        if (enemies.filter(e => e.type === 'dargruel').length < 2) pool.push('dargruel');
        const levOk = !window._lastLeviathanKillTime || (_now - window._lastLeviathanKillTime) >= 8000;
        if (enemies.filter(e => e.type === 'leviathan').length < 1 && levOk) pool.push('leviathan');
        if (!pool.length) { spawnApostle(); return; }
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick === 'dargruel') spawnDargruel();
        else { spawnLeviathan(); _ensureLeviathanQuota(enemies[enemies.length - 1]); }
    } else if (tier === 'goliath') {
        if (enemies.filter(e => e.type === 'goliath').length < 1) spawnGoliath();
    }
}

// The one way Goliath enters a boss wave. Called either straight from the
// wave-start branch (cutscene skipped) or from Kanade's summon beat, so both
// routes give him the same per-wave HP growth.
function _spawnWaveGoliath() {
    const _preGolLen = enemies.length;
    _spawnWaveTier('goliath');
    if (enemies.length > _preGolLen) {
        _applyWaveGrowth(enemies[_preGolLen]);
        _recordWaveSpawn('goliath');
    }
}

// Early waves retain their authored timeline; later waves use a live budget.
const _WAVE_TRICKLE_MIN = 11;

const _WAVE_SPECIAL_TYPES = new Set(['marchosias', 'veilshroud', 'uriel',
    'thaelis', 'thaelis_cocoon', 'raphael', 'egregor', 'ammit', 'dargruel', 'leviathan']);
const _WAVE_MAJOR_TYPES = new Set(['thaelis', 'thaelis_cocoon', 'raphael',
    'egregor', 'ammit', 'dargruel', 'leviathan']);

function _waveTierForType(type) {
    if (type === 'dargruel' || type === 'leviathan') return 'dominator';
    return _WAVE_MAJOR_TYPES.has(type) ? 'elite' : 'abnormal';
}

function _isLiveWaveBody(e) {
    return e.hp > 0 && !e._markedForDeath && !e.type.startsWith('enemy_bullet')
        && e.type !== 'abyssal_chain' && e.type !== 'veilshroud_echo' && e.type !== 'debug_dummy';
}

// Summoned bodies occupy space too; projectiles and immortal portals do not.
function _waveSpawnLoad() {
    const load = { bodies: 0, specials: 0, majors: 0, dominators: 0, boss: false, projectiles: 0 };
    for (const e of enemies) {
        if (e.type.startsWith('enemy_bullet')) { load.projectiles++; continue; }
        if (!_isLiveWaveBody(e)) continue;
        load.bodies++;
        if (_WAVE_SPECIAL_TYPES.has(e.type)) load.specials++;
        if (_WAVE_MAJOR_TYPES.has(e.type)) load.majors++;
        if (e.type === 'dargruel' || e.type === 'leviathan') load.dominators++;
        if (e.type === 'goliath') load.boss = true;
        // A transforming Apostle reserves its destination tier before it arrives.
        if (e.inCoronation && e._coronationType) {
            load.specials++;
            if (_WAVE_MAJOR_TYPES.has(e._coronationType)) load.majors++;
            if (e._coronationType === 'dargruel' || e._coronationType === 'leviathan') load.dominators++;
        }
    }
    return load;
}

function _canSpawnWaveTier(tier, load = _waveSpawnLoad(), replacing = false) {
    if (gameElapsedTime < _waveNextDispatchAt) return false;
    const phone = window._deviceTier === 'phone';
    const cap = _waveNumber === 1 ? (phone ? 10 : 14) : (phone ? 12 : 16);
    if (!replacing && load.bodies >= cap) return false;
    if (tier === 'apostle' || tier === 'goliath') return true;
    const specialCap = load.boss ? 3 : _waveNumber <= 2 ? 3 : _waveNumber <= 4 ? 4 : 5 + Math.min(1, Math.floor((_waveNumber - 5) / 10));
    if (load.specials >= specialCap || gameElapsedTime < _waveNextSpecialAt) return false;
    // Hold new specialist patterns while the screen already carries a dense volley.
    if (load.projectiles >= (phone ? 80 : 120)) return false;
    if (tier === 'elite' || tier === 'dominator') {
        const majorCap = load.boss || _waveNumber <= 8 ? 2 : 3;
        if (load.majors >= majorCap || gameElapsedTime < _waveNextMajorAt) return false;
    }
    if (tier === 'dominator' && (load.dominators >= (_waveNumber < 12 || load.boss ? 1 : 2)
        || gameElapsedTime < _waveNextDominatorAt)) return false;
    return true;
}

function _recordWaveSpawn(tier) {
    const boss = enemies.some(e => e.type === 'goliath' && _isLiveWaveBody(e));
    _waveNextDispatchAt = gameElapsedTime + (window._deviceTier === 'phone' ? 550 : 450);
    if (tier === 'goliath') {
        _waveNextSpecialAt = Math.max(_waveNextSpecialAt, gameElapsedTime + 6000);
    } else if (tier !== 'apostle') {
        _waveNextSpecialAt = gameElapsedTime + (boss ? 3000 : 2000);
        if (tier === 'elite' || tier === 'dominator') _waveNextMajorAt = gameElapsedTime + (boss ? 6000 : 5500);
        if (tier === 'dominator') _waveNextDominatorAt = gameElapsedTime + 12000;
    }
}

// Per-wave enemy growth, uncapped: every wave past the first permanently
// adds +20 flat MaxHP to whatever an enemy already spawns with. Applied once
// at spawn time, keyed on the wave number at that moment - an enemy that
// lives across multiple waves (which doesn't currently happen; enemies don't
// persist across a wave boundary) would NOT get retroactively bumped, only
// what's true at spawn. The matching flat-DR half of this growth lives in
// Walpurgis's own flat DR instead (_walpurgisFlatDR, js/config.js), so there
// aren't two independently-stacking flat-DR sources on the same hit.
function _applyWaveGrowth(enemy) {
    const n = Math.max(0, _waveNumber - 1);
    if (n <= 0) return;
    const hpBonus = n * 20;
    enemy.maxHp += hpBonus;
    enemy.hp += hpBonus;
}

// Spawns one enemy of a wave tier ('apostle'/'abnormal'/'elite'/
// 'dominator') and applies Goliath's Alpha "+15% MaxHP to the rest of the
// wave" buff to it when one is active. Shared by the fixed queue (waves
// 1-10) and the trickle spawner (waves 11+).
function _spawnWaveEnemyBuffed(tier) {
    const _preSpawnLen = enemies.length;
    if (tier === 'apostle') spawnApostle();
    else _spawnWaveTier(tier);
    if (enemies.length > _preSpawnLen) {
        const _ne = enemies[_preSpawnLen];
        if (window._goliathWaveHpBuff && window._goliathWaveHpBuff !== 1 && _ne.type !== 'goliath') {
            _ne.maxHp = Math.ceil(_ne.maxHp * window._goliathWaveHpBuff);
            _ne.hp = Math.ceil(_ne.hp * window._goliathWaveHpBuff);
        }
        // Fallback Apostles use their own tier, not the requested specialist tier.
        if (!window._tutorialActive && window._runGameMode !== 'showdown' && _ne.type !== 'goliath') {
            const mult = ENEMY_HP_TIER_MULT[_ne.type === 'apostle' ? 'apostle' : tier] || 1;
            _ne.maxHp = Math.ceil(_ne.maxHp * mult);
            _ne.hp = Math.ceil(_ne.hp * mult);
            if (_ne.type === 'marchosias' && _ne.arcBarrier) {
                _ne.arcBarrier.maxHp = Math.ceil(_ne.arcBarrier.maxHp * mult);
                _ne.arcBarrier.hp = Math.ceil(_ne.arcBarrier.hp * mult);
            }
        }
        _applyWaveGrowth(_ne);
        // Rolled last, so the +20% Max HP sits on top of the wave growth and
        // Goliath's Alpha buff rather than being multiplied by them after.
        _tryAdminBlessing(_ne);
        _recordWaveSpawn(tier);
        return true;
    }
    return false;
}

// Administrator's Blessing: Kanade marks an enemy on the way in. Tougher in
// every way that matters while its granted shield holds, and slower for as
// long as it lives. Split from the roll below so the debug console can force
// it onto any enemy without also bypassing the wave gate for real runs.
function _applyAdminBlessing(enemy) {
    if (!enemy || enemy._adminBlessing) return false;
    enemy._adminBlessing = true;
    enemy._adminBlessedAt = performance.now();

    const hpBonus = Math.ceil(enemy.maxHp * ADMIN_BLESSING_HP_BONUS);
    enemy.maxHp += hpBonus;
    enemy.hp += hpBonus;

    enemy.speed = (enemy.speed || 0) * ADMIN_BLESSING_SPEED_MULT;

    // Through the shared grant so Walpurgis scaling and the 50% Max HP
    // aggregate shield cap apply to it like any other enemy shield.
    _addEnemyShield(enemy, ADMIN_BLESSING_SHIELD_BASE + ADMIN_BLESSING_SHIELD_PER_WAVE * _waveNumber);
    enemy.ironBodyHits = (enemy.ironBodyHits || 0) + ADMIN_BLESSING_IRON_BODY;
    return true;
}

// The blessing's second guard: the frame its shield is gone, however it was
// taken (a hit, a shield strip, a Vulnerability shave), it raises the same
// Iron Body layers again. Once per enemy.
function _updateAdminBlessingGuard(enemy) {
    if (!enemy._adminBlessing || enemy._adminGuardSpent || (enemy.shield || 0) > 0) return;
    enemy._adminGuardSpent = true;
    enemy.ironBodyHits = (enemy.ironBodyHits || 0) + ADMIN_BLESSING_IRON_BODY;
    createParticles(enemy.x, enemy.y, 14, '#f5d06b', 2, 7);
}

// The wave-time roll: eligible type, past the opening waves, under this
// wave's ceiling, and then the chance itself.
function _tryAdminBlessing(enemy) {
    const favor = window._administratorsFavorActive;
    if (!enemy || enemy.type === 'goliath') return false;
    if (!(ADMIN_BLESSING_TYPES[enemy.type] || (favor && _timelineFavorEligible(enemy.type)))) return false;
    if (!favor && _waveNumber < ADMIN_BLESSING_MIN_WAVE) return false;
    if (_adminBlessedThisWave >= ADMIN_BLESSING_MAX_PER_WAVE) return false;
    if (!favor && Math.random() >= ADMIN_BLESSING_CHANCE) return false;
    if (!_applyAdminBlessing(enemy)) return false;
    _adminBlessedThisWave++;
    return true;
}

function _waveTrickleBudgetLeft() {
    const B = _waveSpawnBudget;
    return B ? B.normals + B.abnormals + B.elites + B.dominators : 0;
}

// Picks an eligible tier without discarding budget entries blocked by pressure.
function _trickleSpawnOne() {
    const B = _waveSpawnBudget;
    if (!B) return false;
    const load = _waveSpawnLoad();
    const eliteOk = B.elites > 0 && _waveLastEliteAt >= 2500 && _canSpawnWaveTier('elite', load);
    const domOk = B.dominators > 0 && _waveLastDomAt >= 3500 && _canSpawnWaveTier('dominator', load);
    const abnOk = B.abnormals > 0 && _canSpawnWaveTier('abnormal', load);
    const normalOk = B.normals > 0 && _canSpawnWaveTier('apostle', load);

    let tier = null;
    if (domOk && Math.random() < 0.5) tier = 'dominator';
    else if (eliteOk && Math.random() < 0.55) tier = 'elite';
    else if (abnOk && Math.random() < 0.5) tier = 'abnormal';
    else if (normalOk) tier = 'apostle';
    else if (abnOk) tier = 'abnormal';
    else if (eliteOk) tier = 'elite';
    else if (domOk) tier = 'dominator';
    else return false;

    if (tier === 'apostle') B.normals--;
    else if (tier === 'abnormal') B.abnormals--;
    else if (tier === 'elite') { B.elites--; _waveLastEliteAt = 0; }
    else if (tier === 'dominator') { B.dominators--; _waveLastDomAt = 0; }
    _spawnWaveEnemyBuffed(tier);
    return true;
}

// Later waves release one budget entry per beat, with short occasional lulls.
function _updateWaveTrickle(deltaTime) {
    _waveLastEliteAt += deltaTime;
    _waveLastDomAt += deltaTime;
    if (_waveTrickleBudgetLeft() <= 0) return;

    _waveNextSpawnAt -= deltaTime;
    if (_waveNextSpawnAt <= 0) {
        if (_trickleSpawnOne()) {
            _waveNextSpawnAt = Math.random() < 0.12 ? 1500 + Math.random() * 1000 : 650 + Math.random() * 350;
        } else {
            _waveNextSpawnAt = 200;
        }
    }
}

function _updateSigilPassives(now, deltaTime) {
    if (_hasBuff('doi_hinh_chien') && typeof updateYuushaParty === 'function') {
        const _yuT0 = performance.now();
        updateYuushaParty(deltaTime);
        const _yuDt = performance.now() - _yuT0;
        if (_yuDt > 10) console.warn('[YUUSHA] updateYuushaParty took ' + _yuDt.toFixed(0) + 'ms (blades=' + (window._yuushaBlades || []).length + ', projs=' + (window._yuushaProjectiles || []).length + ', zones=' + (window._yuushaDotZones || []).length + ', enemies=' + (typeof enemies !== 'undefined' ? enemies.length : '?') + ')');
    }
    if (_hasBuff('hiep_luc') && typeof _taurusUpdate === 'function') _taurusUpdate(deltaTime);
    if (typeof _thinMUpdate === 'function') _thinMUpdate(deltaTime);

    if (typeof _aqUpdate === 'function') _aqUpdate(deltaTime);


    if (_hasBuff('su_tu_hong') && gloryForJusticeActive && window._sthBurning) {
        for (const [e, burnData] of window._sthBurning.entries()) {
            if (!enemies.includes(e) || e.hp <= 0) { window._sthBurning.delete(e); continue; }
            if (now >= burnData.nextTick) {
                const stacks = Math.min(_stackCap('sunLionBurn'), Number.isFinite(burnData.stacks) ? Math.max(1, burnData.stacks) : 1);
                const dmg = LEO_BURN_ATK_PER_STACK * player.atk * stacks; // docs/combat-scaling-rebalance.md Part 5
                burnData.nextTick = now + LEO_BURN_TICK_MS;
                if (Number.isFinite(dmg)) dealDamage(e, { damage: dmg, percentDamage: 0, _isSthDot: true });
                if (_leoEnemyRank(e) > 0 && _leoCanBurn(e)) _leoChargeFate(LEO_FATE_BURN_TICK_CHARGE);
            }
            if (now >= burnData.expiry) window._sthBurning.delete(e);
        }
    }
}

function _updateWaveSystem(deltaTime, now) {
    if (_wavePhase === 'sigil_pick') return;
    if (_wavePhase === 'rest') {
        _waveRestTimer = Math.max(0, _waveRestTimer - deltaTime);
        if (_waveRestTimer <= 0) {
            _waveNumber++;
            player.atk = PLAYER_BASE_ATK * _playerAtkWaveMult(_waveNumber) * _sigilAtkMult() * _playerAtkDebuffMult() * _playerAtkBuffMult();
            if (_waveNumber >= 8 && (_waveNumber - 8) % 2 === 0) {
                _yuukiBonus = Math.min(3.00, _yuukiBonus + 0.20);
            }
            // Per AanSensei: only the target-Max-HP portion of Yuuki's bonus
            // maxes out by wave 20 (15 tiers x 0.35% = 5.25%) - the damage
            // multiplier above keeps its own original pace out to wave 36.
            if (_waveNumber >= 6 && _waveNumber <= 20) {
                _yuukiHpPctTiers = Math.min(15, _yuukiHpPctTiers + 1);
            }
            // Walpurgis (Huyết Dạ): a new stack crossed — rescale every enemy
            // already on screen by the ratio between the old and new Max HP
            // multiplier (same retroactive-rescale idiom Gaia already uses
            // for sentinels above), not just enemies spawned from here on.
            {
                const _wpStacks = _walpurgisStacks();
                const _wpPrevStacks = window._walpurgisAppliedStacks || 0;
                if (_wpStacks > _wpPrevStacks) {
                    // Reads both sides straight off _walpurgisHpMult() (config.js,
                    // takes an explicit stack count) instead of re-deriving its
                    // own copy of the per-stack formula, so the two can never
                    // drift apart.
                    const _wpRatio = _walpurgisHpMult(_wpStacks) / _walpurgisHpMult(_wpPrevStacks);
                    window._walpurgisAppliedStacks = _wpStacks;
                    enemies.forEach(e => {
                        if (e.hp <= 0 || e._markedForDeath || !e.maxHp) return;
                        if (e.type.startsWith('enemy_bullet') || e.type === 'abyssal_chain' || e.type === 'veilshroud_echo' || e.type === 'debug_dummy') return;
                        const oldMax = e.maxHp;
                        e.maxHp = Math.ceil(oldMax * _wpRatio);
                        e.hp = Math.min(e.maxHp, Math.ceil(e.hp * _wpRatio));
                    });
                }
            }
            window._goliathWaveHpBuff = 1;
            _adminBlessedThisWave = 0;
            _waveNextDispatchAt = gameElapsedTime;
            _waveNextSpecialAt = gameElapsedTime;
            _waveNextMajorAt = gameElapsedTime;
            _waveNextDominatorAt = gameElapsedTime;
            // Timeline Distortion is per boss fight, never cumulative: whatever
            // the previous milestone rolled comes off here before the next one
            // rolls its own.
            if (typeof _clearTimelineDistortion === 'function') _clearTimelineDistortion();
            if (_waveNumber % 5 === 0 && typeof _startTimelineDistortion === 'function') {
                _startTimelineDistortion(_waveNumber);
            }
            if (_waveNumber >= _WAVE_TRICKLE_MIN) {
                // Later waves spend a live budget under the same admission limits.
                const _tmpl = _getWaveTemplate(_waveNumber);
                _waveSpawnBudget = {
                    normals: _tmpl.normals, abnormals: _tmpl.abnormals,
                    elites: _tmpl.elites, dominators: _tmpl.dominators,
                };
                _waveQueue = [];
                _waveNextSpawnAt = 600;
                _waveLastEliteAt = 9999;
                _waveLastDomAt = 9999;
                // Kanade's cutscene summons him itself once its animation
                // reaches that beat; with it skipped he spawns right here as
                // he always did. The fixed queue used by waves 1-10 carries
                // its own goliath entry and no-ops if he is already out.
                if (_waveNumber % 5 === 0 && !window._kanadeCutscene) _spawnWaveGoliath();
            } else {
                _waveSpawnBudget = null;
                _waveQueue = _buildWaveQueue(_waveNumber);
            }
            _waveQueueTimer = 0;
            _wavePhase = 'spawning';
            _waveAnnouncedAt = now;
            _dauOnWaveStart();
            if (window.AudioMgr) window.AudioMgr.playSfx('new-wave');
            if (_hasBuff('than_menh')) _leoStartPetrify(LEO_FATE_WAVE_MS, false);
        }
        return;
    }
    _waveQueueTimer += deltaTime;
    if (_waveSpawnBudget) {
        _updateWaveTrickle(deltaTime);
    } else {
        // Search only due entries. Blocked specialists wait while Apostles can
        // still enter; an overdue backlog never catches up in a single frame.
        const load = _waveSpawnLoad();
        for (let i = 0; i < _waveQueue.length && _waveQueue[i].at <= _waveQueueTimer; i++) {
            if (!_canSpawnWaveTier(_waveQueue[i].tier, load)) continue;
            const entry = _waveQueue.splice(i, 1)[0];
            _spawnWaveEnemyBuffed(entry.tier);
            break;
        }
    }
    const _spawnDone = _waveSpawnBudget ? (_waveTrickleBudgetLeft() <= 0) : (_waveQueue.length === 0);
    if (_spawnDone) {
        const _living = enemies.filter(_isLiveWaveBody);
        const _alive = _living.length;
        if (_alive === 0) {
            if (window._timelineDistortion && window._timelineDistortion.id !== 'stack_overflow') _clearTimelineDistortion();
            // Debug "Spawn Wave's Full Roster" runs exactly one wave through
            // here: once it's spawned and cleared, hand control back to the
            // frozen sandbox instead of counting down into the next wave or
            // opening the wave 5/10 sigil picker.
            if (window._debugWaveRosterActive) {
                window._debugWaveRosterActive = false;
                _wavePhase = 'rest';
                _waveRestTimer = 0;
                _waveForceEndTimer = 0;
            } else if ((_waveNumber === 5 || _waveNumber === 10) && (window._playerSigils || []).length < 3 && (window._sigilPool || []).length > 0) {
                // If player died on the same frame as the boss, defeat/recap wins and no gate opens.
                if (lives > 0 && gameState === 'playing') {
                    _wavePhase = 'sigil_pick';
                    if (window.Zenith && window.Zenith.isEndlessMode()) {
                        if (!window.Zenith.startMidRunReturn()) _triggerSigilPicker();
                    } else {
                        _triggerSigilPicker();
                    }
                }
            } else {
                _wavePhase = 'rest';
                _waveRestTimer = 5000;
                _waveForceEndTimer = 0;
                if (window.AudioMgr) window.AudioMgr.playSfx('wave-clear');
            }
        } else if (_waveNumber % 5 === 0) {
            // Wave có Goliath: KHÔNG BAO GIỜ force-end — bắt buộc giết hết
            // (kể cả Goliath, dù máu rất trâu) mới qua wave. Force-end 12s
            // trước đây từng cho qua wave 5/10 dù Goliath còn sống, làm mất
            // luôn lượt chọn sigil cuối wave (chỉ trigger khi _alive === 0).
            _waveForceEndTimer = 0;
        } else {
            _waveForceEndTimer += deltaTime;
            // Only retire a stranded offscreen remainder. Combatants on the
            // field must clear before another wave can add its own roster.
            if (_waveForceEndTimer >= 45000 && _living.every(e =>
                e.y < -(e.size || 0) * 2 || e.y > canvas.height + (e.size || 0))) {
                for (const e of _living) e.hp = 0;
            }
        }
    }
}

function gameLoop(timeStamp) {
    // The title card owns the visible frame until the first gesture.
    if (window._titleDismissed === false) {
        lastTimeStamp = timeStamp;
        requestAnimationFrame(gameLoop);
        return;
    }
    if (!lastTimeStamp) lastTimeStamp = timeStamp;
    let deltaTime = timeStamp - lastTimeStamp;

    // Mobile 45fps throttle: skip frame if < 22ms since last. Settings'
    // "High FPS" toggle (default on) lets the player opt out of this and
    // run at whatever rate the browser's own rAF allows instead.
    if (typeof _platform !== 'undefined' && _platform === 'mobile' && window._highFpsEnabled !== true) {
        if (deltaTime < 22) { // ~45fps cap
            requestAnimationFrame(gameLoop);
            return;
        }
    }

    lastTimeStamp = timeStamp;
    if (window._fpsTick) window._fpsTick(timeStamp);

    // deltaTime quá lớn → tab bị ẩn hoặc máy lag → pause và reset clock
    // Only pause for a genuinely backgrounded tab (document.hidden was true
    // during the gap) — a long frame while the tab was visible the whole
    // time (e.g. Safari's known first-time WebGL texture/shader upload
    // stall, ~30x slower per API call than Chrome, right as wave 1's first
    // burst of new bullet/particle textures gets created) used to hard-pause
    // into a stuck "SYSTEM TERMINATED" screen the player had to notice and
    // manually resume from. Let the deltaTime clamp below absorb a one-time
    // foreground stall instead; only a real backgrounding still pauses.
    if (deltaTime > 500 && gameState === "playing" && !gamePaused && document.hidden
        && !(typeof window._duelPauseBlocked === 'function' && window._duelPauseBlocked())) {
        gamePaused = true;
        showPauseScreen();
    }

    // Every way out of the pause screen clears gamePaused, so this wakes the audio the pause screen suspended
    if (!gamePaused && window.AudioMgr && window.AudioMgr.isAudioSuspendedByPause && window.AudioMgr.isAudioSuspendedByPause()) window.AudioMgr.wakeAudio();
    _syncGameClock();

    const _debugSpeed = (typeof window._debugGameSpeed === 'number' && window._debugGameSpeed > 0) ? window._debugGameSpeed : 1;
    // Coarse profiling for the still-unexplained Safari FPS collapse on
    // this iPhone — confirmed present in BOTH the in-game PC and Mobile
    // platform modes, so no longer gated to _platform==='mobile'. Logs via
    // console.warn, which the F3 debug panel already captures and displays
    // on-screen, so this is visible on the phone itself with no Mac/Web
    // Inspector needed. Only logs when a frame is actually slow, so it's
    // silent during normal play.
    const _profOn = true;
    const _t0 = _profOn ? _realNow() : 0;
    if (!gamePaused && !loading && !window._sigilPicker && !window._kanadeCutscene && !window._zenithActive && !(window._hitStopUntil > performance.now())) {
        update(Math.max(0, Math.min(deltaTime, 50)) * _debugSpeed);
    }
    if (window.Zenith && window.Zenith.isActive()) {
        window.Zenith.update();
    }
    const _t1 = _profOn ? _realNow() : 0;
    // Only advance while unpaused - see its declaration in config.js. Frozen
    // this way, any render code timing an animation off it (instead of a
    // raw performance.now() call) naturally stops moving during a pause
    // instead of jumping ahead the instant the game resumes.
    if (!gamePaused) _frozenNow = performance.now();
    // Guide overlay covers the whole screen - redrawing the canvas (2D +
    // the Pixi bullet/particle layer, both driven from inside draw()) underneath
    // it is pure wasted GPU/CPU work, real enough to feel like lag on mobile.
    if (!window._guideOpen) {
        draw(gamePaused || loading ? 0 : Math.max(0, Math.min(deltaTime, 50)) * _debugSpeed);
    }
    if (_profOn) {
        const _t2 = _realNow();
        const _upd = _t1 - _t0, _drw = _t2 - _t1, _tot = _t2 - _t0;
        // Disabling the Web Audio graph didn't fix the reported collapse,
        // and no [PROF]/[PROF2]/[PROF3] line showed up even while FPS sat
        // at 1 — meaning the slow part isn't inside update()/draw() at
        // all (this measured window). `deltaTime` above is the RAW gap
        // since the previous rAF callback actually ran, measured before
        // any of my code executes — if that's huge while _tot (this
        // callback's own JS time) stays small, the stall is happening
        // BETWEEN frames (browser/OS/audio-decode scheduling), not in any
        // game code this file can see or fix by optimizing further.
        if (_tot > 100 || deltaTime > 200) {
            if (window._runGameMode !== 'showdown' || window._debugSessionActive) console.warn('[PROF] rawGap ' + deltaTime.toFixed(0) + 'ms, thisCallback ' + _tot.toFixed(0) + 'ms (update ' + _upd.toFixed(0) + 'ms, draw ' + _drw.toFixed(0) + 'ms)');
        }
    }

    // Export object count cho quality tier system
    window._objectCount = (enemies ? enemies.length : 0)
        + (bullets ? bullets.length : 0)
        + (spiritBullets ? spiritBullets.length : 0)
        + (photoBrangs ? photoBrangs.length : 0);

    requestAnimationFrame(gameLoop); // luôn chạy loop
}

function startGame() {
    document.body.classList.remove('menu-open');
    if (typeof window._prepareGameMode === 'function') window._prepareGameMode(window._debugSessionActive ? 'custom' : window._tutorialActive ? 'tutorial' : window._inGame ? (window._runGameMode || window._gameMode || 'endless') : (window._gameMode || window._runGameMode || 'endless'));
    if (window._tutorialActive) { lastSkillShift = -Infinity; window.AudioMgr?.prepareTutorialSfx(); }
    if (window.AudioMgr && window.AudioMgr.prepareGameplay) window.AudioMgr.prepareGameplay();
    _updateAllyScratch.length = 0;
    if (window._timelineDistortion && window._timelineDistortion.id !== 'stack_overflow') _clearTimelineDistortion();
    gameState = "playing"; lives = START_LIVES;
    score = 0;
    window._matchStats = _newMatchStats();
    nextLifeMilestone = 500000;
    _ammitReset();
    bullets = []; enemies = []; explosions = []; particles = []; marchoDeathBursts = []; marchoBarrierBursts = []; raphaelDeathBursts = []; raphaelWisdomOrbs = []; raphaelWisdomZones = [];
    skillAOrbs = []; scatteredProjectiles = [];
    skillADefensiveCharges = 0;
    window._solArrows = [];
    window._solArrowParticles = [];
    window._solArrowLilies = [];
    window._bloodPoolSplats = [];
    window._bloodDripState = { streaks: [], wasActive: false };
    window._greatSageDripState = { streaks: [], wasActive: false };
    window._cancerDripState = { streaks: [], wasActive: false };
    window._bongDoiHitCount = 0;
    window._bongDoiCharging = false;
    window._bongDoiChargeStart = 0;
    window._bongDoiCooldownEnd = 0;
    window._shadowTwinGhosts = [];
    window._shadowOrbs = [];
    window._shadowTwinVolleysPending = 0;
    window._shadowTwinNextVolleyAt = 0;
    window._mirrorLaserColumns = [];
    window._mlProcChance = 0.05;
    window._mlProcCooldownEnd = 0;
    window._goldenArrowNextSweepAt = 0;
    window._goldenArrowSweep = null;
    window._gobSequences = []; window._gobCooldownEnd = 0;
    window._eeSequences = []; window._eeHitCounter = 0; window._eeCooldownEnd = 0;
    _eeSeenSpawn = new WeakSet(); _eeSpawnCooldownEnd = 0;

    // Reset Skill Shift
    skillShiftActive = false;
    skillShiftChargeStart = 0;
    lastSkillShift = -Infinity;

    spiritBullets = []; spiritParticles = []; bladeArcProjectiles = []; spiritSpinners = [];
    window._pendingBlades = [];
    _sagReset();
    playerClones = []; sentinels = []; killCountForPassive = 0;
    spirits = []; deathStar = null;
    window.skillDSpaceships = []; window.skillDLasers = []; window.skillDBolts = [];
    photoBrangs = []; primevalSummonEffect = null;
    primevalEnergy = 0; _spiritCooldownOverrideUntil = 0;
    window._blessingShieldTimer = 0;
    window._sentinelHpMilestone = 0;
    window._gaiaHpBonusPct = 0;
    window._gaiaHpCumMult = 1;
    window._gaiaLastWaveApplied = 0;
    window._gfjShieldTimer = 0;
    window._gfjWasActive = false;
    window._goliathWaveHpBuff = 1;
    window._goliathEchoes = [];
    window._echoSlashFx = [];
    window._bulletSlashFx = [];
    bossShockwaves = [];
    raphaelLasers = [];
    marchosiasBlades = [];
    _resetMarchosiasEffects();
    if (typeof _runFxPoolResets === 'function') _runFxPoolResets();
    _thaelisWaves.length = 0; _thaelisSlashes.length = 0; _thaelisCutFx.length = 0; _thaelisDeathFx.length = 0; _thaelisClock = 0;
    window._levDeathLasers = [];
    window._levDeathLaserSoundPending = false;
    window._levPersBeams = [];
    window._dimBreakZones = [];
    _egregorTempestEchoes.fill(null);
    _egregorTempestScars.fill(0);
    window._egregorDeathBursts = [];
    window._levDeathBursts = [];
    window._levShieldBreaks = [];
    window._levShieldRipples = [];
    window._parryBursts = [];
    window._teleportBursts = [];
    window._domainCloseBursts = [];
    window._yogBulletClearBursts = [];
    window._lastLeviathanSpawnTime = null;
    window._lastLeviathanKillTime = null;
    window._lastEgregorKillTime = null;
    window._lastUrielSpawn = 0;
    window._lastAmmitSpawn = 0;
    window._urielIBConsumed = 0;
    window._urielHolySwords = [];
    window._urielBarriers = [];
    window._urielMotes = [];
    player._posHistory = [];
    player._urielJudgedEnd = 0;
    _waveNumber = 0; _wavePhase = 'rest'; _waveRestTimer = 0; _yuukiBonus = 0; _yuukiHpPctTiers = 0;
    player.atk = PLAYER_BASE_ATK;
    window._walpurgisAppliedStacks = 0;
    _waveQueue = []; _waveQueueTimer = 0; _waveAnnouncedAt = 0; _waveForceEndTimer = 0;
    _waveNextDispatchAt = 0; _waveNextSpecialAt = 0; _waveNextMajorAt = 0; _waveNextDominatorAt = 0;
    window._tdSkipBannerAt = 0;
    _waveSpawnBudget = null; _waveNextSpawnAt = 0; _waveLastEliteAt = 0; _waveLastDomAt = 0;
    window._vanguardState = { recentDamage: [], fuseTriggered: false, fuseCooldownEnd: 0 };
    window._blessingRegenTimer = 0;
    accurateParryActive = false;
    accurateParryEndTime = 0;
    skillAActive = false; skillDCharging = false; skillFState = "ready";
    window._lowHpActive = false;
    window._egregorCrawlActive = false;
    if (typeof _thaelisAudioReset === 'function') _thaelisAudioReset();
    if (window.AudioMgr) { window.AudioMgr.stopSkillDCharge(); window.AudioMgr.stopSkillFCharge(); window.AudioMgr.stopSkillFFire(); window.AudioMgr.stopDeathStar(); window.AudioMgr.stopMaouHaki(); window.AudioMgr.stopLowHp(); window.AudioMgr.stopCharging(); window.AudioMgr.stopLaser(); window.AudioMgr.stopNullSlashWindup(); window.AudioMgr.stopEgregorCrawl(); window.AudioMgr.stopPhotokrystosIdle(); window.AudioMgr.stopSkillGLoop(); window.AudioMgr.stopAquariusIdle(); window.AudioMgr.exitGoliathTransformDuck(); }
    // Play Again can fire right after death while the gameover voice is
    // still ringing out - Main Menu already cancels it (index.html's
    // _returnToMainMenu), Play Again skips that path entirely so it needs
    // its own cancel here.
    if (window._gameoverVoice) { window._gameoverVoice.cancel(); window._gameoverVoice = null; }
    // the run that ended stopped ambient + engine, so play again restarts them (no-op if already running)
    // in game music comes back on the first sigil confirm
    if (window.AudioMgr) { window.AudioMgr.startAmbient(); window.AudioMgr.startEngine(); }
    finalDefense = { playerShield: true, boundaryShield: true, playerCooldownEnd: 0, boundaryCooldownEnd: 0 };

    hasTriggeredLastStand = false;
    playerAbsoluteShield = false;

    window._sigilPool = [...(typeof SIGIL_ORDER !== 'undefined' ? SIGIL_ORDER : []), ...(typeof SIGIL_EXTRA !== 'undefined' ? SIGIL_EXTRA : [])];
    _greatSageGems = [];
    window._greatSageGemGrantFlash = 0;
    _skillFKillsThisSweep = 0;
    _greatSageEffects = [];
    window._greatSageShieldEnd = 0;
    window._greatSageIronBody = false;
    _tidalSurgeMeter = 0;
    _tidalSurgeOverflow = 0;
    _tidalSurgeKills = 0;
    _tidalCluster = null;
    _tidalClusterScan = 0;
    window._tidalSurgeReady = false;
    window._bloodArrowStacks = 0;
    _bloodArrowTargetMs = 0;
    window._kanadeCutscene = null;
    window._kanadeSnapAlpha = 1;
    _adminBlessedThisWave = 0;
    if (typeof window._clearFreezeSnapshot === 'function') window._clearFreezeSnapshot();
    // A run started mid-cutscene would otherwise leave Pixi's stage and the
    // background stuck at whatever the freeze last set them to.
    if (window._pixiApp && window._pixiApp.stage) {
        window._pixiApp.stage.alpha = 1;
        window._pixiApp.stage.visible = true;
    }
    window._bgPaused = false;
    if (typeof _clearTimelineDistortion === 'function') _clearTimelineDistortion();
    window._lastTimelineDistortionId = null;
    _tidalSurgeEffects = [];
    _oceanHunterBites = [];
    if (window.Zenith) window.Zenith.reset();
    window._playerSigils = [];
    window._sigilPicker = null;
    window._sigilRerollsLeft = 2;
    if (typeof _triggerSigilPicker === 'function' && (window._sigilPool || []).length > 0 && !window._debugSkipSigilPick && !window._tutorialActive && window._runGameMode !== 'showdown') {
        _wavePhase = 'sigil_pick';
        if (window.Zenith && window.Zenith.isEndlessMode()) {
            if (!window.Zenith.startEntry()) _triggerSigilPicker(true);
        } else {
            _triggerSigilPicker(true);
        }
    }
    window._yuushaSquad = [];
    _yuushaPierceCount = 0;
    window._yuushaBlades = []; window._yuushaProjectiles = []; window._yuushaDotZones = [];
    window._yuushaMageCasts = 0;
    if (typeof _taurusReset === 'function') _taurusReset();
    window._yuushaReplenishLastCheck = 0; window._yuushaReplenishCooldownEnd = 0;
    window._coiMongEndTime = 0;
    window._coiMongCooldownEnd = 0;
    for (const slot in window._cdGlowEnd) window._cdGlowEnd[slot] = 0;
    _piscesReset();
    if (typeof _aqReset === 'function') _aqReset();
    _piscesEventsReset();
    _leoReset();
    if (typeof _dauReset === 'function') _dauReset();
    if (typeof _muiReset === 'function') _muiReset();
    if (typeof _thinMReset === 'function') _thinMReset();
    _tyReset();
    _capricornReset();
    window._muiTenVangHitCount = 0;
    window._muiTenVangVolleyCount = 0;
    window._sthBurning = new Map();
    window._laiKepPEAccum = 0;
    window._laiKepFireRateBonus = 0;

    skillGCharge = 0;
    skillGActive = false;
    skillGEndTime = 0;
    skillGBorderOpacity = 0;
    energyOrbs = [];
    teslaCoils = [];
    teslaBolts = [];
    teslaRings = [];

    player.x = canvas.width / 2;
    // Mobile: tính ngược scale để player xuất hiện đúng đáy màn hình sau ctx.scale(0.78)
    if (typeof _platform !== 'undefined' && _platform === 'mobile') {
        player.y = boundaryY - 18;
    }
    gameStartTime = lastEnemySpawn = lastAutoFire = performance.now();
    gameElapsedTime = 0;
    laserActive = false; laserCooldownEnd = 0; charging = false; gamePaused = false;
    lastSkillA = -Infinity; lastSkillS = -Infinity; lastSkillD = -Infinity; lastSkillF = -Infinity;
    // Skill-ready SFX trackers: start "true" so the initial ready state
    // doesn't fire a chime on frame 1. Detect false→true transitions per key.
    window._sfxReady = { A: true, S: true, D: true, F: true, Shift: true, Laser: true };
    window._sfxUnlocked = { primeval: false, tesla: false };
    skillASensorRadius = Math.min(canvas.width, canvas.height) * 0.9;
    hideStartButton();
    hideMainMenuButton();
    if (typeof window._closeVoyageRecap === 'function') window._closeVoyageRecap();
    lastTimeStamp = _realNow();
    if (window._tutorialActive && typeof beginTutorial === 'function') beginTutorial();
    if (window._runGameMode === 'showdown' && typeof window._duelStart === 'function') window._duelStart();
    // gameLoop đang chạy liên tục từ draw(16.67) ở cuối file, không cần khởi động lại
}

// Khởi động game loop một lần duy nhất khi trang loadaa
requestAnimationFrame(gameLoop);
