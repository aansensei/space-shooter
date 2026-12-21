// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// render/libra-eye.js: Libra Blood Arrow Demon Eye (Quy Nhan), battlefield scan,
// range domain expansion, live sightlines, mid-flight retargeting VFX, and additive trail/bloom layers.

(function () {
    'use strict';

    // Fixed pool capacities (zero per-frame array allocations).
    const MAX_TARGETS = 64;
    const MAX_PARTICLES = 96;
    const MAX_MINI_EYES = 24;
    const MAX_RETARGET_ARCS = 24;
    const MAX_LILY_BURSTS = 24;

    // Phase timings in milliseconds (aligned with 500ms windupDuration).
    const EYE_OPEN_END_MS = 180;
    const SCAN_START_MS = 180;
    const SCAN_END_MS = 420;
    const DOMAIN_START_MS = 320;
    const DOMAIN_CINCH_MS = 440;
    const WINDUP_TOTAL_MS = 500;
    const CLOSE_DURATION_MS = 310;

    // Pre-allocated per-frame target deduplication buffers.
    const _targets = new Array(MAX_TARGETS);
    const _targetIsPrimary = new Uint8Array(MAX_TARGETS);
    const _targetInWindup = new Uint8Array(MAX_TARGETS);
    let _targetCount = 0;
    let _frameStamp = 1;

    // Deterministic PRNG for organic brush/particle variation without Math.random stalls.
    let _rngState = 0x9e3779b9;
    function _rand() {
        _rngState ^= _rngState << 13;
        _rngState ^= _rngState >>> 17;
        _rngState ^= _rngState << 5;
        return (_rngState >>> 0) / 4294967296;
    }

    function _now() {
        return typeof _saNow === 'function' ? _saNow() : performance.now();
    }

    // Read graphics tier and accessibility flags consistent with render/skill-a.js.
    const _gfxFallback = { lvl: 0, mob: false, reduced: false, glow: true, particlesOn: true, bright: 1 };
    function _getGfx() {
        if (typeof _saGfx === 'function') return _saGfx();
        const lvl = typeof _gfxLevel !== 'undefined' ? _gfxLevel : (window._gfxLevel || 0);
        const o = window._fxOpts;
        _gfxFallback.lvl = lvl;
        _gfxFallback.mob = typeof _mobPerf !== 'undefined' ? _mobPerf : (lvl >= 2);
        _gfxFallback.reduced = !!(o && o.reducedMotion);
        _gfxFallback.glow = !_gfxFallback.mob && lvl < 2 && (!o || o.glow !== false);
        _gfxFallback.particlesOn = !o || o.particles !== false;
        _gfxFallback.bright = Math.max(0, Math.min(1, o && o.fxBrightness != null ? o.fxBrightness / 100 : 1));
        return _gfxFallback;
    }

    function _clamp(v, lo, hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    function _easeOutCubic(t) {
        const u = 1 - _clamp(t, 0, 1);
        return 1 - u * u * u;
    }

    function _easeInOutQuad(t) {
        const x = _clamp(t, 0, 1);
        return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    }

    // Pre-baked offscreen sprites (created once, zero per-frame allocations).
    let _spritesReady = false;
    let _sprInkAura = null;
    let _sprCrimsonGlow = null;
    let _sprDomainCircle = null;
    let _sprSigilRing = null;
    let _sprIris = null;
    let _sprMiniEye = null;

    function _makeCanvas(size) {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        return c;
    }

    function _bakeSprites() {
        if (_spritesReady) return;
        _spritesReady = true;

        // 1. Dark ink-wash halo aura (256x256).
        {
            const c = _makeCanvas(256);
            const g = c.getContext('2d');
            const mid = 128;
            const grd = g.createRadialGradient(mid, mid, 12, mid, mid, 122);
            grd.addColorStop(0, 'rgba(8, 0, 5, 0.72)');
            grd.addColorStop(0.42, 'rgba(34, 2, 10, 0.45)');
            grd.addColorStop(0.72, 'rgba(95, 4, 18, 0.16)');
            grd.addColorStop(1, 'rgba(95, 4, 18, 0)');
            g.fillStyle = grd;
            g.fillRect(0, 0, 256, 256);

            // Subtle irregular ink-bleed lobes around the halo edge.
            g.fillStyle = 'rgba(18, 0, 6, 0.22)';
            for (let i = 0; i < 10; i++) {
                const a = (i / 10) * Math.PI * 2 + 0.2;
                const dist = 56 + (i % 3) * 14;
                const rx = 28 + (i % 4) * 8;
                const ry = 14 + (i % 3) * 5;
                g.save();
                g.translate(mid + Math.cos(a) * dist, mid + Math.sin(a) * dist);
                g.rotate(a);
                g.beginPath();
                g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                g.fill();
                g.restore();
            }
            _sprInkAura = c;
        }

        // 2. Soft additive crimson ember glow (128x128).
        {
            const c = _makeCanvas(128);
            const g = c.getContext('2d');
            const mid = 64;
            const grd = g.createRadialGradient(mid, mid, 2, mid, mid, 60);
            grd.addColorStop(0, 'rgba(255, 220, 200, 0.85)');
            grd.addColorStop(0.24, 'rgba(255, 58, 72, 0.58)');
            grd.addColorStop(0.6, 'rgba(180, 8, 24, 0.20)');
            grd.addColorStop(1, 'rgba(120, 0, 14, 0)');
            g.fillStyle = grd;
            g.fillRect(0, 0, 128, 128);
            _sprCrimsonGlow = c;
        }

        // 3. Libra Blood Domain Magic Circle (512x512): original geometric balance lattice.
        {
            const c = _makeCanvas(512);
            const g = c.getContext('2d');
            const mid = 256;

            // Subtle dark crimson-ink ring stain (transparent center so bullets stay crisp).
            const stain = g.createRadialGradient(mid, mid, 120, mid, mid, 248);
            stain.addColorStop(0, 'rgba(14, 0, 6, 0)');
            stain.addColorStop(0.62, 'rgba(120, 4, 18, 0.14)');
            stain.addColorStop(0.84, 'rgba(20, 0, 8, 0.24)');
            stain.addColorStop(0.95, 'rgba(195, 14, 32, 0.18)');
            stain.addColorStop(1, 'rgba(180, 0, 20, 0)');
            g.fillStyle = stain;
            g.fillRect(0, 0, 512, 512);

            g.save();
            g.translate(mid, mid);

            // Outer calligraphic double ring with slight ink-brush offset.
            g.strokeStyle = 'rgba(205, 18, 36, 0.68)';
            g.lineWidth = 2.6;
            g.beginPath(); g.arc(0, 0, 232, 0, Math.PI * 2); g.stroke();

            g.strokeStyle = 'rgba(16, 0, 6, 0.72)';
            g.lineWidth = 4.2;
            g.beginPath(); g.arc(1.5, 1, 227, 0.15, Math.PI * 1.88); g.stroke();

            g.strokeStyle = 'rgba(255, 78, 88, 0.45)';
            g.lineWidth = 1.4;
            g.beginPath(); g.arc(0, 0, 214, 0, Math.PI * 2); g.stroke();

            // Inner octagonal blood-blade lattice (8 spokes + twin Libra scale arcs).
            g.strokeStyle = 'rgba(190, 14, 30, 0.46)';
            g.lineWidth = 1.5;
            for (let i = 0; i < 8; i++) {
                const a = (i * Math.PI) / 4;
                const ca = Math.cos(a), sa = Math.sin(a);
                g.beginPath();
                g.moveTo(ca * 74, sa * 74);
                g.lineTo(ca * 214, sa * 214);
                g.stroke();

                // Tapered blood-blade notch along outer ring.
                g.save();
                g.rotate(a);
                g.fillStyle = i % 2 === 0 ? 'rgba(235, 36, 52, 0.72)' : 'rgba(20, 0, 8, 0.75)';
                g.beginPath();
                g.moveTo(242, 0);
                g.lineTo(222, -6);
                g.lineTo(228, 0);
                g.lineTo(222, 6);
                g.closePath();
                g.fill();
                g.restore();
            }

            // Two intersecting slender rhombuses (scales balance frame).
            for (let k = 0; k < 2; k++) {
                g.save();
                g.rotate(k * (Math.PI / 4));
                g.strokeStyle = k === 0 ? 'rgba(240, 48, 62, 0.52)' : 'rgba(160, 10, 26, 0.40)';
                g.lineWidth = k === 0 ? 1.8 : 1.3;
                g.beginPath();
                g.moveTo(0, -186);
                g.lineTo(186, 0);
                g.lineTo(0, 186);
                g.lineTo(-186, 0);
                g.closePath();
                g.stroke();
                g.restore();
            }

            // Twin opposing crescent scale-pans on the horizontal axis.
            g.strokeStyle = 'rgba(255, 195, 165, 0.48)';
            g.lineWidth = 1.6;
            g.beginPath(); g.arc(-132, 0, 36, -Math.PI * 0.42, Math.PI * 0.42); g.stroke();
            g.beginPath(); g.arc(132, 0, 36, Math.PI * 0.58, Math.PI * 1.42); g.stroke();

            // Fine talisman tick marks around the 152px ring.
            g.strokeStyle = 'rgba(220, 26, 44, 0.48)';
            g.lineWidth = 1.3;
            for (let i = 0; i < 36; i++) {
                const a = (i / 36) * Math.PI * 2;
                const r0 = i % 3 === 0 ? 144 : 149;
                const r1 = 158;
                g.beginPath();
                g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
                g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
                g.stroke();
            }

            // Inner core ring.
            g.strokeStyle = 'rgba(255, 72, 84, 0.55)';
            g.lineWidth = 1.8;
            g.beginPath(); g.arc(0, 0, 74, 0, Math.PI * 2); g.stroke();

            g.restore();
            _sprDomainCircle = c;
        }

        // 4. Orbiting Curse-Seal Ring around the Demon Eye (256x256).
        {
            const c = _makeCanvas(256);
            const g = c.getContext('2d');
            const mid = 128;
            g.save();
            g.translate(mid, mid);

            // Broken ink-crimson calligraphic circle segments.
            g.lineCap = 'round';
            for (let i = 0; i < 6; i++) {
                const a0 = (i * Math.PI) / 3 + 0.08;
                const a1 = a0 + Math.PI / 3 - 0.24;
                g.strokeStyle = 'rgba(18, 0, 6, 0.78)';
                g.lineWidth = 5.0;
                g.beginPath(); g.arc(0, 0, 102, a0, a1); g.stroke();

                g.strokeStyle = 'rgba(228, 26, 44, 0.82)';
                g.lineWidth = 2.0;
                g.beginPath(); g.arc(0, 0, 102, a0, a1); g.stroke();
            }

            // 6 curved blood-blade crescents & golden-bone pinpoints (higanbana echo).
            for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI) / 3;
                g.save();
                g.rotate(a);

                // Curved ink-blade spur.
                g.fillStyle = 'rgba(225, 24, 42, 0.85)';
                g.beginPath();
                g.moveTo(116, 0);
                g.quadraticCurveTo(104, -7, 94, -2);
                g.quadraticCurveTo(102, -1, 106, 0);
                g.quadraticCurveTo(102, 2, 94, 4);
                g.closePath();
                g.fill();

                // Tiny bone-gold bead at tip.
                g.fillStyle = 'rgba(255, 224, 178, 0.88)';
                g.beginPath();
                g.arc(118, 0, 1.8, 0, Math.PI * 2);
                g.fill();

                // Inner balance tick.
                g.strokeStyle = 'rgba(255, 80, 92, 0.55)';
                g.lineWidth = 1.2;
                g.beginPath();
                g.moveTo(84, -4);
                g.lineTo(90, 0);
                g.lineTo(84, 4);
                g.stroke();

                g.restore();
            }

            // Fine inner hairline circle.
            g.strokeStyle = 'rgba(210, 22, 38, 0.35)';
            g.lineWidth = 1.0;
            g.beginPath(); g.arc(0, 0, 86, 0, Math.PI * 2); g.stroke();

            g.restore();
            _sprSigilRing = c;
        }

        // 5. Demon Eye Iris (128x128): molten carmine with ink striations & bone-gold core ring.
        {
            const c = _makeCanvas(128);
            const g = c.getContext('2d');
            const mid = 64;
            const r = 54;

            const irisGrd = g.createRadialGradient(mid, mid, 4, mid, mid, r);
            irisGrd.addColorStop(0, '#ff6868');
            irisGrd.addColorStop(0.28, '#e31226');
            irisGrd.addColorStop(0.68, '#8a0414');
            irisGrd.addColorStop(0.90, '#2a0009');
            irisGrd.addColorStop(1, '#0c0004');
            g.fillStyle = irisGrd;
            g.beginPath(); g.arc(mid, mid, r, 0, Math.PI * 2); g.fill();

            // Fractured radial ink striations.
            g.save();
            g.translate(mid, mid);
            for (let i = 0; i < 28; i++) {
                const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.04;
                const rIn = 14 + (i % 4) * 3;
                const rOut = r - 4 - (i % 3) * 5;
                g.strokeStyle = i % 2 === 0 ? 'rgba(18, 0, 6, 0.52)' : 'rgba(255, 110, 100, 0.34)';
                g.lineWidth = i % 3 === 0 ? 1.8 : 1.1;
                g.beginPath();
                g.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
                g.lineTo(Math.cos(a + 0.03) * rOut, Math.sin(a + 0.03) * rOut);
                g.stroke();
            }

            // Inner hairline bone-gold ring (ties into higanbana golden tips).
            g.strokeStyle = 'rgba(255, 224, 176, 0.62)';
            g.lineWidth = 1.5;
            g.beginPath(); g.arc(0, 0, 21, 0, Math.PI * 2); g.stroke();

            // Dark outer limbal ink ring.
            g.strokeStyle = 'rgba(10, 0, 4, 0.92)';
            g.lineWidth = 4.5;
            g.beginPath(); g.arc(0, 0, r - 1.5, 0, Math.PI * 2); g.stroke();
            g.restore();

            _sprIris = c;
        }

        // 6. Compact Mini Demon Eye sprite (96x96) for mid-flight retarget flashes.
        {
            const c = _makeCanvas(96);
            const g = c.getContext('2d');
            const mid = 48;
            g.save();
            g.translate(mid, mid);

            // Soft crimson halo.
            g.drawImage(_sprCrimsonGlow, -44, -44, 88, 88);

            // Almond eye path.
            g.beginPath();
            g.moveTo(-34, 0);
            g.quadraticCurveTo(0, -24, 34, 0);
            g.quadraticCurveTo(0, 24, -34, 0);
            g.closePath();
            g.fillStyle = '#120006';
            g.fill();

            g.save();
            g.clip();
            g.drawImage(_sprIris, -17, -17, 34, 34);
            // Vertical slit pupil.
            g.fillStyle = '#060002';
            g.beginPath();
            g.moveTo(0, -13);
            g.quadraticCurveTo(3.5, 0, 0, 13);
            g.quadraticCurveTo(-3.5, 0, 0, -13);
            g.closePath();
            g.fill();
            // Tiny catchlight.
            g.fillStyle = 'rgba(255, 232, 212, 0.9)';
            g.beginPath();
            g.arc(-4, -4, 2.2, 0, Math.PI * 2);
            g.fill();
            g.restore();

            // Ink-brush crimson lid rim.
            g.strokeStyle = '#ff3648';
            g.lineWidth = 2.0;
            g.beginPath();
            g.moveTo(-36, 0);
            g.quadraticCurveTo(0, -23, 36, 0);
            g.quadraticCurveTo(0, 23, -36, 0);
            g.stroke();

            g.restore();
            _sprMiniEye = c;
        }
    }

    // Fixed-size object pools (particles, mini-eyes, retarget arcs, lily bursts).
    const _particles = new Array(MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i++) {
        _particles[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, size: 4, life: 0, maxLife: 300, kind: 0 };
    }
    let _particleCursor = 0;

    function _spawnParticle(x, y, vx, vy, size, maxLife, kind) {
        // kind: 0 = ink wisp, 1 = blood tear droplet, 2 = crimson ember
        const p = _particles[_particleCursor];
        _particleCursor = (_particleCursor + 1) % MAX_PARTICLES;
        p.active = true;
        p.x = x; p.y = y;
        p.vx = vx; p.vy = vy;
        p.size = size;
        p.life = 0;
        p.maxLife = maxLife;
        p.kind = kind;
    }

    const _miniEyes = new Array(MAX_MINI_EYES);
    for (let i = 0; i < MAX_MINI_EYES; i++) {
        _miniEyes[i] = { active: false, x: 0, y: 0, angle: 0, startAt: 0, dur: 270, scale: 1 };
    }
    let _miniEyeCursor = 0;

    function _spawnMiniEye(x, y, angle, now, isPrimary) {
        const m = _miniEyes[_miniEyeCursor];
        _miniEyeCursor = (_miniEyeCursor + 1) % MAX_MINI_EYES;
        m.active = true;
        m.x = x; m.y = y;
        m.angle = angle;
        m.startAt = now;
        m.dur = isPrimary ? 310 : 250;
        m.scale = isPrimary ? 1.12 : 0.78;
    }

    const _retargetArcs = new Array(MAX_RETARGET_ARCS);
    for (let i = 0; i < MAX_RETARGET_ARCS; i++) {
        _retargetArcs[i] = { active: false, x0: 0, y0: 0, cx: 0, cy: 0, x1: 0, y1: 0, startAt: 0, dur: 240, isPrimary: false };
    }
    let _arcCursor = 0;

    function _spawnRetargetArc(x0, y0, x1, y1, vx, vy, now, isPrimary) {
        const a = _retargetArcs[_arcCursor];
        _arcCursor = (_arcCursor + 1) % MAX_RETARGET_ARCS;
        a.active = true;
        a.x0 = x0; a.y0 = y0;
        a.x1 = x1; a.y1 = y1;
        // Control point curves along previous velocity slightly so the blood stroke looks whipped.
        const dist = Math.hypot(x1 - x0, y1 - y0) || 1;
        const speed = Math.hypot(vx, vy) || 1;
        const bend = Math.min(85, dist * 0.32);
        a.cx = (x0 + x1) * 0.5 + (vx / speed) * bend;
        a.cy = (y0 + y1) * 0.5 + (vy / speed) * bend;
        a.startAt = now;
        a.dur = isPrimary ? 270 : 210;
        a.isPrimary = isPrimary;
    }

    const _lilyBursts = new Array(MAX_LILY_BURSTS);
    for (let i = 0; i < MAX_LILY_BURSTS; i++) {
        _lilyBursts[i] = { active: false, x: 0, y: 0, startAt: 0, dur: 260, scale: 1, seed: 0 };
    }
    let _lilyCursor = 0;

    function _spawnLilyBurst(x, y, isPrimary, now) {
        const b = _lilyBursts[_lilyCursor];
        _lilyCursor = (_lilyCursor + 1) % MAX_LILY_BURSTS;
        b.active = true;
        b.x = x; b.y = y;
        b.startAt = now;
        b.dur = isPrimary ? 290 : 220;
        b.scale = isPrimary ? 1.25 : 0.78;
        b.seed = _rand() * Math.PI * 2;
    }

    // Shared volley & eye state (synchronized once per frame).
    const _st = {
        lastSyncFrameNow: -1,
        lastNow: 0,
        dt: 0,
        volleyId: 0,
        wasWindup: false,
        inWindup: false,
        windupElapsedMs: 0,
        windupT: 0,
        closing: false,
        closeStartAt: 0,
        closeElapsedMs: 0,
        launchRecoilAt: -9999,
        eyeX: 0,
        eyeY: 0,
        eyeRx: 50,
        eyeRy: 22,
        domainR: 130,
        primaryTarget: null,
        scanRadius: 0,
        scanActive: false,
        tearTimer: 0,
        dissolveSpawned: false,
        gazeDirSeed: 1,
    };

    function _computeLayout() {
        const w = canvas.width;
        const h = canvas.height;
        const minDim = Math.min(w, h);
        const isCompact = w < 520;
        // a floor keeps the eye readable on phones, and it hangs high enough to clear the ship shield
        const scale = _clamp(minDim / 640, 0.9, 1.08);
        _st.eyeRx = (isCompact ? 42 : 54) * scale;
        _st.eyeRy = (isCompact ? 19 : 24) * scale;
        _st.domainR = (isCompact ? 104 : 138) * scale;

        const offsetY = (isCompact ? 112 : 88) * scale;
        const padX = _st.eyeRx + 24;
        const padTop = _st.eyeRy + 36;
        const padBot = _st.eyeRy + 26;
        _st.eyeX = _clamp(player.x, padX, Math.max(padX, w - padX));
        _st.eyeY = _clamp(player.y - offsetY, padTop, Math.max(padTop, h - padBot));
    }

    function _syncFrame(now, gfx) {
        // Ensure we only advance simulation state once per render frame even across 3 draw hooks.
        if (_st.lastSyncFrameNow === now) return;
        const dt = _st.lastNow > 0 ? _clamp(now - _st.lastNow, 0, 50) : 16.67;
        _st.lastNow = now;
        _st.dt = dt;
        _st.lastSyncFrameNow = now;

        _bakeSprites();
        _computeLayout();

        const arrows = window._solArrows;
        _frameStamp++;
        _targetCount = 0;

        let hasWindup = false;
        let earliestWindupAt = Infinity;
        let windupDur = WINDUP_TOTAL_MS;
        let primaryTarget = null;
        let anyTarget = null;

        if (arrows && arrows.length > 0) {
            for (let i = 0; i < arrows.length; i++) {
                const a = arrows[i];
                if (a.state === 'windup') {
                    hasWindup = true;
                    // Mirror drawSolArrows() windup clock mapping for pause safety.
                    if (a._saWindupGeneration !== a.windupStart) {
                        a._saWindupGeneration = a.windupStart;
                        a._saWindupAt = now - _clamp(performance.now() - a.windupStart, 0, a.windupDuration || WINDUP_TOTAL_MS);
                    }
                    if (a._saWindupAt < earliestWindupAt) {
                        earliestWindupAt = a._saWindupAt;
                        windupDur = a.windupDuration || WINDUP_TOTAL_MS;
                    }
                    // Initialize _eyeLast during windup so launch does not trigger a false retarget.
                    a._eyeLast = a.target;
                } else if (a.state === 'flying') {
                    // Detect mid-flight retargeting without modifying sigil-libra.js.
                    if (a._eyeLast === undefined) {
                        a._eyeLast = a.target;
                    } else if (a.target && a.target !== a._eyeLast && a.target.hp > 0 && !a.target._stealthed && Number.isFinite(a.target.x)) {
                        a._eyeLast = a.target;
                        if (gfx.lvl <= 3) {
                            _spawnMiniEye(a.x, a.y, Math.atan2(a.vy, a.vx), now, a.isPrimary);
                        }
                        if (gfx.lvl <= 2) {
                            _spawnRetargetArc(a.x, a.y, a.target.x, a.target.y, a.vx, a.vy, now, a.isPrimary);
                        }
                        // Stamp fresh lock slam on newly acquired target.
                        a.target._leLockAt = now;
                        a.target._leLockVolley = _st.volleyId;
                        a.target._leLockPrimary = !!(a.target._leLockPrimary || a.isPrimary);
                    }

                    // Update fixed 4-point scalar trail history on the arrow (zero array allocs).
                    if (a._leTInit !== 1) {
                        a._leTInit = 1;
                        a._leX0 = a._leX1 = a._leX2 = a._leX3 = a.x;
                        a._leY0 = a._leY1 = a._leY2 = a._leY3 = a.y;
                    } else if (dt > 0) {
                        a._leX3 = a._leX2; a._leY3 = a._leY2;
                        a._leX2 = a._leX1; a._leY2 = a._leY1;
                        a._leX1 = a._leX0; a._leY1 = a._leY0;
                        a._leX0 = a.x;     a._leY0 = a.y;
                    }
                } else {
                    continue;
                }

                // Deduplicate active live targets (at most one sigil and one sightline per enemy).
                const e = a.target;
                if (e && e.hp > 0 && !e._stealthed && Number.isFinite(e.x) && Number.isFinite(e.y)) {
                    if (!anyTarget) anyTarget = e;
                    if (a.isPrimary && !primaryTarget) primaryTarget = e;
                    if (e._leMarkFrame !== _frameStamp) {
                        if (_targetCount < MAX_TARGETS) {
                            e._leMarkFrame = _frameStamp;
                            e._leMarkIdx = _targetCount;
                            _targets[_targetCount] = e;
                            _targetIsPrimary[_targetCount] = a.isPrimary ? 1 : 0;
                            _targetInWindup[_targetCount] = a.state === 'windup' ? 1 : 0;
                            _targetCount++;
                        }
                    } else {
                        const idx = e._leMarkIdx;
                        if (a.isPrimary) _targetIsPrimary[idx] = 1;
                        if (a.state === 'windup') _targetInWindup[idx] = 1;
                    }
                }
            }
        }

        // Detect newly spawned spider lilies for additive ink-slash impact bursts.
        const lilies = window._solArrowLilies;
        if (lilies && lilies.length > 0 && gfx.lvl <= 2) {
            for (let i = 0; i < lilies.length; i++) {
                const l = lilies[i];
                if (!l._leInit) {
                    l._leInit = 1;
                    if (l.life < 6) {
                        _spawnLilyBurst(l.x, l.y, !!(l.cfg && l.cfg.vecScale > 2), now);
                    }
                }
            }
        }

        _st.primaryTarget = primaryTarget || anyTarget;

        // Manage volley transitions: idle -> windup -> closing -> idle.
        if (hasWindup) {
            if (!_st.wasWindup) {
                _st.volleyId++;
                _st.closing = false;
                _st.dissolveSpawned = false;
                _st.tearTimer = 0;
                _st.gazeDirSeed = _rand() < 0.5 ? -1 : 1;
            }
            _st.inWindup = true;
            _st.wasWindup = true;
            _st.windupElapsedMs = _clamp(now - earliestWindupAt, 0, windupDur);
            _st.windupT = _clamp(_st.windupElapsedMs / windupDur, 0, 1);

            // Compute battlefield scan front (180ms to 420ms).
            const maxR = Math.hypot(
                Math.max(_st.eyeX, canvas.width - _st.eyeX),
                Math.max(_st.eyeY, canvas.height - _st.eyeY)
            );
            if (_st.windupElapsedMs >= SCAN_START_MS) {
                const rawP = _clamp((_st.windupElapsedMs - SCAN_START_MS) / (SCAN_END_MS - SCAN_START_MS), 0, 1);
                const easedP = 1 - Math.pow(1 - rawP, 2.2);
                _st.scanRadius = easedP * maxR;
                _st.scanActive = _st.windupElapsedMs <= SCAN_END_MS + 40;
            } else {
                _st.scanRadius = 0;
                _st.scanActive = false;
            }

            // Activate lock sigil on each targeted enemy as the scan wave sweeps over it.
            for (let i = 0; i < _targetCount; i++) {
                const e = _targets[i];
                if (!_targetInWindup[i]) continue;
                if (e._leLockVolley !== _st.volleyId) {
                    const hitByScan = gfx.reduced
                        ? (_st.windupElapsedMs >= SCAN_START_MS)
                        : (_st.windupElapsedMs >= SCAN_START_MS &&
                            (Math.hypot(e.x - _st.eyeX, e.y - _st.eyeY) <= _st.scanRadius || _st.windupElapsedMs >= SCAN_END_MS));
                    if (hitByScan) {
                        e._leLockVolley = _st.volleyId;
                        e._leLockAt = now;
                        e._leLockPrimary = _targetIsPrimary[i] === 1;
                    }
                } else if (_targetIsPrimary[i] === 1) {
                    e._leLockPrimary = true;
                }
            }

            // Spawn blood tear droplets from the demon eye corners (gfxLevel <= 2).
            if (gfx.particlesOn && gfx.lvl <= 2 && dt > 0 && _st.windupElapsedMs > 90) {
                _st.tearTimer += dt;
                const interval = gfx.lvl === 0 ? 55 : (gfx.lvl === 1 ? 85 : 130);
                if (_st.tearTimer >= interval) {
                    _st.tearTimer = 0;
                    const side = _rand() < 0.5 ? -1 : 1;
                    const tx = _st.eyeX + side * _st.eyeRx * (0.42 + _rand() * 0.34);
                    const ty = _st.eyeY + _st.eyeRy * 0.45;
                    _spawnParticle(tx, ty, (side * 0.15) + (_rand() - 0.5) * 0.35, 0.75 + _rand() * 0.85, 2.1 + _rand() * 1.4, 340 + _rand() * 180, 1);
                }
            }
        } else {
            _st.inWindup = false;
            _st.scanActive = false;
            if (_st.wasWindup) {
                // Windup just ended -> arrows launched! Start 310ms closing & ink dissolve.
                _st.wasWindup = false;
                _st.closing = true;
                _st.closeStartAt = now;
                _st.launchRecoilAt = now;
                _st.dissolveSpawned = false;
            }
            if (_st.closing) {
                _st.closeElapsedMs = now - _st.closeStartAt;
                if (!_st.dissolveSpawned && gfx.particlesOn && gfx.lvl <= 3) {
                    _st.dissolveSpawned = true;
                    const count = gfx.lvl === 0 ? 22 : (gfx.lvl === 1 ? 15 : (gfx.lvl === 2 ? 9 : 5));
                    for (let i = 0; i < count; i++) {
                        const a = (i / count) * Math.PI * 2 + _rand() * 0.4;
                        const r = _st.domainR * (0.45 + _rand() * 0.55);
                        const spd = 0.7 + _rand() * 1.6;
                        _spawnParticle(
                            player.x + Math.cos(a) * r,
                            player.y + Math.sin(a) * r,
                            Math.cos(a) * spd,
                            Math.sin(a) * spd - 0.35,
                            8 + _rand() * 10,
                            300 + _rand() * 200,
                            i % 3 === 0 ? 2 : 0
                        );
                    }
                    // Ink wisps dissolving from the closing eye.
                    const eyeCount = gfx.lvl === 0 ? 10 : (gfx.lvl <= 2 ? 6 : 3);
                    for (let i = 0; i < eyeCount; i++) {
                        const a = _rand() * Math.PI * 2;
                        _spawnParticle(
                            _st.eyeX + Math.cos(a) * _st.eyeRx * 0.7,
                            _st.eyeY + Math.sin(a) * _st.eyeRy * 0.7,
                            Math.cos(a) * (0.6 + _rand() * 1.1),
                            Math.sin(a) * 0.5 - 0.55,
                            6 + _rand() * 8,
                            280 + _rand() * 180,
                            0
                        );
                    }
                }
                if (_st.closeElapsedMs >= CLOSE_DURATION_MS) {
                    _st.closing = false;
                }
            }
        }

        // Advance pooled particles.
        if (dt > 0) {
            const step = dt / 16.67;
            for (let i = 0; i < MAX_PARTICLES; i++) {
                const p = _particles[i];
                if (!p.active) continue;
                p.life += dt;
                if (p.life >= p.maxLife) { p.active = false; continue; }
                p.x += p.vx * step;
                p.y += p.vy * step;
                if (p.kind === 1) {
                    p.vy += 0.06 * step; // gravity on blood tear droplets
                } else {
                    p.vx *= 0.96;
                    p.vy *= 0.96;
                }
            }
        }
    }

    // PASS 1 (UNDER-LAYER): Blood Domain, Battlefield Scan, Live Sightlines.
    // Drawn BEFORE enemies, player, and enemy bullets so bullets stay 100% readable.
    function _libraEyeDrawDomain() {
        if (typeof ctx === 'undefined' || typeof canvas === 'undefined' || typeof player === 'undefined') return;
        const now = _now();
        const gfx = _getGfx();
        _syncFrame(now, gfx);

        const active = _st.inWindup || _st.closing;
        let hasParticles = false;
        for (let i = 0; i < MAX_PARTICLES; i++) {
            if (_particles[i].active) { hasParticles = true; break; }
        }
        if (!active && !hasParticles) return;

        const bright = gfx.bright;
        ctx.save();

        // 1. Blood Domain Circle under ship (320ms..500ms expand + cinch, then 310ms dissolve).
        if (_st.inWindup && _st.windupElapsedMs >= DOMAIN_START_MS) {
            const domP = _clamp((_st.windupElapsedMs - DOMAIN_START_MS) / (WINDUP_TOTAL_MS - DOMAIN_START_MS), 0, 1);
            const cinchP = _clamp((_st.windupElapsedMs - DOMAIN_CINCH_MS) / (WINDUP_TOTAL_MS - DOMAIN_CINCH_MS), 0, 1);
            const grow = _easeOutCubic(_clamp(domP * 1.45, 0, 1));
            const cinchScale = 1 - 0.18 * _easeInOutQuad(cinchP);
            const curR = _st.domainR * (0.45 + 0.62 * grow) * cinchScale;
            const alpha = (0.34 + 0.24 * grow + 0.14 * cinchP) * bright;

            // Baked Libra Blood Domain circle.
            if (gfx.lvl <= 3) {
                const rot = gfx.reduced ? 0 : (now * 0.00055);
                ctx.save();
                ctx.translate(player.x, player.y);
                ctx.rotate(rot);
                ctx.globalAlpha = alpha * (gfx.lvl <= 1 ? 0.82 : 0.65);
                ctx.drawImage(_sprDomainCircle, -curR, -curR, curR * 2, curR * 2);
                ctx.restore();
            } else {
                // Level 4 ultra-lite: crisp single crimson ring.
                ctx.strokeStyle = 'rgba(210, 22, 38, ' + (alpha * 0.65).toFixed(2) + ')';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(player.x, player.y, curR, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Firing-zone outer perimeter ring that brightens then cinches tightly at launch.
            const zoneR = _st.domainR * (1.85 - 0.88 * _easeInOutQuad(cinchP)) * (0.7 + 0.3 * grow);
            ctx.strokeStyle = 'rgba(255, 52, 68, ' + ((0.16 + 0.26 * cinchP) * bright).toFixed(2) + ')';
            ctx.lineWidth = 1.2 + 1.4 * cinchP;
            ctx.beginPath();
            ctx.arc(player.x, player.y, zoneR, 0, Math.PI * 2);
            ctx.stroke();

            // Subtle translucent crimson range wash (strictly low alpha so enemy bullets pop).
            if (gfx.lvl <= 1 && !gfx.reduced) {
                ctx.fillStyle = 'rgba(135, 4, 20, ' + ((0.035 + 0.035 * cinchP) * bright).toFixed(3) + ')';
                ctx.beginPath();
                ctx.arc(player.x, player.y, zoneR, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (_st.closing) {
            // Post-fire domain ink dissolve over 310ms.
            const cp = _clamp(_st.closeElapsedMs / CLOSE_DURATION_MS, 0, 1);
            const fade = 1 - cp;
            const curR = _st.domainR * (0.92 + 0.28 * _easeOutCubic(cp));
            if (gfx.lvl <= 3 && fade > 0.02) {
                ctx.save();
                ctx.translate(player.x, player.y);
                ctx.rotate(gfx.reduced ? 0 : (now * 0.00055 + cp * 0.35));
                ctx.globalAlpha = fade * 0.52 * bright;
                ctx.drawImage(_sprDomainCircle, -curR, -curR, curR * 2, curR * 2);
                ctx.restore();
            }

            // Sharp crimson launch recoil ring during first 180ms after release.
            if (!gfx.reduced && _st.closeElapsedMs < 180) {
                const rp = _st.closeElapsedMs / 180;
                const recR = _st.domainR * (0.65 + 1.35 * _easeOutCubic(rp));
                ctx.strokeStyle = 'rgba(255, 68, 82, ' + ((1 - rp) * 0.42 * bright).toFixed(2) + ')';
                ctx.lineWidth = 2.4 * (1 - rp) + 0.6;
                ctx.beginPath();
                ctx.arc(player.x, player.y, recR, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        // 2. Battlefield Scan Wave (180ms..420ms).
        if (_st.inWindup && _st.scanActive) {
            const rawP = _clamp((_st.windupElapsedMs - SCAN_START_MS) / (SCAN_END_MS - SCAN_START_MS), 0, 1);
            const fadeOut = rawP > 0.78 ? (1 - (rawP - 0.78) / 0.22) : 1;
            const fadeIn = rawP < 0.12 ? (rawP / 0.12) : 1;
            const waveA = fadeIn * fadeOut * bright;

            if (gfx.reduced) {
                // Reduced motion: calm stationary crimson horizon ring around the eye.
                const rr = _st.domainR * 1.15;
                ctx.strokeStyle = 'rgba(220, 24, 42, ' + (0.28 * waveA).toFixed(2) + ')';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(_st.eyeX, _st.eyeY, rr, 0, Math.PI * 2);
                ctx.stroke();
            } else if (waveA > 0.01) {
                const r = _st.scanRadius;
                // Soft translucent trailing crimson band (low alpha to protect bullet visibility).
                if (gfx.lvl <= 2 && r > 18) {
                    ctx.strokeStyle = 'rgba(175, 8, 24, ' + (0.075 * waveA).toFixed(3) + ')';
                    ctx.lineWidth = 24;
                    ctx.beginPath();
                    ctx.arc(_st.eyeX, _st.eyeY, Math.max(4, r - 12), 0, Math.PI * 2);
                    ctx.stroke();
                }

                // Leading crisp crimson scan arc.
                ctx.strokeStyle = 'rgba(255, 58, 72, ' + (0.42 * waveA).toFixed(2) + ')';
                ctx.lineWidth = gfx.lvl <= 2 ? 2.4 : 1.5;
                ctx.beginPath();
                ctx.arc(_st.eyeX, _st.eyeY, r, 0, Math.PI * 2);
                ctx.stroke();

                // Dark ink-shadow echo ring just behind the scan front.
                if (gfx.lvl <= 1 && r > 22) {
                    ctx.strokeStyle = 'rgba(14, 0, 6, ' + (0.34 * waveA).toFixed(2) + ')';
                    ctx.lineWidth = 3.2;
                    ctx.beginPath();
                    ctx.arc(_st.eyeX, _st.eyeY, r - 14, 0, Math.PI * 2);
                    ctx.stroke();
                }

                // Faint radial gaze rays from the eye to the scan perimeter (gfxLevel 0..1).
                if (gfx.lvl <= 1 && r > 30) {
                    ctx.strokeStyle = 'rgba(225, 30, 48, ' + (0.085 * waveA).toFixed(3) + ')';
                    ctx.lineWidth = 1.1;
                    ctx.beginPath();
                    const rayCount = gfx.lvl === 0 ? 8 : 5;
                    const rot = rawP * 0.45;
                    for (let i = 0; i < rayCount; i++) {
                        const ang = rot + (i / rayCount) * Math.PI * 2;
                        ctx.moveTo(_st.eyeX + Math.cos(ang) * 28, _st.eyeY + Math.sin(ang) * 28);
                        ctx.lineTo(_st.eyeX + Math.cos(ang) * r, _st.eyeY + Math.sin(ang) * r);
                    }
                    ctx.stroke();
                }
            }
        }

        // 3. Live Targeting Sightlines (320ms..500ms windup, tracking arrow.target every frame).
        if (_st.inWindup && _st.windupElapsedMs >= DOMAIN_START_MS && _targetCount > 0) {
            const domP = _clamp((_st.windupElapsedMs - DOMAIN_START_MS) / (WINDUP_TOTAL_MS - DOMAIN_START_MS), 0, 1);
            const cinchP = _clamp((_st.windupElapsedMs - DOMAIN_CINCH_MS) / (WINDUP_TOTAL_MS - DOMAIN_CINCH_MS), 0, 1);
            const extend = _easeOutCubic(_clamp(domP * 2.1, 0, 1));
            const px = player.x, py = player.y;

            // Batch secondary sightlines into a single path for minimal draw calls.
            ctx.strokeStyle = 'rgba(205, 18, 36, ' + ((0.18 + 0.14 * cinchP) * bright).toFixed(2) + ')';
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            for (let i = 0; i < _targetCount; i++) {
                if (!_targetInWindup[i] || _targetIsPrimary[i] === 1) continue;
                const e = _targets[i];
                const ex = px + (e.x - px) * extend;
                const ey = py + (e.y - py) * extend;
                ctx.moveTo(px, py);
                ctx.lineTo(ex, ey);
            }
            ctx.stroke();

            // Primary sightlines: distinct double-layer crimson + pale bone core + chevron.
            for (let i = 0; i < _targetCount; i++) {
                if (!_targetInWindup[i] || _targetIsPrimary[i] !== 1) continue;
                const e = _targets[i];
                const dx = e.x - px;
                const dy = e.y - py;
                const ex = px + dx * extend;
                const ey = py + dy * extend;

                ctx.strokeStyle = 'rgba(255, 48, 66, ' + ((0.36 + 0.22 * cinchP) * bright).toFixed(2) + ')';
                ctx.lineWidth = 2.4 - 0.6 * cinchP;
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(ex, ey);
                ctx.stroke();

                if (gfx.lvl <= 3) {
                    ctx.strokeStyle = 'rgba(255, 224, 206, ' + ((0.28 + 0.26 * cinchP) * bright).toFixed(2) + ')';
                    ctx.lineWidth = 0.9;
                    ctx.beginPath();
                    ctx.moveTo(px, py);
                    ctx.lineTo(ex, ey);
                    ctx.stroke();
                }

                // Sliding directional chevron along primary sightline (skipped in reducedMotion).
                if (gfx.lvl <= 2 && !gfx.reduced && extend > 0.5) {
                    const dist = Math.hypot(dx, dy) || 1;
                    const ux = dx / dist, uy = dy / dist;
                    const nx = -uy, ny = ux;
                    const slide = 0.25 + 0.55 * domP;
                    const cx = px + dx * slide;
                    const cy = py + dy * slide;
                    ctx.strokeStyle = 'rgba(255, 205, 185, ' + (0.55 * bright).toFixed(2) + ')';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(cx - ux * 8 + nx * 6, cy - uy * 8 + ny * 6);
                    ctx.lineTo(cx + ux * 5, cy + uy * 5);
                    ctx.lineTo(cx - ux * 8 - nx * 6, cy - uy * 8 - ny * 6);
                    ctx.stroke();
                }
            }
        }

        // 4. Pooled domain-dissolve ink wisps & embers (drawn under enemies/bullets).
        if (hasParticles && gfx.particlesOn && gfx.lvl <= 3) {
            for (let i = 0; i < MAX_PARTICLES; i++) {
                const p = _particles[i];
                if (!p.active || p.kind === 1) continue; // blood tears draw in overlay pass
                const prog = p.life / p.maxLife;
                const a = (1 - prog) * bright;
                if (a <= 0.02) continue;
                if (p.kind === 0) {
                    const rad = p.size * (1 + prog * 0.9);
                    ctx.globalAlpha = a * 0.45;
                    ctx.drawImage(_sprInkAura, p.x - rad, p.y - rad, rad * 2, rad * 2);
                } else {
                    ctx.globalAlpha = a * 0.72;
                    ctx.fillStyle = '#ff4456';
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size * 0.28 * (1 - prog * 0.5), 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        ctx.restore();
    }

    // PASS 2 (ARROW LAYER): Additive ink-blood wake ribbons, primary eye glint,
    // and mid-flight retargeting blood-brush redirection strokes.
    function _libraEyeDrawArrows() {
        if (typeof ctx === 'undefined' || typeof canvas === 'undefined') return;
        const now = _now();
        const gfx = _getGfx();
        _syncFrame(now, gfx);

        const arrows = window._solArrows;
        const bright = gfx.bright;

        // 1. Retargeting blood-brush redirection strokes.
        let drewAnyArc = false;
        for (let i = 0; i < MAX_RETARGET_ARCS; i++) {
            const arc = _retargetArcs[i];
            if (!arc.active) continue;
            const age = now - arc.startAt;
            if (age >= arc.dur || age < 0) { arc.active = false; continue; }
            if (!drewAnyArc) { ctx.save(); ctx.lineCap = 'round'; drewAnyArc = true; }
            const prog = age / arc.dur;
            const a = (1 - prog) * (1 - prog) * bright;

            // Dark ink under-stroke.
            ctx.strokeStyle = 'rgba(14, 0, 6, ' + (a * 0.65).toFixed(2) + ')';
            ctx.lineWidth = (arc.isPrimary ? 5.2 : 3.2) * (1 - prog * 0.4);
            ctx.beginPath();
            ctx.moveTo(arc.x0, arc.y0);
            ctx.quadraticCurveTo(arc.cx, arc.cy, arc.x1, arc.y1);
            ctx.stroke();

            // Glowing crimson blood-brush core stroke.
            ctx.strokeStyle = 'rgba(255, 42, 60, ' + (a * 0.85).toFixed(2) + ')';
            ctx.lineWidth = (arc.isPrimary ? 2.4 : 1.5) * (1 - prog * 0.45);
            ctx.beginPath();
            ctx.moveTo(arc.x0, arc.y0);
            ctx.quadraticCurveTo(arc.cx, arc.cy, arc.x1, arc.y1);
            ctx.stroke();
        }
        if (drewAnyArc) ctx.restore();

        // 2. Additive ink-blood calligraphy ribbon & spine eye glint on flying arrows (batched).
        if (!arrows || arrows.length === 0 || gfx.lvl >= 3) return;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Secondary arrow wakes batched into 2 strokes (gfxLevel 0 only).
        if (gfx.lvl === 0) {
            let hasSec = false;
            ctx.strokeStyle = 'rgba(180, 10, 26, ' + (0.35 * bright).toFixed(2) + ')';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            for (let i = 0; i < arrows.length; i++) {
                const a = arrows[i];
                if (a.state !== 'flying' || a._leTInit !== 1 || a.isPrimary) continue;
                hasSec = true;
                ctx.moveTo(a._leX0, a._leY0);
                ctx.lineTo(a._leX1, a._leY1);
                ctx.lineTo(a._leX2, a._leY2);
                ctx.lineTo(a._leX3, a._leY3);
            }
            if (hasSec) {
                ctx.stroke();
                ctx.strokeStyle = 'rgba(255, 58, 72, ' + (0.38 * bright).toFixed(2) + ')';
                ctx.lineWidth = 1.15;
                ctx.beginPath();
                for (let i = 0; i < arrows.length; i++) {
                    const a = arrows[i];
                    if (a.state !== 'flying' || a._leTInit !== 1 || a.isPrimary) continue;
                    ctx.moveTo(a._leX0, a._leY0);
                    ctx.lineTo(a._leX1, a._leY1);
                    ctx.lineTo(a._leX2, a._leY2);
                }
                ctx.stroke();
            }
        }

        // Primary arrow wakes batched into 2 strokes (gfxLevel <= 2).
        let hasPrim = false;
        ctx.strokeStyle = 'rgba(16, 0, 6, ' + (0.55 * bright).toFixed(2) + ')';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        for (let i = 0; i < arrows.length; i++) {
            const a = arrows[i];
            if (a.state !== 'flying' || a._leTInit !== 1 || !a.isPrimary) continue;
            hasPrim = true;
            ctx.moveTo(a._leX0, a._leY0);
            ctx.lineTo(a._leX1, a._leY1);
            ctx.lineTo(a._leX2, a._leY2);
            ctx.lineTo(a._leX3, a._leY3);
        }
        if (hasPrim) {
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 44, 62, ' + (0.62 * bright).toFixed(2) + ')';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            for (let i = 0; i < arrows.length; i++) {
                const a = arrows[i];
                if (a.state !== 'flying' || a._leTInit !== 1 || !a.isPrimary) continue;
                ctx.moveTo(a._leX0, a._leY0);
                ctx.lineTo(a._leX1, a._leY1);
                ctx.lineTo(a._leX2, a._leY2);
            }
            ctx.stroke();

            // Subtle vertical-slit blood eye glint on primary arrow spines.
            for (let i = 0; i < arrows.length; i++) {
                const a = arrows[i];
                if (a.state !== 'flying' || a._leTInit !== 1 || !a.isPrimary) continue;
                const ang = Math.atan2(a.vy, a.vx);
                ctx.save();
                ctx.translate(a.x, a.y);
                ctx.rotate(ang);
                ctx.fillStyle = 'rgba(255, 224, 196, ' + (0.88 * bright).toFixed(2) + ')';
                ctx.beginPath();
                ctx.ellipse(10, 0, 5.5, 2.1, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#120006';
                ctx.beginPath();
                ctx.ellipse(10, 0, 1.3, 2.0, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
        ctx.restore();
    }

    // PASS 3 (OVERLAY LAYER): Lily ink-slash bursts, per-enemy Lock Sigils,
    // retarget Mini-Eyes, and the Main Demon Eye (Quy Nhan).
    // Drawn AFTER enemies & lilies, BEFORE enemy bullets so dodging stays clear.
    function _drawLockSigil(e, isPrimary, now, gfx, bright) {
        const lockAt = e._leLockAt || 0;
        const age = now - lockAt;
        // During windup, do not draw until scan wave activates this target.
        if (_st.inWindup && e._leLockVolley !== _st.volleyId) return;

        const slamT = _clamp(age / 115, 0, 1);
        const slamScale = gfx.reduced ? 1 : (1 + 0.62 * Math.pow(1 - slamT, 2.2));
        const alpha = _clamp(age / 50, 0.15, 1) * bright;
        const baseR = (e.size || 24) * 0.5 + (isPrimary ? 17 : 11);
        const r = baseR * slamScale;

        ctx.save();
        ctx.translate(e.x, e.y);

        if (isPrimary) {
            const rot = gfx.reduced ? 0 : (now * 0.0011);

            // Brief crimson impact flare right as the lock slams shut.
            if (!gfx.reduced && age < 140 && gfx.glow) {
                const fa = (1 - age / 140) * 0.55 * bright;
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = fa;
                ctx.drawImage(_sprCrimsonGlow, -r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = 1;
            }

            // Outer dark-ink fractured ring.
            ctx.strokeStyle = 'rgba(14, 0, 6, ' + (0.78 * alpha).toFixed(2) + ')';
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();

            // Outer glowing crimson seal ring.
            ctx.strokeStyle = 'rgba(255, 42, 62, ' + (0.88 * alpha).toFixed(2) + ')';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();

            // 4 inward-pointing blood-blade talons (rotating slowly).
            ctx.save();
            ctx.rotate(rot);
            ctx.fillStyle = 'rgba(255, 56, 74, ' + (0.92 * alpha).toFixed(2) + ')';
            ctx.strokeStyle = 'rgba(16, 0, 6, ' + (0.85 * alpha).toFixed(2) + ')';
            ctx.lineWidth = 1.1;
            for (let k = 0; k < 4; k++) {
                ctx.rotate(Math.PI / 2);
                ctx.beginPath();
                ctx.moveTo(r + 7, 0);
                ctx.lineTo(r - 4, -3.6);
                ctx.lineTo(r - 7, 0);
                ctx.lineTo(r - 4, 3.6);
                ctx.closePath();
                ctx.fill();
                if (gfx.lvl <= 2) ctx.stroke();
            }
            ctx.restore();

            // Counter-rotating inner Libra diamond-scale frame (gfxLevel <= 2).
            if (gfx.lvl <= 2) {
                const ir = r * 0.72;
                ctx.save();
                ctx.rotate(-rot * 1.3);
                ctx.strokeStyle = 'rgba(255, 224, 186, ' + (0.72 * alpha).toFixed(2) + ')';
                ctx.lineWidth = 1.25;
                ctx.beginPath();
                ctx.moveTo(0, -ir);
                ctx.lineTo(ir, 0);
                ctx.lineTo(0, ir);
                ctx.lineTo(-ir, 0);
                ctx.closePath();
                ctx.stroke();
                ctx.restore();
            }
        } else {
            // Secondary target: sleek compact 3-talon crimson ink seal.
            const rot = gfx.reduced ? 0 : (-now * 0.0009);
            ctx.strokeStyle = 'rgba(215, 22, 40, ' + (0.68 * alpha).toFixed(2) + ')';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();

            if (gfx.lvl <= 3) {
                ctx.rotate(rot);
                ctx.fillStyle = 'rgba(235, 34, 52, ' + (0.80 * alpha).toFixed(2) + ')';
                const step = (Math.PI * 2) / 3;
                for (let k = 0; k < 3; k++) {
                    ctx.rotate(step);
                    ctx.beginPath();
                    ctx.moveTo(r + 5, 0);
                    ctx.lineTo(r - 3, -2.6);
                    ctx.lineTo(r - 3, 2.6);
                    ctx.closePath();
                    ctx.fill();
                }
            }
        }

        ctx.restore();
    }

    function _drawMainDemonEye(now, gfx, bright) {
        let open = 0;
        let alpha = 1;
        let gazeLock = 0;

        if (_st.inWindup) {
            const ms = _st.windupElapsedMs;
            if (gfx.reduced) {
                open = 1;
                alpha = _clamp(ms / 140, 0, 1);
                gazeLock = 1;
            } else {
                // 0..180ms: slow ominous crack then snappy wide open.
                const op = _clamp(ms / EYE_OPEN_END_MS, 0, 1);
                open = op < 0.25 ? (op / 0.25) * 0.16 : 0.16 + 0.84 * _easeOutCubic((op - 0.25) / 0.75);
                alpha = _clamp(ms / 55, 0, 1);
                gazeLock = _clamp((ms - 125) / 55, 0, 1);
            }
        } else if (_st.closing) {
            const cp = _clamp(_st.closeElapsedMs / CLOSE_DURATION_MS, 0, 1);
            if (gfx.reduced) {
                open = 1;
                alpha = 1 - cp;
            } else {
                // Close lids smoothly over first 60%, hold glowing crimson seam briefly, then fade.
                open = cp < 0.58 ? (1 - _easeInOutQuad(cp / 0.58)) : 0;
                alpha = cp < 0.58 ? 1 : (1 - (cp - 0.58) / 0.42);
            }
            gazeLock = 1;
        } else {
            return;
        }

        alpha *= bright;
        if (alpha <= 0.01) return;

        const ex = _st.eyeX;
        const ey = _st.eyeY;
        const rx = _st.eyeRx;
        const ry = _st.eyeRy * _clamp(open, 0.02, 1.08);
        const maxRy = _st.eyeRy;

        // Compute living pupil gaze offset: darts during opening, then locks dead-still onto primary target.
        let targetDx = 0, targetDy = -0.35;
        if (_st.primaryTarget && Number.isFinite(_st.primaryTarget.x)) {
            const ddx = _st.primaryTarget.x - ex;
            const ddy = _st.primaryTarget.y - ey;
            const dd = Math.hypot(ddx, ddy) || 1;
            targetDx = ddx / dd;
            targetDy = ddy / dd;
        }

        let gx = targetDx * rx * 0.26;
        let gy = targetDy * maxRy * 0.28;
        if (!gfx.reduced && _st.inWindup && gazeLock < 1) {
            const ms = _st.windupElapsedMs;
            const s = _st.gazeDirSeed;
            // Quick two-beat dart (left -> right -> snap to target).
            let dartX = 0, dartY = -0.25;
            if (ms < 68) {
                dartX = s * 0.65; dartY = -0.18;
            } else if (ms < 125) {
                dartX = -s * 0.58; dartY = -0.32;
            } else {
                dartX = targetDx; dartY = targetDy;
            }
            const blend = _easeOutCubic(gazeLock);
            gx = (dartX * (1 - blend) + targetDx * blend) * rx * 0.28;
            gy = (dartY * (1 - blend) + targetDy * blend) * maxRy * 0.28;
        }

        ctx.save();
        ctx.translate(ex, ey);
        ctx.globalAlpha = alpha;

        // 1. Dark ink-wash halo behind the eye (gfxLevel <= 3).
        if (gfx.lvl <= 3) {
            const auraW = rx * 2.15;
            const auraH = maxRy * 2.65;
            ctx.globalAlpha = alpha * (gfx.lvl <= 1 ? 0.80 : 0.58);
            ctx.drawImage(_sprInkAura, -auraW, -auraH, auraW * 2, auraH * 2);
            ctx.globalAlpha = alpha;
        }

        // 2. Orbiting curse-seal sigil rings (gfxLevel <= 3).
        if (gfx.lvl <= 3) {
            const ringScale = 0.72 + 0.28 * _easeOutCubic(Math.min(1, open + 0.15));
            const outerR = rx * 1.48 * ringScale;
            const rot = gfx.reduced ? 0 : (now * 0.00095);

            ctx.save();
            ctx.rotate(rot);
            ctx.globalAlpha = alpha * 0.78;
            ctx.drawImage(_sprSigilRing, -outerR, -outerR, outerR * 2, outerR * 2);
            ctx.restore();

            if (gfx.lvl <= 1) {
                const innerR = rx * 1.12 * ringScale;
                ctx.save();
                ctx.rotate(-rot * 1.45);
                ctx.globalAlpha = alpha * 0.42;
                ctx.drawImage(_sprSigilRing, -innerR, -innerR, innerR * 2, innerR * 2);
                ctx.restore();
            }
        }

        // 3. Clipped Eye Interior (dark smoked sclera + baked iris + vertical slit pupil).
        if (open > 0.04) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(-rx, 0);
            ctx.bezierCurveTo(-rx * 0.52, -ry * 1.32, rx * 0.52, -ry * 1.32, rx, 0);
            ctx.bezierCurveTo(rx * 0.52, ry * 1.24, -rx * 0.52, ry * 1.24, -rx, 0);
            ctx.closePath();

            // Dark smoked obsidian sclera.
            ctx.fillStyle = '#120107';
            ctx.fill();
            ctx.clip();

            // Fine crimson ink capillaries at eye corners (gfxLevel <= 1).
            if (gfx.lvl <= 1) {
                ctx.strokeStyle = 'rgba(185, 14, 30, 0.42)';
                ctx.lineWidth = 1.0;
                ctx.beginPath();
                ctx.moveTo(-rx * 0.92, 0); ctx.quadraticCurveTo(-rx * 0.62, -ry * 0.28, -rx * 0.42, -ry * 0.12);
                ctx.moveTo(-rx * 0.85, ry * 0.12); ctx.quadraticCurveTo(-rx * 0.58, ry * 0.34, -rx * 0.36, ry * 0.15);
                ctx.moveTo(rx * 0.92, 0); ctx.quadraticCurveTo(rx * 0.62, -ry * 0.24, rx * 0.42, -ry * 0.08);
                ctx.moveTo(rx * 0.85, ry * 0.10); ctx.quadraticCurveTo(rx * 0.58, ry * 0.30, rx * 0.36, ry * 0.12);
                ctx.stroke();
            }

            // Baked molten crimson iris.
            const irisR = maxRy * 0.96 * (1 + 0.05 * gazeLock);
            ctx.drawImage(_sprIris, gx - irisR, gy - irisR, irisR * 2, irisR * 2);

            // Subtle additive ember glow in iris center (gfxLevel <= 1).
            if (gfx.glow && gfx.lvl <= 1) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = alpha * (0.34 + 0.18 * gazeLock);
                ctx.drawImage(_sprCrimsonGlow, gx - irisR * 0.9, gy - irisR * 0.9, irisR * 1.8, irisR * 1.8);
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = alpha;
            }

            // Razor vertical slit pupil (tightens/narrows as gaze locks).
            const slitH = irisR * 0.78;
            const slitW = irisR * (0.24 - 0.10 * gazeLock);
            ctx.fillStyle = '#050002';
            ctx.beginPath();
            ctx.moveTo(gx, gy - slitH);
            ctx.quadraticCurveTo(gx + slitW * 1.45, gy, gx, gy + slitH);
            ctx.quadraticCurveTo(gx - slitW * 1.45, gy, gx, gy - slitH);
            ctx.closePath();
            ctx.fill();

            // Thin bone-crimson edge glint on the vertical slit.
            ctx.strokeStyle = 'rgba(255, 198, 174, 0.72)';
            ctx.lineWidth = 0.9;
            ctx.stroke();

            // Crisp specular catchlight.
            ctx.fillStyle = 'rgba(255, 236, 222, 0.88)';
            ctx.beginPath();
            ctx.ellipse(gx - irisR * 0.28, gy - irisR * 0.26, irisR * 0.13, irisR * 0.08, -0.45, 0, Math.PI * 2);
            ctx.fill();

            // Upper eyelid cast shadow inside sclera for depth (solid translucent band, no gradient).
            if (gfx.lvl <= 2) {
                ctx.fillStyle = 'rgba(6, 0, 3, 0.42)';
                ctx.beginPath();
                ctx.moveTo(-rx, -ry * 0.15);
                ctx.bezierCurveTo(-rx * 0.5, -ry * 1.1, rx * 0.5, -ry * 1.1, rx, -ry * 0.15);
                ctx.lineTo(rx, -maxRy * 1.6);
                ctx.lineTo(-rx, -maxRy * 1.6);
                ctx.closePath();
                ctx.fill();
            }

            ctx.restore();
        }

        // 4. Calligraphic Ink-Brush Eyelids & Swept Outer Wings.
        // Outer pitch-ink brush strokes.
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#080004';
        ctx.lineWidth = gfx.lvl <= 2 ? 5.6 : 3.8;
        ctx.beginPath();
        ctx.moveTo(-rx * 1.18, ry * 0.08);
        ctx.bezierCurveTo(-rx * 0.56, -ry * 1.38, rx * 0.56, -ry * 1.38, rx * 1.24, -ry * 0.12);
        ctx.stroke();

        ctx.lineWidth = gfx.lvl <= 2 ? 4.0 : 2.8;
        ctx.beginPath();
        ctx.moveTo(-rx * 1.06, ry * 0.04);
        ctx.bezierCurveTo(-rx * 0.50, ry * 1.28, rx * 0.50, ry * 1.28, rx * 1.10, -ry * 0.04);
        ctx.stroke();

        // Glowing crimson inner lid rim (becomes a razor glowing seam when closing).
        ctx.strokeStyle = open <= 0.06 ? 'rgba(255, 92, 102, 0.95)' : 'rgba(242, 34, 52, 0.92)';
        ctx.lineWidth = open <= 0.06 ? 2.4 : 1.9;
        ctx.beginPath();
        ctx.moveTo(-rx * 1.05, 0);
        ctx.bezierCurveTo(-rx * 0.52, -ry * 1.32, rx * 0.52, -ry * 1.32, rx * 1.08, -ry * 0.04);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(210, 18, 36, 0.78)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.98, 0);
        ctx.bezierCurveTo(-rx * 0.50, ry * 1.22, rx * 0.50, ry * 1.22, rx * 1.02, -ry * 0.02);
        ctx.stroke();

        // 5. Calligraphic Ink-Brush Eyelashes (gfxLevel <= 2).
        if (gfx.lvl <= 2 && open > 0.15) {
            const lashCount = gfx.lvl === 0 ? 6 : 4;
            ctx.fillStyle = '#090004';
            ctx.strokeStyle = 'rgba(205, 16, 34, 0.65)';
            ctx.lineWidth = 0.85;
            for (let i = 0; i < lashCount; i++) {
                const u = 0.20 + (i / (lashCount - 1)) * 0.70;
                const side = u < 0.5 ? -1 : 1;
                const x0 = (u - 0.5) * 2 * rx * 0.85;
                const arch = Math.sin(u * Math.PI);
                const y0 = -ry * 1.02 * arch;
                const len = (10 + (i % 3) * 5) * (0.65 + 0.35 * open);
                const tipX = x0 + side * len * 0.72;
                const tipY = y0 - len * 0.78;
                ctx.beginPath();
                ctx.moveTo(x0 - 2.2, y0);
                ctx.quadraticCurveTo(x0 + side * len * 0.25, y0 - len * 0.45, tipX, tipY);
                ctx.quadraticCurveTo(x0 + side * len * 0.12, y0 - len * 0.25, x0 + 2.2, y0);
                ctx.closePath();
                ctx.fill();
                if (gfx.lvl === 0) ctx.stroke();
            }
        }

        // 6. Blood Tears (Huyet Le) trickling from inner & outer corners (gfxLevel <= 2).
        if (gfx.lvl <= 2 && (_st.inWindup || _st.closing)) {
            const tearGrow = _st.inWindup
                ? _easeOutCubic(_clamp((_st.windupElapsedMs - 55) / 260, 0, 1))
                : (1 - _clamp(_st.closeElapsedMs / CLOSE_DURATION_MS, 0, 1));
            if (tearGrow > 0.05) {
                const tLen1 = (18 + maxRy * 0.85) * tearGrow;
                const tLen2 = (12 + maxRy * 0.55) * tearGrow;
                const tx1 = -rx * 0.56, ty1 = ry * 0.55;
                const tx2 = rx * 0.64,  ty2 = ry * 0.42;

                ctx.strokeStyle = 'rgba(185, 8, 22, 0.85)';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(tx1, ty1);
                ctx.lineTo(tx1 - 1.5, ty1 + tLen1);
                ctx.moveTo(tx2, ty2);
                ctx.lineTo(tx2 + 1.2, ty2 + tLen2);
                ctx.stroke();

                // Glossy teardrop beads at tips.
                ctx.fillStyle = '#e51226';
                ctx.beginPath();
                ctx.arc(tx1 - 1.5, ty1 + tLen1, 2.7, 0, Math.PI * 2);
                ctx.arc(tx2 + 1.2, ty2 + tLen2, 2.1, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = 'rgba(255, 220, 200, 0.8)';
                ctx.beginPath();
                ctx.arc(tx1 - 2.2, ty1 + tLen1 - 0.8, 0.9, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    }

    function _libraEyeDrawOverlay() {
        if (typeof ctx === 'undefined' || typeof canvas === 'undefined' || typeof player === 'undefined') return;
        const now = _now();
        const gfx = _getGfx();
        _syncFrame(now, gfx);

        const bright = gfx.bright;

        // 1. Additive Lily Impact Ink-Slash Bursts (gfxLevel <= 2).
        if (gfx.lvl <= 2) {
            let savedBurst = false;
            for (let i = 0; i < MAX_LILY_BURSTS; i++) {
                const b = _lilyBursts[i];
                if (!b.active) continue;
                const age = now - b.startAt;
                if (age >= b.dur || age < 0) { b.active = false; continue; }
                if (!savedBurst) { ctx.save(); savedBurst = true; }
                const p = age / b.dur;
                const ease = _easeOutCubic(p);
                const a = (1 - p) * bright;

                // Expanding dark ink-crimson ring around the blooming spider lily.
                const ringR = (22 + 54 * ease) * b.scale;
                ctx.strokeStyle = 'rgba(18, 0, 6, ' + (a * 0.65).toFixed(2) + ')';
                ctx.lineWidth = 4.2 * (1 - p) + 0.8;
                ctx.beginPath();
                ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = 'rgba(255, 48, 66, ' + (a * 0.58).toFixed(2) + ')';
                ctx.lineWidth = 1.6 * (1 - p) + 0.4;
                ctx.beginPath();
                ctx.arc(b.x, b.y, ringR + 2, 0, Math.PI * 2);
                ctx.stroke();

                // 5 radial blood-blade ink slashes (gfxLevel <= 1).
                if (gfx.lvl <= 1 && !gfx.reduced) {
                    const slashCount = gfx.lvl === 0 ? 5 : 3;
                    ctx.strokeStyle = 'rgba(255, 72, 84, ' + (a * 0.72).toFixed(2) + ')';
                    ctx.lineWidth = 1.8 * (1 - p) + 0.4;
                    ctx.beginPath();
                    for (let k = 0; k < slashCount; k++) {
                        const ang = b.seed + (k / slashCount) * Math.PI * 2;
                        const r0 = (10 + 18 * ease) * b.scale;
                        const r1 = (32 + 56 * ease) * b.scale;
                        ctx.moveTo(b.x + Math.cos(ang) * r0, b.y + Math.sin(ang) * r0);
                        ctx.lineTo(b.x + Math.cos(ang) * r1, b.y + Math.sin(ang) * r1);
                    }
                    ctx.stroke();
                }
            }
            if (savedBurst) ctx.restore();
        }

        // 2. Deduplicated Per-Enemy Demon Lock Sigils (at most 1 per enemy).
        for (let i = 0; i < _targetCount; i++) {
            const e = _targets[i];
            const isPrim = _targetIsPrimary[i] === 1 || !!e._leLockPrimary;
            _drawLockSigil(e, isPrim, now, gfx, bright);
        }

        // 3. Pooled Mini Demon Eye flashes at mid-flight retarget turn points.
        let savedMini = false;
        for (let i = 0; i < MAX_MINI_EYES; i++) {
            const m = _miniEyes[i];
            if (!m.active) continue;
            const age = now - m.startAt;
            if (age >= m.dur || age < 0) { m.active = false; continue; }
            if (!savedMini) { ctx.save(); savedMini = true; }

            const p = age / m.dur;
            // Snappy pop open (0..22%), hold (22..60%), blink shut vertically (60..100%).
            let sx = m.scale;
            let sy = m.scale;
            let a = bright;
            if (p < 0.22) {
                const k = _easeOutCubic(p / 0.22);
                sx *= 0.65 + 0.45 * k;
                sy *= 0.15 + 0.95 * k;
            } else if (p > 0.60) {
                const k = (p - 0.60) / 0.40;
                sy *= Math.max(0.06, 1 - k);
                a *= 1 - k;
            }

            ctx.save();
            ctx.translate(m.x, m.y);
            ctx.rotate(m.angle);
            ctx.scale(sx, sy);
            ctx.globalAlpha = a;
            ctx.drawImage(_sprMiniEye, -30, -30, 60, 60);
            ctx.restore();
        }
        if (savedMini) ctx.restore();

        // 4. Main Demon Eye (Quy Nhan) above player ship.
        if (_st.inWindup || _st.closing) {
            _drawMainDemonEye(now, gfx, bright);
        }

        // 5. Blood tear droplets from the Demon Eye (drawn above eye/enemies, below enemy bullets).
        if (gfx.particlesOn && gfx.lvl <= 2) {
            let savedTears = false;
            for (let i = 0; i < MAX_PARTICLES; i++) {
                const p = _particles[i];
                if (!p.active || p.kind !== 1) continue;
                const prog = p.life / p.maxLife;
                const a = (1 - prog) * bright;
                if (a <= 0.02) continue;
                if (!savedTears) { ctx.save(); savedTears = true; }
                ctx.globalAlpha = a * 0.9;
                ctx.fillStyle = '#dc0c22';
                ctx.beginPath();
                ctx.ellipse(p.x, p.y, p.size * 0.75, p.size * 1.25, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            if (savedTears) ctx.restore();
        }
    }

    // Expose global entry points with the _libraEye prefix (classic script contract).
    window._libraEyeDrawDomain = _libraEyeDrawDomain;
    window._libraEyeDrawArrows = _libraEyeDrawArrows;
    window._libraEyeDrawOverlay = _libraEyeDrawOverlay;
})();
