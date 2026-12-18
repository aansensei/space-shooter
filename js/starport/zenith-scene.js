// Starport: Zenith live 2D WebGL + Canvas 2D scene renderer for Pisces: Space Journey.
// Matched to the game's deep violet/indigo nebula palette (#0f0524 -> #160833 -> #07051a)
// with signature aquamarine energy conduits, gold astrolabe filigree, and 5-tier graphics scaling.
(function () {
    'use strict';

    const TIER_CFG = [
        // 0: Ultra
        { webgl: true, dprCap: 1.5, particles: 200, dust: 42, gateMotes: 12, packets: 3, drones: 2, fbmOctaves: 4, warpTunnel: true },
        // 1: High
        { webgl: true, dprCap: 1.15, particles: 130, dust: 28, gateMotes: 8, packets: 2, drones: 2, fbmOctaves: 3, warpTunnel: true },
        // 2: Medium
        { webgl: true, dprCap: 0.9, particles: 80, dust: 16, gateMotes: 6, packets: 1, drones: 2, fbmOctaves: 2, warpTunnel: true },
        // 3: Low
        { webgl: true, dprCap: 0.72, particles: 40, dust: 8, gateMotes: 4, packets: 1, drones: 1, fbmOctaves: 2, warpTunnel: false },
        // 4: Very Low (lightweight 2D fallback, no WebGL context required)
        { webgl: false, dprCap: 0.75, particles: 20, dust: 0, gateMotes: 0, packets: 1, drones: 0, fbmOctaves: 0, warpTunnel: false }
    ];

    // hull windows on one arm, in station units, mirrored for the other
    const WINDOW_PTS = [
        [124, -152], [148, -142], [172, -128], [194, -110], [214, -88], [230, -62], [242, -34], [248, -4],
        [248, 26], [242, 56], [232, 84], [216, 110], [196, 132], [176, 146], [136, -130], [166, -108],
        [192, -78], [212, -44], [222, -8], [222, 30], [212, 68], [194, 102]
    ];
    // shuttles crossing behind the station: start x, height, speed, size, colour
    const TRAFFIC = [
        [-520, -215, 34, 2.0, '#f2c96b'], [460, -130, -27, 1.6, '#7affec'], [-240, -250, 22, 1.3, '#ff9bd6'],
        [120, 150, -38, 2.2, '#7affec'], [-430, 70, 29, 1.5, '#ff9bd6'], [380, 205, -24, 1.4, '#f2c96b']
    ];

    function _clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function _lerp(a, b, t) { return a + (b - a) * t; }
    function _easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

    function _hexToRgb(hex) {
        if (!hex || typeof hex !== 'string') return [47, 243, 216];
        const c = hex.charAt(0) === '#' ? hex.slice(1) : hex;
        if (c.length !== 6) return [47, 243, 216];
        const n = parseInt(c, 16);
        if (isNaN(n)) return [47, 243, 216];
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function _cubicPt(x0, y0, x1, y1, x2, y2, x3, y3, t, out) {
        const u = 1 - t, tt = t * t, uu = u * u, uuu = uu * u, ttt = tt * t;
        out.x = uuu * x0 + 3 * uu * t * x1 + 3 * u * tt * x2 + ttt * x3;
        out.y = uuu * y0 + 3 * uu * t * y1 + 3 * u * tt * y2 + ttt * y3;
    }

    function _getTierIndex() {
        let lvl = typeof _gfxLevel === 'number' ? _gfxLevel : 0;
        if (typeof _mobPerf !== 'undefined' && _mobPerf && lvl < 2) lvl = Math.min(4, lvl + 1);
        return _clamp(Math.round(lvl), 0, 4);
    }

    function _isReducedMotion() {
        return !!(window._fxOpts && window._fxOpts.reducedMotion);
    }

    function _fxBright() {
        const b = window._fxBrightMul;
        return typeof b === 'number' && b > 0 ? _clamp(b, 0.25, 1.5) : 1;
    }

    // -------------------------------------------------------------------------
    // WebGL Backdrop Shader (Purple/Indigo Nebula + Warp Starfield + Gate Vortex)
    // -------------------------------------------------------------------------
    const VS_SRC =
        'attribute vec2 aPos;' +
        'varying vec2 vUv;' +
        'void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}';

    const FS_SRC =
        'precision highp float;' +
        'varying vec2 vUv;' +
        'uniform vec2 uRes;' +
        'uniform float uTime;' +
        'uniform float uWarp;' +
        'uniform float uCharge;' +
        'uniform float uShockwave;' +
        'uniform float uGateSpin;' +
        'uniform float uReduced;' +
        'uniform float uBright;' +
        'uniform float uWarpTunnel;' +
        'uniform vec2 uCorePos;' +
        'uniform vec2 uGatePos;' +
        'uniform float uGateRadius;' +
        'uniform float uGateEnergy;' +
        'uniform float uReturnEnergy;' +
        'uniform vec2 uReturnPos;' +
        'uniform float uFusionPulse;' +
        'uniform float uStationAlpha;' +
        'uniform float uBgAlpha;' +
        'uniform vec2 uPed0;uniform vec2 uPed1;uniform vec2 uPed2;uniform vec2 uPed3;' +
        'uniform vec4 uPedFocus;' +
        'uniform vec3 uPedCol0;uniform vec3 uPedCol1;uniform vec3 uPedCol2;uniform vec3 uPedCol3;' +
        'float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
        'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);' +
        'return mix(mix(hash21(i),hash21(i+vec2(1.0,0.0)),f.x),mix(hash21(i+vec2(0.0,1.0)),hash21(i+vec2(1.0,1.0)),f.x),f.y);}' +
        'float fbm(vec2 p){float v=0.0,a=0.5;mat2 r=mat2(0.8,0.6,-0.6,0.8);' +
        'for(int i=0;i<3;i++){v+=a*noise(p);p=r*p*2.03;a*=0.5;}return v;}' +
        'float starLayer(vec2 uv,float sc,float sp,float wp){' +
        'vec2 p=uv*sc;p.y-=uTime*sp*(1.0-0.65*uReduced);vec2 id=floor(p),gv=fract(p)-0.5;' +
        'float n=hash21(id);if(n<0.77)return 0.0;' +
        'vec2 off=(vec2(fract(n*34.1),fract(n*91.7))-0.5)*0.65;vec2 d=gv-off;' +
        'd.y/=(1.0+wp*22.0);float dist=length(d);' +
        'float tw=0.66+0.34*sin(uTime*(2.2+n*4.6)+n*60.0);' +
        'return smoothstep(0.105,0.0,dist)*tw*(0.45+0.55*fract(n*17.3));}' +
        'vec3 portalVortex(vec2 p,float rad,float energy,float spin,float charge,vec3 pri,vec3 sec){' +
        'float r=length(p)/max(rad,0.001);if(r>3.0||energy<=0.001)return vec3(0.0);' +
        'float ang=atan(p.y,p.x);' +
        'float armA=pow(max(0.0,sin(ang*6.0-r*11.5+spin*2.8)),4.0);' +
        'float armB=pow(max(0.0,cos(ang*3.0+r*7.5-spin*2.1)),3.0);' +
        'float fil=smoothstep(0.18,0.85,armA)*0.65+smoothstep(0.25,0.90,armB)*0.42;' +
        'float sMask=smoothstep(0.96,0.60,r)*smoothstep(0.08,0.28,r);' +
        'float oRim=exp(-pow((r-0.88)*16.0,2.0));' +
        'float mRim=exp(-pow((r-0.64)*18.0,2.0));' +
        'float iRim=exp(-pow((r-0.38)*20.0,2.0));' +
        'float gArc=exp(-pow((r-0.74)*24.0,2.0))*smoothstep(0.2,0.7,sin(ang*12.0+spin*1.4));' +
        'float disc=smoothstep(0.88,0.12,r);' +
        'vec3 eye=mix(vec3(0.055,0.025,0.16),vec3(0.07,0.20,0.38),charge)*(0.85+0.35*energy);' +
        'float rays=pow(max(0.0,sin(ang*18.0+spin*2.6)*cos(ang*6.0-spin*1.4)),4.0);' +
        'float cHalo=exp(-pow((r-1.12)*4.5,2.0))*rays*(0.22+charge*1.15);' +
        'float sh=pow(max(0.0,sin(ang*10.0+spin*1.8)*cos(ang*5.0-spin*2.2)),4.0);' +
        'float shRing=exp(-pow((r-1.02)*10.0,2.0))*sh;' +
        'vec3 c=eye*disc+pri*oRim*(0.92+0.55*energy)+pri*mRim*0.42*energy;' +
        'c+=mix(pri,vec3(0.96,0.82,0.44),0.55)*iRim*0.50*energy;' +
        'c+=vec3(0.96,0.82,0.44)*gArc*0.62*energy;' +
        'c+=pri*sMask*fil*0.60*energy+sec*sMask*armB*0.42*energy;' +
        'c+=sec*shRing*1.08*energy+mix(pri,vec3(0.75,0.45,1.0),0.45)*cHalo;' +
        'c+=pri*exp(-r*2.2)*(0.26+0.20*charge)*energy;' +
        'return c;}' +
        'void main(){' +
        'vec2 px=vUv*uRes;float md=min(uRes.x,uRes.y);vec2 asp=(px-0.5*uRes)/md;' +
        'float t=uTime*(1.0-0.55*uReduced);' +
        // Exact Pisces: Space Journey background gradient (#0f0524 top -> #160833 mid -> #07051a bottom)
        'vec3 bgTop=vec3(0.059,0.020,0.141);vec3 bgMid=vec3(0.086,0.031,0.200);vec3 bgBot=vec3(0.027,0.020,0.102);' +
        'float gy=1.0-vUv.y;' +
        'vec3 bg=gy<0.5?mix(bgTop,bgMid,gy*2.0):mix(bgMid,bgBot,(gy-0.5)*2.0);' +
        'vec2 nUv=asp*1.75+vec2(0.0,-t*0.014-uWarp*0.42);' +
        'float n1=fbm(nUv);float n2=fbm(nUv*1.85+vec2(3.1,-1.7));' +
        // Game nebula palette: violet [180,50,255], hot pink [255,70,150], electric blue [50,150,255], cyan [0,255,200]
        'vec3 neb=vec3(0.32,0.10,0.52)*smoothstep(0.34,0.84,n1)*0.48;' +
        'neb+=vec3(0.45,0.11,0.32)*smoothstep(0.44,0.86,n2)*0.36;' +
        'neb+=vec3(0.08,0.26,0.50)*smoothstep(0.46,0.88,n1*0.6+n2*0.5)*0.34;' +
        'neb+=vec3(0.02,0.34,0.32)*smoothstep(0.60,0.92,n1*n2*1.7)*0.32;' +
        'bg+=neb;' +
        'float s1=starLayer(asp+vec2(0.1,0.2),16.0,0.08+uWarp*3.4,uWarp);' +
        'float s2=starLayer(asp+vec2(4.3,1.7),28.0,0.14+uWarp*5.2,uWarp);' +
        'float s3=starLayer(asp+vec2(9.2,6.4),46.0,0.22+uWarp*7.5,uWarp);' +
        'bg+=vec3(0.76,0.96,1.0)*s1*0.95+vec3(0.98,0.86,0.72)*s2*0.68+vec3(0.88,0.68,1.0)*s3*0.64;' +
        'vec3 fx=vec3(0.0);' +
        'vec2 dCore=(px-uCorePos)/md;float rCore=length(dCore);' +
        'float cGlow=exp(-rCore*6.2)*(0.44+0.12*sin(t*2.4)+0.24*uCharge)*uStationAlpha;' +
        'float cRip=exp(-pow((rCore-0.12-fract(t*0.24)*0.16)*28.0,2.0))*0.20*uStationAlpha;' +
        'float fRing=exp(-pow((rCore-(0.04+uFusionPulse*0.28))*22.0,2.0))*(1.0-uFusionPulse)*uFusionPulse*4.2;' +
        'fx+=vec3(0.18,0.95,0.85)*(cGlow+cRip)+vec3(0.95,0.79,0.42)*fRing;' +
        'fx+=portalVortex(px-uGatePos,uGateRadius*(1.0+uCharge*0.14),uGateEnergy*uStationAlpha,uGateSpin,uCharge,vec3(0.18,0.95,0.85),vec3(0.92,0.42,0.78));' +
        'if(uReturnEnergy>0.01){fx+=portalVortex(px-uReturnPos,md*0.17,uReturnEnergy,t*1.3,0.48,vec3(0.18,0.95,0.85),vec3(0.96,0.44,0.76));}' +
        'if(uStationAlpha>0.01){' +
        'fx+=uPedCol0*exp(-length((px-uPed0)/md)*11.5)*(0.20+0.52*uPedFocus.x)*uStationAlpha;' +
        'fx+=uPedCol1*exp(-length((px-uPed1)/md)*11.5)*(0.20+0.52*uPedFocus.y)*uStationAlpha;' +
        'fx+=uPedCol2*exp(-length((px-uPed2)/md)*11.5)*(0.20+0.52*uPedFocus.z)*uStationAlpha;' +
        'fx+=uPedCol3*exp(-length((px-uPed3)/md)*11.5)*(0.20+0.52*uPedFocus.w)*uStationAlpha;}' +
        'if(uShockwave>0.001&&uShockwave<1.0){' +
        'float sr=length((px-uGatePos)/md);float wR=uShockwave*1.15;float fd=(1.0-uShockwave)*(1.0-uShockwave*0.38);' +
        'fx+=vec3(0.18,0.96,0.86)*exp(-pow((sr-wR)*20.0,2.0))*1.30*fd;' +
        'fx+=vec3(0.96,0.80,0.42)*exp(-pow((sr-wR*0.86)*14.0,2.0))*0.72*fd;' +
        'fx+=vec3(0.84,0.38,0.98)*exp(-pow((sr-wR*1.06)*26.0,2.0))*0.90*fd;}' +
        'if(uWarp>0.01&&uWarpTunnel>0.5){' +
        'vec2 wp=(px-vec2(uRes.x*0.5,uRes.y*0.42))/md;float wr=length(wp);float wa=atan(wp.y,wp.x);' +
        'float r1=pow(max(0.0,sin(wa*24.0+uTime*11.0+wr*4.0)),4.0);' +
        'float r2=pow(max(0.0,cos(wa*14.0-uTime*8.0+wr*6.0)),5.0);' +
        'float tm=smoothstep(0.14,0.88,wr);' +
        'fx+=vec3(0.16,0.94,0.86)*r1*tm*uWarp*0.52+vec3(0.72,0.34,0.98)*r2*tm*uWarp*0.48+vec3(0.96,0.44,0.74)*pow(r1*r2,0.7)*tm*uWarp*0.56;}' +
        'vec3 col=(bg*uBgAlpha+fx*uBright);' +
        'float outA=clamp(uBgAlpha+max(max(fx.r,fx.g),fx.b)*1.35,0.0,1.0);' +
        'gl_FragColor=vec4(col,outA);}';

    // -------------------------------------------------------------------------
    // Scene Class
    // -------------------------------------------------------------------------
    function createScene() {
        let glCanvas = null;
        let fxCanvas = null;
        let gl = null;
        let ctx = null;
        let prog = null;
        let vbo = null;
        let u = null;
        let webglOk = false;
        let mounted = false;
        let fx = null;

        let width = 0;
        let height = 0;
        let dpr = 1;
        let tierIdx = 0;
        let tier = TIER_CFG[0];

        // Pre-baked caches (zero shadowBlur per frame)
        let hullCache = null;
        let hullCacheKey = '';
        const glowSprites = Object.create(null);

        // Fixed pools (zero per-frame allocations)
        const MAX_PARTICLES = 200;
        const particles = new Array(MAX_PARTICLES);
        for (let i = 0; i < MAX_PARTICLES; i++) {
            particles[i] = { alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#2ff3d8' };
        }
        let particleCursor = 0;

        const MAX_RINGS = 16;
        const rings = new Array(MAX_RINGS);
        for (let i = 0; i < MAX_RINGS; i++) {
            rings[i] = { alive: false, x: 0, y: 0, color: '#2ff3d8', maxR: 100, age: 0, dur: 0.6 };
        }
        let ringCursor = 0;

        const MAX_DUST = 42;
        const dust = new Array(MAX_DUST);
        for (let i = 0; i < MAX_DUST; i++) {
            dust[i] = {
                x: Math.random(), y: Math.random(),
                vx: (Math.random() - 0.5) * 0.015,
                vy: -0.008 - Math.random() * 0.018,
                r: 0.9 + Math.random() * 1.8,
                alpha: 0.18 + Math.random() * 0.36,
                hue: Math.random()
            };
        }

        const MAX_TRAIL = 16;
        const trailX = new Float32Array(MAX_TRAIL);
        const trailY = new Float32Array(MAX_TRAIL);
        let trailLen = 0;

        // Reusable scratch objects
        const _pt = { x: 0, y: 0 };
        const _pedRgb = [[0.18, 0.95, 0.85], [0.18, 0.95, 0.85], [0.18, 0.95, 0.85], [0.18, 0.95, 0.85]];
        const _pedPos = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];

        // Layout coordinates in CSS viewport pixels
        const layout = {
            cx: 0, cy: 0, scale: 1,
            coreX: 0, coreY: 0,
            gateX: 0, gateY: 0, gateRadius: 68,
            returnX: 0, returnY: 0,
            mobilePortrait: false, mobileLandscape: false,
            pedestals: [
                { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }
            ]
        };

        function getGlowSprite(color) {
            let c = glowSprites[color];
            if (c) return c;
            c = document.createElement('canvas');
            c.width = 64; c.height = 64;
            const g = c.getContext('2d');
            const rgb = _hexToRgb(color);
            const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
            grad.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.9)');
            grad.addColorStop(0.35, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.35)');
            grad.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
            g.fillStyle = grad;
            g.fillRect(0, 0, 64, 64);
            glowSprites[color] = c;
            return c;
        }

        function spawnParticles(x, y, color, count, speed, vyBias) {
            const red = _isReducedMotion();
            let n = Math.round(count * (tier.particles / 200));
            if (red) n = Math.ceil(n * 0.35);
            const cap = tier.particles;
            if (n <= 0 || cap <= 0) return;
            const vb = vyBias || 0;
            for (let i = 0; i < n; i++) {
                const p = particles[particleCursor % cap];
                particleCursor = (particleCursor + 1) % cap;
                const ang = Math.random() * Math.PI * 2;
                const spd = (0.3 + Math.random() * 0.9) * speed;
                p.alive = true;
                p.x = x; p.y = y;
                p.vx = Math.cos(ang) * spd;
                p.vy = Math.sin(ang) * spd + vb;
                p.life = 0.55 + Math.random() * 0.65;
                p.maxLife = p.life;
                p.size = 1.6 + Math.random() * 2.6;
                p.color = color || '#2ff3d8';
            }
        }

        function spawnShockRing(x, y, color, maxR, dur) {
            const r = rings[ringCursor];
            ringCursor = (ringCursor + 1) % MAX_RINGS;
            r.alive = true;
            r.x = x; r.y = y;
            r.color = color || '#2ff3d8';
            r.maxR = maxR;
            r.age = 0;
            r.dur = dur || 0.6;
        }

        function clearVfx() {
            for (let i = 0; i < MAX_PARTICLES; i++) particles[i].alive = false;
            for (let i = 0; i < MAX_RINGS; i++) rings[i].alive = false;
            trailLen = 0;
            if (fx) fx.clear();
        }

        function pushTrail(x, y) {
            if (trailLen < MAX_TRAIL) {
                trailX[trailLen] = x;
                trailY[trailLen] = y;
                trailLen++;
            } else {
                for (let i = 1; i < MAX_TRAIL; i++) {
                    trailX[i - 1] = trailX[i];
                    trailY[i - 1] = trailY[i];
                }
                trailX[MAX_TRAIL - 1] = x;
                trailY[MAX_TRAIL - 1] = y;
            }
        }

        function initWebGL() {
            webglOk = false;
            if (!glCanvas || !tier.webgl) return;
            try {
                gl = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' })
                    || glCanvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: true });
            } catch (_) {
                gl = null;
            }
            if (!gl) return;

            const compile = function (type, src) {
                const s = gl.createShader(type);
                gl.shaderSource(s, src);
                gl.compileShader(s);
                if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
                    gl.deleteShader(s);
                    return null;
                }
                return s;
            };

            const vs = compile(gl.VERTEX_SHADER, VS_SRC);
            const fs = compile(gl.FRAGMENT_SHADER, FS_SRC);
            if (!vs || !fs) return;

            prog = gl.createProgram();
            gl.attachShader(prog, vs);
            gl.attachShader(prog, fs);
            gl.linkProgram(prog);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
                gl.deleteProgram(prog);
                prog = null;
                return;
            }

            vbo = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const loc = gl.getAttribLocation(prog, 'aPos');
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

            const uNames = [
                'uRes', 'uTime', 'uWarp', 'uCharge', 'uShockwave', 'uGateSpin', 'uReduced',
                'uBright', 'uWarpTunnel', 'uCorePos', 'uGatePos', 'uGateRadius', 'uGateEnergy',
                'uReturnEnergy', 'uReturnPos', 'uFusionPulse', 'uStationAlpha', 'uBgAlpha',
                'uPed0', 'uPed1', 'uPed2', 'uPed3', 'uPedFocus',
                'uPedCol0', 'uPedCol1', 'uPedCol2', 'uPedCol3'
            ];
            u = Object.create(null);
            for (let i = 0; i < uNames.length; i++) u[uNames[i]] = gl.getUniformLocation(prog, uNames[i]);
            webglOk = true;
        }

        function onContextLost(e) {
            e.preventDefault();
            webglOk = false;
        }

        function mount() {
            if (mounted) return;
            tierIdx = _getTierIndex();
            tier = TIER_CFG[tierIdx];

            glCanvas = document.createElement('canvas');
            glCanvas.id = 'zenithGlCanvas';
            glCanvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2;display:block;';
            glCanvas.addEventListener('webglcontextlost', onContextLost, false);

            fxCanvas = document.createElement('canvas');
            fxCanvas.id = 'zenithFxCanvas';
            fxCanvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:3;display:block;';
            ctx = fxCanvas.getContext('2d');

            const gameCanvas = document.getElementById('gameCanvas');
            if (gameCanvas && gameCanvas.parentNode) {
                gameCanvas.after(glCanvas);
                glCanvas.after(fxCanvas);
            } else {
                document.body.appendChild(glCanvas);
                document.body.appendChild(fxCanvas);
            }

            initWebGL();
            mounted = true;
            resize();
            if (!fx && typeof window._createZenithFx === 'function') {
                fx = window._createZenithFx({
                    layout: layout,
                    getGlowSprite: getGlowSprite,
                    spawnParticles: spawnParticles,
                    spawnShockRing: spawnShockRing,
                    getTier: function () { return tierIdx; },
                    isReducedMotion: _isReducedMotion,
                    fxBright: _fxBright
                });
            }
            if (fx) fx.mount(width, height, tierIdx);
        }

        function unmount() {
            if (!mounted) return;
            clearVfx();
            if (fx) fx.unmount();
            if (glCanvas) glCanvas.removeEventListener('webglcontextlost', onContextLost, false);
            if (gl) {
                try {
                    if (vbo) gl.deleteBuffer(vbo);
                    if (prog) gl.deleteProgram(prog);
                    const ext = gl.getExtension('WEBGL_lose_context');
                    if (ext) ext.loseContext();
                } catch (_) {}
            }
            if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.removeChild(glCanvas);
            if (fxCanvas && fxCanvas.parentNode) fxCanvas.parentNode.removeChild(fxCanvas);
            gl = null; prog = null; vbo = null; u = null; webglOk = false;
            glCanvas = null; fxCanvas = null; ctx = null;
            hullCache = null; hullCacheKey = '';
            mounted = false;
        }

        function computeLayout() {
            const w = width || window.innerWidth;
            const h = height || window.innerHeight;
            const portrait = h > w && w <= 620;
            const landscapePhone = w > h && h <= 460;
            layout.mobilePortrait = portrait;
            layout.mobileLandscape = landscapePhone;

            let sc;
            if (portrait) {
                // narrow enough that both station arms stay on screen
                sc = Math.min(w / 650, h / 900) * 0.98;
            } else if (landscapePhone) {
                sc = Math.min(w / 780, h / 430) * 0.92;
            } else {
                sc = Math.min(w / 1080, h / 760) * 1.02;
            }

            layout.scale = sc;
            layout.cx = w * 0.5;
            layout.cy = portrait ? h * 0.44 : (landscapePhone ? h * 0.52 : h * 0.51);
            layout.coreX = layout.cx;
            layout.coreY = layout.cy + 28 * sc;
            layout.gateX = layout.cx;
            layout.gateY = layout.cy - 178 * sc;
            layout.gateRadius = 74 * sc;
            layout.returnX = w * 0.5;
            layout.returnY = h * 0.34;

            const offs = portrait
                ? [[-186, 52], [-138, -68], [138, -68], [186, 52]]
                : [[-214, 46], [-158, -74], [158, -74], [214, 46]];
            for (let i = 0; i < 4; i++) {
                layout.pedestals[i].x = layout.cx + offs[i][0] * sc;
                layout.pedestals[i].y = layout.cy + offs[i][1] * sc;
            }
        }

        // Pre-bake the static multi-tiered violet-indigo & silver horseshoe citadel hull
        function ensureHullCache() {
            const sc = layout.scale;
            const key = Math.round(sc * 100) + ':' + tierIdx;
            if (hullCache && hullCacheKey === key) return hullCache;
            hullCacheKey = key;

            const padW = Math.ceil(720 * sc);
            const padH = Math.ceil(480 * sc);
            const c = document.createElement('canvas');
            c.width = Math.max(64, padW);
            c.height = Math.max(64, padH);
            const g = c.getContext('2d');
            const ox = c.width * 0.5;
            const oy = c.height * 0.52;

            // Subtle inner docking bay astrolabe grid
            g.save();
            g.translate(ox, oy + 28 * sc);
            g.strokeStyle = 'rgba(47, 243, 216, 0.11)';
            g.lineWidth = Math.max(1, sc);
            [112, 158, 206].forEach(function (rad, idx) {
                g.beginPath();
                g.arc(0, 0, rad * sc, Math.PI * 1.05, Math.PI * 1.95);
                g.stroke();
                if (idx === 0) {
                    g.beginPath();
                    g.arc(0, 0, rad * sc, 0.08, Math.PI - 0.08);
                    g.stroke();
                }
            });
            g.strokeStyle = 'rgba(242, 201, 107, 0.12)';
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2;
                g.beginPath();
                g.moveTo(Math.cos(a) * 84 * sc, Math.sin(a) * 84 * sc);
                g.lineTo(Math.cos(a) * 145 * sc, Math.sin(a) * 145 * sc);
                g.stroke();
            }
            g.restore();

            // Symmetrical horseshoe arms (violet-indigo obsidian hull matched to game nebula)
            for (let d = -1; d <= 1; d += 2) {
                g.save();
                g.translate(ox, oy);
                g.scale(d, 1);

                // Understructure stabilizer fins
                g.fillStyle = '#0c0821';
                g.strokeStyle = 'rgba(176, 190, 255, 0.62)';
                g.lineWidth = 1.3 * sc;

                g.beginPath();
                g.moveTo(192 * sc, -148 * sc);
                g.lineTo(256 * sc, -174 * sc);
                g.lineTo(272 * sc, -148 * sc);
                g.lineTo(234 * sc, -108 * sc);
                g.closePath();
                g.fill(); g.stroke();

                g.beginPath();
                g.moveTo(274 * sc, -66 * sc);
                g.lineTo(324 * sc, -44 * sc);
                g.lineTo(314 * sc, 18 * sc);
                g.lineTo(272 * sc, 34 * sc);
                g.closePath();
                g.fill(); g.stroke();

                g.beginPath();
                g.moveTo(244 * sc, 128 * sc);
                g.lineTo(272 * sc, 174 * sc);
                g.lineTo(228 * sc, 198 * sc);
                g.lineTo(188 * sc, 168 * sc);
                g.closePath();
                g.fill(); g.stroke();

                // Main horseshoe hull (celestial indigo-violet steel)
                const hullGrad = g.createLinearGradient(50 * sc, -200 * sc, 290 * sc, 175 * sc);
                hullGrad.addColorStop(0, '#22184a');
                hullGrad.addColorStop(0.35, '#120c2c');
                hullGrad.addColorStop(0.70, '#1a143c');
                hullGrad.addColorStop(1, '#281d54');

                g.beginPath();
                g.moveTo(56 * sc, -188 * sc);
                g.lineTo(136 * sc, -174 * sc);
                g.bezierCurveTo(258 * sc, -140 * sc, 308 * sc, -18 * sc, 268 * sc, 120 * sc);
                g.lineTo(206 * sc, 182 * sc);
                g.lineTo(146 * sc, 156 * sc);
                g.lineTo(188 * sc, 96 * sc);
                g.bezierCurveTo(212 * sc, 2 * sc, 178 * sc, -88 * sc, 102 * sc, -118 * sc);
                g.lineTo(54 * sc, -134 * sc);
                g.closePath();
                g.fillStyle = hullGrad;
                g.fill();
                g.lineWidth = 2.1 * sc;
                g.strokeStyle = 'rgba(208, 214, 248, 0.56)';
                g.stroke();

                // Cel-shaded outer 3D bevel shadow
                g.beginPath();
                g.moveTo(136 * sc, -174 * sc);
                g.bezierCurveTo(258 * sc, -140 * sc, 308 * sc, -18 * sc, 268 * sc, 120 * sc);
                g.lineTo(206 * sc, 182 * sc);
                g.lineTo(192 * sc, 174 * sc);
                g.lineTo(248 * sc, 112 * sc);
                g.bezierCurveTo(286 * sc, -18 * sc, 240 * sc, -128 * sc, 128 * sc, -162 * sc);
                g.closePath();
                g.fillStyle = 'rgba(6, 3, 18, 0.54)';
                g.fill();

                // Brushed lavender-silver inner armor spine
                const spineGrad = g.createLinearGradient(80 * sc, -165 * sc, 240 * sc, 140 * sc);
                spineGrad.addColorStop(0, 'rgba(225, 226, 255, 0.34)');
                spineGrad.addColorStop(0.5, 'rgba(148, 150, 206, 0.16)');
                spineGrad.addColorStop(1, 'rgba(225, 226, 255, 0.28)');
                g.beginPath();
                g.moveTo(114 * sc, -166 * sc);
                g.bezierCurveTo(234 * sc, -130 * sc, 282 * sc, -16 * sc, 246 * sc, 108 * sc);
                g.lineTo(202 * sc, 158 * sc);
                g.lineTo(182 * sc, 148 * sc);
                g.lineTo(222 * sc, 100 * sc);
                g.bezierCurveTo(254 * sc, -12 * sc, 212 * sc, -112 * sc, 104 * sc, -144 * sc);
                g.closePath();
                g.fillStyle = spineGrad;
                g.fill();
                g.strokeStyle = 'rgba(226, 228, 255, 0.26)';
                g.lineWidth = 1.15 * sc;
                g.stroke();

                // armor shading: the side facing the gate and core catches light, the outer edge falls away
                g.save();
                g.beginPath();
                g.moveTo(56 * sc, -188 * sc);
                g.lineTo(136 * sc, -174 * sc);
                g.bezierCurveTo(258 * sc, -140 * sc, 308 * sc, -18 * sc, 268 * sc, 120 * sc);
                g.lineTo(206 * sc, 182 * sc);
                g.lineTo(146 * sc, 156 * sc);
                g.lineTo(188 * sc, 96 * sc);
                g.bezierCurveTo(212 * sc, 2 * sc, 178 * sc, -88 * sc, 102 * sc, -118 * sc);
                g.lineTo(54 * sc, -134 * sc);
                g.closePath();
                g.clip();
                const innerLight = g.createRadialGradient(0, -10 * sc, 70 * sc, 0, -10 * sc, 310 * sc);
                innerLight.addColorStop(0, 'rgba(70, 230, 232, 0.26)');
                innerLight.addColorStop(0.45, 'rgba(120, 110, 238, 0.10)');
                innerLight.addColorStop(1, 'rgba(0, 0, 8, 0.34)');
                g.fillStyle = innerLight;
                g.fillRect(-20 * sc, -230 * sc, 380 * sc, 460 * sc);
                g.restore();

                // thin highlight along the outer edge separates the hull from the starfield
                g.beginPath();
                g.moveTo(136 * sc, -174 * sc);
                g.bezierCurveTo(258 * sc, -140 * sc, 308 * sc, -18 * sc, 268 * sc, 120 * sc);
                g.lineTo(206 * sc, 182 * sc);
                g.strokeStyle = 'rgba(150, 190, 255, 0.55)';
                g.lineWidth = 1.2 * sc;
                g.stroke();

                // Recessed cooling louver hatches (tiers 0..3)
                if (tierIdx <= 3) {
                    const hatches = [
                        [158, -146, 0.52], [232, -62, 1.18], [238, 42, 1.72], [204, 126, 2.18]
                    ];
                    for (let h = 0; h < hatches.length; h++) {
                        g.save();
                        g.translate(hatches[h][0] * sc, hatches[h][1] * sc);
                        g.rotate(hatches[h][2]);
                        g.fillStyle = 'rgba(8, 5, 22, 0.78)';
                        g.strokeStyle = 'rgba(186, 192, 238, 0.26)';
                        g.lineWidth = sc;
                        g.fillRect(-13 * sc, -6 * sc, 26 * sc, 12 * sc);
                        g.strokeRect(-13 * sc, -6 * sc, 26 * sc, 12 * sc);
                        g.strokeStyle = 'rgba(47, 243, 216, 0.25)';
                        for (let v = -8; v <= 8; v += 4) {
                            g.beginPath();
                            g.moveTo(v * sc, -4 * sc);
                            g.lineTo(v * sc, 4 * sc);
                            g.stroke();
                        }
                        g.restore();
                    }
                }

                // Sensor antennae
                g.strokeStyle = 'rgba(196, 202, 240, 0.45)';
                g.lineWidth = 1.1 * sc;
                g.beginPath();
                g.moveTo(314 * sc, -34 * sc); g.lineTo(334 * sc, -42 * sc);
                g.moveTo(318 * sc, -18 * sc); g.lineTo(332 * sc, -22 * sc);
                g.stroke();
                g.fillStyle = '#2ff3d8';
                g.beginPath();
                g.arc(334 * sc, -42 * sc, 1.9 * sc, 0, Math.PI * 2);
                g.fill();

                // Dark mechanical panel seams + catch-edge + twin rivets
                const seams = [
                    [142, -170, 114, -120], [204, -136, 162, -96], [254, -76, 198, -54],
                    [278, -6, 214, -6], [264, 62, 204, 52], [236, 122, 184, 104], [202, 166, 164, 142],
                    [174, -154, 140, -108], [232, -108, 184, -76], [270, -40, 208, -30], [272, 28, 210, 24], [250, 94, 194, 78]
                ];
                for (let s = 0; s < seams.length; s++) {
                    const sm = seams[s];
                    g.strokeStyle = 'rgba(6, 3, 18, 0.85)';
                    g.lineWidth = 2.0 * sc;
                    g.beginPath();
                    g.moveTo(sm[0] * sc, sm[1] * sc);
                    g.lineTo(sm[2] * sc, sm[3] * sc);
                    g.stroke();
                    g.strokeStyle = 'rgba(218, 224, 255, 0.24)';
                    g.lineWidth = 0.9 * sc;
                    g.beginPath();
                    g.moveTo((sm[0] + 1.2) * sc, (sm[1] + 1.2) * sc);
                    g.lineTo((sm[2] + 1.2) * sc, (sm[3] + 1.2) * sc);
                    g.stroke();
                    g.fillStyle = 'rgba(232, 236, 255, 0.5)';
                    g.beginPath();
                    g.arc(_lerp(sm[0], sm[2], 0.28) * sc, _lerp(sm[1], sm[3], 0.28) * sc, 1.2 * sc, 0, Math.PI * 2);
                    g.arc(_lerp(sm[0], sm[2], 0.72) * sc, _lerp(sm[1], sm[3], 0.72) * sc, 1.2 * sc, 0, Math.PI * 2);
                    g.fill();
                }

                // docking cranes reaching into the inner bay
                g.strokeStyle = 'rgba(242, 201, 107, 0.56)';
                g.lineWidth = 1.4 * sc;
                g.beginPath();
                g.moveTo(192 * sc, 12 * sc); g.lineTo(148 * sc, 16 * sc); g.lineTo(192 * sc, 24 * sc);
                g.moveTo(170 * sc, -68 * sc); g.lineTo(126 * sc, -48 * sc); g.lineTo(178 * sc, -56 * sc);
                g.stroke();
                g.fillStyle = '#2ff3d8';
                g.beginPath();
                g.arc(148 * sc, 16 * sc, 2.2 * sc, 0, Math.PI * 2);
                g.arc(126 * sc, -48 * sc, 2.2 * sc, 0, Math.PI * 2);
                g.fill();

                // Gold celestial filigree dashed inlay
                g.beginPath();
                g.moveTo(82 * sc, -140 * sc);
                g.bezierCurveTo(178 * sc, -108 * sc, 224 * sc, -10 * sc, 194 * sc, 104 * sc);
                g.strokeStyle = 'rgba(242, 201, 107, 0.60)';
                g.lineWidth = 1.4 * sc;
                g.setLineDash([9 * sc, 5 * sc]);
                g.stroke();
                g.setLineDash([]);

                // Outer Amethyst/Rose Aether Capacitor Crystal
                g.save();
                g.translate(284 * sc, -18 * sc);
                g.beginPath();
                g.moveTo(0, -24 * sc);
                g.lineTo(14 * sc, -4 * sc);
                g.lineTo(4 * sc, 24 * sc);
                g.lineTo(-10 * sc, 6 * sc);
                g.closePath();
                const capG = g.createLinearGradient(-8 * sc, -24 * sc, 12 * sc, 24 * sc);
                capG.addColorStop(0, '#ff73c6');
                capG.addColorStop(0.5, '#b45aff');
                capG.addColorStop(1, '#4c1480');
                g.fillStyle = capG;
                g.fill();
                g.strokeStyle = 'rgba(255, 232, 163, 0.85)';
                g.lineWidth = 1.3 * sc;
                g.stroke();
                // white pink core line down the crystal
                g.strokeStyle = 'rgba(255, 244, 252, 0.92)';
                g.lineWidth = 1.7 * sc;
                g.beginPath();
                g.moveTo(1 * sc, -16 * sc);
                g.lineTo(2 * sc, 14 * sc);
                g.stroke();
                g.restore();
                // violet bloom around it, drawn additive so it reads as emitted light
                g.save();
                g.globalCompositeOperation = 'lighter';
                const capBloom = g.createRadialGradient(285 * sc, -18 * sc, 0, 285 * sc, -18 * sc, 54 * sc);
                capBloom.addColorStop(0, 'rgba(255, 150, 220, 0.46)');
                capBloom.addColorStop(0.4, 'rgba(180, 90, 255, 0.20)');
                capBloom.addColorStop(1, 'rgba(120, 40, 200, 0)');
                g.fillStyle = capBloom;
                g.beginPath();
                g.arc(285 * sc, -18 * sc, 54 * sc, 0, Math.PI * 2);
                g.fill();
                g.restore();

                g.restore();
            }

            // Bounce light from the gate on the pillars and plates around it, and soft occlusion under each pedestal.
            // source-atop keeps both on the hull itself and off the empty sky.
            g.save();
            g.globalCompositeOperation = 'source-atop';
            const gateWash = g.createRadialGradient(ox, oy - 178 * sc, 8 * sc, ox, oy - 178 * sc, 170 * sc);
            gateWash.addColorStop(0, 'rgba(110, 255, 240, 0.62)');
            gateWash.addColorStop(0.5, 'rgba(60, 200, 232, 0.24)');
            gateWash.addColorStop(1, 'rgba(47, 243, 216, 0)');
            g.fillStyle = gateWash;
            g.fillRect(0, 0, c.width, c.height);
            for (let i = 0; i < 4; i++) {
                const px = ox + (layout.pedestals[i].x - layout.cx) + 3 * sc;
                const py = oy + (layout.pedestals[i].y - layout.cy) + 10 * sc;
                const ao = g.createRadialGradient(px, py, 6 * sc, px, py, 52 * sc);
                ao.addColorStop(0, 'rgba(2, 0, 10, 0.62)');
                ao.addColorStop(1, 'rgba(2, 0, 10, 0)');
                g.fillStyle = ao;
                g.beginPath();
                g.arc(px, py, 52 * sc, 0, Math.PI * 2);
                g.fill();
            }
            g.restore();

            // Central core static metallic outer ring + 8 anchor pads
            g.save();
            g.translate(ox, oy + 28 * sc);
            const cGrad = g.createRadialGradient(0, 0, 10 * sc, 0, 0, 86 * sc);
            cGrad.addColorStop(0, 'rgba(47, 243, 216, 0.28)');
            cGrad.addColorStop(0.54, 'rgba(18, 12, 42, 0.90)');
            cGrad.addColorStop(0.84, 'rgba(28, 20, 62, 0.56)');
            cGrad.addColorStop(1, 'rgba(15, 5, 36, 0)');
            g.fillStyle = cGrad;
            g.beginPath();
            g.arc(0, 0, 86 * sc, 0, Math.PI * 2);
            g.fill();

            g.strokeStyle = 'rgba(206, 212, 246, 0.48)';
            g.lineWidth = 2.5 * sc;
            g.beginPath();
            g.arc(0, 0, 74 * sc, 0, Math.PI * 2);
            g.stroke();

            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
                g.save();
                g.rotate(a);
                g.fillStyle = '#1c1540';
                g.strokeStyle = 'rgba(214, 220, 250, 0.55)';
                g.lineWidth = 1.1 * sc;
                g.fillRect(68 * sc, -5 * sc, 12 * sc, 10 * sc);
                g.strokeRect(68 * sc, -5 * sc, 12 * sc, 10 * sc);
                g.fillStyle = i % 2 === 0 ? '#2ff3d8' : '#f2c96b';
                g.beginPath();
                g.arc(74 * sc, 0, 1.8 * sc, 0, Math.PI * 2);
                g.fill();
                g.restore();
            }
            g.restore();

            hullCache = { canvas: c, ox: ox, oy: oy };
            return hullCache;
        }

        function resize() {
            if (!mounted) return;
            tierIdx = _getTierIndex();
            tier = TIER_CFG[tierIdx];
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, tier.dprCap);

            if (glCanvas) {
                glCanvas.width = Math.max(1, Math.floor(width * dpr));
                glCanvas.height = Math.max(1, Math.floor(height * dpr));
                if (gl) gl.viewport(0, 0, glCanvas.width, glCanvas.height);
            }
            if (fxCanvas) {
                const fxDpr = Math.min(window.devicePixelRatio || 1, tierIdx >= 3 ? 1 : 1.5);
                fxCanvas.width = Math.max(1, Math.floor(width * fxDpr));
                fxCanvas.height = Math.max(1, Math.floor(height * fxDpr));
                fxCanvas._dpr = fxDpr;
            }
            computeLayout();
            if (fx) fx.resize(width, height, tierIdx);
        }

        // Fallback 2D cosmic backdrop if WebGL is unavailable or tier === 4
        function drawFallbackBg(st) {
            if (st.bgAlpha <= 0.01) return;
            ctx.save();
            ctx.globalAlpha = st.bgAlpha;
            const g = ctx.createLinearGradient(0, 0, 0, height);
            g.addColorStop(0, '#0f0524');
            g.addColorStop(0.5, '#160833');
            g.addColorStop(1, '#07051a');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, width, height);

            // Soft violet & aquamarine nebula glow sprites
            const vGlow = getGlowSprite('#b45aff');
            const aGlow = getGlowSprite('#2ff3d8');
            ctx.globalAlpha = st.bgAlpha * 0.22;
            ctx.drawImage(vGlow, width * 0.1, height * 0.05, width * 0.55, height * 0.55);
            ctx.drawImage(aGlow, layout.gateX - layout.gateRadius * 2.2, layout.gateY - layout.gateRadius * 2.2, layout.gateRadius * 4.4, layout.gateRadius * 4.4);
            ctx.restore();
        }

        function drawCrystal(x, y, r, color, accent, t, sigilId) {
            ctx.save();
            ctx.translate(x, y);
            const spin = Math.sin(t * 1.7) * 0.30;

            // Pre-baked glow halo (no shadowBlur!)
            const glow = getGlowSprite(color);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.72 * _fxBright();
            ctx.drawImage(glow, -r * 3.1, -r * 3.1, r * 6.2, r * 6.2);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;

            // Left facet
            ctx.beginPath();
            ctx.moveTo(0, -r * 1.36);
            ctx.lineTo(-r * 0.74, -r * 0.08);
            ctx.lineTo(0, r * 1.18);
            ctx.lineTo(r * spin, -r * 0.08);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();

            // Right illuminated facet
            ctx.beginPath();
            ctx.moveTo(0, -r * 1.36);
            ctx.lineTo(r * 0.74, -r * 0.08);
            ctx.lineTo(0, r * 1.18);
            ctx.lineTo(r * spin, -r * 0.08);
            ctx.closePath();
            ctx.fillStyle = accent;
            ctx.globalAlpha = 0.85;
            ctx.fill();

            // Upper crown bevel
            ctx.beginPath();
            ctx.moveTo(0, -r * 1.36);
            ctx.lineTo(r * 0.36, -r * 0.48);
            ctx.lineTo(r * spin, -r * 0.08);
            ctx.lineTo(-r * 0.36, -r * 0.48);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255,255,255,0.36)';
            ctx.fill();

            ctx.globalAlpha = 1;
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(0, -r * 1.36);
            ctx.lineTo(r * spin, -r * 0.08);
            ctx.lineTo(0, r * 1.18);
            ctx.stroke();

            // white hot core: the dark glyph sits on it instead of on a facet of the same brightness
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.8;
            ctx.drawImage(getGlowSprite('#ffffff'), -r * 1.05, -r * 1.1, r * 2.1, r * 2.1);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;

            // Real zodiac glyph from game's js/sigils/core.js if available
            if (sigilId && typeof _getTintedZodiacGlyph === 'function') {
                const sz = Math.max(14, Math.round(r * 1.05));
                const glyphCanvas = _getTintedZodiacGlyph(sigilId, '#09061a', sz);
                if (glyphCanvas) {
                    ctx.globalAlpha = 0.88;
                    ctx.drawImage(glyphCanvas, -sz * 0.5, -sz * 0.5 - r * 0.06, sz, sz);
                    ctx.globalAlpha = 1;
                }
            }
            ctx.restore();
        }

        function drawRealShip(st, t) {
            const s = st.ship;
            if (s.alpha <= 0.01) return;
            const sc = s.scale;
            const bob = (st.phase === 'port_pick' || st.phase === 'port_crystals') && !_isReducedMotion()
                ? Math.sin(t * 2.4) * 3.2 * sc
                : 0;

            // Slipstream ribbon trail during jump
            if (trailLen > 1) {
                ctx.save();
                ctx.lineCap = 'round';
                for (let i = 1; i < trailLen; i++) {
                    const frac = i / trailLen;
                    ctx.strokeStyle = i % 2 === 0 ? '#2ff3d8' : '#b45aff';
                    ctx.globalAlpha = frac * 0.52 * s.alpha;
                    ctx.lineWidth = (3 + frac * 11) * sc;
                    ctx.beginPath();
                    ctx.moveTo(trailX[i - 1], trailY[i - 1]);
                    ctx.lineTo(trailX[i], trailY[i]);
                    ctx.stroke();
                }
                ctx.restore();
            }

            ctx.save();
            ctx.globalAlpha = s.alpha;
            ctx.translate(s.x + st.shakeX * 0.6, s.y + bob + st.shakeY * 0.6);
            ctx.scale(sc / Math.sqrt(s.stretchY), sc * s.stretchY);

            // Dynamic twin plasma plumes (aquamarine + violet overdrive)
            const flameLen = 16 + s.thruster * 44 + Math.sin(t * 36) * 4;
            for (let side = -1; side <= 1; side += 2) {
                const tx = side * 6;
                ctx.fillStyle = 'rgba(180, 90, 255, 0.45)';
                ctx.beginPath();
                ctx.moveTo(tx - 4.2, 24);
                ctx.lineTo(tx, 24 + flameLen * 1.15);
                ctx.lineTo(tx + 4.2, 24);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = '#2ff3d8';
                ctx.beginPath();
                ctx.moveTo(tx - 2.8, 24);
                ctx.lineTo(tx, 24 + flameLen * 0.85);
                ctx.lineTo(tx + 2.8, 24);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(tx - 1.4, 24);
                ctx.lineTo(tx, 24 + flameLen * 0.42);
                ctx.lineTo(tx + 1.4, 24);
                ctx.closePath();
                ctx.fill();
            }

            // Use the exact real player ship sprite from js/render/player.js!
            const baseSprite = typeof _getPlayerShipBaseSprite === 'function' ? _getPlayerShipBaseSprite() : null;
            if (baseSprite) {
                const padX = typeof _PLAYER_SHIP_PAD_X === 'number' ? _PLAYER_SHIP_PAD_X : 35;
                const padY = typeof _PLAYER_SHIP_PAD_Y === 'number' ? _PLAYER_SHIP_PAD_Y : 35;
                ctx.drawImage(baseSprite, -padX, -padY);
            } else {
                // Fallback vector hull if player.js not ready
                ctx.fillStyle = '#d8e9ff';
                ctx.beginPath();
                ctx.moveTo(0, -28); ctx.lineTo(26, 18); ctx.lineTo(0, 12); ctx.lineTo(-26, 18);
                ctx.closePath(); ctx.fill();
            }

            // Closing golden constellation ring during Sigil Absorption
            if (st.phase === 'port_absorb') {
                const p = _clamp(st.fusionPulse, 0, 1);
                const ringR = 76 - p * 44;
                ctx.strokeStyle = '#f2c96b';
                ctx.globalAlpha = s.alpha * Math.sin(p * Math.PI);
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.arc(0, 0, ringR, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();

        }

        function render(st, dt) {
            if (!mounted || !ctx) return;

            const sc = layout.scale;
            const cx = layout.cx, cy = layout.cy;
            const coreX = layout.coreX, coreY = layout.coreY;
            const gateX = layout.gateX, gateY = layout.gateY;
            const gateR = layout.gateRadius;
            const red = _isReducedMotion();
            const bright = _fxBright();

            // Map station-space point to screen-space with scale/offset/shake
            const sScale = st.stationScale;
            const sOffY = st.stationOffsetY;
            const shX = st.shakeX, shY = st.shakeY;

            const mCoreX = cx + (coreX - cx) * sScale + shX;
            const mCoreY = cy + (coreY - cy) * sScale + sOffY + shY;
            const mGateX = cx + (gateX - cx) * sScale + shX;
            const mGateY = cy + (gateY - cy) * sScale + sOffY + shY;

            for (let i = 0; i < 4; i++) {
                const p = layout.pedestals[i];
                _pedPos[i].x = cx + (p.x - cx) * sScale + shX;
                _pedPos[i].y = cy + (p.y - cy) * sScale + sOffY + shY;
                const opt = st.options[i];
                const col = (opt && opt.color) ? opt.color : '#2ff3d8';
                const rgb = _hexToRgb(col);
                _pedRgb[i][0] = rgb[0] / 255;
                _pedRgb[i][1] = rgb[1] / 255;
                _pedRgb[i][2] = rgb[2] / 255;
            }

            // 1. WebGL Layer
            if (webglOk && gl && prog) {
                const glH = glCanvas.height;
                gl.useProgram(prog);
                gl.uniform2f(u.uRes, glCanvas.width, glH);
                gl.uniform1f(u.uTime, st.time);
                gl.uniform1f(u.uWarp, st.warpAmount);
                gl.uniform1f(u.uCharge, st.gateCharge);
                gl.uniform1f(u.uShockwave, st.shockwave);
                gl.uniform1f(u.uGateSpin, st.gateSpin);
                gl.uniform1f(u.uReduced, red ? 1.0 : 0.0);
                gl.uniform1f(u.uBright, bright);
                gl.uniform1f(u.uWarpTunnel, tier.warpTunnel ? 1.0 : 0.0);
                gl.uniform2f(u.uCorePos, mCoreX * dpr, glH - mCoreY * dpr);
                gl.uniform2f(u.uGatePos, mGateX * dpr, glH - mGateY * dpr);
                gl.uniform1f(u.uGateRadius, gateR * sScale * dpr);
                gl.uniform1f(u.uGateEnergy, st.gateEnergy);
                gl.uniform1f(u.uReturnEnergy, st.returnEnergy);
                gl.uniform2f(u.uReturnPos, layout.returnX * dpr, glH - layout.returnY * dpr);
                gl.uniform1f(u.uFusionPulse, st.fusionPulse);
                gl.uniform1f(u.uStationAlpha, st.stationAlpha);
                gl.uniform1f(u.uBgAlpha, st.bgAlpha);
                for (let i = 0; i < 4; i++) {
                    gl.uniform2f(u['uPed' + i], _pedPos[i].x * dpr, glH - _pedPos[i].y * dpr);
                    gl.uniform3f(u['uPedCol' + i], _pedRgb[i][0], _pedRgb[i][1], _pedRgb[i][2]);
                }
                gl.uniform4f(u.uPedFocus, st.pedFocus[0], st.pedFocus[1], st.pedFocus[2], st.pedFocus[3]);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }

            // 2. Canvas 2D Detail Layer
            const fxDpr = fxCanvas._dpr || 1;
            ctx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
            ctx.clearRect(0, 0, width, height);

            if (!webglOk) drawFallbackBg(st);

            const t = st.time;
            if (fx) fx.drawSpaceBackdrop(ctx, st, dt, width, height);

            // --- Station Back Architecture ---
            if (st.stationAlpha > 0.01) {
                const hc = ensureHullCache();
                ctx.save();
                ctx.globalAlpha = st.stationAlpha;
                ctx.translate(cx + shX, cy + sOffY + shY);
                ctx.scale(sScale, sScale);
                ctx.translate(-cx, -cy);

                if (tierIdx <= 2 && !red) {
                    const count = tierIdx <= 1 ? TRAFFIC.length : 3;
                    ctx.lineCap = 'round';
                    for (let i = 0; i < count; i++) {
                        const tr = TRAFFIC[i];
                        const x = cx + (((tr[0] + tr[2] * t + 600) % 1200 + 1200) % 1200 - 600) * sc;
                        const y = cy + tr[1] * sc;
                        ctx.strokeStyle = tr[4];
                        ctx.globalAlpha = st.stationAlpha * 0.34;
                        ctx.lineWidth = tr[3] * sc;
                        ctx.beginPath();
                        ctx.moveTo(x - tr[2] * 0.6 * sc, y);
                        ctx.lineTo(x, y);
                        ctx.stroke();
                        ctx.fillStyle = '#ffffff';
                        ctx.globalAlpha = st.stationAlpha * 0.75;
                        ctx.fillRect(x - tr[3] * 0.6 * sc, y - tr[3] * 0.6 * sc, tr[3] * 1.2 * sc, tr[3] * 1.2 * sc);
                    }
                    ctx.globalAlpha = st.stationAlpha;
                }

                // Blit pre-baked citadel hull
                ctx.drawImage(hc.canvas, cx - hc.ox, cy - hc.oy);

                if (tierIdx <= 2) {
                    const step = tierIdx <= 1 ? 1 : 2;
                    for (let d = -1; d <= 1; d += 2) {
                        for (let i = 0; i < WINDOW_PTS.length; i += step) {
                            const blink = red ? 0.6 : 0.45 + 0.55 * Math.sin(t * 2.4 + i * 1.7 + (d > 0 ? 1.2 : 0));
                            ctx.fillStyle = i % 3 === 0 ? '#ffe8a3' : '#9dfff2';
                            ctx.globalAlpha = st.stationAlpha * (0.28 + 0.58 * blink);
                            ctx.fillRect(cx + (d * WINDOW_PTS[i][0] - 2.2) * sc, cy + (WINDOW_PTS[i][1] - 1.4) * sc, 4.4 * sc, 2.8 * sc);
                        }
                    }
                    ctx.globalAlpha = st.stationAlpha;
                }

                // Arrival approach lane chevrons
                const arrBoost = st.phase === 'port_approach' ? 1.0 : (st.phase === 'port_jump_out' ? 0.2 : 0.8);
                ctx.globalCompositeOperation = 'lighter';
                for (let i = 0; i < 5; i++) {
                    const cyv = coreY + (112 + i * 31) * sc;
                    const wave = Math.pow(Math.max(0, Math.sin(t * 4.5 + i * 0.85)), 2);
                    const a = st.stationAlpha * (0.16 + 0.7 * wave * arrBoost);
                    ctx.strokeStyle = '#2ff3d8';
                    ctx.globalAlpha = a * 0.4;
                    ctx.lineWidth = 6.5 * sc;
                    ctx.beginPath();
                    ctx.moveTo(cx - 28 * sc, cyv + 10 * sc);
                    ctx.lineTo(cx, cyv - 6 * sc);
                    ctx.lineTo(cx + 28 * sc, cyv + 10 * sc);
                    ctx.stroke();
                    ctx.strokeStyle = wave > 0.5 ? '#d8fffa' : '#2ff3d8';
                    ctx.globalAlpha = a;
                    ctx.lineWidth = 2.3 * sc;
                    ctx.stroke();
                }
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = st.stationAlpha;

                // Soft light shaft from the gate to the core with dust motes drifting down it
                {
                    const shaftA = st.stationAlpha * _clamp(0.15 + 0.2 * st.gateEnergy, 0, 0.42) * _fxBright();
                    const shaft = ctx.createLinearGradient(0, gateY, 0, coreY);
                    shaft.addColorStop(0, 'rgba(150, 255, 244, ' + shaftA + ')');
                    shaft.addColorStop(1, 'rgba(60, 220, 232, 0)');
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.fillStyle = shaft;
                    ctx.beginPath();
                    ctx.moveTo(gateX - 26 * sc, gateY + gateR * 0.6);
                    ctx.lineTo(gateX + 26 * sc, gateY + gateR * 0.6);
                    ctx.lineTo(coreX + 88 * sc, coreY);
                    ctx.lineTo(coreX - 88 * sc, coreY);
                    ctx.closePath();
                    ctx.fill();
                    // thin god rays fanning out of the gate
                    for (let k = 0; k < 5; k++) {
                        const sway = red ? 0 : Math.sin(t * 0.7 + k * 1.9) * 12 * sc;
                        const tx = coreX + (k - 2) * 52 * sc + sway;
                        const ray = ctx.createLinearGradient(0, gateY, 0, coreY + 40 * sc);
                        ray.addColorStop(0, 'rgba(170, 255, 246, ' + (shaftA * 0.9) + ')');
                        ray.addColorStop(1, 'rgba(60, 220, 232, 0)');
                        ctx.fillStyle = ray;
                        ctx.beginPath();
                        ctx.moveTo(gateX + (k - 2) * 7 * sc - 3 * sc, gateY + gateR * 0.7);
                        ctx.lineTo(gateX + (k - 2) * 7 * sc + 3 * sc, gateY + gateR * 0.7);
                        ctx.lineTo(tx + 9 * sc, coreY + 40 * sc);
                        ctx.lineTo(tx - 9 * sc, coreY + 40 * sc);
                        ctx.closePath();
                        ctx.fill();
                    }
                    if (!red) {
                        const moteSprite = getGlowSprite('#bffcf4');
                        for (let k = 0; k < 16; k++) {
                            const prog = (t * 0.2 + k / 16) % 1;
                            const lateral = Math.sin(k * 7.3 + t * 0.6) * 46 * sc * prog;
                            const mx = _lerp(gateX, coreX, prog) + lateral;
                            const my = _lerp(gateY + gateR * 0.7, coreY - 6 * sc, prog);
                            const mr = (3.2 + (k % 3)) * sc;
                            ctx.globalAlpha = st.stationAlpha * Math.sin(prog * Math.PI) * 0.7;
                            ctx.drawImage(moteSprite, mx - mr, my - mr, mr * 2, mr * 2);
                        }
                    }
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.globalAlpha = st.stationAlpha;
                }

                // Wing capacitor crystals pulse and the fin tips carry slow blinking navigation lights
                {
                    const capSprite = getGlowSprite('#ff73c6');
                    const navCyan = getGlowSprite('#7affec');
                    const navRose = getGlowSprite('#ff9bd6');
                    ctx.globalCompositeOperation = 'lighter';
                    for (let d = -1; d <= 1; d += 2) {
                        const capPulse = red ? 0.4 : 0.34 + 0.2 * Math.sin(t * 2.2 + (d > 0 ? 1.4 : 0));
                        ctx.globalAlpha = st.stationAlpha * capPulse * _fxBright();
                        const cr = 40 * sc;
                        ctx.drawImage(capSprite, cx + d * 285 * sc - cr, cy - 18 * sc - cr, cr * 2, cr * 2);
                        const tips = [[256, -174], [324, -44], [272, 174]];
                        for (let k = 0; k < tips.length; k++) {
                            const blink = red ? 0.5 : Math.pow(Math.max(0, Math.sin(t * 2.6 + k * 2.1 + (d > 0 ? 1.1 : 0))), 3);
                            ctx.globalAlpha = st.stationAlpha * (0.12 + 0.88 * blink);
                            const nr = 6.5 * sc;
                            ctx.drawImage(k === 1 ? navRose : navCyan, cx + d * tips[k][0] * sc - nr, cy + tips[k][1] * sc - nr, nr * 2, nr * 2);
                        }
                    }
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.globalAlpha = st.stationAlpha;
                }

                // Animated Aquamarine Conduits + Inner Rim Lights + Dynamic Pedestal Rim Bounce
                for (let d = -1; d <= 1; d += 2) {
                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.scale(d, 1);

                    // Primary glowing conduit
                    const pulse = 0.65 + 0.35 * Math.sin(t * 2.8) + st.gateCharge * 0.5;
                    ctx.strokeStyle = '#2ff3d8';
                    ctx.globalAlpha = st.stationAlpha * _clamp(0.46 + 0.32 * pulse, 0, 1);
                    ctx.lineWidth = (3.8 + st.gateCharge * 2.2) * sc;
                    ctx.beginPath();
                    ctx.moveTo(176 * sc, 148 * sc);
                    ctx.bezierCurveTo(244 * sc, 40 * sc, 214 * sc, -110 * sc, 66 * sc, -156 * sc);
                    ctx.stroke();

                    // Inner concave cyan rim reflection facing the ship
                    ctx.globalAlpha = st.stationAlpha * _clamp(0.45 + 0.16 * Math.sin(t * 2.5) + st.gateCharge * 0.4, 0, 0.95);
                    ctx.lineWidth = 2.2 * sc;
                    ctx.strokeStyle = '#7affec';
                    ctx.beginPath();
                    ctx.moveTo(54 * sc, -134 * sc);
                    ctx.lineTo(102 * sc, -118 * sc);
                    ctx.bezierCurveTo(178 * sc, -88 * sc, 212 * sc, 2 * sc, 188 * sc, 96 * sc);
                    ctx.lineTo(148 * sc, 154 * sc);
                    ctx.stroke();

                    // Traveling energy packets racing toward Jump Gate
                    if (!red && tier.packets > 0) {
                        const pSpd = 0.28 + st.gateCharge * 1.45;
                        const glowA = getGlowSprite('#2ff3d8');
                        ctx.globalAlpha = st.stationAlpha;
                        for (let k = 0; k < tier.packets; k++) {
                            const prog = (t * pSpd + k / tier.packets) % 1;
                            _cubicPt(176 * sc, 148 * sc, 244 * sc, 40 * sc, 214 * sc, -110 * sc, 66 * sc, -156 * sc, prog, _pt);
                            const pr = (8 + st.gateCharge * 6) * sc;
                            ctx.drawImage(glowA, _pt.x - pr, _pt.y - pr, pr * 2, pr * 2);
                            ctx.fillStyle = '#e8fffb';
                            ctx.beginPath();
                            ctx.arc(_pt.x, _pt.y, (2.4 + st.gateCharge * 1.4) * sc, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }

                    // Warm golden rim reflection behind active pedestal on this arm
                    const pIdxA = d === -1 ? 0 : 3;
                    const pIdxB = d === -1 ? 1 : 2;
                    const gGold = getGlowSprite('#f2c96b');
                    if (st.pedFocus[pIdxA] > 0.05) {
                        ctx.globalAlpha = st.stationAlpha * 0.45 * st.pedFocus[pIdxA];
                        ctx.drawImage(gGold, (214 - 72) * sc, (46 - 72) * sc, 144 * sc, 144 * sc);
                    }
                    if (st.pedFocus[pIdxB] > 0.05) {
                        ctx.globalAlpha = st.stationAlpha * 0.45 * st.pedFocus[pIdxB];
                        ctx.drawImage(gGold, (158 - 72) * sc, (-74 - 72) * sc, 144 * sc, 144 * sc);
                    }
                    ctx.restore();
                }

                // Pedestal-to-Core Energy Bridges
                for (let i = 0; i < 4; i++) {
                    const p = layout.pedestals[i];
                    const f = st.pedFocus[i];
                    const opt = st.options[i];
                    const col = (opt && opt.color) ? opt.color : '#2ff3d8';
                    const ctrlX = (p.x + coreX) * 0.5;
                    const ctrlY = (p.y + coreY) * 0.5 + 18 * sc;
                    ctx.strokeStyle = f > 0.15 ? col : '#2ff3d8';
                    ctx.globalAlpha = st.stationAlpha * (0.18 + 0.78 * f);
                    ctx.lineWidth = (1.4 + 2.3 * f) * sc;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.quadraticCurveTo(ctrlX, ctrlY, coreX, coreY);
                    ctx.stroke();

                    if (f > 0.25 && !red) {
                        ctx.fillStyle = '#ffffff';
                        ctx.globalAlpha = st.stationAlpha * f;
                        for (let b = 0; b < 2; b++) {
                            const prog = (t * 0.85 + b * 0.5) % 1;
                            const u1 = 1 - prog;
                            const bx = u1 * u1 * p.x + 2 * u1 * prog * ctrlX + prog * prog * coreX;
                            const by = u1 * u1 * p.y + 2 * u1 * prog * ctrlY + prog * prog * coreY;
                            ctx.beginPath();
                            ctx.arc(bx, by, (2.2 + 1.2 * f) * sc, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }
                }
                ctx.globalAlpha = st.stationAlpha;

                // Central Fusion Core Dynamic Astrolabe, Clamps & Iris
                ctx.save();
                ctx.translate(coreX, coreY);

                // 4 Articulated Magnetic Docking Clamps
                const cOff = _lerp(16, 0, st.clampLock);
                for (let i = 0; i < 4; i++) {
                    ctx.save();
                    ctx.rotate(i * Math.PI * 0.5 + Math.PI * 0.25);
                    const rIn = (46 + cOff) * sc;
                    ctx.fillStyle = '#20184a';
                    ctx.strokeStyle = st.clampLock > 0.8 ? '#2ff3d8' : '#c7cbe8';
                    ctx.lineWidth = 1.3 * sc;
                    ctx.beginPath();
                    ctx.moveTo(rIn, -5 * sc);
                    ctx.lineTo(rIn + 18 * sc, -8 * sc);
                    ctx.lineTo(rIn + 22 * sc, 0);
                    ctx.lineTo(rIn + 18 * sc, 8 * sc);
                    ctx.lineTo(rIn, 5 * sc);
                    ctx.closePath();
                    ctx.fill(); ctx.stroke();
                    ctx.restore();
                }

                // Gold Zodiac Ring
                ctx.save();
                ctx.rotate(t * (red ? 0.04 : 0.16 + st.gateCharge * 0.45));
                ctx.strokeStyle = 'rgba(242, 201, 107, 0.72)';
                ctx.lineWidth = 1.5 * sc;
                ctx.beginPath(); ctx.arc(0, 0, 62 * sc, 0, Math.PI * 2); ctx.stroke();
                for (let i = 0; i < 24; i++) {
                    const a = (i / 24) * Math.PI * 2;
                    const len = (i % 2 === 0 ? 7.5 : 3.5) * sc;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(a) * (62 * sc - len), Math.sin(a) * (62 * sc - len));
                    ctx.lineTo(Math.cos(a) * 62 * sc, Math.sin(a) * 62 * sc);
                    ctx.stroke();
                }
                ctx.restore();

                // Aquamarine Segmented Ring
                ctx.save();
                ctx.rotate(-t * (red ? 0.06 : 0.30 + st.gateCharge * 0.9));
                ctx.strokeStyle = 'rgba(47, 243, 216, 0.82)';
                ctx.lineWidth = 2.3 * sc;
                ctx.setLineDash([18 * sc, 9 * sc]);
                ctx.beginPath(); ctx.arc(0, 0, 47 * sc, 0, Math.PI * 2); ctx.stroke();
                ctx.setLineDash([]);
                ctx.restore();

                // 6-Blade Mechanical Iris
                ctx.save();
                ctx.rotate(t * 0.12);
                const irisR = (20 + st.irisOpen * 16) * sc;
                ctx.strokeStyle = '#2ff3d8';
                ctx.globalAlpha = st.stationAlpha * (0.4 + 0.5 * st.irisOpen);
                ctx.lineWidth = 1.3 * sc;
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.arc(Math.cos(a) * irisR * 0.55, Math.sin(a) * irisR * 0.55, irisR * 0.72, a - 0.5, a + 0.5);
                    ctx.stroke();
                }
                ctx.restore();
                ctx.restore();

                if (fx) fx.drawStationBack(ctx, st, dt);

                // Jump Gate Back-Layer Arch, Sacred Geometry Matrix & Pylons
                ctx.save();
                ctx.translate(gateX, gateY);

                // Launch beam during ready/jump_out
                if (st.phase === 'port_jump_out' || st.gateCharge > 0.05) {
                    const bW = (24 + st.gateCharge * 22) * sc;
                    const bA = _clamp(0.28 + st.gateCharge * 0.55, 0, 0.85);
                    ctx.fillStyle = '#2ff3d8';
                    ctx.globalAlpha = st.stationAlpha * bA * 0.38;
                    ctx.fillRect(-bW, 0, bW * 2, coreY - gateY);
                    ctx.globalAlpha = st.stationAlpha;
                }

                // Crisp Geometric Matrix Rings inside Jump Gate Core
                ctx.save();
                ctx.rotate(-st.gateSpin * 0.62);
                ctx.strokeStyle = '#7affec';
                ctx.globalAlpha = st.stationAlpha * _clamp(0.45 + 0.35 * st.gateEnergy, 0, 0.9);
                ctx.lineWidth = 1.2 * sc;
                ctx.beginPath(); ctx.arc(0, 0, gateR * 0.72, 0, Math.PI * 2); ctx.stroke();
                for (let i = 0; i < 24; i++) {
                    const a = (i / 24) * Math.PI * 2;
                    const len = (i % 2 === 0 ? 7.5 : 3.2) * sc;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(a) * (gateR * 0.72 - len), Math.sin(a) * (gateR * 0.72 - len));
                    ctx.lineTo(Math.cos(a) * gateR * 0.72, Math.sin(a) * gateR * 0.72);
                    ctx.stroke();
                }
                ctx.restore();

                ctx.save();
                ctx.rotate(st.gateSpin * 0.95);
                ctx.strokeStyle = '#f2c96b';
                ctx.globalAlpha = st.stationAlpha * _clamp(0.45 + 0.35 * st.gateEnergy, 0, 0.88);
                ctx.lineWidth = 1.15 * sc;
                for (let tri = 0; tri < 2; tri++) {
                    ctx.beginPath();
                    for (let v = 0; v < 3; v++) {
                        const a = (v / 3) * Math.PI * 2 + (tri * Math.PI / 3);
                        const vx = Math.cos(a) * gateR * 0.56;
                        const vy = Math.sin(a) * gateR * 0.56;
                        if (v === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
                ctx.strokeStyle = '#7affec';
                ctx.lineWidth = 1.25 * sc;
                ctx.beginPath();
                for (let v = 0; v < 8; v++) {
                    const a = (v / 8) * Math.PI * 2;
                    const vx = Math.cos(a) * gateR * 0.34;
                    const vy = Math.sin(a) * gateR * 0.34;
                    if (v === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
                }
                ctx.closePath();
                ctx.stroke();
                ctx.restore();

                // Sharp Starlight Motes Spiraling into Gate Center
                if (!red && tier.gateMotes > 0) {
                    for (let m = 0; m < tier.gateMotes; m++) {
                        const prog = (t * (0.55 + st.gateCharge * 1.4) + m / tier.gateMotes) % 1;
                        const rad = (1 - prog) * gateR * 0.82;
                        const ang = m * 1.9 + st.gateSpin * 1.4 + prog * 3.4;
                        ctx.fillStyle = m % 3 === 0 ? '#ffe8a3' : '#affff5';
                        ctx.globalAlpha = st.stationAlpha * Math.sin(prog * Math.PI) * 0.9;
                        ctx.beginPath();
                        ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, (1.4 + (1 - prog) * 1.3) * sc, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.globalAlpha = st.stationAlpha;
                }

                // Outer Gold Zodiac Ring
                ctx.save();
                ctx.rotate(st.gateSpin * 0.42);
                ctx.strokeStyle = '#f2c96b';
                ctx.globalAlpha = st.stationAlpha * _clamp(0.5 + 0.4 * st.gateEnergy, 0, 1);
                ctx.lineWidth = 1.8 * sc;
                ctx.beginPath(); ctx.arc(0, 0, gateR * 1.15, 0, Math.PI * 2); ctx.stroke();
                for (let i = 0; i < 16; i++) {
                    const a = (i / 16) * Math.PI * 2;
                    ctx.fillStyle = i % 4 === 0 ? '#ff73c6' : '#ffe8a3';
                    ctx.beginPath();
                    ctx.arc(Math.cos(a) * gateR * 1.15, Math.sin(a) * gateR * 1.15, (i % 4 === 0 ? 3.0 : 2.0) * sc, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();

                // Twin Sculpted Pylons + Focus Vanes
                for (let d = -1; d <= 1; d += 2) {
                    ctx.save();
                    ctx.scale(d, 1);
                    ctx.save();
                    ctx.translate(gateR * 1.14, -26 * sc);
                    ctx.rotate(_lerp(-0.42, 0.18, st.gateVaneLock));
                    ctx.fillStyle = '#20184a';
                    ctx.strokeStyle = '#f2c96b';
                    ctx.lineWidth = 1.4 * sc;
                    ctx.beginPath();
                    ctx.moveTo(0, 0); ctx.lineTo(28 * sc, -22 * sc); ctx.lineTo(36 * sc, -8 * sc); ctx.lineTo(10 * sc, 10 * sc);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.restore();

                    ctx.beginPath();
                    ctx.moveTo(gateR * 0.88, -36 * sc);
                    ctx.lineTo(gateR * 1.38, -18 * sc);
                    ctx.lineTo(gateR * 1.30, 38 * sc);
                    ctx.lineTo(gateR * 0.84, 28 * sc);
                    ctx.closePath();
                    ctx.fillStyle = '#181138';
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(218, 224, 255, 0.72)';
                    ctx.lineWidth = 1.8 * sc;
                    ctx.stroke();

                    ctx.fillStyle = '#2ff3d8';
                    ctx.fillRect(gateR * 0.98, -18 * sc, 5.5 * sc, 38 * sc);

                    // the gate lights the inner face of each pylon and the armor next to it
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.strokeStyle = '#9dfff2';
                    ctx.globalAlpha = st.stationAlpha * _clamp(0.55 + 0.45 * st.gateEnergy, 0, 1);
                    ctx.lineWidth = 2.2 * sc;
                    ctx.beginPath();
                    ctx.moveTo(gateR * 0.88, -36 * sc);
                    ctx.lineTo(gateR * 0.84, 28 * sc);
                    ctx.stroke();
                    ctx.globalAlpha = st.stationAlpha * _clamp(0.28 + 0.4 * st.gateEnergy, 0, 0.7) * _fxBright();
                    const pylonGlow = getGlowSprite('#5ff5e4');
                    ctx.drawImage(pylonGlow, gateR * 0.9 - 56 * sc, -4 * sc - 70 * sc, 130 * sc, 140 * sc);
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.globalAlpha = st.stationAlpha;
                    ctx.restore();
                }

                if (fx) fx.drawGateBack(ctx, st, dt);

                ctx.restore(); // end gate

                // 4 Sigil Pedestals + Hexagonal Tags 01..04
                for (let i = 0; i < 4; i++) {
                    const p = layout.pedestals[i];
                    const opt = st.options[i];
                    const f = st.pedFocus[i];
                    const pop = _clamp(st.crystalPop[i], 0, 1);
                    const claimed = st.claimedIndex === i;
                    const col = (opt && opt.color) ? opt.color : '#2ff3d8';
                    const acc = (opt && opt.accent) ? opt.accent : '#ffe8a3';

                    ctx.save();
                    ctx.translate(p.x, p.y);

                    // Octagonal shrine base
                    ctx.beginPath();
                    for (let k = 0; k < 8; k++) {
                        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
                        const px = Math.cos(a) * 34 * sc;
                        const py = Math.sin(a) * 34 * sc * 0.84;
                        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.fillStyle = '#110c2b';
                    ctx.fill();
                    ctx.lineWidth = (1.6 + 1.1 * f) * sc;
                    ctx.strokeStyle = f > 0.3 ? col : 'rgba(196, 202, 240, 0.48)';
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.ellipse(0, 0, 21 * sc, 17 * sc, 0, 0, Math.PI * 2);
                    ctx.strokeStyle = f > 0.3 ? '#f2c96b' : 'rgba(47, 243, 216, 0.38)';
                    ctx.lineWidth = 1.4 * sc;
                    ctx.stroke();

                    // the crystal's light spills across the shrine base and its beveled rim
                    if (opt && !claimed && pop > 0.02) {
                        ctx.save();
                        ctx.globalCompositeOperation = 'lighter';
                        ctx.globalAlpha = _clamp(0.5 + 0.4 * f, 0, 0.95) * _easeOutCubic(pop) * _fxBright();
                        const bounceR = 62 * sc;
                        ctx.drawImage(getGlowSprite(col), -bounceR, -bounceR * 0.8, bounceR * 2, bounceR * 1.6);
                        ctx.restore();
                    }

                    // Rotating gold focus brackets
                    if (f > 0.08 && st.phase === 'port_pick') {
                        const r = (40 + (1 - f) * 6 + Math.sin(t * 4.2) * 2.0) * sc;
                        ctx.save();
                        ctx.rotate(t * (red ? 0.05 : 0.45) * (i % 2 === 0 ? 1 : -1));
                        ctx.strokeStyle = '#f2c96b';
                        ctx.globalAlpha = st.stationAlpha * f;
                        ctx.lineWidth = 2.0 * sc;
                        for (let k = 0; k < 4; k++) {
                            const a = k * Math.PI * 0.5 + Math.PI * 0.25;
                            ctx.beginPath(); ctx.arc(0, 0, r, a - 0.25, a + 0.25); ctx.stroke();
                        }
                        ctx.restore();
                    }

                    // Hovering Faceted Sigil Crystal
                    if (opt && !claimed && pop > 0.02) {
                        const bob = red ? 0 : Math.sin(t * 2.6 + i * 1.4) * 4.5 * sc;
                        const lift = -9 * f * sc;
                        const cryR = (15.5 + 4.0 * f) * sc * _easeOutCubic(pop);
                        drawCrystal(0, -18 * sc + bob + lift, cryR, col, acc, t + i, opt.id);
                    }

                    // Hexagonal Dark Tag Badge 01..04
                    const tagY = 42 * sc, tw = 16.5 * sc, th = 9.5 * sc;
                    ctx.save();
                    ctx.translate(0, tagY);
                    ctx.beginPath();
                    ctx.moveTo(-tw * 0.72, -th); ctx.lineTo(tw * 0.72, -th);
                    ctx.lineTo(tw, 0); ctx.lineTo(tw * 0.72, th);
                    ctx.lineTo(-tw * 0.72, th); ctx.lineTo(-tw, 0);
                    ctx.closePath();
                    ctx.fillStyle = f > 0.4 ? 'rgba(26, 18, 56, 0.96)' : 'rgba(10, 6, 26, 0.92)';
                    ctx.fill();
                    ctx.lineWidth = (1.1 + 0.7 * f) * sc;
                    if (f > 0.4) ctx.strokeStyle = '#f2c96b';
                    else if (opt && pop > 0.5) { const rgb = _hexToRgb(col); ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.72)'; }
                    else ctx.strokeStyle = 'rgba(196, 202, 240, 0.48)';
                    ctx.stroke();
                    ctx.fillStyle = f > 0.4 ? '#ffe8a3' : '#e0e4ff';
                    ctx.font = '700 ' + Math.max(10, Math.round(10.5 * sc)) + 'px Inter, Arial, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('0' + (i + 1), 0, 0.5 * sc);
                    ctx.restore();

                    ctx.restore();
                }

                // Autonomous Hull-Diagnostic Drones (aquamarine/gold scan beams, zero green heal!)
                if (tier.drones > 0 && st.phase !== 'return_gate' && st.phase !== 'jump_home') {
                    const isScan = st.phase === 'port_approach' || st.phase === 'port_crystals' || st.phase === 'port_pick';
                    for (let i = 0; i < tier.drones; i++) {
                        const ang = (i === 0 ? 0.6 : 3.74) + t * (red ? 0.24 : 0.75) * (i === 0 ? 1 : -0.88);
                        const peel = 1 + st.dronePeel * 1.45;
                        const dx = coreX + Math.cos(ang) * (94 + i * 6) * peel * sc;
                        const dy = coreY + Math.sin(ang) * (58 + i * 4) * peel * sc;
                        if (isScan && st.dronePeel < 0.15) {
                            ctx.fillStyle = 'rgba(47, 243, 216, 0.20)';
                            ctx.beginPath();
                            ctx.moveTo(dx, dy);
                            ctx.lineTo(coreX - 11 * sc, coreY - 6 * sc);
                            ctx.lineTo(coreX + 11 * sc, coreY + 8 * sc);
                            ctx.closePath();
                            ctx.fill();
                        }
                        ctx.save();
                        ctx.translate(dx, dy);
                        ctx.rotate(ang + Math.PI * 0.5);
                        ctx.fillStyle = '#e0e6ff';
                        ctx.strokeStyle = '#2ff3d8';
                        ctx.lineWidth = 1.2 * sc;
                        ctx.beginPath();
                        ctx.moveTo(0, -7.5 * sc); ctx.lineTo(6 * sc, 0); ctx.lineTo(0, 7.5 * sc); ctx.lineTo(-6 * sc, 0);
                        ctx.closePath(); ctx.fill(); ctx.stroke();
                        ctx.fillStyle = '#f2c96b';
                        ctx.beginPath(); ctx.arc(0, 0, 2.1 * sc, 0, Math.PI * 2); ctx.fill();
                        ctx.restore();
                    }
                }

                if (fx) fx.drawStationFront(ctx, st, dt);

                ctx.restore(); // end station transform
            }

            if (fx) fx.drawRiftBack(ctx, st, dt);

            // Return Gate Geometric Ring Overlay (mid-run return on battlefield)
            if (st.returnEnergy > 0.01) {
                const r = Math.min(width, height) * 0.17;
                ctx.save();
                ctx.globalAlpha = _clamp(st.returnEnergy, 0, 1);
                ctx.translate(layout.returnX, layout.returnY);
                ctx.rotate(-t * 0.6);
                ctx.strokeStyle = '#f2c96b';
                ctx.lineWidth = 2;
                ctx.setLineDash([14, 9]);
                ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2); ctx.stroke();
                ctx.setLineDash([]);
                for (let i = 0; i < 10; i++) {
                    const a = (i / 10) * Math.PI * 2 + t * 0.35;
                    ctx.fillStyle = i % 2 === 0 ? '#ff73c6' : '#b45aff';
                    ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.24, Math.sin(a) * r * 1.24, 3.2, 0, Math.PI * 2); ctx.fill();
                }
                ctx.restore();
            }

            if (fx) fx.drawReturnGateFx(ctx, st, dt);

            // Real Player Ship
            drawRealShip(st, t);

            // Flying Crystal during Sigil Absorption
            if (st.phase === 'port_absorb' && st.absorbCrystal) {
                const ac = st.absorbCrystal;
                drawCrystal(ac.x, ac.y, 19 * sc * (1 - ac.progress * 0.35), ac.color, ac.accent, t * 3.2, ac.id);
            }

            // Jump Gate Foreground Arch (drawn AFTER ship so ship passes through gate)
            if (st.stationAlpha > 0.01) {
                ctx.save();
                ctx.globalAlpha = st.stationAlpha;
                ctx.translate(cx + shX, cy + sOffY + shY);
                ctx.scale(sScale, sScale);
                ctx.translate(-cx, -cy);
                ctx.translate(gateX, gateY);

                ctx.beginPath();
                ctx.arc(0, 0, gateR * 0.97, Math.PI * 1.04, Math.PI * 1.96);
                ctx.strokeStyle = 'rgba(226, 232, 255, 0.90)';
                ctx.lineWidth = 5.8 * sc;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(0, 0, gateR * 0.97, Math.PI * 1.10, Math.PI * 1.90);
                ctx.strokeStyle = '#2ff3d8';
                ctx.lineWidth = 2.4 * sc;
                ctx.stroke();

                // Zenith Crown Crest
                ctx.fillStyle = '#1a123d';
                ctx.strokeStyle = '#f2c96b';
                ctx.lineWidth = 1.5 * sc;
                ctx.beginPath();
                ctx.moveTo(0, -gateR * 1.24); ctx.lineTo(14 * sc, -gateR * 0.98);
                ctx.lineTo(0, -gateR * 0.84); ctx.lineTo(-14 * sc, -gateR * 0.98);
                ctx.closePath(); ctx.fill(); ctx.stroke();

                ctx.fillStyle = '#ffe8a3';
                ctx.beginPath();
                ctx.moveTo(0, -gateR * 1.15); ctx.lineTo(5 * sc, -gateR * 0.98);
                ctx.lineTo(0, -gateR * 0.90); ctx.lineTo(-5 * sc, -gateR * 0.98);
                ctx.closePath(); ctx.fill();
                ctx.restore();
            }

            if (fx) fx.drawRiftFront(ctx, st, dt);

            // Ambient Drifting Cosmic Dust (matched violet/aqua/gold)
            if (!red && tier.dust > 0) {
                const warpMul = 1 + st.warpAmount * 18;
                const dCount = Math.min(tier.dust, MAX_DUST);
                for (let i = 0; i < dCount; i++) {
                    const d = dust[i];
                    d.x += d.vx * dt;
                    d.y += d.vy * dt * warpMul;
                    if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
                    if (d.x < -0.02) d.x = 1.02;
                    if (d.x > 1.02) d.x = -0.02;
                    const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + d.hue * 20);
                    ctx.globalAlpha = d.alpha * tw * _clamp(st.bgAlpha + st.stationAlpha, 0, 1);
                    ctx.fillStyle = d.hue < 0.45 ? '#7affec' : (d.hue < 0.72 ? '#d8b4fe' : '#ffe8a3');
                    if (st.warpAmount > 0.15) {
                        ctx.fillRect(d.x * width, d.y * height, d.r * 0.9, d.r * (2 + st.warpAmount * 14));
                    } else {
                        ctx.beginPath();
                        ctx.arc(d.x * width, d.y * height, d.r, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                ctx.globalAlpha = 1;
            }

            // Shockwave Rings
            for (let i = 0; i < MAX_RINGS; i++) {
                const sr = rings[i];
                if (!sr.alive) continue;
                sr.age += dt;
                if (sr.age >= sr.dur) { sr.alive = false; continue; }
                const p = sr.age / sr.dur;
                ctx.globalAlpha = (1 - p) * 0.82 * bright;
                ctx.strokeStyle = sr.color;
                ctx.lineWidth = 3.2 * (1 - p) + 1;
                ctx.beginPath();
                ctx.arc(sr.x, sr.y, _easeOutCubic(p) * sr.maxR, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Pooled Particles (using pre-baked glow sprites, zero shadowBlur!)
            const pCap = tier.particles;
            for (let i = 0; i < pCap; i++) {
                const p = particles[i];
                if (!p.alive) continue;
                p.life -= dt;
                if (p.life <= 0) { p.alive = false; continue; }
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.vx *= 0.96;
                p.vy *= 0.96;
                const a = _clamp(p.life / p.maxLife, 0, 1);
                ctx.globalAlpha = a * bright;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }

        return {
            mount: mount,
            unmount: unmount,
            resize: resize,
            render: render,
            layout: layout,
            spawnParticles: spawnParticles,
            spawnShockRing: spawnShockRing,
            pushTrail: pushTrail,
            clearTrail: function () { trailLen = 0; },
            clearVfx: clearVfx,
            isMounted: function () { return mounted; },
            getTier: function () { return tierIdx; }
        };
    }

    window._createZenithScene = createScene;
})();
