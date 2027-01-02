// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// js/skills/skill-a.js — split out of the old monolithic js/skills.js.
// Skill A: Thunder Orbs (activate/update/rebalance), Dimensional Rift
// (a Skill A buff), and the shared scattered-projectiles system its own
// orb-burst uses.

// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
function updateDefensiveOrbs() {
    let currentDefensive = skillAOrbs.filter(o => o.isDefensive).length;
    let targetDefensive = Math.min(skillADefensiveCharges, skillAOrbs.length);
    let needed = targetDefensive - currentDefensive;

    if (needed > 0) {
        let nonDefensiveOrbs = _shuffleArray(skillAOrbs.filter(o => !o.isDefensive));
        for (let i = 0; i < needed && i < nonDefensiveOrbs.length; i++) {
            nonDefensiveOrbs[i].isDefensive = true;
        }
    } else if (needed < 0) {
        let defensiveOrbs = skillAOrbs.filter(o => o.isDefensive);
        for (let i = 0; i < -needed && i < defensiveOrbs.length; i++) {
            defensiveOrbs[i].isDefensive = false;
        }
    }
}

let _bloodArrowTargetMs = 0;
function _releaseBloodArrowStacks() {
    const stacks = window._bloodArrowStacks || 0;
    for (let i = 0; i < stacks; i++) _queueSolArrow();
    window._bloodArrowStacks = 0;
    _bloodArrowTargetMs = 0;
}
function _updateBloodArrowAuto(deltaTime) {
    if (!_hasBuff('mui_ten_apollo') || !(window._bloodArrowStacks > 0) || player._silenced
        || gameState !== 'playing' || gamePaused || window._sigilPicker || window._kanadeCutscene
        || !_solArrowValidTargets().some(e => !e._stealthed)) { _bloodArrowTargetMs = 0; return; }
    _bloodArrowTargetMs += deltaTime;
    if (_bloodArrowTargetMs >= 2000) _releaseBloodArrowStacks();
}
function activateSkillA() {
    if (_sagCastArt('A')) return;
    const currentTime = performance.now();
    if (typeof player !== "undefined" && player._silenced) return; // Silence
    if (gameState !== "playing" || window._sigilPicker || window._kanadeCutscene) return;

    const hasSolJudgment = _hasBuff('mui_ten_apollo');
    const onCooldown = currentTime - lastSkillA < _skillACooldown();

    // Releasing an already-banked Blood Arrow volley doesn't cast Skill A
    // itself (no orbs, cooldown untouched) - it has to stay available the
    // instant a target shows up even while the orb-summon side is still on
    // cooldown from the earlier press that banked the stack. Without this
    // bypass a banked volley could sit stuck doing nothing for the entire
    // cooldown despite a target already being on screen and Skill A visibly
    // "ready to release" in the HUD.
    if (hasSolJudgment && onCooldown) {
        const _baTargets = _solArrowValidTargets();
        if ((window._bloodArrowStacks || 0) > 0 && _baTargets.length > 0) {
            _releaseBloodArrowStacks();
        }
        return;
    }
    if (onCooldown) return;

    const canSpawnOrbs = skillAOrbs.length < maxSkillAOrbs;
    if (!canSpawnOrbs && !hasSolJudgment) return; // nothing would happen — don't consume the cooldown

    lastSkillA = currentTime;
    _recordAdaptiveSkill('A');
    if (window.AudioMgr) window.AudioMgr.playSfx('skill-a-activate');
    _checkMirrorLaserProc();

    if (canSpawnOrbs) {
        skillAActive = true;
        skillADefensiveCharges = 3;

        const orbsToAdd = Math.min(20, maxSkillAOrbs - skillAOrbs.length);
        const _orbSize = _hasBuff('xuyen_pha') ? 8 * 1.30 : 8; // Astral Pierce: +30% orb size
        for (let i = 0; i < orbsToAdd; i++) {
            skillAOrbs.push({
                angle: 0, radius: 0, target: null,
                x: player.x, y: player.y, speed: 0, size: _orbSize,
                isDefensive: false
            });
            if (typeof _vfxSkillAOrbBirth === 'function') _vfxSkillAOrbBirth(skillAOrbs[skillAOrbs.length - 1], player.x, player.y, i);
        }

        updateDefensiveOrbs();
        rebalanceSkillAOrbs();
        if (typeof _vfxSkillAActivate === 'function') _vfxSkillAActivate(player.x, player.y, hasSolJudgment);
    }
    // Blood Arrow: same bank-then-release shape as Great Sage's stolen gem
    // (js/render/skill-f.js's _drawGreatSageReleasePrompt) - the first press
    // just banks 1 stack (shown via the ready wash on Skill A's own pill and
    // the center-screen prompt below, both keyed off window._bloodArrowStacks).
    // Every press after that needs an actual target on screen to release -
    // with nothing to aim at yet, it just banks another stack instead of
    // firing into empty space, so stacks can keep piling up indefinitely
    // while waiting for an enemy to show up. Releasing fires once per banked
    // stack. Orb summoning above is completely unaffected either way - Blood
    // Arrow is a layer on top of Skill A's normal cast, never a replacement.
    // (The on-cooldown release bypass above handles releasing while Skill A
    // itself isn't ready yet - this branch only ever runs off-cooldown.)
    if (hasSolJudgment) {
        window._bloodArrowStacks = window._bloodArrowStacks || 0;
        const _baTargets = _solArrowValidTargets();
        if (window._bloodArrowStacks > 0 && _baTargets.length > 0) {
            _releaseBloodArrowStacks();
        } else {
            window._bloodArrowStacks++;
            if (typeof _vfxBloodArrowStackGain === 'function') _vfxBloodArrowStackGain(player.x, player.y, window._bloodArrowStacks);
        }
    }
}

function rebalanceSkillAOrbs() {
    const untargetedOrbs = skillAOrbs.filter(orb => !orb.target);
    if (untargetedOrbs.length === 0) return;
    const orbsPerLayer = 20;
    const numLayers = Math.ceil(untargetedOrbs.length / orbsPerLayer);
    let orbIndex = 0;
    for (let layer = 0; layer < numLayers; layer++) {
        // 60px inner gap keeps orbs away from the player hitbox, 35px per layer keeps rings visually distinct
        const layerRadius = 60 + layer * 35;
        const orbsInThisLayer = (layer === numLayers - 1) ? untargetedOrbs.length - orbIndex : orbsPerLayer;
        for (let i = 0; i < orbsInThisLayer; i++) {
            const orb = untargetedOrbs[orbIndex];
            // divides a full circle evenly so orbs spread at equal angles around the player
            orb.angle = (Math.PI * 2 / orbsInThisLayer) * i;
            orb.radius = layerRadius;
            orbIndex++;
        }
    }
}

function updateSkillA(deltaTime) {
    if (typeof updateSkillAVfx === 'function') updateSkillAVfx(deltaTime);
    _updateBloodArrowAuto(deltaTime);
    if (!skillAActive) return;
    let dt = deltaTime / 16.67;
    const rotationSpeed = 0.02 * dt;

    // Locks are rebuilt from the live orbs every frame. An orb can be destroyed outside this
    // file (a defensive orb spent on a hit, a beam sweeping through), and its target must not
    // stay marked as taken or no other orb would ever lock it again.
    const lockStamp = window._skillALockStamp = (window._skillALockStamp || 0) + 1;
    for (let i = 0; i < skillAOrbs.length; i++) {
        const held = skillAOrbs[i].target;
        if (held) held._skillALock = lockStamp;
    }
    for (let i = 0; i < enemies.length; i++) {
        const held = enemies[i];
        if (held.isTargetedByA && held._skillALock !== lockStamp) held.isTargetedByA = false;
    }

    // The Thaelis cocoon is untargetable; only its Guards can be locked. An enemy already
    // dying is skipped, an orb sent after it would be removed without ever firing.
    let availableEnemy = enemies.find(enemy => !enemy.isTargetedByA && !enemy.inCoronation && !enemy._stealthed && enemy.hp > 0 && !enemy._markedForDeath && !enemy._deathPhase && !enemy.dyingLaserPhase && !enemy.type.startsWith('enemy_bullet') && !(enemy.type === 'ammit' && _ammitAbsorbHit(enemy)) && enemy.type !== 'abyssal_chain' && enemy.type !== 'veilshroud_echo' && enemy.type !== 'thaelis_cocoon' && Math.hypot(enemy.x - player.x, enemy.y - player.y) <= skillASensorRadius);

    if (availableEnemy) {
        let availableOrb = skillAOrbs.find(orb => !orb.target && !orb.isDefensive && !orb._pierced);
        if (!availableOrb) availableOrb = skillAOrbs.find(orb => !orb.target && !orb._pierced);

        if (availableOrb) {
            availableOrb.target = availableEnemy;
            availableOrb.speed = 10;
            availableOrb._saFlightDistance = Math.hypot(availableEnemy.x - availableOrb.x, availableEnemy.y - availableOrb.y);
            const launchCross = (availableEnemy.x - availableOrb.x) * (availableOrb.y - player.y) - (availableEnemy.y - availableOrb.y) * (availableOrb.x - player.x);
            availableOrb._saCurveSign = launchCross < 0 ? -1 : 1;
            availableEnemy.isTargetedByA = true;
            if (window.AudioMgr) window.AudioMgr.playSfxAt('skill-a-orb-lock', availableOrb.x, availableOrb.y);
            if (typeof _vfxSkillAOrbLock === 'function') _vfxSkillAOrbLock(availableOrb.x, availableOrb.y, availableEnemy, availableOrb.isDefensive, typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo'));
            if (typeof _vfxSkillAOrbLaunch === 'function') _vfxSkillAOrbLaunch(availableOrb, availableEnemy, _hasBuff('mui_ten_apollo'));

            if (availableOrb.isDefensive) {
                availableOrb.isDefensive = false;
                updateDefensiveOrbs();
            }
            rebalanceSkillAOrbs();
        }
    }
    // Libra (Blood Arrow) reskins every Thunder Orb - orbiting, homing, or
    // piercing - in the same ink-wash blood language as Sol Arrow itself:
    // an ink-red trail while it flies, a spreading blood-pool splat on hit
    // (its own effect, not Sol Arrow's spider-lily bloom - see
    // _spawnBloodPoolSplat in sigil-libra.js). Gameplay (targeting, damage,
    // pierce) is completely untouched; this only ever adds visuals on top.
    const _libraBloodOrbs = typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo');

    for (let i = skillAOrbs.length - 1; i >= 0; i--) {
        let orb = skillAOrbs[i];
        // When player is silenced, orbs stop targeting and return to orbit
        const playerSilenced = typeof player !== 'undefined' && player._silenced;
        if (orb.target && playerSilenced) {
            // Release target, return to orbit
            orb.target.isTargetedByA = false;
            orb.target = null;
            orb.speed = 0;
        }
        if (orb._pierced) {
            const _saAx = orb.x, _saAy = orb.y;
            orb.x += orb._pvx * dt;
            orb.y += orb._pvy * dt;
            if (typeof _vfxSkillAOrbMotion === 'function') _vfxSkillAOrbMotion(orb, _saAx, _saAy, deltaTime, _libraBloodOrbs);
            if (_libraBloodOrbs && typeof _spawnSolArrowParticle === 'function') {
                _spawnSolArrowParticle({
                    x: orb.x, y: orb.y, vx: -orb._pvx * 0.12, vy: -orb._pvy * 0.12,
                    ax: 0, ay: 0, drag: 0.9, type: 'tendril', scale: 2.2,
                    color: 'rgba(200, 10, 20, 0.85)', life: 0, maxLife: 16 + Math.random() * 10,
                    angle: Math.atan2(orb._pvy, orb._pvx),
                });
            }
            if (orb.x < -100 || orb.x > canvas.width + 100 || orb.y < -100 || orb.y > canvas.height + 100) {
                skillAOrbs.splice(i, 1);
                updateDefensiveOrbs();
                rebalanceSkillAOrbs();
                continue;
            }
            for (const _pe of enemies) {
                if (_pe.type.startsWith('enemy_bullet') || _pe.type === 'abyssal_chain' || _pe.type === 'veilshroud_echo' || _pe.type === 'thaelis_cocoon' || _pe.inCoronation || _pe.hp <= 0) continue;
                if (orb._pierceHits.has(_pe)) continue;
                if (Math.hypot(_pe.x - orb.x, _pe.y - orb.y) < _pe.size / 2 + orb.size) {
                    orb._pierceHits.add(_pe);
                    // This whole block only ever runs on an Astral-Pierce orb
                    // (orb._pierced is only set when xuyen_pha is equipped -
                    // see below), so the +20% damage bonus is baked directly
                    // into these base numbers rather than gated separately.
                    // Small target-Max-HP term kept deliberately (per AanSensei):
                    // Thunder Orbs is a cooldown-gated burst hit, one of the
                    // few sources meant to still chew through a big-HP target
                    // a little faster than pure ATK alone would allow.
                    applyMarchosiasSkillASplit(_pe, { damage: 0.276 * player.atk, percentDamage: 0.02, _noHitSfx: true, _statSrc: 'Skill A: Thunder Orbs' });
                    // Sát thương CHUẨN (true damage) thêm: hệ số ATK + 18% HP đã mất của mục tiêu
                    const _didTrueDmg = _pe.hp > 0;
                    if (_didTrueDmg) applyMarchosiasSkillASplit(_pe, { damage: 0.138 * player.atk + Math.ceil((_pe.maxHp - _pe.hp) * 0.18), isTrueDamage: true, _noHitSfx: true, _statSrc: 'Skill A: Thunder Orbs' });
                    spawnScatteredProjectiles(orb.x, orb.y, 8, { damage: 0.009 * player.atk });
                    if (typeof _vfxSkillAOrbHit === 'function') _vfxSkillAOrbHit(orb.x, orb.y, _pe, orb.isDefensive, true, _libraBloodOrbs, 8, _didTrueDmg, orb);
                    if (_libraBloodOrbs && typeof _spawnBloodPoolSplat === 'function') {
                        _spawnBloodPoolSplat(orb.x, orb.y);
                    }
                    if (window.AudioMgr) window.AudioMgr.playSfxAt('skill-a-orb-hit', orb.x, orb.y);
                }
            }
            continue;
        }
        if (orb.target) {
            if (!enemies.includes(orb.target) || orb.target.hp <= 0 || orb.target._stealthed) {
                if (orb.target) orb.target.isTargetedByA = false;
                skillAOrbs.splice(i, 1);
                updateDefensiveOrbs();
                rebalanceSkillAOrbs();
                continue;
            }
            const dx = orb.target.x - orb.x, dy = orb.target.y - orb.y, dist = Math.hypot(dx, dy);
            const _saAx = orb.x, _saAy = orb.y;
            const hitRadius = orb.target.size / 2 + orb.size;
            if (!Number.isFinite(orb._saFlightDistance)) orb._saFlightDistance = dist;
            // A gentle outward bend converges to the live target as distance closes.
            const bend = (orb._saCurveSign || 1) * 0.42 * Math.max(0, Math.min(1, (dist - hitRadius) / Math.max(1, orb._saFlightDistance - hitRadius)));
            const cs = Math.cos(bend), sn = Math.sin(bend), invDist = dist > 0.001 ? 1 / dist : 0;
            const flightX = dist > 0.001 ? (dx * cs - dy * sn) * invDist : Math.cos(orb.angle || 0);
            const flightY = dist > 0.001 ? (dy * cs + dx * sn) * invDist : Math.sin(orb.angle || 0);
            orb.speed += 0.8 * dt;
            const step = Math.min(orb.speed * dt, dist);
            orb.x += flightX * step;
            orb.y += flightY * step;
            if (typeof _vfxSkillAOrbMotion === 'function') _vfxSkillAOrbMotion(orb, _saAx, _saAy, deltaTime, _libraBloodOrbs);
            if (_libraBloodOrbs && typeof _spawnSolArrowParticle === 'function') {
                _spawnSolArrowParticle({
                    x: orb.x, y: orb.y, vx: -flightX * 2.4, vy: -flightY * 2.4,
                    ax: 0, ay: 0, drag: 0.9, type: 'tendril', scale: 2.4,
                    color: 'rgba(200, 10, 20, 0.85)', life: 0, maxLife: 16 + Math.random() * 10,
                    angle: Math.atan2(flightY, flightX),
                });
            }
            if (Math.hypot(orb.target.x - orb.x, orb.target.y - orb.y) < hitRadius) {
                // Detect actual damage dealt (not blocked by iron body / absoluteShield / evade)
                const _preTotal = orb.target.hp + (orb.target.shield || 0);
                // Small target-Max-HP term kept deliberately (per AanSensei), same reasoning as the split path above.
                applyMarchosiasSkillASplit(orb.target, { damage: 0.23 * player.atk, percentDamage: 0.02, _noHitSfx: true, _statSrc: 'Skill A: Thunder Orbs' });
                // Sát thương CHUẨN (true damage) thêm: hệ số ATK + 15% HP đã mất của mục tiêu
                const _didTrueDmg = orb.target.hp > 0;
                if (_didTrueDmg) applyMarchosiasSkillASplit(orb.target, { damage: 0.115 * player.atk + Math.ceil((orb.target.maxHp - orb.target.hp) * 0.15), isTrueDamage: true, _noHitSfx: true, _statSrc: 'Skill A: Thunder Orbs' });
                const _didDmg = orb.target.hp + (orb.target.shield || 0) < _preTotal;
                const _hitTarget = orb.target;
                orb.target.isTargetedByA = false;

                spawnScatteredProjectiles(orb.x, orb.y, 16, { damage: 0.009 * player.atk });
                if (typeof _vfxSkillAOrbHit === 'function') _vfxSkillAOrbHit(orb.x, orb.y, _hitTarget, orb.isDefensive, false, _libraBloodOrbs, 16, _didTrueDmg, orb);
                if (_libraBloodOrbs && typeof _spawnBloodPoolSplat === 'function') {
                    _spawnBloodPoolSplat(orb.x, orb.y);
                }
                if (window.AudioMgr) window.AudioMgr.playSfxAt('skill-a-orb-hit', orb.x, orb.y);
                if (_didDmg) spawnDimensionalRift(orb.x, orb.y);
                if (_hasBuff('xuyen_pha')) {
                    orb._pierced = true;
                    orb._pvx = flightX * orb.speed;
                    orb._pvy = flightY * orb.speed;
                    orb._pierceHits = new Set([_hitTarget]);
                    orb.target = null;
                    if (typeof _vfxSkillAPierceLaunch === 'function') _vfxSkillAPierceLaunch(orb.x, orb.y, Math.atan2(orb._pvy, orb._pvx), _libraBloodOrbs);
                } else {
                    skillAOrbs.splice(i, 1);
                }
                updateDefensiveOrbs();
                rebalanceSkillAOrbs();
            }
        } else {
            orb.angle += rotationSpeed / (Math.floor(orb.radius / 60) + 1);
            orb.x = player.x + Math.cos(orb.angle) * orb.radius;
            orb.y = player.y + Math.sin(orb.angle) * orb.radius;
        }
    }
    if (skillAOrbs.length === 0) skillAActive = false;
}

// Dimensional Rift (Skill A buff)

function spawnDimensionalRift(x, y) {
    if (window.AudioMgr) window.AudioMgr.playSfxAt('dimensional-rift', x, y);
    const radius = 50;
    const numCracks = 6 + Math.floor(Math.random() * 5);
    const cracksInfo = [];
    for (let i = 0; i < numCracks; i++) {
        cracksInfo.push({
            baseAngle: (i / numCracks) * Math.PI * 2 + (Math.random() * 0.4),
            maxLength: radius * (1.1 + Math.random() * 0.5),
            hasSubBranch: Math.random() > 0.4,
        });
    }
    const rift = {
        x, y, radius, timer: 3000, maxTimer: 3000,
        cracksInfo, _chainCooldown: 0,
        _age: 0, _ringRot: 0, _particles: [],
    };
    dimensionalRifts.push(rift);
}

function updateDimensionalRifts(deltaTime) {
    const dt = deltaTime / 16.67;

    // Reset per-enemy rift flags before re-evaluating this frame
    for (const e of enemies) {
        e._inDimensionalRift = false;
        e._riftSlow = false;
    }

    for (let ri = dimensionalRifts.length - 1; ri >= 0; ri--) {
        const rift = dimensionalRifts[ri];
        rift.timer -= deltaTime;
        if (rift._chainCooldown > 0) rift._chainCooldown -= deltaTime;

        if (rift.timer <= 0) {
            dimensionalRifts.splice(ri, 1);
            continue;
        }

        // Animation state, drives ctx rendering each frame
        rift._age     += dt * 0.05;
        rift._ringRot -= 0.025 * dt;

        // Particle spawn (45% chance per frame, matches Pixi reference).
        // Trimmed on phone - this fires every single frame a rift is up.
        const _riftParticleChance = window._deviceTier === 'phone' ? 0.30 : 0.45;
        if (rift._particles.length < 28 && Math.random() < _riftParticleChance) {
            const pA = Math.random() * Math.PI * 2;
            const pD = Math.random() * rift.radius * 1.1;
            rift._particles.push({
                x: rift.x + Math.cos(pA) * pD, y: rift.y + Math.sin(pA) * pD,
                vx: (Math.random() - 0.5) * 0.4, vy: -0.4 - Math.random() * 1.2,
                life: 1.0, isCyan: Math.random() > 0.5,
            });
        }
        for (let j = rift._particles.length - 1; j >= 0; j--) {
            const p = rift._particles[j];
            p.x += p.vx; p.y += p.vy; p.life -= 0.018;
            if (p.life <= 0) rift._particles.splice(j, 1);
        }

        for (const enemy of enemies) {
            const inRange = Math.hypot(enemy.x - rift.x, enemy.y - rift.y) <= rift.radius;

            // Bullet absorption (enemy_bullet* only)
            if (enemy.type.startsWith('enemy_bullet')) {
                const bd = Math.hypot(enemy.x - rift.x, enemy.y - rift.y);
                if (bd <= rift.radius * 2.5 && bd > 0) {
                    // Pull force toward center
                    const pullStr = 0.35 * dt * (1 - bd / (rift.radius * 2.5));
                    enemy.vx += ((rift.x - enemy.x) / bd) * pullStr;
                    enemy.vy += ((rift.y - enemy.y) / bd) * pullStr;
                    // Absorbed when inside core
                    if (bd < rift.radius * 0.45) {
                        enemy.hp = 0;
                        if (typeof _vfxRiftBulletSwallow === 'function') _vfxRiftBulletSwallow(rift.x, rift.y, enemy.x, enemy.y, typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo'));
                    }
                }
                continue;
            }

            if (!inRange) continue;
            if (enemy.type === 'abyssal_chain' || enemy.type === 'veilshroud_echo') continue;
            if (enemy.type === 'embryo') continue; // CC-immune + special DR rules, fully exempt from all rift effects
            // Thaelis Cocoon/Guards: immune to every DOT in the game (see
            // dealDamage) - the direct tick below was already blocked for
            // them, but without this exemption they'd still roll the chain
            // lightning proc a few lines down, which isn't tagged as a DOT
            // and so wasn't covered by that immunity at all. Left in, a
            // lingering rift sitting right on top of a freshly-spawned
            // Cocoon (it spawns exactly where Thaelis died, i.e. right where
            // the rift is centered) could chain-shred the whole Guard
            // cluster in a couple of seconds.
            if (enemy.type === 'thaelis_cocoon' || enemy.type === 'thaelis_guard') continue;
            if (enemy.type === 'uriel') continue; // Covenant King: immune to every debuff, including Dimensional Rift's own DoT
            if (enemy.hp <= 0 || enemy.inCoronation) continue;

            // Mark for damage bonus & slow (egregor/dargruel/leviathan immune to slow; marchosias immune while Arc Shield active)
            enemy._inDimensionalRift = true;
            if (enemy.type !== 'egregor' && enemy.type !== 'dargruel' && enemy.type !== 'leviathan'
                && !(enemy.type === 'marchosias' && enemy.arcBarrier && enemy.arcBarrier.hp > 0)
                && !(enemy.type === 'raphael' && enemy.raphaelInvulnerable)) enemy._riftSlow = true;

            // Apply Soul Reaver debuff
            enemy.soulReaver = true;
            enemy.soulReaverEnd = performance.now() + 2000;

            // Soul Devourer DoT: true damage (bypasses DR), routed through
            // dealDamage so Iron Body/Custos Aeternus/Absolute Shield still
            // block it like every other true-damage source in the game -
            // used to subtract straight from enemy.hp, which skipped all of
            // those gates entirely.
            if (!enemy._riftDotTimer) enemy._riftDotTimer = 0;
            enemy._riftDotTimer -= deltaTime;
            if (enemy._riftDotTimer <= 0) {
                enemy._riftDotTimer = 350;
                const dotDmg = Math.ceil(0.069 * player.atk);
                dealDamage(enemy, { damage: dotDmg, isTrueDamage: true, _isDtuDot: true, _statSrc: 'Skill A: Dimensional Rift' });
                if (typeof _vfxRiftDotTick === 'function') _vfxRiftDotTick(enemy, rift.x, rift.y);
                createParticles(
                    enemy.x + (Math.random() - 0.5) * (enemy.size || 20),
                    enemy.y + (Math.random() - 0.5) * (enemy.size || 20),
                    3, '#d800ff', 1, 3
                );

                // 20% chain lightning chance per DoT tick
                if (Math.random() < 0.20 && rift._chainCooldown <= 0) {
                    rift._chainCooldown = 150;
                    const chainDmg = dotDmg * 0.50;
                    let chainCount = 0;
                    for (const other of enemies) {
                        if (chainCount >= 8) break;
                        if (_chainBlocked(enemy, other)) continue;
                        if (other === enemy || other.type.startsWith('enemy_bullet')) continue;
                        if (other.type === 'veilshroud_echo' || other.type === 'embryo' || other.inCoronation) continue;
                        if (other.type === 'thaelis_cocoon' || other.type === 'thaelis_guard') continue; // immune to every DOT, chain lightning included
                        if (other.type === 'uriel' || other._stealthed) continue; // Covenant King: immune to every DOT/debuff source
                        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) < 150) {
                            const _chainSrc = { damage: chainDmg, isChainLightning: true, applySoulReaver: Math.random() < 0.60 };
                            if (!_soakIntoArcBarrier(other, _chainSrc)) dealDamage(other, _chainSrc);
                            chainLightningEffects.push({ x1: enemy.x, y1: enemy.y, x2: other.x, y2: other.y, lifetime: 250, maxLifetime: 250 });
                            if (typeof _vfxRiftChain === 'function') _vfxRiftChain(rift.x, rift.y, enemy.x, enemy.y, other.x, other.y);
                            chainCount++;
                        }
                    }
                }
            }
        }
    }
}

function spawnScatteredProjectiles(x, y, count, damageProps) {
    for (let i = 0; i < count; i++) {
        let angle = (Math.PI * 2 / count) * i;
        scatteredProjectiles.push({
            x, y,
            vx: Math.cos(angle) * 12, vy: Math.sin(angle) * 12,
            damage: damageProps.damage, _statSrc: 'Skill A: Scattered Projectiles', _saTint: i % 7 === 0 ? 'gold' : i % 5 === 0 ? 'rose' : i % 3 === 0 ? 'violet' : 'cyan',
            percentDamage: damageProps.percentDamage || 0,
            size: 4, lifetime: 3000, maxLifetime: 3000
        });
    }
}

function updateScatteredProjectiles(deltaTime) {
    let dt = deltaTime / 16.67;
    for (let i = scatteredProjectiles.length - 1; i >= 0; i--) {
        let proj = scatteredProjectiles[i];
        const _marchAx = proj.x, _marchAy = proj.y;
        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;
        if (typeof _marchCutsShot === 'function' && _marchCutsShot(proj, _marchAx, _marchAy, proj.size || 4)) { scatteredProjectiles.splice(i, 1); continue; }
        proj.lifetime -= deltaTime;
        if (proj.lifetime <= 0) { scatteredProjectiles.splice(i, 1); continue; }

        if (proj.isBouncingBall) {
            if (proj.x < proj.size || proj.x > canvas.width - proj.size) { proj.vx *= -1; }
            if (proj.y < proj.size || proj.y > canvas.height - proj.size) { proj.vy *= -1; }
        }

        for (let enemy of enemies) {
            if (enemy.type === 'abyssal_chain') continue;   // piercing, immune
            if (enemy.type === 'veilshroud_echo') continue; // untargetable
            if (enemy.inCoronation) continue;               // untargetable during coronation
            if (enemy._stealthed) continue; // Uriel mid-Camouflage: fully invisible and untargetable
            let enemyRadius = enemy.type.startsWith('enemy_bullet') ? enemy.size : enemy.size / 2;
            if (Math.hypot(enemy.x - proj.x, enemy.y - proj.y) < enemyRadius + proj.size) {
                if (proj.isBouncingBall) {
                    if (!proj.hitEnemies) proj.hitEnemies = [];
                    if (proj.hitEnemies.includes(enemy)) continue;
                    if (checkMarchosiasArcBarrier(enemy, proj, proj.x, proj.y)) { proj.hitEnemies.push(enemy); continue; }
                    dealDamage(enemy, proj);
                    proj.hitEnemies.push(enemy);
                    if (typeof _vfxSkillAShardHit === 'function') _vfxSkillAShardHit(proj.x, proj.y);
                } else {
                    if (checkMarchosiasArcBarrier(enemy, proj, proj.x, proj.y)) { proj.lifetime = 0; break; }
                    dealDamage(enemy, proj);
                    if (typeof _vfxSkillAShardHit === 'function') _vfxSkillAShardHit(proj.x, proj.y);
                    proj.lifetime = 0;
                    break;
                }
            }
        }
    }
}
