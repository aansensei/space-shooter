// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// render/enemy-marchosias.js: Marchosias, minion, barrier, sword, rain, and world VFX.

const _marchoHexArmorImg = new Image();
_marchoHexArmorImg.src = 'assets/images/game/enemies/marchosias/marchosias-hexagon-armor.webp';
_marchoHexArmorImg.decode().catch(() => {});

const _MARCH_PANEL_OFFSETS = [[-0.55, 0], [0.55, 0], [0, -0.55], [0, 0.55]];
const _MARCH_SHIELD_PIVOT_X = 65;
const _MARCH_SHIELD_PIVOT_Y = -110;
const _MARCH_SHIELD_REF_R = 120;
const _MARCH_WARD_PIVOT_X = 46;
const _MARCH_WARD_PIVOT_Y = -61;
const _MARCH_WARD_REF_R = 80;
const _MARCH_LAST_WARD_REF_R = 130;
const _MARCH_DRONE_CX = 48;
const _MARCH_DRONE_CY = 55;
const _MARCH_DRONE_REF_R = 46;
const _MARCH_SLOW_DASH = [6, 6];
const _MARCH_EMPTY_DASH = [];
let _marchVfxSeed = 0x4d415243;

// I keep cosmetic randomness separate from combat rolls.
function _marchVfxRandom() {
    _marchVfxSeed ^= _marchVfxSeed << 13;
    _marchVfxSeed ^= _marchVfxSeed >>> 17;
    _marchVfxSeed ^= _marchVfxSeed << 5;
    return (_marchVfxSeed >>> 0) / 4294967296;
}

function _marchReduced() { return !!window._fxOpts?.reducedMotion; }
function _marchSimTime() { return typeof _marchClock === 'number' ? _marchClock : 0; }
function _marchBright() { return typeof window._fxBrightMul === 'number' ? window._fxBrightMul : 1; }

// I bake the hexagon body once per radius and tier to avoid per-frame clipping.
const _marchoHexBodySpriteCache = {};
const _MARCHO_HEX_PAD = 30;
function _getMarchoHexBodySprite(r, hasArmor, hasBloom) {
    const key = r.toFixed(1) + '_' + (hasArmor ? 1 : 0) + '_' + (hasBloom ? 1 : 0);
    const cached = _marchoHexBodySpriteCache[key];
    if (cached) return cached;

    const size = Math.ceil((r + _MARCHO_HEX_PAD) * 2 / 2) * 2;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const cx = c.getContext('2d');
    cx.translate(size / 2, size / 2);

    cx.strokeStyle = '#00cc66'; cx.lineWidth = 2;
    cx.fillStyle = '#1a1a2e';
    cx.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        i === 0 ? cx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
            : cx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    cx.closePath(); cx.fill();
    if (hasArmor) {
        cx.save();
        cx.clip();
        const armorH = r * 2, armorW = r * Math.sqrt(3);
        cx.drawImage(_marchoHexArmorImg, -armorW / 2, -armorH / 2, armorW, armorH);
        cx.restore();
    }
    cx.stroke();

    if (hasBloom) {
        cx.save();
        cx.strokeStyle = 'rgba(0,255,150,0.35)';
        cx.lineWidth = 2.8;
        cx.shadowColor = '#00ffaa'; cx.shadowBlur = 3;
        cx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
            i === 0 ? cx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
                : cx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        cx.closePath(); cx.stroke();
        cx.shadowBlur = 0;
        cx.restore();
    }

    const sprite = { canvas: c, pad: size / 2 };
    _marchoHexBodySpriteCache[key] = sprite;
    return sprite;
}

// I bake all shared glow sprites, fallback shapes, and flashes once at load time.
const _marchSprites = (() => {
    function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }
    function makeRadialGlow(size, stops) {
        const c = canvas(size), g = c.getContext('2d'), half = size / 2;
        const grad = g.createRadialGradient(half, half, 0, half, half, half);
        for (let i = 0; i < stops.length; i++) grad.addColorStop(stops[i][0], stops[i][1]);
        g.fillStyle = grad; g.fillRect(0, 0, size, size);
        return c;
    }

    const sword = canvas(200), g = sword.getContext('2d'); g.translate(100, 100);
    g.fillStyle = 'rgba(255,100,28,0.06)'; g.beginPath(); g.arc(0, 0, 88, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ff9140'; g.lineWidth = 4;
    g.beginPath(); g.arc(0, 0, 85, -1.42, 1.42); g.stroke();
    g.strokeStyle = '#fff0c4'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, 81, -1.42, 1.42); g.stroke();
    g.fillStyle = '#12392f'; g.strokeStyle = '#ff9b45'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(88, 0); g.lineTo(-48, -22); g.lineTo(-24, 0); g.lineTo(-48, 22); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#d4fff1'; g.beginPath(); g.moveTo(86, 0); g.lineTo(-31, -5); g.lineTo(-22, 0); g.lineTo(-31, 5); g.closePath(); g.fill();
    g.strokeStyle = '#36edb0'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-22, 0); g.lineTo(-68, 0); g.moveTo(-36, -23); g.lineTo(-27, 0); g.lineTo(-36, 23); g.stroke();
    for (let i = 0; i < 7; i++) {
        const a = -1.2 + i * 0.4;
        g.save(); g.rotate(a); g.fillStyle = i % 2 ? '#aaffdc' : '#ffd48b';
        g.beginPath(); g.moveTo(80, -3); g.lineTo(88, 0); g.lineTo(79, 3); g.fill(); g.restore();
    }

    const shield = canvas(256), h = shield.getContext('2d'); h.translate(128, 128);
    h.strokeStyle = 'rgba(21,110,77,0.35)'; h.lineWidth = 16; h.beginPath(); h.arc(0, 0, 100, -Math.PI / 4, Math.PI / 4); h.stroke();
    for (let i = 0; i < 8; i++) {
        h.save(); h.rotate(-Math.PI / 4 + (i + 0.5) * Math.PI / 16);
        h.fillStyle = '#153d30'; h.strokeStyle = '#59efb6'; h.lineWidth = 1;
        h.beginPath(); h.moveTo(94, -7); h.lineTo(105, -6); h.lineTo(113, 0); h.lineTo(105, 6); h.lineTo(94, 7); h.closePath(); h.fill(); h.stroke();
        h.strokeStyle = '#baffdf'; h.beginPath(); h.moveTo(96, 0); h.lineTo(107, 0); h.stroke(); h.restore();
    }

    const ward = canvas(256); ward.getContext('2d').drawImage(shield, 0, 0);

    const fang = canvas(32), f = fang.getContext('2d');
    f.fillStyle = '#123d30'; f.strokeStyle = '#99ffce'; f.lineWidth = 1.5;
    f.beginPath(); f.moveTo(31, 16); f.lineTo(3, 4); f.lineTo(10, 16); f.lineTo(3, 28); f.closePath(); f.fill(); f.stroke();

    const ground = canvas(256), q = ground.getContext('2d'); q.translate(128, 128);
    q.fillStyle = 'rgba(35,15,11,0.42)'; q.beginPath(); q.arc(0, 0, 118, 0, Math.PI * 2); q.fill();
    q.strokeStyle = 'rgba(241,109,44,0.5)'; q.lineWidth = 1.2;
    for (let i = 0; i < 13; i++) {
        const a = i * 2.39996, r = 42 + (i % 4) * 18;
        q.save(); q.rotate(a); q.beginPath(); q.moveTo(12, 0); q.lineTo(r * 0.55, 5); q.lineTo(r * 0.7, -4); q.lineTo(r, 2); q.stroke(); q.restore();
    }

    function contact(edge, second) {
        const c = canvas(128), g = c.getContext('2d'); g.translate(64, 64);
        g.strokeStyle = edge; g.lineWidth = 4;
        g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.stroke();
        for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            g.strokeStyle = second; g.lineWidth = 2;
            g.beginPath(); g.arc(0, 0, 36, a + 0.07, a + 0.4); g.stroke();
            g.save(); g.rotate(a); g.fillStyle = edge;
            g.beginPath(); g.moveTo(40, 0); g.lineTo(48, -2.5); g.lineTo(58, 0); g.lineTo(48, 2.5); g.closePath(); g.fill(); g.restore();
        }
        return c;
    }
    const flash = contact('#27eab8', '#4fa5ff');
    const flashAmber = contact('#ffac32', '#f54a9b');
    const flashCyan = contact('#2ce7ff', '#8d61ff');
    const flashGold = contact('#ffd044', '#f97d38');

    // Pre-baked core gem + halo so _drawMarchosias uses zero per-frame gradients or shadowBlur.
    const core = canvas(192), cg = core.getContext('2d');
    const cHalo = cg.createRadialGradient(96, 96, 20, 96, 96, 96);
    cHalo.addColorStop(0, 'rgba(130,255,205,0.13)');
    cHalo.addColorStop(0.55, 'rgba(0,255,136,0.025)');
    cHalo.addColorStop(1, 'rgba(0,255,136,0)');
    cg.fillStyle = cHalo; cg.fillRect(0, 0, 192, 192);
    const cGem = cg.createRadialGradient(96, 96, 0, 96, 96, 48);
    cGem.addColorStop(0, '#9affd1');
    cGem.addColorStop(0.35, '#36c58e');
    cGem.addColorStop(0.7, '#075d43');
    cGem.addColorStop(1, '#004422');
    cg.fillStyle = cGem; cg.beginPath(); cg.arc(96, 96, 48, 0, Math.PI * 2); cg.fill();

    const aura = makeRadialGlow(192, [[0, 'rgba(0,255,136,0.16)'], [0.65, 'rgba(0,255,120,0.045)'], [1, 'rgba(0,255,120,0)']]);
    const mote = makeRadialGlow(24, [[0, '#ffffff'], [0.35, 'rgba(190,255,230,0.85)'], [1, 'rgba(0,255,136,0)']]);
    const minionCore = makeRadialGlow(64, [[0, '#ffffff'], [0.45, '#00ff88'], [1, 'rgba(0,100,50,0)']]);

    return { sword, shield, ward, fang, ground, flash, flashAmber, flashCyan, flashGold, core, aura, mote, minionCore };
})();

// I decode all Marchosias PNGs once into offscreen canvases.
const _marchSwordArt = {};
const _marchSwordPath = 'assets/images/game/enemies/marchosias/';
const _marchSwordFiles = [
    'sword-blade', 'sword-glow', 'slash-crescent', 'wind-shear', 'sword-trail',
    'charge-forge', 'launch-burst', 'impact-slash', 'cut-spark', 'rain-sword',
    'rain-sword-stuck', 'death-ground', 'shield-arc', 'shield-shard',
    'last-ward-ring', 'minion-drone', 'minion-ward'
];
let _marchSwordFlight = null;
for (const name of _marchSwordFiles) {
    const art = _marchSwordArt[name] = { image: new Image(), sprite: null, ready: false };
    art.image.src = _marchSwordPath + name + '.webp';
    art.image.decode().then(() => {
        const c = document.createElement('canvas');
        c.width = art.image.naturalWidth; c.height = art.image.naturalHeight;
        c.getContext('2d').drawImage(art.image, 0, 0);
        art.sprite = c; art.ready = true;
        if (!_marchSwordFlight && _marchSwordArt['sword-blade'].ready && _marchSwordArt['slash-crescent'].ready) {
            const flight = document.createElement('canvas'); flight.width = flight.height = 400;
            const g = flight.getContext('2d'); g.translate(200, 200); g.scale(2, 2);
            g.globalAlpha = 0.42;
            g.drawImage(_marchSwordArt['slash-crescent'].sprite, -90, -92, 180, 184);
            g.globalAlpha = 1;
            const blade = _marchSwordArt['sword-blade'].sprite, h = 176 * blade.height / blade.width;
            g.drawImage(blade, -88, -h / 2, 176, h);
            _marchSwordFlight = flight;
        }
    }).catch(() => {});
}

let _marchRuneSeal = null;
function _marchGetRuneSeal() {
    if (_marchRuneSeal) return _marchRuneSeal;
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.translate(128, 128);
    g.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        g.strokeStyle = i % 2 ? '#35edc1' : '#ffc454';
        g.beginPath(); g.arc(0, 0, 108, a + 0.025, a + Math.PI / 6 - 0.025); g.stroke();
        g.save(); g.rotate(a);
        g.beginPath(); g.moveTo(97, -4); g.lineTo(104, 0); g.lineTo(97, 4);
        g.moveTo(97, 0); g.lineTo(90, 0); g.moveTo(93, -3); g.lineTo(93, 3); g.stroke();
        g.fillStyle = '#c9f4df';
        g.beginPath(); g.moveTo(80, 0); g.lineTo(84, -2); g.lineTo(88, 0); g.lineTo(84, 2); g.closePath(); g.fill();
        g.restore();
    }
    g.strokeStyle = 'rgba(83,160,132,0.7)'; g.lineWidth = 0.8;
    for (let star = 0; star < 2; star++) {
        g.beginPath();
        for (let i = 0; i < 3; i++) {
            const a = i * Math.PI * 2 / 3 + star * Math.PI / 3;
            const x = Math.cos(a) * 72, y = Math.sin(a) * 72;
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath(); g.stroke();
    }
    _marchRuneSeal = c;
    return c;
}

let _marchSwordWake = null;
function _marchGetSwordWake() {
    if (_marchSwordWake) return _marchSwordWake;
    const ribbon = document.createElement('canvas'); ribbon.width = 320; ribbon.height = 192;
    const g = ribbon.getContext('2d'); g.translate(200, 96); g.lineWidth = 1.2;
    for (let side = -1; side <= 1; side += 2) {
        g.strokeStyle = side < 0 ? '#86dfc3' : '#d9aa74';
        g.beginPath(); g.moveTo(66, side * 24);
        g.bezierCurveTo(10, side * 70, -65, side * 46, -170, side * 20); g.stroke();
    }
    const spark = document.createElement('canvas'); spark.width = 16; spark.height = 8;
    const h = spark.getContext('2d'); h.fillStyle = '#c5e8d0';
    h.beginPath(); h.moveTo(0, 4); h.lineTo(9, 2); h.lineTo(16, 4); h.lineTo(9, 6); h.closePath(); h.fill();
    _marchSwordWake = { ribbon, spark };
    return _marchSwordWake;
}

function _marchDrawArt(name, x, y, width, height) {
    const art = _marchSwordArt[name];
    if (art && art.ready) ctx.drawImage(art.sprite, x, y, width, height);
    return !!(art && art.ready);
}

function _marchDrawBarrierArc(radius, alpha) {
    const art = _marchSwordArt['shield-arc'];
    ctx.globalAlpha = alpha;
    if (art && art.ready) {
        const scale = radius / _MARCH_SHIELD_REF_R;
        ctx.drawImage(art.sprite, _MARCH_SHIELD_PIVOT_X * scale, _MARCH_SHIELD_PIVOT_Y * scale,
            art.sprite.width * scale, art.sprite.height * scale);
    } else {
        const scale = radius / 100;
        ctx.drawImage(_marchSprites.shield, -128 * scale, -128 * scale, 256 * scale, 256 * scale);
    }
}

// I keep all transient Marchosias world VFX in capped pools driven by simulation deltaTime.
const _MARCH_MAX_SHOCKWAVES = 12;
const _MARCH_MAX_FLASHES = 48;
const _MARCH_MAX_TETHERS = 32;
const _MARCH_MAX_SHARDS = 64;
const _marchShockwaves = [];
const _marchFlashes = [];
const _marchTethers = [];
const _marchShards = [];
let _marchPlayerSlowFxMs = 0;

function _resetMarchosiasVfx() {
    _marchShockwaves.length = 0;
    _marchFlashes.length = 0;
    _marchTethers.length = 0;
    _marchShards.length = 0;
    _marchPlayerSlowFxMs = 0;
    _marchVfxSeed = 0x4d415243;
}
if (typeof _registerFxPoolReset === 'function') _registerFxPoolReset(_resetMarchosiasVfx);

function _marchPushFlash(x, y, angle, size, kind, dur) {
    if (_marchReduced() && kind !== 'lastStand' && kind !== 'wardBreak') return;
    if (_marchFlashes.length >= _MARCH_MAX_FLASHES) _marchFlashes.shift();
    _marchFlashes.push({ x, y, angle, size, kind, age: 0, dur });
}

function _marchPushShard(x, y, vx, vy, size, dur, gold) {
    if (_marchReduced()) return;
    const cap = (_mobPerf || _gfxLevel >= 2) ? 24 : _MARCH_MAX_SHARDS;
    if (_marchShards.length >= cap) _marchShards.shift();
    _marchShards.push({ x, y, vx, vy, rot: Math.atan2(vy, vx), vrot: (_marchVfxRandom() - 0.5) * 8, size, age: 0, dur, gold: !!gold });
}

function _marchVfxBarrierHit(enemy, x, y, kind) {
    if (!enemy) return;
    const hx = Number.isFinite(x) ? x : enemy.x;
    const hy = Number.isFinite(y) ? y : enemy.y;
    const ang = Math.atan2(hy - enemy.y, hx - enemy.x);
    const isLastWard = enemy.hp < enemy.maxHp * 0.30 && kind === 'soak';
    const flashKind = isLastWard ? 'gold' : kind === 'pierce' ? 'pierce' : kind === 'evade' ? 'evade' : 'soak';
    _marchPushFlash(hx, hy, ang, kind === 'pierce' ? 42 : 34, flashKind, kind === 'evade' ? 120 : 100);
    if (!_mobPerf && _gfxLevel < 2 && !_marchReduced() && kind === 'pierce') {
        _marchPushShard(hx, hy, Math.cos(ang) * 140, Math.sin(ang) * 140, 14, 240, true);
    }
}

function _marchVfxShockwave(x, y, range, slowedPlayer) {
    if (_marchShockwaves.length >= _MARCH_MAX_SHOCKWAVES) _marchShockwaves.shift();
    const maxR = Number.isFinite(range) ? range : 420;
    _marchShockwaves.push({ x, y, maxR, age: 0, dur: 520 });
    if (slowedPlayer) _marchPlayerSlowFxMs = 1000;
}

function _marchVfxSwordQueue(enemy, tx, ty, isFree) {
    if (!enemy || _marchReduced()) return;
    if (isFree) enemy._vfxFreeCastMs = 240;
    const ang = Math.atan2(ty - enemy.y, tx - enemy.x);
    const r = (enemy.size || 100) / 2;
    _marchPushFlash(enemy.x + Math.cos(ang) * r * 0.6, enemy.y + Math.sin(ang) * r * 0.6, ang, 38, isFree ? 'pierce' : 'soak', 110);
}

function _marchVfxLastStandSwords(enemy, count) {
    if (!enemy) return;
    enemy._vfxLastStandMs = 280;
    _marchPushFlash(enemy.x, enemy.y, 0, Math.max(85, enemy.size * 0.9), 'lastStand', 140);
    if (count > 0 && !_marchReduced()) {
        for (let i = 0; i < Math.min(6, count * 2); i++) {
            const a = (i / Math.min(6, count * 2)) * Math.PI * 2;
            _marchPushShard(enemy.x, enemy.y, Math.cos(a) * 180, Math.sin(a) * 180, 18, 360, true);
        }
    }
}

function _marchVfxSwordHit(x, y, angle, isPlayer) {
    _marchPushFlash(x, y, angle || 0, isPlayer ? 92 : 76, 'swordHit', 130);
    if (!_mobPerf && _gfxLevel < 2 && !_marchReduced()) {
        for (let i = 0; i < 4; i++) {
            const a = (angle || 0) + (i - 1.5) * 0.65;
            _marchPushShard(x, y, Math.cos(a) * 190, Math.sin(a) * 190, 15, 320, i % 2 === 0);
        }
    }
}

function _marchVfxMinionSplit(x0, y0, x1, y1, immediateHost, hasWard) {
    if (_marchTethers.length >= _MARCH_MAX_TETHERS) _marchTethers.shift();
    _marchTethers.push({ x0, y0, x1, y1, age: 0, dur: 320, kind: 'split', hasWard: !!hasWard });
    _marchPushFlash(x1, y1, Math.atan2(y1 - y0, x1 - x0), immediateHost ? 56 : 40, immediateHost ? 'latch' : 'soak', 120);
}

function _marchVfxParasiteLatch(x0, y0, host) {
    if (!host) return;
    if (_marchTethers.length >= _MARCH_MAX_TETHERS) _marchTethers.shift();
    _marchTethers.push({ x0, y0, x1: host.x, y1: host.y, age: 0, dur: 260, kind: 'latch', hasWard: false });
    _marchPushFlash(host.x, host.y, Math.atan2(host.y - y0, host.x - x0), Math.max(48, (host.size || 40) * 0.9), 'latch', 130);
}

function _updateMarchosiasVfx(deltaTime) {
    if (deltaTime <= 0) return;
    const sec = deltaTime / 1000;
    if (_marchPlayerSlowFxMs > 0) _marchPlayerSlowFxMs = Math.max(0, _marchPlayerSlowFxMs - deltaTime);

    for (let i = _marchShockwaves.length - 1; i >= 0; i--) {
        _marchShockwaves[i].age += deltaTime;
        if (_marchShockwaves[i].age >= _marchShockwaves[i].dur) _marchShockwaves.splice(i, 1);
    }
    for (let i = _marchFlashes.length - 1; i >= 0; i--) {
        _marchFlashes[i].age += deltaTime;
        if (_marchFlashes[i].age >= _marchFlashes[i].dur) _marchFlashes.splice(i, 1);
    }
    for (let i = _marchTethers.length - 1; i >= 0; i--) {
        _marchTethers[i].age += deltaTime;
        if (_marchTethers[i].age >= _marchTethers[i].dur) _marchTethers.splice(i, 1);
    }
    for (let i = _marchShards.length - 1; i >= 0; i--) {
        const s = _marchShards[i];
        s.age += deltaTime;
        if (s.age >= s.dur) { _marchShards.splice(i, 1); continue; }
        s.x += s.vx * sec; s.y += s.vy * sec;
        s.vx *= 0.94; s.vy *= 0.94;
        s.rot += s.vrot * sec;
    }

    if (typeof enemies !== 'undefined') {
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e || e.hp <= 0) continue;
            if (e.type === 'marchosias') {
                if (e._vfxFreeCastMs > 0) e._vfxFreeCastMs = Math.max(0, e._vfxFreeCastMs - deltaTime);
                if (e._vfxLastStandMs > 0) e._vfxLastStandMs = Math.max(0, e._vfxLastStandMs - deltaTime);
                if (e._vfxIbFlashMs > 0) e._vfxIbFlashMs = Math.max(0, e._vfxIbFlashMs - deltaTime);
                if (e._vfxWardDotMs > 0) e._vfxWardDotMs = Math.max(0, e._vfxWardDotMs - deltaTime);
            }
        }
    }
}

function _drawMarchosias(enemy) {
    const now = _marchSimTime();
    const r = enemy.size / 2;
    const low = _mobPerf || _gfxLevel >= 2;
    const reduced = _marchReduced();
    const bright = _marchBright();

    // I detect core.js timestamp changes here so Iron Body and DoT-ward flashes run on sim deltaTime.
    if (enemy._ironBodyHitAt && enemy._ironBodyHitAt !== enemy._vfxLastIbHitAt) {
        enemy._vfxLastIbHitAt = enemy._ironBodyHitAt;
        enemy._vfxIbFlashMs = 150;
        _marchPushFlash(enemy.x, enemy.y, 0, r * 1.45, 'gold', 130);
        if (!low && !reduced) {
            for (let k = 0; k < 4; k++) {
                const ka = k * Math.PI / 2 + (now * 0.003);
                _marchPushShard(enemy.x + Math.cos(ka) * r * 0.6, enemy.y + Math.sin(ka) * r * 0.6, Math.cos(ka) * 145, Math.sin(ka) * 145, 13, 280, true);
            }
        }
    }
    if (enemy._lastWardSparkAt && enemy._lastWardSparkAt !== enemy._vfxLastWardDotAt) {
        enemy._vfxLastWardDotAt = enemy._lastWardSparkAt;
        enemy._vfxWardDotMs = 150;
        _marchPushFlash(enemy.x, enemy.y, 0, r * 1.25, 'evade', 110);
    }

    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    // Spawn arrival ritual (contracting charge-forge + jade hex + 110ms core flash).
    if (enemy._marchSpawnMs > 0) {
        const sp = Math.max(0, Math.min(1, 1 - enemy._marchSpawnMs / 650));
        const ease = 1 - Math.pow(1 - sp, 3);
        const sScale = 1.75 - ease * 0.75;
        ctx.save();
        ctx.globalAlpha = (1 - sp * 0.7) * 0.85;
        if (!reduced) ctx.rotate((1 - ease) * 0.9);
        const fSize = r * 2.5 * sScale;
        _marchDrawArt('charge-forge', -fSize / 2, -fSize / 2, fSize, fSize);
        ctx.restore();
        if (sp < 0.24 && !reduced) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (1 - sp / 0.24) * 0.75 * bright;
            const fs = r * (1.2 + sp * 3.5);
            ctx.drawImage(_marchSprites.flash, -fs, -fs, fs * 2, fs * 2);
            ctx.restore();
        }
    }

    // Outer pulsing aura via cached sprite (zero shadowBlur).
    const haloA = reduced ? 0.12 : 0.1 + 0.025 * Math.sin(now / 650);
    const haloR = r + 22;
    ctx.globalAlpha = haloA;
    ctx.drawImage(_marchSprites.aura, -haloR, -haloR, haloR * 2, haloR * 2);
    ctx.globalAlpha = 1;

    const CORE_TICK_MS = 1000;
    const _tickPhase = (now % CORE_TICK_MS) / CORE_TICK_MS;
    const _tickPulse = reduced ? 0.15 : Math.exp(-_tickPhase * 6);

    const _hexHasArmor = !_mobPerf && _marchoHexArmorImg.complete && _marchoHexArmorImg.naturalWidth > 0;
    const _hexHasBloom = _gfxLevel < 1;
    const _hexSprite = _getMarchoHexBodySprite(r, _hexHasArmor, _hexHasBloom);
    ctx.drawImage(_hexSprite.canvas, -_hexSprite.pad, -_hexSprite.pad);

    // Circuit traces with simulated glow stroke instead of shadowBlur.
    for (let pass = low ? 1 : 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0
            ? `rgba(0,255,150,${0.18 + _tickPulse * 0.24})`
            : `rgba(0,220,120,${0.5 + _tickPulse * 0.4})`;
        ctx.lineWidth = pass === 0 ? 3.5 : 1;
        for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2 - Math.PI / 6;
            const ex = Math.cos(a) * r, ey = Math.sin(a) * r;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
            const midX = ex * 0.55, midY = ey * 0.55;
            const perpA = a + Math.PI / 2;
            const stubLen = r * 0.14;
            ctx.beginPath();
            ctx.moveTo(midX - Math.cos(perpA) * stubLen, midY - Math.sin(perpA) * stubLen);
            ctx.lineTo(midX + Math.cos(perpA) * stubLen, midY + Math.sin(perpA) * stubLen);
            ctx.stroke();
            if (pass === 1) {
                ctx.fillStyle = `rgba(150,255,200,${0.5 + _tickPulse * 0.5})`;
                ctx.beginPath(); ctx.arc(midX, midY, 1.6, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, Math.PI * 2); ctx.fill();
            }
        }
    }

    // Rotating gear-teeth ring.
    ctx.save();
    ctx.rotate(reduced ? 0 : now / 2500);
    ctx.strokeStyle = 'rgba(0,180,80,0.6)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
        ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98);
        ctx.stroke();
    }
    ctx.restore();

    // Core gem via pre-baked sprite (zero per-frame gradient or shadowBlur).
    const _coreR = r * 0.32 * (1 + _tickPulse * 0.22);
    const coreDrawR = _coreR * 2;
    ctx.drawImage(_marchSprites.core, -coreDrawR, -coreDrawR, coreDrawR * 2, coreDrawR * 2);
    if (!low && _tickPulse > 0.35) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (_tickPulse - 0.35) * 0.65 * bright;
        ctx.drawImage(_marchSprites.flash, -_coreR * 1.6, -_coreR * 1.6, _coreR * 3.2, _coreR * 3.2);
        ctx.restore();
    }

    // Waveform oscilloscope ring.
    ctx.strokeStyle = `rgba(160,255,215,${0.35 + _tickPulse * 0.5})`;
    ctx.lineWidth = 1.2;
    const waveR = r * 0.44;
    const waveSegs = low ? 16 : 24;
    ctx.beginPath();
    for (let i = 0; i <= waveSegs; i++) {
        const wa = (i / waveSegs) * Math.PI * 2;
        const wobble = reduced ? 0 : Math.sin(wa * 6 + now / 90) * (1.5 + _tickPulse * 2.5);
        const wr = waveR + wobble;
        const wx = Math.cos(wa) * wr, wy = Math.sin(wa) * wr;
        i === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy);
    }
    ctx.closePath();
    ctx.stroke();

    if (!_mobPerf && !reduced) {
        const _tickIndex = Math.floor(now / CORE_TICK_MS);
        const _branchCount = _gfxLevel < 1 ? 7 : 4;
        ctx.strokeStyle = `rgba(215,255,235,${_tickPulse * 0.85})`;
        ctx.lineWidth = 1.3;
        for (let bi = 0; bi < _branchCount; bi++) {
            const seed = Math.abs(Math.sin(_tickIndex * 91.7 + bi * 13.1)) % 1;
            let px = 0, py = 0, pa = seed * Math.PI * 2;
            const branchLen = r * (0.45 + 0.35 * seed);
            ctx.beginPath(); ctx.moveTo(px, py);
            for (let s = 0; s < 3; s++) {
                pa += (seed * 12.9 % 1 - 0.5) * 0.9;
                px += Math.cos(pa) * (branchLen / 3);
                py += Math.sin(pa) * (branchLen / 3);
                ctx.lineTo(px, py);
            }
            ctx.stroke();
        }

        if (_gfxLevel < 1) {
            const moteAlpha = 0.7 + _tickPulse * 0.3;
            for (let mo = 0; mo < 6; mo++) {
                const moA = now / 700 + (mo / 6) * Math.PI * 2;
                const moR = r * 0.4 + Math.sin(now / 220 + mo) * r * 0.03;
                const mx = Math.cos(moA) * moR, my = Math.sin(moA) * moR;
                ctx.globalAlpha = moteAlpha;
                ctx.drawImage(_marchSprites.mote, mx - 7, my - 7, 14, 14);
            }
            ctx.globalAlpha = 1;
        }
    }

    // Panel detail rectangles using module-level offset table (zero allocation).
    ctx.strokeStyle = 'rgba(0,220,100,0.4)'; ctx.lineWidth = 1;
    const panelW = r * 0.35, panelH = r * 0.18;
    for (let pi = 0; pi < _MARCH_PANEL_OFFSETS.length; pi++) {
        const px = r * _MARCH_PANEL_OFFSETS[pi][0];
        const py = r * _MARCH_PANEL_OFFSETS[pi][1];
        ctx.strokeRect(px - panelW / 2, py - panelH / 2, panelW, panelH);
    }

    // Low HP rage shimmer + subtle forged amber embers.
    const marHpPct = enemy.hp / enemy.maxHp;
    if (marHpPct < 0.3 && !reduced) {
        const rageCount = low ? 3 : 6;
        const rageAlpha = (0.3 - marHpPct) / 0.3;
        for (let ri = 0; ri < rageCount; ri++) {
            const ra = now / 300 + ri * Math.PI * 2 / rageCount;
            const rd = r * 0.86 + Math.sin(now / 130 + ri * 1.3) * r * 0.18;
            const ex = Math.cos(ra) * rd, ey = Math.sin(ra) * rd;
            ctx.globalAlpha = rageAlpha * (0.5 + 0.4 * Math.sin(now / 80 + ri));
            ctx.drawImage(ri % 2 === 0 ? _marchSprites.mote : _marchSprites.flashAmber, ex - 7, ey - 7, 14, 14);
        }
        ctx.globalAlpha = 1;
    }

    // Normal bullet dual muzzle flash (150ms sim-timed).
    if (enemy._marchShotFxMs > 0) {
        const sp = 1 - enemy._marchShotFxMs / 150;
        const shotA = enemy._marchShotAngle || 0;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let s = -1; s <= 1; s += 2) {
            const ma = shotA + s * 0.09;
            const mx = Math.cos(ma) * r * 0.88, my = Math.sin(ma) * r * 0.88;
            const fs = 14 + sp * 14;
            ctx.globalAlpha = (1 - sp) * (reduced ? 0.2 : 0.8) * bright;
            ctx.drawImage(_marchSprites.flashAmber, mx - fs, my - fs, fs * 2, fs * 2);
            if (!low && !reduced) {
                ctx.save(); ctx.translate(mx, my); ctx.rotate(ma);
                _marchDrawArt('cut-spark', -fs * 0.5, -fs * 0.5, fs, fs);
                ctx.restore();
            }
        }
        ctx.restore();
    }

    // Pressure clock free-cast pulse.
    if (enemy._vfxFreeCastMs > 0 && !reduced) {
        const p = 1 - enemy._vfxFreeCastMs / 240;
        ctx.save();
        ctx.strokeStyle = '#ffad5d';
        ctx.globalAlpha = (1 - p) * 0.7;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, r * (0.4 + p * 0.8), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }

    // 1% HP Last Stand surge ring.
    if (enemy._vfxLastStandMs > 0) {
        const p = 1 - enemy._vfxLastStandMs / 280;
        ctx.save();
        ctx.strokeStyle = '#ffd46b';
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, r * (reduced ? 1.1 : 0.6 + p * 1.6), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }

    // Iron Body orbital armor sigils around Marchosias when layers are active.
    if (enemy.ironBodyHits > 0 && !enemy._deathPhase) {
        const n = Math.min(7, enemy.ironBodyHits);
        const ibR = r + 9;
        for (let k = 0; k < n; k++) {
            const a = (reduced ? 0 : now / 1400) + (k / n) * Math.PI * 2;
            const nx = Math.cos(a) * ibR, ny = Math.sin(a) * ibR;
            ctx.save(); ctx.translate(nx, ny); ctx.rotate(a);
            ctx.fillStyle = '#2a2216'; ctx.strokeStyle = '#ffd46b'; ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(6, 0); ctx.lineTo(0, -4); ctx.lineTo(-5, 0); ctx.lineTo(0, 4);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.restore();
        }
        if (enemy._vfxIbFlashMs > 0) {
            const p = 1 - enemy._vfxIbFlashMs / 150;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (1 - p) * 0.85 * bright;
            ctx.strokeStyle = '#fff1c4';
            ctx.lineWidth = 3 * (1 - p * 0.5);
            ctx.beginPath();
            for (let i = 0; i <= 6; i++) {
                const a = i * Math.PI / 3 - Math.PI / 6;
                const hx = Math.cos(a) * (r + 8 + p * 16), hy = Math.sin(a) * (r + 8 + p * 16);
                i === 0 ? ctx.moveTo(hx, hy) : ctx.lineTo(hx, hy);
            }
            ctx.stroke();
            ctx.restore();
        }
        if (enemy._vfxWardDotMs > 0 && !reduced) {
            const p = 1 - enemy._vfxWardDotMs / 150;
            ctx.save();
            ctx.strokeStyle = '#7fe6ff';
            ctx.globalAlpha = (1 - p) * 0.75;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, r + 6 + p * 14, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }
    }

    ctx.restore();

    _drawMarchBarrier(enemy, r);
    _drawMarchCharge(enemy, r);
    _drawMarchCounters(enemy, r);

    // HP bar (kept identical).
    const bw2 = enemy.size * 0.9, bh2 = 6;
    const bx2 = enemy.x - bw2 / 2, by2 = enemy.y - r - 12;
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(bx2 - 1, by2 - 1, bw2 + 2, bh2 + 2);
    ctx.fillStyle = '#222'; ctx.fillRect(bx2, by2, bw2, bh2);
    const hpPct = enemy.hp / enemy.maxHp;
    ctx.fillStyle = hpPct > 0.5 ? '#00ff88' : hpPct > 0.25 ? '#ffaa00' : '#ff3300';
    ctx.fillRect(bx2, by2, bw2 * hpPct, bh2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.strokeRect(bx2, by2, bw2, bh2);
}

function _drawMarchosiasMinion(enemy) {
    const now = _marchSimTime();
    const r = enemy.size / 2;
    const low = _mobPerf || _gfxLevel >= 2;
    const reduced = _marchReduced();
    const bright = _marchBright();

    // Detect ward damage/break without touching entities/core.js.
    if (enemy._miniBarrier) {
        if (enemy._vfxPrevWardShield !== undefined && enemy.shield < enemy._vfxPrevWardShield) {
            if (enemy.shield <= 0) {
                _marchPushFlash(enemy.x, enemy.y, 0, r * 2.2, 'wardBreak', 130);
                _marchPushShard(enemy.x, enemy.y, (_marchVfxRandom() - 0.5) * 140, (_marchVfxRandom() - 0.5) * 140, 12, 260, false);
            } else {
                _marchPushFlash(enemy.x, enemy.y, 0, r * 1.4, 'soak', 90);
            }
        }
        enemy._vfxPrevWardShield = enemy.shield;
    }

    const frenzy = typeof _marchosiasMinionFrenzy === 'function' ? _marchosiasMinionFrenzy(enemy) : 1;
    const frenzyNorm = Math.max(0, Math.min(1, (frenzy - 1) / 0.5));

    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    // Frenzy overdrive aura + trail wisps as minion HP drops.
    if (frenzyNorm > 0.1 && !low && !reduced && typeof player !== 'undefined') {
        const angToPlayer = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        ctx.save();
        ctx.rotate(angToPlayer);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = frenzyNorm * 0.45 * bright;
        ctx.drawImage(_marchSprites.flashAmber, -r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
        ctx.globalAlpha = frenzyNorm * 0.55;
        _marchDrawArt('wind-shear', -r * 2.2, -r * 0.7, r * 1.8, r * 1.4);
        ctx.restore();
    }

    // Sim-timed strobe ring to keep hunting minions visible in chaos.
    const _blinkA = reduced ? 0.92 : 0.55 + 0.45 * Math.abs(Math.sin(now / 220));
    if (_blinkA > 0.85) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = frenzyNorm > 0.35
            ? `rgba(255,165,70,${(_blinkA - 0.85) * 3.5})`
            : `rgba(0,255,136,${(_blinkA - 0.85) * 3.5})`;
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    // Forged iron demon-drone chassis PNG (fallback to crisp vector triangle).
    const droneArt = _marchSwordArt['minion-drone'];
    if (droneArt && droneArt.ready) {
        const scale = r / _MARCH_DRONE_REF_R;
        ctx.drawImage(
            droneArt.sprite,
            -_MARCH_DRONE_CX * scale,
            -_MARCH_DRONE_CY * scale,
            droneArt.sprite.width * scale,
            droneArt.sprite.height * scale
        );
    } else {
        const pulse = 0.8 + 0.2 * Math.sin(now / 200);
        ctx.fillStyle = '#0d1f17';
        ctx.strokeStyle = `rgba(0,200,80,${pulse * _blinkA})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.87, r * 0.5);
        ctx.lineTo(-r * 0.87, r * 0.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.drawImage(_marchSprites.minionCore, -r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
    }

    // Minion Ward facing the player.
    if (enemy._miniBarrier && enemy.shield > 0 && typeof player !== 'undefined') {
        const wa = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        const hp = Math.min(1, enemy.shield / (enemy.maxHp * 0.5));
        const wr = r + 8;
        ctx.save(); ctx.rotate(wa); ctx.globalAlpha = 0.5 + 0.5 * hp;
        const wardArt = _marchSwordArt['minion-ward'];
        if (wardArt && wardArt.ready) {
            const scale = wr / _MARCH_WARD_REF_R;
            ctx.drawImage(
                wardArt.sprite,
                _MARCH_WARD_PIVOT_X * scale,
                _MARCH_WARD_PIVOT_Y * scale,
                wardArt.sprite.width * scale,
                wardArt.sprite.height * scale
            );
        } else {
            const scale = wr / 100;
            ctx.drawImage(_marchSprites.ward, -128 * scale, -128 * scale, 256 * scale, 256 * scale);
        }
        ctx.restore();
    }

    // 3 orbiting micro-motes via cached sprite (zero shadowBlur).
    const moteR = r * 0.72;
    if (!low && !reduced) for (let d = 0; d < 3; d++) {
        const da = now / 600 + d * Math.PI * 2 / 3;
        const mx = Math.cos(da) * moteR, my = Math.sin(da) * moteR;
        ctx.drawImage(_marchSprites.mote, mx - 5, my - 5, 10, 10);
    }

    ctx.restore();
}

// I decode and resize each PNG once; Sword art is kept intact and only accented.
function _drawMarchSwordForge(p, radius, low, reduced) {
    if (!_marchSwordArt['sword-blade'].ready || !_marchSwordArt['charge-forge'].ready) {
        const size = 36 + p * 48;
        ctx.globalAlpha = 0.2 + p * 0.6;
        ctx.drawImage(_marchSprites.sword, -size / 2, -size / 2, size, size);
        return;
    }
    const ease = 1 - Math.pow(1 - p, 3), ring = radius * (reduced ? 2 : 2.9 - ease * 0.8);
    ctx.save();
    if (!reduced) ctx.rotate(-0.22 * (1 - ease));
    ctx.globalAlpha = 0.2 + ease * 0.23;
    _marchDrawArt('charge-forge', -ring / 2, -ring / 2, ring, ring);
    ctx.globalAlpha = 0.45 + ease * 0.4;
    ctx.drawImage(_marchGetRuneSeal(), -ring / 2, -ring / 2, ring, ring);
    ctx.restore();
    ctx.save(); ctx.scale(0.45 + ease * 0.3, 0.45 + ease * 0.3);
    ctx.beginPath(); ctx.rect(-88, -52, 176 * ease, 104); ctx.clip();
    const image = _marchSwordArt['sword-blade'].sprite, height = 176 * image.height / image.width;
    ctx.globalAlpha = 0.4 + ease * 0.6;
    ctx.drawImage(image, -88, -height / 2, 176, height);
    if (p > 0.86) {
        ctx.globalAlpha = (p - 0.86) / 0.14 * 0.8;
        _marchDrawArt('sword-glow', -88, -height / 2, 176, height);
    }
    ctx.restore();
    if (!low && !reduced) for (let k = 0; k < 6; k++) {
        const phase = (p * 2.4 + k / 6) % 1, angle = k * Math.PI / 3 + 0.15 * k;
        const distance = radius * (1.8 - phase * 1.25), size = 7 + phase * 8;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
        _marchDrawArt('cut-spark', Math.cos(angle) * distance - size / 2, Math.sin(angle) * distance - size / 2, size, size);
    }
    // Peak ignition glint right before Sword launch.
    if (p > 0.88 && !reduced) {
        const gp = (p - 0.88) / 0.12;
        const bright = _marchBright();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.sin(gp * Math.PI) * 0.72 * bright;
        const gs = radius * (0.65 + gp * 0.45);
        ctx.drawImage(_marchSprites.flashAmber, -gs, -gs, gs * 2, gs * 2);
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = '#fff0c4';
        ctx.globalAlpha = (1 - gp) * 0.65;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, radius * (1.5 - gp * 0.9), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }
}

function _drawMarchoBlade(blade) {
    const reduced = _marchReduced(), low = _mobPerf || _gfxLevel >= 2, bright = _marchBright();
    if (!blade.active) {
        const p = Math.max(0, Math.min(1, 1 - blade.delay / MARCH_SWORD_WINDUP_MS));
        ctx.save(); ctx.translate(blade.x, blade.y); ctx.rotate(blade.angle);
        _drawMarchSwordForge(p, 48, low, reduced);
        ctx.restore(); return;
    }
    const angle = Math.atan2(blade.vy, blade.vx), r = blade.radius || MARCH_SWORD_RADIUS, age = blade._age || 0;
    if (age < 180 && !reduced) {
        const p = age / 180, size = 65 + (1 - Math.pow(1 - p, 3)) * 120;
        const ox = Number.isFinite(blade.originX) ? blade.originX : blade.x;
        const oy = Number.isFinite(blade.originY) ? blade.originY : blade.y;
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(angle);
        ctx.globalAlpha = (1 - p) * (low ? 0.35 : 0.65);
        _marchDrawArt('launch-burst', -size / 2, -size / 2, size, size);
        // Additive muzzle flash + side shock wings on launch.
        if (age < 120) {
            const fp = age / 120;
            const fs = 52 + fp * 44;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (1 - fp) * 0.78 * bright;
            ctx.drawImage(_marchSprites.flashAmber, -fs * 0.7, -fs * 0.7, fs * 1.4, fs * 1.4);
            if (!low) {
                ctx.globalAlpha = (1 - fp) * 0.5;
                _marchDrawArt('impact-slash', -fs * 0.65, -fs * 0.65, fs * 1.3, fs * 1.3);
            }
        }
        ctx.restore();
    }
    ctx.save(); ctx.translate(blade.x, blade.y); ctx.rotate(angle);
    if (_marchSwordFlight) {
        ctx.globalAlpha = low ? 0.1 : 0.16;
        _marchDrawArt('sword-trail', -175, -16, 150, 32);
        if (!low) {
            ctx.save();
            if (!reduced) ctx.rotate(-age * 0.0007);
            ctx.globalAlpha = 0.8;
            ctx.drawImage(_marchGetRuneSeal(), -r, -r, r * 2, r * 2);
            ctx.restore();
        }
        if (!low && !reduced) {
            const wake = _marchGetSwordWake();
            ctx.globalAlpha = 0.32 + Math.sin(age / 240) * 0.1;
            ctx.drawImage(wake.ribbon, -200, -96);
            if (_gfxLevel === 0) for (let k = 0; k < 3; k++) {
                const t = (age / 240 + k / 3) % 1;
                const x = -42 - t * 130, y = (k % 2 ? -1 : 1) * (13 + k * 8);
                ctx.globalAlpha = Math.sin(t * Math.PI) * 0.65;
                ctx.drawImage(wake.spark, x - 5, y - 2, 10, 4);
            }
        }
        ctx.globalAlpha = 1; ctx.drawImage(_marchSwordFlight, -100, -100, 200, 200);
        if (!low && _marchSwordArt['sword-glow'].ready) {
            const glow = _marchSwordArt['sword-glow'].sprite, h = 176 * glow.height / glow.width;
            ctx.globalAlpha = reduced ? 0.08 : 0.09 + Math.sin(age / 130) * 0.025;
            ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow, -88, -h / 2, 176, h);
            ctx.globalCompositeOperation = 'source-over';
        }
    } else {
        ctx.globalAlpha = 1; ctx.drawImage(_marchSprites.sword, -100, -100, 200, 200);
    }
    // I retain the entire circular collision boundary, including the rear half.
    ctx.strokeStyle = '#ffae68'; ctx.globalAlpha = low ? 0.5 : 0.48; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    if (!low && !reduced) {
        ctx.strokeStyle = '#b6ffe5'; ctx.lineWidth = 1;
        ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.ellipse(14, 0, 77, 86, 0, -1.1, 1.1); ctx.stroke();
        for (let i = 0; i < 8; i++) {
            const p = (age / (135 + i * 13) + i * 0.19) % 1, side = i % 2 ? 1 : -1;
            const x = 80 - p * 250, y = side * (37 + i * 4 + p * p * 24);
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.55;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8 - p * 22, y + side * 3); ctx.stroke();
        }
    }
    ctx.restore();
}

function _drawMarchoDeathBurst(burst) {
    const p = 1 - burst.lifetime / burst.maxLifetime, r = burst.size / 2;
    const ease = 1 - Math.pow(1 - p, 3);
    const low = _mobPerf || _gfxLevel >= 2, reduced = _marchReduced(), bright = _marchBright();
    ctx.save(); ctx.translate(burst.x, burst.y);

    // Phase 1: short additive white-turquoise-amber core flash + impact rays.
    if (p < 0.24 && !reduced) {
        const fp = p / 0.24;
        const size = r * (0.7 + fp * 2.5);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - fp) * 0.85 * bright;
        ctx.drawImage(_marchSprites.flash, -size, -size, size * 2, size * 2);
        ctx.drawImage(_marchSprites.flashAmber, -size * 0.75, -size * 0.75, size * 1.5, size * 1.5);
        ctx.restore();
    }
    if (p < 0.45 && !low && !reduced) {
        const sp = p / 0.45;
        const gSize = r * (1.2 + sp * 1.6);
        ctx.globalAlpha = (1 - sp) * 0.45;
        _marchDrawArt('death-ground', -gSize, -gSize, gSize * 2, gSize * 2);
        const iSize = r * (1.5 + sp * 2.6);
        ctx.globalAlpha = (1 - sp) * 0.75;
        _marchDrawArt('impact-slash', -iSize / 2, -iSize / 2, iSize, iSize);
    }

    // Phase 2: expanding turquoise hex shockwave + forged shards flying outward.
    const radius = r * (0.4 + (reduced ? 0.3 : ease * 2.8));
    ctx.globalAlpha = (1 - p) * 0.8;
    ctx.strokeStyle = '#8effce'; ctx.lineWidth = low ? 1.5 : 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
        const a = i * Math.PI / 3 - Math.PI / 6;
        const x = Math.cos(a) * radius, y = Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const count = low ? 4 : 8;
    const shardArt = _marchSwordArt['shield-shard'];
    for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count - Math.PI / 6;
        ctx.save(); ctx.rotate(angle);
        ctx.translate(r * (0.55 + (reduced ? 0 : ease * 2.4)), 0);
        if (!reduced) ctx.rotate(p * (i % 2 ? 2.4 : -2.4));
        ctx.globalAlpha = 1 - p;
        if (shardArt && shardArt.ready && i % 2 === 0) {
            const ss = r * 0.58;
            ctx.drawImage(shardArt.sprite, -ss / 2, -ss * 0.38, ss, ss * 0.77);
        } else {
            ctx.drawImage(_marchSprites.fang, -r * 0.25, -r * 0.25, r * 0.5, r * 0.5);
        }
        ctx.restore();
    }

    // Phase 3: lingering amber ember ring aftermath.
    if (!low && !reduced) {
        ctx.globalAlpha = (1 - p) * 0.55;
        ctx.strokeStyle = '#ffad5d'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, r * (0.35 + ease * 3.4), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
}

function _drawMarchoBarrierBurst(burst) {
    const p = 1 - burst.lifetime / burst.maxLifetime;
    const ease = 1 - Math.pow(1 - p, 3);
    const reduced = _marchReduced(), low = _mobPerf || _gfxLevel >= 2, bright = _marchBright();
    const count = low ? 4 : (burst.fullCycle ? 10 : 7);
    const radius = burst.size / 2 + 16;
    ctx.save(); ctx.translate(burst.x, burst.y);

    // Burst 1: 110ms additive arc flash at shatter moment.
    if (p < 0.2 && !reduced) {
        const fp = p / 0.2;
        ctx.save();
        ctx.rotate(burst.angle);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - fp) * 0.85 * bright;
        const fImg = burst.fullCycle ? _marchSprites.flashGold : _marchSprites.flash;
        const fs = radius * (0.9 + fp * 0.7);
        ctx.drawImage(fImg, radius * 0.7 - fs * 0.6, -fs * 0.6, fs * 1.2, fs * 1.2);
        if (burst.fullCycle && !low) {
            const is = radius * (1.8 + fp * 1.4);
            _marchDrawArt('impact-slash', -is / 2, -is / 2, is, is);
        }
        ctx.restore();
    }

    // Expanding shatter ring (double ring on full 5-sword cycle).
    ctx.strokeStyle = burst.fullCycle ? '#ffd47c' : '#92ffd2';
    ctx.globalAlpha = (1 - p) * 0.78;
    ctx.lineWidth = burst.fullCycle ? 3.2 : 1.8;
    ctx.beginPath(); ctx.arc(0, 0, radius + ease * (burst.fullCycle ? 78 : 34), 0, Math.PI * 2); ctx.stroke();

    if (burst.fullCycle && !low) {
        ctx.strokeStyle = '#92ffd2';
        ctx.globalAlpha = (1 - p) * 0.55;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, radius + ease * 46, 0, Math.PI * 2); ctx.stroke();
    }

    // Tangentially flying forged shield-shards.
    const shardArt = _marchSwordArt['shield-shard'];
    for (let i = 0; i < count; i++) {
        const spread = burst.fullCycle ? Math.PI * 1.4 : Math.PI * 0.75;
        const angle = burst.angle - spread / 2 + (i + 0.5) * spread / count;
        ctx.save(); ctx.rotate(angle);
        ctx.translate(radius + (reduced ? 0 : ease * (burst.fullCycle ? 76 : 48)), 0);
        if (!reduced) ctx.rotate(p * (i % 2 ? 2.2 : -2.2));
        ctx.globalAlpha = (1 - p) * 0.92;
        if (shardArt && shardArt.ready) {
            const w = burst.fullCycle ? 28 : 22;
            const h = w * shardArt.sprite.height / shardArt.sprite.width;
            ctx.drawImage(shardArt.sprite, -w / 2, -h / 2, w, h);
        } else {
            ctx.drawImage(_marchSprites.fang, -12, -7, 24, 14);
        }
        ctx.restore();
    }
    ctx.restore();
}

function _drawMarchBarrier(enemy, r) {
    const now = _marchSimTime();
    const low = _mobPerf || _gfxLevel >= 2, reduced = _marchReduced(), bright = _marchBright();
    const radius = r + 16;
    const hp = enemy.arcBarrier && enemy.arcBarrier.hp > 0 ? enemy.arcBarrier.hp / enemy.arcBarrier.maxHp : 0;
    const angle = enemy.arcBarrier ? enemy.arcBarrier.angle : 0;
    const shieldArt = _marchSwordArt['shield-arc'];

    // Trigger a one-shot activation pulse when Marchosias first enters Last Ward.
    const inLastWard = hp > 0 && enemy.hp < enemy.maxHp * 0.30;
    if (inLastWard && !enemy._vfxLastWardOn) {
        enemy._vfxLastWardOn = true;
        _marchPushFlash(enemy.x, enemy.y, 0, radius * 2.1, 'gold', 140);
    } else if (!inLastWard) {
        enemy._vfxLastWardOn = false;
    }

    ctx.save(); ctx.translate(enemy.x, enemy.y);
    if (hp > 0) {
        ctx.save(); ctx.rotate(angle);
        _marchDrawBarrierArc(radius, 0.45 + hp * 0.55);

        // Evade ghost afterimages so dodge is visibly distinct from a normal soak.
        if (enemy._barrierHitMs > 0 && enemy._barrierHitKind === 'evade' && !reduced) {
            const ep = 1 - enemy._barrierHitMs / 180;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let s = -1; s <= 1; s += 2) {
                ctx.save();
                ctx.rotate(s * (0.09 + ep * 0.14));
                _marchDrawBarrierArc(radius, (1 - ep) * 0.45 * bright);
                ctx.restore();
            }
            ctx.restore();
        }

        // Exact HP arc indicator inside the barrier.
        ctx.globalAlpha = 0.9; ctx.strokeStyle = '#90ffd0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, radius - 10, -Math.PI / 4, -Math.PI / 4 + Math.PI / 2 * hp); ctx.stroke();

        // Spirit-fire sweep glint along the 90deg arc.
        if (!low && !reduced) {
            const sweepT = (now / 1500) % 1;
            const a = -Math.PI / 4 + sweepT * Math.PI / 2;
            const gx = Math.cos(a) * radius, gy = Math.sin(a) * radius;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.sin(sweepT * Math.PI) * 0.75 * bright;
            ctx.drawImage(_marchSprites.mote, gx - 8, gy - 8, 16, 16);
            ctx.restore();
        }
        ctx.restore();

        // Last Ward (<30% HP while barrier stands): rotating forged-gold rune ring.
        if (inLastWard) {
            const wardArt = _marchSwordArt['last-ward-ring'];
            const rot = reduced ? 0 : now / 2100;
            ctx.save();
            ctx.rotate(rot);
            if (wardArt && wardArt.ready) {
                const scale = (radius + 2) / _MARCH_LAST_WARD_REF_R;
                const w = wardArt.sprite.width * scale, h = wardArt.sprite.height * scale;
                ctx.globalAlpha = 0.78 + 0.14 * Math.sin(now / 260);
                ctx.drawImage(wardArt.sprite, -w / 2, -h / 2, w, h);
                if (!low && !reduced) {
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = (0.14 + 0.1 * Math.sin(now / 180)) * bright;
                    ctx.drawImage(wardArt.sprite, -w / 2, -h / 2, w, h);
                }
            } else {
                ctx.strokeStyle = '#ffd46b'; ctx.globalAlpha = 0.75; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
                for (let i = 0; i < 6; i++) {
                    ctx.save(); ctx.rotate(i * Math.PI / 3);
                    ctx.beginPath(); ctx.moveTo(radius - 3, -5); ctx.lineTo(radius + 5, 0); ctx.lineTo(radius - 3, 5); ctx.stroke();
                    ctx.restore();
                }
            }
            ctx.restore();
        }

        // Barrier HP bar.
        ctx.fillStyle = '#063325'; ctx.fillRect(-25, -r - 31, 50, 4);
        ctx.fillStyle = '#6affbd'; ctx.fillRect(-25, -r - 31, 50 * hp, 4);
        ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.fillText('BARRIER', 0, -r - 34);
    } else if (enemy._arcBarrierReviveAt) {
        const dur = enemy._arcBarrierReviveDuration || 5000;
        const p = Math.max(0, Math.min(1, 1 - (enemy._arcBarrierReviveAt - gameElapsedTime) / dur));
        const isFastCycle = dur <= 3200;
        ctx.strokeStyle = isFastCycle ? '#ffd46b' : '#66dfa6';
        ctx.globalAlpha = 0.62; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); ctx.stroke();

        ctx.save(); ctx.rotate(angle);
        ctx.globalAlpha = p * 0.55;
        if (shieldArt && shieldArt.ready) {
            const scale = radius / _MARCH_SHIELD_REF_R;
            ctx.drawImage(
                shieldArt.sprite,
                _MARCH_SHIELD_PIVOT_X * scale,
                _MARCH_SHIELD_PIVOT_Y * scale,
                shieldArt.sprite.width * scale,
                shieldArt.sprite.height * scale
            );
        } else {
            const scale = radius / 100;
            ctx.drawImage(_marchSprites.shield, -128 * scale, -128 * scale, 256 * scale, 256 * scale);
        }
        // Converging assembly sparks pulling toward the 90deg arc as revive finishes.
        if (!low && !reduced) {
            for (let k = 0; k < 4; k++) {
                const kp = (p * 3 + k * 0.25) % 1;
                const ka = -Math.PI / 4 + (k / 3) * Math.PI / 2;
                const kd = radius + (1 - kp) * 28;
                const kx = Math.cos(ka) * kd, ky = Math.sin(ka) * kd;
                ctx.globalAlpha = Math.sin(kp * Math.PI) * 0.7;
                ctx.drawImage(isFastCycle ? _marchSprites.flashAmber : _marchSprites.mote, kx - 6, ky - 6, 12, 12);
            }
        }
        ctx.restore();
    }

    // Barrier recovered snap-lock burst.
    if (enemy._barrierReviveFxMs > 0) {
        const p = 1 - enemy._barrierReviveFxMs / 400;
        ctx.globalAlpha = (1 - p) * 0.75; ctx.strokeStyle = '#caffec'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, radius + (reduced ? 0 : p * 26), 0, Math.PI * 2); ctx.stroke();
        if (p < 0.35 && !reduced) {
            const fp = p / 0.35;
            ctx.save();
            ctx.rotate(angle);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (1 - fp) * 0.75 * bright;
            ctx.drawImage(_marchSprites.flash, radius - 36, -36, 72, 72);
            ctx.restore();
        }
    }

    // Legacy single-hit ripple accent alongside pooled multi-hit flashes.
    if (enemy._barrierHitMs > 0) {
        const p = 1 - enemy._barrierHitMs / 180;
        const x = enemy._barrierHitX - enemy.x, y = enemy._barrierHitY - enemy.y;
        ctx.globalAlpha = (1 - p) * 0.85; ctx.lineWidth = 1.6;
        ctx.strokeStyle = enemy._barrierHitKind === 'pierce' ? '#ffb45e' : enemy._barrierHitKind === 'evade' ? '#a1d8ff' : '#baffde';
        ctx.beginPath(); ctx.arc(x, y, 4 + (reduced ? 0 : p * 18), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
}

function _drawMarchCharge(enemy, r) {
    const windups = enemy.marchosiasWindups;
    if (!windups || !windups.length) return;
    const low = _mobPerf || _gfxLevel >= 2, reduced = _marchReduced();
    ctx.save(); ctx.translate(enemy.x, enemy.y);
    for (let i = 0; i < windups.length; i++) {
        const w = windups[i]; if (!w.target) continue;
        const p = Math.max(0, Math.min(1, 1 - w.timer / MARCH_SWORD_WINDUP_MS));
        ctx.save(); ctx.rotate(Math.atan2(w.target.y - enemy.y, w.target.x - enemy.x));
        _drawMarchSwordForge(p, r, low, reduced);
        ctx.restore();
    }
    ctx.restore();
}

function _drawMarchRain() {
    const low = _mobPerf || _gfxLevel >= 2, reduced = _marchReduced(), bright = _marchBright();
    for (let i = 0; i < _marchRainZones.length; i++) {
        const z = _marchRainZones[i], fade = Math.max(0, Math.min(1, (MARCH_RAIN_MS - z.age) / 250));
        const opening = Math.min(1, z.age / 340), reveal = (1 - Math.pow(1 - opening, 3)) * (0.4 + Math.sqrt(fade) * 0.6);
        ctx.save(); ctx.translate(z.x, z.y); ctx.globalAlpha = fade * 0.34;
        if (_marchSwordArt['death-ground'].ready) {
            ctx.save(); ctx.beginPath(); ctx.arc(0, 0, Math.max(1, MARCH_RAIN_RADIUS * reveal), 0, Math.PI * 2); ctx.clip();
            _marchDrawArt('death-ground', -120, -120, 240, 240); ctx.restore();
        } else ctx.drawImage(_marchSprites.ground, -128, -128);
        ctx.globalAlpha = fade * 0.58;
        ctx.drawImage(_marchGetRuneSeal(), -120, -120, 240, 240);
        if (z.age < 200) {
            const p = z.age / 200, size = 50 + p * 100;
            ctx.globalAlpha = (1 - p) * 0.8;
            _marchDrawArt('impact-slash', -size / 2, -size / 2, size, size);
        }
        ctx.strokeStyle = '#ff8749'; ctx.lineWidth = 1.2; ctx.globalAlpha = fade * 0.55;
        ctx.beginPath(); ctx.arc(0, 0, MARCH_RAIN_RADIUS, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        const next = z.beat < MARCH_RAIN_BEATS.length ? MARCH_RAIN_BEATS[z.beat] : MARCH_RAIN_MS;
        const previous = z.beat ? MARCH_RAIN_BEATS[z.beat - 1] : 0;
        if (z.beat < MARCH_RAIN_BEATS.length) {
            const progress = Math.max(0, (z.age - previous) / (next - previous));
            _drawDangerZone('circle', z.x, z.y, MARCH_RAIN_RADIUS, progress, 0.6, _marchClock);
            ctx.save(); ctx.strokeStyle = '#ffb078'; ctx.globalAlpha = 0.65; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(z.x, z.y, Math.max(1, MARCH_RAIN_RADIUS * (1 - progress)), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }

        const count = low ? 3 : 7;
        ctx.save(); ctx.translate(z.x, z.y);
        let beatFlash = 0;
        for (let k = 0; k < MARCH_RAIN_BEATS.length; k++) {
            const bt = z.age - MARCH_RAIN_BEATS[k];
            if (bt >= 0 && bt < 110) beatFlash = Math.max(beatFlash, 1 - bt / 110);
        }
        if (beatFlash > 0 && !low && !reduced) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = beatFlash * fade * 0.35 * bright;
            ctx.drawImage(_marchSprites.flashAmber, -90, -45, 180, 90);
            ctx.restore();
        }

        for (let j = 0; j < count; j++) {
            const a = j * 2.39996, distance = 24 + (j % 3) * 27, x = Math.cos(a) * distance, y = Math.sin(a) * distance;
            let drop = 0, impact = 0;
            for (let k = 0; k < MARCH_RAIN_BEATS.length; k++) {
                const t = z.age - MARCH_RAIN_BEATS[k];
                if (t >= -230 && t < 0) drop = 1 + t / 230;
                if (t >= 0 && t < 180) impact = 1 - t / 180;
            }
            if (z.beat > 0) {
                ctx.globalAlpha = fade * (drop > 0 ? 0.38 : 0.75);
                if (!_marchDrawArt('rain-sword-stuck', x - 25, y - 43 + (reduced ? 0 : (1 - fade) * 9), 50, 49)) {
                    ctx.save(); ctx.translate(x, y - 13); ctx.rotate(Math.PI / 2);
                    ctx.drawImage(_marchSprites.sword, -16, -16, 32, 32); ctx.restore();
                }
            }
            if (drop > 0) {
                const ease = drop * drop, height = reduced ? 0 : (1 - ease) * 76;
                ctx.globalAlpha = fade * (0.15 + ease * 0.3); ctx.fillStyle = '#080909';
                ctx.beginPath(); ctx.ellipse(x, y, 4 + ease * 10, 2 + ease * 3, 0, 0, Math.PI * 2); ctx.fill();
                if (!low && !reduced) {
                    ctx.save(); ctx.translate(x, y - height - 40); ctx.rotate(Math.PI / 2);
                    ctx.globalAlpha = fade * drop * 0.45;
                    _marchDrawArt('wind-shear', -90, -17, 95, 34); ctx.restore();
                }
                ctx.globalAlpha = fade * (0.4 + drop * 0.6);
                if (!_marchDrawArt('rain-sword', x - 17, y - height - 66, 34, 66)) {
                    ctx.save(); ctx.translate(x, y - height - 26); ctx.rotate(Math.PI / 2);
                    ctx.drawImage(_marchSprites.sword, -29, -29, 58, 58); ctx.restore();
                }
            }
            if (impact > 0 && !low && !reduced) {
                const size = 15 + (1 - impact) * 42;
                ctx.globalAlpha = impact * fade * 0.65;
                _marchDrawArt('launch-burst', x - size / 2, y - size / 6, size, size / 3);
                if (impact > 0.4) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = (impact - 0.4) * fade * 0.7 * bright;
                    ctx.drawImage(_marchSprites.flashAmber, x - 14, y - 7, 28, 14);
                    ctx.restore();
                }
            }
            if (fade < 1 && !low && !reduced) {
                ctx.globalAlpha = Math.sin(fade * Math.PI) * 0.4;
                _marchDrawArt('cut-spark', x - 3, y - 25 - (1 - fade) * 22, 6, 6);
            }
        }
        ctx.restore();
    }

    if (!low && !reduced) for (let i = 0; i < _marchCutFx.length; i++) {
        const f = _marchCutFx[i], p = f.age / 220, size = 10 + Math.sin(p * Math.PI) * 17;
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.angle);
        if (p < 0.45) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (1 - p / 0.45) * 0.65 * bright;
            ctx.drawImage(_marchSprites.flashAmber, -size * 0.75, -size * 0.75, size * 1.5, size * 1.5);
            ctx.restore();
        }
        ctx.globalAlpha = 1 - p;
        if (!_marchDrawArt('cut-spark', -size / 2, -size / 2, size, size)) {
            ctx.strokeStyle = '#ffe3ac'; ctx.lineWidth = 1.4; ctx.beginPath();
            ctx.moveTo(-size / 2, -size / 2); ctx.lineTo(size / 2, size / 2); ctx.stroke();
        }
        ctx.restore();
    }
}

// I draw world-space Marchosias VFX below enemy bullets so enemy shots stay readable on top.
function _drawMarchosiasWorldVfx() {
    const low = _mobPerf || _gfxLevel >= 2, reduced = _marchReduced(), bright = _marchBright();
    const now = _marchSimTime();

    // Ghost windup aftermath after freeze ends.
    if (!low && !reduced && typeof enemies !== 'undefined') {
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e || e.type !== 'marchosias' || !e._ghostWindups) continue;
            for (let j = 0; j < e._ghostWindups.length; j++) {
                const gw = e._ghostWindups[j];
                if (gw.freezeTimer > 0 || gw.fadeTimer <= 0) continue;
                const fa = Math.max(0, gw.fadeTimer / (gw.maxFade || 1200));
                ctx.save();
                ctx.strokeStyle = '#ff9a3c';
                ctx.globalAlpha = fa * 0.22;
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(gw.originX, gw.originY); ctx.lineTo(gw.targetX, gw.targetY); ctx.stroke();
                ctx.beginPath(); ctx.arc(gw.targetX, gw.targetY, 16 * fa, 0, Math.PI * 2); ctx.stroke();
                ctx.restore();
            }
        }
    }

    // Parasite host forged claw nodes (overlays the green ring in enemy-common.js).
    if (typeof enemies !== 'undefined') {
        const shardArt = _marchSwordArt['shield-shard'];
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e || e.hp <= 0 || !e._marchosiasParasiteHost || e.shield <= 0) continue;
            const pR = e.size / 2 + 11;
            const nodes = low ? 2 : 3;
            for (let k = 0; k < nodes; k++) {
                const a = (reduced ? 0 : -now / 750) + (k / nodes) * Math.PI * 2;
                const nx = e.x + Math.cos(a) * pR, ny = e.y + Math.sin(a) * pR;
                ctx.save(); ctx.translate(nx, ny); ctx.rotate(a + Math.PI / 2);
                ctx.globalAlpha = 0.88;
                if (shardArt && shardArt.ready) {
                    ctx.drawImage(shardArt.sprite, -8, -6, 16, 12);
                } else {
                    ctx.drawImage(_marchSprites.fang, -8, -8, 16, 16);
                }
                ctx.restore();
            }
        }
    }

    // 420px barrier break shockwaves.
    for (let i = 0; i < _marchShockwaves.length; i++) {
        const sw = _marchShockwaves[i];
        const p = sw.age / sw.dur;
        const ease = 1 - Math.pow(1 - p, 3);
        const rad = reduced ? sw.maxR : 24 + ease * (sw.maxR - 24);
        ctx.save(); ctx.translate(sw.x, sw.y);
        ctx.strokeStyle = '#ff9a3c';
        ctx.globalAlpha = (1 - p) * 0.72;
        ctx.lineWidth = low ? 2 : 4 * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();

        if (!low) {
            ctx.strokeStyle = '#90ffd0';
            ctx.globalAlpha = (1 - p) * 0.48;
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(0, 0, Math.max(1, rad - 12), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
    }

    // Minion split & parasite latch soul-forged tethers.
    for (let i = 0; i < _marchTethers.length; i++) {
        const t = _marchTethers[i];
        const p = t.age / t.dur;
        const alpha = (1 - p) * 0.9;
        const mx = (t.x0 + t.x1) * 0.5, my = (t.y0 + t.y1) * 0.5;
        const dx = t.x1 - t.x0, dy = t.y1 - t.y0;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const bend = reduced ? 0 : Math.sin(p * Math.PI * 2 + i) * 14 * (1 - p);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = t.kind === 'latch' ? '#ffd46b' : '#00ff88';
        ctx.lineWidth = t.kind === 'latch' ? 3 : 2.2;
        ctx.beginPath();
        ctx.moveTo(t.x0, t.y0);
        ctx.quadraticCurveTo(mx + nx * bend, my + ny * bend, t.x1, t.y1);
        ctx.stroke();

        ctx.strokeStyle = '#eafff5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(t.x0, t.y0);
        ctx.quadraticCurveTo(mx + nx * bend, my + ny * bend, t.x1, t.y1);
        ctx.stroke();
        ctx.restore();
    }

    // Forged shards.
    const shardArt = _marchSwordArt['shield-shard'];
    if (!reduced) for (let i = 0; i < _marchShards.length; i++) {
        const s = _marchShards[i];
        const p = s.age / s.dur;
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
        ctx.globalAlpha = 1 - p;
        if (shardArt && shardArt.ready) {
            ctx.drawImage(shardArt.sprite, -s.size / 2, -s.size * 0.38, s.size, s.size * 0.77);
        } else {
            ctx.drawImage(_marchSprites.fang, -s.size / 2, -s.size / 2, s.size, s.size);
        }
        ctx.restore();
    }

    // I keep contact bursts hollow and saturated so the body stays visible.
    for (let i = 0; i < _marchFlashes.length; i++) {
        const f = _marchFlashes[i];
        const p = f.age / f.dur;
        const scale = reduced ? 1 : 0.7 + (1 - Math.pow(1 - p, 2)) * 0.65;
        const sz = f.size * scale;
        const img = f.kind === 'pierce' || f.kind === 'swordHit' ? _marchSprites.flashAmber
            : f.kind === 'evade' ? _marchSprites.flashCyan
            : f.kind === 'gold' || f.kind === 'lastStand' ? _marchSprites.flashGold
            : _marchSprites.flash;

        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.angle);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = (1 - p) * (reduced ? 0.2 : 0.85) * bright;
        ctx.drawImage(img, -sz, -sz, sz * 2, sz * 2);
        if (!low && !reduced && (f.kind === 'pierce' || f.kind === 'swordHit' || f.kind === 'latch')) {
            _marchDrawArt('impact-slash', -sz * 0.85, -sz * 0.85, sz * 1.7, sz * 1.7);
        } else if (!low && !reduced && (f.kind === 'soak' || f.kind === 'wardBreak')) {
            _marchDrawArt('cut-spark', -sz * 0.55, -sz * 0.55, sz * 1.1, sz * 1.1);
        }
        ctx.restore();
    }

    // Subtle slow indicator on player while slowed by barrier shockwave or sword rain.
    const rainSlowActive = typeof _marchSlowMs === 'number' && _marchSlowMs > 0;
    if ((_marchPlayerSlowFxMs > 0 || rainSlowActive) && typeof player !== 'undefined' && !reduced) {
        const sr = (player.hitRadius || 6) + 18;
        ctx.save(); ctx.translate(player.x, player.y);
        ctx.rotate(-now / 900);
        ctx.strokeStyle = 'rgba(255,154,60,0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash(_MARCH_SLOW_DASH);
        ctx.beginPath(); ctx.arc(0, 0, sr, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash(_MARCH_EMPTY_DASH);
        ctx.restore();
    }
}

const _marchRomans = ['·', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
function _drawMarchCounters(enemy, r) {
    const now = _marchSimTime();
    const queue = enemy.marchosiasWindups ? enemy.marchosiasWindups.length : 0;
    const count = Math.min(MARCH_SWORD_CYCLE_MAX, enemy._barrierSwordsThisCycle || 0);
    const bright = _marchBright();
    ctx.save(); ctx.translate(enemy.x, enemy.y); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px serif'; ctx.fillStyle = queue ? '#a0ffce' : '#427c60';
    ctx.fillText(_marchRomans[Math.min(queue, _marchRomans.length - 1)], 0, r + 19);
    if (queue > 0) {
        ctx.fillStyle = '#00ff88';
        for (let q = 0; q < Math.min(queue, 5); q++) {
            const px = (q - (Math.min(queue, 5) - 1) / 2) * 8;
            ctx.beginPath(); ctx.arc(px, r + 28, 1.6, 0, Math.PI * 2); ctx.fill();
        }
    }
    if (enemy.arcBarrier && enemy.arcBarrier.hp > 0) {
        const full = count === MARCH_SWORD_CYCLE_MAX;
        const yOff = queue > 0 ? r + 40 : r + 36;
        if (full && !_mobPerf && !_marchReduced()) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (0.3 + 0.2 * Math.sin(now / 150)) * bright;
            ctx.drawImage(_marchSprites.flashGold, -20, yOff - 16, 40, 32);
            ctx.restore();
        }
        ctx.font = full ? 'bold 17px serif' : 'bold 13px serif';
        ctx.fillStyle = full ? '#ffe4a0' : '#b58a3e'; ctx.fillText(_marchRomans[count], 0, yOff);
        if (full) {
            ctx.strokeStyle = '#ffc45b'; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(-19, yOff - 5); ctx.lineTo(-12, yOff); ctx.lineTo(-19, yOff + 5);
            ctx.moveTo(19, yOff - 5); ctx.lineTo(12, yOff); ctx.lineTo(19, yOff + 5); ctx.stroke();
        }
    }
    ctx.restore();
}
