// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Global UI helpers, called from main.js
function showStartButton(text) {
    const btn = document.getElementById("startBtn");
    if (!btn) return;
    btn.textContent = text;
    const _isGO = typeof gameState !== 'undefined' && gameState === "gameover";
    // min() clamps the Game Over position to a safe distance from the bottom
    // edge on short viewports, same fix as #mainMenuBtn in
    // css/style.css (123px slot: between their 58px and 188px).
    btn.style.top = _isGO ? "min(calc(50% + 143px), calc(100% - 123px))" : "50%";
    btn.style.transform = _isGO ? "translateX(-50%)" : "translate(-50%, -50%)";
    if (_isGO) { btn.classList.add("ds-mode"); } else { btn.classList.remove("ds-mode"); }
    btn.style.display = "block";
    // On mobile, #mc (z-index:300) covers the screen, lift button above it
    btn.style.zIndex = "400";
    btn.style.position = "fixed";
    btn.style.left = "50%";
    btn.style.pointerEvents = "all";
    btn.style.touchAction = "manipulation";
}

function hideStartButton() {
    const btn = document.getElementById("startBtn");
    if (btn) { btn.style.display = "none"; btn.style.zIndex = ""; btn.classList.remove("ds-mode"); }
}

function showMainMenuButton() {
    const btn = document.getElementById("mainMenuBtn");
    if (btn) btn.style.display = "block";
}

function hideMainMenuButton() {
    const btn = document.getElementById("mainMenuBtn");
    if (btn) btn.style.display = "none";
}

// Shared Yes/No guard in front of both Main Menu buttons (the Game Over
// screen's standalone one and the pause screen's) so an accidental click
// doesn't immediately discard the current run. Yes runs whichever real
// menu-return action was passed in; No just closes the confirm overlay.
let _pendingMainMenuAction = null;
function _showConfirmMainMenu(action) {
    _pendingMainMenuAction = action;
    const ov = document.getElementById("confirmMenuOverlay");
    if (ov) ov.style.display = "flex";
}
function _hideConfirmMainMenu() {
    const ov = document.getElementById("confirmMenuOverlay");
    if (ov) ov.style.display = "none";
    _pendingMainMenuAction = null;
}

document.addEventListener('DOMContentLoaded', () => {
    const duelShiftKeys = new Set();
    const relicShiftKeys = new Set();
    window._duelIsShiftHeld = () => relicShiftKeys.size > 0;
    window.addEventListener('keydown', e => {
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') relicShiftKeys.add(e.code);
    });
    window.addEventListener('keyup', e => {
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') relicShiftKeys.delete(e.code);
    });
    window.addEventListener('blur', () => relicShiftKeys.clear());
    const duelConsumedArrows = new Set();

    // Only a Showdown fight (opening, combat, transitions) can be paused. Its menus, ending and recap screen
    // are not a fight in progress, so a tab switch or Esc must not raise the pause overlay over them.
    // main.js reads this too for its backgrounded tab check.
    window._duelPauseBlocked = function () {
        if (window._runGameMode !== 'showdown') return false;
        const s = window._duelSession;
        if (!s) return false;
        return s.state === 'idle' || s.state === 'opponent_select' || s.state === 'weapon_select'
            || s.state === 'result' || s.state === 'victory_burst' || s.state === 'defeat_burst' || s._recapOpened === true;
    };

    window.addEventListener('blur', () => {
        duelShiftKeys.clear();
        duelConsumedArrows.clear();
        if (window._runGameMode !== 'showdown') return;
        keys.left = keys.right = false;
        window._duelReleaseShift?.();
    });
    const startBtn = document.getElementById("startBtn");
    const mainMenuBtn = document.getElementById("mainMenuBtn");

    if (mainMenuBtn) {
        const _goToMenu = () => {
            if (window.Zenith) window.Zenith.reset();
            _resetMarchosiasEffects();
            if (typeof _muiReset === 'function' && window._muiWindupFx) _muiReset();
            gameState = "start";
            hideStartButton();
            hideMainMenuButton();
            if (typeof window._closeVoyageRecap === 'function') window._closeVoyageRecap();
            screenShake.duration = 0;
            if (typeof window._returnToMainMenu === 'function') window._returnToMainMenu();
        };
        const _confirmGoToMenu = () => _showConfirmMainMenu(_goToMenu);
        mainMenuBtn.addEventListener("click", _confirmGoToMenu);
        mainMenuBtn.addEventListener("touchstart", (e) => { e.preventDefault(); _confirmGoToMenu(); }, { passive: false });
        // debug-console.js's debugExitSession calls this directly, skipping
        // the confirm prompt - that exit is already a deliberate debug
        // action, not a click that needs a misclick guard.
        window._goToMenuImmediate = _goToMenu;
    }

    const confirmMenuOverlay = document.getElementById("confirmMenuOverlay");
    const confirmMenuYes = document.getElementById("confirmMenuYes");
    const confirmMenuNo = document.getElementById("confirmMenuNo");
    const _confirmYes = () => {
        const action = _pendingMainMenuAction;
        _hideConfirmMainMenu();
        if (action) action();
    };
    if (confirmMenuYes) {
        confirmMenuYes.addEventListener("click", _confirmYes);
        confirmMenuYes.addEventListener("touchstart", (e) => { e.preventDefault(); _confirmYes(); }, { passive: false });
    }
    if (confirmMenuNo) {
        confirmMenuNo.addEventListener("click", _hideConfirmMainMenu);
        confirmMenuNo.addEventListener("touchstart", (e) => { e.preventDefault(); _hideConfirmMainMenu(); }, { passive: false });
    }
    // Tapping the dimmed backdrop (outside the box) also counts as No.
    if (confirmMenuOverlay) {
        confirmMenuOverlay.addEventListener("click", (e) => {
            if (e.target === confirmMenuOverlay) _hideConfirmMainMenu();
        });
        confirmMenuOverlay.addEventListener("touchstart", (e) => {
            if (e.target === confirmMenuOverlay) { e.preventDefault(); _hideConfirmMainMenu(); }
        }, { passive: false });
    }

    // Elements của màn hình Pause
    const pauseOverlay = document.getElementById("pause-overlay");
    const resumeBtn = document.getElementById("resume-btn");
    const progressContainer = document.getElementById("resume-progress-container");
    const progressBar = document.getElementById("resume-progress-bar");
    const pauseTitle = document.getElementById("pause-title");
    const pauseSubtitle = document.getElementById("pause-subtitle");
    const pauseMainBtns = document.getElementById("pause-main-btns");
    let pauseEpoch = 0;

    startBtn.addEventListener("click", () => {
        startGame();
    });
    // Mobile: touchstart fires more reliably than click on overlapped elements
    startBtn.addEventListener("touchstart", (e) => {
        e.preventDefault();
        startGame();
    }, { passive: false });

    // View Current Position: hides the pause overlay so the frozen game
    // scene underneath becomes visible - gamePaused (and the paused audio
    // mix) is untouched the whole time, this only toggles which of the two
    // full-screen overlays is on top. The peek overlay is transparent but
    // still catches any click/tap to return, same as Esc does on desktop.
    const positionPeekOverlay = document.getElementById("position-peek-overlay");
    const viewPositionBtn = document.getElementById("view-position-btn");
    window._enterPositionPeek = function () {
        if (!gamePaused) return;
        pauseOverlay.style.display = "none";
        if (positionPeekOverlay) positionPeekOverlay.style.display = "block";
    };
    window._exitPositionPeek = function () {
        if (positionPeekOverlay) positionPeekOverlay.style.display = "none";
        if (gamePaused) pauseOverlay.style.display = "flex";
    };
    if (viewPositionBtn) {
        viewPositionBtn.addEventListener("click", window._enterPositionPeek);
        viewPositionBtn.addEventListener("touchstart", (e) => { e.preventDefault(); window._enterPositionPeek(); }, { passive: false });
    }
    if (positionPeekOverlay) {
        positionPeekOverlay.addEventListener("click", window._exitPositionPeek);
        positionPeekOverlay.addEventListener("touchstart", (e) => { e.preventDefault(); window._exitPositionPeek(); }, { passive: false });
    }

    // showPauseScreen cần pauseOverlay nên vẫn ở trong DOMContentLoaded, expose ra window để main.js gọi được
    window.showPauseScreen = function showPauseScreen() {
        _syncGameClock();
        pauseEpoch++;
        if (positionPeekOverlay) positionPeekOverlay.style.display = "none";
        pauseOverlay.style.display = "flex";
        if (pauseMainBtns) pauseMainBtns.style.display = "flex";
        progressContainer.style.display = "none";
        pauseTitle.innerText = "SYSTEM TERMINATED";
        pauseSubtitle.style.display = "block";
        const _pgb = document.getElementById("pause-guide-btns");
        if (_pgb) _pgb.style.display = "flex";
        window._bgPaused = true;
        // Freeze the full mix (bgm + engine/ambient/laser/charging loops)
        // and suspend the audio context while the pause overlay is up, so
        // the game is silent until the player resumes (the reboot animation
        // completes) or leaves for the menu.
        window._tutorialPause?.();
        if (window.Zenith) window.Zenith.onPause();
        if (window.AudioMgr) {
            window.AudioMgr.pauseAll(!window._tutorialActive);
            if (window._tutorialActive && !document.hidden) window.AudioMgr.playTutorialSfx('tut-pause');
        }
    }

    resumeBtn.addEventListener("click", () => {
        if (!gamePaused || progressContainer.style.display === 'block') return;
        if (pauseMainBtns) pauseMainBtns.style.display = "none";
        pauseSubtitle.style.display = "none";
        pauseTitle.innerText = "REBOOTING SYSTEMS...";
        progressContainer.style.display = "block";
        progressBar.style.width = "0%";
        const _pgb = document.getElementById("pause-guide-btns");
        if (_pgb) _pgb.style.display = "none";

        // No real async work happens on resume (audio resume is instant,
        // there's no state to reload) — this is a fixed-duration transition
        // beat only, same nature as the Initiate Hyperjump bar.
        if (window.AudioMgr) window.AudioMgr.resumeAll();

        const DURATION_MS = 500;
        const startTime = _realNow();
        const epoch = pauseEpoch;

        function animateLoading(currentTime) {
            if (epoch !== pauseEpoch || !gamePaused || gameState !== 'playing') return;
            const progress = Math.min(1, (currentTime - startTime) / DURATION_MS);
            progressBar.style.width = (progress * 100) + "%";

            if (progress < 1) {
                requestAnimationFrame(animateLoading);
            } else {
                // Done: hide overlay, reset clock, game loop resumes on its own.
                pauseOverlay.style.display = "none";
                gamePaused = false;
                window._bgPaused = false;
                lastTimeStamp = _realNow(); // reset or pause duration becomes a giant deltaTime spike next frame
                _syncGameClock();
                if (window.Zenith) window.Zenith.onResume();
                window._tutorialResume?.();
            }
        }

        requestAnimationFrame(animateLoading);
    });

    const pauseMenuBtn = document.getElementById("main-menu-btn");
    if (pauseMenuBtn) {
        // Yes ends the run into the Voyage Recap; its own Main Menu button
        // then goes straight to the menu.
        // In Showdown a fight left from here ends in the Showdown recap (never the Voyage Recap). Before the
        // fight has begun there is nothing to summarise, so it goes straight to the menu.
        const _leaveShowdownToMenu = () => {
            if (typeof window._duelQuitToRecap === 'function' && window._duelQuitToRecap()) return;
            if (typeof window._duelReturnToMenu === 'function') window._duelReturnToMenu();
            else if (typeof window._returnToMainMenu === 'function') window._returnToMainMenu();
        };
        const _confirmGoMenuFromPause = () => _showConfirmMainMenu(
            window._runGameMode === 'showdown' ? _leaveShowdownToMenu : () => _endRun(true));
        pauseMenuBtn.addEventListener('click', _confirmGoMenuFromPause);
        pauseMenuBtn.addEventListener('touchstart', (e) => { e.preventDefault(); _confirmGoMenuFromPause(); }, { passive: false });
    }

    document.addEventListener("keydown", (e) => {
        if (e.code === "Escape" && gameState === "playing" && !gamePaused && !window._duelPauseBlocked()) {
            gamePaused = true;
            window.showPauseScreen();
            e.preventDefault();
            return;
        }
        // Already paused: Esc toggles View Current Position instead, same
        // as clicking the button/peek overlay - never touches gamePaused.
        if (e.code === "Escape" && gameState === "playing" && gamePaused) {
            e.preventDefault();
            const _peekOv = document.getElementById("position-peek-overlay");
            if (_peekOv && _peekOv.style.display === "block") {
                window._exitPositionPeek();
            } else {
                window._enterPositionPeek();
            }
            return;
        }

        // Same freeze as main.js's update() (skipped while the sigil picker
        // or Kanade's cutscene is up) — without this, skill keys still fired
        // activateSkillX() using real wall-clock time while everything else
        // was frozen, so e.g. Skill D's charge could silently start (or even
        // resolve instantly, if the overlay sat open longer than the charge
        // time) before the player ever saw the game resume.
        const isPlaying = (gameState === "playing") || (window._runGameMode === 'showdown' && window._duelSession && (window._duelSession.state === 'playing' || window._duelSession.state === 'spell_transition'));
        if (!isPlaying || gamePaused || window._sigilPicker || window._kanadeCutscene || window._zenithActive) return;

        // Skill Shift: Yog-Sothoth
        if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
            if (window._runGameMode === 'showdown') {
                if (!e.repeat) {
                    window._duelTriggerShift?.();
                    if (window._duelSession?.shiftActive || duelShiftKeys.size) duelShiftKeys.add(e.code);
                }
                e.preventDefault();
                return;
            }
            if (!skillShiftActive && performance.now() - lastSkillShift >= skillShiftCooldown && !(window._tutorialLocked && window._tutorialLocked('SH'))
                && !(typeof player !== 'undefined' && player._silenced)) {
                skillShiftActive = true;
                window._shiftActive = true;
                // The domain's whole Van Gogh painting treatment is FULL-tier
                // only. Smart Quality freezes further changes for the rest of
                // the domain the instant _shiftActive flips true (see
                // index.html's FPS watchdog) but never lifts a tier that had
                // already been auto-downgraded before Shift was pressed - so
                // without this, a fight that had recently dipped FPS could
                // silently strip the domain's own showcase effects even
                // though Settings still says "Full". Forcing tier 0 right
                // here gives the domain its best shot every time; the
                // watchdog resumes its own normal downgrade/recovery once
                // Shift ends if performance genuinely can't hold it.
                if (window._smartQuality !== false && typeof window._applyGfxLevel === 'function') window._applyGfxLevel(0);
                skillShiftChargeStart = performance.now();
                if (window.AudioMgr) {
                    window.AudioMgr.enterTimeDomain();
                    if (window._tutorialActive) window.AudioMgr.playTutorialSfx('tut-shift-hold');
                    else window.AudioMgr.playSfx('shift-hold');
                }
                // docs/combat-scaling-rebalance.md Part 5: 2.5s immunity
                // (was 3s), and a shared 6s minimum retrigger interval so
                // repeated short Shift activations can't chain into
                // near-continuous invulnerability.
                if (_hasBuff('coi_mong') && performance.now() >= (window._coiMongCooldownEnd || 0)) {
                    window._coiMongEndTime = performance.now() + 2500;
                    window._coiMongCooldownEnd = performance.now() + 6000;
                    const _markT = performance.now();
                    for (const _e of enemies) {
                        if (_e.type.startsWith('enemy_bullet') || _e.type === 'abyssal_chain' || _e.inCoronation) continue;
                        if (!_e._yogMark) {
                            _e._yogMark = true;
                            _e._yogMarkStart = _markT;
                            _e._yogMarkAccum = 0;
                            applyVulnerability(_e);
                        }
                    }
                }
            }
            e.preventDefault();
        }

        const arrow = e.code === 'ArrowLeft' ? 'left' : e.code === 'ArrowRight' ? 'right' : '';
        if (arrow) {
            if (window._runGameMode === 'showdown') {
                const s = window._duelSession;
                if (s?.shiftActive) {
                    keys[arrow] = true;
                    if (!e.repeat) window._duelShiftTeleport?.(arrow);
                    e.preventDefault();
                    return;
                }
                keys[arrow] = true;
                if (!e.repeat && !(keys.left && keys.right)) window._duelUpdateSkillFDirection?.(arrow === 'left' ? -1 : 1);
            } else if (skillShiftActive) {
                keys[arrow] = true;
                executeShiftTeleport(arrow);
                e.preventDefault();
                return;
            } else {
                keys[arrow] = true;
                if (!e.repeat && !(keys.left && keys.right)) _updateSkillFDirection(arrow === 'left' ? -1 : 1);
            }
        }

        if (window._runGameMode === 'showdown') {
            if (e.code === "KeyF") {
                if (!e.repeat) window._duelTriggerSkillF?.();
                e.preventDefault();
                return;
            }
            if (e.code === "KeyA") {
                if (!e.repeat) window._duelTriggerSkillA?.();
                e.preventDefault();
                return;
            }
            if (e.code === "Space" || e.code === "KeyS" || e.code === "KeyD" || e.code === "KeyG") {
                e.preventDefault();
                return;
            }
        }

        // Cancer, Leo and Capricorn sigils: a banked Riptide Surge, Divine Fate
        // or Mountainfall takes priority over the normal charge/laser, same
        // "works any time, doesn't touch the normal skill's own state" shape as
        // Great Sage's gem release. Each fresh press releases one, Cancer
        // first, then Leo; key repeat from holding Space never releases the second.
        if (e.code === "Space" && !window._tutorialLocked?.('SPC') && (window._tidalSurgeReady || window._leoFateReady || window._muiReady || window._thinReady || window._capricornReady)
            && !(typeof player !== 'undefined' && player._silenced)) {
            if (!e.repeat) _releaseReadySpaceSigil();
            e.preventDefault();
        } else if (e.code === "Space" && !charging && !laserActive && !skillShiftActive && !(window._tutorialLocked && window._tutorialLocked('SPC'))
            && !(typeof player !== 'undefined' && player._silenced)) {
            const _now = performance.now();
            if (_hasBuff('dong_chay_luan_hoi')) {
                // Cycle of Flow: skip the charge phase entirely
                if (_now >= laserCooldownEnd) {
                    _activateOverloadLaser(_now);
                    if (typeof _piscesInstantCast === 'function') _piscesInstantCast('SPC');
                }
            } else {
                charging = true; chargeStartTime = _now;
                if (window.AudioMgr) window.AudioMgr.startCharging();
            }
            e.preventDefault();
        }
        if (e.code === "KeyA") { activateSkillA(); e.preventDefault(); }
        if (e.code === "KeyS") { activateSkillS(); e.preventDefault(); }
        if (e.code === "KeyD") { activateSkillD(); e.preventDefault(); }
        if (e.code === "KeyF") { activateSkillF(); e.preventDefault(); }
        if (e.code === "KeyG") { activateSkillG(); e.preventDefault(); }
    });

    document.addEventListener("keyup", (e) => {
        duelConsumedArrows.delete(e.code);
        if (e.code === "ArrowLeft") keys.left = false;
        if (e.code === "ArrowRight") keys.right = false;

        // Releasing a physical Shift key also clears it after leaving Showdown.
        if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
            duelShiftKeys.delete(e.code);
            if (window._runGameMode === 'showdown') {
                if (!duelShiftKeys.size) window._duelReleaseShift?.();
                return;
            }
            if (window._tutorialActive && skillShiftActive) window.AudioMgr?.playTutorialSfx('tut-shift-release');
            cancelSkillShift();
        }

        if (e.code === "Space" && charging && !laserActive) {
            let chargeDuration = performance.now() - chargeStartTime;
            // Getting silenced mid-charge (e.g. a Goliath hit lands while
            // holding Space) still cancels the charge on release - no shot.
            if (chargeDuration < overloadChargeTime && !(typeof player !== 'undefined' && player._silenced)) {
                let multiplier = 1 + ((Math.min(chargeDuration, maxChargeTime) / maxChargeTime) * (maxMultiplier - 1));
                fireChargedBullet(Math.min(multiplier, maxMultiplier));
            }
            charging = false;
            if (window.AudioMgr) window.AudioMgr.stopCharging();
            e.preventDefault();
        }
    });

    // PC-only resize path. Mobile uses its own handler (index.html, near
    // _initMobileControls) because the canvas is deliberately oversized
    // there (1.282x inflate) — this 1:1 resize would clobber that and
    // desync the skill-button overlay from the canvas whenever Safari's
    // toolbar shows/hides in landscape.
    window.addEventListener("resize", function () {
        if (typeof window._platform !== 'undefined' && window._platform === 'mobile') return;
        canvas.width = window.innerWidth; canvas.height = window.innerHeight;
        ctx.imageSmoothingQuality = "high"; // resizing the canvas resets context state, including this
        player.y = canvas.height - 60;
        skillASensorRadius = Math.min(canvas.width, canvas.height) * 0.9;
        window._tutorialResize?.();
    });
    // Tự động pause khi chuyển tab
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && gameState === 'playing' && !gamePaused && !window._duelPauseBlocked()) {
            gamePaused = true;
            showPauseScreen();
        }
    });

}); // DOMContentLoaded
