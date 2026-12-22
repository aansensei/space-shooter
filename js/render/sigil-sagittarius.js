// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Celestial Archer renderer for the Sagittarius Eight Stars union.
// Reads window._sagUnionView and renders with pre-baked sprites, fixed pools, zero shadowBlur, and zero ctx.filter.

// Teapot asterism layout above the ship during charge and ready phases.
const _SAG_TEAPOT_ARC = [
    [-46, -12], [-30, -34], [-14, -46], [4, -50],
    [22, -44], [38, -32], [48, -14], [14, -26]
];
const _SAG_TEAPOT_EDGES = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6],
    [2, 7], [3, 7], [4, 7], [1, 7], [5, 7]
];

// Constellation skeleton edges connecting the 8 anatomical joint stars on the archer.
const _SAG_SKEL_EDGES = [
    [0, 1], [1, 2], [0, 3], [2, 3],
    [3, 4], [4, 5], [5, 3], [3, 6], [6, 7]
];

// Spirit silk ribbon palette matching reference/spirit-silk.js.
const _SAG_SILK_STRANDS = [
    { src: 0, ox: -6, oy: -25, len: 0.44, w: 3.4, ph: 0.0, ang: 2.60, col: 'rgba(255,255,255,' },
    { src: 0, ox: -8, oy: -22, len: 0.40, w: 2.8, ph: 0.8, ang: 2.74, col: 'rgba(200,255,220,' },
    { src: 0, ox: -9, oy: -18, len: 0.36, w: 2.3, ph: 1.5, ang: 2.88, col: 'rgba(100,255,160,' },
    { src: 1, ox: -11, oy: -11, len: 0.56, w: 3.6, ph: 0.4, ang: 2.46, col: 'rgba(200,255,220,' },
    { src: 1, ox: -12, oy: -7, len: 0.50, w: 3.0, ph: 1.2, ang: 2.60, col: 'rgba(100,255,160,' },
    { src: 1, ox: -12, oy: -2, len: 0.44, w: 2.2, ph: 2.1, ang: 2.75, col: 'rgba(45,255,115,' },
    { src: 2, ox: -34, oy: 15, len: 0.34, w: 2.8, ph: 2.8, ang: 2.32, col: 'rgba(100,255,160,' }
];

const _SAG_AIM_DASH=[7,7],_SAG_EMPTY_DASH=[];
const _SAG_BASE_AIM = -68 * Math.PI / 180;
const _SAG_AIM_MIN = -115 * Math.PI / 180;
const _SAG_AIM_MAX = 0.85;

// The archer stays whole for this long after the hit, then dissolves over the rest of the outro.
const _SAG_HOLD_MS = 400;

const _SAG_FX_CAP = 64;
const _SAG_PT_CAP = 144;
const _SAG_RIFT_CAP = 48;
const _SAG_ARROW_TRAIL_LEN = 7;
const _SAG_TRAIL_SLOTS=96;
const _sagTrailX=new Array(_SAG_TRAIL_SLOTS),_sagTrailY=new Array(_SAG_TRAIL_SLOTS);
let _sagTrailCursor=0;
for(let i=0;i<_SAG_TRAIL_SLOTS;i++){
    _sagTrailX[i]=new Float32Array(_SAG_ARROW_TRAIL_LEN);
    _sagTrailY[i]=new Float32Array(_SAG_ARROW_TRAIL_LEN);
}

// Fast deterministic PRNG for baking nebula stars and spawning motes without garbage.
let _sagRng = 0x51a7f3c9;
function _sagRand() {
    _sagRng ^= _sagRng << 13;
    _sagRng ^= _sagRng >>> 17;
    _sagRng ^= _sagRng << 5;
    return (_sagRng >>> 0) / 4294967296;
}

function _sagGfx() {
    const raw = typeof _gfxLevel !== 'undefined' ? _gfxLevel : (window._gfxLevel || 0);
    return raw < 0 ? 0 : (raw > 4 ? 4 : raw | 0);
}

function _sagReduced() {
    if (typeof _saGfx === 'function' && _saGfx().reduced) return true;
    const o = window._fxOpts;
    return !!(o && o.reducedMotion);
}

function _sagClamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
}

function _sagEaseOutCubic(t) {
    const u = 1 - _sagClamp(t, 0, 1);
    return 1 - u * u * u;
}

function _sagEaseInOutQuad(t) {
    const x = _sagClamp(t, 0, 1);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) * 0.5;
}

// Pre-allocated renderer state and fixed object pools.
const _sagState = {
    time: 0,
    prevPhase: 'off',
    prevVolley: -1,
    prevArrowCount: 0,
    prevFinisher: false,

    anchorX: 0,
    anchorY: 0,
    anchorInit: false,
    velX: 0,
    velY: 0,

    aimAngle: _SAG_BASE_AIM,
    drawPull: 0,
    volleyTimer: 0,
    bowFlash: 0,
    stringVib: 0,
    recoilDist: 0,
    recoilDirX: 0,
    recoilDirY: 0,
    extendFlash: 0,
    ambientTimer: 0,
    outroDustTimer: 0,

    // Cached world positions of the 8 anatomical joint stars.
    jointX: new Float32Array(8),
    jointY: new Float32Array(8),
    // Cached world positions of the 8 charge stars above the ship.
    arcX: new Float32Array(8),
    arcY: new Float32Array(8),
    starFlash: new Float32Array(8),

    // Key bow, arm, and head points in world coordinates.
    fShX: 0, fShY: 0,
    rShX: 0, rShY: 0,
    gripX: 0, gripY: 0,
    nockX: 0, nockY: 0,
    tipUpX: 0, tipUpY: 0,
    tipDnX: 0, tipDnY: 0,
    eye1X: 0, eye1Y: 0,
    eye2X: 0, eye2Y: 0,
    chestX: 0, chestY: 0,
    archerScale: 5,
    // 1 faces right, -1 mirrors the archer toward a mark on the left.
    face: 1,
    archerOn: false,
    ringX: new Float32Array(8),
    ringY: new Float32Array(8),

    // Dimensional rift polyline left behind the finisher arrow.
    riftX: new Float32Array(_SAG_RIFT_CAP),
    riftY: new Float32Array(_SAG_RIFT_CAP),
    riftJit: new Float32Array(_SAG_RIFT_CAP),
    riftCount: 0,
    riftLife: 0,
    riftMax: 600,
    riftLastX: 0,
    riftLastY: 0,

    // Light lance from the bow to the struck foe, so a point blank shot still reads.
    lanceX: 0, lanceY: 0, lanceTX: 0, lanceTY: 0, lanceMs: 0, lanceMax: 280,

    // Finisher hit mega-constellation burst state.
    hitBurstActive: false,
    hitBurstX: 0,
    hitBurstY: 0,
    hitBurstAge: 0,
    hitBurstR: 200,
    hitBurstStarsX: new Float32Array(8),
    hitBurstStarsY: new Float32Array(8),
    hitBurstShattered: false,

    fxPool: [],
    fxCursor: 0,
    ptPool: [],
    ptCursor: 0,

    // Baked sprite cache keyed by canvas dimensions.
    bakeW: 0,
    bakeH: 0,
    bakeScale: 0,
    sprites: null
};

for (let i = 0; i < _SAG_FX_CAP; i++) {
    _sagState.fxPool.push({
        active: false, kind: 0, x: 0, y: 0, tx: 0, ty: 0,
        cx: 0, cy: 0, life: 0, max: 1, index: 0, r0: 0, r1: 0, angle: 0
    });
}
for (let i = 0; i < _SAG_PT_CAP; i++) {
    _sagState.ptPool.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0,
        life: 0, max: 1, size: 3, kind: 0, tx: 0, ty: 0, homing: false
    });
}

// Transient effect kind codes.
const _SAG_K_STAR_FLY = 1;
const _SAG_K_WAVE = 2;
const _SAG_K_SPARK = 3;
const _SAG_K_EXTEND = 4;
const _SAG_K_CROSS = 5;

function _sagAllocFx(kind, x, y, maxLife) {
    const f = _sagState.fxPool[_sagState.fxCursor];
    _sagState.fxCursor = (_sagState.fxCursor + 1) % _SAG_FX_CAP;
    f.active = true;
    f.kind = kind;
    f.x = x; f.y = y;
    f.tx = x; f.ty = y;
    f.cx = x; f.cy = y;
    f.life = maxLife;
    f.max = maxLife > 0 ? maxLife : 1;
    f.index = 0;
    f.r0 = 10; f.r1 = 100;
    f.angle = 0;
    return f;
}

// Particle kinds: 0 gold dust, 1 blue star, 2 mint silk mote, 3 shatter shard.
function _sagSpawnPt(x, y, vx, vy, life, size, kind, homing, tx, ty) {
    const p = _sagState.ptPool[_sagState.ptCursor];
    _sagState.ptCursor = (_sagState.ptCursor + 1) % _SAG_PT_CAP;
    p.active = true;
    p.x = x; p.y = y;
    p.vx = vx; p.vy = vy;
    p.life = life;
    p.max = life > 0 ? life : 1;
    p.size = size;
    p.kind = kind;
    p.homing = !!homing;
    p.tx = tx || 0;
    p.ty = ty || 0;
    return p;
}

// Compute archer display scale from canvas dimensions.
function _sagComputeScale(W, H) {
    const portrait = H > W * 1.15;
    const targetH = H * (portrait ? 0.40 : 0.55);
    // Normalized archer spans ~98 units tall and ~96 units wide.
    const maxHByWidth = (W * 0.94) / 0.96;
    const archerH = Math.min(targetH, maxHByWidth);
    return archerH / 100;
}

// The archer is posed facing right; this mirrors a posed x when it faces left.
function _sagWorldX(x) {
    return _sagState.face < 0 ? _sagState.chestX * 2 - x : x;
}

// 0..1 pull of the great bow, starting once the archer has formed.
function _sagChargeT(ms) {
    return _sagClamp((ms - 400) / (SAG_DRAW_MS - 400), 0, 1);
}

// Create an offscreen canvas during sprite baking only.
function _sagMakeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.ceil(w));
    c.height = Math.max(2, Math.ceil(h));
    return c;
}

// Anatomical silhouette paths in normalized archer units (100 units = full height, origin at chest).

function _sagPathFarLegs(ctx) {
    ctx.beginPath();
    ctx.moveTo(-36,16); ctx.bezierCurveTo(-43,24,-40,31,-35,36);
    ctx.bezierCurveTo(-39,43,-43,49,-45,56); ctx.lineTo(-40,56);
    ctx.bezierCurveTo(-35,48,-30,42,-28,33); ctx.quadraticCurveTo(-27,22,-36,16); ctx.closePath();
    ctx.moveTo(16,13); ctx.bezierCurveTo(27,9,35,0,40,0);
    ctx.bezierCurveTo(44,1,40,12,33,22); ctx.lineTo(29,21);
    ctx.bezierCurveTo(33,14,36,8,37,4); ctx.quadraticCurveTo(29,14,18,20); ctx.closePath();
}

function _sagPathHorse(ctx) {
    ctx.beginPath();
    ctx.moveTo(-7,8); ctx.bezierCurveTo(-18,7,-30,7,-36,14);
    ctx.bezierCurveTo(-40,20,-37,29,-29,32);
    ctx.bezierCurveTo(-27,42,-25,49,-22,57); ctx.lineTo(-17,56);
    ctx.bezierCurveTo(-19,47,-20,39,-19,32);
    ctx.bezierCurveTo(-10,29,2,28,12,23);
    ctx.bezierCurveTo(18,25,24,24,28,20);
    ctx.bezierCurveTo(25,27,21,33,17,38); ctx.lineTo(21,39);
    ctx.bezierCurveTo(27,33,33,25,34,18);
    ctx.bezierCurveTo(34,14,28,13,22,13);
    ctx.bezierCurveTo(18,2,13,4,9,7); ctx.closePath();
}

function _sagPathTorso(ctx) {
    ctx.beginPath();
    ctx.moveTo(-7, 9);
    ctx.bezierCurveTo(-9, 1, -12, -5, -13, -12);
    ctx.bezierCurveTo(-11, -16, -6, -17, -2, -18);
    ctx.bezierCurveTo(3, -18, 9, -17, 13, -13);
    ctx.bezierCurveTo(14, -6, 11, 2, 8, 9);
    ctx.bezierCurveTo(3, 12, -2, 12, -7, 9);
    ctx.closePath();
}

function _sagPathHead(ctx) {
    // Pivots around neck (0, 0) mapping to (-1, -18) in archer units.
    ctx.beginPath();
    ctx.moveTo(-2.5, 2);
    // Swept celestial hair crest flowing behind crown.
    ctx.bezierCurveTo(-6, -2, -12, -5, -14.5, -10);
    ctx.bezierCurveTo(-9.5, -12, -6, -13, -3.5, -15.5);
    // Noble crown curve.
    ctx.bezierCurveTo(1, -16.5, 5.5, -14, 7, -10.5);
    // Three-quarter profile facing right: brow, nose, chin.
    ctx.lineTo(8.8, -7.8);
    ctx.lineTo(7.2, -5.8);
    ctx.bezierCurveTo(7.8, -3.2, 6.2, -1.2, 3.8, -0.2);
    ctx.bezierCurveTo(2.8, 1.5, 2.2, 2.8, 2.0, 3.8);
    ctx.closePath();
}

function _sagPathBowArm(ctx) {
    ctx.beginPath();
    ctx.moveTo(-2,-4.1); ctx.bezierCurveTo(5,-5.2,11,-3.9,16,-2.9);
    ctx.bezierCurveTo(21,-3.4,26,-2.7,28,-2);
    ctx.quadraticCurveTo(29,-4,32,-3.1); ctx.quadraticCurveTo(34,-1,32.7,1.7);
    ctx.quadraticCurveTo(31.6,3.8,28,2.5);
    ctx.bezierCurveTo(23,3.4,20,3.9,16,2.9);
    ctx.bezierCurveTo(9,4.8,4,5,-2,3.6); ctx.quadraticCurveTo(-5.5,0,-2,-4.1);
    ctx.closePath();
}

function _sagPathDrawArm(ctx) {
    // Oriented in aim-aligned space from draw hand (0, 0) back to bent elbow (-16, -9) and rear shoulder (-4, -14).
    ctx.beginPath();
    ctx.moveTo(1.5, 2.2);
    // Forearm sweeping back to bent draw elbow behind the shoulder.
    ctx.bezierCurveTo(-5, 1, -12, -1, -17, -6);
    ctx.bezierCurveTo(-19.5, -8.5, -18.5, -12, -15, -12.5);
    // Upper arm connecting elbow into rear shoulder.
    ctx.bezierCurveTo(-10, -13.5, -6, -14, -2, -13);
    ctx.bezierCurveTo(0, -12, 0, -9, -2.5, -8.2);
    ctx.bezierCurveTo(-6, -8, -9.5, -7.8, -11, -7.2);
    ctx.bezierCurveTo(-7, -4.2, -2, -2.2, 2, -1.4);
    ctx.bezierCurveTo(3.5, -0.5, 3.2, 1.8, 1.5, 2.2);
    ctx.closePath();
}

// Fill a silhouette with layered nebula clouds, internal starfield, and dual amber-gold rim light.
function _sagPaintNebulaPart(ctx, pathFn, bounds, scale, rimOnly) {
    const far = pathFn === _sagPathFarLegs;
    const bw = bounds.x1-bounds.x0, bh = bounds.y1-bounds.y0;
    ctx.save();
    if (!rimOnly) {
        ctx.save(); pathFn(ctx); ctx.clip();
        const base = ctx.createLinearGradient(bounds.x0,bounds.y0,bounds.x1,bounds.y1);
        base.addColorStop(0,'#28476f'); base.addColorStop(0.28,'#456292');
        base.addColorStop(0.55,'#33245e'); base.addColorStop(0.86,'#14374a'); base.addColorStop(1,'#111a35');
        ctx.globalAlpha = far ? 0.38 : 0.78;
        ctx.fillStyle=base; ctx.fillRect(bounds.x0,bounds.y0,bw,bh);
        const tones=[
            ['rgba(126,158,255,0.65)','rgba(126,158,255,0)'],
            ['rgba(44,215,190,0.55)','rgba(44,215,190,0)'],
            ['rgba(156,90,220,0.65)','rgba(156,90,220,0)'],
            ['rgba(5,13,43,0.72)','rgba(5,13,43,0)'],
            ['rgba(255,204,138,0.45)','rgba(255,204,138,0)']
        ];
        ctx.globalAlpha=far?0.32:0.88;
        for(let i=0;i<15;i++){
            const x=bounds.x0+_sagRand()*bw, y=bounds.y0+_sagRand()*bh;
            const r=Math.max(bw,bh)*(0.12+_sagRand()*0.28);
            const cloud=ctx.createRadialGradient(x,y,0,x,y,r);
            cloud.addColorStop(0,tones[i%tones.length][0]); cloud.addColorStop(1,tones[i%tones.length][1]);
            ctx.fillStyle=cloud; ctx.fillRect(x-r,y-r,2*r,2*r);
        }
        // A directional ridge and a dark underside give the limbs volume.
        const shade=ctx.createLinearGradient(bounds.x0,bounds.y0,bounds.x0+bw*0.22,bounds.y1);
        shade.addColorStop(0,'rgba(226,246,255,0.55)'); shade.addColorStop(0.24,'rgba(130,225,228,0.16)');
        shade.addColorStop(0.56,'rgba(40,22,79,0)'); shade.addColorStop(1,'rgba(2,8,26,0.78)');
        ctx.fillStyle=shade; ctx.fillRect(bounds.x0,bounds.y0,bw,bh);
        if(!far){
            const sculpt=(x,y,r,light,dark)=>{
                const glow=ctx.createRadialGradient(x,y,0,x,y,r);
                glow.addColorStop(0,light);glow.addColorStop(.56,dark);glow.addColorStop(1,'rgba(29,44,80,0)');
                ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r);
            };
            if(pathFn===_sagPathHorse){
                sculpt(-27,17,12,'rgba(189,248,237,.55)','rgba(74,169,190,.20)');
                sculpt(14,13,11,'rgba(177,218,255,.56)','rgba(73,139,204,.23)');
                sculpt(-5,26,16,'rgba(6,13,45,.65)','rgba(24,28,70,.33)');
            }else if(pathFn===_sagPathTorso){
                sculpt(-7,-10,8,'rgba(191,232,251,.60)','rgba(100,112,210,.22)');
                sculpt(8,-10,8,'rgba(209,243,241,.55)','rgba(77,160,189,.20)');
                sculpt(0,5,8,'rgba(17,23,63,.68)','rgba(41,39,87,.30)');
            }else if(pathFn===_sagPathHead){
                sculpt(3,-9,7,'rgba(255,230,174,.72)','rgba(136,173,206,.20)');
                sculpt(-5,-9,7,'rgba(120,129,235,.60)','rgba(48,80,169,.24)');
            }else if(pathFn===_sagPathBowArm||pathFn===_sagPathDrawArm){
                sculpt(pathFn===_sagPathBowArm?30:0,0,4.7,'rgba(255,230,175,.79)','rgba(189,218,228,.30)');
            }
        }
        ctx.globalAlpha=far?0.25:0.67;
        for(let i=0,n=Math.max(12,Math.floor(bw*bh*0.085));i<n;i++){
            const x=bounds.x0+_sagRand()*bw,y=bounds.y0+_sagRand()*bh,r=0.10+_sagRand()*0.42;
            ctx.fillStyle=i%5===0?'#ffe4ae':'#c2eaff';
            ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
        }
        ctx.globalAlpha=far?0.25:0.78;
        ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='rgba(190,243,250,0.68)';ctx.lineWidth=0.68;
        ctx.beginPath();
        if(pathFn===_sagPathHorse){
            ctx.moveTo(-35,17);ctx.bezierCurveTo(-26,8,-14,12,-7,20);
            ctx.moveTo(-31,26);ctx.quadraticCurveTo(-22,17,-19,32);
            ctx.moveTo(-18,29);ctx.bezierCurveTo(-3,25,9,21,14,12);
            ctx.moveTo(13,16);ctx.quadraticCurveTo(21,11,29,18);
            ctx.moveTo(-25,41);ctx.lineTo(-20,53);ctx.moveTo(28,25);ctx.lineTo(20,35);
        }else if(pathFn===_sagPathTorso){
            ctx.moveTo(-12,-12);ctx.quadraticCurveTo(-5,-15,0,-9);ctx.quadraticCurveTo(6,-16,12,-12);
            ctx.moveTo(0,-10);ctx.bezierCurveTo(-2,-3,2,3,0,10);
            ctx.moveTo(-7,-6);ctx.quadraticCurveTo(-2,-3,-1,-2);ctx.moveTo(2,-2);ctx.quadraticCurveTo(7,-4,10,-7);
            ctx.moveTo(-5,2);ctx.quadraticCurveTo(0,5,6,2);ctx.moveTo(-5,6);ctx.quadraticCurveTo(0,8,5,6);
        }else if(pathFn===_sagPathHead){
            ctx.moveTo(-11,-10);ctx.bezierCurveTo(-4,-10,-6,-15,1,-14);
            ctx.moveTo(-5,-8);ctx.quadraticCurveTo(-1,-12,5,-10);
            ctx.moveTo(5,-7);ctx.lineTo(7,-6.5);ctx.moveTo(3,-3);ctx.lineTo(6,-4.2);
            ctx.moveTo(-2,-4);ctx.quadraticCurveTo(1,-1,2,-0.5);
        }else if(pathFn===_sagPathBowArm){
            ctx.moveTo(0,-2);ctx.bezierCurveTo(9,-3,11,0,16,-1);ctx.quadraticCurveTo(23,-2,28,0);
            ctx.moveTo(29,-2);ctx.lineTo(29,2);ctx.moveTo(31,-2);ctx.lineTo(31,2);
        }else if(pathFn===_sagPathDrawArm){
            ctx.moveTo(-15,-10);ctx.quadraticCurveTo(-11,-6,-2,-1);
            ctx.moveTo(-15,-11);ctx.quadraticCurveTo(-8,-13,-3,-11);
            ctx.moveTo(-1,-1);ctx.lineTo(-2,1.5);ctx.moveTo(1,-1);ctx.lineTo(0,2);
        }
        ctx.stroke();ctx.restore();
    }
    ctx.lineJoin='round';ctx.lineCap='round';pathFn(ctx);
    ctx.strokeStyle=far?'rgba(117,190,237,0.10)':'rgba(106,189,238,0.14)';ctx.lineWidth=10/scale;ctx.stroke();
    ctx.strokeStyle=far?'rgba(145,201,231,0.30)':'rgba(180,234,227,0.40)';ctx.lineWidth=3.5/scale;ctx.stroke();
    ctx.strokeStyle=far?'rgba(169,208,232,0.46)':'rgba(239,226,181,0.85)';ctx.lineWidth=1.25/scale;ctx.stroke();
    ctx.restore();
}

function _sagPaintBow(ctx, scale) {
    ctx.save(); ctx.lineJoin='round';ctx.lineCap='round';
    const metal=ctx.createLinearGradient(-18,0,8,0);
    metal.addColorStop(0,'#8c744b');metal.addColorStop(.35,'#ffe4a6');metal.addColorStop(.58,'#f6ffff');
    metal.addColorStop(.79,'#85d8d6');metal.addColorStop(1,'#4c739a');
    for(let side=-1;side<=1;side+=2){
        ctx.save();ctx.scale(1,side);ctx.beginPath();ctx.moveTo(-1,0);
        ctx.bezierCurveTo(4,10,2,20,-9,29);ctx.bezierCurveTo(-17,36,-18,37,-14,40);
        ctx.bezierCurveTo(-14,35,-10,34,-6,29);ctx.bezierCurveTo(6,19,7,9,2,0);ctx.closePath();
        ctx.fillStyle=metal;ctx.fill();ctx.strokeStyle='rgba(93,224,222,0.30)';ctx.lineWidth=8/scale;ctx.stroke();
        ctx.strokeStyle='#ffe9b0';ctx.lineWidth=1.4/scale;ctx.stroke();
        ctx.beginPath();ctx.moveTo(2,4);ctx.bezierCurveTo(4,15,-1,23,-10,31);
        ctx.strokeStyle='#fff';ctx.lineWidth=.9/scale;ctx.stroke();
        ctx.fillStyle='#ffedb7';ctx.beginPath();ctx.moveTo(4,17);ctx.lineTo(0,21);ctx.lineTo(-2,16);ctx.lineTo(1,12);ctx.closePath();ctx.fill();
        const g=ctx.createRadialGradient(-15,38,0,-15,38,5.2);
        g.addColorStop(0,'#fff8d8');g.addColorStop(.4,'rgba(255,210,115,.65)');g.addColorStop(1,'rgba(255,210,115,0)');
        ctx.fillStyle=g;ctx.fillRect(-21,32,12,12);ctx.restore();
    }
    ctx.fillStyle='#ac7b43';ctx.fillRect(-2.5,-4.2,5,8.4);
    ctx.fillStyle='#fff6dc';ctx.beginPath();ctx.moveTo(5.2,0);ctx.lineTo(0,-3.6);ctx.lineTo(-3,0);ctx.lineTo(0,3.6);ctx.closePath();ctx.fill();
    ctx.restore();
}

function _sagBakePart(pathFn, bounds, displayScale, bakeRatio, rimOnly) {
    const pad = 16 / displayScale;
    const minX = bounds.x0 - pad;
    const minY = bounds.y0 - pad;
    const wUnits = (bounds.x1 - bounds.x0) + pad * 2;
    const hUnits = (bounds.y1 - bounds.y0) + pad * 2;
    const pxScale = displayScale * bakeRatio;
    const c = _sagMakeCanvas(wUnits * pxScale, hUnits * pxScale);
    const g = c.getContext('2d');
    g.save();
    g.scale(pxScale, pxScale);
    g.translate(-minX, -minY);
    _sagPaintNebulaPart(g, pathFn, bounds, displayScale, rimOnly);
    g.restore();
    return {
        canvas: c,
        ox: minX * displayScale,
        oy: minY * displayScale,
        dw: wUnits * displayScale,
        dh: hUnits * displayScale
    };
}

// Bake the recurve bow sprite.
function _sagBakeBow(displayScale, bakeRatio) {
    const minX = -24, maxX = 14, minY = -46, maxY = 46;
    const wU = maxX - minX, hU = maxY - minY;
    const pxScale = displayScale * bakeRatio;
    const c = _sagMakeCanvas(wU * pxScale, hU * pxScale);
    const g = c.getContext('2d');
    g.save();
    g.scale(pxScale, pxScale);
    g.translate(-minX, -minY);
    _sagPaintBow(g, displayScale);
    g.restore();
    return {
        canvas: c,
        ox: minX * displayScale,
        oy: minY * displayScale,
        dw: wU * displayScale,
        dh: hU * displayScale
    };
}

// Bake articulated parts progressively during the gather.

function _sagBakeArcherPart(spr, i, sc) {
    const ratio=0.84;
    if(i===0)spr.farLegs=_sagBakePart(_sagPathFarLegs,{x0:-48,y0:-3,x1:44,y1:58},sc,ratio,false);
    if(i===1)spr.horse=_sagBakePart(_sagPathHorse,{x0:-48,y0:-3,x1:44,y1:58},sc,ratio,false);
    if(i===2)spr.torso=_sagBakePart(_sagPathTorso,{x0:-15,y0:-20,x1:16,y1:14},sc,ratio,false);
    if(i===3)spr.head=_sagBakePart(_sagPathHead,{x0:-16,y0:-18,x1:11,y1:6},sc,ratio,false);
    if(i===4)spr.bowArm=_sagBakePart(_sagPathBowArm,{x0:-6,y0:-6,x1:34,y1:6},sc,ratio,false);
    if(i===5)spr.drawArm=_sagBakePart(_sagPathDrawArm,{x0:-21,y0:-16,x1:5,y1:4},sc,ratio,false);
    if(i===6)spr.bow=_sagBakeBow(sc,ratio);
}

function _sagBakeSprites(W,H) {
    const displayScale=_sagComputeScale(W,H);
    _sagRng=0x51a7f3c9;
    // Pre-baked vertical darkening gradient strip for intro/active backdrop (max rgba(4,6,30,0.45)).
    const dimStrip = _sagMakeCanvas(4, 128);
    const gd = dimStrip.getContext('2d');
    const gDim = gd.createLinearGradient(0, 128, 0, 0);
    gDim.addColorStop(0, 'rgba(4, 6, 30, 0.45)');
    gDim.addColorStop(0.65, 'rgba(4, 6, 30, 0.34)');
    gDim.addColorStop(1, 'rgba(4, 6, 30, 0.14)');
    gd.fillStyle = gDim;
    gd.fillRect(0, 0, 4, 128);

    // Pre-baked 4-point celestial star sprite (gold-white).
    const starGold = _sagMakeCanvas(64, 64);
    {
        const g = starGold.getContext('2d');
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
        gr.addColorStop(0, 'rgba(255, 246, 220, 0.95)');
        gr.addColorStop(0.25, 'rgba(255, 200, 87, 0.60)');
        gr.addColorStop(0.65, 'rgba(255, 200, 87, 0.14)');
        gr.addColorStop(1, 'rgba(255, 200, 87, 0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        g.fillStyle = '#fff6dc';
        g.beginPath();
        g.moveTo(32, 4); g.lineTo(35.5, 28.5); g.lineTo(60, 32); g.lineTo(35.5, 35.5);
        g.lineTo(32, 60); g.lineTo(28.5, 35.5); g.lineTo(4, 32); g.lineTo(28.5, 28.5);
        g.closePath();
        g.fill();
    }

    // Pre-baked radial glow discs (gold, blue, mint).
    function makeGlow(r0, r1, r2) {
        const c = _sagMakeCanvas(64, 64);
        const g = c.getContext('2d');
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 31);
        gr.addColorStop(0, r0);
        gr.addColorStop(0.42, r1);
        gr.addColorStop(1, r2);
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        return c;
    }
    const glowGold = makeGlow('rgba(255,246,220,0.92)', 'rgba(255,200,87,0.36)', 'rgba(255,200,87,0)');
    const glowBlue = makeGlow('rgba(255,255,255,0.88)', 'rgba(143,211,255,0.35)', 'rgba(143,211,255,0)');
    const glowMint = makeGlow('rgba(200,255,220,0.85)', 'rgba(100,255,160,0.30)', 'rgba(45,255,115,0)');

    // Upgraded autoshot crescent blade sprite (strictly 1 drawImage per blade, pointing +X).
    const crescent = _sagMakeCanvas(48, 56);
    {
        const g = crescent.getContext('2d');
        g.translate(24, 28);
        const fade=g.createLinearGradient(-22,0,18,0);
        fade.addColorStop(0,'rgba(92,204,232,0)');fade.addColorStop(.48,'rgba(92,204,232,.32)');fade.addColorStop(1,'rgba(179,252,234,.72)');
        g.fillStyle=fade;
        g.beginPath();
        g.moveTo(16, 0);
        g.quadraticCurveTo(6, -18, -14, -22);
        g.quadraticCurveTo(4, -9, 3, 0);
        g.quadraticCurveTo(4, 9, -14, 22);
        g.quadraticCurveTo(6, 18, 16, 0);
        g.closePath();
        g.fill();
        const gc = g.createLinearGradient(-12, 0, 15, 0);
        gc.addColorStop(0, 'rgba(100, 255, 160, 0.55)');
        gc.addColorStop(0.55, 'rgba(255, 200, 87, 0.92)');
        gc.addColorStop(1, 'rgba(255, 246, 220, 1.0)');
        g.fillStyle = gc;
        g.beginPath();
        g.moveTo(14, 0);
        g.quadraticCurveTo(5, -14, -11, -18);
        g.quadraticCurveTo(5, -6, 5, 0);
        g.quadraticCurveTo(5, 6, -11, 18);
        g.quadraticCurveTo(5, 14, 14, 0);
        g.closePath();
        g.fill();
        g.strokeStyle='rgba(164,244,237,.55)';g.lineWidth=1;
        g.beginPath();g.moveTo(-20,-23);g.quadraticCurveTo(0,-21,8,-8);g.moveTo(-20,23);g.quadraticCurveTo(0,21,8,8);g.stroke();
        g.strokeStyle = '#fff6dc';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(-7, -14);
        g.quadraticCurveTo(6, -8, 13.5, 0);
        g.quadraticCurveTo(6, 8, -7, 14);
        g.stroke();
    }

    // Sleek star arrow head sprite (oriented along +X).
    const arrowHead = _sagMakeCanvas(48, 28);
    {
        const g = arrowHead.getContext('2d');
        g.translate(26, 14);
        const ga = g.createLinearGradient(-22, 0, 18, 0);
        ga.addColorStop(0, 'rgba(143, 211, 255, 0)');
        ga.addColorStop(0.45, 'rgba(255, 200, 87, 0.85)');
        ga.addColorStop(1, 'rgba(255, 246, 220, 1)');
        g.fillStyle = ga;
        g.beginPath();
        g.moveTo(18, 0);
        g.lineTo(-4, -8);
        g.lineTo(1, -2.2);
        g.lineTo(-22, 0);
        g.lineTo(1, 2.2);
        g.lineTo(-4, 8);
        g.closePath();
        g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(16, 0);
        g.lineTo(2, -2.4);
        g.lineTo(-8, 0);
        g.lineTo(2, 2.4);
        g.closePath();
        g.fill();
    }


    const wing=_sagMakeCanvas(168,144);
    {
        const g=wing.getContext('2d');g.translate(8,78);
        const fill=g.createLinearGradient(4,0,150,-40);
        fill.addColorStop(0,'rgba(255,245,181,.84)');fill.addColorStop(.28,'rgba(138,247,217,.73)');
        fill.addColorStop(.69,'rgba(38,170,186,.38)');fill.addColorStop(1,'rgba(96,237,241,0)');
        for(let i=0;i<4;i++){
            const reach=140-i*22, endY=-34+i*30;
            g.beginPath();g.moveTo(11,4+i*6);
            g.bezierCurveTo(reach*.35,-53+i*19,reach*.7,endY-23,reach,endY);
            g.bezierCurveTo(reach*.74,endY-7,reach*.50,endY+8,11,14+i*6);
            g.quadraticCurveTo(21,12+i*4,11,4+i*6);g.fillStyle=fill;g.fill();
            g.strokeStyle='rgba(115,255,215,.25)';g.lineWidth=5-i*.7;g.stroke();
            g.strokeStyle=i===0?'rgba(241,255,238,.94)':'rgba(177,253,222,.82)';g.lineWidth=1.7-i*.2;
            g.beginPath();g.moveTo(12,7+i*6);g.bezierCurveTo(reach*.35,-48+i*19,reach*.7,endY-20,reach,endY);g.stroke();
            for(let j=1;j<=3;j++){
                const u=j/5,x=reach*u,y=endY*u-25*Math.sin(u*Math.PI)+i*5;
                g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+14,y+13,x+27,y+9);
                g.strokeStyle='rgba(216,255,227,.36)';g.lineWidth=.85;g.stroke();
            }
        }
    }
    const lance=_sagMakeCanvas(256,60);
    {
        const g=lance.getContext('2d');g.translate(0,30);
        const energy=g.createLinearGradient(0,0,252,0);
        energy.addColorStop(0,'rgba(82,223,219,0)');energy.addColorStop(.24,'rgba(65,182,207,.32)');
        energy.addColorStop(.68,'rgba(157,247,220,.68)');energy.addColorStop(.90,'rgba(255,218,136,.93)');energy.addColorStop(1,'rgba(255,255,230,.96)');
        g.fillStyle=energy;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(85,-10,175,-19,224,-11);
        g.lineTo(252,0);g.lineTo(224,11);g.bezierCurveTo(175,19,85,10,0,0);g.closePath();g.fill();
        g.fillStyle='rgba(255,249,215,.88)';g.beginPath();g.moveTo(16,0);
        g.quadraticCurveTo(173,-4,224,-4);g.lineTo(252,0);g.lineTo(224,4);g.quadraticCurveTo(173,4,16,0);g.fill();
        g.strokeStyle='rgba(220,255,247,.80)';g.lineWidth=1.5;
        for(let i=-1;i<=1;i+=2){g.beginPath();g.moveTo(3,0);g.bezierCurveTo(92,i*27,173,i*5,224,i*10);g.lineTo(252,0);g.stroke();}
        const tip=g.createLinearGradient(211,0,252,0);
        tip.addColorStop(0,'rgba(255,191,90,.70)');tip.addColorStop(1,'#fff');g.fillStyle=tip;
        g.beginPath();g.moveTo(252,0);g.lineTo(214,-18);g.lineTo(228,0);g.lineTo(214,18);g.closePath();g.fill();
    }
    const nova=_sagMakeCanvas(192,192);
    {
        const g=nova.getContext('2d'),gr=g.createRadialGradient(96,96,0,96,96,95);
        gr.addColorStop(0,'rgba(255,252,222,.75)');gr.addColorStop(.12,'rgba(255,203,105,.48)');
        gr.addColorStop(.33,'rgba(113,227,211,.19)');gr.addColorStop(.65,'rgba(100,137,232,.09)');gr.addColorStop(1,'rgba(100,137,232,0)');
        g.fillStyle=gr;g.fillRect(0,0,192,192);g.translate(96,96);
        g.fillStyle='rgba(255,247,207,.74)';
        for(let i=0;i<8;i++){g.rotate(Math.PI/4);g.beginPath();g.moveTo(-3,0);g.quadraticCurveTo(-2,-23,0,-82);g.quadraticCurveTo(2,-23,3,0);g.closePath();g.fill();}
    }

    _sagState.bakeW = W;
    _sagState.bakeH = H;
    _sagState.bakeScale = displayScale;
    _sagState.sprites = {
        archerParts: 0,
        wing: wing,
        lance: lance,
        nova: nova,
        dimStrip: dimStrip,
        starGold: starGold,
        glowGold: glowGold,
        glowBlue: glowBlue,
        glowMint: glowMint,
        crescent: crescent,
        arrowHead: arrowHead
    };
}

function _sagEnsureBake(ctx) {
    const W = (ctx && ctx.canvas) ? ctx.canvas.width : 960;
    const H = (ctx && ctx.canvas) ? ctx.canvas.height : 640;
    if (!_sagState.sprites || _sagState.bakeW !== W || _sagState.bakeH !== H) {
        _sagBakeSprites(W, H);
    }
    return _sagState.sprites;
}

// Compute current screen positions of the archer chest, joints, bow tips, nock, and eyes.
function _sagComputePose(view, W, H) {
    const s = _sagState;
    const sc = _sagComputeScale(W, H);
    s.archerScale = sc;

    const px = view && view.player ? view.player.x : W * 0.5;
    const py = view && view.player ? view.player.y : H * 0.74;
    if (!s.anchorInit) {
        s.anchorX = px;
        s.anchorY = py;
        s.anchorInit = true;
    }

    const reduced = _sagReduced();
    const breathe = reduced ? 0 : Math.sin(s.time * 0.0024) * 3.5;

    const chestOffsetY = H * (H > W * 1.15 ? 0.23 : 0.26);
    const rx = s.recoilDist * s.recoilDirX;
    const ry = s.recoilDist * s.recoilDirY;

    const cx = _sagClamp(s.anchorX, W * 0.24, W * 0.76) + rx;
    const cy = s.anchorY - chestOffsetY + breathe + ry;
    s.chestX = cx;
    s.chestY = cy;

    let leanAngle = 0;
    if (view && view.phase === 'finisher' && !view.finisher && !reduced) {
        leanAngle = -0.14 * _sagEaseOutCubic(_sagChargeT(view.phaseMs));
    }

    const aim = s.aimAngle;
    const cosA = Math.cos(aim), sinA = Math.sin(aim);
    const perpX = -sinA, perpY = cosA;
    const lc = Math.cos(leanAngle), ls = Math.sin(leanAngle);

    // Front and rear shoulders in world coordinates.
    const fShX = cx + (10 * lc - (-11) * ls) * sc;
    const fShY = cy + (10 * ls + (-11) * lc) * sc;
    const rShX = cx + (-10 * lc - (-10) * ls) * sc;
    const rShY = cy + (-10 * ls + (-10) * lc) * sc;
    s.fShX = fShX; s.fShY = fShY;
    s.rShX = rShX; s.rShY = rShY;

    // Bow grip at end of extended bow arm along aim vector.
    const gripDist = 31 * sc;
    const gx = fShX + cosA * gripDist;
    const gy = fShY + sinA * gripDist;
    s.gripX = gx;
    s.gripY = gy;

    // Recurve bow tips in world coordinates ((-15, +/-38) in bow space).
    s.tipUpX = gx + (cosA * -15 + perpX * -38) * sc;
    s.tipUpY = gy + (sinA * -15 + perpY * -38) * sc;
    s.tipDnX = gx + (cosA * -15 + perpX * 38) * sc;
    s.tipDnY = gy + (sinA * -15 + perpY * 38) * sc;

    // Draw hand / arrow nock pulled back along -aim right near the cheek, pulling deeper on volley/finisher.
    const pullUnits = 28 + s.drawPull * 12;
    s.nockX = gx - cosA * (pullUnits * sc);
    s.nockY = gy - sinA * (pullUnits * sc);

    // Draw elbow sits behind nock along drawArm geometry ((-16, -9) in aim space).
    const elbX = s.nockX + (cosA * -16 + perpX * -9) * sc;
    const elbY = s.nockY + (sinA * -16 + perpY * -9) * sc;

    // Head eyes in world space.
    const headAngle = (aim - _SAG_BASE_AIM) * 0.45 + leanAngle;
    const hx = cx + (-1 * lc - (-18) * ls) * sc;
    const hy = cy + (-1 * ls + (-18) * lc) * sc;
    const hc = Math.cos(headAngle), hs = Math.sin(headAngle);
    s.eye1X = hx + (4.2 * hc - (-8.8) * hs) * sc;
    s.eye1Y = hy + (4.2 * hs + (-8.8) * hc) * sc;
    s.eye2X = hx + (6.8 * hc - (-8.4) * hs) * sc;
    s.eye2Y = hy + (6.8 * hs + (-8.4) * hc) * sc;

    // Populate the 8 anatomical joint stars (Teapot skeleton).
    s.jointX[0] = cx - 26 * sc; s.jointY[0] = cy + 14 * sc;
    s.jointX[1] = cx - 8 * sc;  s.jointY[1] = cy + 20 * sc;
    s.jointX[2] = cx + 13 * sc; s.jointY[2] = cy + 13 * sc;
    s.jointX[3] = cx;           s.jointY[3] = cy - 4 * sc;
    s.jointX[4] = rShX;         s.jointY[4] = rShY;
    s.jointX[5] = elbX;         s.jointY[5] = elbY;
    s.jointX[6] = gx;           s.jointY[6] = gy;
    s.jointX[7] = gx + cosA * (14 * sc);
    s.jointY[7] = gy + sinA * (14 * sc);

    // Populate the 8 Teapot arc star slots above the ship for charge/ready phases.
    const arcScale = H > W * 1.15 ? 0.92 : 1.05;
    for (let i = 0; i < 8; i++) {
        s.arcX[i] = px + _SAG_TEAPOT_ARC[i][0] * arcScale;
        s.arcY[i] = py + _SAG_TEAPOT_ARC[i][1] * arcScale - 16;
    }
}

// Where the great arrow leaves the bow, or null before the archer has been posed.
function _sagFxBowPoint() {
    return _sagState.sprites ? { x: _sagWorldX(_sagState.gripX), y: _sagState.gripY } : null;
}

// Public game hook: a blade or boomerang lit a star.
function _sagFxStarLit(fromX, fromY, index) {
    const idx = _sagClamp(index | 0, 0, 7);
    const view = window._sagUnionView;
    const px = view && view.player ? view.player.x : fromX;
    const py = view && view.player ? view.player.y : fromY;
    const tx = px + _SAG_TEAPOT_ARC[idx][0];
    const ty = py + _SAG_TEAPOT_ARC[idx][1] - 16;
    const f = _sagAllocFx(_SAG_K_STAR_FLY, fromX, fromY, 420);
    f.tx = tx; f.ty = ty;
    f.cx = (fromX + tx) * 0.5 + ((idx % 2 === 0) ? -45 : 45);
    f.cy = Math.min(fromY, ty) - 48;
    f.index = idx;
    _sagState.starFlash[idx] = 1;
}

// Public game hook: union intro begins.
function _sagFxStart(x, y) {
    const s = _sagState;
    s.anchorX = x;
    s.anchorY = y;
    s.anchorInit = true;
    s.recoilDist = 0;
    s.drawPull = 0;
    s.volleyTimer = 0;
    s.riftCount = 0;
    s.riftLife = 0;
    s.hitBurstActive = false;

    const w = _sagAllocFx(_SAG_K_WAVE, x, y, 520);
    w.r0 = 18;
    w.r1 = 260;
}

// Public game hook: active union extended on enemy kill.
function _sagFxExtend(x, y) {
    const s = _sagState;
    s.extendFlash = 1;
    const f = _sagAllocFx(_SAG_K_EXTEND, x, y, 360);
    const view = window._sagUnionView;
    f.tx = view ? view.player.x : x;
    f.ty = view ? view.player.y : y;
    f.cx = (x + f.tx) * 0.5 + 35;
    f.cy = (y + f.ty) * 0.5 - 30;
    const w = _sagAllocFx(_SAG_K_WAVE, f.tx, f.ty, 420);
    w.r0 = 14;
    w.r1 = 150;
}

// Public game hook: star arrow hit an enemy.
function _sagFxArrowHit(x, y) {
    const lvl = _sagGfx();
    if (_sagArts.genesis && lvl <= 2) _sagArtRing(x, y, 6, 34, 260, true, 74);
    const f = _sagAllocFx(_SAG_K_SPARK, x, y, 220);
    f.r0 = 8; f.r1 = 28;
    if (lvl >= 3) return;
    const count = lvl === 0 ? 5 : 3;
    for (let i = 0; i < count; i++) {
        const a = _sagRand() * Math.PI * 2;
        const spd = 1.6 + _sagRand() * 3.4;
        _sagSpawnPt(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 220 + _sagRand() * 140, 2.2 + _sagRand() * 1.6, i % 2, false, 0, 0);
    }
}

// Public game hook: colossal finisher arrow hit its target.
function _sagFxFinisherHit(x, y) {
    const s = _sagState;
    const W = s.bakeW || 960;
    const burstR = W * 0.38;

    s.lanceX = _sagWorldX(s.gripX); s.lanceY = s.gripY;
    s.lanceTX = x; s.lanceTY = y;
    s.lanceMs = s.lanceMax = _sagArts.genesis ? 460 : 280;
    if (_sagArts.genesis) _sagFxGenesisStrike(x, y);

    s.hitBurstActive = true;
    s.hitBurstX = x;
    s.hitBurstY = y;
    s.hitBurstAge = 0;
    s.hitBurstR = burstR;
    s.hitBurstShattered = false;

    for (let i = 0; i < 8; i++) {
        const nx = _SAG_TEAPOT_ARC[i][0] / 48;
        const ny = (_SAG_TEAPOT_ARC[i][1] + 30) / 36;
        s.hitBurstStarsX[i] = nx * burstR;
        s.hitBurstStarsY[i] = ny * burstR * 0.72;
    }

    const cf = _sagAllocFx(_SAG_K_CROSS, x, y, 480);
    cf.r0 = 20;
    cf.r1 = Math.min(260, burstR * 0.75);

    const w1 = _sagAllocFx(_SAG_K_WAVE, x, y, 560);
    w1.r0 = 24;
    w1.r1 = burstR * 1.05;
    const w2 = _sagAllocFx(_SAG_K_WAVE, x, y, 720);
    w2.r0 = 14;
    w2.r1 = burstR * 1.35;
}

// Public game hook: reset all transient state.
function _sagFxReset() {
    const s = _sagState;
    s.time = 0;
    s.prevPhase = 'off';
    s.prevVolley = -1;
    s.prevArrowCount = 0;
    s.prevFinisher = false;
    s.anchorInit = false;
    s.face = 1;
    s.archerOn = false;
    s.aimAngle = _SAG_BASE_AIM;
    s.drawPull = 0;
    s.volleyTimer = 0;
    s.bowFlash = 0;
    s.stringVib = 0;
    s.recoilDist = 0;
    s.extendFlash = 0;
    s.riftCount = 0;
    s.riftLife = 0;
    s.hitBurstActive = false;
    s.lanceMs = 0;
    s.starFlash.fill(0);
    for (let i = 0; i < _SAG_FX_CAP; i++) s.fxPool[i].active = false;
    for (let i = 0; i < _SAG_PT_CAP; i++) s.ptPool[i].active = false;
}

// Public game hook: advance all VFX timers and physics using dt (ms).
function _sagFxUpdate(dt) {
    if (!(dt > 0)) return;
    const clampedDt = dt > 60 ? 60 : dt;
    const s = _sagState;
    const view = window._sagUnionView;
    const reduced = _sagReduced();
    const lvl = _sagGfx();

    s.time += clampedDt;
    const phase = view ? view.phase : 'off';
    const px = view && view.player ? view.player.x : s.anchorX;
    const py = view && view.player ? view.player.y : s.anchorY;

    // Weighty lagged anchor follow so the colossal archer carries mass.
    if (!s.anchorInit) {
        s.anchorX = px;
        s.anchorY = py;
        s.anchorInit = true;
    } else {
        const followK = 1 - Math.exp(-clampedDt * 0.0046);
        const dx = (px - s.anchorX) * followK;
        const dy = (py - s.anchorY) * followK;
        s.velX = dx / (clampedDt * 0.06);
        s.velY = dy / (clampedDt * 0.06);
        s.anchorX += dx;
        s.anchorY += dy;
    }

    // The archer turns toward its mark as the last arrow is nocked
    if (phase === 'finisher' && s.prevPhase !== 'finisher') {
        s.face = view.aim && view.aim.x < px ? -1 : 1;
        s.archerOn = true;
        s.anchorX = px;
        s.anchorY = py;
        s.aimAngle = _SAG_BASE_AIM;
    } else if (phase === 'off' || phase === 'intro') {
        s.archerOn = false;
    }

    if(phase==='finisher' && lvl<=3 && s.sprites && s.sprites.archerParts<7){
        _sagBakeArcherPart(s.sprites,s.sprites.archerParts++,s.bakeScale);
    }

    // Two wide shockwaves leave the ship as the fusion completes
    if (phase === 'intro' && view.phaseMs >= 520 && (view.phaseMs - clampedDt) < 520 && !reduced) {
        const reach = Math.max(s.bakeW || 960, s.bakeH || 640);
        const w1 = _sagAllocFx(_SAG_K_WAVE, px, py, 580);
        w1.r0 = 24; w1.r1 = reach * 0.72;
        const w2 = _sagAllocFx(_SAG_K_WAVE, px, py, 740);
        w2.r0 = 16; w2.r1 = reach * 0.95;
    }
    if (phase === 'finisher' && !view.finisher && view.phaseMs >= 250 && (view.phaseMs - clampedDt) < 250 && !reduced) {
        const w = _sagAllocFx(_SAG_K_WAVE, s.chestX || px, s.chestY || py, 600);
        w.r0 = 20; w.r1 = (s.bakeH || 640) * 0.5;
    }

    // Aim is kept in the archer's own right facing space and runs from the front shoulder, so bow, arrow and mark share one line.
    // The archer turns around when its mark slips behind it, and holds its pose once the arrow has left.
    let targetAim = s.aimAngle;
    if (phase === 'finisher' && view.aim && !view.finisher && s.fShX !== undefined) {
        const dy = view.aim.y - s.fShY;
        const local = () => Math.atan2(dy, (view.aim.x - _sagWorldX(s.fShX)) * s.face);
        targetAim = local();
        if (targetAim < _SAG_AIM_MIN || targetAim > Math.PI / 2) { s.face = -s.face; targetAim = local(); }
    }
    targetAim = _sagClamp(targetAim, _SAG_AIM_MIN, _SAG_AIM_MAX);
    const aimK = 1 - Math.exp(-clampedDt * 0.012);
    s.aimAngle += (targetAim - s.aimAngle) * aimK;

    // Each volley beats the wings (fallback to arrow count jump when view.volley is undefined).
    if (view && phase === 'active') {
        const hasVolley = typeof view.volley === 'number';
        let fired = false;
        if (hasVolley) {
            if (s.prevVolley >= 0 && view.volley > s.prevVolley) fired = true;
            s.prevVolley = view.volley;
        } else {
            const ac = view.arrows ? view.arrows.length : 0;
            if (ac > s.prevArrowCount) fired = true;
            s.prevArrowCount = ac;
        }
        if(fired){
            s.volleyTimer=120;
            if(lvl<=1&&!reduced){
                for(let side=-1;side<=1;side+=2){
                    _sagSpawnPt(px+side*32,py+12,side*(1.1+_sagRand()),.6+_sagRand(),240+_sagRand()*150,1.8+_sagRand(),2,false,0,0);
                }
            }
        }
    } else {
        s.prevVolley = view && typeof view.volley === 'number' ? view.volley : -1;
        s.prevArrowCount = view && view.arrows ? view.arrows.length : 0;
    }
    s.volleyTimer = Math.max(0, s.volleyTimer - clampedDt);

    if (phase === 'finisher' && view && !view.finisher) {
        const chargeT = _sagChargeT(view.phaseMs);
        s.drawPull = _sagEaseOutCubic(chargeT);
        if (chargeT > 0 && lvl <= 2 && !reduced) {
            s.ambientTimer += clampedDt;
            const interval = lvl === 0 ? 28 : 55;
            while (s.ambientTimer >= interval) {
                s.ambientTimer -= interval;
                const a = _sagRand() * Math.PI * 2;
                const dist = 70 + _sagRand() * 140;
                const len=(s.bakeH||640)*.46*s.drawPull;
                const nx=_sagWorldX(s.nockX+Math.cos(s.aimAngle)*len),ny=s.nockY+Math.sin(s.aimAngle)*len;
                _sagSpawnPt(nx+Math.cos(a)*dist,ny+Math.sin(a)*dist,0,0,320+_sagRand()*140,2.2+_sagRand()*1.8,_sagRand()<.5?1:0,true,nx,ny);
            }
        }
    } else {
        s.drawPull *= Math.exp(-clampedDt * 0.015);
    }

    // Detect finisher launch transition: apply 20px recoil opposite aim and start dimensional rift.
    const hasFin = !!(view && view.finisher);
    if (hasFin && !s.prevFinisher) {
        if (!reduced) {
            s.recoilDist = 20;
            s.recoilDirX = -Math.cos(s.aimAngle) * s.face;
            s.recoilDirY = -Math.sin(s.aimAngle);
            s.stringVib = 1.4;
        }
        s.bowFlash = 1.2;
        s.riftCount = 0;
        s.riftLife = s.riftMax;
        s.riftLastX = view.finisher.x;
        s.riftLastY = view.finisher.y;
        s.riftX[0] = view.finisher.x;
        s.riftY[0] = view.finisher.y;
        s.riftJit[0] = 0;
        s.riftCount = 1;
    }
    s.prevFinisher = hasFin;

    // Append points to the dimensional rift while finisher arrow is in flight.
    if (hasFin) {
        const fx = view.finisher.x, fy = view.finisher.y;
        const segD = Math.hypot(fx - s.riftLastX, fy - s.riftLastY);
        if (segD >= 18 && s.riftCount < _SAG_RIFT_CAP) {
            s.riftX[s.riftCount] = fx;
            s.riftY[s.riftCount] = fy;
            s.riftJit[s.riftCount] = ((s.riftCount % 2 === 0) ? 1 : -1) * (4 + _sagRand() * 6);
            s.riftCount++;
            s.riftLastX = fx;
            s.riftLastY = fy;
        }
        s.riftLife = s.riftMax;
    } else if (s.riftLife > 0) {
        s.riftLife = Math.max(0, s.riftLife - clampedDt);
        if (s.riftLife === 0) s.riftCount = 0;
    }

    s.lanceMs = Math.max(0, s.lanceMs - clampedDt);
    s.bowFlash = Math.max(0, s.bowFlash - clampedDt * 0.008);
    s.stringVib = Math.max(0, s.stringVib - clampedDt * 0.006);
    s.recoilDist *= Math.exp(-clampedDt * 0.009);
    s.extendFlash = Math.max(0, s.extendFlash - clampedDt * 0.0028);
    for (let i = 0; i < 8; i++) {
        if (s.starFlash[i] > 0) s.starFlash[i] = Math.max(0, s.starFlash[i] - clampedDt * 0.003);
    }

    // Ambient falling star dust during active phase.
    if (phase === 'active' && lvl <= 1 && !reduced) {
        s.ambientTimer += clampedDt;
        const step = lvl === 0 ? 55 : 110;
        while (s.ambientTimer >= step) {
            s.ambientTimer -= step;
            const mx = px + (_sagRand() - 0.5) * 220;
            const my = py - 20 + (_sagRand() - 0.5) * 80;
            _sagSpawnPt(mx, my, (_sagRand() - 0.5) * 0.5, 0.7 + _sagRand() * 1.2, 450 + _sagRand() * 350, 1.8 + _sagRand() * 1.8, (_sagRand() < 0.35 ? 2 : 0), false, 0, 0);
        }
    }

    // Dissolving dust streaming back to ship during outro.
    if (phase === 'outro' && s.archerOn && view.phaseMs >= _SAG_HOLD_MS && lvl <= 2 && !reduced) {
        s.outroDustTimer += clampedDt;
        const step = lvl === 0 ? 18 : 38;
        const prog = _sagClamp((view.phaseMs - _SAG_HOLD_MS) / (SAG_OUTRO_MS - _SAG_HOLD_MS), 0, 1);
        const wipeY = s.chestY + (55 - prog * 105) * s.archerScale;
        while (s.outroDustTimer >= step) {
            s.outroDustTimer -= step;
            const sx = s.chestX + (_sagRand() - 0.5) * s.archerScale * 70;
            const sy = wipeY + (_sagRand() - 0.5) * 28;
            _sagSpawnPt(sx, sy, 0, 0, 380 + _sagRand() * 160, 2.2 + _sagRand() * 2.0, (_sagRand() < 0.4 ? 2 : 0), true, px, py);
        }
    }

    // Update finisher hit constellation burst and shatter at 280ms.
    if (s.hitBurstActive) {
        s.hitBurstAge += clampedDt;
        if (!s.hitBurstShattered && s.hitBurstAge >= 280) {
            s.hitBurstShattered = true;
            const perStar = lvl === 0 ? 5 : (lvl <= 2 ? 3 : 1);
            for (let i = 0; i < 8; i++) {
                const sx = s.hitBurstX + s.hitBurstStarsX[i];
                const sy = s.hitBurstY + s.hitBurstStarsY[i];
                for (let k = 0; k < perStar; k++) {
                    const a = _sagRand() * Math.PI * 2;
                    const spd = 2.0 + _sagRand() * 4.5;
                    _sagSpawnPt(sx, sy, Math.cos(a) * spd, Math.sin(a) * spd, 360 + _sagRand() * 240, 2.6 + _sagRand() * 2.2, 3, false, 0, 0);
                }
            }
        }
        if (s.hitBurstAge >= 780) s.hitBurstActive = false;
    }

    // Record curved silk trail history directly on each star arrow object.
    if (lvl <= 3 && view && view.arrows && view.arrows.length > 0) {
        for (let i = 0; i < view.arrows.length; i++) {
            const a = view.arrows[i];
            if (!a._tx) {
                a._tx=_sagTrailX[_sagTrailCursor];a._ty=_sagTrailY[_sagTrailCursor];
                _sagTrailCursor=(_sagTrailCursor+1)%_SAG_TRAIL_SLOTS;
                a._tn = 0;
                a._th = 0;
            }
            // Genesis ribbons sample by time, so they are as long on a fast screen as on a slow one
            if (_sagArts.genesis) {
                if (a._tn && a.age - a._trailAt < 24) continue;
                a._trailAt = a.age;
            }
            a._tx[a._th] = a.x;
            a._ty[a._th] = a.y;
            a._th = (a._th + 1) % _SAG_ARROW_TRAIL_LEN;
            if (a._tn < _SAG_ARROW_TRAIL_LEN) a._tn++;
        }
    }

    // Step transient effects pool.
    for (let i = 0; i < _SAG_FX_CAP; i++) {
        const f = s.fxPool[i];
        if (!f.active) continue;
        f.life -= clampedDt;
        if (f.life <= 0) f.active = false;
    }

    // Step particle pool.
    const dt60 = clampedDt / 16.67;
    for (let i = 0; i < _SAG_PT_CAP; i++) {
        const p = s.ptPool[i];
        if (!p.active) continue;
        p.life -= clampedDt;
        if (p.life <= 0) { p.active = false; continue; }
        if (p.homing) {
            const charging=phase==='finisher'&&!hasFin;
            const len=charging?(s.bakeH||640)*.46*s.drawPull:0;
            const tx=charging?_sagWorldX(s.nockX+Math.cos(s.aimAngle)*len):px;
            const ty=charging?s.nockY+Math.sin(s.aimAngle)*len:py;
            const k = 1 - Math.exp(-clampedDt * 0.011);
            p.x += (tx - p.x) * k;
            p.y += (ty - p.y) * k;
        } else {
            p.x += p.vx * dt60;
            p.y += p.vy * dt60;
            p.vx *= 0.97;
            p.vy *= 0.97;
        }
    }

    s.prevPhase = phase;
}

// Draw flowing Spirit silk ribbons for mane, hair, and cloak.
function _sagDrawSpiritSilk(ctx, alpha, leanAngle) {
    const lvl = _sagGfx();
    if (lvl >= 3 || alpha <= 0.01) return;
    const s = _sagState;
    const sc = s.archerScale;
    const reduced = _sagReduced();
    const t = reduced ? 0 : s.time * 0.001;
    const count = lvl === 0 ? _SAG_SILK_STRANDS.length : (lvl === 1 ? 4 : 3);

    const cx = s.chestX, cy = s.chestY;
    const lc = Math.cos(leanAngle), ls = Math.sin(leanAngle);

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
        const st = _SAG_SILK_STRANDS[i];
        const useLean = st.src < 2;
        const ox = useLean ? (st.ox * lc - st.oy * ls) : st.ox;
        const oy = useLean ? (st.ox * ls + st.oy * lc) : st.oy;
        const sx = cx + ox * sc;
        const sy = cy + oy * sc;

        const len = st.len * sc * 100;
        const bDx = Math.cos(st.ang), bDy = Math.sin(st.ang);
        const pDx = -bDy, pDy = bDx;

        const amp = (13 + i * 2.5) * (sc / 4.5);
        const w1 = Math.sin(t * 3.4 + st.ph) * amp;
        const w2 = Math.sin(t * 2.7 + st.ph + 1.3) * amp * 1.45;
        const w3 = Math.sin(t * 4.1 + st.ph + 2.6) * amp * 0.9;

        const d1 = len * 0.30;
        const d2 = len * 0.65;
        const cp1x = sx + bDx * d1 + pDx * w1;
        const cp1y = sy + bDy * d1 + pDy * w1;
        const cp2x = sx + bDx * d2 + pDx * w2;
        const cp2y = sy + bDy * d2 + pDy * w2;
        const ex = sx + bDx * len + pDx * w3;
        const ey = sy + bDy * len + pDy * w3;

        ctx.strokeStyle = st.col + (0.24 * alpha).toFixed(3) + ')';
        ctx.lineWidth = st.w * 1.75;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
        ctx.stroke();

        ctx.strokeStyle = st.col + (0.76 * alpha).toFixed(3) + ')';
        ctx.lineWidth = st.w * .64;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cp1x, cp1y, cp2x, cp2y);
        ctx.stroke();
    }
    ctx.restore();
}

// Draw the articulated Celestial Archer body sprites.
function _sagDrawArcherBody(ctx, spr, alpha, bowScale, leanAngle) {
    if (alpha <= 0.01) return;
    const s = _sagState;
    const lvl = _sagGfx();
    const cx = s.chestX, cy = s.chestY;
    const sc = s.archerScale;

    ctx.save();
    ctx.globalAlpha = alpha;


    if (spr.archerParts < 7) { ctx.restore(); return; }
    if (lvl === 3) ctx.globalAlpha *= 0.72;
    ctx.drawImage(spr.farLegs.canvas,cx+spr.farLegs.ox,cy+spr.farLegs.oy,spr.farLegs.dw,spr.farLegs.dh);
    ctx.drawImage(spr.horse.canvas, cx + spr.horse.ox, cy + spr.horse.oy, spr.horse.dw, spr.horse.dh);

    // 2. Human torso (leans back during finisher charge).
    ctx.save();
    ctx.translate(cx, cy);
    if (leanAngle !== 0) ctx.rotate(leanAngle);
    ctx.drawImage(spr.torso.canvas, spr.torso.ox, spr.torso.oy, spr.torso.dw, spr.torso.dh);

    // 3. Celestial head rotating smoothly with aim.
    ctx.save();
    ctx.translate(-1 * sc, -18 * sc);
    ctx.rotate((s.aimAngle - _SAG_BASE_AIM) * 0.45);
    ctx.drawImage(spr.head.canvas, spr.head.ox, spr.head.oy, spr.head.dw, spr.head.dh);
    ctx.restore();

    // 4. Bow arm and 5. massive recurve bow rotating with world aim (canceling torso lean).
    ctx.save();
    ctx.translate(10 * sc, -11 * sc);
    ctx.rotate(s.aimAngle - leanAngle);
    ctx.drawImage(spr.bowArm.canvas, spr.bowArm.ox, spr.bowArm.oy, spr.bowArm.dw, spr.bowArm.dh);
    if (bowScale > 0.02) {
        ctx.save();
        ctx.translate(31 * sc, 0);
        if (bowScale !== 1) ctx.scale(bowScale, bowScale);
        ctx.drawImage(spr.bow.canvas, spr.bow.ox, spr.bow.oy, spr.bow.dw, spr.bow.dh);
        ctx.restore();
    }
    ctx.restore();
    ctx.restore();

    // 6. Draw arm anchored directly at the bowstring nock point so hand and string stay locked together.
    ctx.save();
    ctx.translate(s.nockX, s.nockY);
    ctx.rotate(s.aimAngle);
    ctx.drawImage(spr.drawArm.canvas, spr.drawArm.ox, spr.drawArm.oy, spr.drawArm.dw, spr.drawArm.dh);
    ctx.restore();

    ctx.restore();
}

// Draw taut glowing bowstring and grip flash.
function _sagDrawBowstring(ctx, spr, alpha, bowScale) {
    if (alpha <= 0.01 || bowScale < 0.2) return;
    const s = _sagState;
    const reduced = _sagReduced();
    const vib = (!reduced && s.stringVib > 0.02)
        ? Math.sin(s.time * 0.09) * 8 * s.stringVib
        : 0;
    const cosA = Math.cos(s.aimAngle), sinA = Math.sin(s.aimAngle);
    const snap=s.prevFinisher&&!reduced?13*s.archerScale*Math.min(1,s.bowFlash*1.1):0;
    const nx=s.nockX+cosA*(vib+snap),ny=s.nockY+sinA*(vib+snap);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(143, 211, 255, ' + (0.38 * alpha).toFixed(3) + ')';
    ctx.lineWidth = 3.5+s.drawPull*1.5;
    ctx.beginPath();
    ctx.moveTo(s.tipUpX, s.tipUpY);
    ctx.lineTo(nx, ny);
    ctx.lineTo(s.tipDnX, s.tipDnY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 246, 220, ' + (0.94 * alpha).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s.tipUpX, s.tipUpY);
    ctx.lineTo(nx, ny);
    ctx.lineTo(s.tipDnX, s.tipDnY);
    ctx.stroke();

    if (s.bowFlash > 0.04) {
        const r=18+s.bowFlash*22;
        ctx.globalAlpha=Math.min(1,s.bowFlash*.72)*alpha;
        ctx.drawImage(spr.glowGold,s.gripX-r,s.gripY-r,r*2,r*2);
        if(_sagGfx()<=2&&!reduced){
            const radius=22+55*(1-_sagClamp(s.bowFlash/1.2,0,1));
            ctx.globalAlpha*=.68;ctx.strokeStyle='#bdf9e9';ctx.lineWidth=1.5;
            ctx.beginPath();ctx.ellipse(s.gripX,s.gripY,radius,radius*.45,s.aimAngle+Math.PI/2,0,Math.PI*2);ctx.stroke();
        }
    }
    ctx.restore();
}

// Draw the 8-star anatomical constellation skeleton.
function _sagDrawSkeleton(ctx, spr, lineProg, starAlpha, starScale) {
    const s = _sagState;
    ctx.save();

    if (lineProg > 0.01) {
        ctx.lineCap = 'round';
        const total = _SAG_SKEL_EDGES.length;
        ctx.strokeStyle = 'rgba(255, 224, 150, ' + (0.48 * starAlpha).toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < total; i++) {
            const edgeProg = _sagClamp(lineProg * total - i, 0, 1);
            if (edgeProg <= 0) continue;
            const a = _SAG_SKEL_EDGES[i][0];
            const b = _SAG_SKEL_EDGES[i][1];
            const x0 = s.jointX[a], y0 = s.jointY[a];
            const x1 = x0 + (s.jointX[b] - x0) * edgeProg;
            const y1 = y0 + (s.jointY[b] - y0) * edgeProg;
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
        }
        ctx.stroke();
    }

    if (starAlpha > 0.01) {
        const baseSz = (16 + s.archerScale * 1.4) * starScale;
        for (let i = 0; i < 8; i++) {
            let sz = baseSz * (i === 3 || i === 6 ? 1.25 : 0.92);
            if (i === 3 && s.extendFlash > 0) sz *= (1 + s.extendFlash * 0.9);
            ctx.globalAlpha = _sagClamp(starAlpha, 0, 1);
            ctx.drawImage(spr.starGold, s.jointX[i] - sz * 0.5, s.jointY[i] - sz * 0.5, sz, sz);
        }
    }
    ctx.restore();
}

// Draw glowing celestial eyes flaring during intro climax and finisher charge.
function _sagDrawEyes(ctx, spr, alpha, flare) {
    if (alpha <= 0.01) return;
    const s = _sagState;
    const r = (2.3+s.archerScale*.50)*(1+flare*.48);
    ctx.save();
    ctx.globalAlpha = _sagClamp(alpha, 0, 1);
    ctx.drawImage(spr.glowGold, s.eye1X - r, s.eye1Y - r, r * 2, r * 2);
    ctx.drawImage(spr.glowGold, s.eye2X - r * 0.85, s.eye2Y - r * 0.85, r * 1.7, r * 1.7);
    ctx.fillStyle='#fff5c9';
    ctx.beginPath();ctx.ellipse(s.eye1X,s.eye1Y,r*.39,r*.19,s.aimAngle*.3,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(s.eye2X,s.eye2Y,r*.25,r*.16,s.aimAngle*.3,0,Math.PI*2);ctx.fill();
    ctx.restore();
}

// Draw the growing starlight arrow, constellation lightning, and aim sightline during finisher charge.

function _sagDrawLance(ctx,spr,x0,y0,x1,y1,width,alpha){
    const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy);
    if(len<1||alpha<=0)return;
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(x1,y1);ctx.rotate(Math.atan2(dy,dx));
    ctx.drawImage(spr.lance,-len,-width*.5,len+12,width);ctx.restore();
}

function _sagDrawFinisherCharge(ctx, spr, view, H) {
    const s = _sagState;
    const reduced = _sagReduced();
    const t = _sagChargeT(view.phaseMs);
    const ease = _sagEaseOutCubic(t);
    const cosA = Math.cos(s.aimAngle), sinA = Math.sin(s.aimAngle);
    const perpX = -sinA, perpY = cosA;

    const arrowLen = H * 0.46 * ease;
    const sx = s.nockX, sy = s.nockY;
    const ex = sx + cosA * arrowLen;
    const ey = sy + sinA * arrowLen;

    ctx.save();

    const aimX = view.aim ? _sagWorldX(view.aim.x) : (sx + cosA * H * 0.9);
    const aimY = view.aim ? view.aim.y : (sy + sinA * H * 0.9);
    ctx.strokeStyle = 'rgba(143, 211, 255, ' + (0.28 + 0.25 * ease).toFixed(3) + ')';
    ctx.lineWidth = 1.2;
    ctx.setLineDash(_SAG_AIM_DASH);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(aimX, aimY);
    ctx.stroke();
    ctx.setLineDash(_SAG_EMPTY_DASH);


    _sagDrawLance(ctx,spr,sx,sy,ex,ey,16+ease*28,.52+ease*.48);
    if(ease>.04){
        const headR=13+ease*24;ctx.globalAlpha=.78;
        ctx.drawImage(spr.starGold,ex-headR,ey-headR,headR*2,headR*2);
        if(_sagGfx()<=2){
            const t0=reduced?0:s.time*.012;
            for(let i=0;i<2;i++){
                ctx.strokeStyle=i?'#b2fcee':'#ffe3a2';ctx.globalAlpha=.55*ease;ctx.lineWidth=1.8;ctx.beginPath();
                for(let j=0;j<=16;j++){
                    const u=j/16,off=Math.sin(u*11-t0+i*Math.PI)*Math.sin(u*Math.PI)*(6+ease*13);
                    const x=sx+cosA*arrowLen*u+perpX*off,y=sy+sinA*arrowLen*u+perpY*off;
                    if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
                }
                ctx.stroke();
            }
            ctx.globalAlpha=.65*ease;ctx.strokeStyle='#b8fff0';ctx.lineWidth=1.3;
            for(let i=0;i<3;i++){
                const r=(35-i*8)*ease;
                ctx.beginPath();ctx.ellipse(ex,ey,r,r*.52,s.aimAngle,t0+i*2.1,t0+i*2.1+1.55);ctx.stroke();
            }
        }
    }
    if (_sagArts.genesis) _sagDrawGenesisHead(ctx, ex, ey, s.aimAngle, ease);
    const nR=12+ease*22;ctx.globalAlpha=.8;
    ctx.drawImage(spr.glowGold,sx-nR,sy-nR,nR*2,nR*2);
    ctx.globalAlpha=.45*ease;ctx.drawImage(spr.glowMint,s.gripX-nR,s.gripY-nR,nR*2,nR*2);
    ctx.restore();
}

// While fused the ship wears the Spirit: silk wings, an aura and eight orbiting stars that burn down with the time left.
function _sagDrawFusion(ctx, spr, view) {
    const s = _sagState;
    const lvl = _sagGfx();
    const reduced = _sagReduced();
    const px = view.player.x, py = view.player.y;
    const intro = view.phase === 'intro';
    const open = intro ? _sagEaseOutCubic(_sagClamp((view.phaseMs - 150) / 350, 0, 1)) : 1;
    const beat = reduced ? 0 : s.volleyTimer / 120;
    const t = reduced ? 0 : s.time * 0.001;
    const k = ctx.canvas.height > ctx.canvas.width * 1.15 ? 0.9 : 1;

    ctx.save();
    ctx.lineCap = 'round';

    if (lvl <= 3 && open > 0) {
        const r = (70 + beat * 10) * k;
        ctx.globalAlpha = (0.4 + beat * 0.18) * open;
        ctx.drawImage(spr.glowMint, px - r, py - r, r * 2, r * 2);
        ctx.globalAlpha = 1;


        const spread=k*open*(1+beat*.035);
        for(let side=-1;side<=1;side+=2){
            ctx.save();ctx.translate(px,py);ctx.scale(side*spread,k*open);
            if(!reduced)ctx.rotate(Math.sin(t*3.2)*.045-beat*.085);
            ctx.globalAlpha=.93;ctx.drawImage(spr.wing,-8,-78,168,144);ctx.restore();
        }
    }

    const left = intro ? 8 : Math.ceil(_sagClamp(view.remainMs / SAG_UNION_MS, 0, 1) * 8);
    const rad = 68 * k * (1 + s.extendFlash * 0.25);
    const spin = reduced ? 0 : s.time * 0.0018;
    const gather = intro ? _sagEaseOutCubic(_sagClamp(view.phaseMs / 400, 0, 1)) : 1;
    for (let i = 0; i < 8; i++) {
        const a = spin + i * Math.PI / 4;
        const x = px + Math.cos(a) * rad, y = py + 14 + Math.sin(a) * rad * 0.4;
        s.ringX[i] = s.arcX[i] + (x - s.arcX[i]) * gather;
        s.ringY[i] = s.arcY[i] + (y - s.arcY[i]) * gather;
    }
    ctx.strokeStyle = 'rgba(255, 224, 150, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        if (i >= left || j >= left) continue;
        ctx.moveTo(s.ringX[i], s.ringY[i]);
        ctx.lineTo(s.ringX[j], s.ringY[j]);
    }
    ctx.stroke();
    if(lvl<=2){
        ctx.globalAlpha=.32*open+beat*.18;ctx.strokeStyle='#82ead6';ctx.lineWidth=1.1;
        ctx.beginPath();ctx.ellipse(px,py+14,rad,rad*.4,0,0,Math.PI*2);ctx.stroke();
    }
    for (let i=0;i<8;i++) {
        const lit=i<left;
        const sz=lit?24*(1+beat*.12):11;
        ctx.globalAlpha=lit?1:.22;
        ctx.drawImage(spr.starGold, s.ringX[i] - sz / 2, s.ringY[i] - sz / 2, sz, sz);
    }

    if(intro && view.phaseMs>390){
        const pop=Math.sin(Math.PI*_sagClamp((view.phaseMs-390)/210,0,1));
        const r=(60+65*pop)*k;
        ctx.globalAlpha=pop*(reduced?.35:.75);
        if(lvl<=2)ctx.drawImage(spr.nova,px-r,py-r,r*2,r*2);
        ctx.strokeStyle='#fff5bd';ctx.lineWidth=2;
        ctx.beginPath();ctx.ellipse(px,py+10,r,r*.44,0,0,Math.PI*2);ctx.stroke();
    }
    if (beat > 0.05 && !intro) {
        const r = 8 + beat * 11;
        ctx.globalAlpha = beat * 0.85;
        for (let side = -1; side <= 1; side++) {
            ctx.drawImage(spr.glowGold, px + side * 18 - r, py - 36 - r, r * 2, r * 2);
        }
    }
    ctx.restore();
}

// The archer exists only for the last arrow: stars leave the ship, link up, and the nebula floods in behind them.
function _sagDrawArcher(ctx, spr, view, W, H) {
    const s = _sagState;
    const lvl = _sagGfx();
    const reduced = _sagReduced();
    const drawing = view.phase === 'finisher' && !view.finisher;
    const ms = drawing ? view.phaseMs : SAG_DRAW_MS;
    if (ms < 200) {
        const u = _sagEaseOutCubic(ms / 200);
        const tail = Math.max(0, u - 0.35);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 150, 0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
            const x0 = s.ringX[i], y0 = s.ringY[i];
            const dx = _sagWorldX(s.jointX[i]) - x0, dy = s.jointY[i] - y0;
            ctx.beginPath();
            ctx.moveTo(x0 + dx * tail, y0 + dy * tail);
            ctx.lineTo(x0 + dx * u, y0 + dy * u);
            ctx.stroke();
            ctx.drawImage(spr.starGold, x0 + dx * u - 14, y0 + dy * u - 14, 28, 28);
        }
        ctx.restore();
        return;
    }

    const lineProg = _sagClamp((ms - 150) / 200, 0, 1);
    const bodyProg = _sagClamp((ms - 250) / 200, 0, 1);
    const bowSc = 0.2 + 0.8 * _sagEaseOutCubic(_sagClamp((ms - 350) / 100, 0, 1));
    const leanAngle = drawing && !reduced ? -0.14 * _sagEaseOutCubic(_sagChargeT(ms)) : 0;
    let alpha = 1;

    ctx.save();
    if (view.phase === 'outro') {
        const prog = _sagClamp((view.phaseMs - _SAG_HOLD_MS) / (SAG_OUTRO_MS - _SAG_HOLD_MS), 0, 1);
        alpha = 1 - prog;
        // Wings and chart fade as a whole, outside the wipe that dissolves the body
        if (_sagArts.genesis && lvl <= 3) {
            ctx.save();
            if (s.face < 0) { ctx.translate(s.chestX * 2, 0); ctx.scale(-1, 1); }
            _sagDrawGenesisArcher(ctx, s, alpha, 1, lvl);
            ctx.restore();
        }
        if (!reduced) {
            const wipeY = s.chestY + (60 - prog * 120) * s.archerScale;
            ctx.beginPath();
            ctx.rect(0, 0, W, Math.max(0, wipeY));
            ctx.clip();
        }
    }
    if (s.face < 0) {
        ctx.translate(s.chestX * 2, 0);
        ctx.scale(-1, 1);
    }

    if (_sagArts.genesis && lvl <= 3 && bodyProg > 0 && view.phase !== 'outro') {
        _sagDrawGenesisArcher(ctx, s, bodyProg, drawing ? _sagEaseOutCubic(_sagChargeT(ms)) : 1, lvl);
    }
    if (lvl <= 3 && bodyProg > 0) {
        ctx.save();
        if (bodyProg < 1) {
            ctx.beginPath();
            ctx.arc(s.chestX, s.chestY, Math.max(W, H) * 0.65 * _sagEaseOutCubic(bodyProg), 0, Math.PI * 2);
            ctx.clip();
        }
        _sagDrawSpiritSilk(ctx, alpha * bodyProg * 0.92, leanAngle);
        _sagDrawArcherBody(ctx, spr, alpha * bodyProg, bowSc, leanAngle);
        if (spr.archerParts === 7) _sagDrawBowstring(ctx, spr, alpha * bodyProg, bowSc);
        _sagDrawEyes(ctx, spr, alpha * bodyProg, reduced ? 0.15 : (drawing ? _sagChargeT(ms) * 0.9 : 0));
        ctx.restore();
    }
    _sagDrawSkeleton(ctx, spr, lineProg, alpha * (lvl === 4 ? 0.95 : 0.85-bodyProg*0.40), 1);

    if (drawing && ms > 400) _sagDrawFinisherCharge(ctx, spr, view, H);
    ctx.restore();
}

// Public render hook: drawn beneath enemies and enemy bullets.
function _sagFxDrawUnder(ctx) {
    const view = window._sagUnionView;
    if (!view || (view.phase === 'off' && !view.stars)) return;
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const spr = _sagEnsureBake(ctx);
    _sagComputePose(view, W, H);

    const s = _sagState;
    const phase = view.phase;
    const lvl = _sagGfx();

    if (phase === 'off' || phase === 'ready') return;

    // Subtle darkening backdrop rising from bottom (max rgba(4,6,30,0.45)).
    let dimAlpha = 0;
    if (phase === 'intro') dimAlpha = _sagClamp(view.phaseMs / 150, 0, 1);
    else if (phase === 'active' || phase === 'finisher') dimAlpha = 0.85;
    else if (phase === 'outro') dimAlpha = (1 - _sagClamp(view.phaseMs / SAG_OUTRO_MS, 0, 1)) * 0.85;

    if (dimAlpha > 0.01 && lvl <= 3) {
        ctx.save();
        ctx.globalAlpha = dimAlpha;
        const riseH = phase === 'intro' ? H * _sagEaseOutCubic(view.phaseMs / 150) : H;
        ctx.drawImage(spr.dimStrip, 0, H - riseH, W, riseH);
        ctx.restore();
    }

    if (phase === 'intro' || phase === 'active') _sagDrawFusion(ctx, spr, view);
    else if (s.archerOn) _sagDrawArcher(ctx, spr, view, W, H);


    if(s.lanceMs>0){
        const k=s.lanceMs/s.lanceMax;
        const ex=s.lanceTX+(s.lanceTX-s.lanceX)*.6,ey=s.lanceTY+(s.lanceTY-s.lanceY)*.6;
        if (_sagArts.genesis) _sagDrawGenesisBeam(ctx, s.lanceX, s.lanceY, ex, ey, k, lvl);
        _sagDrawLance(ctx,spr,s.lanceX,s.lanceY,ex,ey,70*k,k);
    }
    if(s.hitBurstActive&&lvl<=2){
        const fade=1-_sagClamp(s.hitBurstAge/520,0,1);
        const r=s.hitBurstR*(.12+.75*_sagEaseOutCubic(s.hitBurstAge/350));
        ctx.save();ctx.globalAlpha=fade*.75;
        ctx.drawImage(spr.nova,s.hitBurstX-r,s.hitBurstY-r,r*2,r*2);ctx.restore();
    }

    // Draw dimensional rift left behind the finisher arrow (closes over 600ms).
    if (s.riftCount >= 2 && s.riftLife > 0) {
        const riftA = _sagClamp(s.riftLife / s.riftMax, 0, 1);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(143, 211, 255, ' + (0.42 * riftA).toFixed(3) + ')';
        ctx.lineWidth = 7 * riftA;
        ctx.beginPath();
        for (let i = 0; i < s.riftCount; i++) {
            const rx = s.riftX[i] + s.riftJit[i] * riftA;
            const ry = s.riftY[i] + s.riftJit[i] * 0.4 * riftA;
            if (i === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
        }
        ctx.stroke();

        ctx.strokeStyle='rgba(255,246,220,'+(.85*riftA).toFixed(3)+')';ctx.lineWidth=1.4*riftA;ctx.stroke();
        if(lvl<=2){
            ctx.strokeStyle='rgba(105,239,208,.40)';ctx.lineWidth=2.2*riftA;ctx.beginPath();
            for(let i=0;i<s.riftCount;i++){
                const x=s.riftX[i]-s.riftJit[i]*riftA,y=s.riftY[i]-s.riftJit[i]*.7*riftA;
                if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
            }
            ctx.stroke();
        }
        ctx.restore();
    }
}

// Public render hook: star arrows with curved silk trails and the colossal finisher arrow.
function _sagFxDrawArrows(ctx) {
    const view = window._sagUnionView;
    if (!view || !(view.arrows.length || view.finisher)) return;
    const spr = _sagEnsureBake(ctx);
    const lvl = _sagGfx();
    const H = ctx.canvas.height;

    const arrows = view.arrows;
    if (_sagArts.genesis && lvl <= 3) _sagDrawGenesisArrows(ctx, arrows, lvl);
    else if (arrows && arrows.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < arrows.length; i++) {
            const a = arrows[i];
            if (a._tn && a._tn >= 2 && lvl <= 3) {
                const n = a._tn;
                ctx.strokeStyle = a.shard ? 'rgba(143, 211, 255, 0.55)' : 'rgba(100, 255, 160, 0.42)';
                ctx.lineWidth = a.shard ? 3.5 : 4.5;
                ctx.beginPath();
                for (let k = 0; k < n; k++) {
                    const idx = (a._th - n + k + _SAG_ARROW_TRAIL_LEN) % _SAG_ARROW_TRAIL_LEN;
                    const tx = a._tx[idx], ty = a._ty[idx];
                    if(k===0)ctx.moveTo(tx,ty);
                    else if(k===n-1)ctx.lineTo(tx,ty);
                    else{
                        const next=(idx+1)%_SAG_ARROW_TRAIL_LEN;
                        ctx.quadraticCurveTo(tx,ty,(tx+a._tx[next])*.5,(ty+a._ty[next])*.5);
                    }
                }
                ctx.stroke();

                ctx.strokeStyle = 'rgba(255, 246, 220, 0.85)';
                ctx.lineWidth = 1.6;
                ctx.stroke();
            }

            const ang = Math.atan2(a.vy, a.vx);
            ctx.save();
            ctx.translate(a.x, a.y);
            ctx.rotate(ang);
            const sc = a.shard ? 0.82 : 1.0;
            ctx.drawImage(spr.arrowHead, -26 * sc, -14 * sc, 48 * sc, 28 * sc);
            ctx.restore();
        }
        ctx.restore();
    }

    // Colossal finisher arrow (~40% screen height) with twin helical starlight ribbons.
    const fin = view.finisher;
    if (fin) {
        const ang = Math.atan2(fin.vy, fin.vx);
        const len = H * 0.40;
        const cosA = Math.cos(ang), sinA = Math.sin(ang);
        const perpX = -sinA, perpY = cosA;
        const t = _sagReduced()?0:_sagState.time*.022;

        ctx.save();
        const tailX = fin.x - cosA * len;
        const tailY = fin.y - sinA * len;

        ctx.lineCap = 'round';
        if (_sagArts.genesis) _sagDrawGenesisBeam(ctx, tailX, tailY, fin.x, fin.y, 1, lvl);
        _sagDrawLance(ctx,spr,tailX,tailY,fin.x,fin.y,48,.98);
        if (lvl <= 2) {
            const steps = 16;
            for (let strand = 0; strand < 2; strand++) {
                ctx.strokeStyle = strand === 0 ? 'rgba(100, 255, 160, 0.82)' : 'rgba(255, 233, 176, 0.88)';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                for (let k = 0; k <= steps; k++) {
                    const u = k / steps;
                    const env = Math.sin(u * Math.PI);
                    const off = Math.sin(u * 10.5 - t + strand * Math.PI) * 16 * env;
                    const px = tailX + cosA * (len * u) + perpX * off;
                    const py = tailY + sinA * (len * u) + perpY * off;
                    if (k === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
        }

        ctx.globalAlpha=.75;
        ctx.drawImage(spr.starGold,fin.x-28,fin.y-28,56,56);
        if (_sagArts.genesis) _sagDrawGenesisHead(ctx, fin.x, fin.y, ang, 1);
        ctx.restore();
    }
}

// Public render hook: drawn right after drawPlayer() without obscuring the ship hull.
function _sagFxDrawShip(ctx) {
    const view = window._sagUnionView;
    if (!view) return;
    const s = _sagState;
    const phase = view.phase;

    if (phase !== 'off' && phase !== 'ready') return;
    const stars = _sagClamp(view.stars | 0, 0, 8);
    if (stars <= 0) return;
    const spr = _sagEnsureBake(ctx);

    const reduced = _sagReduced();
    const pulse = (phase === 'ready' && !reduced) ? (0.86 + 0.22 * Math.sin(s.time * 0.006)) : 1;

    ctx.save();
    if (stars >= 4) {
        const lineA = phase === 'ready' ? 0.58 * pulse : 0.28 + (stars - 4) * 0.06;
        ctx.strokeStyle = 'rgba(255, 224, 150, ' + lineA.toFixed(3) + ')';
        ctx.lineWidth = phase === 'ready' ? 1.8 : 1.3;
        ctx.beginPath();
        for (let i = 0; i < _SAG_TEAPOT_EDGES.length; i++) {
            const a = _SAG_TEAPOT_EDGES[i][0];
            const b = _SAG_TEAPOT_EDGES[i][1];
            if (a < stars && b < stars) {
                ctx.moveTo(s.arcX[a], s.arcY[a]);
                ctx.lineTo(s.arcX[b], s.arcY[b]);
            }
        }
        ctx.stroke();
    }

    for (let i = 0; i < stars; i++) {
        const flash = s.starFlash[i];
        const sz = (26 + flash * 14) * pulse;
        ctx.globalAlpha = _sagClamp(0.92 * pulse + flash * 0.2, 0, 1);
        ctx.drawImage(spr.starGold, s.arcX[i] - sz * 0.5, s.arcY[i] - sz * 0.5, sz, sz);
    }
    ctx.restore();
}

// Public render hook: top layer for shockwaves, particles, star comets, and finisher hit constellation.
function _sagFxDrawOver(ctx) {
    const spr = _sagState.sprites;
    if (!spr) return;
    const s = _sagState;
    const lvl = _sagGfx();

    ctx.save();

    for (let i = 0; i < _SAG_FX_CAP; i++) {
        const f = s.fxPool[i];
        if (!f.active) continue;
        const u = 1 - f.life / f.max;
        const inv = 1 - u;

        if (f.kind === _SAG_K_STAR_FLY || f.kind === _SAG_K_EXTEND) {
            const e = _sagEaseInOutQuad(u);
            const omt = 1 - e;
            const x = omt * omt * f.x + 2 * omt * e * f.cx + e * e * f.tx;
            const y = omt * omt * f.y + 2 * omt * e * f.cy + e * e * f.ty;
            const r = f.kind === _SAG_K_EXTEND ? 26 : 22;
            if(lvl<=2&&!_sagReduced()){
                const q=Math.max(0,e-.18),m=1-q;
                const tx=m*m*f.x+2*m*q*f.cx+q*q*f.tx,ty=m*m*f.y+2*m*q*f.cy+q*q*f.ty;
                _sagDrawLance(ctx,spr,tx,ty,x,y,12,inv*.65);
            }
            ctx.globalAlpha = _sagClamp(inv * 1.4, 0, 1);
            ctx.drawImage(f.kind === _SAG_K_EXTEND ? spr.glowMint : spr.starGold, x - r, y - r, r * 2, r * 2);
        } else if (f.kind === _SAG_K_WAVE) {
            const r = f.r0 + (f.r1 - f.r0) * _sagEaseOutCubic(u);
            ctx.globalAlpha = inv * .52;
            ctx.strokeStyle = '#ffc857';
            ctx.lineWidth = 1.5 + inv * 4.5;
            ctx.beginPath();
            ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
            ctx.stroke();
        } else if (f.kind === _SAG_K_SPARK) {
            const r = f.r0 + (f.r1 - f.r0) * u;
            ctx.globalAlpha = inv * 0.85;
            ctx.drawImage(spr.starGold, f.x - r, f.y - r, r * 2, r * 2);
        } else if (f.kind === _SAG_K_CROSS) {
            const arm = f.r0 + (f.r1 - f.r0) * _sagEaseOutCubic(u);
            ctx.globalAlpha=inv*.70;ctx.strokeStyle='#fff6dc';ctx.lineWidth=1.1+inv*2.2;ctx.beginPath();
            const rays=lvl<=2?8:4;
            for(let j=0;j<rays;j++){
                const a=j*Math.PI*2/rays,dx=Math.cos(a),dy=Math.sin(a);
                ctx.moveTo(f.x+dx*arm*.22,f.y+dy*arm*.22);ctx.lineTo(f.x+dx*arm,f.y+dy*arm);
            }
            ctx.stroke();const gr=arm*.30;ctx.globalAlpha=inv*.55;
            ctx.drawImage(spr.glowGold,f.x-gr,f.y-gr,gr*2,gr*2);
        }
    }

    if (s.hitBurstActive) {
        const age = s.hitBurstAge;
        const expand = _sagEaseOutCubic(_sagClamp(age / 220, 0, 1));
        const fade = age < 280 ? 1 : _sagClamp(1 - (age - 280) / 480, 0, 1);

        if (fade > 0.01) {
            const x=s.hitBurstX,y=s.hitBurstY,r=s.hitBurstR*expand;
            if(lvl<=3){
                ctx.globalAlpha=fade*.65;ctx.strokeStyle='#b7ffed';ctx.lineWidth=1.3;
                ctx.beginPath();ctx.arc(x,y,r*.62,0,Math.PI*2);ctx.stroke();
                ctx.strokeStyle='#ffe3a0';ctx.lineWidth=2.2;
                for(let j=0;j<4;j++){
                    const ang=j*Math.PI/2+.18;
                    ctx.beginPath();ctx.arc(x,y,r*.82,ang,ang+.90);ctx.stroke();
                }
                if(lvl<=1){
                    ctx.globalAlpha=fade*.36;ctx.strokeStyle='#c1daff';ctx.lineWidth=.9;ctx.beginPath();
                    for(let j=0;j<24;j++){
                        const a=j*Math.PI/12,dx=Math.cos(a),dy=Math.sin(a);
                        ctx.moveTo(x+dx*r*.89,y+dy*r*.89);
                        ctx.lineTo(x+dx*r*(j%3===0?1:.94),y+dy*r*(j%3===0?1:.94));
                    }
                    ctx.stroke();
                }
            }
            ctx.globalAlpha = fade;
            if (age >= 70) {
                const lineA = fade * _sagClamp((age - 70) / 140, 0, 1) * 0.78;
                ctx.strokeStyle = 'rgba(255, 224, 150, ' + lineA.toFixed(3) + ')';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                for (let i = 0; i < _SAG_TEAPOT_EDGES.length; i++) {
                    const a = _SAG_TEAPOT_EDGES[i][0];
                    const b = _SAG_TEAPOT_EDGES[i][1];
                    ctx.moveTo(s.hitBurstX + s.hitBurstStarsX[a] * expand, s.hitBurstY + s.hitBurstStarsY[a] * expand);
                    ctx.lineTo(s.hitBurstX + s.hitBurstStarsX[b] * expand, s.hitBurstY + s.hitBurstStarsY[b] * expand);
                }
                ctx.stroke();
            }

            const starSz = 34 * (0.65 + 0.55 * fade);
            for (let i = 0; i < 8; i++) {
                const sx = s.hitBurstX + s.hitBurstStarsX[i] * expand;
                const sy = s.hitBurstY + s.hitBurstStarsY[i] * expand;
                ctx.drawImage(spr.starGold, sx - starSz * 0.5, sy - starSz * 0.5, starSz, starSz);
            }
        }
    }

    if (lvl <= 3) {
        for (let i = 0; i < _SAG_PT_CAP; i++) {
            const p = s.ptPool[i];
            if (!p.active) continue;
            const a = _sagClamp(p.life / p.max, 0, 1);
            ctx.globalAlpha = a * 0.85;
            const r = p.size * (0.6 + 0.5 * a);
            const disc = p.kind === 1 ? spr.glowBlue : (p.kind === 2 ? spr.glowMint : spr.glowGold);
            ctx.drawImage(disc, p.x - r * 2, p.y - r * 2, r * 4, r * 4);
        }
    }

    ctx.restore();
}

// Public render hook: autoshot crescent blade (strictly 1 drawImage per blade, caller wraps ctx.save).
function _sagFxDrawCrescent(ctx, shot) {
    const spr = _sagEnsureBake(ctx);
    const ang = Math.atan2(shot.vy, shot.vx);
    ctx.translate(shot.x, shot.y);
    ctx.rotate(ang);
    ctx.drawImage(spr.crescent, -24, -28, 48, 56);
}
