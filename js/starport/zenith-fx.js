// Additional visual effects for Starport Zenith: dimensional tears, enhanced gates, and station life.
(function () {
    'use strict';

    const FX_TIER = [
        // 0: Ultra
        { cracks: 10, subCracks: 2, shards: 26, riftLayers: 3, chroma: true, gateRings: 3, rimArcs: 5, pylonArcs: 3, tunnelRings: 4, motes: 18, shuttles: 4, railLights: 20, radars: 4, vents: 6, cranes: true, welds: true, holos: true, meteors: 2, asteroids: 5 },
        // 1: High
        { cracks: 8, subCracks: 2, shards: 18, riftLayers: 3, chroma: true, gateRings: 3, rimArcs: 4, pylonArcs: 2, tunnelRings: 4, motes: 14, shuttles: 3, railLights: 16, radars: 4, vents: 4, cranes: true, welds: true, holos: true, meteors: 2, asteroids: 4 },
        // 2: Medium
        { cracks: 6, subCracks: 1, shards: 12, riftLayers: 2, chroma: true, gateRings: 2, rimArcs: 3, pylonArcs: 2, tunnelRings: 3, motes: 10, shuttles: 2, railLights: 12, radars: 2, vents: 3, cranes: true, welds: true, holos: true, meteors: 1, asteroids: 3 },
        // 3: Low
        { cracks: 5, subCracks: 1, shards: 7, riftLayers: 1, chroma: true, gateRings: 2, rimArcs: 2, pylonArcs: 1, tunnelRings: 2, motes: 6, shuttles: 1, railLights: 8, radars: 2, vents: 0, cranes: true, welds: false, holos: false, meteors: 0, asteroids: 2 },
        // 4: Very Low (no WebGL, simple line cracks)
        { cracks: 5, subCracks: 0, shards: 0, riftLayers: 0, chroma: false, gateRings: 1, rimArcs: 1, pylonArcs: 1, tunnelRings: 1, motes: 0, shuttles: 0, railLights: 0, radars: 0, vents: 0, cranes: false, welds: false, holos: false, meteors: 0, asteroids: 0 }
    ];

    function _clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function _lerp(a, b, t) { return a + (b - a) * t; }
    function _easeOutCubic(t) { t = _clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
    function _easeInOutCubic(t) {
        t = _clamp(t, 0, 1);
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function _makeRng(seed) {
        let s = seed >>> 0;
        return function () {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function _cubicPt(x0, y0, x1, y1, x2, y2, x3, y3, t, out) {
        const u = 1 - t, tt = t * t, uu = u * u, uuu = uu * u, ttt = tt * t;
        out.x = uuu * x0 + 3 * uu * t * x1 + 3 * u * tt * x2 + ttt * x3;
        out.y = uuu * y0 + 3 * uu * t * y1 + 3 * u * tt * y2 + ttt * y3;
    }

    // Station coordinates in station units
    const RADAR_PTS = [
        [-252, -156, 0.7], [252, -156, 2.2], [-252, 162, 4.1], [252, 162, 5.4]
    ];
    const VENT_PTS = [
        [-204, -136, -0.78, -0.62, 0.0], [204, -136, 0.78, -0.62, 2.1],
        [-272, -14, -0.98, -0.18, 4.0], [272, -14, 0.98, -0.18, 5.6],
        [-236, 118, -0.82, 0.56, 1.3], [236, 118, 0.82, 0.56, 3.4]
    ];
    const BEACON_PTS = [
        [-176, 154, '#ff73c6', 0.0], [176, 154, '#ff73c6', 1.5],
        [-116, -158, '#f2c96b', 0.7], [116, -158, '#f2c96b', 2.2],
        [-264, 58, '#ff73c6', 2.8], [264, 58, '#ff73c6', 4.3]
    ];
    // Docking shuttle routes: side, bayX, bayY, entryX, entryY, exitX, exitY, cycleSec, offsetSec, color
    const SHUTTLE_ROUTES = [
        [-1, -182, 92, -460, 220, -490, -140, 15.0, 1.5, '#7affec'],
        [1, 182, 92, 470, 210, 480, -160, 17.5, 7.0, '#f2c96b'],
        [-1, -158, -96, -450, -240, -470, 120, 19.0, 11.2, '#ff9bd6'],
        [1, 158, -96, 460, -230, 480, 130, 16.5, 4.2, '#7affec']
    ];
    // Distant meteor definitions: startX, startY, dx, dy, period, offset, len, color
    const METEORS = [
        [0.12, 0.08, 0.42, 0.28, 7.5, 1.2, 110, '#bffcf4'],
        [0.86, 0.14, -0.38, 0.26, 9.8, 5.4, 95, '#ffe8a3']
    ];

    function createZenithFx(host) {
        const layout = host.layout;
        const getGlowSprite = host.getGlowSprite;
        const spawnParticles = host.spawnParticles;
        const spawnShockRing = host.spawnShockRing;
        const getTier = host.getTier;
        const isReducedMotion = host.isReducedMotion;
        const fxBright = host.fxBright;

        let width = 1280;
        let height = 720;
        let tierIdx = 0;
        let cfg = FX_TIER[0];

        // Incremental sprite bake state
        let bakeStep = 0;
        let riftVoidTex = null;
        let riftStarTex = null;
        // the other dimension seen through the tear; its far core sits at the image center
        const vistaImg = new Image();
        vistaImg.src = 'assets/images/game/effects/starport-vista.webp';
        let steamPuffTex = null;
        let sparkGlowTex = null;
        let holoGlowTex = null;

        // Deterministic crack, rift, shard, and asteroid geometry
        const MAX_CRACKS = 10;
        const CRACK_SEGS = 6;
        const SUB_PER_CRACK = 2;
        const SUB_SEGS = 3;
        const RIFT_VERTS = 18;
        const MAX_SHARDS = 26;
        const MAX_ASTEROIDS = 5;

        const riftNormX = new Float32Array(RIFT_VERTS);
        const riftNormY = new Float32Array(RIFT_VERTS);
        const riftScrX = new Float32Array(RIFT_VERTS);
        const riftScrY = new Float32Array(RIFT_VERTS);

        const crackX = new Float32Array(MAX_CRACKS * (CRACK_SEGS + 1));
        const crackY = new Float32Array(MAX_CRACKS * (CRACK_SEGS + 1));
        const subCrackX = new Float32Array(MAX_CRACKS * SUB_PER_CRACK * (SUB_SEGS + 1));
        const subCrackY = new Float32Array(MAX_CRACKS * SUB_PER_CRACK * (SUB_SEGS + 1));
        const subCrackStartFrac = new Float32Array(MAX_CRACKS * SUB_PER_CRACK);

        const shards = new Array(MAX_SHARDS);
        const asteroids = new Array(MAX_ASTEROIDS);

        // Scratch buffers to avoid frame allocations
        const boltX = new Float32Array(16);
        const boltY = new Float32Array(16);
        const railPt = { x: 0, y: 0 };

        // Active rift parameters computed each frame
        const rift = {
            active: false,
            x: 0,
            y: 0,
            rx: 0,
            ry: 0,
            angle: 0,
            open: 0,
            voidAlpha: 0.86,
            crackGrow: 0,
            crackAlpha: 0,
            chroma: 0,
            shardProg: -1,
            seamFlash: 0,
            scale: 1
        };

        // Burst guards per phase
        const fired = {
            phase: '',
            jumpPeakBurst: false,
            jumpCloseRing: false,
            emergeCloseRing: false,
            returnTearBurst: false,
            homeBurst: false,
            homeCloseRing: false,
            approachCloseRing: false
        };

        function buildStaticGeometry() {
            const rng = _makeRng(20261218);

            // Jagged vertical rift contour
            for (let i = 0; i < RIFT_VERTS; i++) {
                const a = (i / RIFT_VERTS) * Math.PI * 2;
                const ca = Math.cos(a);
                const sa = Math.sin(a);
                const pinch = Math.pow(Math.abs(sa), 0.7);
                const notch = 0.72 + rng() * 0.44 + (i % 2 === 0 ? 0.14 : -0.08);
                riftNormX[i] = ca * (0.48 + 0.24 * (1 - pinch)) * notch;
                riftNormY[i] = sa * (1.05 + 0.16 * pinch) * notch;
            }

            // Radiating glass fracture branches
            for (let c = 0; c < MAX_CRACKS; c++) {
                const baseAng = (c / MAX_CRACKS) * Math.PI * 2 + (rng() - 0.5) * 0.34;
                let ang = baseAng;
                let r = 0.22 + rng() * 0.18;
                const baseIdx = c * (CRACK_SEGS + 1);
                crackX[baseIdx] = Math.cos(ang) * r;
                crackY[baseIdx] = Math.sin(ang) * r;
                const stepLen = 0.42 + rng() * 0.24;

                for (let s = 1; s <= CRACK_SEGS; s++) {
                    ang += (rng() - 0.5) * 0.52;
                    r += stepLen * (0.75 + rng() * 0.55);
                    crackX[baseIdx + s] = Math.cos(ang) * r;
                    crackY[baseIdx + s] = Math.sin(ang) * r;
                }

                for (let b = 0; b < SUB_PER_CRACK; b++) {
                    const forkSeg = 1 + b * 2;
                    const fx = crackX[baseIdx + forkSeg];
                    const fy = crackY[baseIdx + forkSeg];
                    let fang = Math.atan2(fy, fx) + (b % 2 === 0 ? 1 : -1) * (0.42 + rng() * 0.48);
                    const subIdx = (c * SUB_PER_CRACK + b) * (SUB_SEGS + 1);
                    subCrackStartFrac[c * SUB_PER_CRACK + b] = forkSeg / CRACK_SEGS;
                    subCrackX[subIdx] = fx;
                    subCrackY[subIdx] = fy;
                    let sx = fx;
                    let sy = fy;
                    for (let k = 1; k <= SUB_SEGS; k++) {
                        fang += (rng() - 0.5) * 0.48;
                        const sl = 0.28 + rng() * 0.22;
                        sx += Math.cos(fang) * sl;
                        sy += Math.sin(fang) * sl;
                        subCrackX[subIdx + k] = sx;
                        subCrackY[subIdx + k] = sy;
                    }
                }
            }

            // Flying crystalline space shards
            for (let i = 0; i < MAX_SHARDS; i++) {
                const ang = (i / MAX_SHARDS) * Math.PI * 2 + (rng() - 0.5) * 0.28;
                const vCount = 4 + (i % 2);
                const vx = new Float32Array(vCount);
                const vy = new Float32Array(vCount);
                for (let v = 0; v < vCount; v++) {
                    const va = (v / vCount) * Math.PI * 2 + (rng() - 0.5) * 0.38;
                    const vr = 0.55 + rng() * 0.55;
                    vx[v] = Math.cos(va) * vr;
                    vy[v] = Math.sin(va) * vr * (0.65 + rng() * 0.65);
                }
                shards[i] = {
                    ang: ang,
                    distMin: 0.28 + rng() * 0.32,
                    distMax: 1.85 + rng() * 1.95,
                    size: 11 + rng() * 15,
                    rot0: rng() * Math.PI * 2,
                    spin: (rng() < 0.5 ? -1 : 1) * (2.6 + rng() * 4.4),
                    glintPhase: rng() * Math.PI * 2,
                    edgeColor: i % 3 === 0 ? '#7affec' : (i % 3 === 1 ? '#ff73c6' : '#ffe8a3'),
                    vx: vx,
                    vy: vy,
                    vCount: vCount
                };
            }

            // Slow drifting background asteroids
            for (let i = 0; i < MAX_ASTEROIDS; i++) {
                const vCount = 7;
                const vx = new Float32Array(vCount);
                const vy = new Float32Array(vCount);
                for (let v = 0; v < vCount; v++) {
                    const va = (v / vCount) * Math.PI * 2;
                    const vr = 0.72 + rng() * 0.36;
                    vx[v] = Math.cos(va) * vr;
                    vy[v] = Math.sin(va) * vr;
                }
                asteroids[i] = {
                    x0: rng(),
                    y0: 0.08 + rng() * 0.84,
                    vxDrift: (rng() < 0.5 ? -1 : 1) * (0.004 + rng() * 0.007),
                    vyDrift: (rng() - 0.5) * 0.004,
                    size: 9 + rng() * 13,
                    rot0: rng() * Math.PI * 2,
                    spin: (rng() < 0.5 ? -1 : 1) * (0.08 + rng() * 0.16),
                    vx: vx,
                    vy: vy,
                    vCount: vCount
                };
            }
        }

        function bakeRiftVoidTex() {
            const c = document.createElement('canvas');
            c.width = 256;
            c.height = 256;
            const g = c.getContext('2d');
            if (!g) return c;

            // Deep alternate dimension crimson and indigo cosmos
            const bg = g.createRadialGradient(128, 128, 12, 128, 128, 128);
            bg.addColorStop(0, '#2a0845');
            bg.addColorStop(0.38, '#17042e');
            bg.addColorStop(0.75, '#0b021a');
            bg.addColorStop(1, '#05010e');
            g.fillStyle = bg;
            g.fillRect(0, 0, 256, 256);

            // Contrasting crimson, gold, and cobalt nebula clouds
            const clouds = [
                [88, 96, 86, 'rgba(255, 42, 109, 0.58)', 'rgba(255, 42, 109, 0)'],
                [168, 148, 82, 'rgba(255, 183, 77, 0.48)', 'rgba(255, 183, 77, 0)'],
                [136, 72, 74, 'rgba(64, 156, 255, 0.50)', 'rgba(64, 156, 255, 0)'],
                [96, 178, 70, 'rgba(180, 60, 255, 0.46)', 'rgba(180, 60, 255, 0)']
            ];
            g.globalCompositeOperation = 'lighter';
            for (let i = 0; i < clouds.length; i++) {
                const cl = clouds[i];
                const cg = g.createRadialGradient(cl[0], cl[1], 4, cl[0], cl[1], cl[2]);
                cg.addColorStop(0, cl[3]);
                cg.addColorStop(1, cl[4]);
                g.fillStyle = cg;
                g.beginPath();
                g.arc(cl[0], cl[1], cl[2], 0, Math.PI * 2);
                g.fill();
            }

            // Deep alternate starfield
            const rng = _makeRng(9901);
            for (let i = 0; i < 68; i++) {
                const sx = rng() * 256;
                const sy = rng() * 256;
                const sr = 0.8 + rng() * 2.1;
                g.fillStyle = i % 3 === 0 ? '#ffe49e' : (i % 3 === 1 ? '#ff8ec8' : '#b8f4ff');
                g.globalAlpha = 0.45 + rng() * 0.55;
                g.beginPath();
                g.arc(sx, sy, sr, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'source-over';
            return c;
        }

        function bakeRiftStarTex() {
            const c = document.createElement('canvas');
            c.width = 192;
            c.height = 192;
            const g = c.getContext('2d');
            if (!g) return c;

            const rng = _makeRng(7741);
            g.globalCompositeOperation = 'lighter';
            // Swirling depth bands inside the alternate dimension
            for (let i = 0; i < 6; i++) {
                const a0 = (i / 6) * Math.PI * 2;
                g.strokeStyle = i % 2 === 0 ? 'rgba(255, 115, 198, 0.36)' : 'rgba(255, 224, 130, 0.32)';
                g.lineWidth = 3.2;
                g.beginPath();
                g.arc(96, 96, 26 + i * 11, a0, a0 + 1.5);
                g.stroke();
            }
            // Bright parallax foreground stars
            for (let i = 0; i < 36; i++) {
                const sx = 12 + rng() * 168;
                const sy = 12 + rng() * 168;
                const sr = 1.2 + rng() * 2.2;
                g.fillStyle = i % 2 === 0 ? '#ffffff' : '#ffe8a3';
                g.globalAlpha = 0.65 + rng() * 0.35;
                g.beginPath();
                g.arc(sx, sy, sr, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'source-over';
            return c;
        }

        function bakeSteamPuffTex() {
            const c = document.createElement('canvas');
            c.width = 64;
            c.height = 64;
            const g = c.getContext('2d');
            if (!g) return c;
            const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
            gr.addColorStop(0, 'rgba(210, 248, 255, 0.62)');
            gr.addColorStop(0.5, 'rgba(130, 220, 245, 0.24)');
            gr.addColorStop(1, 'rgba(100, 180, 230, 0)');
            g.fillStyle = gr;
            g.fillRect(0, 0, 64, 64);
            return c;
        }

        function bakeSparkGlowTex() {
            const c = document.createElement('canvas');
            c.width = 64;
            c.height = 64;
            const g = c.getContext('2d');
            if (!g) return c;
            const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
            gr.addColorStop(0, 'rgba(255, 255, 245, 0.98)');
            gr.addColorStop(0.28, 'rgba(255, 220, 110, 0.68)');
            gr.addColorStop(0.65, 'rgba(255, 130, 50, 0.22)');
            gr.addColorStop(1, 'rgba(255, 90, 30, 0)');
            g.fillStyle = gr;
            g.fillRect(0, 0, 64, 64);
            return c;
        }

        function bakeHoloGlowTex() {
            const c = document.createElement('canvas');
            c.width = 64;
            c.height = 64;
            const g = c.getContext('2d');
            if (!g) return c;
            const gr = g.createLinearGradient(0, 64, 0, 0);
            gr.addColorStop(0, 'rgba(47, 243, 216, 0.42)');
            gr.addColorStop(0.6, 'rgba(122, 255, 236, 0.16)');
            gr.addColorStop(1, 'rgba(122, 255, 236, 0)');
            g.fillStyle = gr;
            g.beginPath();
            g.moveTo(22, 64);
            g.lineTo(42, 64);
            g.lineTo(58, 0);
            g.lineTo(6, 0);
            g.closePath();
            g.fill();
            return c;
        }

        // Spread texture baking across initial frames to keep frame time smooth
        function stepBake() {
            if (bakeStep >= 6) return;
            if (bakeStep === 0) {
                riftVoidTex = bakeRiftVoidTex();
            } else if (bakeStep === 1) {
                riftStarTex = bakeRiftStarTex();
            } else if (bakeStep === 2) {
                steamPuffTex = bakeSteamPuffTex();
            } else if (bakeStep === 3) {
                sparkGlowTex = bakeSparkGlowTex();
            } else if (bakeStep === 4) {
                holoGlowTex = bakeHoloGlowTex();
            } else if (bakeStep === 5) {
                getGlowSprite('#7affec');
                getGlowSprite('#f2c96b');
                getGlowSprite('#ff73c6');
                getGlowSprite('#ff9bd6');
                getGlowSprite('#b58cff');
            }
            bakeStep++;
        }

        function syncTier(tIdx) {
            tierIdx = _clamp(typeof tIdx === 'number' ? tIdx : getTier(), 0, 4);
            cfg = FX_TIER[tierIdx];
        }

        function mount(w, h, tIdx) {
            width = w || window.innerWidth || 1280;
            height = h || window.innerHeight || 720;
            syncTier(tIdx);
            clear();
        }

        function resize(w, h, tIdx) {
            width = w || window.innerWidth || 1280;
            height = h || window.innerHeight || 720;
            syncTier(tIdx);
        }

        function clear() {
            rift.active = false;
            fired.phase = '';
            fired.jumpPeakBurst = false;
            fired.jumpCloseRing = false;
            fired.emergeCloseRing = false;
            fired.returnTearBurst = false;
            fired.homeBurst = false;
            fired.homeCloseRing = false;
            fired.approachCloseRing = false;
        }

        function unmount() {
            clear();
        }

        function resetPhaseFlags(phase) {
            if (fired.phase === phase) return;
            fired.phase = phase;
            fired.jumpPeakBurst = false;
            fired.jumpCloseRing = false;
            fired.emergeCloseRing = false;
            fired.returnTearBurst = false;
            fired.homeBurst = false;
            fired.homeCloseRing = false;
            fired.approachCloseRing = false;
        }

        // Compute current dimensional rift state from phase and phaseProgress
        function updateRiftState(st) {
            const phase = st.phase || 'idle';
            resetPhaseFlags(phase);
            const p = typeof st.phaseProgress === 'number' ? _clamp(st.phaseProgress, 0, 1) : 0;
            const red = isReducedMotion();
            const sc = layout.scale || 1;
            const minDim = Math.min(width, height);

            rift.active = false;
            rift.open = 0;
            rift.voidAlpha = 0.86;
            rift.crackGrow = 0;
            rift.crackAlpha = 0;
            rift.chroma = 0;
            rift.shardProg = -1;
            rift.seamFlash = 0;
            rift.scale = sc;

            if (phase === 'port_jump_out') {
                const peak = typeof st.jumpPeak === 'number' ? st.jumpPeak : 0.54;
                const sScale = st.stationScale || 1;
                const sOffY = st.stationOffsetY || 0;
                const gx = layout.cx + (layout.gateX - layout.cx) * sScale + (st.shakeX || 0);
                const gy = layout.cy + (layout.gateY - layout.cy) * sScale + sOffY + (st.shakeY || 0);

                if (p >= 0.34 && p < peak) {
                    const pre = (p - 0.34) / (peak - 0.34);
                    rift.active = true;
                    rift.x = gx;
                    rift.y = gy;
                    rift.rx = layout.gateRadius * 1.85;
                    rift.ry = layout.gateRadius * 2.45;
                    rift.angle = -0.08;
                    rift.open = pre * 0.14;
                    rift.voidAlpha = 0.65;
                    rift.crackGrow = _easeOutCubic(pre) * 0.48;
                    rift.crackAlpha = 0.25 + pre * 0.65;
                    rift.chroma = pre * 0.45;
                } else if (p >= peak && p < 0.99) {
                    const jp = (p - peak) / (1 - peak);
                    // Anchor near gate breach point while following smoothly
                    rift.active = true;
                    rift.x = layout.gateX + (st.shakeX || 0) * 0.5;
                    rift.y = _lerp(gy, layout.gateY + 18 * sc, _easeOutCubic(Math.min(1, jp * 2.2)));
                    const baseR = Math.max(layout.gateRadius * 1.95, minDim * 0.22);
                    rift.rx = baseR * 0.92;
                    rift.ry = baseR * 1.38;
                    rift.angle = -0.08;
                    rift.voidAlpha = 0.88;

                    if (!fired.jumpPeakBurst) {
                        fired.jumpPeakBurst = true;
                        if (!red) {
                            spawnShockRing(rift.x, rift.y, '#ffe8a3', baseR * 1.9, 0.58);
                            spawnParticles(rift.x, rift.y, '#ff73c6', 26, 290, 0);
                            spawnParticles(rift.x, rift.y, '#ffe8a3', 16, 220, 0);
                        }
                    }

                    if (jp < 0.22) {
                        const o = _easeOutCubic(jp / 0.22);
                        rift.open = _lerp(0.14, 1.08, o);
                        rift.crackGrow = _lerp(0.48, 1.0, o);
                        rift.crackAlpha = 1.0;
                        rift.chroma = 1.0;
                    } else if (jp < 0.64) {
                        const hold = (jp - 0.22) / 0.42;
                        rift.open = 1.08 - hold * 0.12;
                        rift.crackGrow = 1.0;
                        rift.crackAlpha = 1.0 - hold * 0.15;
                        rift.chroma = 0.92 - hold * 0.2;
                    } else {
                        const cl = _clamp((jp - 0.64) / 0.28, 0, 1);
                        rift.open = (1 - _easeInOutCubic(cl)) * 0.96;
                        rift.crackGrow = 1.0;
                        rift.crackAlpha = 1 - _clamp((jp - 0.72) / 0.26, 0, 1);
                        rift.chroma = (1 - cl) * 0.75;
                        if (cl > 0.68 && cl < 0.98) {
                            rift.seamFlash = Math.sin(((cl - 0.68) / 0.30) * Math.PI);
                        }
                        if (cl >= 0.84 && !fired.jumpCloseRing) {
                            fired.jumpCloseRing = true;
                            spawnShockRing(rift.x, rift.y, '#2ff3d8', baseR * 1.65, 0.42);
                            if (!red) spawnParticles(rift.x, rift.y, '#7affec', 18, 200, 0);
                        }
                    }
                    rift.shardProg = _clamp(jp / 0.88, 0, 1);
                }
            } else if (phase === 'port_emerge') {
                if (p < 0.95) {
                    const baseR = minDim * 0.17;
                    rift.active = true;
                    rift.x = st.ship.x;
                    rift.y = height - Math.max(26, 36 * sc);
                    rift.rx = baseR * 1.15;
                    rift.ry = baseR * 0.72;
                    rift.angle = 0.04;
                    rift.voidAlpha = 0.86;

                    if (p < 0.46) {
                        rift.open = 1.0 - p * 0.3;
                        rift.crackGrow = 0.92;
                        rift.crackAlpha = 0.9;
                        rift.chroma = 0.85;
                    } else {
                        const cl = _clamp((p - 0.46) / 0.36, 0, 1);
                        rift.open = (1 - _easeInOutCubic(cl)) * 0.86;
                        rift.crackGrow = 0.92;
                        rift.crackAlpha = 1 - _clamp((p - 0.56) / 0.38, 0, 1);
                        rift.chroma = (1 - cl) * 0.7;
                        if (cl > 0.65 && cl < 0.98) {
                            rift.seamFlash = Math.sin(((cl - 0.65) / 0.33) * Math.PI);
                        }
                        if (cl >= 0.82 && !fired.emergeCloseRing) {
                            fired.emergeCloseRing = true;
                            spawnShockRing(rift.x, rift.y, '#2ff3d8', baseR * 1.55, 0.36);
                            if (!red) spawnParticles(rift.x, rift.y, '#ff73c6', 14, 175, -40);
                        }
                    }
                    rift.shardProg = _clamp(p / 0.82, 0, 1);
                }
            } else if (phase === 'return_gate') {
                const baseR = minDim * 0.19;
                rift.active = true;
                rift.x = layout.returnX;
                rift.y = layout.returnY;
                rift.rx = baseR * 0.92;
                rift.ry = baseR * 1.18;
                rift.angle = 0.12;
                // Keep semi translucent so the WebGL portal vortex shines through
                rift.voidAlpha = 0.56;

                if (!fired.returnTearBurst && p >= 0.06) {
                    fired.returnTearBurst = true;
                    spawnShockRing(rift.x, rift.y, '#ff73c6', baseR * 1.45, 0.48);
                    if (!red) spawnParticles(rift.x, rift.y, '#ffe8a3', 20, 210, 0);
                }

                if (p < 0.42) {
                    const op = _easeOutCubic(p / 0.42);
                    rift.open = op;
                    rift.crackGrow = _easeOutCubic(Math.min(1, p / 0.24));
                    rift.crackAlpha = 0.95;
                    rift.chroma = 0.95;
                } else {
                    const hold = (p - 0.42) / 0.58;
                    rift.open = 1.0 + Math.sin(st.time * 5.0) * 0.04;
                    rift.crackGrow = 1.0;
                    rift.crackAlpha = _lerp(0.95, 0.62, hold);
                    rift.chroma = _lerp(0.9, 0.55, hold);
                }
                rift.shardProg = p < 0.68 ? _clamp((p - 0.06) / 0.62, 0, 1) : -1;
            } else if (phase === 'jump_home') {
                if (p < 0.98) {
                    const baseR = minDim * 0.21;
                    rift.active = true;
                    rift.x = layout.returnX;
                    rift.y = layout.returnY;
                    rift.rx = baseR * 0.96;
                    rift.ry = baseR * 1.24;
                    rift.angle = 0.12;
                    rift.voidAlpha = 0.62;

                    if (!fired.homeBurst) {
                        fired.homeBurst = true;
                        if (!red) spawnParticles(rift.x, rift.y, '#ffe8a3', 20, 240, 0);
                    }

                    if (p < 0.56) {
                        const widen = Math.sin((p / 0.56) * Math.PI);
                        rift.open = 1.0 + widen * 0.22;
                        rift.crackGrow = 1.0;
                        rift.crackAlpha = 0.85 + widen * 0.15;
                        rift.chroma = 0.78 + widen * 0.22;
                    } else {
                        const cl = _clamp((p - 0.56) / 0.34, 0, 1);
                        rift.open = (1 - _easeInOutCubic(cl)) * 1.0;
                        rift.crackGrow = 1.0;
                        rift.crackAlpha = 1 - _clamp((p - 0.66) / 0.30, 0, 1);
                        rift.chroma = (1 - cl) * 0.85;
                        if (cl > 0.66 && cl < 0.98) {
                            rift.seamFlash = Math.sin(((cl - 0.66) / 0.32) * Math.PI);
                        }
                        if (cl >= 0.82 && !fired.homeCloseRing) {
                            fired.homeCloseRing = true;
                            spawnShockRing(rift.x, rift.y, '#2ff3d8', baseR * 1.75, 0.42);
                            if (!red) spawnParticles(rift.x, rift.y, '#7affec', 18, 210, 0);
                        }
                    }
                    rift.shardProg = p < 0.78 ? _clamp(p / 0.78, 0, 1) : -1;
                }
            } else if (phase === 'port_approach') {
                if (p < 0.58) {
                    const baseR = minDim * 0.12;
                    rift.active = true;
                    rift.x = layout.coreX;
                    rift.y = height - Math.max(16, 20 * sc);
                    rift.rx = baseR * 1.1;
                    rift.ry = baseR * 0.65;
                    rift.angle = -0.04;
                    rift.voidAlpha = 0.84;

                    if (p < 0.32) {
                        rift.open = _lerp(0.88, 0.62, p / 0.32);
                        rift.crackGrow = 0.72;
                        rift.crackAlpha = 0.82;
                        rift.chroma = 0.72;
                    } else {
                        const cl = _clamp((p - 0.32) / 0.16, 0, 1);
                        rift.open = (1 - _easeInOutCubic(cl)) * 0.62;
                        rift.crackGrow = 0.72;
                        rift.crackAlpha = 1 - _clamp((p - 0.36) / 0.20, 0, 1);
                        rift.chroma = (1 - cl) * 0.6;
                        if (cl > 0.62 && cl < 0.98) {
                            rift.seamFlash = Math.sin(((cl - 0.62) / 0.36) * Math.PI);
                        }
                        if (cl >= 0.80 && !fired.approachCloseRing) {
                            fired.approachCloseRing = true;
                            spawnShockRing(rift.x, rift.y, '#2ff3d8', baseR * 1.4, 0.32);
                        }
                    }
                    rift.shardProg = p < 0.46 ? _clamp(p / 0.46, 0, 1) : -1;
                }
            }
        }

        // Compute screen space polygon vertices for current rift opening
        function computeRiftPoly() {
            const cosA = Math.cos(rift.angle);
            const sinA = Math.sin(rift.angle);
            const openW = Math.max(0.02, rift.open);
            const openH = Math.max(0.08, Math.pow(rift.open, 0.65));
            for (let i = 0; i < RIFT_VERTS; i++) {
                const lx = riftNormX[i] * rift.rx * openW;
                const ly = riftNormY[i] * rift.ry * openH;
                riftScrX[i] = rift.x + lx * cosA - ly * sinA;
                riftScrY[i] = rift.y + lx * sinA + ly * cosA;
            }
        }

        function traceRiftPath(ctx, offX, offY) {
            ctx.beginPath();
            ctx.moveTo(riftScrX[0] + offX, riftScrY[0] + offY);
            for (let i = 1; i < RIFT_VERTS; i++) {
                ctx.lineTo(riftScrX[i] + offX, riftScrY[i] + offY);
            }
            ctx.closePath();
        }

        // Draw jagged lightning bolt between two points using scratch buffers
        function drawLightningBolt(ctx, x0, y0, x1, y1, segs, amp, seed, widthPx, outerCol, alpha) {
            const count = Math.min(15, Math.max(3, segs));
            const dx = x1 - x0;
            const dy = y1 - y0;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;

            boltX[0] = x0;
            boltY[0] = y0;
            for (let i = 1; i < count; i++) {
                const f = i / count;
                const env = Math.sin(f * Math.PI);
                const j = Math.sin(seed * 19.7 + i * 7.3) * 0.65 + Math.cos(seed * 11.3 - i * 13.1) * 0.35;
                boltX[i] = x0 + dx * f + nx * j * amp * env;
                boltY[i] = y0 + dy * f + ny * j * amp * env;
            }
            boltX[count] = x1;
            boltY[count] = y1;

            ctx.beginPath();
            ctx.moveTo(boltX[0], boltY[0]);
            for (let i = 1; i <= count; i++) ctx.lineTo(boltX[i], boltY[i]);

            ctx.strokeStyle = outerCol;
            ctx.globalAlpha = alpha * 0.55;
            ctx.lineWidth = widthPx * 2.8;
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.globalAlpha = alpha;
            ctx.lineWidth = widthPx;
            ctx.stroke();
        }

        // Draw crawling electric arc along a circular rim
        function drawRimLightning(ctx, rad, startAng, spanAng, segs, amp, seed, widthPx, outerCol, alpha) {
            const count = Math.min(14, Math.max(3, segs));
            for (let i = 0; i <= count; i++) {
                const f = i / count;
                const a = startAng + spanAng * f;
                const env = Math.sin(f * Math.PI);
                const j = Math.sin(seed * 23.1 + i * 9.7) * amp * env;
                const rr = rad + j;
                boltX[i] = Math.cos(a) * rr;
                boltY[i] = Math.sin(a) * rr;
            }
            ctx.beginPath();
            ctx.moveTo(boltX[0], boltY[0]);
            for (let i = 1; i <= count; i++) ctx.lineTo(boltX[i], boltY[i]);

            ctx.strokeStyle = outerCol;
            ctx.globalAlpha = alpha * 0.5;
            ctx.lineWidth = widthPx * 2.6;
            ctx.stroke();

            ctx.strokeStyle = '#e8ffff';
            ctx.globalAlpha = alpha;
            ctx.lineWidth = widthPx;
            ctx.stroke();
        }

        // Deep space backdrop life behind the station: shooting stars and slow asteroids
        function drawSpaceBackdrop(ctx, st, dt, w, h) {
            stepBake();
            width = w;
            height = h;
            syncTier(getTier());
            updateRiftState(st);

            const bgVis = _clamp(st.bgAlpha + st.stationAlpha * 0.6, 0, 1);
            if (bgVis <= 0.02) return;
            const t = st.time;
            const red = isReducedMotion();
            const sc = layout.scale || 1;

            // Slow drifting distant asteroids
            if (cfg.asteroids > 0) {
                ctx.save();
                for (let i = 0; i < cfg.asteroids; i++) {
                    const ast = asteroids[i];
                    const drift = red ? 0.15 : 1.0;
                    const ax = (((ast.x0 + ast.vxDrift * t * drift) % 1.12) + 1.12) % 1.12 - 0.06;
                    const ay = (((ast.y0 + ast.vyDrift * t * drift) % 1.12) + 1.12) % 1.12 - 0.06;
                    const px = ax * width;
                    const py = ay * height;
                    const r = ast.size * Math.max(0.75, sc);

                    ctx.save();
                    ctx.translate(px, py);
                    ctx.rotate(ast.rot0 + t * ast.spin * drift);
                    ctx.globalAlpha = bgVis * 0.52;
                    ctx.fillStyle = '#140c2e';
                    ctx.strokeStyle = 'rgba(148, 172, 240, 0.42)';
                    ctx.lineWidth = Math.max(1.1, 1.3 * sc);
                    ctx.beginPath();
                    ctx.moveTo(ast.vx[0] * r, ast.vy[0] * r);
                    for (let v = 1; v < ast.vCount; v++) ctx.lineTo(ast.vx[v] * r, ast.vy[v] * r);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();

                    // Rim highlight facing center
                    ctx.strokeStyle = 'rgba(122, 255, 236, 0.35)';
                    ctx.beginPath();
                    ctx.moveTo(ast.vx[0] * r, ast.vy[0] * r);
                    ctx.lineTo(ast.vx[1] * r, ast.vy[1] * r);
                    ctx.lineTo(ast.vx[2] * r, ast.vy[2] * r);
                    ctx.stroke();
                    ctx.restore();
                }
                ctx.restore();
            }

            // Occasional distant shooting stars
            if (cfg.meteors > 0 && !red) {
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.lineCap = 'round';
                for (let i = 0; i < cfg.meteors; i++) {
                    const m = METEORS[i];
                    const cyc = (t + m[5]) % m[4];
                    if (cyc > 0.72) continue;
                    const prog = cyc / 0.72;
                    const fade = Math.sin(prog * Math.PI);
                    const hx = (m[0] + m[2] * prog) * width;
                    const hy = (m[1] + m[3] * prog) * height;
                    const ang = Math.atan2(m[3] * height, m[2] * width);
                    const tail = m[6] * Math.max(0.75, sc) * (0.45 + 0.55 * fade);

                    ctx.strokeStyle = m[7];
                    ctx.globalAlpha = bgVis * fade * 0.75 * fxBright();
                    ctx.lineWidth = Math.max(1.8, 2.4 * sc);
                    ctx.beginPath();
                    ctx.moveTo(hx - Math.cos(ang) * tail, hy - Math.sin(ang) * tail);
                    ctx.lineTo(hx, hy);
                    ctx.stroke();

                    ctx.fillStyle = '#ffffff';
                    ctx.globalAlpha = bgVis * fade * 0.95;
                    ctx.beginPath();
                    ctx.arc(hx, hy, Math.max(2.0, 2.6 * sc), 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        }

        // Station life drawn inside station transform: rails, radars, vents, cranes, welding, shuttles
        function drawStationBack(ctx, st, dt) {
            if (st.stationAlpha <= 0.02) return;
            const sc = layout.scale || 1;
            const cx = layout.cx;
            const cy = layout.cy;
            const t = st.time;
            const red = isReducedMotion();
            const bright = fxBright();

            // Running lights along both horseshoe wing rails
            if (cfg.railLights > 0) {
                const count = cfg.railLights;
                const waveSpd = red ? 0.25 : (1.1 + st.gateCharge * 2.8);
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                for (let d = -1; d <= 1; d += 2) {
                    for (let i = 0; i < count; i++) {
                        const f = i / (count - 1);
                        _cubicPt(194 * sc, 152 * sc, 266 * sc, 36 * sc, 232 * sc, -118 * sc, 118 * sc, -162 * sc, f, railPt);
                        const rx = cx + d * railPt.x;
                        const ry = cy + railPt.y;
                        const wave = red ? 0.55 : Math.pow(Math.max(0, Math.sin((f * 6.0 - t * waveSpd) * Math.PI)), 3);
                        const alpha = st.stationAlpha * (0.22 + 0.78 * wave) * bright;
                        const rad = Math.max(2.2, (2.2 + wave * 2.0) * sc);

                        ctx.fillStyle = wave > 0.65 ? '#ffffff' : '#2ff3d8';
                        ctx.globalAlpha = alpha;
                        ctx.beginPath();
                        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                ctx.restore();
            }

            // Rotating radar dishes and sweep cones on outer fins
            if (cfg.radars > 0) {
                ctx.save();
                for (let i = 0; i < cfg.radars; i++) {
                    const rp = RADAR_PTS[i];
                    const rx = cx + rp[0] * sc;
                    const ry = cy + rp[1] * sc;
                    const rot = rp[2] + t * (red ? 0.18 : 1.05) * (i % 2 === 0 ? 1 : -1);

                    ctx.save();
                    ctx.translate(rx, ry);
                    ctx.rotate(rot);

                    // Radar sweep cone
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.fillStyle = 'rgba(47, 243, 216, 0.24)';
                    ctx.globalAlpha = st.stationAlpha * 0.75 * bright;
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.arc(0, 0, 22 * sc, -0.32, 0.32);
                    ctx.closePath();
                    ctx.fill();

                    // Dish silhouette
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.globalAlpha = st.stationAlpha;
                    ctx.strokeStyle = '#d4dcff';
                    ctx.lineWidth = Math.max(1.5, 2.0 * sc);
                    ctx.beginPath();
                    ctx.arc(0, 0, 7.5 * sc, -1.0, 1.0);
                    ctx.stroke();

                    ctx.strokeStyle = '#2ff3d8';
                    ctx.lineWidth = Math.max(1.2, 1.4 * sc);
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(10.5 * sc, 0);
                    ctx.stroke();

                    ctx.fillStyle = '#ffe8a3';
                    ctx.beginPath();
                    ctx.arc(10.5 * sc, 0, Math.max(1.5, 1.8 * sc), 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
                ctx.restore();
            }

            // Periodic steam and gas vent puffs at hull joints
            if (cfg.vents > 0 && !red && steamPuffTex) {
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                for (let i = 0; i < cfg.vents; i++) {
                    const vp = VENT_PTS[i];
                    const cyc = (t + vp[4]) % 4.6;
                    if (cyc > 1.5) continue;
                    const vx = cx + vp[0] * sc;
                    const vy = cy + vp[1] * sc;
                    for (let k = 0; k < 3; k++) {
                        const kp = (cyc - k * 0.16) / 1.1;
                        if (kp <= 0 || kp >= 1) continue;
                        const dist = (6 + kp * 34) * sc;
                        const spread = Math.sin(kp * 4.5 + i + k) * 5 * sc;
                        const px = vx + vp[2] * dist - vp[3] * spread;
                        const py = vy + vp[3] * dist + vp[2] * spread;
                        const pr = (7 + kp * 18) * sc;
                        ctx.globalAlpha = st.stationAlpha * Math.sin(kp * Math.PI) * 0.58 * bright;
                        ctx.drawImage(steamPuffTex, px - pr, py - pr, pr * 2, pr * 2);
                    }
                }
                ctx.restore();
            }

            // Articulated docking cranes moving cargo crates and welding sparks
            if (cfg.cranes) {
                ctx.save();
                for (let d = -1; d <= 1; d += 2) {
                    const bx = cx + d * 188 * sc;
                    const by = cy + 16 * sc;
                    const swing = red ? 0.12 : Math.sin(t * 0.85 + (d > 0 ? 1.8 : 0));
                    const midX = bx - d * (24 + swing * 8) * sc;
                    const midY = by - (10 - swing * 12) * sc;
                    const tipX = midX - d * (26 + swing * 10) * sc;
                    const tipY = midY + (14 + swing * 8) * sc;

                    // Articulated crane segments
                    ctx.strokeStyle = '#f2c96b';
                    ctx.globalAlpha = st.stationAlpha * 0.92;
                    ctx.lineWidth = Math.max(1.8, 2.3 * sc);
                    ctx.beginPath();
                    ctx.moveTo(bx, by);
                    ctx.lineTo(midX, midY);
                    ctx.lineTo(tipX, tipY);
                    ctx.stroke();

                    // Joint pivot
                    ctx.fillStyle = '#2ff3d8';
                    ctx.beginPath();
                    ctx.arc(midX, midY, Math.max(2.0, 2.5 * sc), 0, Math.PI * 2);
                    ctx.fill();

                    // Glowing cargo crate held at crane tip
                    const cw = 9.5 * sc;
                    const ch = 6.5 * sc;
                    ctx.fillStyle = '#1b1442';
                    ctx.strokeStyle = '#7affec';
                    ctx.lineWidth = Math.max(1.2, 1.4 * sc);
                    ctx.fillRect(tipX - cw * 0.5, tipY - ch * 0.5, cw, ch);
                    ctx.strokeRect(tipX - cw * 0.5, tipY - ch * 0.5, cw, ch);

                    // Intermittent welding spark burst on upper crane arm
                    if (cfg.welds && !red && sparkGlowTex) {
                        const wx = cx + d * 126 * sc;
                        const wy = cy - 48 * sc;
                        const wCyc = (t + (d > 0 ? 2.3 : 0.4)) % 3.8;
                        if (wCyc < 0.42) {
                            const flick = Math.sin(wCyc * 48) * 0.5 + 0.5;
                            if (flick > 0.25) {
                                ctx.save();
                                ctx.globalCompositeOperation = 'lighter';
                                const sr = (12 + flick * 12) * sc;
                                ctx.globalAlpha = st.stationAlpha * flick * 0.92 * bright;
                                ctx.drawImage(sparkGlowTex, wx - sr, wy - sr, sr * 2, sr * 2);

                                ctx.strokeStyle = '#ffe8a3';
                                ctx.lineWidth = Math.max(1.3, 1.6 * sc);
                                for (let k = 0; k < 4; k++) {
                                    const sa = (k * 1.45 + wCyc * 14 + d) % (Math.PI * 2);
                                    const sl = (6 + ((k * 7) % 10)) * sc;
                                    ctx.beginPath();
                                    ctx.moveTo(wx, wy);
                                    ctx.lineTo(wx + Math.cos(sa) * sl, wy + Math.sin(sa) * sl);
                                    ctx.stroke();
                                }
                                ctx.restore();
                            }
                        }
                    }
                }
                ctx.restore();
            }

            // Autonomous docking and undocking shuttles
            if (cfg.shuttles > 0 && !red) {
                ctx.save();
                for (let i = 0; i < cfg.shuttles; i++) {
                    const sr = SHUTTLE_ROUTES[i];
                    const cyc = (t + sr[8]) % sr[7];
                    const norm = cyc / sr[7];
                    const bayX = cx + sr[1] * sc;
                    const bayY = cy + sr[2] * sc;
                    const entX = cx + sr[3] * sc;
                    const entY = cy + sr[4] * sc;
                    const extX = cx + sr[5] * sc;
                    const extY = cy + sr[6] * sc;

                    let sx = bayX;
                    let sy = bayY;
                    let ang = sr[0] > 0 ? Math.PI : 0;
                    let thrust = 0;
                    let alpha = st.stationAlpha;

                    if (norm < 0.34) {
                        // Approach bay
                        const f = _easeOutCubic(norm / 0.34);
                        const ctrlX = _lerp(entX, bayX, 0.5);
                        const ctrlY = bayY + (entY - bayY) * 0.25;
                        const u1 = 1 - f;
                        sx = u1 * u1 * entX + 2 * u1 * f * ctrlX + f * f * bayX;
                        sy = u1 * u1 * entY + 2 * u1 * f * ctrlY + f * f * bayY;
                        const f2 = Math.min(1, f + 0.04);
                        const u2 = 1 - f2;
                        const nx = u2 * u2 * entX + 2 * u2 * f2 * ctrlX + f2 * f2 * bayX;
                        const ny = u2 * u2 * entY + 2 * u2 * f2 * ctrlY + f2 * f2 * bayY;
                        ang = Math.atan2(ny - sy, nx - sx);
                        thrust = 1 - f * 0.75;
                        alpha *= _clamp(norm / 0.06, 0, 1);
                    } else if (norm < 0.56) {
                        // Docked at bay with lock beacon pulse
                        sx = bayX;
                        sy = bayY;
                        const dockPulse = Math.sin((norm - 0.34) / 0.22 * Math.PI * 4) * 0.5 + 0.5;
                        ctx.save();
                        ctx.globalCompositeOperation = 'lighter';
                        const gl = getGlowSprite(sr[9]);
                        const gr = (12 + dockPulse * 8) * sc;
                        ctx.globalAlpha = st.stationAlpha * (0.25 + dockPulse * 0.5) * bright;
                        ctx.drawImage(gl, bayX - gr, bayY - gr, gr * 2, gr * 2);
                        ctx.restore();
                        thrust = 0.1;
                    } else if (norm < 0.90) {
                        // Undock and accelerate away
                        const raw = (norm - 0.56) / 0.34;
                        const f = raw * raw;
                        const ctrlX = _lerp(bayX, extX, 0.45);
                        const ctrlY = bayY + (extY - bayY) * 0.25;
                        const u1 = 1 - f;
                        sx = u1 * u1 * bayX + 2 * u1 * f * ctrlX + f * f * extX;
                        sy = u1 * u1 * bayY + 2 * u1 * f * ctrlY + f * f * extY;
                        const f2 = Math.min(1, f + 0.04);
                        const u2 = 1 - f2;
                        const nx = u2 * u2 * bayX + 2 * u2 * f2 * ctrlX + f2 * f2 * extX;
                        const ny = u2 * u2 * bayY + 2 * u2 * f2 * ctrlY + f2 * f2 * extY;
                        ang = Math.atan2(ny - sy, nx - sx);
                        thrust = 0.4 + raw * 0.8;
                        alpha *= 1 - _clamp((raw - 0.82) / 0.18, 0, 1);
                    } else {
                        continue;
                    }

                    // Draw mini shuttle hull and engine plume
                    ctx.save();
                    ctx.translate(sx, sy);
                    ctx.rotate(ang);
                    ctx.globalAlpha = alpha;

                    if (thrust > 0.15) {
                        ctx.globalCompositeOperation = 'lighter';
                        ctx.strokeStyle = sr[9];
                        ctx.lineWidth = Math.max(1.8, 2.4 * sc);
                        ctx.beginPath();
                        ctx.moveTo(-5 * sc, 0);
                        ctx.lineTo(-(10 + thrust * 16) * sc, 0);
                        ctx.stroke();
                        ctx.globalCompositeOperation = 'source-over';
                    }

                    ctx.fillStyle = '#e6eeff';
                    ctx.strokeStyle = sr[9];
                    ctx.lineWidth = Math.max(1.1, 1.3 * sc);
                    ctx.beginPath();
                    ctx.moveTo(7.5 * sc, 0);
                    ctx.lineTo(-4.5 * sc, -4.0 * sc);
                    ctx.lineTo(-2.5 * sc, 0);
                    ctx.lineTo(-4.5 * sc, 4.0 * sc);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                }
                ctx.restore();
            }
        }

        // Station foreground life: warning beacons and rotating pad holograms
        function drawStationFront(ctx, st, dt) {
            if (st.stationAlpha <= 0.02) return;
            const sc = layout.scale || 1;
            const cx = layout.cx;
            const cy = layout.cy;
            const t = st.time;
            const red = isReducedMotion();
            const bright = fxBright();

            // Warning beacons on arms and docks
            if (tierIdx <= 3) {
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                for (let i = 0; i < BEACON_PTS.length; i++) {
                    const bp = BEACON_PTS[i];
                    const bx = cx + bp[0] * sc;
                    const by = cy + bp[1] * sc;
                    const pulse = red ? 0.55 : Math.pow(Math.max(0, Math.sin(t * 3.2 + bp[3])), 3);
                    const gl = getGlowSprite(bp[2]);
                    const gr = (8 + pulse * 10) * sc;
                    ctx.globalAlpha = st.stationAlpha * (0.25 + 0.75 * pulse) * bright;
                    ctx.drawImage(gl, bx - gr, by - gr, gr * 2, gr * 2);

                    ctx.fillStyle = '#ffffff';
                    ctx.globalAlpha = st.stationAlpha * (0.35 + 0.65 * pulse);
                    ctx.beginPath();
                    ctx.arc(bx, by, Math.max(1.6, 2.0 * sc), 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }

            // Small rotating wireframe holograms on pedestals
            if (cfg.holos) {
                ctx.save();
                for (let i = 0; i < 4; i++) {
                    const p = layout.pedestals[i];
                    const opt = st.options[i];
                    const col = (opt && opt.color) ? opt.color : '#2ff3d8';
                    const f = st.pedFocus[i] || 0;
                    const hx = p.x + (i < 2 ? -24 : 24) * sc;
                    const hy = p.y + 12 * sc;

                    // Hologram cone
                    if (holoGlowTex) {
                        ctx.globalCompositeOperation = 'lighter';
                        ctx.globalAlpha = st.stationAlpha * (0.35 + 0.35 * f) * bright;
                        ctx.drawImage(holoGlowTex, hx - 12 * sc, hy - 22 * sc, 24 * sc, 24 * sc);
                    }

                    // Rotating wireframe diamond and equatorial ring
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.strokeStyle = col;
                    ctx.globalAlpha = st.stationAlpha * (0.55 + 0.35 * f) * bright;
                    ctx.lineWidth = Math.max(1.1, 1.3 * sc);
                    const spin = t * (red ? 0.25 : 1.65) + i * 1.2;
                    const wCos = Math.cos(spin) * 7.5 * sc;
                    const wSin = Math.sin(spin) * 7.5 * sc;
                    const topY = hy - 22 * sc;
                    const midY = hy - 12 * sc;
                    const botY = hy - 3 * sc;

                    ctx.beginPath();
                    ctx.moveTo(hx, topY); ctx.lineTo(hx + wCos, midY); ctx.lineTo(hx, botY);
                    ctx.moveTo(hx, topY); ctx.lineTo(hx - wCos, midY); ctx.lineTo(hx, botY);
                    ctx.moveTo(hx, topY); ctx.lineTo(hx + wSin, midY); ctx.lineTo(hx, botY);
                    ctx.moveTo(hx, topY); ctx.lineTo(hx - wSin, midY); ctx.lineTo(hx, botY);
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.ellipse(hx, midY, 8.5 * sc, 3.0 * sc, 0, 0, Math.PI * 2);
                    ctx.stroke();
                }
                ctx.restore();
            }
        }

        // Shared enhanced gate layers for both Station Gate and Return Gate
        function drawEnhancedGateCore(ctx, rad, energy, charge, spin, t, sc, isStationGate, alphaMul) {
            if (energy <= 0.01 || alphaMul <= 0.01) return;
            const red = isReducedMotion();
            const bright = fxBright();
            const intensity = _clamp(energy * 0.75 + charge * 0.95, 0.2, 2.0);
            const speedMul = red ? 0.2 : (1 + charge * 2.4);

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';

            // Multi-layer offbeat concentric tunnel depth vortex
            if (cfg.tunnelRings > 0) {
                for (let k = 0; k < cfg.tunnelRings; k++) {
                    const prog = (t * (0.55 + charge * 1.15) * (red ? 0.25 : 1) + k / cfg.tunnelRings) % 1;
                    const inv = 1 - prog;
                    const rr = rad * (0.14 + inv * 0.76);
                    const ringA = Math.sin(prog * Math.PI) * alphaMul * _clamp(0.45 + 0.35 * intensity, 0, 0.95) * bright;
                    ctx.save();
                    ctx.rotate(spin * (k % 2 === 0 ? 0.7 : -0.9) + k * 0.6);
                    ctx.strokeStyle = k % 2 === 0 ? '#2ff3d8' : '#b45aff';
                    ctx.globalAlpha = ringA;
                    ctx.lineWidth = Math.max(1.8, (2.2 + inv * 2.4 + charge * 1.8) * sc);
                    ctx.beginPath();
                    const sides = 8;
                    for (let v = 0; v < sides; v++) {
                        const a = (v / sides) * Math.PI * 2;
                        const px = Math.cos(a) * rr;
                        const py = Math.sin(a) * rr * (0.94 + 0.06 * Math.sin(t * 3 + k));
                        if (v === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // Counter-rotating ancient rune rings
            if (cfg.gateRings >= 1) {
                // Outer ancient gold rune ring (clockwise)
                ctx.save();
                ctx.rotate(spin * 0.58 * speedMul + t * 0.25 * speedMul);
                const r1 = rad * 1.07;
                ctx.strokeStyle = '#ffe8a3';
                ctx.globalAlpha = alphaMul * _clamp(0.45 + 0.4 * intensity, 0, 0.95) * bright;
                ctx.lineWidth = Math.max(1.6, 2.0 * sc);
                ctx.setLineDash([12 * sc, 7 * sc, 3 * sc, 7 * sc]);
                ctx.beginPath();
                ctx.arc(0, 0, r1, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);

                // Ancient radial glyphs on ring 1
                const glyphs = 12;
                for (let i = 0; i < glyphs; i++) {
                    const a = (i / glyphs) * Math.PI * 2;
                    const gx = Math.cos(a) * r1;
                    const gy = Math.sin(a) * r1;
                    const tx = -Math.sin(a) * 4.5 * sc;
                    const ty = Math.cos(a) * 4.5 * sc;
                    ctx.beginPath();
                    ctx.moveTo(gx - tx, gy - ty);
                    ctx.lineTo(Math.cos(a) * (r1 + 6.5 * sc), Math.sin(a) * (r1 + 6.5 * sc));
                    ctx.lineTo(gx + tx, gy + ty);
                    ctx.stroke();
                }
                ctx.restore();
            }

            if (cfg.gateRings >= 2) {
                // Mid magenta fractured ring (counterclockwise)
                ctx.save();
                ctx.rotate(-spin * 0.92 * speedMul - t * 0.45 * speedMul);
                const r2 = rad * 0.86;
                ctx.strokeStyle = '#ff73c6';
                ctx.globalAlpha = alphaMul * _clamp(0.42 + 0.42 * intensity, 0, 0.92) * bright;
                ctx.lineWidth = Math.max(1.8, (2.2 + charge * 1.2) * sc);
                for (let i = 0; i < 6; i++) {
                    const a0 = (i / 6) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.arc(0, 0, r2, a0 + 0.14, a0 + 0.78);
                    ctx.stroke();
                }
                ctx.restore();
            }

            if (cfg.gateRings >= 3) {
                // Inner fast cyan notched ring (clockwise)
                ctx.save();
                ctx.rotate(spin * 1.45 * speedMul + t * 0.7 * speedMul);
                const r3 = rad * 0.62;
                ctx.strokeStyle = '#7affec';
                ctx.globalAlpha = alphaMul * _clamp(0.48 + 0.4 * intensity, 0, 0.95) * bright;
                ctx.lineWidth = Math.max(1.5, 1.9 * sc);
                ctx.setLineDash([8 * sc, 6 * sc]);
                ctx.beginPath();
                ctx.arc(0, 0, r3, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.restore();
            }

            // Swirling inward energy streaks pulled into center
            if (cfg.motes > 0 && !red) {
                ctx.lineCap = 'round';
                const mSpd = 0.62 + charge * 1.65;
                for (let m = 0; m < cfg.motes; m++) {
                    const prog = (t * mSpd + m / cfg.motes) % 1;
                    const inv = 1 - prog;
                    const rA = inv * rad * 1.28;
                    const rB = Math.max(2, (inv - 0.10) * rad * 1.28);
                    const angA = m * 2.15 + spin * 1.2 + prog * 4.2;
                    const angB = angA + 0.36;
                    ctx.strokeStyle = m % 3 === 0 ? '#ffe8a3' : (m % 3 === 1 ? '#7affec' : '#ff73c6');
                    ctx.globalAlpha = alphaMul * Math.sin(prog * Math.PI) * _clamp(0.62 + charge * 0.35, 0, 1) * bright;
                    ctx.lineWidth = Math.max(1.6, (1.6 + inv * 2.0 + charge * 1.0) * sc);
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(angA) * rA, Math.sin(angA) * rA);
                    ctx.lineTo(Math.cos(angB) * rB, Math.sin(angB) * rB);
                    ctx.stroke();
                }
            }

            // Periodic rhythmic energy pulse expanding from gate heart
            {
                const pulsePeriod = Math.max(0.55, 1.45 - charge * 0.75);
                const pp = (t % pulsePeriod) / pulsePeriod;
                const pr = rad * (0.2 + _easeOutCubic(pp) * (0.98 + charge * 0.32));
                ctx.strokeStyle = charge > 0.35 ? '#ffe8a3' : '#7affec';
                ctx.globalAlpha = alphaMul * (1 - pp) * (0.36 + charge * 0.44) * bright;
                ctx.lineWidth = Math.max(1.8, (2.4 + charge * 2.2) * sc * (1 - pp * 0.5));
                ctx.beginPath();
                ctx.arc(0, 0, pr, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Crawling rim lightning arcs
            if (cfg.rimArcs > 0 && !red) {
                const tick = Math.floor(t * (14 + charge * 12));
                const arcAlpha = alphaMul * _clamp(0.42 + charge * 0.58 + energy * 0.25, 0, 1) * bright;
                const arcW = Math.max(1.5, (1.5 + charge * 1.4) * sc);
                for (let i = 0; i < cfg.rimArcs; i++) {
                    const startA = t * (i % 2 === 0 ? 1.4 : -1.7) + i * (Math.PI * 2 / cfg.rimArcs);
                    const spanA = 0.55 + charge * 0.45;
                    const col = i % 2 === 0 ? '#2ff3d8' : '#ff73c6';
                    drawRimLightning(ctx, rad * (0.94 + (i % 2) * 0.08), startA, spanA, 7, (5 + charge * 7) * sc, tick + i * 17, arcW, col, arcAlpha);
                }
            }

            // Electric arcs leaping between gate pylons or across return gate rim
            if (cfg.pylonArcs > 0 && !red) {
                const tick = Math.floor(t * (16 + charge * 14));
                const arcAlpha = alphaMul * _clamp(0.35 + charge * 0.65 + (isStationGate ? 0.15 : 0.25), 0, 1) * bright;
                const arcW = Math.max(1.6, (1.6 + charge * 1.8) * sc);
                for (let i = 0; i < cfg.pylonArcs; i++) {
                    const phaseOn = Math.sin(t * (5.2 + charge * 8.0) + i * 2.4);
                    if (charge < 0.2 && phaseOn < 0.15) continue;
                    let x0, y0, x1, y1;
                    if (isStationGate) {
                        const yOff = (i - (cfg.pylonArcs - 1) * 0.5) * 22 * sc;
                        x0 = -rad * 0.94;
                        y0 = yOff - 6 * sc;
                        x1 = rad * 0.94;
                        y1 = yOff + 6 * sc;
                    } else {
                        const a0 = t * 0.9 + i * 2.1;
                        x0 = Math.cos(a0) * rad * 0.96;
                        y0 = Math.sin(a0) * rad * 0.96;
                        x1 = Math.cos(a0 + Math.PI * 0.88) * rad * 0.96;
                        y1 = Math.sin(a0 + Math.PI * 0.88) * rad * 0.96;
                    }
                    const col = i === 0 ? '#2ff3d8' : (i === 1 ? '#ff73c6' : '#ffe8a3');
                    drawLightningBolt(ctx, x0, y0, x1, y1, 9, (12 + charge * 18) * sc, tick + i * 31, arcW, col, arcAlpha);
                }
            }

            ctx.restore();
        }

        // Station Gate hook (called inside gate translate transform in zenith-scene.js)
        function drawGateBack(ctx, st, dt) {
            if (st.stationAlpha <= 0.02 || st.gateEnergy <= 0.01) return;
            const sc = layout.scale || 1;
            drawEnhancedGateCore(ctx, layout.gateRadius, st.gateEnergy, st.gateCharge, st.gateSpin, st.time, sc, true, st.stationAlpha);
        }

        // keeps what follows off the opening, so the view through the tear stays clear
        function clipOutsideRift(ctx) {
            if (!rift.active || rift.open <= 0.015) return;
            computeRiftPoly();
            traceRiftPath(ctx, 0, 0);
            ctx.rect(-width, -height, width * 3, height * 3);
            ctx.clip('evenodd');
        }

        // Return Gate hook (called in screen space after existing return gate overlay)
        function drawReturnGateFx(ctx, st, dt) {
            if (st.returnEnergy <= 0.01) return;
            const sc = layout.scale || 1;
            const r = Math.min(width, height) * 0.17;
            ctx.save();
            clipOutsideRift(ctx);
            ctx.translate(layout.returnX, layout.returnY);
            drawEnhancedGateCore(ctx, r, st.returnEnergy, st.phase === 'jump_home' ? 0.95 : 0.48, st.time * 1.4, st.time, sc, false, _clamp(st.returnEnergy, 0, 1));
            ctx.restore();
        }

        // Dimensional Rift back layer (drawn before ship so ship passes through it)
        // a window into the far side: slow push toward the core, motes falling into it, a shadowed lip
        function drawRiftVista(ctx, t, red, bright, sc) {
            const h = Math.max(rift.ry * 2.75, rift.rx * 2.4);
            const zoom = red ? 1.04 : 1.07 + 0.06 * Math.sin(t * 1.7);
            const vh = h * zoom;
            const vw = vh * vistaImg.naturalWidth / vistaImg.naturalHeight;
            const cx = rift.x + (red ? 0 : Math.sin(t * 0.9) * 6 * sc);
            const cy = rift.y + (red ? 0 : Math.cos(t * 0.7) * 9 * sc);
            ctx.globalAlpha = _clamp(rift.voidAlpha * 1.12, 0, 1);
            ctx.drawImage(vistaImg, cx - vw * 0.5, cy - vh * 0.5, vw, vh);
            if (cfg.riftLayers === 0) return;

            ctx.globalCompositeOperation = 'lighter';
            const core = getGlowSprite('#b58cff');
            const cr = h * (0.09 + (red ? 0 : 0.018 * Math.sin(t * 6.5)));
            ctx.globalAlpha = 0.75 * bright;
            ctx.drawImage(core, cx - cr, cy - cr, cr * 2, cr * 2);

            const count = red ? 0 : (cfg.riftLayers >= 3 ? 18 : 10);
            const mote = getGlowSprite('#7affec');
            for (let i = 0; i < count; i++) {
                const p = (t * 0.55 + i * 0.618) % 1;
                const a = i * 2.399 + p * 1.9;
                const d = Math.pow(1 - p, 1.5) * h * 0.42;
                const r = (2.5 + 7 * (1 - p)) * sc;
                ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85 * bright;
                ctx.drawImage(mote, cx + Math.cos(a) * d * 0.6 - r, cy + Math.sin(a) * d - r, r * 2, r * 2);
            }

            // stroked on the clip edge, so only the inner half shows and the view reads as sunken
            ctx.globalCompositeOperation = 'source-over';
            const lip = Math.min(44 * sc, rift.rx * rift.open * 0.5);
            ctx.strokeStyle = '#06010f';
            ctx.lineJoin = 'round';
            traceRiftPath(ctx, 0, 0);
            for (let k = 0; k < 3; k++) {
                ctx.globalAlpha = 0.22 + k * 0.1;
                ctx.lineWidth = Math.max(2, lip * (1 - k * 0.3));
                ctx.stroke();
            }
        }

        function drawRiftBack(ctx, st, dt) {
            if (!rift.active || rift.open <= 0.015) return;
            const t = st.time;
            const red = isReducedMotion();
            const bright = fxBright();
            const sc = rift.scale;
            computeRiftPoly();

            ctx.save();

            // Clip to the torn jagged rift polygon and draw the alternate dimension inside
            traceRiftPath(ctx, 0, 0);
            ctx.save();
            ctx.clip();

            const span = Math.max(rift.rx, rift.ry) * 2.4;
            const vista = vistaImg.complete && vistaImg.naturalWidth > 0;
            if (vista) drawRiftVista(ctx, t, red, bright, sc);
            if (cfg.riftLayers === 0) {
                if (!vista) {
                // Tier 4 lightweight alternate void fill
                ctx.globalAlpha = rift.voidAlpha * 0.85;
                ctx.fillStyle = '#18042e';
                ctx.fillRect(rift.x - span * 0.6, rift.y - span * 0.6, span * 1.2, span * 1.2);
                }
            } else {
                // Layer 1: deep crimson, gold, and indigo nebula texture
                if (!vista && riftVoidTex) {
                    ctx.save();
                    ctx.globalAlpha = rift.voidAlpha;
                    ctx.translate(rift.x, rift.y);
                    ctx.rotate(t * (red ? 0.05 : 0.22));
                    const s1 = span * (1.12 + 0.06 * Math.sin(t * 2.4));
                    ctx.drawImage(riftVoidTex, -s1 * 0.5, -s1 * 0.5, s1, s1);
                    ctx.restore();
                } else if (!vista) {
                    ctx.globalAlpha = rift.voidAlpha;
                    ctx.fillStyle = '#1a0430';
                    ctx.fillRect(rift.x - span * 0.6, rift.y - span * 0.6, span * 1.2, span * 1.2);
                }

                // Layer 2: parallax depth starfield and nebula streaks
                if (cfg.riftLayers >= 2 && riftStarTex) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.translate(rift.x + Math.sin(t * 1.3) * 10 * sc, rift.y + Math.cos(t * 1.1) * 10 * sc);
                    ctx.rotate(-t * (red ? 0.08 : 0.42));
                    const s2 = span * 0.95;
                    ctx.globalAlpha = (vista ? 0.4 : 0.85) * bright;
                    ctx.drawImage(riftStarTex, -s2 * 0.5, -s2 * 0.5, s2, s2);
                    ctx.restore();
                }

                // Layer 3: receding 3D depth rings inside the rift
                if (cfg.riftLayers >= 3) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.translate(rift.x, rift.y);
                    for (let k = 0; k < 3; k++) {
                        const dp = (t * (red ? 0.15 : 0.85) + k / 3) % 1;
                        const dr = (1 - dp) * Math.max(rift.rx, rift.ry) * 0.82;
                        ctx.strokeStyle = k % 2 === 0 ? '#ff73c6' : '#ffe8a3';
                        ctx.globalAlpha = Math.sin(dp * Math.PI) * (vista ? 0.28 : 0.65) * bright;
                        ctx.lineWidth = Math.max(1.8, (2.2 + (1 - dp) * 2.4) * sc);
                        ctx.beginPath();
                        ctx.ellipse(0, 0, dr * 0.62 * rift.open, dr * 0.92, rift.angle, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                    ctx.restore();
                }
            }
            ctx.restore(); // end clip

            // Chromatic aberration fringes along the tear edges (red and blue offset)
            if (cfg.chroma) {
                const off = Math.max(3.0, (4.5 + rift.chroma * 5.5) * sc);
                ctx.globalCompositeOperation = 'lighter';
                ctx.lineJoin = 'miter';

                traceRiftPath(ctx, -off, -off * 0.35);
                ctx.strokeStyle = '#ff2a55';
                ctx.globalAlpha = _clamp(rift.chroma * 0.85, 0, 0.95) * bright;
                ctx.lineWidth = Math.max(2.6, 3.6 * sc);
                ctx.stroke();

                traceRiftPath(ctx, off, off * 0.35);
                ctx.strokeStyle = '#29d8ff';
                ctx.globalAlpha = _clamp(rift.chroma * 0.85, 0, 0.95) * bright;
                ctx.lineWidth = Math.max(2.6, 3.6 * sc);
                ctx.stroke();
            }

            // Glowing tear lip
            ctx.globalCompositeOperation = 'lighter';
            traceRiftPath(ctx, 0, 0);
            ctx.strokeStyle = '#7affec';
            ctx.globalAlpha = _clamp(0.6 + rift.open * 0.35, 0, 1) * bright;
            ctx.lineWidth = Math.max(4.0, 6.2 * sc);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.globalAlpha = _clamp(0.75 + rift.open * 0.25, 0, 1);
            ctx.lineWidth = Math.max(2.0, 2.6 * sc);
            ctx.stroke();

            ctx.restore();
        }

        // Draw a partial polyline crack up to frac (0..1)
        function strokeCrackPoly(ctx, xs, ys, offset, segCount, frac, ox, oy, rx, ry, cosA, sinA) {
            if (frac <= 0.001) return;
            const maxSeg = frac * segCount;
            const fullSegs = Math.floor(maxSeg);
            const rem = maxSeg - fullSegs;

            const x0 = xs[offset] * rx;
            const y0 = ys[offset] * ry;
            ctx.beginPath();
            ctx.moveTo(ox + x0 * cosA - y0 * sinA, oy + x0 * sinA + y0 * cosA);

            const limit = Math.min(segCount, fullSegs);
            for (let s = 1; s <= limit; s++) {
                const lx = xs[offset + s] * rx;
                const ly = ys[offset + s] * ry;
                ctx.lineTo(ox + lx * cosA - ly * sinA, oy + lx * sinA + ly * cosA);
            }
            if (fullSegs < segCount && rem > 0.01) {
                const ax = xs[offset + fullSegs] * rx;
                const ay = ys[offset + fullSegs] * ry;
                const bx = xs[offset + fullSegs + 1] * rx;
                const by = ys[offset + fullSegs + 1] * ry;
                const lx = _lerp(ax, bx, rem);
                const ly = _lerp(ay, by, rem);
                ctx.lineTo(ox + lx * cosA - ly * sinA, oy + lx * sinA + ly * cosA);
            }
            ctx.stroke();
        }

        // Dimensional Rift front layer: shatter cracks, flying shards, snap seam
        function drawRiftFront(ctx, st, dt) {
            if (!rift.active) return;
            const t = st.time;
            const red = isReducedMotion();
            const bright = fxBright();
            const sc = rift.scale;
            const cosA = Math.cos(rift.angle);
            const sinA = Math.sin(rift.angle);

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            // cracks run through the glass around the tear, never across the opening
            ctx.save();
            clipOutsideRift(ctx);

            // Radiating shattered glass cracks
            if (cfg.cracks > 0 && rift.crackGrow > 0.01 && rift.crackAlpha > 0.01) {
                const cCount = cfg.cracks;
                const cRx = rift.rx * 0.72;
                const cRy = rift.ry * 0.72;

                // Chromatic offset on main cracks
                if (cfg.chroma && rift.chroma > 0.1) {
                    const chOff = Math.max(2.2, 3.4 * sc * rift.chroma);
                    ctx.strokeStyle = '#ff2a55';
                    ctx.globalAlpha = rift.crackAlpha * rift.chroma * 0.55 * bright;
                    ctx.lineWidth = Math.max(2.0, 2.8 * sc);
                    for (let c = 0; c < cCount; c++) {
                        strokeCrackPoly(ctx, crackX, crackY, c * (CRACK_SEGS + 1), CRACK_SEGS, rift.crackGrow, rift.x - chOff, rift.y, cRx, cRy, cosA, sinA);
                    }
                    ctx.strokeStyle = '#29d8ff';
                    for (let c = 0; c < cCount; c++) {
                        strokeCrackPoly(ctx, crackX, crackY, c * (CRACK_SEGS + 1), CRACK_SEGS, rift.crackGrow, rift.x + chOff, rift.y, cRx, cRy, cosA, sinA);
                    }
                }

                // Glowing cyan and magenta outer crack aura
                ctx.lineWidth = Math.max(3.2, 5.2 * sc);
                for (let c = 0; c < cCount; c++) {
                    ctx.strokeStyle = c % 2 === 0 ? '#2ff3d8' : '#ff73c6';
                    ctx.globalAlpha = rift.crackAlpha * 0.55 * bright;
                    strokeCrackPoly(ctx, crackX, crackY, c * (CRACK_SEGS + 1), CRACK_SEGS, rift.crackGrow, rift.x, rift.y, cRx, cRy, cosA, sinA);
                }

                // Crisp white glass fracture core
                ctx.strokeStyle = '#ffffff';
                ctx.globalAlpha = rift.crackAlpha * 0.95;
                ctx.lineWidth = Math.max(1.6, 2.2 * sc);
                for (let c = 0; c < cCount; c++) {
                    strokeCrackPoly(ctx, crackX, crackY, c * (CRACK_SEGS + 1), CRACK_SEGS, rift.crackGrow, rift.x, rift.y, cRx, cRy, cosA, sinA);
                }

                // Forking secondary glass branches
                if (cfg.subCracks > 0) {
                    ctx.lineWidth = Math.max(1.3, 1.7 * sc);
                    for (let c = 0; c < cCount; c++) {
                        for (let b = 0; b < cfg.subCracks; b++) {
                            const startF = subCrackStartFrac[c * SUB_PER_CRACK + b];
                            if (rift.crackGrow <= startF) continue;
                            const sf = _clamp((rift.crackGrow - startF) / (1 - startF + 0.01), 0, 1);
                            const off = (c * SUB_PER_CRACK + b) * (SUB_SEGS + 1);
                            ctx.strokeStyle = '#7affec';
                            ctx.globalAlpha = rift.crackAlpha * 0.72 * bright;
                            strokeCrackPoly(ctx, subCrackX, subCrackY, off, SUB_SEGS, sf, rift.x, rift.y, cRx, cRy, cosA, sinA);
                        }
                    }
                }
            }

            ctx.restore(); // end crack clip

            // Flying rotating dimensional shards with glinting edges
            if (cfg.shards > 0 && !red && rift.shardProg >= 0 && rift.shardProg < 1) {
                const sp = rift.shardProg;
                const moveE = _easeOutCubic(sp);
                const fade = sp < 0.12 ? (sp / 0.12) : (1 - _clamp((sp - 0.58) / 0.42, 0, 1));
                const baseDist = Math.max(rift.rx, rift.ry);

                for (let i = 0; i < cfg.shards; i++) {
                    const sh = shards[i];
                    const dist = _lerp(sh.distMin, sh.distMax, moveE) * baseDist;
                    const sx = rift.x + Math.cos(sh.ang) * dist;
                    const sy = rift.y + Math.sin(sh.ang) * dist;
                    const sRad = Math.max(6.5, sh.size * sc) * (1 - sp * 0.25);
                    const rot = sh.rot0 + sp * sh.spin;
                    const glint = 0.45 + 0.55 * Math.abs(Math.sin(t * 11.0 + sh.glintPhase));

                    ctx.save();
                    ctx.translate(sx, sy);
                    ctx.rotate(rot);

                    // Dark crystalline shard body
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.globalAlpha = fade * 0.82;
                    ctx.fillStyle = '#180834';
                    ctx.beginPath();
                    ctx.moveTo(sh.vx[0] * sRad, sh.vy[0] * sRad);
                    for (let v = 1; v < sh.vCount; v++) ctx.lineTo(sh.vx[v] * sRad, sh.vy[v] * sRad);
                    ctx.closePath();
                    ctx.fill();

                    // Bright glinting neon bevel edge
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.strokeStyle = sh.edgeColor;
                    ctx.globalAlpha = fade * (0.65 + 0.35 * glint) * bright;
                    ctx.lineWidth = Math.max(1.8, 2.3 * sc);
                    ctx.stroke();

                    // Specular white corner glint
                    if (glint > 0.72) {
                        ctx.strokeStyle = '#ffffff';
                        ctx.globalAlpha = fade * glint;
                        ctx.lineWidth = Math.max(1.4, 1.8 * sc);
                        ctx.beginPath();
                        ctx.moveTo(sh.vx[0] * sRad, sh.vy[0] * sRad);
                        ctx.lineTo(sh.vx[1] * sRad, sh.vy[1] * sRad);
                        ctx.stroke();
                    }
                    ctx.restore();
                }
            }

            // Snap seam flash when the rift slams closed
            if (rift.seamFlash > 0.02 && !red) {
                const sf = rift.seamFlash;
                const seamLen = Math.max(rift.rx, rift.ry) * (1.25 + sf * 0.4);
                ctx.save();
                ctx.translate(rift.x, rift.y);
                ctx.rotate(rift.angle);

                ctx.strokeStyle = '#7affec';
                ctx.globalAlpha = sf * 0.75 * bright;
                ctx.lineWidth = Math.max(6.0, (8.0 + sf * 8.0) * sc);
                ctx.beginPath();
                ctx.moveTo(0, -seamLen);
                ctx.lineTo(0, seamLen);
                ctx.stroke();

                ctx.strokeStyle = '#ffffff';
                ctx.globalAlpha = sf * 0.95;
                ctx.lineWidth = Math.max(2.4, 3.4 * sc);
                ctx.beginPath();
                ctx.moveTo(0, -seamLen * 0.85);
                ctx.lineTo(0, seamLen * 0.85);
                ctx.stroke();

                // Localized central snap flare
                const gl = getGlowSprite('#7affec');
                const fr = seamLen * 0.55;
                ctx.globalAlpha = sf * 0.8 * bright;
                ctx.drawImage(gl, -fr, -fr, fr * 2, fr * 2);
                ctx.restore();
            }

            ctx.restore();
        }

        buildStaticGeometry();

        return {
            mount: mount,
            unmount: unmount,
            resize: resize,
            clear: clear,
            drawSpaceBackdrop: drawSpaceBackdrop,
            drawStationBack: drawStationBack,
            drawGateBack: drawGateBack,
            drawStationFront: drawStationFront,
            drawReturnGateFx: drawReturnGateFx,
            drawRiftBack: drawRiftBack,
            drawRiftFront: drawRiftFront
        };
    }

    window._createZenithFx = createZenithFx;
})();
