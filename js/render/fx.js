const _dangerCircle = new Float32Array(48);
for (let i = 0; i < 24; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 12;
    _dangerCircle[i * 2] = Math.cos(angle); _dangerCircle[i * 2 + 1] = Math.sin(angle);
}
const _dangerOrbitDash = [0.1, 0.065], _dangerLaneDash = [12, 22], _dangerEmptyDash = [];
function _dangerSigilSegment(path, front, x1, y1, x2, y2) {
    if (front) {
        if (x1 < 0 && x2 < 0) return;
        if (x1 < 0) { y1 += (y2 - y1) * (-x1 / (x2 - x1)); x1 = 0; }
        if (x2 < 0) { y2 = y1 + (y2 - y1) * (-x1 / (x2 - x1)); x2 = 0; }
    }
    path.moveTo(x1, y1); path.lineTo(x2, y2);
}
function _makeDangerSigil(front, reduced) {
    const path = new Path2D();
    for (let ring = 0; ring < (reduced ? 2 : 3); ring++) {
        const r = 0.87 - ring * 0.18;
        if (front) { path.moveTo(0, -r); path.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); }
        else { path.moveTo(r, 0); path.arc(0, 0, r, 0, Math.PI * 2); }
    }
    // two squares turned 45 degrees to each other make an eight pointed star
    for (let square = 0; square < 2; square++) for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + square * Math.PI / 4 + i * Math.PI / 2, b = a + Math.PI / 2;
        _dangerSigilSegment(path, front, Math.cos(a) * 0.72, Math.sin(a) * 0.72, Math.cos(b) * 0.72, Math.sin(b) * 0.72);
    }
    const count = reduced ? 8 : 16;
    for (let i = 0; i < count; i++) {
        const a = i * Math.PI * 2 / count, c = Math.cos(a), s = Math.sin(a), r = 0.79;
        const x1 = c * (r - 0.035), y1 = s * (r - 0.035), x2 = c * r - s * 0.025, y2 = s * r + c * 0.025;
        const x3 = c * (r + 0.035), y3 = s * (r + 0.035), x4 = c * r + s * 0.025, y4 = s * r - c * 0.025;
        _dangerSigilSegment(path, front, x1, y1, x2, y2); _dangerSigilSegment(path, front, x2, y2, x3, y3);
        _dangerSigilSegment(path, front, x3, y3, x4, y4); _dangerSigilSegment(path, front, x4, y4, x1, y1);
        if (!reduced) _dangerSigilSegment(path, front, c * 0.4, s * 0.4, c * 0.51, s * 0.51);
    }
    return path;
}
const _dangerSigil = _makeDangerSigil(false, false), _dangerSigilLow = _makeDangerSigil(false, true);
const _dangerSigilSector = _makeDangerSigil(true, false), _dangerSigilLowSector = _makeDangerSigil(true, true);

function _drawDangerScripture(shape, radius, width, span, progress, low, now) {
    ctx.save(); ctx.globalAlpha = 0.2 + progress * 0.24; ctx.strokeStyle = '#ff6a45'; ctx.lineWidth = 0.8;
    const orbit = !low && _gfxLevel < 2 && (!window._fxOpts || window._fxOpts.trails !== false);
    if (shape === 'strip') {
        ctx.beginPath();
        ctx.moveTo(0, -width * 0.45); ctx.lineTo(radius, -width * 0.45);
        ctx.moveTo(0, width * 0.45); ctx.lineTo(radius, width * 0.45);
        const count = low ? 4 : 8, size = Math.min(9, width * 0.36);
        for (let i = 0; i < count; i++) {
            const x = radius * (i + 0.5) / count;
            ctx.moveTo(x - size, 0); ctx.lineTo(x, -size); ctx.lineTo(x + size, 0); ctx.lineTo(x, size); ctx.closePath();
            ctx.moveTo(x, -size * 1.8); ctx.lineTo(x, size * 1.8);
        }
        ctx.stroke();
        if (orbit) {
            ctx.globalAlpha = 0.4 + progress * 0.15; ctx.strokeStyle = '#ffa07a'; ctx.lineWidth = 1;
            ctx.setLineDash(_dangerLaneDash); ctx.lineDashOffset = -now * 0.045;
            ctx.beginPath(); ctx.rect(radius * 0.04, -width * 0.45, radius * 0.92, width * 0.9); ctx.stroke();
        }
    } else {
        ctx.scale(radius, radius); ctx.lineWidth = 0.85 / radius;
        ctx.stroke(shape === 'sector' ? (low ? _dangerSigilLowSector : _dangerSigilSector) : (low ? _dangerSigilLow : _dangerSigil));
        if (orbit) {
            ctx.globalAlpha = 0.38 + progress * 0.2; ctx.strokeStyle = '#ffa07a'; ctx.lineWidth = 1 / radius;
            ctx.setLineDash(_dangerOrbitDash); ctx.lineDashOffset = -now * 0.00008;
            ctx.beginPath(); ctx.arc(0, 0, 0.6, shape === 'sector' ? -Math.PI / 2 : 0, shape === 'sector' ? Math.PI / 2 : Math.PI * 2); ctx.stroke();
        }
    }
    ctx.restore();
}

function _drawEnemyDangerWarnings() {
    const now = performance.now(), length = Math.hypot(canvas.width, canvas.height);
    for (let i = 0; i < marchosiasBlades.length; i++) {
        const b = marchosiasBlades[i];
        if (b.active || b.delay <= 0) continue;
        _drawDangerZone('strip', b.x, b.y, length, 1 - b.delay / MARCH_SWORD_WINDUP_MS, 0.3, now, b.angle, MARCH_SWORD_RADIUS);
    }
    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i]; if (!(e.hp > 0)) continue;
        if (e.type === 'dargruel' && e._chainWindupActive && e.chainTimer > 0) {
            const p = 1 - e.chainTimer / 400;
            for (let j = 0; j < 4; j++) _drawDangerZone('strip', e.x, e.y, length, p, 0.6, now, e._chainWindupAngle + (j - 1.5) * 0.28, 16);
        }
        if (e.type === 'marchosias' && e._ghostWindups) for (let j = 0; j < e._ghostWindups.length; j++) {
            const g = e._ghostWindups[j]; if (g.freezeTimer <= 0) continue;
            const dx = g.targetX - e.x, dy = g.targetY - e.y;
            _drawThreatRing(g.targetX, g.targetY, MARCH_SWORD_RADIUS, 1 - g.freezeTimer / MARCH_SWORD_WINDUP_MS);
            _drawDangerZone('strip', e.x, e.y, length, 1 - g.freezeTimer / MARCH_SWORD_WINDUP_MS, 0.3, now, Math.atan2(dy, dx), MARCH_SWORD_RADIUS);
        }
        if (e.type !== 'goliath' || e.phase !== 'true_form' || e._deathPhase) continue;
        const scale = e.size / 460, x = e.x + GOLIATH_EYE_POS.x * scale, y = e.y + GOLIATH_EYE_POS.y * scale;
        const joker = e._jokerState;
        if (joker) {
            const veil = joker.Veilshroud;
            if (veil && veil.lightningPending && veil.targets) for (let j = 0; j < veil.targets.length; j++) {
                const target = veil.targets[j];
                _drawDangerZone('circle', target.x, target.y, 100, veil.lightningCountdown / 1500, 0.6, now);
            }
            const raphael = joker.Raphael;
            if (raphael && raphael.telegraphing && raphael.targets) for (let j = 0; j < raphael.targets.length; j++) {
                const t = raphael.targets[j];
                _drawDangerZone('strip', raphael.originX, raphael.originY, length, Math.max(0, 1 - (raphael.telegraphEnd - now) / 1000), 0.3, now, Math.atan2(t.y - raphael.originY, t.x - raphael.originX), 15);
            }
            const marchosias = joker.Marchosias;
            if (marchosias && marchosias.windups) for (let j = 0; j < marchosias.windups.length; j++) {
                const w = marchosias.windups[j]; _drawDangerZone('strip', x, y, length, w.timer / w.dur, 0.3, now, Math.atan2(w.targetY - y, w.targetX - x), 46);
            }
            const egregor = joker.Egregor;
            if (egregor && egregor.phase === 'charging') _drawDangerZone('sector', e.x, e.y, Math.hypot(egregor.targetX - e.x, egregor.targetY - e.y) + 100, egregor.windupTimer / 3000, 0.6, now, egregor.angle, 0, Math.PI, false, true);
            const leviathan = joker.Leviathan;
            if (leviathan && leviathan.phase === 'warning') _drawDangerZone('strip', e.x, e.y, length, leviathan.warnTimer / 1500, 0.6, now, Math.atan2(player.y - e.y, player.x - e.x), 40, Math.PI, false, true);
        }
        if (e._verdictPhase === 'channeling') {
            const dx = (e._verdictLocked ? e._verdictLockX : player.x) - x, dy = (e._verdictLocked ? e._verdictLockY : player.y) - y;
            _drawDangerZone('strip', x, y, Math.hypot(dx, dy), e._verdictChannelTimer / GOLIATH_VERDICT_CHANNEL_MS, 1, now, Math.atan2(dy, dx), 123);
        }
        if (e._meteorPhase === 'charging') {
            const count = e._meteorTargets && e._meteorTargets.length ? Math.min(5, e._meteorTargets.length + 2) : 2;
            const angle = Math.atan2(player.y - y, player.x - x);
            for (let j = 0; j < count; j++) _drawDangerZone('strip', x, y, length, e._meteorChargeTimer / 800, 0.9, now, angle + (j - (count - 1) / 2) * 0.18, 46);
        }
    }
    // Ulysses' Return waves outlive the Thaelis that cast them, so they are read from their own list
    if (typeof _thaelisWaves !== 'undefined') for (let i = 0; i < _thaelisWaves.length; i++) {
        const w = _thaelisWaves[i];
        // the red zone belongs to the gate only, it goes out the moment the wave launches
        if (w.phase === 'gate') _drawDangerZone('strip', w.ox, w.oy, w.len, 1 - w.timer / w.dur, 0.6, now, w.angle, w.halfWidth);
        else if (w.phase === 'fly' && typeof _drawThreatRing === 'function') _drawThreatRing(w.x, w.y, w.halfWidth + 15, 1);
    }
}

// All area warnings share geometry, timing marks and a dark boundary underlay.
function _dangerPath(shape, radius, width, span, scale) {
    ctx.beginPath();
    if (shape === 'strip') ctx.rect(0, -width * scale, radius, width * 2 * scale);
    else if (shape === 'sector') { ctx.moveTo(0, 0); ctx.arc(0, 0, radius * scale, -span / 2, span / 2); ctx.closePath(); }
    else ctx.arc(0, 0, radius * scale, 0, Math.PI * 2);
}

function _drawDangerZone(shape, x, y, radius, progress, intensity, now, angle = 0, width = 0, span = Math.PI, targeted = false, boundaryOnly = false) {
    if (!(radius > 0)) return;
    const p = Math.max(0, Math.min(1, progress)), fo = window._fxOpts, low = _mobPerf || _gfxLevel >= 2;
    const red = window._dangerGuide === true || !fo || fo.dangerWarn !== false;
    const boundary = red ? '#ff4631' : '#e4e0d9', tickLit = red ? '#ffd9c2' : '#ede9df', tickDim = red ? '#f2503a' : '#727681';
    const pulse = 0.5 + 0.5 * Math.sin(now * (0.006 + p * 0.012));
    if (shape === 'tempest' && !boundaryOnly) {
        if (!red) return;
        ctx.save(); ctx.shadowBlur = 0; ctx.setLineDash(_dangerEmptyDash); ctx.lineDashOffset = 0;
        ctx.globalAlpha = 0.16 + p * 0.1 + pulse * 0.04; ctx.fillStyle = '#ff3a24';
        ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
        // a band of light just inside the rim, so the zone has an edge even before the sigil lines are readable
        ctx.save(); ctx.clip(); ctx.globalAlpha = 0.14 + pulse * 0.07; ctx.strokeStyle = '#ff4631'; ctx.lineWidth = low ? 14 : 24; ctx.stroke(); ctx.restore();
        ctx.save(); ctx.translate(x, y); _drawDangerScripture('circle', radius, 0, span, p, low, now); ctx.restore();
        if (!fo || fo.particles !== false) {
            ctx.globalAlpha = 0.25 + p * 0.4; ctx.fillStyle = '#efd0cc'; ctx.beginPath();
            const count = low ? 5 : 10;
            for (let i = 0; i < count; i++) {
                const ph = (now * 0.0005 * (1 + p) + i * 0.618034) % 1, a = i * 2.39996 + ph * 3, r = radius * (0.9 - ph * 0.7);
                ctx.rect(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, 1.2, 1.2);
            }
            ctx.fill();
        }
        if (p > 0.55 && !low && (!fo || fo.glow !== false) && _riftArt) {
            const k = (p - 0.55) / 0.45;
            ctx.globalAlpha = k * 0.45; ctx.drawImage(_riftArt.glow, x - 16, y - radius * 0.8 * k, 32, radius * 0.8 * k + 12);
        }
        if (p > 0.92 && (!fo || fo.screenFlash !== false)) {
            ctx.globalAlpha = (p - 0.92) * 0.8; ctx.fillStyle = '#f8e5da';
            ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
        }
        if (targeted && p > 0.6 && !low && _gfxLevel === 0 && (!fo || fo.screenFlash !== false)) {
            ctx.globalAlpha = (p - 0.6) * 0.2 * (0.5 + pulse * 0.5); ctx.fillStyle = '#ff4631';
            ctx.fillRect(0, 0, canvas.width, 3); ctx.fillRect(0, canvas.height - 3, canvas.width, 3);
            ctx.fillRect(0, 3, 3, canvas.height - 6); ctx.fillRect(canvas.width - 3, 3, 3, canvas.height - 6);
        }
        ctx.restore(); return;
    }
    const area = shape === 'strip' ? radius * width * 2 : radius * radius * (shape === 'sector' ? span / 2 : Math.PI);
    const budget = intensity < 0.4 ? 0.1 : intensity < 0.8 ? 0.2 : 0.35;
    const big = area > canvas.width * canvas.height * budget * 0.6;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.shadowBlur = 0; ctx.setLineDash(_dangerEmptyDash); ctx.lineDashOffset = 0;
    if (red && shape !== 'wave' && shape !== 'tempest' && !boundaryOnly) {
        ctx.globalAlpha = big ? 0.05 : 0.08 + intensity * p * 0.11;
        ctx.fillStyle = '#ff3a24'; _dangerPath(shape, radius, width, span, 1); ctx.fill();
        // the charge fills from the origin (or the centre) out to the rim, so the zone is never an empty outline
        if (p > 0) {
            ctx.globalAlpha = big ? 0.06 : 0.12 + p * 0.12; ctx.fillStyle = '#ff4a30';
            if (shape === 'strip') { ctx.beginPath(); ctx.rect(0, -width, radius * p, width * 2); }
            else _dangerPath(shape, radius, width, span, p);
            ctx.fill();
        }
        // a band of light just inside the rim keeps big zones readable without filling them
        ctx.save(); _dangerPath(shape, radius, width, span, 1); ctx.clip();
        ctx.globalAlpha = 0.22 + pulse * 0.1; ctx.strokeStyle = '#ff4a30';
        ctx.lineWidth = Math.min(low ? 12 : 22, (shape === 'strip' ? width : radius) * 0.9); ctx.stroke();
        ctx.restore();
    }
    if (red && shape !== 'tempest' && shape !== 'wave' && !boundaryOnly) _drawDangerScripture(shape, radius, width, span, p, low, now);
    if (shape !== 'wave' && shape !== 'strip') {
        ctx.globalAlpha = 0.22 + p * 0.16; ctx.strokeStyle = boundary; ctx.lineWidth = 1;
        _dangerPath(shape, radius, width, span, 1 + (1 - p) * 0.1); ctx.stroke();
    }
    const count = radius < 60 && shape !== 'strip' ? 12 : 24, lit = Math.floor(p * count);
    for (let pass = 0; pass < 2; pass++) {
        ctx.globalAlpha = pass ? 0.9 : 0.35; ctx.strokeStyle = pass ? tickLit : tickDim; ctx.lineWidth = pass ? 1.5 : 1; ctx.beginPath();
        for (let i = 0; i < count; i++) {
            if ((i < lit) !== !!pass) continue;
            if (shape === 'strip') {
                const k = radius * (i + 0.5) / count;
                ctx.moveTo(k, -width + 3); ctx.lineTo(k, -width + 6);
                ctx.moveTo(k, width - 3); ctx.lineTo(k, width - 6);
            } else {
                const a = -span / 2 + (i + 0.5) * span / count;
                const c = shape === 'sector' ? Math.cos(a) : _dangerCircle[i * 24 / count * 2];
                const v = shape === 'sector' ? Math.sin(a) : _dangerCircle[i * 24 / count * 2 + 1];
                const outer = Math.max(2, radius - 5), inner = Math.max(1, radius - 9);
                ctx.moveTo(c * inner, v * inner); ctx.lineTo(c * outer, v * outer);
            }
        }
        ctx.stroke();
    }
    if (shape === 'strip') {
        ctx.globalAlpha = 0.35; ctx.strokeStyle = tickLit; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(radius * (1 - p), -width + 7); ctx.lineTo(radius * (1 - p), width - 7); ctx.stroke();
    }
    _dangerPath(shape, radius, width, span, 1);
    if (red && (!fo || fo.glow !== false)) {
        // soft additive glow built from wide strokes, no shadowBlur; phones get the tight pass only
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ff3820';
        if (!low) { ctx.globalAlpha = 0.1 + pulse * 0.04; ctx.lineWidth = 13; ctx.stroke(); }
        ctx.globalAlpha = low ? 0.18 : 0.22 + pulse * 0.06; ctx.lineWidth = 6; ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#100d18'; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = boundary; ctx.lineWidth = 1.3; ctx.stroke();
    if (shape !== 'strip' && shape !== 'wave' && p > 0) {
        ctx.globalAlpha = 0.9; ctx.strokeStyle = red ? '#ff8057' : '#f4f0e7'; ctx.lineWidth = 1.8; ctx.beginPath();
        const start = shape === 'sector' ? -span / 2 : -Math.PI / 2, sweep = shape === 'sector' ? span : Math.PI * 2;
        ctx.arc(0, 0, radius, start, start + sweep * p); ctx.stroke();
    }
    ctx.restore();
}


// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// render/fx.js — extracted from render.js (shared visual effects: raphael lasers,
// persian tile, dimensional rifts, dim-break zones, boss shockwaves, chain
// lightning, demon-gift aura, vanguard threads, sentinel, polygon helper,
// explosion/particle, scattered projectile, lightning-bolt helpers).
// Depends on core.js (_getGlowSprite, _mobPerf, _gfxLevel).

function drawRaphaelLasers() {
    raphaelLasers.forEach(laser => {
        const dx = laser.end.x - laser.start.x, dy = laser.end.y - laser.start.y;
        const distance = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
        const length = _capBeamLength(laser, laser.start.x, laser.start.y, angle, distance, laser.fired);
        const endX = laser.start.x + Math.cos(angle) * length, endY = laser.start.y + Math.sin(angle) * length;
        ctx.save();
        _capClipEnemyDraw(ctx, laser.start.x, laser.start.y, laser);
        if (!laser.fired) {
            _drawDangerZone('strip', laser.start.x, laser.start.y, length, 1 - laser.delay / 1000, 0.3, performance.now(), angle, 15);
        } else {
            let prog = laser.duration / 200;
            // outer glow
            ctx.strokeStyle = `rgba(255,30,30,${prog * 0.6})`;
            ctx.lineWidth = 50 * prog;
            if (!_mobPerf) ctx.shadowColor = "red";
            if (!_mobPerf) ctx.shadowBlur = 40;
            ctx.beginPath();
            ctx.moveTo(laser.start.x, laser.start.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            // core beam
            ctx.strokeStyle = `rgba(255,80,80,${prog})`;
            ctx.lineWidth = 30 * prog;
            if (!_mobPerf) ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.moveTo(laser.start.x, laser.start.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            // bright center
            ctx.strokeStyle = `rgba(255,255,255,${prog})`;
            ctx.lineWidth = 10 * prog;
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.moveTo(laser.start.x, laser.start.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
        }
        ctx.restore();
    });
}

// Persian/Moroccan tile pattern helper
// Vẽ một tile hoa văn Ba Tư tại (tx,ty), kích thước tileSize, với alpha và màu chủ
function _drawPersianTile(tx, ty, tileSize, baseAlpha, hue) {
    const h = tileSize / 2;
    const q = tileSize / 4;
    const e = tileSize / 8;

    ctx.save();
    ctx.translate(tx, ty);

    // Outer diamond frame
    ctx.strokeStyle = `hsla(${hue},70%,55%,${baseAlpha * 0.9})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -h); ctx.lineTo(h, 0);
    ctx.lineTo(0, h); ctx.lineTo(-h, 0);
    ctx.closePath(); ctx.stroke();

    // Inner square (rotated 45° = diamond)
    const iS = h * 0.55;
    ctx.strokeStyle = `hsla(${hue + 20},65%,65%,${baseAlpha * 0.7})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -iS); ctx.lineTo(iS, 0);
    ctx.lineTo(0, iS); ctx.lineTo(-iS, 0);
    ctx.closePath(); ctx.stroke();

    // 4-petal flower (arabesque)
    const petalR = h * 0.38;
    for (let p = 0; p < 4; p++) {
        const pa = (p / 4) * Math.PI * 2;
        const px = Math.cos(pa) * petalR * 0.42;
        const py = Math.sin(pa) * petalR * 0.42;
        ctx.strokeStyle = `hsla(${hue + 30},75%,70%,${baseAlpha * 0.8})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(px, py, petalR * 0.38, petalR * 0.22,
            pa + Math.PI / 2, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Center cross
    ctx.strokeStyle = `hsla(${hue},80%,80%,${baseAlpha * 0.6})`;
    ctx.lineWidth = 0.8;
    const cs = h * 0.18;
    ctx.beginPath();
    ctx.moveTo(-cs, 0); ctx.lineTo(cs, 0);
    ctx.moveTo(0, -cs); ctx.lineTo(0, cs);
    ctx.stroke();

    // 4 corner accent dots
    const dotR = h * 0.07;
    ctx.fillStyle = `hsla(${hue + 40},80%,80%,${baseAlpha * 0.7})`;
    for (let p = 0; p < 4; p++) {
        const pa = (p / 4) * Math.PI * 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(Math.cos(pa) * h * 0.7, Math.sin(pa) * h * 0.7, dotR, 0, Math.PI * 2);
        ctx.fill();
    }

    // 8-fold star lines
    ctx.strokeStyle = `hsla(${hue + 10},60%,60%,${baseAlpha * 0.4})`;
    ctx.lineWidth = 0.6;
    for (let s = 0; s < 8; s++) {
        const sa = (s / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(sa) * h * 0.2, Math.sin(sa) * h * 0.2);
        ctx.lineTo(Math.cos(sa) * h * 0.48, Math.sin(sa) * h * 0.48);
        ctx.stroke();
    }

    ctx.restore();
}

// Dimensional Rift, full animated ctx render (always active, drawn before enemies)
// Dimensional Rift void sprite: generated reference render, chroma-keyed
// and trimmed the same way as the other sprite-replaced assets this game
// uses. Shows a torn-open window into another universe (starfield +
// distant galaxy) instead of a flat dark gradient disc.
const _riftVoidImg = new Image();
_riftVoidImg.src = 'assets/images/game/effects/rift-void.webp';
// Force async decode now instead of on first draw - this sprite is only
// ever drawn once a rift actually spawns (a conditional Skill A proc that
// might not happen until well into a run), so without this the browser
// decodes the full PNG synchronously on that first draw call, causing a
// one-time frame hitch right as the rift appears.
_riftVoidImg.decode().catch(() => {});

// Libra's own background art for the blood-garden reskin below - same
// chroma-keyed/trimmed prep as rift-void.png, swapped in as the base layer
// under the procedural flowers/vines instead of the void starfield. Falls
// back to the procedural ink-wash pool alone (already implemented) until
// this file actually exists on disk.
const _riftGardenImg = new Image();
_riftGardenImg.src = 'assets/images/game/effects/rift-blood-garden.webp';
_riftGardenImg.decode().catch(() => {});

// Libra (Blood Arrow) reskin of Dimensional Rift: instead of the sci-fi
// void tear, the same spot blooms into a small patch of red spider lilies
// growing out of a dark ink-wash pool - purely cosmetic, every mechanic
// (radius, timer, bullet absorption, chain lightning, pull) stays on the
// same untouched `rift` object. Layout (bloom positions/sizes, pool outline)
// is rolled once per rift instance and cached on it so the garden doesn't
// reshuffle every frame.
let _fxRiftSpriteCache = null;
let _fxGardenSeed = 0x19a4f31;
function _fxGardenRandom() {
    _fxGardenSeed ^= _fxGardenSeed << 13; _fxGardenSeed ^= _fxGardenSeed >>> 17; _fxGardenSeed ^= _fxGardenSeed << 5;
    return (_fxGardenSeed >>> 0) / 4294967296;
}
function _fxRiftNow() {
    return typeof _fxNow === 'function' ? _fxNow() : performance.now();
}
function _fxRiftNoise(seed) {
    const value = Math.sin(seed * 12.9898) * 43758.5453;
    return value - Math.floor(value);
}
function _fxGetRiftSprites() {
    if (_fxRiftSpriteCache) return _fxRiftSpriteCache;
    const makeGlow = (dim, stops) => {
        const c = document.createElement('canvas'); c.width = c.height = dim;
        const g = c.getContext('2d'), h = dim / 2;
        const gr = g.createRadialGradient(h, h, stops[0][0] * h, h, h, h);
        for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
        g.fillStyle = gr; g.fillRect(0, 0, dim, dim);
        return c;
    };
    const makeRing = (dim, rim, core) => {
        const c = document.createElement('canvas'); c.width = c.height = dim;
        const g = c.getContext('2d'), h = dim / 2, r = h * 0.78;
        g.strokeStyle = rim; g.lineWidth = 7;
        g.beginPath(); g.arc(h, h, r, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = core; g.lineWidth = 2.2;
        g.beginPath(); g.arc(h, h, r, 0, Math.PI * 2); g.stroke();
        return c;
    };
    _fxRiftSpriteCache = {
        voidHalo: makeGlow(160, [[0.3, 'rgba(157,78,221,0.12)'], [1, 'rgba(157,78,221,0)']]),
        voidFallback: makeGlow(128, [[0, 'rgba(2,1,5,1)'], [0.6, 'rgba(60,9,108,0.55)'], [1, 'rgba(36,0,70,0)']]),
        gardenPool: makeGlow(128, [[0, 'rgba(40,0,6,0.88)'], [0.7, 'rgba(70,0,8,0.62)'], [1, 'rgba(20,0,4,0)']]),
        gardenPulse: makeGlow(128, [[0, 'rgba(200,15,28,0.1)'], [1, 'rgba(180,10,20,0)']]),
        gardenWisp: makeGlow(32, [[0, 'rgba(255,120,140,0.92)'], [1, 'rgba(255,60,80,0)']]),
        voidSnap: makeRing(128, 'rgba(157,78,221,0.75)', '#e0ffff'),
        bloodSnap: makeRing(128, 'rgba(220,20,38,0.78)', '#ffd8dc'),
    };
    return _fxRiftSpriteCache;
}

// I draw the Libra blood-garden reskin of Dimensional Rift using cached sprites.
function _drawDimensionalRiftBloodGarden(rift, alpha) {
    const r = rift.radius;
    if (!rift._gardenBlooms) {
        const bloomCount = 6 + Math.floor(_fxGardenRandom() * 3);
        rift._gardenBlooms = [];
        for (let i = 0; i < bloomCount; i++) {
            const a = _fxGardenRandom() * Math.PI * 2;
            const dist = _fxGardenRandom() * r * 0.65;
            rift._gardenBlooms.push({
                x: Math.cos(a) * dist, y: Math.sin(a) * dist,
                scale: 0.4 + _fxGardenRandom() * 0.5, rot: _fxGardenRandom() * Math.PI * 2,
                sway: _fxGardenRandom() * Math.PI * 2, petals: 6 + Math.floor(_fxGardenRandom() * 3),
            });
        }
        const poolPoints = 10 + Math.floor(_fxGardenRandom() * 4);
        rift._gardenPool = [];
        for (let i = 0; i < poolPoints; i++) {
            rift._gardenPool.push({ angle: (Math.PI * 2 / poolPoints) * i, r: r * (0.75 + _fxGardenRandom() * 0.4) });
        }
        const petalCount = 5 + Math.floor(_fxGardenRandom() * 4);
        rift._gardenPetals = [];
        for (let i = 0; i < petalCount; i++) {
            rift._gardenPetals.push({
                seedX: (_fxGardenRandom() - 0.5) * r * 1.6, phase: _fxGardenRandom(),
                speed: 0.00012 + _fxGardenRandom() * 0.00008, sway: _fxGardenRandom() * Math.PI * 2,
                size: 3 + _fxGardenRandom() * 2.5, rotSpeed: (_fxGardenRandom() - 0.5) * 0.003,
            });
        }
        const wispCount = 3 + Math.floor(_fxGardenRandom() * 3);
        rift._gardenWisps = [];
        for (let i = 0; i < wispCount; i++) {
            rift._gardenWisps.push({
                seedX: (_fxGardenRandom() - 0.5) * r * 1.2, phase: _fxGardenRandom(),
                speed: 0.00009 + _fxGardenRandom() * 0.00006, sway: _fxGardenRandom() * Math.PI * 2,
                size: 2 + _fxGardenRandom() * 2,
            });
        }
    }

    const now = _fxRiftNow();
    const spr = _fxGetRiftSprites();
    const reduced = !!(window._fxOpts && window._fxOpts.reducedMotion);
    ctx.save();
    ctx.translate(rift.x, rift.y);

    if (_riftGardenImg.complete && _riftGardenImg.naturalWidth) {
        const d = r * 2.2;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(_riftGardenImg, -d / 2, -d / 2, d, d);
        ctx.restore();
    } else {
        ctx.drawImage(spr.gardenPool, -r * 1.15, -r * 1.15, r * 2.3, r * 2.3);
    }

    ctx.beginPath();
    for (let i = 0; i < rift._gardenPool.length; i++) {
        const point = rift._gardenPool[i];
        const px = Math.cos(point.angle) * point.r, py = Math.sin(point.angle) * point.r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(8, 0, 2, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (!reduced) {
        const breathe = 0.5 + 0.5 * Math.sin((rift._age || 0) * 1.2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * (0.28 + breathe * 0.24);
        ctx.drawImage(spr.gardenPulse, -r * 1.05, -r * 1.05, r * 2.1, r * 2.1);
        ctx.restore();
    }

    ctx.save();
    ctx.rotate(rift._ringRot || 0);
    const vineCount = 8;
    for (let i = 0; i < vineCount; i++) {
        const a = (i / vineCount) * Math.PI * 2;
        const baseX = Math.cos(a) * r * 0.95, baseY = Math.sin(a) * r * 0.95;
        const curl = reduced ? 0 : Math.sin(a * 3 + now / 900) * 8;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.quadraticCurveTo(
            baseX + Math.cos(a) * 14 + curl, baseY + Math.sin(a) * 14,
            baseX + Math.cos(a) * 20, baseY + Math.sin(a) * 20 + curl
        );
        ctx.strokeStyle = 'rgba(120, 5, 15, 0.6)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
    }
    ctx.restore();

    for (const bloom of rift._gardenBlooms) {
        ctx.save();
        ctx.translate(bloom.x, bloom.y);
        ctx.scale(bloom.scale, bloom.scale);
        ctx.rotate(bloom.rot + (reduced ? 0 : Math.sin(now / 700 + bloom.sway) * 0.08));
        for (let p = 0; p < bloom.petals; p++) {
            const pa = (Math.PI * 2 / bloom.petals) * p;
            const len = 22, curl = (p % 2 === 0 ? 1 : -1) * 0.7;
            ctx.save();
            ctx.rotate(pa);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(len * 0.4, curl * 8, len * 0.8, curl * 22, len * 0.85, curl * 32);
            ctx.strokeStyle = 'rgba(210, 10, 20, 0.95)';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.restore();
        }
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 220, 220, 0.85)';
        ctx.fill();
        ctx.restore();
    }

    if ((window._gfxLevel || 0) < 2 && !reduced) {
        for (const p of rift._gardenPetals) {
            const cycle = ((now * p.speed) + p.phase) % 1;
            const py = -r * 0.9 + cycle * r * 1.9;
            const px = p.seedX + Math.sin(now / 600 + p.sway) * 10;
            const fadeEdge = Math.min(1, Math.min(cycle, 1 - cycle) * 6);
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(now * p.rotSpeed);
            ctx.globalAlpha = alpha * fadeEdge * 0.85;
            ctx.fillStyle = 'rgba(200, 20, 30, 0.9)';
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        for (const w of rift._gardenWisps) {
            const cycle = ((now * w.speed) + w.phase) % 1;
            const wy = r * 0.8 - cycle * r * 1.6;
            const wx = w.seedX + Math.sin(now / 500 + w.sway) * 8;
            const flicker = 0.5 + 0.5 * Math.sin(now / 180 + w.sway * 3);
            const fadeEdge = Math.min(1, Math.min(cycle, 1 - cycle) * 5);
            const wr = w.size * 3;
            ctx.globalAlpha = alpha * fadeEdge * flicker;
            ctx.drawImage(spr.gardenWisp, wx - wr, wy - wr, wr * 2, wr * 2);
        }
    }

    ctx.restore();
}

function _drawDimensionalRiftsCtx() {
    if (!dimensionalRifts || !dimensionalRifts.length) return;
    const _bloodGarden = typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo');
    const reduced = !!(window._fxOpts && window._fxOpts.reducedMotion);
    const spr = _fxGetRiftSprites();
    const phase = Math.floor(_fxRiftNow() / 90);
    ctx.save();
    for (const rift of dimensionalRifts) {
        const maxT = rift.maxTimer || 3000;
        const elapsed = Math.max(0, maxT - rift.timer);
        const openT = Math.min(1, elapsed / 220);
        const closeT = rift.timer < 280 ? Math.max(0, rift.timer / 280) : 1;
        const openEase = 1 - Math.pow(1 - openT, 3);
        const closeEase = 1 - (1 - closeT) * (1 - closeT);
        const alpha = closeT;
        const r = rift.radius;

        ctx.save();
        ctx.globalAlpha = alpha;
        if (openT < 1 || closeT < 1) {
            const sx = (0.28 + 0.72 * openEase) * (0.22 + 0.78 * closeEase);
            const sy = (0.85 + 0.15 * openEase) * (0.22 + 0.78 * closeEase);
            ctx.translate(rift.x, rift.y);
            ctx.scale(sx, sy);
            ctx.translate(-rift.x, -rift.y);
        }

        if (_bloodGarden) {
            _drawDimensionalRiftBloodGarden(rift, alpha);
            if (rift._particles) for (const p of rift._particles) {
                ctx.globalAlpha = alpha * Math.max(0, p.life);
                ctx.fillStyle = p.isCyan ? 'rgba(160,10,20,0.9)' : 'rgba(255,90,110,0.9)';
                ctx.beginPath();
                ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
                ctx.fill();
            }
            if ((openT < 0.75 || closeT < 0.65) && !reduced) {
                const snapR = r * (openT < 0.75 ? 0.55 + 0.75 * openEase : 0.4 + 0.75 * closeEase);
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = (openT < 0.75 ? 1 - openT / 0.75 : 1 - closeT / 0.65) * 0.85;
                ctx.drawImage(spr.bloodSnap, rift.x - snapR, rift.y - snapR, snapR * 2, snapR * 2);
            }
            ctx.restore();
            continue;
        }

        if (_riftVoidImg.complete && _riftVoidImg.naturalWidth) {
            const d = r * 2.0;
            if (!_mobPerf && _gfxLevel <= 1) {
                const haloR = d * 0.75;
                ctx.drawImage(spr.voidHalo, rift.x - haloR, rift.y - haloR, haloR * 2, haloR * 2);
            }
            const dImg = d * 1.18;
            ctx.save();
            ctx.beginPath();
            ctx.arc(rift.x, rift.y, d / 2, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(_riftVoidImg, rift.x - dImg / 2, rift.y - dImg / 2, dImg, dImg);
            ctx.restore();
        } else {
            ctx.drawImage(spr.voidFallback, rift.x - r * 1.25, rift.y - r * 1.25, r * 2.5, r * 2.5);
            ctx.beginPath();
            ctx.arc(rift.x, rift.y, r * 0.75, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(2,1,5,1)';
            ctx.fill();
        }

        ctx.save();
        ctx.translate(rift.x, rift.y);
        ctx.rotate(rift._ringRot || 0);

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,245,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(157,78,221,0.72)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Inward vortex suction arcs on high/med.
        if (_gfxLevel < 2 && !reduced) {
            ctx.strokeStyle = 'rgba(0,245,255,0.32)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            for (let v = 0; v < 4; v++) {
                const va = (v * Math.PI / 2) + (rift._age || 0) * 0.6;
                ctx.moveTo(Math.cos(va) * r * 1.25, Math.sin(va) * r * 1.25);
                ctx.quadraticCurveTo(
                    Math.cos(va + 0.5) * r * 0.85, Math.sin(va + 0.5) * r * 0.85,
                    Math.cos(va + 0.9) * r * 0.45, Math.sin(va + 0.9) * r * 0.45
                );
            }
            ctx.stroke();
        }

        for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2;
            const inner = r * 0.78;
            const outer = r * (1.0 + (i % 3 === 0 ? 0.08 : 0.04));
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
            ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
            ctx.strokeStyle = 'rgba(224,170,255,0.6)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        ctx.restore();

        const noiseSeed = phase * 131 + rift.x * 0.17 + rift.y * 0.11;
        const triggerGlitch = !reduced && _fxRiftNoise(noiseSeed) < 0.18;
        ctx.save();
        ctx.translate(rift.x, rift.y);
        for (let ci = 0; ci < rift.cracksInfo.length; ci++) {
            const crack = rift.cracksInfo[ci];
            const cAngle = crack.baseAngle + (triggerGlitch ? (_fxRiftNoise(noiseSeed + ci * 71 + 1) - 0.5) * 0.2 : 0);
            const cLen = crack.maxLength * (triggerGlitch ? (0.85 + _fxRiftNoise(noiseSeed + ci * 71 + 2) * 0.3) : 1);
            let lastX = 0, lastY = 0;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            for (let s = 1; s <= 4; s++) {
                const ratio = s / 4;
                const tx = Math.cos(cAngle) * cLen * ratio;
                const ty = Math.sin(cAngle) * cLen * ratio;
                const jitter = s < 4 ? (r * 0.22) : 0;
                const offset = reduced ? 0 : (_fxRiftNoise(noiseSeed + ci * 71 + s * 17) - 0.5) * jitter;
                lastX = tx + (-Math.sin(cAngle) * offset);
                lastY = ty + (Math.cos(cAngle) * offset);
                ctx.lineTo(lastX, lastY);
            }
            ctx.strokeStyle = triggerGlitch ? 'rgba(255,255,255,0.85)' : 'rgba(216,0,255,0.85)';
            ctx.lineWidth = triggerGlitch ? 3.0 : 1.5;
            ctx.stroke();

            if (crack.hasSubBranch && triggerGlitch) {
                const bAngle = cAngle + (_fxRiftNoise(noiseSeed + ci * 71 + 3) > 0.5 ? 0.5 : -0.5);
                ctx.beginPath();
                ctx.moveTo(lastX * 0.5, lastY * 0.5);
                ctx.lineTo(lastX * 0.5 + Math.cos(bAngle) * 20, lastY * 0.5 + Math.sin(bAngle) * 20);
                ctx.strokeStyle = 'rgba(0,245,255,0.7)';
                ctx.lineWidth = 1.2;
                ctx.stroke();
            }
        }
        ctx.restore();

        if ((openT < 0.75 || closeT < 0.65) && !reduced) {
            const snapR = r * (openT < 0.75 ? 0.55 + 0.75 * openEase : 0.4 + 0.75 * closeEase);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (openT < 0.75 ? 1 - openT / 0.75 : 1 - closeT / 0.65) * 0.9;
            ctx.drawImage(spr.voidSnap, rift.x - snapR, rift.y - snapR, snapR * 2, snapR * 2);
            ctx.globalCompositeOperation = 'source-over';
        }

        if (rift._particles) for (const p of rift._particles) {
            ctx.globalAlpha = alpha * Math.max(0, p.life);
            ctx.fillStyle = p.isCyan ? '#00e5ff' : '#ff007f';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }
    ctx.restore();
}

// Collective Collapse keeps its original lifetime while the body dissolves in stages.
function _drawEgregorDeathBursts() {
    if (!window._egregorDeathBursts || !window._egregorDeathBursts.length) return;
    if (!_riftArt) _riftArt = _bakeRiftArt();
    if (!_egBodyArt) _egBodyArt = _bakeEgregorBodyArt();
    const now = performance.now(), fo = window._fxOpts, glow = !fo || fo.glow !== false, parts = !fo || fo.particles !== false;
    const low = _mobPerf || _gfxLevel >= 2;
    for (const b of window._egregorDeathBursts) {
        const t = (now - b.spawnAt) / b.duration;
        if (t < 0 || t >= 1) continue;
        ctx.save(); ctx.translate(b.x, b.y); ctx.shadowBlur = 0;
        if (t < 0.44) {
            const fold = Math.max(0.015, 1 - Math.pow(t / 0.44, 1.6)), base = b.size * 0.5 * fold;
            ctx.lineCap = 'round';
            for (let i = 0; i < 10; i++) {
                if (b.tentMask !== undefined && !(b.tentMask & (1 << i))) continue;
                const a = i / 10 * Math.PI * 2 + Math.sin(t * 70 + i) * 0.09;
                const rr = b.size * (0.85 + i % 3 * 0.12) * fold;
                ctx.strokeStyle = '#39263f'; ctx.lineWidth = 16 * fold + 1;
                ctx.beginPath(); ctx.moveTo(Math.cos(a) * base * 0.3, Math.sin(a) * base * 0.3);
                ctx.quadraticCurveTo(Math.cos(a + 0.5) * rr * 0.7, Math.sin(a + 0.5) * rr * 0.7, Math.cos(a) * rr, Math.sin(a) * rr); ctx.stroke();
                ctx.strokeStyle = '#9a6f9e'; ctx.lineWidth = 2 * fold; ctx.stroke();
            }
            _drawEgregorBodySurface(Math.min(5, b.rage || 0), base, now, low ? 36 : 80);
            for (let i = 0; i < 4; i++) {
                const fade = Math.max(0, 1 - (t - i * 0.055) / 0.08);
                if (fade <= 0) continue;
                ctx.globalAlpha = fade; ctx.fillStyle = '#e3e2df';
                ctx.beginPath(); ctx.ellipse((i & 1 ? -1 : 1) * base * (i < 2 ? 0.18 : 0.5), -base * (i < 2 ? 0.28 : 0.18), base * (i < 2 ? 0.16 : 0.1), base * 0.12, 0, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1;
            if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; const size = 35 + (1 - fold) * 75; ctx.drawImage(_riftArt.glow, -size / 2, -size / 2, size, size); ctx.globalCompositeOperation = 'source-over'; }
            if (parts) {
                ctx.globalAlpha = 0.65; ctx.strokeStyle = '#c7b1e0'; ctx.lineWidth = 1; ctx.beginPath();
                for (let i = 0; i < (low ? 10 : 30); i++) { const a = i * 2.39996, rr = b.size * (0.4 + (1 - t / 0.44) * (0.2 + i % 5 * 0.15)); ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); ctx.lineTo(Math.cos(a) * rr * 0.83, Math.sin(a) * rr * 0.83); } ctx.stroke();
            }
        } else {
            const p = (t - 0.44) / 0.56, fade = 1 - p, radius = b.size * (0.15 + Math.sqrt(p) * 2.1);
            if (glow) {
                ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, 1 - p * 3.5) * 0.8;
                const size = b.size * (0.8 + p); ctx.drawImage(_riftArt.nova, -size / 2, -size / 2, size, size);
            }
            ctx.globalAlpha = fade * 0.8; ctx.strokeStyle = '#d7bbeb'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = fade * 0.4; ctx.strokeStyle = '#8e63b7'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(0, 0, radius * 0.83, 0, Math.PI * 2); ctx.stroke();
            if (parts) {
                ctx.globalAlpha = fade * 0.9; ctx.fillStyle = '#cfb5e7'; ctx.beginPath();
                for (let i = 0; i < (low ? 14 : 48); i++) { const a = i * 2.39996 + p * 0.2, rr = radius * (0.35 + i % 7 * 0.085), x = Math.cos(a) * rr, y = Math.sin(a) * rr, s = (1.5 + i % 4) * fade; ctx.moveTo(x, y - s * 2); ctx.lineTo(x + s, y + s); ctx.lineTo(x - s, y + s); ctx.closePath(); } ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
            if (t > 0.72) _drawEgregorPortal(0, 0, Math.max(0.1, (1 - t) / 0.28 * 25), now, (1 - t) / 0.28, false);
        }
        ctx.restore();
    }
}
// Yog-Sothoth Accurate Parry burst: "Temporal Fracture," a dedicated
// gold/blue ring-and-spoke flash distinct from the flat gold explosion
// shared with Sentinel Parry, themed to match the domain's own Van Gogh
// palette so the dodge itself reads as Yog-Sothoth's own effect.
function _drawParryBursts() {
    if (!window._parryBursts || window._parryBursts.length === 0) return;
    const now = performance.now();
    for (const pb of window._parryBursts) {
        const t = (now - pb.spawnAt) / pb.duration;
        if (t >= 1) continue;
        const fade = 1 - t;
        ctx.save();
        ctx.translate(pb.x, pb.y);

        if (t < 0.35) {
            const flashA = 1 - t / 0.35;
            const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
            fg.addColorStop(0, `rgba(255,255,255,${flashA * 0.95})`);
            fg.addColorStop(0.35, `rgba(255,210,120,${flashA * 0.6})`);
            fg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.fill();
        }

        // Twin expanding rings, offset timing for a "time-stutter" look
        [0, 0.12].forEach((delay, i) => {
            const rt = Math.max(0, t - delay) / (1 - delay);
            if (rt <= 0 || rt >= 1) return;
            const r = rt * 130;
            const ringA = (1 - rt) * (i === 0 ? 0.85 : 0.55);
            ctx.strokeStyle = i === 0 ? `rgba(255,225,170,${ringA})` : `rgba(70,130,255,${ringA})`;
            ctx.lineWidth = i === 0 ? 3 : 5;
            if (!_mobPerf) { ctx.shadowColor = '#ffcc55'; ctx.shadowBlur = 14; }
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        });
        ctx.shadowBlur = 0;

        // Clock spokes, counter-rotating tick marks
        if (_gfxLevel < 2) {
            const spokeCount = _gfxLevel < 1 ? 8 : 6;
            const spokeLen = 26 * fade;
            const spin = t * Math.PI * 1.4;
            for (let i = 0; i < spokeCount; i++) {
                const a = (i / spokeCount) * Math.PI * 2 + spin;
                const r0 = 34;
                ctx.strokeStyle = `rgba(210,230,255,${fade * 0.7})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
                ctx.lineTo(Math.cos(a) * (r0 + spokeLen), Math.sin(a) * (r0 + spokeLen));
                ctx.stroke();
            }
        }

        ctx.restore();
    }
}

// Skill Shift teleport: a Van Gogh-style painterly bloom bursting outward
// from the departure point instead of a flat particle puff. Round spiral
// arms winding outward (same shape as the domain's own Great Spiral
// centerpiece) in the domain's gold/cobalt palette, a bright core flash,
// and a scatter of small drifting star-motes.
function _drawTeleportBursts() {
    if (!window._teleportBursts || window._teleportBursts.length === 0) return;
    const now = performance.now();
    for (const tb of window._teleportBursts) {
        const t = (now - tb.spawnAt) / tb.duration;
        if (t >= 1) continue;
        const fade = 1 - t;
        ctx.save();
        ctx.translate(tb.x, tb.y);

        if (t < 0.3) {
            const flashA = 1 - t / 0.3;
            const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, 50);
            fg.addColorStop(0, `rgba(255,255,255,${flashA})`);
            fg.addColorStop(0.4, `rgba(255,225,170,${flashA * 0.7})`);
            fg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.fill();
        }

        // Round spiral arms winding outward (same Archimedean-spiral shape
        // as the domain's own Great Spiral centerpiece, just small and
        // fast) instead of straight radiating petals - reads as a proper
        // swirl, not a starburst.
        const armCount = _gfxLevel < 1 ? 3 : 2;
        const maxR = 16 + t * 85;
        const turns = 1.6;
        const segs = 22;
        for (let arm = 0; arm < armCount; arm++) {
            const armOffset = (arm / armCount) * Math.PI * 2;
            const spin = t * 2.2 * (arm % 2 === 0 ? 1 : -1);
            ctx.save();
            ctx.rotate(armOffset + spin);
            ctx.strokeStyle = arm % 2 === 0 ? `rgba(255,210,120,${0.7 * fade})` : `rgba(90,150,255,${0.7 * fade})`;
            ctx.lineWidth = 3 + 2.5 * fade;
            ctx.lineCap = 'round';
            if (!_mobPerf) { ctx.shadowColor = arm % 2 === 0 ? '#ffcc55' : '#4488ff'; ctx.shadowBlur = 8; }
            ctx.beginPath();
            for (let s = 0; s <= segs; s++) {
                const st = s / segs;
                const a = st * Math.PI * 2 * turns;
                const r = st * maxR;
                const px = Math.cos(a) * r, py = Math.sin(a) * r;
                st === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
        }
        ctx.shadowBlur = 0;

        if (_gfxLevel < 2) {
            const moteCount = _gfxLevel < 1 ? 10 : 6;
            for (let i = 0; i < moteCount; i++) {
                const ma = (i / moteCount) * Math.PI * 2 + i * 1.3;
                const mr = t * 70 + 10;
                const mx = Math.cos(ma) * mr, my = Math.sin(ma) * mr;
                ctx.globalAlpha = fade * 0.8;
                ctx.fillStyle = i % 3 === 0 ? '#fff3d0' : '#cfe4ff';
                ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1;
        }

        ctx.restore();
    }
}

// Skill Shift domain closing (released without teleporting): a quick
// ~300ms collapse, spiral arms winding inward and shrinking to nothing,
// ending in a brief implosion flash, instead of the domain just vanishing
// on the spot. Skipped entirely when the domain closed via a teleport
// instead - that already gets its own distinct outward burst above.
function _drawDomainCloseBursts() {
    if (!window._domainCloseBursts || window._domainCloseBursts.length === 0) return;
    const now = performance.now();
    for (const cb of window._domainCloseBursts) {
        const t = (now - cb.spawnAt) / cb.duration;
        if (t >= 1) continue;
        const fade = t; // grows brighter as it collapses in, opposite of the outward burst
        ctx.save();
        ctx.translate(cb.x, cb.y);

        const armCount = _gfxLevel < 1 ? 3 : 2;
        const maxR = 90 * (1 - t) + 6;
        const turns = 1.6;
        const segs = 22;
        for (let arm = 0; arm < armCount; arm++) {
            const armOffset = (arm / armCount) * Math.PI * 2;
            const spin = -t * 2.2 * (arm % 2 === 0 ? 1 : -1); // spins the opposite way, "pulling in"
            ctx.save();
            ctx.rotate(armOffset + spin);
            ctx.strokeStyle = arm % 2 === 0 ? `rgba(255,210,120,${0.7 * fade})` : `rgba(90,150,255,${0.7 * fade})`;
            ctx.lineWidth = 3 + 2 * fade;
            ctx.lineCap = 'round';
            if (!_mobPerf) { ctx.shadowColor = arm % 2 === 0 ? '#ffcc55' : '#4488ff'; ctx.shadowBlur = 8; }
            ctx.beginPath();
            for (let s = 0; s <= segs; s++) {
                const st = s / segs;
                const a = st * Math.PI * 2 * turns;
                const r = st * maxR;
                const px = Math.cos(a) * r, py = Math.sin(a) * r;
                st === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
        }
        ctx.shadowBlur = 0;

        if (t > 0.7) {
            const flashA = (t - 0.7) / 0.3;
            const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
            fg.addColorStop(0, `rgba(255,255,255,${flashA})`);
            fg.addColorStop(0.5, `rgba(255,225,170,${flashA * 0.6})`);
            fg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
        }

        ctx.restore();
    }
}

// Yog-Sothoth bullet clear: a handful of short brush-stroke paint streaks
// flicking outward from a bullet's position the instant the domain wipes
// it - the domain's own gold/cobalt dabs, standing in for the mass-clear
// filters that used to just delete the bullet with no effect at all.
function _drawYogBulletClearBursts() {
    if (!window._yogBulletClearBursts || window._yogBulletClearBursts.length === 0) return;
    const now = performance.now();
    for (const cb of window._yogBulletClearBursts) {
        const t = (now - cb.spawnAt) / cb.duration;
        if (t >= 1) continue;
        const fade = 1 - t;
        const seed = ((cb.x * 13 + cb.y * 7) % 360) * Math.PI / 180;
        ctx.save();
        ctx.translate(cb.x, cb.y);

        const streakCount = 5;
        for (let i = 0; i < streakCount; i++) {
            const a = (i / streakCount) * Math.PI * 2 + seed;
            const len = 6 + t * 16;
            ctx.save();
            ctx.rotate(a);
            ctx.strokeStyle = i % 2 === 0 ? `rgba(255,210,120,${0.85 * fade})` : `rgba(90,150,255,${0.85 * fade})`;
            ctx.lineWidth = 2 + 1.5 * fade;
            ctx.lineCap = 'round';
            if (!_mobPerf) { ctx.shadowColor = i % 2 === 0 ? '#ffcc55' : '#4488ff'; ctx.shadowBlur = 5; }
            ctx.beginPath();
            ctx.moveTo(len * 0.3, 0);
            ctx.quadraticCurveTo(len * 0.65, -len * 0.15, len, 0);
            ctx.stroke();
            ctx.restore();
        }
        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

// Vine Bind (Phōtokrystos DNT companion effect): vines grow from nothing to
// wrap the rooted enemy's base over the first 1s, then a pulsing green aura
// marks the 2s 50% slow that follows — both fade out together at the end.
function _drawVineBinds() {
    if (typeof _drawVineBindsVfx === 'function') { _drawVineBindsVfx(); return; }
    const now = performance.now();
    for (const enemy of enemies) {
        if (!enemy._vineStart) continue;
        const elapsed = now - enemy._vineStart;
        if (elapsed < 0 || elapsed >= 3000) continue;
        const growProg = Math.min(1, elapsed / 1000);
        const slowActive = elapsed >= 1000;
        const fadeOut = elapsed >= 2750 ? Math.max(0, 1 - (elapsed - 2750) / 250) : 1;

        ctx.save();
        ctx.translate(enemy.x, enemy.y);
        const baseR = (enemy.size || 30) / 2;

        const vineCount = 6;
        ctx.lineCap = 'round';
        if (!_mobPerf) { ctx.shadowColor = '#2a6a1a'; ctx.shadowBlur = 6; }
        for (let i = 0; i < vineCount; i++) {
            const a = (i / vineCount) * Math.PI * 2 + i * 0.7;
            const len = (baseR * 1.6) * growProg;
            const wob = Math.sin(now / 300 + i * 2) * 4 * growProg;
            const midR = baseR * 0.5 + len * 0.5;
            const midA = a + 0.6 * growProg;
            const tipR = baseR * 0.3 + len;
            const tipA = a + 1.1 * growProg;
            ctx.strokeStyle = `rgba(60,140,40,${0.85 * fadeOut})`;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * baseR * 0.4, Math.sin(a) * baseR * 0.4 + baseR * 0.6);
            ctx.quadraticCurveTo(
                Math.cos(midA) * midR + wob, Math.sin(midA) * midR * 0.6 + baseR * 0.3,
                Math.cos(tipA) * tipR, Math.sin(tipA) * tipR * 0.55
            );
            ctx.stroke();
            if (growProg > 0.5 && _gfxLevel < 2) {
                ctx.fillStyle = `rgba(90,200,60,${0.7 * fadeOut})`;
                const lx = Math.cos(midA) * midR, ly = Math.sin(midA) * midR * 0.6 + baseR * 0.3;
                ctx.save(); ctx.translate(lx, ly); ctx.rotate(midA);
                ctx.beginPath(); ctx.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
        }
        ctx.shadowBlur = 0;

        if (slowActive) {
            const pulse = 0.6 + 0.4 * Math.sin(now / 200);
            const auraR = baseR * 1.3;
            const g = ctx.createRadialGradient(0, 0, baseR * 0.3, 0, 0, auraR);
            g.addColorStop(0, `rgba(60,220,80,${0.05 * pulse * fadeOut})`);
            g.addColorStop(0.7, `rgba(40,200,70,${0.22 * pulse * fadeOut})`);
            g.addColorStop(1, 'rgba(20,150,50,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, auraR, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = `rgba(80,255,120,${0.5 * fadeOut})`;
            ctx.lineWidth = 1.5;
            if (!_mobPerf) { ctx.shadowColor = '#40ff80'; ctx.shadowBlur = 8; }
            ctx.beginPath(); ctx.arc(0, 0, auraR, 0, Math.PI * 2); ctx.stroke();
            ctx.shadowBlur = 0;
        }
        ctx.restore();
    }
}

// Dimension Break zones: lingering arcs left by Egregor's Null Slash
function _drawDimBreakZones() {
    if (!window._dimBreakZones || window._dimBreakZones.length === 0) return;
    const now = performance.now();
    for (const dbz of window._dimBreakZones) {
        if (dbz.fxEnd) {
            // Egregor's torn space: open and bright for the first part, then it seals shut
            const age = now - dbz.spawnAt, total = dbz.fxEnd - dbz.spawnAt;
            if (age < 0 || age >= total) continue;
            const p = age / total;
            ctx.save();
            if (typeof _capClipEnemyDraw === 'function') _capClipEnemyDraw(ctx, dbz.cx, dbz.cy, dbz);
            _drawEgregorRift(dbz.cx, dbz.cy, dbz.arcR, dbz.arcStart, Math.PI, dbz.rage || 0, 1,
                p < 0.62 ? 1 : Math.max(0, 1 - Math.pow((p - 0.62) / 0.38, 1.4)), now, Math.max(0, 1 - age / 170));
            ctx.restore();
            continue;
        }
        const dbAlpha = Math.max(0, (dbz.expireAt - now) / 1000);
        if (dbAlpha <= 0) continue;
        ctx.save();
        if (typeof _capClipEnemyDraw === 'function') _capClipEnemyDraw(ctx, dbz.cx, dbz.cy, dbz);
        ctx.lineCap = 'round';
        const dbEnd = dbz.arcStart + Math.PI;

        ctx.globalAlpha = dbAlpha * 0.30;
        ctx.strokeStyle = 'rgba(110,0,190,1)';
        ctx.lineWidth = 32;
        if (!_mobPerf) { ctx.shadowColor = '#6600cc'; ctx.shadowBlur = 20; }
        ctx.beginPath(); ctx.arc(dbz.cx, dbz.cy, dbz.arcR, dbz.arcStart, dbEnd); ctx.stroke();

        if (_gfxLevel < 2) {
            ctx.globalAlpha = dbAlpha * 0.80;
            ctx.strokeStyle = 'rgba(195,90,255,1)';
            ctx.lineWidth = 3;
            ctx.shadowBlur = _mobPerf ? 0 : 12;
            ctx.beginPath(); ctx.arc(dbz.cx, dbz.cy, dbz.arcR, dbz.arcStart, dbEnd); ctx.stroke();
            ctx.globalAlpha = dbAlpha * 0.40;
            ctx.strokeStyle = 'rgba(255,215,255,1)';
            ctx.lineWidth = 1.0;
            ctx.shadowBlur = 0;
            ctx.beginPath(); ctx.arc(dbz.cx, dbz.cy, dbz.arcR, dbz.arcStart, dbEnd); ctx.stroke();
        }

        if (!_mobPerf && _gfxLevel === 0) {
            const spN = 5 + Math.round(dbAlpha * 7);
            ctx.shadowColor = '#cc88ff'; ctx.shadowBlur = 8;
            for (let _si = 0; _si < spN; _si++) {
                const spA = dbz.arcStart + (_si / spN) * Math.PI + Math.sin(now * 0.003 + _si * 1.9) * 0.09;
                const spR = dbz.arcR + Math.sin(now * 0.005 + _si * 2.3) * 9;
                ctx.globalAlpha = dbAlpha * (0.45 + 0.45 * Math.abs(Math.sin(now * 0.007 + _si)));
                ctx.fillStyle = _si % 2 === 0 ? 'rgba(215,170,255,1)' : 'rgba(150,50,255,1)';
                ctx.beginPath(); ctx.arc(
                    dbz.cx + Math.cos(spA) * spR,
                    dbz.cy + Math.sin(spA) * spR,
                    Math.max(0.1, 1.4 + Math.abs(Math.sin(now * 0.004 + _si)) * 2), 0, Math.PI * 2
                ); ctx.fill();
            }
        }

        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        ctx.restore();
    }
}

// Boss shockwaves (Maou Haki)
// crest points for the Unbroken Will wave: cos, sin, wobble per segment, reused every frame
const _ubWavePts = new Float32Array((48 + 1) * 3);
function drawBossShockwaves() {
    const now = performance.now();
    bossShockwaves.forEach(wave => {
        if (!wave || wave.radius <= 0) return;
        const maxR = wave.maxRadius || canvas.width;
        const prog = Math.min(1, wave.radius / maxR);
        const fade = Math.max(0, 1 - prog);

        // BTM shockwave: green expanding ring
        if (wave._isBTMWave) {
            if (typeof _drawBtmShockwaveVfx === 'function') { _drawBtmShockwaveVfx(wave, fade); return; }
            ctx.save(); ctx.translate(wave.x, wave.y);
            const blink2 = 0.7 + 0.3 * Math.sin(now / 50);
            // Inner fill
            ctx.globalAlpha = fade * 0.18 * blink2;
            ctx.fillStyle = 'rgba(0,255,120,1)';
            ctx.beginPath(); ctx.arc(0, 0, wave.radius, 0, Math.PI * 2); ctx.fill();
            // Secondary fill ring
            ctx.globalAlpha = fade * 0.1;
            ctx.fillStyle = 'rgba(200,255,230,1)';
            ctx.beginPath(); ctx.arc(0, 0, Math.max(0, wave.radius - 20), 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = fade * 0.9;
            // Outer glow ring
            if (!_mobPerf) { ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 28; }
            ctx.strokeStyle = 'rgba(0,255,136,0.95)'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(0, 0, wave.radius, 0, Math.PI * 2); ctx.stroke();
            // Bright white inner edge
            if (!_mobPerf) ctx.shadowBlur = 10;
            ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, 0, Math.max(0, wave.radius - 10), 0, Math.PI * 2); ctx.stroke();
            // Trailing glow arc
            ctx.strokeStyle = `rgba(45,255,115,${fade * 0.35})`; ctx.lineWidth = 18;
            ctx.beginPath(); ctx.arc(0, 0, wave.radius + 14, 0, Math.PI * 2); ctx.stroke();
            // Ornament dots every 30°
            if (!_mobPerf) {
                ctx.shadowColor = '#a7ffc5'; ctx.shadowBlur = 8;
                for (let di = 0; di < 12; di++) {
                    const da = (di / 12) * Math.PI * 2 + now / 1500;
                    ctx.fillStyle = `rgba(255,255,255,${fade * (0.5 + 0.4 * Math.sin(now / 120 + di))})`;
                    ctx.beginPath(); ctx.arc(Math.cos(da) * wave.radius, Math.sin(da) * wave.radius, 3.5, 0, Math.PI * 2); ctx.fill();
                }
            }
            ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.restore();
            return;
        }

        // Unbroken Will release wave: Goliath's death refused, thrown out as
        // a turbulent molten tide. A blinding core flash, slow light shafts
        // and his crimson rune ring lead it out, then the wave itself: a dark
        // trailing body, a second crimson crest, the burning orange roll, a
        // foam white leading edge, and molten shards flung past it. Every
        // glow is a wide faint stroke under a thin bright one instead of
        // shadowBlur, the crest points live in reused typed arrays, and the
        // costly full-screen layers drop out once the wave is wide.
        if (wave._isUnbrokenWave) {
            ctx.save(); ctx.translate(wave.x, wave.y);
            const TAU = Math.PI * 2;
            const segs = _mobPerf ? 32 : 48;
            const R = wave.radius;
            const wob = (a) => 1
                + Math.sin(a * 5  + now / 180) * 0.055
                + Math.sin(a * 11 - now / 260) * 0.030
                + Math.sin(a * 23 + now / 95)  * 0.015;
            const bandW = Math.min(90, 22 + R * 0.08);
            const pts = _ubWavePts;
            for (let i = 0; i <= segs; i++) {
                const a = (i / segs) * TAU;
                const w = wob(a);
                pts[i * 3] = Math.cos(a); pts[i * 3 + 1] = Math.sin(a); pts[i * 3 + 2] = w;
            }
            const tracePath = (offset, mul) => {
                ctx.beginPath();
                for (let i = 0; i <= segs; i++) {
                    const r = Math.max(0, R * mul * pts[i * 3 + 2] - offset);
                    const x = pts[i * 3] * r, y = pts[i * 3 + 1] * r;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
            };

            // opening flash: a white hot bloom on his body for the first moment
            if (prog < 0.16 && typeof _goliathFx === 'function') {
                const k = 1 - prog / 0.16;
                const size = 260 + R * 1.4;
                ctx.globalAlpha = k * 0.9;
                ctx.drawImage(_goliathFx('softDot', 'rgba(255,214,150,1)'), -size / 2, -size / 2, size, size);
                ctx.globalAlpha = 1;
            }

            // slow light shafts turning out from the core, kept short so they never fill the screen
            if (!_mobPerf && R < 900) {
                const rayLen = Math.min(R, 620);
                const rayA = fade * 0.13 * (1 - R / 900);
                ctx.fillStyle = `rgba(255,170,90,${rayA})`;
                for (let ri = 0; ri < 10; ri++) {
                    const a = (ri / 10) * TAU + now / 2600;
                    const half = 0.06 + 0.03 * Math.sin(now / 300 + ri);
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(Math.cos(a - half) * rayLen, Math.sin(a - half) * rayLen);
                    ctx.lineTo(Math.cos(a + half) * rayLen, Math.sin(a + half) * rayLen);
                    ctx.closePath(); ctx.fill();
                }
            }

            // his crimson rune ring rides just inside the crest while the wave is still close
            if (!_mobPerf && R > 60 && R < 700 && typeof _goliathFx === 'function') {
                const sc = (R * 0.9) / 305;
                ctx.save();
                ctx.rotate(now / 1800);
                ctx.globalAlpha = fade * 0.6 * (1 - R / 700);
                ctx.drawImage(_goliathFx('phase2Ring'), -340 * sc, -340 * sc, 680 * sc, 680 * sc);
                ctx.restore();
            }

            // deep trailing body: a dark molten annulus behind the crest
            ctx.beginPath();
            for (let i = 0; i <= segs; i++) {
                const r = R * pts[i * 3 + 2];
                if (i === 0) ctx.moveTo(pts[0] * r, pts[1] * r); else ctx.lineTo(pts[i * 3] * r, pts[i * 3 + 1] * r);
            }
            for (let i = segs; i >= 0; i--) {
                const r = Math.max(0, R * pts[i * 3 + 2] - bandW);
                ctx.lineTo(pts[i * 3] * r, pts[i * 3 + 1] * r);
            }
            ctx.closePath();
            ctx.fillStyle = `rgba(124,32,14,${fade * 0.36})`;
            ctx.fill();

            // Mobile-only: tint the whole swept interior orange as the wave
            // expands outward, not just the crest band, so the zone itself
            // reads as taken over by the colour.
            if (window._platform === 'mobile') {
                const innerR = Math.max(0, R - bandW);
                ctx.beginPath(); ctx.arc(0, 0, innerR, 0, TAU);
                ctx.fillStyle = `rgba(249,115,22,${fade * 0.30})`;
                ctx.fill();
                ctx.beginPath(); ctx.arc(0, 0, innerR * 0.7, 0, TAU);
                ctx.fillStyle = `rgba(234,88,12,${fade * 0.20})`;
                ctx.fill();
                ctx.beginPath(); ctx.arc(0, 0, innerR * 0.42, 0, TAU);
                ctx.fillStyle = `rgba(194,65,12,${fade * 0.14})`;
                ctx.fill();
                ctx.lineWidth = 2;
                for (let li = 0; li < 3; li++) {
                    const t2 = (now / 480 + li / 3) % 1;
                    const r2 = innerR * (1 - t2);
                    if (r2 <= 2) continue;
                    ctx.strokeStyle = `rgba(255,200,140,${fade * 0.35 * (1 - t2)})`;
                    ctx.beginPath(); ctx.arc(0, 0, r2, 0, TAU); ctx.stroke();
                }
            }

            // second crest: a crimson echo trailing behind the main one
            tracePath(0, 0.8);
            if (!_mobPerf) { ctx.strokeStyle = `rgba(220,38,38,${fade * 0.16})`; ctx.lineWidth = 20; ctx.stroke(); }
            ctx.strokeStyle = `rgba(248,72,48,${fade * 0.6})`; ctx.lineWidth = 5;
            ctx.stroke();

            // the burning orange roll just behind the foam edge
            tracePath(bandW * 0.35, 1);
            if (!_mobPerf) { ctx.strokeStyle = `rgba(249,115,22,${fade * 0.22})`; ctx.lineWidth = bandW * 1.15; ctx.stroke(); }
            ctx.strokeStyle = `rgba(249,115,22,${fade * 0.85})`;
            ctx.lineWidth = bandW * 0.55;
            ctx.stroke();
            ctx.strokeStyle = `rgba(255,170,80,${fade * 0.7})`;
            ctx.lineWidth = bandW * 0.18;
            ctx.stroke();

            // crest: the crashing leading edge, foam white over a soft bloom
            tracePath(0, 1);
            if (!_mobPerf) { ctx.strokeStyle = `rgba(255,236,214,${fade * 0.28})`; ctx.lineWidth = 11; ctx.stroke(); }
            ctx.strokeStyle = `rgba(255,241,224,${fade * 0.95})`;
            ctx.lineWidth = 3;
            ctx.stroke();

            // molten shards flung past the crest, pointing outward
            const shardCount = _mobPerf ? 12 : 26;
            ctx.fillStyle = `rgba(255,196,120,${fade * 0.9})`;
            for (let si = 0; si < shardCount; si++) {
                const a = (si / shardCount) * TAU + si * 0.37 + now / 4000;
                const rBase = R * wob(a) + 10 + (0.5 + 0.5 * Math.sin(now / 90 + si * 1.7)) * 34;
                const len = 9 + (si % 3) * 4, wid = 3 + (si % 2) * 1.5;
                const ca = Math.cos(a), sa = Math.sin(a);
                const tx = ca * (rBase + len), ty = sa * (rBase + len);
                const bx = ca * rBase, by = sa * rBase;
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.lineTo(bx - sa * wid, by + ca * wid);
                ctx.lineTo(bx + sa * wid, by - ca * wid);
                ctx.closePath(); ctx.fill();
            }

            if (!_mobPerf) {
                // whitecaps where the crest bulges outward most
                for (let fi = 0; fi < segs; fi += 2) {
                    const w = pts[fi * 3 + 2];
                    if (w < 1.02) continue;
                    const r = R * w;
                    const jig = Math.sin(now / 140 + fi) * 6;
                    const a = (fi / segs) * TAU;
                    const fx_ = Math.cos(a) * r + Math.cos(a + 1.6) * jig;
                    const fy_ = Math.sin(a) * r + Math.sin(a + 1.6) * jig;
                    const size = 2 + (w - 1) * 60;
                    ctx.fillStyle = `rgba(255,255,255,${fade * (0.45 + 0.4 * Math.sin(now / 100 + fi))})`;
                    ctx.beginPath(); ctx.arc(fx_, fy_, size, 0, TAU); ctx.fill();
                }

                // calm wake rings receding behind the crest
                ctx.strokeStyle = `rgba(253,186,116,${fade * 0.30})`;
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(0, 0, Math.max(0, R * 0.66), 0, TAU); ctx.stroke();
                ctx.strokeStyle = `rgba(253,186,116,${fade * 0.18})`;
                ctx.beginPath(); ctx.arc(0, 0, Math.max(0, R * 0.5), 0, TAU); ctx.stroke();

                // spray streaks shooting past the crest
                ctx.strokeStyle = `rgba(255,237,213,${fade * 0.5})`;
                ctx.lineWidth = 1.6;
                for (let si = 0; si < 16; si++) {
                    const a = (si / 16) * TAU + now / 3000;
                    const rBase = R * wob(a);
                    const len = 10 + 14 * (0.5 + 0.5 * Math.sin(now / 130 + si));
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(a) * (rBase - 4), Math.sin(a) * (rBase - 4));
                    ctx.lineTo(Math.cos(a) * (rBase + len), Math.sin(a) * (rBase + len));
                    ctx.stroke();
                }
            }
            ctx.globalAlpha = 1; ctx.restore();
            return;
        }

        ctx.save();
        _capClipEnemyDraw(ctx, wave.x, wave.y, wave);
        ctx.translate(wave.x, wave.y);
        // Slow heavy pulse for the oppressive fill/ring, separate from the
        // faster "blink" used for sparkle/accent flicker below — a slow
        // pulse reads as heavy and dominant, a fast one reads as sparkly.
        const heavyPulse = 0.75 + 0.25 * Math.sin(now / 260);
        const blink = 0.7 + 0.3 * Math.sin(now / 40);

        // Gentle wobble applied to the core/ring/inner-edge outlines below -
        // a soft, slow undulation (not the turbulent crashing-wave wobble
        // Unbroken Will uses), so the wave's edge flows outward like a
        // calm ripple on water instead of a rigid, perfectly circular disc.
        const segs = 48;
        const wob = (a) => 1 + Math.sin(a * 4 + now / 320) * 0.025 + Math.sin(a * 7 - now / 480) * 0.014;
        const wobbledPath = (rMul) => {
            ctx.beginPath();
            for (let i = 0; i <= segs; i++) {
                const a = (i / segs) * Math.PI * 2;
                const r = wave.radius * rMul * wob(a);
                const x = Math.cos(a) * r, y = Math.sin(a) * r;
                i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            }
            ctx.closePath();
        };

        // Dense void core: near-black at the very center darkening to
        // violet toward the edge, instead of one flat translucent violet
        // wash — reads as a crushing pressure zone rather than a light
        // decorative glow.
        const core = ctx.createRadialGradient(0, 0, 0, 0, 0, wave.radius);
        core.addColorStop(0,   `rgba(10,0,20,${fade * 0.55 * heavyPulse})`);
        core.addColorStop(0.6, `rgba(70,0,140,${fade * 0.42 * heavyPulse})`);
        core.addColorStop(1,   `rgba(140,0,220,${fade * 0.30 * heavyPulse})`);
        ctx.globalAlpha = 1;
        ctx.fillStyle = core;
        wobbledPath(1); ctx.fill();

        // 2. Lightweight Persian arcs (8 rotating arcs, NO grid loop)
        const numArcs = 8;
        const rot = now / 1200;
        ctx.save();
        ctx.rotate(rot);
        for (let i = 0; i < numArcs; i++) {
            const a = (Math.PI * 2 / numArcs) * i;
            const r1 = wave.radius * 0.25, r2 = wave.radius * 0.80;
            ctx.strokeStyle = `rgba(200,80,255,${fade * 0.40 * blink})`;
            ctx.lineWidth = 1.0;
            // Radial spoke
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
            ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
            ctx.stroke();
        }
        // Inner hex (single path, no loop)
        ctx.strokeStyle = `rgba(180,80,255,${fade * 0.50 * blink})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 / 6) * i;
            const r = wave.radius * 0.42;
            i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
                : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.stroke();
        // Counter-rotate arc ring
        ctx.rotate(-rot * 1.7);
        ctx.strokeStyle = `rgba(220,130,255,${fade * 0.28})`;
        ctx.lineWidth = 1.0;
        ctx.setLineDash([6, 10]);
        ctx.beginPath(); ctx.arc(0, 0, wave.radius * 0.62, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // 3. Outer halo — thicker and darker than before (28px soft violet
        // → 44px with a near-black outer band) so the boundary reads as a
        // heavy pressure wall instead of a thin glowing ring.
        ctx.globalAlpha = fade * 0.34 * heavyPulse;
        ctx.strokeStyle = 'rgba(150,0,220,1)';
        ctx.lineWidth = 44;
        ctx.beginPath(); ctx.arc(0, 0, wave.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = fade * 0.5 * heavyPulse;
        ctx.strokeStyle = 'rgba(20,0,40,1)';
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(0, 0, wave.radius + 20, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;

        // 4. Flying sparks on outer ring
        const sparkCount = 10;
        for (let i = 0; i < sparkCount; i++) {
            // Each spark orbits at slightly different speed & radius offset
            const sparkAngle = (Math.PI * 2 / sparkCount) * i + now / (400 + i * 33);
            const rOff = wave.radius + Math.sin(now / 180 + i * 1.3) * 8;
            const sx = Math.cos(sparkAngle) * rOff;
            const sy = Math.sin(sparkAngle) * rOff;
            const sparkFade = fade * blink * (0.6 + 0.4 * Math.sin(now / 120 + i));
            // Spark body
            if (!_mobPerf) ctx.shadowColor = '#FF44FF'; if (!_mobPerf) ctx.shadowBlur = 10;
            ctx.fillStyle = `rgba(255,180,255,${sparkFade * 0.9})`;
            ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
            // Spark tail
            const tailAngle = sparkAngle - 0.18;
            ctx.strokeStyle = `rgba(200,100,255,${sparkFade * 0.5})`;
            ctx.lineWidth = 1.5;
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(Math.cos(tailAngle) * (rOff - 14), Math.sin(tailAngle) * (rOff - 14));
            ctx.stroke();
        }
        ctx.shadowBlur = 0;

        if (!_mobPerf) {
            // Pixel scatter: small square blocks drifting along the
            // expanding edge, seeded per-index so each block holds a
            // stable angle/offset instead of jittering randomly every
            // frame - reads as the wave dissolving into grit as it spreads.
            const pixCount = 40;
            for (let i = 0; i < pixCount; i++) {
                const seedA = Math.abs(Math.sin(i * 12.9898)) % 1;
                const seedR = Math.abs(Math.sin(i * 78.233)) % 1;
                const seedS = Math.abs(Math.sin(i * 45.164)) % 1;
                const pa = seedA * Math.PI * 2;
                const pr = wave.radius * wob(pa) + (seedR - 0.5) * 90;
                if (pr < 4) continue;
                const px = Math.cos(pa) * pr, py = Math.sin(pa) * pr;
                const pAlpha = fade * (0.6 + 0.4 * Math.abs(Math.sin(now / 150 + i)));
                const pSize = 5 + seedS * 9;
                ctx.shadowColor = '#e0a8ff'; ctx.shadowBlur = 6;
                ctx.fillStyle = `rgba(190,120,255,${pAlpha})`;
                ctx.fillRect(px - pSize / 2, py - pSize / 2, pSize, pSize);
                ctx.shadowBlur = 0;
                const coreSize = pSize * 0.45;
                ctx.fillStyle = `rgba(248,230,255,${pAlpha})`;
                ctx.fillRect(px - coreSize / 2, py - coreSize / 2, coreSize, coreSize);
            }
        }

        // 5. Main ring — thicker (7px → 12px) for more visual weight
        ctx.strokeStyle = `rgba(138,43,226,${(0.7 + 0.3 * blink) * fade})`;
        ctx.lineWidth = 12;
        if (!_mobPerf) ctx.shadowColor = '#CC00FF';
        if (!_mobPerf) ctx.shadowBlur = 24 + 14 * blink;
        wobbledPath(1); ctx.stroke();
        ctx.shadowBlur = 0;

        // 6. Inner bright edge
        if (wave.radius > 12) {
            ctx.strokeStyle = `rgba(255,200,255,${fade * 0.55 * blink})`;
            ctx.lineWidth = 2;
            wobbledPath((wave.radius - 7) / wave.radius); ctx.stroke();
        }

        ctx.restore();

    });
}

// Chain lightning
function drawChainLightning(effect) {
    ctx.save();
    let alpha = effect.lifetime / effect.maxLifetime;

    // wide faint pass (no shadowBlur)
    ctx.strokeStyle = `rgba(0,200,255,${alpha * 0.35})`;
    ctx.lineWidth = 9;
    _drawLightningPath(effect);
    ctx.stroke();

    // main bolt
    ctx.strokeStyle = `rgba(0,255,255,${alpha * 0.9})`;
    ctx.lineWidth = 2.5;
    _drawLightningPath(effect);
    ctx.stroke();

    // bright core
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.65})`;
    ctx.lineWidth = 1.2;
    _drawLightningPath(effect);
    ctx.stroke();

    ctx.restore();
}
function _drawLightningPath(effect) {
    ctx.beginPath();
    ctx.moveTo(effect.x1, effect.y1);
    const segs = 6;
    for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const nx = effect.x1 + (effect.x2 - effect.x1) * t;
        const ny = effect.y1 + (effect.y2 - effect.y1) * t;
        const jitter = (1 - Math.abs(t - 0.5) * 2) * 22;
        ctx.lineTo(nx + (Math.random() - 0.5) * jitter, ny + (Math.random() - 0.5) * jitter);
    }
    ctx.lineTo(effect.x2, effect.y2);
}

// Demon Gift aura
function drawDemonGiftAura() {
    const elapsed = demonGiftEffect.endTime - performance.now();
    const alpha = Math.max(0, (elapsed / 4000) * 0.28);
    const now = performance.now();

    ctx.save();
    const grad = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 0, canvas.width / 2, canvas.height / 2, canvas.width);
    grad.addColorStop(0, `rgba(100,0,180,0)`);
    grad.addColorStop(0.7, `rgba(138,43,226,${alpha * 0.6})`);
    grad.addColorStop(1, `rgba(138,43,226,${alpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // subtle pulsing hex grid vignette
    ctx.strokeStyle = `rgba(200,0,255,${alpha * 0.3})`;
    ctx.lineWidth = 1;
    const hexR = 40;
    const cols = Math.ceil(canvas.width / (hexR * 1.5)) + 1;
    const rows = Math.ceil(canvas.height / (hexR * Math.sqrt(3))) + 1;
    const phase = (now / 3000) % 1;
    ctx.globalAlpha = alpha * 0.15;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const hx = c * hexR * 1.5;
            const hy = r * hexR * Math.sqrt(3) + (c % 2 ? hexR * Math.sqrt(3) / 2 : 0);
            const dist = Math.hypot(hx - canvas.width / 2, hy - canvas.height / 2) / canvas.width;
            const a = Math.max(0, 0.6 - dist + 0.2 * Math.sin(phase * Math.PI * 2 + dist * 8));
            if (a <= 0) continue;
            ctx.globalAlpha = alpha * a * 0.3;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const angle = (i / 6) * Math.PI * 2;
                const px = hx + hexR * 0.9 * Math.cos(angle);
                const py = hy + hexR * 0.9 * Math.sin(angle);
                i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
        }
    }
    ctx.restore();
}

// Final Defense shields

function _drawVanguardThreads() {
    const now = performance.now();
    const n = sentinels.length;
    const pulse = 0.4 + 0.3 * Math.sin(now / 400);
    const color = n >= 12 ? '#FFD700' : '#FF00FF';

    ctx.save();
    ctx.globalAlpha = pulse * 0.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 8]);
    if (!_mobPerf) ctx.shadowColor = color;
    if (!_mobPerf) ctx.shadowBlur = 6;

    // Connect each sentinel to its 2 nearest neighbours (not all pairs, too
    // dense). Tracks the 2 closest by hand instead of mapping the whole
    // array into distance objects + sorting every outer iteration — this
    // runs every frame whenever 5+ sentinels are alive, no need to allocate
    // n objects and a sorted array n times per frame just to pick 2.
    for (let i = 0; i < n; i++) {
        const a = sentinels[i];
        let j1 = -1, d1 = Infinity, j2 = -1, d2 = Infinity;
        for (let j = 0; j < n; j++) {
            if (j === i) continue;
            const d = Math.hypot(a.x - sentinels[j].x, a.y - sentinels[j].y);
            if (d < d1) { j2 = j1; d2 = d1; j1 = j; d1 = d; }
            else if (d < d2) { j2 = j; d2 = d; }
        }
        if (j1 > i) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(sentinels[j1].x, sentinels[j1].y); ctx.stroke(); }
        if (j2 > i) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(sentinels[j2].x, sentinels[j2].y); ctx.stroke(); }
    }

    ctx.setLineDash([]);
    ctx.restore();
}

// Sentinel shell sprite: generated reference render, chroma-keyed and
// trimmed the same way as the Aries weapons/Photokrystos boomerang. Stays
// neutral gunmetal gray with no baked-in color so the glowColor tint (ring
// stroke + core gem, set below) keeps working unchanged on top of it.
const _sentinelShellImg = new Image();
_sentinelShellImg.src = 'assets/images/game/effects/sentinel-shell.webp';
_sentinelShellImg.decode().catch(() => {}); // force async decode now, not on first draw

// Spear impacts live in a fixed ring buffer so a volley allocates nothing.
const _spearImpacts = [];
for (let i = 0; i < 24; i++) _spearImpacts.push({ on: false, x: 0, y: 0, t0: 0, big: false, col: '#ffe39a' });
let _spearImpactNext = 0;
function _spearImpact(x, y, big, col, quiet) {
    const f = _spearImpacts[_spearImpactNext];
    _spearImpactNext = (_spearImpactNext + 1) % _spearImpacts.length;
    f.on = true; f.x = x; f.y = y; f.t0 = performance.now(); f.big = big; f.col = col || '#ffe39a';
    createParticles(x, y, quiet ? 6 : big ? 14 : 8, col || '#ffd36a', 3, big ? 10 : 7);
    createParticles(x, y, 4, '#ffffff', 2, 6);
    if (big && !quiet) _setShake(2, 110);
}

// The Dragon God Marshal bow. The ornate body, with dragon wing limbs, scale barbs, horned tips, a jade gem and two dragon heads at
// the grip, is baked once per draw amount; the string, aura and sparks are drawn live. Coordinates are in sprite space with the grip
// at the origin, the limbs reaching up and down and the front toward +x.
const _bowCache = {};
function _bowBz(a, b, c, e, t) { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e; }
function _bowStarPath(g, x, y, r, rot) {
    g.beginPath();
    for (let i = 0; i < 16; i++) {
        const a = rot + i * Math.PI / 8, rr = i & 1 ? r * 0.42 : r;
        if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
}

function _bakeSentinelBow(g, cx, cy, d, high) {
    const X = t => cx + _bowBz(2, 16 - 8 * d, 11 - 12 * d, -6 - 14 * d, t), Y = t => cy + _bowBz(-5, -15, -27, -36, t);
    const N = 22, L = [], R = [], T = [];
    for (let i = 0; i <= N; i++) {
        const t = i / N, t1 = Math.max(0, t - 0.02), t2 = Math.min(1, t + 0.02);
        const dx = X(t2) - X(t1), dy = Y(t2) - Y(t1), len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        const w = 3.8 * (1 - 0.8 * Math.pow(t, 0.8)) + 0.5;
        L.push([X(t) + nx * w, Y(t) + ny * w]); R.push([X(t) - nx * w, Y(t) - ny * w]); T.push([dx / len, dy / len, nx, ny, w]);
    }
    g.lineJoin = 'round'; g.lineCap = 'round';
    const limb = sg => {
        g.save(); g.translate(0, cy * (1 - sg)); g.scale(1, sg);
        const gr = g.createLinearGradient(cx, cy - 5, X(1), Y(1));
        gr.addColorStop(0, '#8a5600'); gr.addColorStop(0.25, '#f2b72e'); gr.addColorStop(0.6, '#fff0b8'); gr.addColorStop(1, '#f7c23c');
        if (high) { g.shadowColor = 'rgba(255,170,50,0.9)'; g.shadowBlur = 9; }
        g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (let i = 1; i <= N; i++) g.lineTo(L[i][0], L[i][1]); for (let i = N; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath();
        g.fillStyle = gr; g.fill(); g.shadowBlur = 0;
        g.strokeStyle = 'rgba(70,38,0,0.9)'; g.lineWidth = 1.1; g.stroke();
        // vermilion enamel running down the middle, with a bright edge above it
        g.strokeStyle = '#c4262e'; g.lineWidth = 1.7; g.beginPath(); for (let i = 2; i <= 19; i++) { if (i === 2) g.moveTo(X(i / N), Y(i / N)); else g.lineTo(X(i / N), Y(i / N)); } g.stroke();
        g.strokeStyle = 'rgba(255,248,215,0.85)'; g.lineWidth = 0.7; g.beginPath(); for (let i = 1; i <= 20; i++) { const p = L[i]; if (i === 1) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); } g.stroke();
        if (high) {
            // scale barbs along the forward edge, so each limb reads as a dragon wing
            for (let k = 0; k < 7; k++) {
                const i = Math.round((0.16 + k * 0.12) * N), tt = T[i];
                const ox = tt[2] >= 0 ? tt[2] : -tt[2], oy = tt[2] >= 0 ? tt[3] : -tt[3], bxp = X(i / N) + ox * tt[4], byp = Y(i / N) + oy * tt[4], ln = 7 - 3 * (i / N);
                g.beginPath(); g.moveTo(bxp - tt[0] * 3, byp - tt[1] * 3); g.lineTo(bxp + ox * ln + tt[0] * 6, byp + oy * ln + tt[1] * 6); g.lineTo(bxp + tt[0] * 2, byp + tt[1] * 2); g.closePath();
                g.fillStyle = '#ffe08a'; g.fill(); g.strokeStyle = 'rgba(95,55,0,0.8)'; g.lineWidth = 0.7; g.stroke();
            }
        }
        // horned tip carrying a glowing pearl
        g.strokeStyle = '#f2b72e'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(X(1), Y(1)); g.quadraticCurveTo(X(1) - 1, Y(1) - 8, X(1) - 8, Y(1) - 6); g.stroke();
        g.strokeStyle = '#fff0b8'; g.lineWidth = 0.8; g.stroke();
        if (high) { g.shadowColor = '#7ff4ff'; g.shadowBlur = 7; }
        g.fillStyle = '#ffffff'; _bowStarPath(g, X(1), Y(1), 3.8, 0.4); g.fill(); g.shadowBlur = 0;
        g.restore();
    };
    // flame plumes streaming back from the grip
    for (let sg = -1; sg <= 1; sg += 2) {
        for (let k = 0; k < 2; k++) {
            g.strokeStyle = k ? 'rgba(255,255,255,0.7)' : 'rgba(127,244,255,0.55)'; g.lineWidth = k ? 0.9 : 2.6;
            g.beginPath(); g.moveTo(cx - 2, cy + sg * 3); g.bezierCurveTo(cx - 12, cy + sg * 2, cx - 18, cy + sg * (9 + k * 2), cx - 25 - k * 3, cy + sg * (15 + k * 4)); g.stroke();
        }
    }
    limb(1); limb(-1);
    // grip: gold plate, jade gem with an eight pointed star, and two dragon heads facing out along the limbs
    const plate = g.createLinearGradient(cx - 5, cy, cx + 7, cy);
    plate.addColorStop(0, '#8a5600'); plate.addColorStop(0.5, '#f7c23c'); plate.addColorStop(1, '#fff0b8');
    g.fillStyle = plate; g.beginPath(); g.ellipse(cx + 1, cy, 5.5, 10, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(70,38,0,0.95)'; g.lineWidth = 1.1; g.stroke();
    for (let sg = -1; sg <= 1; sg += 2) {
        g.save(); g.translate(cx + 5, cy + sg * 7); g.rotate(sg * 0.55);
        const hd = g.createLinearGradient(-3, 0, 9, 0); hd.addColorStop(0, '#9a6400'); hd.addColorStop(1, '#ffe9a8');
        g.fillStyle = hd; g.beginPath(); g.moveTo(-3, -2.2); g.lineTo(5, -2.6); g.lineTo(9.5, 0); g.lineTo(5, 2.6); g.lineTo(-3, 2.2); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(70,38,0,0.95)'; g.lineWidth = 0.8; g.stroke();
        g.strokeStyle = '#ffd36a'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, -2); g.lineTo(-6, -6); g.moveTo(0, 2); g.lineTo(-6, 6); g.stroke();
        g.fillStyle = '#ff4a3a'; g.beginPath(); g.arc(4, -0.2, 1, 0, Math.PI * 2); g.fill();
        g.restore();
    }
    const gem = g.createRadialGradient(cx + 1, cy - 1, 0.5, cx + 1, cy, 5);
    gem.addColorStop(0, '#d9fff9'); gem.addColorStop(0.5, '#27d3c3'); gem.addColorStop(1, '#0a6761');
    if (high) { g.shadowColor = '#7ff4ff'; g.shadowBlur = 8; }
    g.fillStyle = gem; g.beginPath();
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + Math.PI / 8; if (i) g.lineTo(cx + 1 + Math.cos(an) * 4.6, cy + Math.sin(an) * 4.6); else g.moveTo(cx + 1 + Math.cos(an) * 4.6, cy + Math.sin(an) * 4.6); }
    g.closePath(); g.fill(); g.shadowBlur = 0; g.strokeStyle = 'rgba(40,22,0,0.9)'; g.lineWidth = 0.8; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.92)'; _bowStarPath(g, cx + 1, cy, 2.8, 0); g.fill();
}

function _sentinelBowSprite(draw, gfx) {
    const q = Math.max(-5, Math.min(10, Math.round(draw * 10))), key = q + '_' + (gfx < 1 ? 1 : 0);
    let c = _bowCache[key];
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 132;
    _bakeSentinelBow(c.getContext('2d'), 66, 66, q / 10, gfx < 1);
    return (_bowCache[key] = c);
}

// The bow bends back as the spear charges, its string drawn to the lance, with sparks running along the limbs and the grip aglow;
// on the throw it snaps forward and the string rings. The swarm tier makes the bow grow.
function _drawSentinelBow(s, ang, draw, snap, base, low) {
    const sc = sentinels.length >= 12 ? 1 : sentinels.length >= 5 ? 0.9 : 0.8, bx = s.size + 9;
    const d = snap ? -0.45 * snap : draw, dq = Math.max(-0.5, Math.min(1, d)), now = performance.now();
    const tipX = -6 - 14 * dq, nockX = -17 * Math.max(0, dq) + (snap ? snap * 8 : 0), pulse = 0.5 + 0.5 * Math.sin(now * 0.02);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(ang); ctx.translate(bx, 0); ctx.scale(sc, sc); ctx.lineCap = 'round';
    const fadeIn = Math.min(1, (snap ? 1 : draw * 1.6 + 0.15));
    if (!low) {
        const glow = _getGlowSprite('#ffb83a', 40);
        if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = base * fadeIn * (0.12 + Math.max(0, draw) * 0.3 + (draw >= 0.98 ? pulse * 0.15 : 0)); ctx.drawImage(glow, -34, -34, 68, 68); ctx.globalCompositeOperation = 'source-over'; }
    }
    ctx.globalAlpha = base * fadeIn;
    const sp = _sentinelBowSprite(dq, _gfxLevel);
    ctx.drawImage(sp, -66, -66);
    // the string: a soft glow under a bright thread, pulled back to the lance
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffe9a8'; ctx.globalAlpha = base * fadeIn * 0.3; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(tipX, -36); ctx.lineTo(nockX, 0); ctx.lineTo(tipX, 36); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#fffbe6'; ctx.globalAlpha = base * fadeIn * (0.7 + (draw >= 0.98 ? pulse * 0.3 : 0)); ctx.lineWidth = 1;
    ctx.stroke();
    if (!low && draw > 0.3) {
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fffbe6'; ctx.globalAlpha = base * (0.3 + draw * 0.5);
        for (let i = 0; i < 6; i++) {
            const t = (now * 0.0008 + i / 6) % 1, sg = i & 1 ? -1 : 1, px = _bowBz(2, 16 - 8 * dq, 11 - 12 * dq, -6 - 14 * dq, t), py = sg * _bowBz(-5, -15, -27, -36, t);
            ctx.beginPath(); ctx.arc(px, py, 1.7 * (1 - t * 0.5), 0, Math.PI * 2); ctx.fill();
        }
    }
    ctx.restore();
}

// Gathers over the last second of the spear cooldown: motes fall into the muzzle, an orb swells, and the lance fades in and grows
// until the ring locks. Past that the Sentinel pulses until it throws, and a flare with sparks marks the throw. Swarm tiers add
// sparkles that circle the Sentinel.
function _drawSentinelCharge(s, now, base) {
    const cd = s._spearCd, ready = cd <= 0, frac = ready ? 1 : Math.max(0, 1 - cd / 2500), low = _mobPerf || _gfxLevel >= 2;
    const gather = ready ? 1 : Math.max(0, 1 - cd / 1100), ang = s.angle;
    const since = now - (s._lastSpearAt || -1e9);
    const pull = 15 * (1 - Math.pow(1 - gather, 3)) + (ready ? Math.sin(now * 0.05) * 0.8 : 0);
    const mx = s.x + Math.cos(ang) * (s.size + 8), my = s.y + Math.sin(ang) * (s.size + 8), tier = sentinels.length >= 12 ? 3 : sentinels.length >= 5 ? 2 : 1;
    ctx.save();
    if (gather > 0) {
        const sp = _getBulletSprite('sentinel_special', 30, _gfxLevel), grow = 0.3 + 0.7 * gather;
        ctx.save(); ctx.translate(mx - Math.cos(ang) * pull, my - Math.sin(ang) * pull); ctx.rotate(ang); ctx.scale(grow, grow);
        ctx.globalAlpha = base * (ready ? 0.7 + 0.2 * Math.sin(now * 0.014) : 0.12 + gather * 0.5);
        ctx.drawImage(sp, -sp.width / 2 + 8, -sp.height / 2); ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
        const orb = _getGlowSprite('#ffd36a', 24), os = 12 + gather * 38 + (ready ? Math.sin(now * 0.02) * 4 : 0);
        if (orb) { ctx.globalAlpha = base * (0.25 + gather * 0.55); ctx.drawImage(orb, mx - os / 2, my - os / 2, os, os); }
        const n = low ? 3 : 7; ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1.2; ctx.globalAlpha = base * (0.3 + gather * 0.5); ctx.beginPath();
        for (let i = 0; i < n; i++) {
            const t = (now * 0.0009 + i / n) % 1, t0 = Math.max(0, t - 0.14), a = i * Math.PI * 2 / n + now * 0.0018, r1 = (1 - t) * 34, r0 = (1 - t0) * 34;
            ctx.moveTo(mx + Math.cos(a) * r0, my + Math.sin(a) * r0); ctx.lineTo(mx + Math.cos(a) * r1, my + Math.sin(a) * r1);
        }
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
    }
    if (gather > 0.02 || since < 320) _drawSentinelBow(s, ang, since < 320 ? 0 : pull / 15, since < 320 ? (1 - since / 320) * Math.cos(since / 320 * 16) : 0, base, low);
    ctx.strokeStyle = ready ? '#ffe39a' : '#d9a93a'; ctx.lineWidth = ready ? 2 : 1.5;
    ctx.globalAlpha = base * (ready ? 0.55 + 0.35 * Math.sin(now * 0.012) : 0.28 + frac * 0.3);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.size * 1.85, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
    if (since < 280) {
        const k = since / 280, fade = 1 - k;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 2.5 * fade + 0.5; ctx.globalAlpha = base * fade * 0.9;
        ctx.beginPath(); ctx.arc(mx, my, 8 + k * 30, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fff6d6'; ctx.globalAlpha = base * fade * fade;
        _fxStar8Path(mx, my, 6 + k * 24, k * 0.8); ctx.fill();
        ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1.5; ctx.globalAlpha = base * fade * 0.8; ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = ang + (i - 2.5) * 0.24, r0 = 6 + k * 40; ctx.moveTo(mx + Math.cos(a) * r0, my + Math.sin(a) * r0); ctx.lineTo(mx + Math.cos(a) * (r0 + 12), my + Math.sin(a) * (r0 + 12)); }
        ctx.stroke();
    }
    if (tier > 1 && !low) {
        const count = tier === 3 ? 6 : 4, rad = s.size * (tier === 3 ? 2.6 : 2.4);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = tier === 3 ? '#ffe39a' : '#ff9cf5'; ctx.globalAlpha = base * 0.6;
        for (let i = 0; i < count; i++) {
            const a = now * (tier === 3 ? 0.0012 : -0.001) + i * Math.PI * 2 / count;
            _fxStar8Path(s.x + Math.cos(a) * rad, s.y + Math.sin(a) * rad, tier === 3 ? 4.4 : 3.2, a * 2); ctx.fill();
        }
    }
    ctx.restore();
    return 3.2 * gather - (since < 220 ? 4 * (1 - since / 220) : 0);
}

function _fxStar8Path(x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
        const a = rot + i * Math.PI / 8, rr = i & 1 ? r * 0.42 : r;
        if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
}

// Spear hits burst into a ring and an eight pointed star. Before the twelve Sentinel volley, lines run from every Sentinel to the
// locked target, which wears a closing ring and a turning star; at launch a flare leaves each Sentinel.
function _drawSentinelSpearFx() {
    const now = performance.now(), vol = window._sentinelVolley, low = _mobPerf || _gfxLevel >= 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < _spearImpacts.length; i++) {
        const f = _spearImpacts[i];
        if (!f.on) continue;
        const k = (now - f.t0) / (f.big ? 460 : 340);
        if (k >= 1) { f.on = false; continue; }
        const fade = 1 - k;
        ctx.strokeStyle = f.col; ctx.globalAlpha = fade * 0.9; ctx.lineWidth = 1 + fade * 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, 10 + k * (f.big ? 78 : 50), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fff6d6'; ctx.globalAlpha = fade * fade * 0.9;
        _fxStar8Path(f.x, f.y, (f.big ? 28 : 19) * (0.5 + k * 0.8), k * 0.9); ctx.fill();
    }
    if (vol && vol.phase === 'lock' && vol.target) {
        const p = 1 - Math.max(0, vol.lockLeft) / 500, t = vol.target, r = (t.size || 60) * 0.6 + 26;
        ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.16 + p * 0.5; ctx.beginPath();
        for (let i = 0; i < sentinels.length; i++) { ctx.moveTo(sentinels[i].x, sentinels[i].y); ctx.lineTo(t.x, t.y); }
        ctx.stroke();
        ctx.strokeStyle = '#ffe39a'; ctx.lineWidth = 2; ctx.globalAlpha = 0.35 + p * 0.55;
        ctx.beginPath(); ctx.arc(t.x, t.y, r * (1.9 - p * 0.9), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.4 + p * 0.5;
        _fxStar8Path(t.x, t.y, r * 0.95, now * 0.003); ctx.stroke();
        if (!low) {
            ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 1.5; ctx.globalAlpha = p * 0.8; ctx.beginPath();
            for (let i = 0; i < sentinels.length; i++) { ctx.moveTo(sentinels[i].x + sentinels[i].size * 1.2 + p * 14, sentinels[i].y); ctx.arc(sentinels[i].x, sentinels[i].y, sentinels[i].size * 1.2 + p * 14, 0, Math.PI * 2); }
            ctx.stroke();
        }
    }
    if (vol) {
        const since = now - vol.firedAt;
        if (since >= 0 && since < 320) {
            const k = since / 320, fade = 1 - k;
            ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 2 + fade * 3; ctx.globalAlpha = fade * 0.85; ctx.beginPath();
            for (let i = 0; i < sentinels.length; i++) { const s = sentinels[i], rr = s.size * (1.2 + k * 3); ctx.moveTo(s.x + rr, s.y); ctx.arc(s.x, s.y, rr, 0, Math.PI * 2); }
            ctx.stroke();
            if (vol.target) {
                ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 2 + fade * 8; ctx.globalAlpha = fade * 0.5; ctx.beginPath();
                for (let i = 0; i < sentinels.length; i++) { ctx.moveTo(sentinels[i].x, sentinels[i].y); ctx.lineTo(vol.target.x, vol.target.y); }
                ctx.stroke();
            }
        }
    }
    ctx.restore();
}

const _sentinelBodyCache = new Map();
function _sentinelBodySprite(size, glowColor) {
    if (!_sentinelShellImg.complete || !_sentinelShellImg.naturalWidth) return null;
    const key = size + ':' + glowColor;
    const existing = _sentinelBodyCache.get(key); if (existing) return existing;
    const d = Math.ceil(size * 1.5 + 2), cv = document.createElement('canvas');
    cv.width = cv.height = d * 4;
    const c = cv.getContext('2d'); c.scale(2,2); c.translate(d,d);
    const sentinel = {};
    // body shell
    c.shadowBlur = 0;
    if (_sentinelShellImg.complete && _sentinelShellImg.naturalWidth) {
        c.drawImage(_sentinelShellImg, -size, -size, size * 2, size * 2);
    } else {
        // Sprite not loaded yet (first instant after page load) - fall back
        // to the old flat gradient rather than drawing nothing.
        const bodyGrad = c.createRadialGradient(0, 0, 0, 0, 0, size);
        bodyGrad.addColorStop(0, '#FFFFFF');
        bodyGrad.addColorStop(0.35, '#CCCCCC');
        bodyGrad.addColorStop(0.75, '#888888');
        bodyGrad.addColorStop(1, '#444444');
        c.fillStyle = bodyGrad;
        c.beginPath(); c.arc(0, 0, size, 0, Math.PI * 2); c.fill();
    }

    // inner core gem - on mobile, cache the gradient per (size, glowColor)
    // on the sentinel itself instead of rebuilding it every single frame
    // for every sentinel (same trick already used for the fin gradients
    // below); desktop keeps rebuilding it fresh, unchanged from before.
    const coreSize = size * 0.4;
    let coreGrad;
    if (window._platform === 'mobile') {
        if (sentinel._coreGradKey !== coreSize + glowColor) {
            sentinel._coreGradKey = coreSize + glowColor;
            const g = c.createRadialGradient(0, 0, 0, 0, 0, coreSize);
            g.addColorStop(0, 'white');
            g.addColorStop(0.5, glowColor);
            g.addColorStop(1, `${glowColor}44`);
            sentinel._coreGrad = g;
        }
        coreGrad = sentinel._coreGrad;
    } else {
        coreGrad = c.createRadialGradient(0, 0, 0, 0, 0, coreSize);
        coreGrad.addColorStop(0, 'white');
        coreGrad.addColorStop(0.5, glowColor);
        coreGrad.addColorStop(1, `${glowColor}44`);
    }
    c.fillStyle = coreGrad;
    c.beginPath(); c.arc(0, 0, coreSize, 0, Math.PI * 2); c.fill();
    c.shadowBlur = 0;

    // panel lines (static detail)
    c.strokeStyle = `${glowColor}66`;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-size * 0.5, -size * 0.3);
    c.lineTo(-size * 0.5, size * 0.3);
    c.moveTo(size * 0.5, -size * 0.3);
    c.lineTo(size * 0.5, size * 0.3);
    c.stroke();

    // side fins: two small triangular metal fins flanking the body, static
    // like the panel lines (don't rotate with the gun arm) - pure detail,
    // no animation. The gradient only depends on `size` (fixed per
    // sentinel), so it's cached on the sentinel instead of rebuilt every
    // frame for every sentinel on screen.
    if (sentinel._finGradSize !== size) {
        sentinel._finGradSize = size;
        sentinel._finGrads = [-1, 1].map(side => {
            const g = c.createLinearGradient(side * size * 0.75, 0, side * size * 1.35, 0);
            g.addColorStop(0, '#4a4a4a');
            g.addColorStop(1, '#1a1a1a');
            return g;
        });
    }
    [-1, 1].forEach((side, si) => {
        const fx0 = side * size * 0.75, fy0 = -size * 0.4;
        const fx1 = side * size * 1.35, fy1 = 0;
        const fx2 = side * size * 0.75, fy2 = size * 0.4;
        c.save();
        c.fillStyle = sentinel._finGrads[si];
        c.beginPath();
        c.moveTo(fx0, fy0);
        c.lineTo(fx1, fy1);
        c.lineTo(fx2, fy2);
        c.closePath();
        c.fill();
        c.strokeStyle = `${glowColor}aa`;
        c.lineWidth = 0.8;
        c.stroke();
        c.restore();
    });


    const result = { cv, d };
    if (_sentinelBodyCache.size >= 24) _sentinelBodyCache.delete(_sentinelBodyCache.keys().next().value);
    _sentinelBodyCache.set(key, result); return result;
}
function drawSentinel(sentinel) {
    const { x, y, size, angle, hp, maxHp } = sentinel;
    const now = performance.now();

    // Great Sage: 1s untargetable phase-out after every real Annihilation
    // Sweep. Every sentinel fades and sheds rising smoke wisps too, same
    // as the player (js/render/player.js's drawPlayer).
    const _gsStealthActive = window._greatSageStealthEnd && now < window._greatSageStealthEnd;
    if (_gsStealthActive) {
        if (!sentinel._greatSageSmokeLast || now - sentinel._greatSageSmokeLast > 90) {
            sentinel._greatSageSmokeLast = now;
            createParticles(x, y + size * 0.3, 2, 'rgba(148,163,184,0.5)', 3, 7);
        }
    }
    // outer save() matching the ctx.restore() at the very end of this
    // function - every nested save/restore pair below composes correctly
    // with this outer alpha since canvas state nests as a stack.
    ctx.save();
    ctx.globalAlpha = _gsStealthActive ? 0.35 : 1;

    const _lean = _drawSentinelCharge(sentinel, now, _gsStealthActive ? 0.35 : 1);
    // the body leans back while it draws the bow and springs forward on the throw
    if (_lean) ctx.translate(-Math.cos(angle) * _lean, -Math.sin(angle) * _lean);

    let activeCount = sentinels.length;
    let glowColor = '#00FFFF';
    if (activeCount >= 12) glowColor = '#FFD700';
    else if (activeCount >= 5) glowColor = '#FF00FF';

    // Iron Body flicker
    const ironActive = sentinel.ironBody && now < sentinel.ironBodyEnd;
    if (ironActive) {
        const flicker = Math.sin(now / 40) > 0; // fast blink ~12Hz
        if (!flicker) {
            // Skip drawing this frame, creates the flicker effect
            // Still draw a bright white outline so position is visible
            ctx.save();
            ctx.translate(x, y);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            if (!_mobPerf) ctx.shadowColor = '#ffffff'; if (!_mobPerf) ctx.shadowBlur = 20;
            ctx.beginPath(); ctx.arc(0, 0, size * 1.3, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
            ctx.restore(); // matches the Great Sage stealth-fade save() above
            return;
        }
        glowColor = '#ffffff'; // white glow during iron body
    }

    // Shield bubble aura (behind body)
    const _shieldVal = sentinel.shield || 0;
    if (_shieldVal > 0) {
        const _bR = size * 1.4;
        const _bPulse = 0.5 + 0.5 * Math.sin(now / 600);
        ctx.save();
        const _bGrad = ctx.createRadialGradient(x, y, _bR * 0.3, x, y, _bR);
        _bGrad.addColorStop(0,    'rgba(255,220,60,0.02)');
        _bGrad.addColorStop(0.60, 'rgba(255,215,0,0.04)');
        _bGrad.addColorStop(0.88, 'rgba(255,215,0,0.10)');
        _bGrad.addColorStop(1,    `rgba(255,215,0,${0.22 * _bPulse})`);
        ctx.fillStyle = _bGrad;
        ctx.beginPath(); ctx.arc(x, y, _bR, 0, Math.PI * 2); ctx.fill();
        if (!_mobPerf) { ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 6; }
        ctx.strokeStyle = `rgba(255,215,0,${0.35 * _bPulse})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, _bR, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    // Great Sage (stolen Tenacity Barrier): a pulsing lavender ring shows
    // the 50%-dodge window is live - distinct from the white Iron Body
    // flicker above since this is a chance to dodge, not a guaranteed block.
    if (window._greatSageShieldEnd && now < window._greatSageShieldEnd) {
        const _gsPulse = 0.5 + 0.5 * Math.sin(now / 220);
        ctx.save();
        ctx.strokeStyle = `rgba(196,181,253,${0.4 + _gsPulse * 0.35})`;
        ctx.lineWidth = 2;
        if (!_mobPerf) { ctx.shadowColor = '#c4b5fd'; ctx.shadowBlur = 10 + _gsPulse * 6; }
        ctx.beginPath(); ctx.arc(x, y, size * 1.15 + _gsPulse * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);

    // body glow ring (always)
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.stroke();

    // rotating outer dashed orbit ring - pure decoration (doesn't convey any
    // game state), so it's the first thing to go on mobile once there are
    // enough sentinels on screen that this per-sentinel rotate+dash+stroke
    // actually adds up. Untouched on desktop at any tier.
    const _mobSkipOrbitRing = window._platform === 'mobile' && _gfxLevel >= 1 && sentinels.length >= 5;
    if (!_mobSkipOrbitRing) {
        ctx.save();
        ctx.rotate(now / 1800);
        ctx.strokeStyle = `${glowColor}88`;
        ctx.lineWidth = 1;
        ctx.shadowBlur = 0;
        ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.arc(0, 0, size + 5, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }

    const baked = _gfxLevel >= 2 && !_gsStealthActive ? _sentinelBodySprite(size, glowColor) : null;
    if (baked) ctx.drawImage(baked.cv, -baked.d, -baked.d, baked.d * 2, baked.d * 2);
    else {
    // body shell
    ctx.shadowBlur = 0;
    if (_sentinelShellImg.complete && _sentinelShellImg.naturalWidth) {
        ctx.drawImage(_sentinelShellImg, -size, -size, size * 2, size * 2);
    } else {
        // Sprite not loaded yet (first instant after page load) - fall back
        // to the old flat gradient rather than drawing nothing.
        const bodyGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
        bodyGrad.addColorStop(0, '#FFFFFF');
        bodyGrad.addColorStop(0.35, '#CCCCCC');
        bodyGrad.addColorStop(0.75, '#888888');
        bodyGrad.addColorStop(1, '#444444');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
    }

    // inner core gem - on mobile, cache the gradient per (size, glowColor)
    // on the sentinel itself instead of rebuilding it every single frame
    // for every sentinel (same trick already used for the fin gradients
    // below); desktop keeps rebuilding it fresh, unchanged from before.
    const coreSize = size * 0.4;
    let coreGrad;
    if (window._platform === 'mobile') {
        if (sentinel._coreGradKey !== coreSize + glowColor) {
            sentinel._coreGradKey = coreSize + glowColor;
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, coreSize);
            g.addColorStop(0, 'white');
            g.addColorStop(0.5, glowColor);
            g.addColorStop(1, `${glowColor}44`);
            sentinel._coreGrad = g;
        }
        coreGrad = sentinel._coreGrad;
    } else {
        coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreSize);
        coreGrad.addColorStop(0, 'white');
        coreGrad.addColorStop(0.5, glowColor);
        coreGrad.addColorStop(1, `${glowColor}44`);
    }
    ctx.fillStyle = coreGrad;
    ctx.beginPath(); ctx.arc(0, 0, coreSize, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    // panel lines (static detail)
    ctx.strokeStyle = `${glowColor}66`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, -size * 0.3);
    ctx.lineTo(-size * 0.5, size * 0.3);
    ctx.moveTo(size * 0.5, -size * 0.3);
    ctx.lineTo(size * 0.5, size * 0.3);
    ctx.stroke();

    // side fins: two small triangular metal fins flanking the body, static
    // like the panel lines (don't rotate with the gun arm) - pure detail,
    // no animation. The gradient only depends on `size` (fixed per
    // sentinel), so it's cached on the sentinel instead of rebuilt every
    // frame for every sentinel on screen.
    if (sentinel._finGradSize !== size) {
        sentinel._finGradSize = size;
        sentinel._finGrads = [-1, 1].map(side => {
            const g = ctx.createLinearGradient(side * size * 0.75, 0, side * size * 1.35, 0);
            g.addColorStop(0, '#4a4a4a');
            g.addColorStop(1, '#1a1a1a');
            return g;
        });
    }
    [-1, 1].forEach((side, si) => {
        const fx0 = side * size * 0.75, fy0 = -size * 0.4;
        const fx1 = side * size * 1.35, fy1 = 0;
        const fx2 = side * size * 0.75, fy2 = size * 0.4;
        ctx.save();
        ctx.fillStyle = sentinel._finGrads[si];
        ctx.beginPath();
        ctx.moveTo(fx0, fy0);
        ctx.lineTo(fx1, fy1);
        ctx.lineTo(fx2, fy2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `${glowColor}aa`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
    });

    }

    // Gaia Barrier crescent (top half-disc, static upward, not rotating with gun)
    if ((sentinel._gaiaBarrier || 0) > 0) {
        const _gbPct = sentinel._gaiaBarrier / (sentinel._gaiaBarrierMax || 1);
        const _gbR = size * 1.65;
        const _gbPulse = 0.75 + 0.25 * Math.sin(now / 380);
        if (!_mobPerf) { ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 10 * _gbPct; }
        const _gbGrad = ctx.createRadialGradient(0, 0, size * 0.6, 0, 0, _gbR);
        _gbGrad.addColorStop(0, `rgba(0,255,136,${0.04 * _gbPct})`);
        _gbGrad.addColorStop(0.65, `rgba(0,200,100,${0.15 * _gbPct})`);
        _gbGrad.addColorStop(0.9, `rgba(0,255,136,${0.42 * _gbPct * _gbPulse})`);
        _gbGrad.addColorStop(1, `rgba(0,100,60,0)`);
        ctx.fillStyle = _gbGrad;
        ctx.beginPath();
        ctx.arc(0, 0, _gbR, Math.PI, 2 * Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(0,255,136,${0.9 * _gbPct * _gbPulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, _gbR, Math.PI, 2 * Math.PI);
        ctx.stroke();
        ctx.shadowBlur = 0;
    }

    // gun arm
    ctx.rotate(angle);
    const gunW = size * 0.8, gunH = size * 0.75;

    // Recoil + muzzle flash: keyed off sentinel._lastFireTime, stamped in
    // entities.js at the moment a shot actually fires, so the barrel kicks
    // back into the mount and flashes on that exact frame instead of only
    // ever tracking the target angle with no feedback on the shot itself.
    const _fireDt = now - (sentinel._lastFireTime || -99999);
    const _recoilDur = 140;
    const _recoilT = _fireDt < _recoilDur ? 1 - (_fireDt / _recoilDur) : 0;
    const gunX = size * 0.5 - _recoilT * gunW * 0.35;

    // barrel: cylindrical metal shading instead of a flat block. Only
    // depends on gunH (fixed per sentinel size), so cached the same way as
    // the fin gradients above instead of rebuilt every frame.
    if (sentinel._gunGradSize !== size) {
        sentinel._gunGradSize = size;
        const g = ctx.createLinearGradient(0, -gunH / 2, 0, gunH / 2);
        g.addColorStop(0, '#232323');
        g.addColorStop(0.35, '#6a6a6a');
        g.addColorStop(0.55, '#3a3a3a');
        g.addColorStop(1, '#161616');
        sentinel._gunGrad = g;
    }
    ctx.fillStyle = sentinel._gunGrad;
    ctx.fillRect(gunX, -gunH / 2, gunW, gunH);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(gunX, -gunH / 2, gunW, gunH);

    // mount collar where the barrel meets the body
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath(); ctx.arc(size * 0.45, 0, gunH * 0.42, 0, Math.PI * 2); ctx.fill();

    // muzzle ring, tinted by the squad glowColor
    ctx.fillStyle = glowColor;
    ctx.beginPath(); ctx.arc(gunX + gunW, 0, 2, 0, Math.PI * 2); ctx.fill();

    // muzzle flash on the fire frame, decaying with the recoil
    if (_recoilT > 0) {
        const flashR = size * 0.9 * _recoilT;
        const flashGrad = ctx.createRadialGradient(gunX + gunW, 0, 0, gunX + gunW, 0, flashR);
        flashGrad.addColorStop(0, `rgba(255,255,255,${0.9 * _recoilT})`);
        flashGrad.addColorStop(0.4, `${glowColor}cc`);
        flashGrad.addColorStop(1, `${glowColor}00`);
        ctx.fillStyle = flashGrad;
        ctx.beginPath(); ctx.arc(gunX + gunW, 0, flashR, 0, Math.PI * 2); ctx.fill();
    }

    // muzzle smoke: a couple of soft gray puffs drifting off the barrel
    // tip after the shot, lingering a bit longer than the flash itself.
    // Radial gradients only, no shadowBlur.
    const _smokeDur = 380;
    if (_fireDt < _smokeDur) {
        const _smokeT = _fireDt / _smokeDur;
        for (let p = 0; p < 2; p++) {
            const drift = _smokeT * size * (0.9 + p * 0.5);
            const puffX = gunX + gunW + drift;
            const puffY = (p === 0 ? -1 : 1) * _smokeT * size * 0.35;
            const puffR = size * (0.22 + _smokeT * 0.28);
            const puffAlpha = (1 - _smokeT) * 0.35;
            const smokeGrad = ctx.createRadialGradient(puffX, puffY, 0, puffX, puffY, puffR);
            smokeGrad.addColorStop(0, `rgba(200,200,200,${puffAlpha})`);
            smokeGrad.addColorStop(1, 'rgba(200,200,200,0)');
            ctx.fillStyle = smokeGrad;
            ctx.beginPath(); ctx.arc(puffX, puffY, puffR, 0, Math.PI * 2); ctx.fill();
        }
    }

    ctx.restore();

    // HP bar
    const barW = 42, barH = 5;
    const barX = x - barW / 2, barY = y - size - 16;
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = '#333'; ctx.fillRect(barX, barY, barW, barH);
    const hpPct = hp / maxHp;
    const hpCol = hpPct > 0.5 ? 'cyan' : hpPct > 0.25 ? 'orange' : 'red';
    ctx.fillStyle = hpCol;
    ctx.fillRect(barX, barY, barW * hpPct, barH);
    ctx.strokeStyle = '#AAA'; ctx.lineWidth = 0.8;
    ctx.strokeRect(barX, barY, barW, barH);

    // Shield bar (above HP bar)
    const shieldVal = sentinel.shield || 0;
    let shBarY = barY - 5;
    if (shieldVal > 0) {
        const shBarH = 3;
        shBarY = barY - shBarH - 2;
        ctx.fillStyle = '#111'; ctx.fillRect(barX - 1, shBarY - 1, barW + 2, shBarH + 2);
        ctx.fillStyle = '#1a2a1a'; ctx.fillRect(barX, shBarY, barW, shBarH);
        const blessAmt = Math.min(sentinel._blessingShield || 0, shieldVal);
        const otherAmt = Math.max(0, shieldVal - blessAmt);
        let drawn = 0;
        if (otherAmt > 0) {
            const w = Math.min(barW, barW * (otherAmt / maxHp));
            ctx.fillStyle = '#aaaaff'; ctx.fillRect(barX + drawn, shBarY, w, shBarH); drawn += w;
        }
        if (blessAmt > 0) {
            const w = Math.min(barW - drawn, barW * (blessAmt / maxHp));
            ctx.fillStyle = '#00ff88'; ctx.fillRect(barX + drawn, shBarY, w, shBarH);
        }
        ctx.strokeStyle = '#555'; ctx.lineWidth = 0.6;
        ctx.strokeRect(barX, shBarY, barW, shBarH);
    }

    // Gaia Barrier bar (above shield/HP bar)
    const _gbAmt = sentinel._gaiaBarrier || 0;
    if (_gbAmt > 0) {
        const _gbBarH = 3;
        const _gbBase = shBarY - _gbBarH - 2;
        const _gbPct = Math.min(1, _gbAmt / (sentinel._gaiaBarrierMax || Math.max(1, _gbAmt)));
        ctx.fillStyle = '#111'; ctx.fillRect(barX - 1, _gbBase - 1, barW + 2, _gbBarH + 2);
        ctx.fillStyle = '#003322'; ctx.fillRect(barX, _gbBase, barW, _gbBarH);
        ctx.fillStyle = '#00ff88'; ctx.fillRect(barX, _gbBase, barW * _gbPct, _gbBarH);
        ctx.strokeStyle = '#00cc66'; ctx.lineWidth = 0.6;
        ctx.strokeRect(barX, _gbBase, barW, _gbBarH);
    }

    // glory triangle
    if (gloryForJusticeActive) {
        ctx.fillStyle = 'lime';
        ctx.beginPath();
        ctx.moveTo(x - 5, y - size - 30);
        ctx.lineTo(x + 5, y - size - 30);
        ctx.lineTo(x, y - size - 40);
        ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
    }

    // absolute shield ring
    if (sentinel.absoluteShield) {
        ctx.save();
        ctx.strokeStyle = '#FFD700';
        ctx.fillStyle = 'rgba(255,215,0,0.18)';
        ctx.lineWidth = 3;
        if (!_mobPerf) ctx.shadowColor = '#FFA500'; if (!_mobPerf) ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.arc(x, y, size + 9, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    // Domain ally tint, gold/cobalt to match the Van Gogh domain palette
    if (skillShiftActive || (typeof window !== 'undefined' && window._runGameMode === 'showdown' && window._duelSession && window._duelSession.shiftActive)) {
        ctx.save();
        ctx.fillStyle = 'rgba(70,130,255,0.26)';
        ctx.beginPath(); ctx.arc(x, y, size * 1.15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,210,120,0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, size * 1.2, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }

    // Blessing of the Primordial, green outer ring + shield glow
    if (sentinel._blessingDR && sentinel._blessingDR > 0) {
        if (typeof _drawSentinelBlessingVfx === 'function') {
            _drawSentinelBlessingVfx(sentinel, x, y, size);
        } else {
        ctx.save();
        const bPulse = 0.55 + 0.45 * Math.sin(now / 700);
        // Outer blessing ring
        if (!_mobPerf) { ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 8; }
        ctx.strokeStyle = `rgba(0,255,136,${0.6 * bPulse})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -(now / 80) % 8;
        ctx.beginPath(); ctx.arc(x, y, size + 6, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]); ctx.shadowBlur = 0;
        // Shield glow (brighter when _blessingShield is full 50)
        if (sentinel._blessingShield && sentinel._blessingShield > 0) {
            const shFrac = sentinel._blessingShield / 50;
            ctx.fillStyle = `rgba(0,255,136,${0.08 * shFrac * bPulse})`;
            ctx.beginPath(); ctx.arc(x, y, size * 1.1, 0, Math.PI * 2); ctx.fill();
        }
        // Leviathan bonus: extra gold tinge
        const _levPresent = enemies && enemies.some(e => e.type === 'leviathan' && e.hp > 0);
        if (_levPresent) {
            ctx.strokeStyle = `rgba(255,215,0,${0.5 * bPulse})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(x, y, size + 11, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
        }
    }

    // Gaia Barrier outer ring (dashed green, visible when barrier active)
    if ((sentinel._gaiaBarrier || 0) > 0) {
        ctx.save();
        const _gbRingPulse = 0.6 + 0.4 * Math.sin(now / 400);
        if (!_mobPerf) { ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 10; }
        ctx.strokeStyle = `rgba(0,255,136,${0.75 * _gbRingPulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.lineDashOffset = (now / 60) % 8;
        ctx.beginPath(); ctx.arc(x, y, size + 14, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]); ctx.shadowBlur = 0;
        ctx.restore();
    }

    ctx.restore(); // matches the Great Sage stealth-fade save() below
}

// Bullets (no shadowBlur – use gradient layers for depth)

function drawPolygon(x, y, radius, sides, angleOffset, color1, color2) {
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
    grad.addColorStop(0, color1);
    grad.addColorStop(1, color2);
    ctx.fillStyle = grad;
    // no shadowBlur – use stroke for definition instead
    ctx.strokeStyle = color1; ctx.lineWidth = 2; ctx.globalAlpha = 0.6;

    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * Math.PI * 2 + angleOffset;
        const px = x + radius * Math.cos(angle);
        const py = y + radius * Math.sin(angle);
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.restore();
}

// Raphael

function drawExplosion(exp) {
    ctx.save();
    let p = 1 - exp.lifetime / exp.maxLifetime;
    // Shrunk twice now (was 1+p*1.2, then 1+p*0.4) - the base size itself
    // is scaled down too this time, not just the growth over its
    // lifetime, so it stays visibly smaller than the size passed in
    // rather than just growing less than before.
    let radius = exp.size * 0.65 * (1 + p * 0.2);
    if (radius <= 0 || !isFinite(radius)) { ctx.restore(); return; }
    // _fxBrightMul is Advanced Graphics' Effect Brightness (0.2 to 1).
    const _fxB = window._fxBrightMul || 1;
    ctx.globalAlpha = (1 - p) * _fxB;

    if (_mobPerf || _gfxLevel >= 2) {
        // Tier 2/3 or mobile: flat circle, no gradient, fast path
        ctx.fillStyle = exp.color;
        ctx.beginPath(); ctx.arc(exp.x, exp.y, radius, 0, Math.PI * 2); ctx.fill();
    } else {
        // Fast outward shockwave ring (HIGH, first 40% of lifetime)
        if (p < 0.4) {
            const rp = p / 0.4; // 0→1
            const shockR = exp.size * 0.65 * (1.0 + rp * 0.8);
            ctx.save();
            ctx.globalAlpha = (1 - p) * (1 - rp) * 0.9 * _fxB;
            ctx.strokeStyle = 'rgba(255,255,255,0.95)';
            ctx.lineWidth = 2.5 * (1 - rp);
            if (!_mobPerf) { ctx.shadowColor = exp.color; ctx.shadowBlur = 18; }
            ctx.beginPath(); ctx.arc(exp.x, exp.y, shockR, 0, Math.PI * 2); ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.restore();
        }

        // High-quality: shockwave ring + radial gradient
        ctx.strokeStyle = exp.color;
        ctx.lineWidth = 3 * (1 - p);
        ctx.shadowColor = exp.color; ctx.shadowBlur = 15;
        ctx.beginPath(); ctx.arc(exp.x, exp.y, radius * 1.2, 0, Math.PI * 2); ctx.stroke();

        // Ring-shaped burst instead of a disc bright right at its own
        // center - that center is exactly where whatever triggered this
        // explosion (an enemy that's often still alive, e.g. Skill A's
        // Thunder Orb hit) is standing, so a solid white-centered fill hid
        // it completely every single hit. Cached sprite (see
        // _getExplosionGlowSprite, render/core.js) scaled to the current
        // radius via drawImage instead of rebuilding the gradient every
        // frame - radius changes continuously over the lifetime, so a
        // per-exact-radius cache would never hit, but the color set is
        // small and fixed, so caching by color alone works well.
        const _eg = _getExplosionGlowSprite(exp.color);
        ctx.shadowBlur = 20;
        ctx.shadowColor = exp.color;
        ctx.drawImage(_eg, exp.x - radius, exp.y - radius, radius * 2, radius * 2);

        // Bloom pass: wide soft halo with screen blend (HIGH only), same
        // hollow-center treatment as the fill above.
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = (1 - p) * 0.28;
        ctx.shadowBlur = 0;
        const bloomR = radius * 1.1;
        const _bg = _getExplosionBloomSprite(exp.color);
        ctx.drawImage(_bg, exp.x - bloomR, exp.y - bloomR, bloomR * 2, bloomR * 2);
        ctx.restore();
    }
    ctx.restore();
}

// Particles
function drawParticle(p) {
    ctx.save();
    if (p.isBarrierBreakRing) {
        const prog = p.lifetime / p.maxLifetime;
        ctx.strokeStyle = `rgba(0,255,136,${prog * 0.85})`;
        ctx.lineWidth = Math.max(0.5, 3.5 * prog);
        if (!_mobPerf) { ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 14; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + (1 - prog) * 90, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
    } else if (p.isSummonRing) {
        let prog = p.lifetime / p.maxLifetime;
        ctx.strokeStyle = `rgba(0,255,255,${prog})`;
        ctx.lineWidth = 3; if (!_mobPerf) ctx.shadowColor = 'cyan'; if (!_mobPerf) ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + (1 - prog) * 50, 0, Math.PI * 2); ctx.stroke();
    } else if (p.isGobImpact) {
        // Gate of Babylon hit-flash: growing white/gold cross, ported from the demo
        const prog = p.lifetime / p.maxLifetime;
        const size = (1 - prog) * 40 + 10;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-size, -1, size * 2, 2);
        ctx.fillRect(-1, -size / 2, 2, size);
        if (!_mobPerf) { ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10; }
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2 * prog;
        ctx.strokeRect(-size, -1, size * 2, 2);
        ctx.strokeRect(-1, -size / 2, 2, size);
        ctx.shadowBlur = 0;
    } else if (p.isEeSlash) {
        // Enuma Elish hit-flash: red/black rip-slash, ported from the demo
        const prog = p.lifetime / p.maxLifetime;
        const size = (1 - prog) * 60 + 20;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        ctx.moveTo(-size, 0); ctx.lineTo(0, size / 4); ctx.lineTo(size, 0); ctx.lineTo(0, -size / 4);
        ctx.closePath();
        ctx.fillStyle = '#18181b';
        ctx.fill();
        if (!_mobPerf) { ctx.shadowColor = '#dc2626'; ctx.shadowBlur = 15; }
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 3 * prog;
        ctx.stroke();
        ctx.shadowBlur = 0;
    } else if (p.isLaserLine) {
        ctx.globalAlpha = p.lifetime / p.maxLifetime;
        ctx.strokeStyle = p.color; ctx.lineWidth = 5;
        if (!_mobPerf) ctx.shadowColor = 'red'; if (!_mobPerf) ctx.shadowBlur = 15;
        ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2); ctx.stroke();
    } else if (p.isSkillGAura) {
        let prog = p.lifetime / p.maxLifetime;
        ctx.strokeStyle = `rgba(0,180,255,${prog})`;
        ctx.lineWidth = 10; if (!_mobPerf) ctx.shadowColor = 'cyan'; if (!_mobPerf) ctx.shadowBlur = 20;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + (1 - prog) * p.maxRadius, 0, Math.PI * 2); ctx.stroke();
    } else if (p._bloodPetal) {
        const _bp = p.lifetime / p.maxLifetime;
        ctx.globalAlpha = _bp * 0.92;
        ctx.translate(p.x, p.y);
        ctx.rotate(p._angle);
        if (!_mobPerf) { ctx.shadowColor = '#cc0022'; ctx.shadowBlur = 8; }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.size * 0.5, 0, p.size * _bp, p.size * 0.38 * _bp, 0, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.globalAlpha = p.lifetime / p.maxLifetime;
        if (!_mobPerf) {
            const _glowR = _gfxLevel < 1 ? 14 : _gfxLevel < 2 ? 8 : 5;
            const _gr = Math.ceil(p.size + _glowR);
            const _gs = _getGlowSprite(p.color, _gr);
            if (_gs) ctx.drawImage(_gs, p.x - _gr, p.y - _gr);
        }
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
}

// Skill A - Thunder Orbs

let _fxShardSpriteCache = null;
function _fxGetShardSprites() {
    if (_fxShardSpriteCache) return _fxShardSpriteCache;
    const makeNeedle = (rimCol, coreCol) => {
        const w = 36, h = 18, cy = h / 2;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d');
        const glow = g.createRadialGradient(w * 0.65, cy, 1, w * 0.65, cy, 10);
        glow.addColorStop(0, rimCol); glow.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = glow; g.fillRect(0, 0, w, h);
        g.beginPath();
        g.moveTo(w - 2, cy); g.lineTo(14, cy - 4.5); g.lineTo(4, cy); g.lineTo(14, cy + 4.5);
        g.closePath();
        g.fillStyle = rimCol; g.fill();
        g.beginPath();
        g.moveTo(w - 4, cy); g.lineTo(17, cy - 2); g.lineTo(10, cy); g.lineTo(17, cy + 2);
        g.closePath();
        g.fillStyle = coreCol; g.fill();
        return c;
    };
    const bounce = document.createElement('canvas'); bounce.width = bounce.height = 40;
    const bg = bounce.getContext('2d');
    const gr = bg.createRadialGradient(20, 20, 0, 20, 20, 18);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#ff4400');
    gr.addColorStop(0.75, '#cc0000'); gr.addColorStop(1, 'rgba(139,0,0,0)');
    bg.fillStyle = gr; bg.beginPath(); bg.arc(20, 20, 18, 0, Math.PI * 2); bg.fill();
    _fxShardSpriteCache = {
        cyan: makeNeedle('rgba(0, 212, 255, 0.92)', '#ffffff'),
        blood: makeNeedle('rgba(220, 25, 45, 0.92)', '#ffe6ea'),
        bounce,
    };
    return _fxShardSpriteCache;
}

function drawScatteredProjectile(p) {
    const sprites = _fxGetShardSprites();
    const alpha = Math.max(0, Math.min(1, p.lifetime / p.maxLifetime));
    if (p.isBouncingBall) {
        const now = _fxRiftNow();
        const pulse = Math.sin(now / 90) * 4;
        const r = Math.max(2, p.size + pulse) * 1.4;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprites.bounce, p.x - r, p.y - r, r * 2, r * 2);
        ctx.restore();
        return;
    }
    const isLibra = p._statSrc === 'Skill A: Scattered Projectiles' && typeof _hasBuff === 'function' && _hasBuff('mui_ten_apollo');
    if (p._statSrc === 'Skill A: Scattered Projectiles' && typeof _saGetStellarKit === 'function') {
        const kit = _saGetStellarKit(isLibra ? 'crimson' : p._saTint || 'cyan');
        const angle = Math.atan2(p.vy || 0, p.vx || 1), scale = Math.max(0.7, (p.size || 4) / 4);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(angle); ctx.globalAlpha = alpha;
        if (_gfxLevel < 2 && !window._fxOpts?.reducedMotion) ctx.drawImage(kit.jet, -28 * scale, -4 * scale, 27 * scale, 8 * scale);
        ctx.drawImage(kit.shard, -11 * scale, -4.5 * scale, 23 * scale, 9 * scale);
        ctx.restore(); return;
    }
    const spr = isLibra ? sprites.blood : sprites.cyan;
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const sc = Math.max(0.7, (p.size || 4) / 4);
    const w = 22 * sc, h = 11 * sc;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.drawImage(spr, -w * 0.72, -h / 2, w, h);
    ctx.restore();
}

// Spirit

function _genBoltPoints(x1, y1, x2, y2, detail, jitter) {
    const pts = [[x1, y1]];
    const steps = Math.max(2, detail);
    for (let i = 1; i < steps; i++) {
        const t = i / steps;
        pts.push([
            x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
            y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter * 0.5
        ]);
    }
    pts.push([x2, y2]);
    return pts;
}
function _strokeBoltPath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
}
// Helper: vẽ tia sét zigzag (re-random mỗi frame, dùng cho non-cached)
function _drawLightningBolt(ctx, x1, y1, x2, y2, detail, jitter) {
    _strokeBoltPath(ctx, _genBoltPoints(x1, y1, x2, y2, detail, jitter));
}

//  EGREGOR, Elite enemy render
