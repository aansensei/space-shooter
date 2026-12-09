/* ============================================================================
   Starport: Zenith - Flow Controller & Game Integration State Machine
   Manages Endless Voyage run-start arrival, mid-run wave 5/10 return gate,
   single-grant visitId guard, battlefield cleanup, Skip button, audio cues,
   and pixel-perfect handoff to the real combat ship and HUD.
   ============================================================================ */
(function () {
    'use strict';

    // Timing constants in seconds (normal, tier4, reducedMotion)
    const DUR = {
        return_gate:     { norm: 1.60, low: 0.90, red: 0.50 },
        jump_home:       { norm: 1.25, low: 0.70, red: 0.45 },
        port_approach:   { norm: 1.35, low: 0.78, red: 0.45 },
        port_crystals:   { norm: 1.15, low: 0.65, red: 0.35 },
        port_absorb:     { norm: 0.85, low: 0.52, red: 0.35 },
        port_jump_out:   { norm: 2.35, low: 1.30, red: 0.65 },
        port_emerge:     { norm: 0.95, low: 0.55, red: 0.35 },
        port_hud_online: { norm: 0.45, low: 0.30, red: 0.20 }
    };

    function _clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function _lerp(a, b, t) { return a + (b - a) * t; }
    function _easeOutCubic(t) { t = _clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
    function _easeInOutCubic(t) {
        t = _clamp(t, 0, 1);
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }
    function _easeInQuint(t) { t = _clamp(t, 0, 1); return t * t * t * t * t; }

    function _uiNowMs() {
        if (typeof window._uiNow === 'function') return window._uiNow();
        return performance.now();
    }

    function _isReducedMotion() {
        if (window._fxOpts && window._fxOpts.reducedMotion) return true;
        return false;
    }

    function _isLowTier() {
        const g = typeof window._gfxLevel === 'number' ? window._gfxLevel : 0;
        return g >= 4;
    }

    function _phaseDur(name) {
        const d = DUR[name];
        if (!d) return 1.0;
        if (_isReducedMotion()) return d.red;
        if (_isLowTier()) return d.low;
        return d.norm;
    }

    function _syncClock() {
        if (typeof window._syncGameClock === 'function') window._syncGameClock();
    }

    function _setPickerLayer(on) {
        const gc = document.getElementById('gameCanvas');
        if (gc) gc.style.zIndex = on ? '4' : '1';
    }

    function _syncMobileHud() {
        const mc = document.getElementById('mc');
        if (!mc) return;
        const hide = !!(window._sigilPicker || window._hudHidden || window._zenithActive);
        if (hide) {
            mc.style.display = 'none';
        } else if (typeof gameState !== 'undefined' && gameState === 'playing' && !gamePaused) {
            const phone = (typeof _platform !== 'undefined' && _platform === 'mobile') || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
            if (phone) mc.style.display = 'block';
        }
    }

    // Compute exact screen-space position and scale of the real combat player ship
    function _getRealShipScreenPos() {
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 720;
        if (typeof canvas !== 'undefined' && canvas && typeof player !== 'undefined' && player) {
            const rect = canvas.getBoundingClientRect();
            const cw = canvas.width || vw;
            const ch = canvas.height || vh;
            const rw = rect.width || vw;
            const rh = rect.height || vh;
            const sx = rect.left + (player.x / cw) * rw;
            const sy = rect.top + (player.y / ch) * rh;
            // Base sprite height in drawPlayer is ~100px at scale 1 (40px ship body)
            const visualScale = (rw / cw) * 0.92;
            return { x: sx, y: sy, scale: _clamp(visualScale, 0.55, 1.35) };
        }
        return { x: vw * 0.5, y: vh - 60, scale: 0.92 };
    }

    // opacity of the combat canvas while the HUD comes online, 1 hands it back to the game
    function _setCombatFade(v) {
        const o = v >= 0.999 ? '' : String(v);
        if (typeof canvas !== 'undefined' && canvas) canvas.style.opacity = o;
        const mc = document.getElementById('mc');
        if (mc) mc.style.opacity = o;
    }

    // Build 4 real sigil options from window._sigilPool matching js/sigils/core.js
    function _rollRealOptions() {
        const pool = Array.isArray(window._sigilPool) ? window._sigilPool : [];
        if (!pool.length) return [];
        const copy = pool.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
        }
        const chosen = copy.slice(0, Math.min(4, copy.length));
        return chosen.map(function (id) {
            const def = (typeof SIGIL_DEFS !== 'undefined' && SIGIL_DEFS[id]) ? SIGIL_DEFS[id] : null;
            return {
                id: id,
                color: def && def.color ? def.color : '#2ff3d8',
                accent: def && def.glow ? def.glow : (def && def.color ? def.color : '#f2c96b')
            };
        });
    }

    // Map array of sigil IDs (e.g. after reroll) to scene option descriptors
    function _mapIdsToOptions(ids) {
        if (!Array.isArray(ids)) return [];
        return ids.map(function (id) {
            const def = (typeof SIGIL_DEFS !== 'undefined' && SIGIL_DEFS[id]) ? SIGIL_DEFS[id] : null;
            return {
                id: id,
                color: def && def.color ? def.color : '#2ff3d8',
                accent: def && def.glow ? def.glow : (def && def.color ? def.color : '#f2c96b')
            };
        });
    }

    // Clean active battlefield hazards and held inputs before mid-run departure.
    // Preserves HP, lives, shields, energy, cooldowns, buffs, spirits, sentinels.
    function _clearBattlefieldForStarport() {
        // Clear projectiles, lasers, rifts, danger zones, and telegraphs
        if (typeof bullets !== 'undefined' && Array.isArray(bullets)) bullets.length = 0;
        if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
            for (let i = enemies.length - 1; i >= 0; i--) {
                const e = enemies[i];
                if (!e) continue;
                if (e.type && (e.type.indexOf('enemy_bullet') === 0 || e.type === 'abyssal_chain')) {
                    enemies.splice(i, 1);
                }
            }
        }
        if (typeof skillAOrbs !== 'undefined' && Array.isArray(skillAOrbs)) skillAOrbs.length = 0;
        if (typeof scatteredProjectiles !== 'undefined' && Array.isArray(scatteredProjectiles)) scatteredProjectiles.length = 0;
        if (typeof spiritBullets !== 'undefined' && Array.isArray(spiritBullets)) spiritBullets.length = 0;
        if (typeof bladeArcProjectiles !== 'undefined' && Array.isArray(bladeArcProjectiles)) bladeArcProjectiles.length = 0;
        if (typeof bossShockwaves !== 'undefined' && Array.isArray(bossShockwaves)) bossShockwaves.length = 0;
        if (typeof raphaelLasers !== 'undefined' && Array.isArray(raphaelLasers)) raphaelLasers.length = 0;
        if (typeof raphaelWisdomOrbs !== 'undefined' && Array.isArray(raphaelWisdomOrbs)) raphaelWisdomOrbs.length = 0;
        if (typeof raphaelWisdomZones !== 'undefined' && Array.isArray(raphaelWisdomZones)) raphaelWisdomZones.length = 0;
        if (typeof marchosiasBlades !== 'undefined' && Array.isArray(marchosiasBlades)) marchosiasBlades.length = 0;
        if (typeof photoBrangs !== 'undefined' && Array.isArray(photoBrangs)) photoBrangs.length = 0;
        if (Array.isArray(window.skillDLasers)) window.skillDLasers.length = 0;
        if (Array.isArray(window.skillDBolts)) window.skillDBolts.length = 0;
        if (Array.isArray(window._pendingBlades)) window._pendingBlades.length = 0;
        if (Array.isArray(window._solArrows)) window._solArrows.length = 0;
        if (Array.isArray(window._shadowOrbs)) window._shadowOrbs.length = 0;
        if (Array.isArray(window._mirrorLaserColumns)) window._mirrorLaserColumns.length = 0;
        if (Array.isArray(window._levDeathLasers)) window._levDeathLasers.length = 0;
        if (Array.isArray(window._levPersBeams)) window._levPersBeams.length = 0;
        if (Array.isArray(window._dimBreakZones)) window._dimBreakZones.length = 0;
        if (Array.isArray(window._urielHolySwords)) window._urielHolySwords.length = 0;
        if (Array.isArray(window._urielBarriers)) window._urielBarriers.length = 0;
        if (Array.isArray(window._gobSequences)) window._gobSequences.length = 0;
        if (Array.isArray(window._eeSequences)) window._eeSequences.length = 0;
        if (window._goldenArrowSweep) window._goldenArrowSweep = null;

        // Cancel held skill charges without firing and without altering cooldowns
        if (typeof skillDCharging !== 'undefined') skillDCharging = false;
        if (typeof skillFState !== 'undefined' && (skillFState === 'charging' || skillFState === 'sweeping')) {
            skillFState = 'ready';
        }
        if (typeof skillShiftActive !== 'undefined' && skillShiftActive) {
            skillShiftActive = false;
            if (window.AudioMgr && typeof window.AudioMgr.exitTimeDomain === 'function') {
                window.AudioMgr.exitTimeDomain();
            }
        }
        if (window._bongDoiCharging) window._bongDoiCharging = false;

        // Stop charge/beam loops so they do not bleed into Starport
        if (window.AudioMgr) {
            if (typeof window.AudioMgr.stopSkillDCharge === 'function') window.AudioMgr.stopSkillDCharge();
            if (typeof window.AudioMgr.stopSkillFCharge === 'function') window.AudioMgr.stopSkillFCharge();
            if (typeof window.AudioMgr.stopSkillFFire === 'function') window.AudioMgr.stopSkillFFire();
            if (typeof window.AudioMgr.stopCharging === 'function') window.AudioMgr.stopCharging();
            if (typeof window.AudioMgr.stopLaser === 'function') window.AudioMgr.stopLaser();
        }

        // Release held movement / fire keys
        if (typeof keys !== 'undefined' && keys) {
            for (const k in keys) {
                if (Object.prototype.hasOwnProperty.call(keys, k)) keys[k] = false;
            }
        }
    }

    // ---- Audio handle tracking (cancels cleanly on Skip, Pause, Reset) ----
    const sfx = {
        ambience: null,
        gateIdle: null,
        activeOneShots: [],
        ambienceWanted: false,
        gateIdleWanted: false
    };

    function _playCue(key, isLoop) {
        if (!window.AudioMgr || typeof window.AudioMgr.playSfx !== 'function') return null;
        try {
            const h = window.AudioMgr.playSfx(key);
            if (!isLoop && h) sfx.activeOneShots.push(h);
            return h;
        } catch (_) {
            return null;
        }
    }

    function _cancelHandle(h, fadeSec) {
        if (!h) return;
        try {
            if (typeof h.cancel === 'function') h.cancel(fadeSec || 0.08);
            else if (typeof h.stop === 'function') h.stop();
        } catch (_) {}
    }

    function _stopOneShots() {
        for (let i = 0; i < sfx.activeOneShots.length; i++) {
            _cancelHandle(sfx.activeOneShots[i], 0.06);
        }
        sfx.activeOneShots.length = 0;
    }

    function _startAmbience() {
        sfx.ambienceWanted = true;
        if (!sfx.ambience) sfx.ambience = _playCue('port-ambience', true);
    }

    function _stopAmbience(fadeSec) {
        sfx.ambienceWanted = false;
        if (sfx.ambience) {
            _cancelHandle(sfx.ambience, fadeSec != null ? fadeSec : 0.25);
            sfx.ambience = null;
        }
    }

    function _startGateIdle() {
        sfx.gateIdleWanted = true;
        if (!sfx.gateIdle) sfx.gateIdle = _playCue('port-gate-idle', true);
    }

    function _stopGateIdle(fadeSec) {
        sfx.gateIdleWanted = false;
        if (sfx.gateIdle) {
            _cancelHandle(sfx.gateIdle, fadeSec != null ? fadeSec : 0.15);
            sfx.gateIdle = null;
        }
    }

    function _stopAllSfx() {
        _stopOneShots();
        _stopAmbience(0.08);
        _stopGateIdle(0.08);
    }

    // ---- Minimal Skip button DOM (only shown during skippable cinematics) ----
    let skipBtn = null;

    function _ensureSkipBtn() {
        if (skipBtn) return skipBtn;
        const btn = document.createElement('button');
        btn.id = 'zenith-skip-btn';
        btn.type = 'button';
        btn.style.cssText = [
            'position:fixed',
            'right:max(18px, env(safe-area-inset-right, 18px))',
            'bottom:max(18px, env(safe-area-inset-bottom, 18px))',
            'z-index:12000',
            'padding:9px 16px',
            'min-width:92px',
            'min-height:40px',
            'border-radius:999px',
            'border:1px solid rgba(47,243,216,0.45)',
            'background:rgba(13,8,34,0.72)',
            'color:#e6f7ff',
            'font-family:"Orbitron",system-ui,sans-serif',
            'font-size:12px',
            'font-weight:700',
            'letter-spacing:0.08em',
            'text-transform:uppercase',
            'cursor:pointer',
            'backdrop-filter:blur(6px)',
            'box-shadow:0 0 14px rgba(47,243,216,0.22)',
            'display:none',
            'touch-action:manipulation',
            'user-select:none'
        ].join(';');
        btn.addEventListener('click', function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            skipCurrentCinematic();
        });
        document.body.appendChild(btn);
        skipBtn = btn;
        return btn;
    }

    function _updateSkipBtnVisibility() {
        const phone = typeof _platform !== 'undefined' && _platform === 'mobile';
        const canSkip = active && !phone &&
            phase !== 'idle' &&
            phase !== 'port_pick' &&
            phase !== 'port_hud_online';
        if (!canSkip) {
            if (skipBtn) skipBtn.style.display = 'none';
            return;
        }
        const btn = _ensureSkipBtn();
        const isVi = window._lang === 'vi';
        btn.textContent = isVi ? 'Bỏ qua [Space]' : 'Skip [Space]';
        btn.style.display = 'block';
    }

    function _removeSkipBtn() {
        if (skipBtn && skipBtn.parentNode) skipBtn.parentNode.removeChild(skipBtn);
        skipBtn = null;
    }

    // ---- State Machine ----
    let scene = null;
    let active = false;
    let phase = 'idle';
    let phaseStartMs = 0;
    let lastTickMs = 0;
    let visitCounter = 0;
    let visit = null; // { id, isEntry, isPreview, options, granted, jumped, focusIndex, chosenIndex, chosenSigilId, startShipPos }
    let paused = false;

    // Reusable render state object passed to zenith-scene.js (zero per-frame alloc)
    const st = {
        phase: 'idle',
        time: 0,
        bgAlpha: 0,
        stationAlpha: 0,
        stationScale: 1,
        stationOffsetY: 0,
        shakeX: 0,
        shakeY: 0,
        warpAmount: 0,
        gateCharge: 0,
        gateEnergy: 0,
        gateSpin: 0,
        gateVaneLock: 0,
        irisOpen: 0,
        shockwave: 0,
        returnEnergy: 0,
        fusionPulse: 0,
        clampLock: 0,
        dronePeel: 0,
        claimedIndex: -1,
        crystalPop: [0, 0, 0, 0],
        pedFocus: [0, 0, 0, 0],
        options: [],
        ship: {
            x: 0, y: 0, scale: 1, alpha: 0, thruster: 0.4, stretchY: 1, shieldGlow: 0
        },
        absorbCrystal: null
    };

    const _absorbBuf = { x: 0, y: 0, progress: 0, color: '#2ff3d8', accent: '#f2c96b', id: '' };

    // Per-phase one-shot milestone flags
    let milestone = {
        clampFired: false,
        crystalPopped: [false, false, false, false],
        droneFired: false,
        gateIdleFired: false,
        jumpPeakFired: false,
        absorbImpactFired: false
    };

    function _resetMilestones() {
        milestone.clampFired = false;
        milestone.crystalPopped[0] = false;
        milestone.crystalPopped[1] = false;
        milestone.crystalPopped[2] = false;
        milestone.crystalPopped[3] = false;
        milestone.droneFired = false;
        milestone.gateIdleFired = false;
        milestone.jumpPeakFired = false;
        milestone.absorbImpactFired = false;
    }

    function _ensureScene() {
        if (!scene && typeof window._createZenithScene === 'function') {
            scene = window._createZenithScene();
        }
        return scene;
    }

    function _setPhase(nextPhase) {
        phase = nextPhase;
        st.phase = nextPhase;
        phaseStartMs = _uiNowMs();
        _resetMilestones();
        _setPickerLayer(nextPhase === 'port_pick');

        const sc = _ensureScene();
        const L = sc ? sc.layout : { cx: window.innerWidth * 0.5, cy: window.innerHeight * 0.5, coreX: window.innerWidth * 0.5, coreY: window.innerHeight * 0.5, gateX: window.innerWidth * 0.5, gateY: window.innerHeight * 0.25, returnX: window.innerWidth * 0.5, returnY: window.innerHeight * 0.26, scale: 1 };

        if (nextPhase === 'return_gate') {
            st.bgAlpha = 0;
            st.stationAlpha = 0;
            st.warpAmount = 0;
            st.gateCharge = 0;
            st.gateEnergy = 0;
            st.returnEnergy = 0;
            st.ship.alpha = 1;
            if (sc) sc.clearTrail();
            _playCue('port-gate-open', false);
        } else if (nextPhase === 'jump_home') {
            _stopGateIdle(0.12);
            _playCue('port-jump-home', false);
            if (sc) {
                sc.spawnShockRing(L.returnX, L.returnY, 210 * L.scale, '#ff73c6', 0.65);
                sc.spawnParticles(L.returnX, L.returnY, 28, '#2ff3d8', 220, 0.7);
            }
        } else if (nextPhase === 'port_approach') {
            st.bgAlpha = 1;
            st.stationAlpha = 1;
            st.stationScale = 1;
            st.stationOffsetY = 0;
            st.warpAmount = 0;
            st.returnEnergy = 0;
            st.gateEnergy = 0.55;
            st.gateCharge = 0;
            st.irisOpen = 0;
            st.gateVaneLock = 0;
            st.clampLock = 0;
            st.dronePeel = 0;
            st.claimedIndex = -1;
            st.absorbCrystal = null;
            for (let i = 0; i < 4; i++) { st.crystalPop[i] = 0; st.pedFocus[i] = 0; }
            if (sc) sc.clearTrail();
            _startAmbience();
            _playCue('port-approach', false);
        } else if (nextPhase === 'port_crystals') {
            st.clampLock = 1;
            st.ship.x = L.coreX;
            st.ship.y = L.coreY;
            st.ship.scale = L.scale;
            st.ship.alpha = 1;
            st.ship.stretchY = 1;
            st.ship.thruster = 0.35;
            _playCue('port-crystals', false);
        } else if (nextPhase === 'port_pick') {
            for (let i = 0; i < 4; i++) st.crystalPop[i] = 1;
            st.clampLock = 1;
            st.ship.x = L.coreX;
            st.ship.y = L.coreY;
            st.ship.scale = L.scale;
            st.ship.alpha = 1;
            st.ship.stretchY = 1;
            st.ship.thruster = 0.35;
            // Open real sigil picker on top of Starport scene
            if (typeof _triggerSigilPicker === 'function' && visit) {
                const optionIds = visit.options.map(function (o) { return o.id; });
                _triggerSigilPicker(visit.isEntry, {
                    zenithMode: true,
                    options: optionIds,
                    visitId: visit.id
                });
            }
        } else if (nextPhase === 'port_absorb') {
            _playCue('port-absorb', false);
            st.dronePeel = 0;
        } else if (nextPhase === 'port_jump_out') {
            st.absorbCrystal = null;
            st.fusionPulse = 0;
            if (sc) sc.clearTrail();
            _playCue('port-jump-out', false);
        } else if (nextPhase === 'port_emerge') {
            _stopAmbience(0.15);
            st.stationAlpha = 0;
            st.bgAlpha = 0;
            st.warpAmount = 0;
            st.returnEnergy = 0;
            if (sc) sc.clearTrail();
            _playCue('port-emerge', false);
            // Start combat music when jumping out from run-start Starport
            if (visit && visit.isEntry && !visit.isPreview) _startCombatBgmIfNeeded();
        } else if (nextPhase === 'port_hud_online') {
            // Reveal HUD and mobile controls cleanly
            window._hudHidden = false;
            _setCombatFade(0);
            _syncMobileHud();
            _playCue('port-hud-online', false);
        }

        _updateSkipBtnVisibility();
    }

    function _startCombatBgmIfNeeded() {
        if (!window.AudioMgr || window._tutorialActive) return;
        if (typeof window.AudioMgr.currentBgmId === 'function' && typeof window.AudioMgr.list === 'function') {
            const cur = window.AudioMgr.currentBgmId();
            const curTrack = window.AudioMgr.list().find(function (t) { return t.id === cur; });
            if (!curTrack || curTrack.menuOnly) {
                if (typeof window.AudioMgr.playRandomInGameBgm === 'function') {
                    window.AudioMgr.playRandomInGameBgm();
                }
            }
        }
    }

    function _finishStarportVisit() {
        const wasEntry = visit ? visit.isEntry : false;
        const wasPreview = visit ? visit.isPreview : false;

        _stopAllSfx();
        _removeSkipBtn();
        _setPickerLayer(false);
        _setCombatFade(1);
        if (scene) scene.unmount();

        active = false;
        phase = 'idle';
        st.phase = 'idle';
        visit = null;

        window._zenithActive = false;
        window._hudHidden = false;
        _syncClock();
        _syncMobileHud();

        // Start wave rest cadence matching normal game flow
        if (!wasPreview && typeof _wavePhase !== 'undefined') {
            _wavePhase = 'rest';
            _waveRestTimer = wasEntry ? 2200 : 3000;
        }
    }

    // ---- Public entry points ----

    function isEndlessMode() {
        if (window._tutorialActive) return false;
        if (window._runGameMode === 'showdown' || window._runGameMode === 'custom') return false;
        if (window._gameMode === 'custom' || window._debugSessionActive) return false;
        return true;
    }

    function startEntry() {
        if (active) reset();
        const opts = _rollRealOptions();
        if (!opts.length) return false;

        visitCounter++;
        visit = {
            id: visitCounter,
            isEntry: true,
            isPreview: false,
            options: opts,
            granted: false,
            jumped: false,
            focusIndex: -1,
            chosenIndex: -1,
            chosenSigilId: null,
            startShipPos: _getRealShipScreenPos()
        };

        st.options = opts;
        st.time = 0;
        active = true;
        paused = false;
        window._zenithActive = true;
        window._hudHidden = true;
        _syncClock();
        _syncMobileHud();

        const sc = _ensureScene();
        if (sc) sc.mount();
        lastTickMs = _uiNowMs();
        _setPhase('port_approach');
        return true;
    }

    function startMidRunReturn(preview) {
        // Never open gate if player died on the same frame as the boss
        if (typeof lives !== 'undefined' && lives <= 0) return false;
        if (typeof gameState !== 'undefined' && gameState !== 'playing') return false;
        if (active) return false;

        const opts = _rollRealOptions();
        if (!opts.length) return false;

        _clearBattlefieldForStarport();

        visitCounter++;
        const shipPos = _getRealShipScreenPos();
        visit = {
            id: visitCounter,
            isEntry: false,
            isPreview: !!preview,
            options: opts,
            granted: false,
            jumped: false,
            focusIndex: -1,
            chosenIndex: -1,
            chosenSigilId: null,
            startShipPos: shipPos
        };

        st.options = opts;
        st.time = 0;
        active = true;
        paused = false;
        window._zenithActive = true;
        window._hudHidden = true;
        _syncClock();
        _syncMobileHud();

        const sc = _ensureScene();
        if (sc) sc.mount();
        lastTickMs = _uiNowMs();
        _setPhase('return_gate');
        return true;
    }

    function openDebugPreview() {
        if (active) reset();
        const opts = _rollRealOptions();
        if (!opts.length) return false;

        _clearBattlefieldForStarport();

        visitCounter++;
        visit = {
            id: visitCounter,
            isEntry: false,
            isPreview: true,
            options: opts,
            granted: false,
            jumped: false,
            focusIndex: -1,
            chosenIndex: -1,
            chosenSigilId: null,
            startShipPos: _getRealShipScreenPos()
        };

        st.options = opts;
        st.time = 0;
        active = true;
        paused = false;
        window._zenithActive = true;
        window._hudHidden = true;
        _syncClock();
        _syncMobileHud();

        const sc = _ensureScene();
        if (sc) sc.mount();
        lastTickMs = _uiNowMs();
        _setPhase('port_approach');
        return true;
    }

    // ---- Picker bridge callbacks ----

    function setFocusIndex(idx) {
        if (!visit) return;
        visit.focusIndex = (typeof idx === 'number' && idx >= 0 && idx < 4) ? idx : -1;
    }

    function onReroll(newOptionIds) {
        if (!visit || !Array.isArray(newOptionIds)) return;
        const mapped = _mapIdsToOptions(newOptionIds);
        visit.options = mapped;
        visit.focusIndex = -1;
        st.options = mapped;
        if (scene) {
            const L = scene.layout;
            for (let i = 0; i < Math.min(4, mapped.length); i++) {
                const p = L.pedestals[i];
                scene.spawnParticles(p.x, p.y - 30 * L.scale, 12, mapped[i].color, 130, 0.55);
            }
        }
    }

    function onPickerConfirmed(sigilId, optionIndex, visitId) {
        if (!active || !visit) return false;
        // Strict visitId & single-grant guard (blocks double-click / held Enter)
        if (visitId != null && visitId !== visit.id) return false;
        if (visit.granted) return false;

        visit.granted = true;
        visit.chosenSigilId = sigilId;
        let idx = (typeof optionIndex === 'number' && optionIndex >= 0 && optionIndex < 4) ? optionIndex : -1;
        if (idx < 0) {
            for (let i = 0; i < visit.options.length; i++) {
                if (visit.options[i].id === sigilId) { idx = i; break; }
            }
        }
        visit.chosenIndex = idx;
        st.claimedIndex = idx;

        // Grant sigil once via the split helper in js/sigils/core.js
        if (typeof _grantSigilOnly === 'function') {
            _grantSigilOnly(sigilId);
        }

        _setPhase('port_absorb');
        return true;
    }

    function skipCurrentCinematic() {
        if (!active || !visit) return false;
        if (phase === 'idle' || phase === 'port_pick' || phase === 'port_hud_online') return false;

        _stopOneShots();
        if (phase === 'return_gate' || phase === 'jump_home' || phase === 'port_approach' || phase === 'port_crystals') {
            _stopGateIdle(0.05);
            _startAmbience();
            st.bgAlpha = 1;
            st.stationAlpha = 1;
            st.stationScale = 1;
            st.stationOffsetY = 0;
            st.warpAmount = 0;
            st.returnEnergy = 0;
            st.gateEnergy = 0.55;
            st.gateCharge = 0;
            st.clampLock = 1;
            for (let i = 0; i < 4; i++) st.crystalPop[i] = 1;
            _setPhase('port_pick');
            return true;
        }
        if (phase === 'port_absorb' || phase === 'port_jump_out' || phase === 'port_emerge') {
            _stopAmbience(0.08);
            st.stationAlpha = 0;
            st.bgAlpha = 0;
            st.warpAmount = 0;
            st.absorbCrystal = null;
            if (visit.isEntry && !visit.isPreview) _startCombatBgmIfNeeded();
            const realPos = _getRealShipScreenPos();
            st.ship.x = realPos.x;
            st.ship.y = realPos.y;
            st.ship.scale = realPos.scale;
            st.ship.alpha = 1;
            st.ship.stretchY = 1;
            _setPhase('port_hud_online');
            return true;
        }
        return false;
    }

    // ---- Pause, Tab-Hide, Resize, Reset ----

    function onPause() {
        if (!active) return;
        paused = true;
        // Stop looping Starport SFX so nothing plays in background while paused
        if (sfx.ambience) { _cancelHandle(sfx.ambience, 0.12); sfx.ambience = null; }
        if (sfx.gateIdle) { _cancelHandle(sfx.gateIdle, 0.12); sfx.gateIdle = null; }
        if (skipBtn) skipBtn.style.display = 'none';
    }

    function onResume() {
        if (!active) return;
        paused = false;
        lastTickMs = _uiNowMs();
        if (sfx.ambienceWanted && !sfx.ambience) sfx.ambience = _playCue('port-ambience', true);
        if (sfx.gateIdleWanted && !sfx.gateIdle) sfx.gateIdle = _playCue('port-gate-idle', true);
        _updateSkipBtnVisibility();
    }

    function handleResize() {
        if (scene && scene.isMounted()) scene.resize();
    }

    function reset() {
        _stopAllSfx();
        _removeSkipBtn();
        _setPickerLayer(false);
        _setCombatFade(1);
        if (scene) scene.unmount();
        active = false;
        paused = false;
        phase = 'idle';
        st.phase = 'idle';
        visit = null;
        if (window._sigilPicker && window._sigilPicker.zenithMode) {
            window._sigilPicker = null;
            const ov = document.getElementById('sigil-pick-overlay');
            if (ov) ov.style.display = 'none';
        }
        window._zenithActive = false;
        window._hudHidden = false;
        _syncClock();
        _syncMobileHud();
    }

    // true while the Starport scene is opaque, so the combat world behind it can skip drawing
    function coversBattlefield() {
        return active && phase !== 'idle' && st.bgAlpha >= 0.99;
    }

    function hidesCombatPlayer() {
        if (!active) return false;
        return phase !== 'idle' && phase !== 'port_hud_online';
    }

    // ---- Per-frame update & render driven from gameLoop ----

    function update() {
        if (!active || !visit) return;
        if (paused || (typeof gamePaused !== 'undefined' && gamePaused) || document.hidden) return;

        const now = _uiNowMs();
        const dt = Math.min(0.05, Math.max(0, (now - lastTickMs) / 1000));
        lastTickMs = now;
        st.time += dt;

        const sc = _ensureScene();
        if (!sc) return;
        const L = sc.layout;

        // Smooth pedestal focus interpolation
        for (let i = 0; i < 4; i++) {
            const target = (visit.focusIndex === i) ? 1 : 0;
            st.pedFocus[i] += (target - st.pedFocus[i]) * Math.min(1, dt * 11);
        }

        const elapsed = Math.max(0, (now - phaseStartMs) / 1000);
        const dur = _phaseDur(phase);
        const p = dur > 0 ? _clamp(elapsed / dur, 0, 1) : 1;

        st.shakeX = 0;
        st.shakeY = 0;
        st.shockwave = 0;
        st.fusionPulse = 0;

        if (phase === 'return_gate') {
            const startPos = visit.startShipPos;
            st.returnEnergy = _easeOutCubic(Math.min(1, p * 1.6));
            if (p > 0.32 && !milestone.gateIdleFired) {
                milestone.gateIdleFired = true;
                _startGateIdle();
            }
            // Autopilot ship from real combat position into return gate
            const flyP = _easeInOutCubic(_clamp((p - 0.18) / 0.82, 0, 1));
            st.ship.x = _lerp(startPos.x, L.returnX, flyP);
            st.ship.y = _lerp(startPos.y, L.returnY + 12 * L.scale, flyP);
            st.ship.scale = _lerp(startPos.scale, L.scale * 0.82, flyP);
            st.ship.alpha = 1;
            st.ship.thruster = 0.55 + flyP * 0.9;
            st.ship.stretchY = 1 + flyP * 0.22;
            if (flyP > 0.05) sc.pushTrail(st.ship.x, st.ship.y + 18 * st.ship.scale);

            if (p >= 1) _setPhase('jump_home');

        } else if (phase === 'jump_home') {
            st.returnEnergy = 1 - _easeInQuint(p);
            st.bgAlpha = _easeOutCubic(_clamp(p * 1.4, 0, 1));
            st.warpAmount = Math.sin(p * Math.PI) * 1.15;
            st.ship.x = L.returnX;
            st.ship.y = _lerp(L.returnY, -120, _easeInQuint(p));
            st.ship.scale = L.scale * (0.82 - p * 0.35);
            st.ship.stretchY = 1 + p * 2.4;
            st.ship.thruster = 1.6;
            st.ship.alpha = 1 - _clamp((p - 0.65) / 0.35, 0, 1);
            sc.pushTrail(st.ship.x, st.ship.y + 20 * st.ship.scale);

            if (p >= 1) _setPhase('port_approach');

        } else if (phase === 'port_approach') {
            const ep = _easeOutCubic(p);
            st.bgAlpha = 1;
            st.stationAlpha = _clamp(p * 2.4, 0, 1);
            st.stationScale = _lerp(0.94, 1.0, ep);
            st.stationOffsetY = _lerp(-24 * L.scale, 0, ep);
            st.gateEnergy = 0.55;
            st.ship.x = L.coreX;
            st.ship.y = _lerp(window.innerHeight + 90, L.coreY, ep);
            st.ship.scale = L.scale;
            st.ship.alpha = 1;
            st.ship.thruster = _lerp(1.4, 0.35, ep);
            st.ship.stretchY = _lerp(1.35, 1.0, ep);
            st.clampLock = _clamp((p - 0.72) / 0.25, 0, 1);

            if (p >= 0.88 && !milestone.clampFired) {
                milestone.clampFired = true;
                sc.spawnShockRing(L.coreX, L.coreY, 120 * L.scale, '#2ff3d8', 0.55);
                sc.spawnParticles(L.coreX, L.coreY, 18, '#7affec', 140, 0.55);
            }

            if (p >= 1) _setPhase('port_crystals');

        } else if (phase === 'port_crystals') {
            st.bgAlpha = 1;
            st.stationAlpha = 1;
            st.stationScale = 1;
            st.stationOffsetY = 0;
            st.clampLock = 1;
            st.gateEnergy = 0.6;
            st.dronePeel = 0;

            if (p > 0.25 && !milestone.droneFired) {
                milestone.droneFired = true;
                _playCue('port-drone', false);
            }

            for (let i = 0; i < 4; i++) {
                const startT = i * 0.16;
                const cp = _clamp((p - startT) / 0.45, 0, 1);
                st.crystalPop[i] = _easeOutCubic(cp);
                if (cp > 0.15 && !milestone.crystalPopped[i]) {
                    milestone.crystalPopped[i] = true;
                    const ped = L.pedestals[i];
                    const opt = visit.options[i];
                    const col = opt ? opt.color : '#2ff3d8';
                    sc.spawnParticles(ped.x, ped.y - 30 * L.scale, 14, col, 130, 0.55);
                }
            }

            if (p >= 1) _setPhase('port_pick');

        } else if (phase === 'port_pick') {
            st.bgAlpha = 1;
            st.stationAlpha = 1;
            st.stationScale = 1;
            st.stationOffsetY = 0;
            st.clampLock = 1;
            st.gateEnergy = 0.65 + (visit.focusIndex >= 0 ? 0.15 : 0);
            st.ship.x = L.coreX;
            st.ship.y = L.coreY;
            st.ship.scale = L.scale;
            st.ship.alpha = 1;
            st.ship.thruster = 0.35;
            st.ship.stretchY = 1;

        } else if (phase === 'port_absorb') {
            st.bgAlpha = 1;
            st.stationAlpha = 1;
            st.clampLock = 1 - _clamp((p - 0.65) / 0.35, 0, 1);
            st.dronePeel = _easeOutCubic(p);

            const idx = visit.chosenIndex >= 0 ? visit.chosenIndex : 0;
            const ped = L.pedestals[idx] || L.pedestals[0];
            const opt = visit.options[idx] || { id: visit.chosenSigilId || '', color: '#2ff3d8', accent: '#f2c96b' };

            const ep = _easeInOutCubic(Math.min(1, p / 0.82));
            const arcLift = Math.sin(ep * Math.PI) * 55 * L.scale;
            _absorbBuf.x = _lerp(ped.x, L.coreX, ep);
            _absorbBuf.y = _lerp(ped.y - 30 * L.scale, L.coreY, ep) - arcLift;
            _absorbBuf.progress = ep;
            _absorbBuf.color = opt.color;
            _absorbBuf.accent = opt.accent;
            _absorbBuf.id = opt.id;
            st.absorbCrystal = p < 0.86 ? _absorbBuf : null;

            if (p >= 0.82 && !milestone.absorbImpactFired) {
                milestone.absorbImpactFired = true;
                sc.spawnShockRing(L.coreX, L.coreY, 175 * L.scale, opt.color, 0.6);
                sc.spawnShockRing(L.coreX, L.coreY, 130 * L.scale, '#f2c96b', 0.45);
                sc.spawnParticles(L.coreX, L.coreY, 30, opt.color, 210, 0.65);
            }
            if (p >= 0.78) {
                st.fusionPulse = Math.sin(_clamp((p - 0.78) / 0.22, 0, 1) * Math.PI);
            }
            st.ship.shieldGlow = st.fusionPulse;

            if (p >= 1) _setPhase('port_jump_out');

        } else if (phase === 'port_jump_out') {
            if (!visit.jumped) visit.jumped = true;
            const red = _isReducedMotion();

            // 0..0.54: gate charges & iris opens; 0.54: peak slam; 0.54..1.0: ship launches through gate
            if (p < 0.54) {
                const cp = p / 0.54;
                st.gateCharge = _easeInOutCubic(cp);
                st.gateEnergy = 0.65 + st.gateCharge * 0.95;
                st.gateSpin = cp * 2.2;
                st.gateVaneLock = _easeOutCubic(cp);
                st.irisOpen = _easeOutCubic(cp);
                st.clampLock = 0;
                st.dronePeel = 1;
                st.bgAlpha = 1;
                st.stationAlpha = 1;
                st.stationScale = 1 + cp * 0.04;
                st.ship.x = L.coreX;
                st.ship.y = L.coreY + Math.sin(cp * Math.PI) * 10 * L.scale;
                st.ship.scale = L.scale;
                st.ship.thruster = 0.5 + cp * 1.4;
                st.ship.stretchY = 1 + cp * 0.14;
                st.ship.alpha = 1;
                if (!red && cp > 0.45) {
                    const mag = (cp - 0.45) * 6.5;
                    st.shakeX = (Math.random() - 0.5) * mag;
                    st.shakeY = (Math.random() - 0.5) * mag;
                }
            } else {
                const jp = (p - 0.54) / 0.46;
                if (!milestone.jumpPeakFired) {
                    milestone.jumpPeakFired = true;
                    _stopAmbience(0.2);
                    // supernova blast as the jump gate tears open
                    _playCue('port-breach', false);
                    sc.spawnShockRing(L.gateX, L.gateY, 260 * L.scale, '#2ff3d8', 0.65);
                    sc.spawnShockRing(L.gateX, L.gateY, 200 * L.scale, '#ff73c6', 0.52);
                    sc.spawnParticles(L.gateX, L.gateY, 34, '#7affec', 260, 0.72);
                }
                st.gateCharge = 1 - jp * 0.5;
                st.gateEnergy = 1.6 * (1 - jp * 0.6);
                st.gateSpin = 2.2 + jp * 4.5;
                st.irisOpen = 1;
                st.shockwave = Math.sin(_clamp(jp * 2.5, 0, 1) * Math.PI) * 0.85;
                st.warpAmount = Math.sin(_clamp(jp, 0, 1) * Math.PI) * 1.25;

                // Station zooms past and fades smoothly into the purple combat space
                st.stationScale = 1.04 + _easeInQuint(jp) * 1.15;
                st.stationOffsetY = _easeInQuint(jp) * 280 * L.scale;
                st.stationAlpha = 1 - _easeOutCubic(_clamp(jp * 1.45, 0, 1));
                st.bgAlpha = 1 - _easeInOutCubic(_clamp((jp - 0.35) / 0.65, 0, 1));

                // Ship streaks up through the jump gate
                st.ship.x = L.coreX;
                st.ship.y = _lerp(L.coreY, L.gateY - 220 * L.scale, _easeInQuint(jp));
                st.ship.scale = L.scale * (1 - jp * 0.25);
                st.ship.stretchY = 1.14 + jp * 2.2;
                st.ship.thruster = 2.0;
                st.ship.alpha = 1 - _clamp((jp - 0.62) / 0.38, 0, 1);
                sc.pushTrail(st.ship.x, st.ship.y + 22 * st.ship.scale);

                if (!red && jp < 0.35) {
                    const mag = (1 - jp / 0.35) * 9;
                    st.shakeX = (Math.random() - 0.5) * mag;
                    st.shakeY = (Math.random() - 0.5) * mag;
                }
            }

            if (p >= 1) _setPhase('port_emerge');

        } else if (phase === 'port_emerge') {
            // Re-read real combat ship position every frame so resize/mobile matches pixel-perfectly
            const realPos = _getRealShipScreenPos();
            const ep = _easeOutCubic(p);

            st.bgAlpha = 0;
            st.stationAlpha = 0;
            st.warpAmount = (1 - ep) * 0.45;
            st.ship.x = realPos.x;
            st.ship.y = _lerp(window.innerHeight + 85, realPos.y, ep);
            st.ship.scale = _lerp(realPos.scale * 1.25, realPos.scale, ep);
            st.ship.stretchY = _lerp(1.9, 1.0, ep);
            st.ship.thruster = _lerp(1.6, 0.4, ep);
            st.ship.alpha = _clamp(p * 3.5, 0, 1);

            if (p < 0.72) sc.pushTrail(st.ship.x, st.ship.y + 20 * st.ship.scale);

            if (p >= 1) _setPhase('port_hud_online');

        } else if (phase === 'port_hud_online') {
            st.bgAlpha = 0;
            st.stationAlpha = 0;
            // The combat canvas (ship, shield, frame, every HUD element) fades in over the landed ship once it has arrived.
            const hp = _easeInOutCubic(p);
            const rp = _getRealShipScreenPos();
            st.ship.x = rp.x; st.ship.y = rp.y; st.ship.scale = rp.scale;
            st.ship.stretchY = 1; st.ship.thruster = 0.4;
            st.ship.alpha = 1 - hp;
            _setCombatFade(hp);
            if (p >= 1) {
                _finishStarportVisit();
                return;
            }
        }

        sc.render(st, dt);
    }

    // ---- Global listeners (Space to skip, resize, tab visibility) ----
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    document.addEventListener('visibilitychange', function () {
        if (!active) return;
        if (document.hidden) onPause();
        else if (typeof gamePaused === 'undefined' || !gamePaused) onResume();
    });
    window.addEventListener('keydown', function (e) {
        if (!active) return;
        if (typeof gamePaused !== 'undefined' && gamePaused) return;
        if (e.code === 'Space' && phase !== 'port_pick' && phase !== 'port_hud_online' && phase !== 'idle') {
            e.preventDefault();
            skipCurrentCinematic();
        }
    });

    window.Zenith = {
        isActive: function () { return active; },
        getPhase: function () { return phase; },
        getVisitId: function () { return visit ? visit.id : 0; },
        isEndlessMode: isEndlessMode,
        hidesCombatPlayer: hidesCombatPlayer,
        coversBattlefield: coversBattlefield,
        startEntry: startEntry,
        startMidRunReturn: startMidRunReturn,
        openDebugPreview: openDebugPreview,
        openDebugReturn: function () { return startMidRunReturn(true); },
        setFocusIndex: setFocusIndex,
        onReroll: onReroll,
        onPickerConfirmed: onPickerConfirmed,
        skip: skipCurrentCinematic,
        onPause: onPause,
        onResume: onResume,
        handleResize: handleResize,
        update: update,
        reset: reset
    };
})();
