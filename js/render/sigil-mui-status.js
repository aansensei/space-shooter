// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Wraith Warden (mui) enemy status, hold and slow effects visual renderer (fx kind 35..39).

var _muiLastStatusFxFrame = -1;
var _muiTalismanCache = null;
var _muiSunderPlateCache = null;
var _muiSunderStarCache = null;
const _muiStatusDashEmpty = [];
const _muiStatusDashLock = [7, 4];
const _muiStatusDashWrap = [6, 3];
const _muiStatusDashTether = [3, 2];

function _muiGetSunderPlateSurface() {
    if (_muiSunderPlateCache) return _muiSunderPlateCache;
    const c = _muiSurface(64, 72);
    const g = c.getContext('2d');
    g.translate(32, 32);
    const metal = g.createLinearGradient(-22, -24, 22, 26);
    metal.addColorStop(0, '#8eaa93'); metal.addColorStop(0.25, '#294b46');
    metal.addColorStop(0.55, '#15332f'); metal.addColorStop(1, '#9a7940');
    g.fillStyle = metal; g.strokeStyle = '#c6a15b'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(0, -26); g.lineTo(22, -17); g.lineTo(19, 13);
    g.lineTo(0, 31); g.lineTo(-19, 13); g.lineTo(-22, -17); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#698569'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -21); g.lineTo(17, -14); g.lineTo(14, 10);
    g.lineTo(0, 24); g.lineTo(-14, 10); g.lineTo(-17, -14); g.closePath(); g.stroke();
    g.strokeStyle = '#072321'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-7, -24); g.lineTo(-2, -9); g.lineTo(6, -3);
    g.lineTo(-3, 7); g.lineTo(2, 27); g.moveTo(6, -3); g.lineTo(21, -11);
    g.moveTo(-3, 7); g.lineTo(-18, 13); g.stroke();
    g.strokeStyle = '#9effda'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#d2ba76';
    for (let i = -1; i <= 1; i += 2) {
        g.beginPath(); g.arc(i * 16, -13, 1.7, 0, MUI_TAU); g.fill();
    }
    _muiSunderPlateCache = c;
    return c;
}

function _muiGetSunderStarSurface() {
    if (_muiSunderStarCache) return _muiSunderStarCache;
    const c = _muiSurface(32, 32);
    const g = c.getContext('2d'); g.translate(16, 16);
    g.strokeStyle = '#C9A24A'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(0, 0, 10, 0, MUI_TAU); g.stroke();
    g.fillStyle = '#163f36'; g.strokeStyle = '#a2efd0';
    g.beginPath(); g.moveTo(0, -14); g.lineTo(6, 0); g.lineTo(0, 14);
    g.lineTo(-6, 0); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#f0d897';
    g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0);
    g.moveTo(0, -7); g.lineTo(0, 7); g.stroke();
    _muiSunderStarCache = c;
    return c;
}

function _drawMuiSunderChains(x, y, r, fade, elapsed, gfx, reduced) {
    ctx.save(); ctx.translate(x, y);
    ctx.globalAlpha = fade * 0.9;
    const tighten = reduced ? 1 : _muiEaseOutQuad(_muiClamp(elapsed / 120, 0, 1));
    const rx = r * (1.32 - 0.25 * tighten);
    const ry = Math.max(7, r * 0.31);
    const links = gfx >= 2 || reduced ? 10 : 18;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < links; i++) {
        const a = i * MUI_TAU / links;
        ctx.save(); ctx.translate(Math.cos(a) * rx, Math.sin(a) * ry);
        ctx.rotate(Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx));
        ctx.strokeStyle = i % 2 ? '#93e9cc' : '#b49553';
        ctx.beginPath(); ctx.ellipse(0, 0, _muiClamp(r * 0.11, 3, 6), 2, i % 2 ? 0.45 : -0.45, 0, MUI_TAU); ctx.stroke();
        ctx.restore();
    }
    // Two taut tethers connect the ankle lock to the broken armor.
    ctx.strokeStyle = '#3DDBB0'; ctx.lineWidth = 1.2;
    for (let side = -1; side <= 1; side += 2) {
        ctx.beginPath(); ctx.moveTo(side * rx, 0);
        ctx.quadraticCurveTo(side * r * 0.76, -r * 0.55, side * r * 0.30, -r * 0.7);
        ctx.stroke();
    }
    ctx.restore();
}

function _drawMuiSunderArmor(enemy, r, elapsed, fade, gfx, reduced) {
    const plate = _muiGetSunderPlateSurface();
    const size = _muiClamp(r * 0.75, 24, 56);
    const burst = reduced ? 0.65 : _muiEaseOutCubic(_muiClamp((elapsed - 65) / 260, 0, 1));
    const alpha = fade * (1 - burst * 0.78);
    ctx.save(); ctx.globalAlpha = alpha;
    // Split one cracked shield into four separately recoiling pieces.
    for (let i = 0; i < (gfx >= 2 ? 2 : 4); i++) {
        const col = i % 2, row = i >> 1;
        const side = col ? 1 : -1;
        ctx.save();
        ctx.translate(enemy.x + side * burst * r * 0.78,
            enemy.y + (row ? 1 : -1) * burst * r * 0.62 + burst * burst * r * 0.35);
        ctx.rotate(reduced ? 0 : side * burst * (0.5 + row * 0.3));
        if (gfx >= 2) {
            ctx.drawImage(plate, col * 32, 0, 32, 72, (col - 1) * size * 0.5, -size * 0.5, size * 0.5, size * 1.125);
        } else {
            ctx.drawImage(plate, col * 32, row * 36, 32, 36,
                (col - 1) * size * 0.5, (row - 1) * size * 0.56, size * 0.5, size * 0.56);
        }
        ctx.restore();
    }
    ctx.restore();
}

function _drawMuiSunderClock(enemy, r, fraction, fade, gfx) {
    const radius = r + 8;
    const end = -Math.PI / 2 + fraction * MUI_TAU;
    ctx.save(); ctx.translate(enemy.x, enemy.y);
    ctx.globalAlpha = fade * 0.72;
    ctx.strokeStyle = '#836e41'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, 0, radius + 3, 0, MUI_TAU); ctx.stroke();
    const ticks = gfx >= 2 ? 8 : 12;
    for (let i = 0; i < ticks; i++) {
        const a = -Math.PI / 2 + i * MUI_TAU / ticks;
        ctx.save(); ctx.rotate(a);
        ctx.strokeStyle = i / ticks < fraction ? '#b7e9c7' : '#3f5145';
        ctx.beginPath(); ctx.moveTo(radius + 1, 0); ctx.lineTo(radius + (i % 3 ? 4 : 6), 0); ctx.stroke();
        ctx.restore();
    }
    ctx.globalAlpha = fade * 0.94;
    ctx.strokeStyle = '#0e3f38'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, radius, -Math.PI / 2, end); ctx.stroke();
    ctx.strokeStyle = '#3DDBB0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#d7ffe3'; ctx.lineWidth = 0.65; ctx.stroke();
    ctx.translate(Math.cos(end) * radius, Math.sin(end) * radius); ctx.rotate(end);
    ctx.fillStyle = '#edcc7f'; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(0, -4);
    ctx.lineTo(3, 0); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
}


function _muiGetTalismanSurface() {
    if (_muiTalismanCache) return _muiTalismanCache;
    var w = 64, h = 112;
    var c = _muiSurface(w, h);
    var g = c.getContext('2d');
    var cx = w * 0.5;

    var bw = 48, bh = 84;
    var bx = (w - bw) * 0.5;
    var by = 16;

    // Background parchment
    g.fillStyle = 'rgba(11, 59, 58, 0.92)';
    g.fillRect(bx, by, bw, bh);

    // Bronze outer border
    g.strokeStyle = '#C9A24A';
    g.lineWidth = 2.2;
    g.strokeRect(bx, by, bw, bh);

    // Jade inner border
    g.strokeStyle = '#3DDBB0';
    g.lineWidth = 1.2;
    g.strokeRect(bx + 3, by + 3, bw - 6, bh - 6);

    // Hanging cap
    g.fillStyle = '#C9A24A';
    g.fillRect(cx - 16, by - 5, 32, 5);

    // Hanging loop
    g.strokeStyle = '#C9A24A';
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(cx, by - 6, 4.5, 0, MUI_TAU);
    g.stroke();

    // Three celestial star dots
    g.fillStyle = '#EAF7F2';
    g.beginPath();
    g.arc(cx, by + 14, 2.2, 0, MUI_TAU);
    g.arc(cx - 6, by + 22, 1.8, 0, MUI_TAU);
    g.arc(cx + 6, by + 22, 1.8, 0, MUI_TAU);
    g.fill();

    // Mystic lightning thunder ward rune (Loi Phu)
    g.strokeStyle = '#3DDBB0';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(cx - 7, by + 32);
    g.lineTo(cx + 7, by + 40);
    g.lineTo(cx - 5, by + 47);
    g.lineTo(cx + 6, by + 54);
    g.lineTo(cx, by + 62);
    g.stroke();

    // Cinnabar bronze seal stamp
    var sw = 22, sh = 22;
    var sx = (w - sw) * 0.5;
    var sy = by + bh - sw - 5;
    g.fillStyle = 'rgba(201, 162, 74, 0.95)';
    g.fillRect(sx, sy, sw, sh);

    g.strokeStyle = '#0B3B3A';
    g.lineWidth = 1.4;
    g.strokeRect(sx + 2, sy + 2, sw - 4, sh - 4);
    g.beginPath();
    g.moveTo(cx, sy + 3);
    g.lineTo(cx, sy + sh - 3);
    g.moveTo(sx + 4, sy + sh * 0.5);
    g.lineTo(sx + sw - 4, sy + sh * 0.5);
    g.stroke();

    _muiTalismanCache = c;
    return c;
}

function _drawMuiStatusFx() {
    if (typeof window === 'undefined' || !window._muiFx) return;
    var frame = window._muiClock || 0;
    if (frame === _muiLastStatusFxFrame) return;
    _muiLastStatusFxFrame = frame;

    var fxPool = window._muiFx;
    var fxMax = typeof MUI_FX_POOL_MAX !== 'undefined' ? MUI_FX_POOL_MAX : fxPool.length;
    var gfx = _muiGfxTier();
    var reduced = _muiReducedMotion();
    var S = _muiSprites();

    for (var i = 0; i < fxMax; i++) {
        var fx = fxPool[i];
        if (!fx || !fx.active) continue;
        var k = fx.kind;
        if (k < 35 || k > 39) continue;

        var p = _muiClamp(fx.age / fx.life, 0, 1);

        if (k === 35) {
            // Kind 35: Enemy zone entry greeting water ripple
            ctx.save();
            ctx.translate(fx.x, fx.y);
            ctx.scale(1, 0.42);
            var r1 = fx.scale * (0.28 + 1.45 * _muiEaseOutQuad(p));
            var alpha1 = (1 - p) * 0.85;

            if (gfx < 2) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha1;
            ctx.strokeStyle = '#3DDBB0';
            ctx.lineWidth = Math.max(1, 2.4 * (1 - p * 0.5));
            ctx.beginPath();
            ctx.arc(0, 0, r1, 0, MUI_TAU);
            ctx.stroke();

            if (p > 0.12) {
                var pSub = (p - 0.12) / 0.88;
                var r2 = fx.scale * (0.18 + 0.95 * _muiEaseOutQuad(pSub));
                ctx.globalAlpha = (1 - pSub) * 0.6;
                ctx.strokeStyle = '#EAF7F2';
                ctx.lineWidth = Math.max(1, 1.4 * (1 - pSub));
                ctx.beginPath();
                ctx.arc(0, 0, r2, 0, MUI_TAU);
                ctx.stroke();
            }
            ctx.restore();
        } else if (k === 36) {
            // Kind 36: Soul Sunder shattered armor fragments
            ctx.save();
            ctx.translate(fx.x, fx.y);
            ctx.rotate((fx.angle || 0) + fx.age * 0.016);
            ctx.globalAlpha = (1 - p) * 0.95;
            var sw36 = 8.5 * (1 - p * 0.35);
            var sh36 = 5.0 * (1 - p * 0.3);
            ctx.fillStyle = (fx.seed > 0.5) ? '#a68a50' : '#24574e';
            ctx.beginPath();
            ctx.moveTo(-sw36 * 0.5, -sh36 * 0.4);
            ctx.lineTo(sw36 * 0.4, -sh36 * 0.5);
            ctx.lineTo(sw36 * 0.2, sh36 * 0.15);
            ctx.lineTo(0, sh36 * 0.85);
            ctx.lineTo(-sw36 * 0.3, sh36 * 0.5);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#9df4cc';
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.restore();
        } else if (k === 37) {
            // Kind 37: Dominant hold chain shattering shards
            ctx.save();
            ctx.translate(fx.x, fx.y);
            var spin = (fx.angle || 0) + fx.age * 0.014;
            ctx.rotate(spin);
            var alphaShard = (1 - p) * 0.92;
            if (gfx < 2) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alphaShard;

            var shardColor = (fx.seed > 0.5) ? '#3DDBB0' : '#EAF7F2';
            ctx.fillStyle = shardColor;
            var sw = 6.5 * (1 - p * 0.4);
            var sh = 3.0 * (1 - p * 0.3);
            ctx.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);

            ctx.strokeStyle = '#0B3B3A';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(-sw * 0.5, -sh * 0.5, sw, sh);
            ctx.restore();
        } else if (k === 38) {
            // Kind 38: Floating talisman seal stamp pulse spark
            ctx.save();
            ctx.translate(fx.x, fx.y);
            if (gfx < 2) ctx.globalCompositeOperation = 'lighter';
            var alphaTal = (1 - p) * 0.8;
            ctx.globalAlpha = alphaTal;
            var radTal = fx.scale * (0.8 + p * 0.8);
            ctx.strokeStyle = '#C9A24A';
            ctx.lineWidth = 1.2 * (1 - p);
            ctx.beginPath();
            ctx.arc(0, 0, radTal, 0, MUI_TAU);
            ctx.stroke();
            ctx.restore();
        } else if (k === 39 && gfx < 2) {
            // Kind 39: Slow phase jade mist mote
            ctx.save();
            ctx.translate(fx.x, fx.y);
            var alphaMist = (1 - p) * 0.32;
            ctx.globalAlpha = alphaMist;
            var szMist = fx.scale * (1.0 + p * 1.4);
            if (S && S.mist) {
                ctx.drawImage(S.mist, -szMist * 0.5, -szMist * 0.3, szMist, szMist * 0.6);
            } else {
                ctx.fillStyle = '#0B3B3A';
                ctx.beginPath();
                ctx.arc(0, 0, szMist * 0.4, 0, MUI_TAU);
                ctx.fill();
            }
            ctx.restore();
        }
    }
}

function _drawMuiEnemyStatus(enemy) {
    if (!enemy || enemy.hp <= 0) return;
    var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    var rooted = enemy._muiHoldMs > 0;
    var sundered = enemy._muiSunderMs > 0;
    var slowed = !rooted && !sundered && enemy._muiSlowEnd > now;
    var flashed = enemy._muiHitFlashMs > 0;

    // Detect zone entry for greeting water ripple (kind 35)
    var inZone = (enemy._muiArrayUntil || 0) > now;
    if (inZone && !enemy._muiInZone) {
        enemy._muiInZone = true;
        var footYEntry = enemy.y + Math.max(14, (enemy.size || 40) * 0.5) * 0.72;
        _muiEmitFxHelper(35, enemy.x, footYEntry, 450, Math.max(14, (enemy.size || 40) * 0.5), 0, 0, 0);
    } else if (!inZone && enemy._muiInZone) {
        enemy._muiInZone = false;
    }

    if (window._muiClock === 0 || (!rooted && (window._muiRemainMs || 0) === 0 && (window._muiWindupMs || 0) === 0)) {
        enemy._muiWasRooted = false;
        enemy._muiInZone = false;
    }

    // Detect hold transition for chain shattering shards (kind 37)
    if (enemy._muiWasRooted && !rooted) {
        enemy._muiWasRooted = false;
        var rShatter = Math.max(14, (enemy.size || 40) * 0.5);
        var footYShatter = enemy.y + rShatter * 0.72;
        var shardCount = _muiGfxTier() === 0 ? 8 : 5;
        for (var k = 0; k < shardCount; k++) {
            var ang = k * (MUI_TAU / shardCount) + (Math.random() - 0.5) * 0.3;
            var spd = 0.12 + Math.random() * 0.15;
            var vx = Math.cos(ang) * spd;
            var vy = Math.sin(ang) * spd * 0.45 - 0.05;
            _muiEmitFxHelper(37, enemy.x + Math.cos(ang) * (rShatter * 1.05), footYShatter + Math.sin(ang) * (rShatter * 0.35), 420 + Math.random() * 160, 1.0, ang, vx, vy);
        }
    } else if (rooted) {
        enemy._muiWasRooted = true;
    }

    // Render active status FX particles once per frame
    _drawMuiStatusFx();

    if (!rooted && !slowed && !flashed && !sundered) return;

    var S = _muiSprites();
    var gfx = _muiGfxTier();
    var reduced = _muiReducedMotion();
    var t = window._muiClock || 0;
    var r = Math.max(14, (enemy.size || 40) * 0.5);
    var footY = enemy.y + r * 0.72;

    // 1. Slowed phase: spiritual afterimages, clinging jade mist, and sluggish trail
    if (slowed) {
        var slowRemain = enemy._muiSlowEnd - now;
        var slowFade = _muiClamp(slowRemain / 400, 0, 1);

        // Spiritual afterimages trailing enemy movement
        if (gfx < 2 && !reduced) {
            var mdx = (enemy.x - (enemy._muiPrevX !== undefined ? enemy._muiPrevX : enemy.x));
            var mdy = (enemy.y - (enemy._muiPrevY !== undefined ? enemy._muiPrevY : enemy.y));
            var mdist = Math.hypot(mdx, mdy);
            var ndx = mdist > 0.1 ? (mdx / mdist) : 0;
            var ndy = mdist > 0.1 ? (mdy / mdist) : 1;

            ctx.save();
            ctx.translate(enemy.x - ndx * 12, enemy.y - ndy * 12);
            ctx.globalAlpha = 0.22 * slowFade;
            ctx.fillStyle = '#0B3B3A';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.94, 0, MUI_TAU);
            ctx.fill();
            ctx.strokeStyle = '#3DDBB0';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            if (gfx === 0) {
                ctx.translate(-ndx * 10, -ndy * 10);
                ctx.globalAlpha = 0.11 * slowFade;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.86, 0, MUI_TAU);
                ctx.fill();
            }
            ctx.restore();

            if (!enemy._muiNextMist || now >= enemy._muiNextMist) {
                enemy._muiNextMist = now + 140;
                _muiEmitFxHelper(39, enemy.x + (Math.random() - 0.5) * r * 0.8, footY + (Math.random() - 0.5) * 4, 550, r * 0.7, 0, -ndx * 0.015, -ndy * 0.015);
            }
        }
        enemy._muiPrevX = enemy.x;
        enemy._muiPrevY = enemy.y;

        // Dark teal dimming under foot
        ctx.save();
        ctx.globalAlpha = 0.28 * slowFade;
        ctx.fillStyle = '#0B3B3A';
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, r * 0.96, 0, MUI_TAU);
        ctx.fill();

        // Clinging jade mist at base
        if (gfx < 2 && S && S.mist) {
            ctx.globalAlpha = 0.44 * slowFade;
            var mw = r * 2.6;
            var mh = mw * 0.44;
            var shift1 = (t * 0.018) % 24;
            ctx.drawImage(S.mist, enemy.x - mw * 0.5 + shift1 - 12, footY - mh * 0.5, mw, mh);
            if (gfx === 0) {
                ctx.globalAlpha = 0.26 * slowFade;
                var shift2 = (-t * 0.022) % 24;
                ctx.drawImage(S.mist, enemy.x - mw * 0.45 + shift2 - 12, footY - mh * 0.4, mw * 0.9, mh * 0.8);
            }
        }
        ctx.restore();
    }

    // 2. Rooted (Dominant hold): tightening spectral locking chains, fracturing, and talisman seal stamp
    if (rooted) {
        var holdMs = enemy._muiHoldMs;
        var fade = _muiClamp(holdMs / 200, 0, 1);
        var totalHold = typeof MUI_ROOT_MS !== 'undefined' ? MUI_ROOT_MS : 1500;
        var elapsedHold = Math.max(0, totalHold - holdMs);

        // Tightening phase: first 150ms tightening from wide to snug lock
        var tightenFrac = _muiClamp(elapsedHold / 150, 0, 1);
        var easeTighten = _muiEaseOutQuad(tightenFrac);
        var rx = r * (2.1 - 0.95 * easeTighten);
        var ry = Math.max(8, rx * 0.38);

        // Fracturing phase: last 300ms of hold
        var fracturing = holdMs < 300;
        var fracP = fracturing ? (1 - holdMs / 300) : 0;
        var fractureJitter = fracturing && !reduced ? ((Math.sin(t * 0.09) > 0 ? 1.4 : -1.4) * fracP) : 0;

        ctx.save();
        ctx.globalAlpha = 0.9 * fade;
        if (gfx < 2) ctx.globalCompositeOperation = 'lighter';

        var ringImg = _muiFxImg('root-ring');
        var rot = t * 0.0035;

        if (ringImg) {
            var rs = rx * 2.5;
            ctx.save();
            ctx.translate(enemy.x + fractureJitter, footY);
            ctx.scale(1, 0.42);
            ctx.rotate(rot);
            ctx.drawImage(ringImg, -rs * 0.5, -rs * 0.5, rs, rs);
            ctx.restore();
        }

        // Procedural locking chains and runes
        ctx.save();
        ctx.translate(enemy.x + fractureJitter, footY);

        // Outer jade locking chain ellipse
        ctx.strokeStyle = fracturing && Math.sin(t * 0.08) > 0.2 ? '#EAF7F2' : '#3DDBB0';
        ctx.lineWidth = 2.2;
        ctx.setLineDash(_muiStatusDashLock);
        ctx.lineDashOffset = -t * 0.04;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, MUI_TAU);
        ctx.stroke();

        // Inner bone white vortex arc
        ctx.setLineDash(_muiStatusDashEmpty);
        ctx.strokeStyle = '#EAF7F2';
        ctx.lineWidth = 1.4;
        var arcRot = rot * 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.68, ry * 0.68, 0, arcRot, arcRot + Math.PI * 1.15);
        ctx.stroke();

        // 4 locking chain anchor pins at quarterly angles batched in one path
        ctx.beginPath();
        for (var k = 0; k < 4; k++) {
            var pinAng = arcRot * 0.8 + k * (Math.PI * 0.5);
            var pinX = Math.cos(pinAng) * rx;
            var pinY = Math.sin(pinAng) * ry;
            ctx.moveTo(pinX + 2.6, pinY);
            ctx.arc(pinX, pinY, 2.6, 0, MUI_TAU);
        }
        ctx.fillStyle = '#C9A24A';
        ctx.fill();

        // Tier 0 3D torso wrap chains
        if (gfx === 0 && !reduced && tightenFrac >= 0.8) {
            ctx.strokeStyle = 'rgba(61, 219, 176, 0.75)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash(_muiStatusDashWrap);
            ctx.lineDashOffset = t * 0.03;
            ctx.beginPath();
            ctx.moveTo(-rx * 0.7, 0);
            ctx.quadraticCurveTo(-rx * 0.4, -r * 0.8, 0, -r * 0.6);
            ctx.quadraticCurveTo(rx * 0.4, -r * 0.4, rx * 0.7, 0);
            ctx.stroke();
            ctx.setLineDash(_muiStatusDashEmpty);
        }

        // Stress fracture crack lines during final 300ms
        if (fracturing && gfx < 2) {
            ctx.strokeStyle = 'rgba(234, 247, 242, ' + (0.6 + 0.4 * Math.sin(t * 0.07)) + ')';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-rx * 0.6, -ry * 0.2);
            ctx.lineTo(-rx * 0.3, ry * 0.4);
            ctx.lineTo(0, -ry * 0.3);
            ctx.lineTo(rx * 0.5, ry * 0.3);
            ctx.stroke();
        }
        ctx.restore();
        ctx.restore();

        // 3. Talisman seal stamp floating above held enemy head
        var headY = enemy.y - r * 1.2;
        var bob = reduced ? 0 : Math.sin(t * 0.0055 + enemy.x * 0.08) * 3.5;
        var talY = headY + bob;
        var talW = _muiClamp(r * 0.72, 22, 36);
        var talH = talW * 1.75;

        ctx.save();
        // Soft jade aura behind talisman
        if (gfx < 2 && S && S.jadeGlow) {
            ctx.globalCompositeOperation = 'lighter';
            var auraPulse = reduced ? 0.45 : (0.4 + 0.25 * Math.sin(t * 0.008));
            ctx.globalAlpha = auraPulse * fade;
            ctx.drawImage(S.jadeGlow, enemy.x - talW * 1.2, talY - talH * 0.75, talW * 2.4, talH * 2.0);
            ctx.globalCompositeOperation = 'source-over';
        }

        ctx.globalAlpha = 0.92 * fade;
        var talSurf = _muiGetTalismanSurface();
        ctx.drawImage(talSurf, enemy.x - talW * 0.5, talY - talH * 0.5, talW, talH);

        // Spiritual tether line descending to enemy head
        if (gfx < 2) {
            ctx.strokeStyle = 'rgba(61, 219, 176, 0.42)';
            ctx.lineWidth = 1.0;
            ctx.setLineDash(_muiStatusDashTether);
            ctx.beginPath();
            ctx.moveTo(enemy.x, talY + talH * 0.5);
            ctx.lineTo(enemy.x, enemy.y - r * 0.4);
            ctx.stroke();
            ctx.setLineDash(_muiStatusDashEmpty);
        }
        ctx.restore();
    }

    // 4. Soul Sunder: trigger flash, shattered armor plates, stun stars, soul chains, and 0.75s countdown ring
    if (sundered) {
        var sunderMax = typeof MUI_SUNDER_MS !== 'undefined' ? MUI_SUNDER_MS : 750;
        var sunderMs = enemy._muiSunderMs;
        var sunderElapsed = Math.max(0, sunderMax - sunderMs);
        var sunderFrac = _muiClamp(sunderMs / sunderMax, 0, 1);
        var sunderFade = _muiClamp(sunderMs / 140, 0, 1);
        var st = t + sunderElapsed;

        // Initial activation flash in the first 220ms
        if (sunderElapsed < 220) {
            var fpS = sunderElapsed / 220;
            ctx.save();
            if (gfx < 2) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (1 - fpS) * 0.88;
            ctx.strokeStyle = '#89efce';
            ctx.lineWidth = 2.4 * (1 - fpS * 0.5);
            ctx.beginPath();
            ctx.arc(enemy.x, enemy.y, r * (0.85 + fpS * 1.1), 0, MUI_TAU);
            ctx.stroke();
            if (gfx < 2 && S && S.jadeGlow) {
                ctx.globalAlpha = (1 - fpS) * 0.32;
                ctx.drawImage(S.jadeGlow, enemy.x - r * 1.25, enemy.y - r * 1.25, r * 2.5, r * 2.5);
            }
            ctx.translate(enemy.x, enemy.y);
            ctx.globalAlpha = (1 - fpS) * 0.9;
            ctx.strokeStyle = '#d3f9d7'; ctx.lineWidth = 1.2;
            const rayCount = gfx >= 2 || reduced ? 4 : 8;
            for (let ri = 0; ri < rayCount; ri++) {
                ctx.save(); ctx.rotate(ri * MUI_TAU / rayCount + 0.3);
                const rr = r * (0.65 + fpS * 0.9);
                ctx.beginPath(); ctx.moveTo(rr, 0); ctx.lineTo(rr + 6 * (1 - fpS), 0); ctx.stroke();
                ctx.restore();
            }
            if (sunderElapsed < 95) {
                const eyeW = _muiClamp(r * 0.6, 12, 32);
                ctx.strokeStyle = '#aaffdc'; ctx.lineWidth = 1.8;
                ctx.beginPath(); ctx.moveTo(-eyeW, -3); ctx.lineTo(-eyeW * 0.3, 1);
                ctx.moveTo(eyeW, -3); ctx.lineTo(eyeW * 0.3, 1); ctx.stroke();
            }
            ctx.restore();
        }

        _drawMuiSunderChains(enemy.x, footY, r, sunderFade, sunderElapsed, gfx, reduced);
        _drawMuiSunderArmor(enemy, r, sunderElapsed, sunderFade, gfx, reduced);
        _drawMuiSunderClock(enemy, r, sunderFrac, sunderFade, gfx);

        // Orbiting stun stars above the head
        var starSurf = _muiGetSunderStarSurface();
        var stunY = enemy.y - r * 1.18;
        var stunRx = Math.max(12, r * 0.50);
        var stunRy = Math.max(4, r * 0.16);
        var starSize = _muiClamp(r * 0.36, 11, 18);
        ctx.save();
        ctx.globalAlpha = 0.95 * sunderFade;
        for (var si = 0; si < 3; si++) {
            var sa = (reduced ? 0 : st * 0.008) + si * (MUI_TAU / 3);
            var sxp = enemy.x + Math.cos(sa) * stunRx;
            var syp = stunY + Math.sin(sa) * stunRy;
            ctx.drawImage(starSurf, sxp - starSize * 0.5, syp - starSize * 0.5, starSize, starSize);
        }
        ctx.restore();
    }

    // 5. Short jade flash from soul blade hit or windup wave
    if (flashed) {
        var fp = _muiClamp(enemy._muiHitFlashMs / 150, 0, 1);
        ctx.save();
        if (gfx < 2) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fp * 0.65;
        ctx.strokeStyle = '#EAF7F2';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, r * (1.02 + (1 - fp) * 0.2), 0, MUI_TAU);
        ctx.stroke();
        if (gfx < 2 && S && S.jadeGlow) {
            ctx.globalAlpha = fp * 0.42;
            ctx.drawImage(S.jadeGlow, enemy.x - r * 1.2, enemy.y - r * 1.2, r * 2.4, r * 2.4);
        }
        ctx.restore();
    }
}

function _drawMuiStatus(enemy) {
    if (enemy) {
        _drawMuiEnemyStatus(enemy);
    } else {
        _drawMuiStatusFx();
    }
}
