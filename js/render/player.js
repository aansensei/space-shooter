// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// render/player.js — extracted from render.js (skill-shift arrows, final defense,
// player aura, bullets, drawPlayer, charge/laser effects). Depends on core.js.

// Silence debuff icons: Dargruel's chain (root+silence) vs Goliath's attacks
// (silence-only) get visually distinct badges over the ship - same asset-
// loading pattern as the Photokrystos boomerang sprite in skill-s-spirit.js.
const _dargruelSilenceImg = new Image();
_dargruelSilenceImg.src = 'assets/images/game/icons/dargruel-root-silence-debuff.webp';
_dargruelSilenceImg.decode().catch(() => {});
const _goliathSilenceImg = new Image();
_goliathSilenceImg.src = 'assets/images/game/icons/goliath-silence-debuff.webp';
_goliathSilenceImg.decode().catch(() => {});

// Blood Arrow (Libra) stack icon - hovers above the ship while 1+ stacks are
// banked, same "above the ship" placement as Great Sage's gem frame below.
// Falls back to a plain drawn arrow-in-a-circle until the commissioned art
// lands at this path.
const _bloodArrowIconImg = new Image();
_bloodArrowIconImg.src = 'assets/images/game/icons/blood-arrow-stack.webp';
_bloodArrowIconImg.decode().catch(() => {});

// Converts a positive integer into a Roman numeral string - stacks can pile
// up indefinitely while there's no target to release into (js/skills/
// skill-a.js), so this needs to handle more than just I-IV.
function _toRomanNumeral(n) {
    if (n <= 0) return '0';
    const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
        [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let out = '';
    for (const [v, sym] of table) { while (n >= v) { out += sym; n -= v; } }
    return out;
}

// Great Sage sigil: commissioned gem-slot frame (gold oval band, 3 holes,
// same asset-loading pattern as the debuff icons above). Hole centers/
// radius measured directly off the source PNG (1264x848) so the 3 gem
// dots line up exactly regardless of the on-screen display size chosen.
const _greatSageGemFrameImg = new Image();
_greatSageGemFrameImg.src = 'assets/images/game/sigils/great-sage-gem-frame.webp';
_greatSageGemFrameImg.decode().catch(() => {});
const GREAT_SAGE_GEM_FRAME_HOLE_FRAC = { offsetX: 294 / 1264, r: 115.5 / 1264 };

function drawSkillShiftEffects() {
    const isShiftActive = skillShiftActive || (typeof window !== 'undefined' && window._runGameMode === 'showdown' && window._duelSession && window._duelSession.shiftActive);
    if (!isShiftActive) return;
    const now = performance.now();
    let chargeDuration = now - skillShiftChargeStart;
    let chargeRatio = Math.min(chargeDuration / skillShiftMaxCharge, 1);
    let maxDist = canvas.width * 0.45;
    let dist = chargeRatio * maxDist;

    let leftX = Math.max(player.width / 2 + 10, player.x - dist);
    let rightX = Math.min(canvas.width - player.width / 2 - 10, player.x + dist);

    // TELEPORT DESTINATION PORTALS (left & right)
    function drawPortal(px, py) {
        const pulse = 0.7 + 0.3 * Math.sin(now / 160);
        const spinA = now / 700;
        const spinB = -now / 500;
        const portalR = 22 + 6 * chargeRatio;

        ctx.save();
        ctx.translate(px, py);

        // outer ring glow
        ctx.strokeStyle = `rgba(70,130,255,${0.5 * pulse})`;
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(0, 0, portalR + 8, 0, Math.PI * 2); ctx.stroke();

        // rotating segmented ring A
        ctx.rotate(spinA);
        ctx.strokeStyle = `rgba(255,210,120,${0.85 * pulse})`;
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(0, 0, portalR, a, a + Math.PI / 7);
            ctx.stroke();
        }

        // rotating segmented ring B (inner, opposite)
        ctx.rotate(spinB - spinA);
        ctx.strokeStyle = `rgba(255,240,200,${0.7 * pulse})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.3;
            ctx.beginPath();
            ctx.arc(0, 0, portalR * 0.65, a, a + Math.PI / 5);
            ctx.stroke();
        }

        // void core
        ctx.rotate(-spinB);
        const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, portalR * 0.55);
        coreGrad.addColorStop(0, `rgba(255,255,255,${0.9 * pulse})`);
        coreGrad.addColorStop(0.3, `rgba(120,170,255,${0.8 * pulse})`);
        coreGrad.addColorStop(0.7, `rgba(10,20,60,0.6)`);
        coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath(); ctx.arc(0, 0, portalR * 0.55, 0, Math.PI * 2); ctx.fill();

        // space crack lines inside portal
        ctx.strokeStyle = `rgba(255,235,190,${0.6 * pulse})`;
        ctx.lineWidth = 0.8;
        for (let i = 0; i < 5; i++) {
            const ca = (i / 5) * Math.PI * 2 + now / 900;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            const cl = portalR * 0.5 * Math.abs(Math.sin(now / 400 + i));
            ctx.lineTo(Math.cos(ca) * cl, Math.sin(ca) * cl);
            ctx.stroke();
        }

        ctx.restore();
    }

    // CONNECTOR LINE between portals
    ctx.save();
    const connPulse = 0.4 + 0.3 * Math.abs(Math.sin(now / 220));
    // dashed thread, gold/cobalt to match the Van Gogh domain palette
    ctx.strokeStyle = `rgba(90,150,255,${connPulse})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -(now / 40) % 24;
    ctx.beginPath();
    ctx.moveTo(leftX, player.y);
    ctx.lineTo(rightX, player.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.restore();

    if (player.x - leftX > 30) drawPortal(leftX, player.y);
    if (rightX - player.x > 30) drawPortal(rightX, player.y);

    // GHOST SHADOWS at destinations
    ctx.save();
    const ghostAlpha = 0.18 + Math.abs(Math.sin(now / 200)) * 0.22;
    ctx.globalAlpha = ghostAlpha;
    drawPlayer(1, leftX - player.x);
    drawPlayer(1, rightX - player.x);
    ctx.restore();

    // CURSED ENERGY PARTICLES streaming along the connector
    ctx.save();
    const streamCount = 8;
    for (let i = 0; i < streamCount; i++) {
        const t = ((now / 600 + i / streamCount) % 1);
        const sx = leftX + (rightX - leftX) * t;
        const sy = player.y + Math.sin(now / 200 + i * 1.2) * 6;
        const sAlpha = 0.6 * Math.sin(t * Math.PI);
        const sSize = 2.5 + 1.5 * Math.sin(now / 150 + i);
        ctx.fillStyle = `rgba(255,210,120,${sAlpha})`;
        ctx.beginPath(); ctx.arc(sx, sy, sSize, 0, Math.PI * 2); ctx.fill();
        // bright core dot
        ctx.fillStyle = `rgba(255,250,220,${sAlpha * 0.8})`;
        ctx.beginPath(); ctx.arc(sx, sy, sSize * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
}

// main draw

function drawFinalDefense() {
    const now = performance.now();
    ctx.save();

    if (window._administratorsFavorActive && window._tdFavorPlayerShield) {
        ctx.strokeStyle = '#bb88ff';
        ctx.fillStyle = 'rgba(160,82,255,0.10)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.width + 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    if (playerAbsoluteShield) {
        // gold absolute shield – animated hexagonal segments
        const r = player.width + 12;
        ctx.strokeStyle = '#FFD700';
        ctx.fillStyle = 'rgba(255,215,0,0.15)';
        ctx.lineWidth = 3.5;
        if (!_mobPerf) ctx.shadowColor = '#FFA500';
        if (!_mobPerf) ctx.shadowBlur = 25;
        ctx.beginPath(); ctx.arc(player.x, player.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // rotating outer ring
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(now / 800);
        ctx.strokeStyle = 'rgba(255,240,100,0.6)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }

    const _showPlayerShield = window._runGameMode === 'showdown' ? (window._duelSession && window._duelSession.playerShieldActive === true) : finalDefense.playerShield;
    if (_showPlayerShield) {
        const r = player.width;
        // soft fill
        ctx.fillStyle = 'rgba(0,255,255,0.08)';
        ctx.beginPath(); ctx.arc(player.x, player.y, r, 0, Math.PI * 2); ctx.fill();
        // main ring
        ctx.strokeStyle = '#00FFFF';
        ctx.lineWidth = 2;
        if (!_mobPerf) ctx.shadowColor = 'white';
        if (!_mobPerf) ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(player.x, player.y, r, 0, Math.PI * 2); ctx.stroke();
        // inner dotted detail ring
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(now / 1200);
        ctx.strokeStyle = 'rgba(100,255,255,0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 8]);
        ctx.beginPath(); ctx.arc(0, 0, Math.max(0, r - 5), 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }

    ctx.restore();
}

// The boundary barrier is a fixed line across the field, drawn apart from the
// ship's own shields so it never moves with the ship.
function drawBoundaryShield() {
    if (!finalDefense.boundaryShield) return;
    ctx.save();
    ctx.fillStyle = 'rgba(0,255,255,0.18)';
    if (!_mobPerf) ctx.shadowColor = 'cyan';
    if (!_mobPerf) ctx.shadowBlur = 20;
    ctx.fillRect(0, boundaryY, canvas.width, 10);
    ctx.strokeStyle = 'rgba(0,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, boundaryY);
    ctx.lineTo(canvas.width, boundaryY);
    ctx.stroke();
    ctx.restore();
}

// Player aura (kill charge)
function drawPlayerAura() {
    const auraLevel = killCountForPassive % 5;
    if (auraLevel === 0) return;
    const maxRadius = player.width * 1.5;
    const progress = auraLevel / 5;
    const radius = maxRadius * progress;
    if (radius <= 0) return;
    const opacity = 0.55 * progress;

    ctx.save();
    ctx.translate(player.x, player.y);
    // outer soft bloom
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    grad.addColorStop(0, `rgba(255,255,120,${opacity})`);
    grad.addColorStop(0.6, `rgba(255,200,0,${opacity * 0.5})`);
    grad.addColorStop(1, 'rgba(255,200,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();

    // small energy sparks around perimeter (cheap – only when >50%)
    if (progress > 0.5) {
        const sparkCount = 3;
        const now = performance.now();
        if (!_mobPerf) ctx.shadowColor = 'yellow'; if (!_mobPerf) ctx.shadowBlur = 8;
        for (let i = 0; i < sparkCount; i++) {
            const angle = (now / 600 + i * Math.PI * 2 / sparkCount);
            const sr = radius * 0.85;
            ctx.fillStyle = 'rgba(255,255,150,0.9)';
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * sr, Math.sin(angle) * sr, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

// Sentinel
// Vanguard Network energy threads

function drawBullet(b) {
    ctx.save();
    if (b._sagArc && typeof _sagFxDrawCrescent === 'function') {
        _sagFxDrawCrescent(ctx, b);
        ctx.restore();
        return;
    }
    if (b.type === 'sentinel_special') {
        const _ss = _getBulletSprite('sentinel_special', b.size, _gfxLevel);
        ctx.translate(b.x, b.y);
        ctx.rotate(b._heading !== undefined ? b._heading : -Math.PI / 2);
        ctx.drawImage(_ss, -_ss.width / 2, -_ss.height / 2);
        if (b._volley) {
            // volley spears carry a second, additive layer so they burn brighter than the single ones
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5;
            ctx.drawImage(_ss, -_ss.width * 0.56, -_ss.height * 0.56, _ss.width * 1.12, _ss.height * 1.12);
        }
        ctx.restore();
        return;
    }
    // with Pixi on, bullets keep the plain sprite look (no smoke wisps or crit ring)
    if (window._usePixi) {
        const _ps = _getBulletSprite(b.type || 'player_auto', b.size, _gfxLevel);
        ctx.drawImage(_ps, b.x - _ps.width / 2, b.y - _ps.height / 2);
        if (b._aqPole && typeof _aqDrawBulletOverlay === 'function') _aqDrawBulletOverlay(b);
        ctx.restore();
        return;
    }
    // Smoke wisps (HIGH only), faint white puffs, barely visible
    if (_gfxLevel < 1) {
        const _now2 = performance.now();
        for (let t = 1; t <= 2; t++) {
            const drift = Math.sin(_now2 * 0.0018 + b.x * 0.07 + t * 1.6) * b.size * 0.35;
            ctx.globalAlpha = 0.055 / t;
            ctx.fillStyle = 'rgba(255,255,255,1)';
            ctx.beginPath();
            ctx.arc(b.x + drift, b.y + b.size * t * 1.4, Math.max(0.5, b.size * 0.22), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }
    const _bs = _getBulletSprite(b.type || 'player_auto', b.size, _gfxLevel);
    if (b._muiTenVangCrit) {
        const _gp = 0.55 + 0.45 * Math.sin(now / 220);
        ctx.strokeStyle = `rgba(50,255,80,${_gp})`;
        ctx.lineWidth = 2.5;
        if (!_mobPerf) { ctx.shadowColor = '#22ff44'; ctx.shadowBlur = 16; }
        ctx.beginPath(); ctx.arc(b.x, b.y, b.size * 1.6, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.filter = 'hue-rotate(100deg) brightness(1.5) saturate(2)';
    }
    if (b._muiTenVangCrit) {
        const _sc = 1.1;
        ctx.drawImage(_bs, b.x - _bs.width * _sc / 2, b.y - _bs.height * _sc / 2, _bs.width * _sc, _bs.height * _sc);
    } else {
        ctx.drawImage(_bs, b.x - _bs.width / 2, b.y - _bs.height / 2);
    }
    if (b._aqPole && typeof _aqDrawBulletOverlay === 'function') _aqDrawBulletOverlay(b);
    ctx.restore();
}

function _drawDiamond(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.9);
    ctx.lineTo(x + r * 0.55, y);
    ctx.lineTo(x, y + r * 0.9);
    ctx.lineTo(x - r * 0.55, y);
    ctx.closePath();
    ctx.fill();
}

// Spirit bullets: offscreen baked directional crystal bolts (zero per-frame grad/shadow)
const _spiritBoltCache = {};
function _getSpiritBoltSprite(isPhoto, size, tier) {
    const sz = Math.max(4, Math.round(size || 7));
    const key = (isPhoto ? 'p' : 's') + '_' + sz + '_' + tier;
    if (_spiritBoltCache[key]) return _spiritBoltCache[key];

    const tailLen = tier === 0 ? sz * 2.1 : tier === 1 ? sz * 1.7 : sz * 1.1;
    const tipLen = sz * 1.35;
    const halfH = tier === 0 ? sz * 1.9 : sz * 1.15;
    const pad = 4;
    const w = Math.ceil(tailLen + tipLen + pad * 2);
    const h = Math.ceil(halfH * 2 + pad * 2);
    const cx = Math.ceil(tailLen + pad);
    const cy = Math.ceil(halfH + pad);

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.translate(cx, cy);

    if (tier === 0) {
        // I bake the outer crystal bloom once here so runtime draw only calls drawImage.
        const haloG = g.createRadialGradient(0, 0, 0, 0, 0, sz * 1.35);
        if (isPhoto) {
            haloG.addColorStop(0, 'rgba(217,255,230,0.18)');
            haloG.addColorStop(0.45, 'rgba(45,255,115,0.06)');
            haloG.addColorStop(1, 'rgba(0,170,68,0)');
        } else {
            haloG.addColorStop(0, 'rgba(255,215,255,0.18)');
            haloG.addColorStop(0.45, 'rgba(255,65,210,0.06)');
            haloG.addColorStop(1, 'rgba(123,31,162,0)');
        }
        g.fillStyle = haloG;
        g.beginPath();
        g.arc(0, 0, sz * 1.35, 0, Math.PI * 2);
        g.fill();

        const tailG = g.createLinearGradient(-tailLen, 0, tipLen * 0.4, 0);
        if (isPhoto) {
            tailG.addColorStop(0, 'rgba(45,255,115,0)');
            tailG.addColorStop(0.65, 'rgba(74,222,128,0.55)');
            tailG.addColorStop(1, 'rgba(255,233,133,0.9)');
        } else {
            tailG.addColorStop(0, 'rgba(180,0,255,0)');
            tailG.addColorStop(0.65, 'rgba(255,85,204,0.55)');
            tailG.addColorStop(1, 'rgba(255,210,255,0.9)');
        }
        g.fillStyle = tailG;
        g.beginPath();
        g.moveTo(tipLen * 0.35, 0);
        g.lineTo(-tailLen, -sz * 0.34);
        g.lineTo(-tailLen * 0.55, 0);
        g.lineTo(-tailLen, sz * 0.34);
        g.closePath();
        g.fill();
    } else if (tier === 1) {
        g.fillStyle = isPhoto ? 'rgba(45,255,115,0.45)' : 'rgba(255,85,204,0.45)';
        g.beginPath();
        g.moveTo(tipLen * 0.3, 0);
        g.lineTo(-tailLen, -sz * 0.25);
        g.lineTo(-tailLen, sz * 0.25);
        g.closePath();
        g.fill();
    }

    // Faceted crystal bolt silhouette (kept distinct from player & enemy bullets)
    g.fillStyle = isPhoto ? '#2dff73' : '#ff55cc';
    g.beginPath();
    g.moveTo(tipLen, 0);
    g.lineTo(0, -sz * 0.62);
    g.lineTo(-sz * 0.95, 0);
    g.lineTo(0, sz * 0.62);
    g.closePath();
    g.fill();

    // Inner white-hot core + gold/lavender facet highlight
    g.fillStyle = isPhoto ? 'rgba(255,233,133,0.75)' : 'rgba(255,184,255,0.75)';
    g.beginPath();
    g.moveTo(tipLen * 0.85, 0);
    g.lineTo(0, -sz * 0.42);
    g.lineTo(-sz * 0.45, 0);
    g.lineTo(0, sz * 0.42);
    g.closePath();
    g.fill();

    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(tipLen * 0.58, 0);
    g.lineTo(0, -sz * 0.24);
    g.lineTo(-sz * 0.32, 0);
    g.lineTo(0, sz * 0.24);
    g.closePath();
    g.fill();

    c._cx = cx;
    c._cy = cy;
    _spiritBoltCache[key] = c;
    return c;
}

function drawSpiritBullet(b) {
    let ang;
    if (b.vx !== undefined && b.vy !== undefined && b.target === null) {
        ang = Math.atan2(b.vy, b.vx);
    } else if (b.target) {
        ang = Math.atan2(b.target.y - b.y, b.target.x - b.x);
        b._ang = ang;
    } else {
        ang = b._ang !== undefined ? b._ang : -Math.PI / 2;
    }

    const allowGlow = !(typeof window !== 'undefined' && window._fxOpts && window._fxOpts.glow === false);
    const allowTrails = !(typeof window !== 'undefined' && window._fxOpts && window._fxOpts.trails === false);
    const tier = (_mobPerf || _gfxLevel >= 2 || !allowTrails) ? 2 : (_gfxLevel === 1 || !allowGlow ? 1 : 0);
    const sp = _getSpiritBoltSprite(b.isPhoto, b.size, tier);

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(b.x, b.y);
    ctx.rotate(ang);
    ctx.drawImage(sp, -sp._cx, -sp._cy);
    ctx.restore();
}

// The ship's hull/wings/body/cockpit/thrusters never change shape or color
// frame to frame (no skin system, no rotation, no buff recolors this deep) -
// only the engine flames animate. Baking that static block into one sprite
// turns 7 gradient rebuilds + ~30 fill/stroke calls a frame into a single
// drawImage, the same fix already proven on Uriel's eyes (render/enemy-uriel.js).
const _PLAYER_SHIP_PAD_X = 35, _PLAYER_SHIP_PAD_Y = 35, _PLAYER_SHIP_H = 100;
let _playerShipBaseSprite = null;
// The visibility beacon's halo: the hull outline blurred once at its peak
// radius. drawPlayer only pulses this sprite's opacity, so the beacon costs
// no shadowBlur per frame on any tier.
const _PLAYER_BEACON_PAD_X = 70, _PLAYER_BEACON_PAD_Y = 50;
let _playerBeaconGlowSprite = null;
function _tracePlayerBeacon(g) {
    g.beginPath();
    g.moveTo(0, -10); g.lineTo(28, 10); g.lineTo(26, 16);
    g.lineTo(8, 12); g.lineTo(-8, 12); g.lineTo(-26, 16);
    g.lineTo(-28, 10); g.closePath();
}
function _getPlayerBeaconGlowSprite() {
    if (_playerBeaconGlowSprite) return _playerBeaconGlowSprite;
    const c = document.createElement('canvas');
    c.width = _PLAYER_BEACON_PAD_X * 2; c.height = _PLAYER_BEACON_PAD_Y * 2;
    const g = c.getContext('2d');
    g.translate(_PLAYER_BEACON_PAD_X, _PLAYER_BEACON_PAD_Y);
    g.shadowColor = '#00d4ff'; g.shadowBlur = 30;
    g.strokeStyle = 'rgba(0, 210, 255, 0.9)'; g.lineWidth = 2.2;
    _tracePlayerBeacon(g); g.stroke(); g.stroke();
    _playerBeaconGlowSprite = c;
    return c;
}

// Great Sage's gem frame and its amber halo, baked once at the drawn size so
// the source art is never resampled or blurred per frame.
const GREAT_SAGE_FRAME_GLOW_PAD = 22;
let _greatSageFrameSprites = null;
function _getGreatSageFrameSprites(frameW, frameH) {
    const s = _greatSageFrameSprites;
    if (s && s.w === frameW && s.h === frameH) return s;
    const frame = document.createElement('canvas');
    frame.width = Math.ceil(frameW * 2); frame.height = Math.ceil(frameH * 2);
    const f = frame.getContext('2d');
    f.imageSmoothingEnabled = true; f.imageSmoothingQuality = 'high';
    f.drawImage(_greatSageGemFrameImg, 0, 0, frame.width, frame.height);
    const glow = document.createElement('canvas');
    glow.width = Math.ceil(frameW + GREAT_SAGE_FRAME_GLOW_PAD * 2); glow.height = Math.ceil(frameH + GREAT_SAGE_FRAME_GLOW_PAD * 2);
    const g = glow.getContext('2d');
    g.shadowColor = '#f59e0b'; g.shadowBlur = 14;
    g.drawImage(frame, GREAT_SAGE_FRAME_GLOW_PAD, GREAT_SAGE_FRAME_GLOW_PAD, frameW, frameH);
    _greatSageFrameSprites = { frame, glow, w: frameW, h: frameH };
    return _greatSageFrameSprites;
}

// Engine flame gradients are built once over a unit height; each flame is
// drawn with its y axis scaled to the current flame length instead.
let _playerFlameGrads = null;
function _drawPlayerFlame(cx, flameH, now) {
    if (!_playerFlameGrads) {
        const outer = ctx.createLinearGradient(0, 0, 0, 1);
        outer.addColorStop(0, 'rgba(255,255,255,0.95)');
        outer.addColorStop(0.15, '#aaffff');
        outer.addColorStop(0.5, 'rgba(0,160,255,0.7)');
        outer.addColorStop(1, 'rgba(0,80,200,0)');
        const inner = ctx.createLinearGradient(0, 0, 0, 0.55);
        inner.addColorStop(0, 'rgba(255,255,255,0.8)');
        inner.addColorStop(1, 'rgba(180,240,255,0)');
        _playerFlameGrads = { outer, inner };
    }
    if (!(flameH > 0)) return;
    const jitter = Math.sin(now / 40 + cx) * 1.5;
    ctx.save();
    ctx.translate(cx, 27); ctx.scale(1, flameH);
    ctx.fillStyle = _playerFlameGrads.outer;
    ctx.beginPath();
    ctx.moveTo(-2.5, 0);
    ctx.quadraticCurveTo(jitter, 0.5, Math.sin(now / 55) * 1.2, 1);
    ctx.lineTo(2.5, 0);
    ctx.closePath(); ctx.fill();
    // secondary inner hot flame
    ctx.fillStyle = _playerFlameGrads.inner;
    ctx.beginPath();
    ctx.moveTo(-1.2, 0); ctx.lineTo(0, 0.55); ctx.lineTo(1.2, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
}

function _getPlayerShipBaseSprite() {
    if (_playerShipBaseSprite) return _playerShipBaseSprite;
    const c = document.createElement('canvas');
    c.width = _PLAYER_SHIP_PAD_X * 2;
    c.height = _PLAYER_SHIP_H;
    const cx = c.getContext('2d');
    cx.translate(_PLAYER_SHIP_PAD_X, _PLAYER_SHIP_PAD_Y);

    // engine exhaust plume (gradient fill, no blur)
    const exG = cx.createRadialGradient(0, 30, 0, 0, 38, 22);
    exG.addColorStop(0, 'rgba(0,180,255,0.28)');
    exG.addColorStop(0.5, 'rgba(0,100,200,0.1)');
    exG.addColorStop(1, 'transparent');
    cx.fillStyle = exG;
    cx.fillRect(-22, 24, 44, 32);

    //  LAYER 1 – MAIN HULL BASE (dark fuselage)
    const hullG = cx.createLinearGradient(-28, 0, 28, 0);
    hullG.addColorStop(0, '#0a1428');
    hullG.addColorStop(0.5, '#1a2a45');
    hullG.addColorStop(1, '#0a1428');
    cx.fillStyle = hullG;
    cx.beginPath();
    cx.moveTo(0, 0);
    cx.lineTo(24, 12); cx.lineTo(24, 20); cx.lineTo(10, 16);
    cx.lineTo(-10, 16); cx.lineTo(-24, 20); cx.lineTo(-24, 12);
    cx.closePath(); cx.fill();

    // hull surface panels (riveted look)
    // left panel
    cx.fillStyle = 'rgba(255,255,255,0.04)';
    cx.beginPath();
    cx.moveTo(-2, 2); cx.lineTo(-22, 14); cx.lineTo(-22, 20); cx.lineTo(-10, 16); cx.lineTo(-2, 14);
    cx.closePath(); cx.fill();
    // right panel
    cx.beginPath();
    cx.moveTo(2, 2); cx.lineTo(22, 14); cx.lineTo(22, 20); cx.lineTo(10, 16); cx.lineTo(2, 14);
    cx.closePath(); cx.fill();

    //  LAYER 2 – WINGS
    const wingG = cx.createLinearGradient(0, -10, 0, 20);
    wingG.addColorStop(0, '#1e3a5f');
    wingG.addColorStop(0.5, '#162d4a');
    wingG.addColorStop(1, '#0d1f33');
    cx.fillStyle = wingG;
    cx.beginPath();
    cx.moveTo(0, -10); cx.lineTo(28, 10); cx.lineTo(26, 16);
    cx.lineTo(8, 12); cx.lineTo(-8, 12); cx.lineTo(-26, 16);
    cx.lineTo(-28, 10); cx.closePath(); cx.fill();

    // wing accent edge (cyan trim line)
    cx.strokeStyle = '#38bdf8'; cx.lineWidth = 1.2;
    cx.beginPath();
    cx.moveTo(0, -10); cx.lineTo(28, 10); cx.lineTo(26, 16);
    cx.lineTo(8, 12); cx.lineTo(-8, 12); cx.lineTo(-26, 16);
    cx.lineTo(-28, 10); cx.closePath(); cx.stroke();

    // wing surface highlight (top surface lighter)
    cx.fillStyle = 'rgba(100,180,255,0.07)';
    cx.beginPath();
    cx.moveTo(0, -10); cx.lineTo(28, 10); cx.lineTo(8, 12); cx.lineTo(-8, 12); cx.lineTo(-28, 10);
    cx.closePath(); cx.fill();

    // wing panel seam lines
    cx.strokeStyle = 'rgba(56,189,248,0.35)'; cx.lineWidth = 0.8;
    // right wing seams
    cx.beginPath(); cx.moveTo(6, 10); cx.lineTo(25, 13); cx.stroke();
    cx.beginPath(); cx.moveTo(14, 11); cx.lineTo(26, 14); cx.stroke();
    // left wing seams
    cx.beginPath(); cx.moveTo(-6, 10); cx.lineTo(-25, 13); cx.stroke();
    cx.beginPath(); cx.moveTo(-14, 11); cx.lineTo(-26, 14); cx.stroke();

    // wing tip accent rectangles
    cx.fillStyle = '#0ea5e9';
    cx.fillRect(22, 14, 5, 3);
    cx.fillRect(-27, 14, 5, 3);
    // tip highlight
    cx.fillStyle = 'rgba(150,230,255,0.7)';
    cx.fillRect(22, 14, 5, 1);
    cx.fillRect(-27, 14, 5, 1);

    //  LAYER 3 – FUSELAGE / BODY CENTER
    const bodyG = cx.createLinearGradient(-12, -26, 12, 22);
    bodyG.addColorStop(0, '#dde8f0');
    bodyG.addColorStop(0.3, '#b0c8dc');
    bodyG.addColorStop(0.7, '#7a9ab8');
    bodyG.addColorStop(1, '#4a6a88');
    cx.fillStyle = bodyG;
    cx.beginPath();
    cx.moveTo(0, -26); cx.lineTo(8, -8); cx.lineTo(12, 18);
    cx.lineTo(6, 22); cx.lineTo(-6, 22); cx.lineTo(-12, 18);
    cx.lineTo(-8, -8); cx.closePath(); cx.fill();

    // body border
    cx.strokeStyle = '#0284c7'; cx.lineWidth = 1.2;
    cx.beginPath();
    cx.moveTo(0, -26); cx.lineTo(8, -8); cx.lineTo(12, 18);
    cx.lineTo(6, 22); cx.lineTo(-6, 22); cx.lineTo(-12, 18);
    cx.lineTo(-8, -8); cx.closePath(); cx.stroke();

    // body panel seam lines (horizontal ribs)
    cx.strokeStyle = 'rgba(2,132,199,0.4)'; cx.lineWidth = 0.7;
    cx.beginPath(); cx.moveTo(-5, -12); cx.lineTo(5, -12); cx.stroke();  // top rib
    cx.beginPath(); cx.moveTo(-7, -2); cx.lineTo(7, -2); cx.stroke();    // mid rib
    cx.beginPath(); cx.moveTo(-9, 8); cx.lineTo(9, 8); cx.stroke();      // lower rib
    cx.beginPath(); cx.moveTo(-10, 16); cx.lineTo(10, 16); cx.stroke();  // base rib

    // vertical spine seam
    cx.strokeStyle = 'rgba(2,132,199,0.25)'; cx.lineWidth = 0.6;
    cx.beginPath(); cx.moveTo(0, -24); cx.lineTo(0, 22); cx.stroke();

    // side panel insets
    cx.fillStyle = 'rgba(0,60,100,0.3)';
    cx.fillRect(-10, 0, 4, 8);
    cx.fillRect(6, 0, 4, 8);
    cx.strokeStyle = 'rgba(56,189,248,0.3)'; cx.lineWidth = 0.5;
    cx.strokeRect(-10, 0, 4, 8);
    cx.strokeRect(6, 0, 4, 8);

    // body surface sheen (left highlight)
    cx.fillStyle = 'rgba(255,255,255,0.12)';
    cx.beginPath();
    cx.moveTo(-1, -24); cx.lineTo(-7, -8); cx.lineTo(-10, 18); cx.lineTo(-4, 18); cx.lineTo(0, -24);
    cx.closePath(); cx.fill();

    //  LAYER 4 – COCKPIT GLASS
    // cockpit frame
    cx.fillStyle = '#0369a1';
    cx.beginPath();
    cx.moveTo(0, -13); cx.lineTo(8, 4); cx.lineTo(8, 14);
    cx.lineTo(-8, 14); cx.lineTo(-8, 4); cx.closePath(); cx.fill();

    // glass fill (multi-tone)
    const glassG = cx.createLinearGradient(-7, -13, 7, 14);
    glassG.addColorStop(0, '#67e8f9');
    glassG.addColorStop(0.4, '#0ea5e9');
    glassG.addColorStop(1, '#0c4a6e');
    cx.fillStyle = glassG;
    cx.beginPath();
    cx.moveTo(0, -12); cx.lineTo(7, 4); cx.lineTo(7, 13);
    cx.lineTo(-7, 13); cx.lineTo(-7, 4); cx.closePath(); cx.fill();

    // cockpit divider frame line
    cx.strokeStyle = '#0369a1'; cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(0, -12); cx.lineTo(0, 13); cx.stroke();

    // glass highlight streaks
    cx.fillStyle = 'rgba(255,255,255,0.55)';
    cx.beginPath();
    cx.moveTo(-5, -10); cx.lineTo(-3, -10); cx.lineTo(-5, 10); cx.lineTo(-6, 10);
    cx.closePath(); cx.fill();
    cx.fillStyle = 'rgba(255,255,255,0.2)';
    cx.beginPath();
    cx.moveTo(2, -10); cx.lineTo(4, -10); cx.lineTo(3, 5); cx.lineTo(1, 5);
    cx.closePath(); cx.fill();

    // HUD glow inside cockpit
    cx.fillStyle = 'rgba(0,200,255,0.18)';
    cx.fillRect(-6, 4, 12, 4);

    //  LAYER 5 – NOSE TIP
    cx.fillStyle = '#e2e8f0';
    cx.beginPath();
    cx.moveTo(0, -26); cx.lineTo(3, -16); cx.lineTo(-3, -16);
    cx.closePath(); cx.fill();
    cx.fillStyle = 'rgba(255,255,255,0.6)';
    cx.beginPath();
    cx.moveTo(0, -26); cx.lineTo(1.5, -20); cx.lineTo(0, -18);
    cx.closePath(); cx.fill();

    //  LAYER 6 – THRUSTERS
    // thruster pods
    cx.fillStyle = '#1e293b';
    cx.fillRect(-9, 21, 6, 6);
    cx.fillRect(3, 21, 6, 6);
    // pod highlight top edge
    cx.fillStyle = 'rgba(100,180,255,0.3)';
    cx.fillRect(-9, 21, 6, 1.5);
    cx.fillRect(3, 21, 6, 1.5);
    // pod border
    cx.strokeStyle = '#334155'; cx.lineWidth = 0.8;
    cx.strokeRect(-9, 21, 6, 6);
    cx.strokeRect(3, 21, 6, 6);
    // thruster nozzle inner glow (gradient fill, no blur)
    const nozzleG = cx.createRadialGradient(-6, 27, 0, -6, 27, 3);
    nozzleG.addColorStop(0, '#ffffff');
    nozzleG.addColorStop(0.4, '#00eeff');
    nozzleG.addColorStop(1, 'rgba(0,80,150,0.4)');
    cx.fillStyle = nozzleG;
    cx.beginPath(); cx.arc(-6, 27, 2.5, 0, Math.PI * 2); cx.fill();
    const nozzleG2 = cx.createRadialGradient(6, 27, 0, 6, 27, 3);
    nozzleG2.addColorStop(0, '#ffffff');
    nozzleG2.addColorStop(0.4, '#00eeff');
    nozzleG2.addColorStop(1, 'rgba(0,80,150,0.4)');
    cx.fillStyle = nozzleG2;
    cx.beginPath(); cx.arc(6, 27, 2.5, 0, Math.PI * 2); cx.fill();

    // side micro-boosters
    cx.fillStyle = '#0f172a';
    cx.fillRect(-13, 18, 3, 5);
    cx.fillRect(10, 18, 3, 5);
    cx.strokeStyle = '#38bdf8'; cx.lineWidth = 0.5;
    cx.strokeRect(-13, 18, 3, 5);
    cx.strokeRect(10, 18, 3, 5);

    _playerShipBaseSprite = c;
    return c;
}

// Player ship
function drawPlayer(alpha = 1, xOffset = 0, pos = null) {
    // A Showdown ship that has blown up is not drawn again (its explosion is drawn by DuelCinematics.ending)
    if (xOffset === 0 && !pos && window._runGameMode === 'showdown' && window._duelSession && window._duelSession.state === 'defeat_burst' && (window._duelSession.burstTotalTime || 0) > .06) return;
    const now = performance.now();
    // Great Sage: 1s untargetable phase-out after every real Annihilation
    // Sweep. The ship fades and sheds rising smoke wisps, like a vanishing
    // spell. Only the real ship (not Shift decoys/Shadow Twin ghosts) gets
    // this, same xOffset===0 && !pos gate as the gem-frame HUD below.
    const _stealthActive = window._greatSageStealthEnd && now < window._greatSageStealthEnd;
    if (_stealthActive && alpha === 1 && xOffset === 0 && !pos) {
        alpha *= 0.35;
        if (!player._greatSageSmokeLast || now - player._greatSageSmokeLast > 90) {
            player._greatSageSmokeLast = now;
            createParticles(player.x, player.y + player.height * 0.3, 2, 'rgba(148,163,184,0.5)', 3, 7);
        }
    }
    // Showdown duel mode recovery invulnerability blinking
    if (window._runGameMode === 'showdown' && window._duelSession && window._duelSession.recoveryRemaining > 0 && alpha === 1 && xOffset === 0 && !pos) {
        const _blink = Math.sin(now * 0.03) > 0;
        if (!_blink) alpha *= 0.25;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    if (pos) { ctx.translate(pos.x, pos.y); } else { ctx.translate(player.x + xOffset, player.y); }

    // Empower flash — plays right as the Remembrance Spirit's Blade Arc or
    // Phōtokrystos's boomerang launches, telegraphing "this is the player's
    // own summon attacking" even though the projectile spawns from the
    // spirit's orbit position, not the ship itself. Set by js/skills/skill-s-spirit.js at
    // each launch (_empowerFlashStart/_empowerFlashEnd). Colored to match
    // the Remembrance Spirit's own magenta/white palette (js/render/
    // skill-s-spirit.js) instead of a generic white/blue hit-flash, so it
    // reads as spirit power surging into the ship rather than damage taken.
    // No shadowBlur — plain gradient fills + stroked rings/spokes only.
    if (player._empowerFlashEnd && now < player._empowerFlashEnd) {
        const _fStart = player._empowerFlashStart || (player._empowerFlashEnd - 320);
        const _fDur = Math.max(1, player._empowerFlashEnd - _fStart);
        const _fT = Math.min(1, (now - _fStart) / _fDur); // 0 -> 1 over the whole burst

        // Outward shockwave ring — this is the "tỏa aura" (aura spreading
        // out) read: starts tight around the hull and expands past it,
        // fading as it grows.
        const _ringR = 14 + _fT * 50;
        const _ringA = Math.max(0, 1 - _fT) * 0.8;
        ctx.strokeStyle = `rgba(255,90,255,${_ringA})`;
        ctx.lineWidth = 2.5 * (1 - _fT * 0.6);
        ctx.beginPath(); ctx.arc(0, 0, _ringR, 0, Math.PI * 2); ctx.stroke();

        // 8 short spokes bursting outward, only visible in the first third —
        // the actual "burst" punch, gone before the ring finishes expanding.
        if (_fT < 0.4) {
            const _spokeA = (1 - _fT / 0.4) * 0.9;
            const _spokeLen = 10 + _fT * 30;
            ctx.strokeStyle = `rgba(255,180,255,${_spokeA})`;
            ctx.lineWidth = 2;
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
                ctx.lineTo(Math.cos(a) * (12 + _spokeLen), Math.sin(a) * (12 + _spokeLen));
                ctx.stroke();
            }
        }

        // Bright core flash — ease-out grow-in then fade, peaks around 25%.
        const _coreGrow = Math.min(1, _fT / 0.25);
        const _coreFade = _fT < 0.25 ? 1 : Math.max(0, 1 - (_fT - 0.25) / 0.75);
        const _coreR = 12 + _coreGrow * 34;
        const _coreG = ctx.createRadialGradient(0, 0, 0, 0, 0, _coreR);
        _coreG.addColorStop(0, `rgba(255,255,255,${0.9 * _coreFade})`);
        _coreG.addColorStop(0.35, `rgba(255,100,255,${0.65 * _coreFade})`);
        _coreG.addColorStop(1, 'rgba(200,0,255,0)');
        ctx.fillStyle = _coreG;
        ctx.beginPath(); ctx.arc(0, 0, _coreR, 0, Math.PI * 2); ctx.fill();
    }

    // Great Sage (stolen Tenacity Barrier): a slow-pulsing lavender ring
    // shows the banked Iron Body layer is armed, waiting to block the next
    // hit outright. Only the real ship gets it, same gate as the stealth
    // fade and gem-frame HUD above.
    if (window._greatSageIronBody && alpha === 1 && xOffset === 0 && !pos) {
        const _gsPulse = 0.5 + 0.5 * Math.sin(now / 260);
        ctx.save();
        ctx.strokeStyle = `rgba(196,181,253,${0.45 + _gsPulse * 0.35})`;
        ctx.lineWidth = 2.5;
        if (!_mobPerf) { ctx.shadowColor = '#c4b5fd'; ctx.shadowBlur = 12 + _gsPulse * 8; }
        ctx.beginPath(); ctx.arc(0, 0, player.width * 0.9 + _gsPulse * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    // Pulsing visibility beacon — ship outline strobes to stay visible in bullet hell
    const _pulseA = 0.45 + 0.55 * Math.abs(Math.sin(now / 520));
    const _blinkPhase = Math.abs(Math.sin(now / 380));
    const _beaconAlpha = ctx.globalAlpha;
    ctx.globalAlpha = _beaconAlpha * (0.35 + 0.65 * _pulseA);
    ctx.drawImage(_getPlayerBeaconGlowSprite(), -_PLAYER_BEACON_PAD_X, -_PLAYER_BEACON_PAD_Y);
    ctx.globalAlpha = _beaconAlpha;
    ctx.strokeStyle = `rgba(0, 210, 255, ${0.45 + 0.55 * _blinkPhase})`;
    ctx.lineWidth = 2.2;
    _tracePlayerBeacon(ctx);
    ctx.stroke();
    // Second outline pass at peak blink for extra pop
    if (_blinkPhase > 0.75) {
        ctx.strokeStyle = `rgba(180, 240, 255, ${(_blinkPhase - 0.75) * 1.8})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Hull/wings/body/cockpit/thrusters (static every frame) - baked sprite,
    // see _getPlayerShipBaseSprite above.
    const _shipBase = _getPlayerShipBaseSprite();
    ctx.drawImage(_shipBase, -_PLAYER_SHIP_PAD_X, -_PLAYER_SHIP_PAD_Y);

    //  LAYER 7 – ENGINE FLAMES (no blur)
    const flameT = now / 60;
    const flameH = 10 + Math.sin(flameT) * 6 + Math.sin(flameT * 2.3) * 3;

    // Her freeze stops the engines too. These are the brightest thing the ship
    // draws, near-white at the nozzle, and the overlay only takes the scene
    // down to 14 percent, so they went on burning through a stopped world
    // while the hull behind them had already gone dark.
    const _engineOut = !!window._kanadeCutscene;
    if (!_engineOut) { _drawPlayerFlame(-6, flameH, now); _drawPlayerFlame(6, flameH, now); }

    // Engine glow bloom (HIGH only)
    if (_gfxLevel < 1 && !_engineOut) {
        const eGlow = ctx.createRadialGradient(0, 29, 0, 0, 36, 18 + flameH);
        eGlow.addColorStop(0, `rgba(0,220,255,${0.20 + 0.08 * Math.sin(flameT * 2.1)})`);
        eGlow.addColorStop(0.5, 'rgba(0,100,200,0.08)');
        eGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = eGlow;
        ctx.fillRect(-18, 24, 36, flameH + 18);
    }

    // micro-booster flames
    const mfH = flameH * 0.5;
    if (!_engineOut) [-11.5, 11.5].forEach(cx => {
        const mfg = ctx.createLinearGradient(cx, 23, cx, 23 + mfH);
        mfg.addColorStop(0, 'rgba(200,240,255,0.7)');
        mfg.addColorStop(1, 'rgba(0,100,200,0)');
        ctx.fillStyle = mfg;
        ctx.beginPath();
        ctx.moveTo(cx - 1.5, 23); ctx.lineTo(cx, 23 + mfH); ctx.lineTo(cx + 1.5, 23);
        ctx.closePath(); ctx.fill();
    });

    // glory indicator
    if (gloryForJusticeActive && alpha === 1) {
        ctx.fillStyle = '#88ff44';
        ctx.strokeStyle = '#44cc00'; ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-5, -32); ctx.lineTo(5, -32); ctx.lineTo(0, -42);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // small dot in center
        ctx.fillStyle = 'white';
        ctx.beginPath(); ctx.arc(0, -36, 1.5, 0, Math.PI * 2); ctx.fill();
    }

    // Domain tint on player, gold/cobalt to match the Van Gogh domain palette
    const isShiftPlayerTint = skillShiftActive || (typeof window !== 'undefined' && window._runGameMode === 'showdown' && window._duelSession && window._duelSession.shiftActive);
    if (isShiftPlayerTint && alpha === 1) {
        ctx.fillStyle = 'rgba(60,120,255,0.28)';
        ctx.beginPath();
        ctx.moveTo(0, -28); ctx.lineTo(24, 12); ctx.lineTo(24, 20);
        ctx.lineTo(10, 16); ctx.lineTo(-10, 16); ctx.lineTo(-24, 20);
        ctx.lineTo(-24, 12); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,210,120,0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    // Accurate Parry buff glow
    if (alpha === 1 && accurateParryActive && performance.now() < accurateParryEndTime) {
        const parryRemain = (accurateParryEndTime - performance.now()) / 4000;
        const pp = 0.6 + 0.4 * Math.sin(now / 100);
        ctx.strokeStyle = `rgba(255,220,0,${pp * parryRemain})`;
        ctx.lineWidth = 2.5;
        if (!_mobPerf) ctx.shadowColor = '#ffdd00'; if (!_mobPerf) ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
    }

    // Hitbox dot, neon cyan chấm sáng tại tâm
    if (alpha === 1) {
        const hdPulse = 0.7 + 0.3 * Math.sin(now / 400);
        ctx.fillStyle = `rgba(0,255,255,${0.12 * hdPulse})`;
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(0,255,255,${0.9 * hdPulse})`;
        ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'white';
        ctx.beginPath(); ctx.arc(0, 0, 0.8, 0, Math.PI * 2); ctx.fill();
    }

    // Silence debuff icon, đè lên tàu khi bị câm lặng - Dargruel's root+
    // silence chain and Goliath's silence-only hits share the same
    // player._silenced flag, so player._rooted (only Dargruel's chain ever
    // sets it) picks which of the two generated icons reads as the source.
    if (alpha === 1 && typeof player !== 'undefined' && player._silenced) {
        const lNow = performance.now();
        const remaining = Math.max(0, (player._silenceEnd - lNow) / 1000);
        const fade = Math.min(1, remaining * 4);
        const _silenceImg = player._rooted ? _dargruelSilenceImg : _goliathSilenceImg;
        // Bigger than before (was 26) - the painterly artwork loses too much
        // fine detail shrunk down that far and read as a blurry smudge.
        const _sR = 34;

        ctx.save();
        if (_mobPerf) {
            // LOW: flat, static, no glow/pulse - cheap and still readable.
            ctx.globalAlpha = 0.95 * fade;
            if (_silenceImg.complete && _silenceImg.naturalWidth) {
                ctx.drawImage(_silenceImg, -_sR, -_sR, _sR * 2, _sR * 2);
            } else {
                ctx.strokeStyle = 'rgba(210,0,255,0.9)';
                ctx.lineWidth = 4;
                ctx.beginPath(); ctx.arc(0, 0, _sR * 0.7, 0, Math.PI * 2); ctx.stroke();
            }
        } else {
            // MED/FULL: flashing alpha + soft halo glow behind the icon.
            // FULL adds a slight breathing scale on top for more punch.
            const flash = 0.55 + 0.45 * Math.abs(Math.sin(lNow / 220));
            const scalePulse = _gfxLevel < 1 ? 1 + 0.06 * Math.sin(lNow / 260) : 1;
            const haloR = _sR * (1.25 + 0.1 * flash);

            const halo = ctx.createRadialGradient(0, 0, _sR * 0.3, 0, 0, haloR);
            halo.addColorStop(0, `rgba(220,120,255,${0.35 * flash})`);
            halo.addColorStop(1, 'rgba(220,120,255,0)');
            ctx.fillStyle = halo;
            ctx.beginPath(); ctx.arc(0, 0, haloR, 0, Math.PI * 2); ctx.fill();

            ctx.globalAlpha = fade * (0.75 + 0.25 * flash);
            ctx.shadowColor = '#e078ff';
            ctx.shadowBlur = (_gfxLevel < 1 ? 26 : 14) * flash;
            ctx.scale(scalePulse, scalePulse);
            if (_silenceImg.complete && _silenceImg.naturalWidth) {
                ctx.drawImage(_silenceImg, -_sR, -_sR, _sR * 2, _sR * 2);
            } else {
                ctx.strokeStyle = `rgba(210,0,255,${flash})`;
                ctx.lineWidth = 4;
                ctx.beginPath(); ctx.arc(0, 0, _sR * 0.7, 0, Math.PI * 2); ctx.stroke();
            }
        }
        ctx.restore();
    }

    // Great Sage sigil: gem-slot frame hovering above the ship, commissioned
    // gold-oval artwork (sigils/great-sage-gem-frame.png) instead of hand-drawn
    // shapes, with the 3 gem dots positioned to land exactly in its 3 holes
    // (measured off the source image, GREAT_SAGE_GEM_FRAME_HOLE_FRAC).
    // Empty slots are a dim outline; filled ones light up in the stolen
    // enemy's own gem colors (GREAT_SAGE_GEM_INFO, js/skills/sigil-great-sage.js). Gated on
    // xOffset===0 && !pos on top of the usual alpha===1 check so it draws
    // only on the real ship, not the Yog-Sothoth Shift teleport decoys
    // (drawSkillShiftEffects calls drawPlayer(1, leftX/rightX offset) for
    // those, which alpha===1 alone doesn't rule out).
    if (alpha === 1 && xOffset === 0 && !pos) window._greatSageFrameClearance = 0;
    if (alpha === 1 && xOffset === 0 && !pos && typeof _hasBuff === 'function' && _hasBuff('cuop_bao_tang')
        && _greatSageGemFrameImg.complete && _greatSageGemFrameImg.naturalWidth) {
        const gNow = performance.now();
        const gems = (typeof _greatSageGems !== 'undefined' ? _greatSageGems : []);
        const frameW = 132, frameH = frameW * (_greatSageGemFrameImg.naturalHeight / _greatSageGemFrameImg.naturalWidth);
        const slotOffsetX = frameW * GREAT_SAGE_GEM_FRAME_HOLE_FRAC.offsetX;
        const slotR = frameW * GREAT_SAGE_GEM_FRAME_HOLE_FRAC.r;
        const medY = -(player.height / 2 + frameH / 2 + 12);
        // Published so any other "hovering above the ship" HUD element (e.g.
        // Cancer's tide meter, js/render/sigil-cancer.js) can stack itself
        // above this frame instead of drawing on top of it when both sigils
        // are equipped at once.
        window._greatSageFrameClearance = frameH + 12;
        ctx.save();
        ctx.translate(0, medY);

        // Glow flickers softly on HIGH/MEDIUM graphics (a slow pulse plus an
        // occasional brief dim dip, like guttering torchlight) - off entirely
        // on LOW/mobile-perf, matching every other glow in this file.
        const _gsSprites = _getGreatSageFrameSprites(frameW, frameH);
        if (!_mobPerf && (window._gfxLevel || 0) < 2) {
            const flicker = 0.8 + 0.2 * Math.sin(gNow / 260) - (Math.sin(gNow / 970) > 0.96 ? 0.35 : 0);
            // Baked halo; the flicker only changes its opacity.
            const _gsAlpha = ctx.globalAlpha;
            ctx.globalAlpha = _gsAlpha * Math.max(0.3, flicker);
            ctx.drawImage(_gsSprites.glow, -frameW / 2 - GREAT_SAGE_FRAME_GLOW_PAD, -frameH / 2 - GREAT_SAGE_FRAME_GLOW_PAD);
            ctx.globalAlpha = _gsAlpha;
        }
        ctx.drawImage(_gsSprites.frame, -frameW / 2, -frameH / 2, frameW, frameH);

        for (let i = 0; i < 3; i++) {
            const sx = (i - 1) * slotOffsetX;
            const filled = gems[i];
            const info = filled && typeof GREAT_SAGE_GEM_INFO !== 'undefined' ? GREAT_SAGE_GEM_INFO[filled] : null;
            if (info) {
                const pulse = 0.7 + 0.3 * Math.sin(gNow / 260 + i);
                const gGrad = ctx.createRadialGradient(sx - slotR * 0.3, -slotR * 0.3, 0, sx, 0, slotR * 1.3);
                gGrad.addColorStop(0, info.light); gGrad.addColorStop(0.55, info.mid); gGrad.addColorStop(1, info.dark);
                if (!_mobPerf) { ctx.shadowColor = info.mid; ctx.shadowBlur = 8 * pulse; }
                ctx.fillStyle = gGrad;
                ctx.beginPath(); ctx.arc(sx, 0, slotR * 0.82, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0;
                ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.stroke();
            }
        }
        ctx.restore();
    }

    // Blood Arrow (Libra): stack icon hovering above the ship, same
    // placement formula as Great Sage's gem frame above (mutually exclusive
    // sigils, so the two never actually compete for the same spot). Roman
    // numeral badge sits in the bottom-right quadrant of the icon circle
    // (the 270deg-360deg arc on the standard trig circle), matching a
    // typical item-stack-count badge instead of a plain floating number.
    if (alpha === 1 && xOffset === 0 && !pos && (window._bloodArrowStacks || 0) > 0) {
        const baNow = performance.now();
        const baR = 22;
        const baY = -(player.height / 2 + baR + 12);
        const baPulse = 0.7 + 0.3 * Math.sin(baNow / 260);

        ctx.save();
        ctx.translate(0, baY);

        if (!_mobPerf) { ctx.shadowColor = '#c80000'; ctx.shadowBlur = 10 * baPulse; }
        if (_bloodArrowIconImg.complete && _bloodArrowIconImg.naturalWidth) {
            ctx.drawImage(_bloodArrowIconImg, -baR, -baR, baR * 2, baR * 2);
        } else {
            // Placeholder until the commissioned icon lands: a plain
            // arrow-in-a-circle badge in the same red the real one will use.
            ctx.fillStyle = 'rgba(30,0,0,0.75)';
            ctx.beginPath(); ctx.arc(0, 0, baR, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = `rgba(200,0,0,${0.7 + 0.3 * baPulse})`;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, baR, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#ff3030'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, baR * 0.55); ctx.lineTo(0, -baR * 0.55);
            ctx.moveTo(0, -baR * 0.55); ctx.lineTo(-baR * 0.3, -baR * 0.15);
            ctx.moveTo(0, -baR * 0.55); ctx.lineTo(baR * 0.3, -baR * 0.15);
            ctx.stroke();
        }
        ctx.shadowBlur = 0;

        // Roman numeral badge, bottom-right quadrant of the icon
        const badgeX = baR * 0.72, badgeY = baR * 0.72;
        const roman = _toRomanNumeral(window._bloodArrowStacks);
        ctx.font = `bold ${roman.length > 2 ? 9 : 11}px "Courier New", monospace`;
        const badgeW = ctx.measureText(roman).width + 8, badgeH = 13;
        ctx.fillStyle = 'rgba(20,0,0,0.9)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 4); ctx.fill(); }
        else ctx.fillRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 4); ctx.stroke(); }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(roman, badgeX, badgeY + 1);
        ctx.restore();
    }

    // Null Slash slow, purple ring + falling particles
    if (alpha === 1 && typeof player !== 'undefined' && player._nullSlashSlowed) {
        const nsNow = performance.now();
        const nsRemaining = Math.max(0, (player._nullSlashSlowEnd - nsNow) / 1000);
        if (nsRemaining <= 0) {
            player._nullSlashSlowed = false;
            player._nsSlowParticles = [];
        } else {
            const nsFade = Math.min(1, nsRemaining * 3);
            const nsPulse = 0.6 + 0.4 * Math.sin(nsNow / 90);
            const _pDt = player._nsSlowLastDraw ? Math.min(50, nsNow - player._nsSlowLastDraw) : 16;
            player._nsSlowLastDraw = nsNow;

            ctx.save();

            // Spawn falling particles every ~70ms
            if (!player._nsSlowParticles) player._nsSlowParticles = [];
            if ((player._nsSlowLastSpawn || 0) + 70 < nsNow) {
                player._nsSlowLastSpawn = nsNow;
                for (let _pi = 0; _pi < 2; _pi++) {
                    const _a = Math.random() * Math.PI * 2;
                    const _r = 26 + Math.random() * 18;
                    player._nsSlowParticles.push({
                        x: Math.cos(_a) * _r, y: Math.sin(_a) * _r,
                        vx: (Math.random() - 0.5) * 0.5,
                        vy: 0.6 + Math.random() * 1.1,
                        life: 500 + Math.random() * 500, maxLife: 1000,
                        sz: 1.5 + Math.random() * 2,
                    });
                }
            }

            // Update + draw particles
            if (!_mobPerf) { ctx.shadowColor = '#8800ff'; ctx.shadowBlur = 7; }
            player._nsSlowParticles = player._nsSlowParticles.filter(p => {
                p.life -= _pDt;
                if (p.life <= 0) return false;
                p.x += p.vx * (_pDt / 16);
                p.y += p.vy * (_pDt / 16);
                ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * nsFade;
                ctx.fillStyle = '#cc44ff';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.sz, 0, Math.PI * 2);
                ctx.fill();
                return true;
            });
            ctx.shadowBlur = 0;

            ctx.globalAlpha = nsFade;

            // Outer glow ring
            if (!_mobPerf) { ctx.shadowColor = '#aa00ff'; ctx.shadowBlur = 22; }
            ctx.strokeStyle = `rgba(140,40,255,${0.38 * nsPulse})`;
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.arc(0, 0, 47, 0, Math.PI * 2);
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Inner dashed ring
            ctx.strokeStyle = `rgba(190,80,255,${nsPulse})`;
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 5]);
            ctx.lineDashOffset = -(nsNow / 80) % 13;
            ctx.beginPath();
            ctx.arc(0, 0, 38, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]); ctx.lineDashOffset = 0;

            // ▼ slow icon
            ctx.fillStyle = `rgba(200,100,255,${0.9 * nsPulse})`;
            ctx.beginPath();
            ctx.moveTo(0, -8); ctx.lineTo(6, -2); ctx.lineTo(3, -2);
            ctx.lineTo(3, 6); ctx.lineTo(-3, 6); ctx.lineTo(-3, -2);
            ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill();

            ctx.restore();
        }
    }

    ctx.restore();
}

// Great Sage ready aura: once a stolen gem is banked, a red-gold glow blooms
// around the ship itself with a ring of small auspicious-cloud swirls
// orbiting it - Tề Thiên Đại Thánh's own motif, echoing the gem frame's
// gold/red palette but on the ship, not just the HUD above it. Same
// structure as Cancer's _drawCancerReadyAura (js/render/sigil-cancer.js);
// base bloom + ring are cheap enough for every tier, the orbiting cloud
// swirls are FULL/MED only.
function _drawGreatSageReadyAura() {
    if (typeof _greatSageGems === 'undefined' || _greatSageGems.length === 0) return;
    const now = performance.now();
    const pulse = 0.5 + 0.5 * Math.sin(now / 260);
    const ringR = player.width * 1.35;

    ctx.save();
    ctx.translate(player.x, player.y);

    const glowR = ringR * 1.4;
    const glow = ctx.createRadialGradient(0, 0, player.width * 0.2, 0, 0, glowR);
    glow.addColorStop(0, `rgba(255,225,150,${0.32 + 0.16 * pulse})`);
    glow.addColorStop(0.5, `rgba(255,90,30,${0.20 + 0.14 * pulse})`);
    glow.addColorStop(1, 'rgba(150,10,10,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, glowR, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = `rgba(255,210,60,${0.55 + 0.30 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();

    if (_gfxLevel < 2 && !_mobPerf) {
        const cloudCount = 8;
        const rot = -now / 2200; // spins the opposite way from Cancer's waves
        ctx.fillStyle = `rgba(255,235,180,${0.65 + 0.3 * pulse})`;
        ctx.strokeStyle = `rgba(255,235,180,${0.75 + 0.25 * pulse})`;
        ctx.lineWidth = 1.5;
        ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 6;
        for (let i = 0; i < cloudCount; i++) {
            const a = (i / cloudCount) * Math.PI * 2 + rot;
            const cx = Math.cos(a) * ringR, cy = Math.sin(a) * ringR;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(a + Math.PI / 2);
            // small auspicious-cloud swirl: two overlapping puffs + a tail
            ctx.beginPath(); ctx.arc(-1.5, 0, 2.4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(2, -0.5, 1.6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-3.5, 1.5);
            ctx.quadraticCurveTo(0, 3.5, 3.5, 1.2);
            ctx.stroke();
            ctx.restore();
        }
        ctx.shadowBlur = 0;
    }
    ctx.restore();
}

// One-time flash the instant a stolen gem actually lands (see
// _grantGreatSageGem, js/skills/sigil-great-sage.js) - a bright core flash
// plus an expanding gold shockwave ring centered on the ship, separate from
// the standing ready aura above so the moment of gaining a gem reads as its
// own event, not just the aura quietly turning on.
function _drawGreatSageGemGrantBurst() {
    const t0 = window._greatSageGemGrantFlash;
    if (!t0) return;
    const now = performance.now();
    const age = now - t0;
    const dur = 700;
    if (age < 0 || age > dur) return;
    const p = age / dur;
    const fade = 1 - p;

    ctx.save();
    ctx.translate(player.x, player.y);

    const flashR = player.width * (0.6 + p * 1.8);
    const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, flashR);
    flash.addColorStop(0, `rgba(255,255,220,${fade * 0.8})`);
    flash.addColorStop(0.5, `rgba(255,190,60,${fade * 0.5})`);
    flash.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = flash;
    ctx.beginPath(); ctx.arc(0, 0, flashR, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = `rgba(255,220,120,${fade})`;
    ctx.lineWidth = 3 * fade;
    ctx.beginPath(); ctx.arc(0, 0, player.width * (0.8 + p * 2.2), 0, Math.PI * 2); ctx.stroke();

    ctx.restore();
}

// Star orbs for the Overload Laser charge-up: gathering stars that drift
// in, then get pulled toward the player as the charge builds. One orb per
// activation is the "Tinh Vương" rainbow star (cycles through all 7 hues)
// — the rest are single-hue. Respawned once per charge activation, keyed
// off chargeStartTime so a fresh charge never inherits stragglers from a
// previous (possibly cancelled) one.
let _laserChargeStars = [];
let _laserChargeStarsSpawnedAt = 0;

// Pre-baked white glow sprite, reused via drawImage for every star instead
// of a per-star ctx.shadowBlur fill. shadowBlur cost scales with blur
// radius² per call and is one of the most expensive Canvas2D ops on mobile
// — baking it once into a bitmap and blitting it is nearly free by
// comparison, however many stars are on screen at once.
let _starGlowSprite = null;
function _getStarGlowSprite() {
    if (_starGlowSprite) return _starGlowSprite;
    const d = 48;
    const c = document.createElement('canvas');
    c.width = c.height = d;
    const cx = c.getContext('2d');
    const g = cx.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    g.addColorStop(0,   'rgba(255,255,255,0.9)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    g.addColorStop(1,   'rgba(255,255,255,0)');
    cx.fillStyle = g;
    cx.beginPath(); cx.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2); cx.fill();
    _starGlowSprite = c;
    return c;
}

function _drawSparkleStar(x, y, size, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    const glow = _getStarGlowSprite();
    const gd = size * 7;
    ctx.drawImage(glow, -gd / 2, -gd / 2, gd, gd);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size * 2.2);
    ctx.quadraticCurveTo(size * 0.4, -size * 0.4, size * 2.2, 0);
    ctx.quadraticCurveTo(size * 0.4, size * 0.4, 0, size * 2.2);
    ctx.quadraticCurveTo(-size * 0.4, size * 0.4, -size * 2.2, 0);
    ctx.quadraticCurveTo(-size * 0.4, -size * 0.4, 0, -size * 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawChargeEffect() {
    const now = performance.now();
    let chargeDuration = now - chargeStartTime;
    // Clamped at 0 too: chargeStartTime can read fractionally ahead of this
    // frame's own performance.now() (set from a keydown event or the debug
    // autoplay tick, both their own separate performance.now() reads), which
    // made chargeDuration briefly negative and fed ctx.arc() a negative radius.
    let chargeRatio = Math.max(0, Math.min(chargeDuration / overloadChargeTime, 1));
    let radius = player.width / 2 + chargeRatio * player.width * 2;
    const _gfx = window._gfxLevel || 0;

    // Spawn stars fresh exactly once per charge activation. Counts are
    // higher than before — switching to a pre-baked glow sprite (see
    // _getStarGlowSprite) instead of per-star ctx.shadowBlur removed the
    // single most expensive part of drawing each star, so more of them can
    // be on screen for the same cost as fewer used to be.
    if (_laserChargeStarsSpawnedAt !== chargeStartTime) {
        _laserChargeStarsSpawnedAt = chargeStartTime;
        _laserChargeStars.length = 0;
        const starCount = _gfx < 1 ? 26 : _gfx < 2 ? 14 : 6;
        for (let i = 0; i < starCount; i++) {
            _laserChargeStars.push({
                angle: Math.random() * Math.PI * 2,
                dist: 140 + Math.random() * 260,
                delay: Math.random() * 500,
                hue: Math.random() * 360,
                isSovereign: i === 0,
                px: 0, py: 0, hasPrev: false, // previous position, for the trail streak
            });
        }
    }

    // Constellation lines: connect each star to its single nearest
    // neighbor only (one stroke per star, not one per pair) so the cluster
    // reads as a loose star-chart instead of a plain scatter. The nearest-
    // neighbor search itself is a cheap all-pairs distance comparison —
    // negligible at these star counts (≤26) since it's plain arithmetic,
    // not draw calls; the draw cost stays at one line per star either way.
    const drawLines = _gfx < 2 && _laserChargeStars.length > 1;
    if (drawLines) {
        ctx.save();
        ctx.strokeStyle = 'rgba(160,220,255,0.12)';
        ctx.lineWidth = 1;
        for (let i = 0; i < _laserChargeStars.length; i++) {
            const a = _laserChargeStars[i];
            let best = -1, bestD = Infinity;
            for (let j = 0; j < _laserChargeStars.length; j++) {
                if (i === j) continue;
                const b = _laserChargeStars[j];
                const dd = (a.angle - b.angle) * (a.angle - b.angle) * 10000 + (a.dist - b.dist) * (a.dist - b.dist);
                if (dd < bestD) { bestD = dd; best = j; }
            }
            if (best < 0) continue;
            const b = _laserChargeStars[best];
            const ax = player.x + Math.cos(a.angle) * a.dist, ay = player.y + Math.sin(a.angle) * a.dist;
            const bx = player.x + Math.cos(b.angle) * b.dist, by = player.y + Math.sin(b.angle) * b.dist;
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        }
        ctx.restore();
    }

    // Update + draw the gathering stars, pulling in once each one's delay
    // has passed (the "delay 1 chút rồi mới bị hút lại" beat), each
    // trailing a short fading streak from its previous frame's position.
    for (let i = _laserChargeStars.length - 1; i >= 0; i--) {
        const st = _laserChargeStars[i];
        if (chargeDuration > st.delay) {
            st.dist -= 2 + chargeRatio * 7;
        }
        if (st.dist < 6) { _laserChargeStars.splice(i, 1); continue; }
        const sx = player.x + Math.cos(st.angle) * st.dist;
        const sy = player.y + Math.sin(st.angle) * st.dist;
        const twinkle = 0.55 + 0.45 * Math.sin(now / 140 + i * 1.7);

        if (st.hasPrev) {
            ctx.save();
            ctx.strokeStyle = st.isSovereign ? 'rgba(255,255,255,0.35)' : `hsla(${st.hue},75%,72%,0.25)`;
            ctx.lineWidth = st.isSovereign ? 2 : 1;
            ctx.beginPath(); ctx.moveTo(st.px, st.py); ctx.lineTo(sx, sy); ctx.stroke();
            ctx.restore();
        }
        st.px = sx; st.py = sy; st.hasPrev = true;

        if (st.isSovereign) {
            const hue = (now / 5) % 360;
            _drawSparkleStar(sx, sy, 6.5, `hsl(${hue},100%,65%)`, twinkle);
        } else {
            _drawSparkleStar(sx, sy, 3, `hsl(${st.hue},75%,72%)`, twinkle * 0.8);
        }

        // Lightning arcs from the closest few gathering stars straight to
        // the player — cheap (reuses the existing jagged-bolt helpers from
        // fx.js) but reads as raw power arcing in, which the smooth star
        // motion alone didn't sell.
        if (_gfx < 2 && st.dist < 200 && Math.random() < 0.12 * chargeRatio) {
            ctx.save();
            ctx.globalAlpha = 0.5 + Math.random() * 0.3;
            ctx.strokeStyle = st.isSovereign ? 'rgba(255,255,255,0.9)' : `hsla(${st.hue},90%,80%,0.8)`;
            ctx.lineWidth = st.isSovereign ? 2 : 1;
            if (typeof _genBoltPoints === 'function' && typeof _strokeBoltPath === 'function') {
                _strokeBoltPath(ctx, _genBoltPoints(sx, sy, player.x, player.y, 5, 14));
            } else {
                ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(player.x, player.y); ctx.stroke();
            }
            ctx.restore();
        }
    }

    // Energy column preview — a thin vertical beam builds up at the
    // player's position as charge nears completion, foreshadowing the
    // laser about to fire instead of the charge and the shot feeling like
    // two disconnected effects.
    if (chargeRatio > 0.5) {
        const colT = (chargeRatio - 0.5) / 0.5;
        ctx.save();
        const colW = 6 + colT * 26;
        const colGrad = ctx.createLinearGradient(player.x - colW / 2, 0, player.x + colW / 2, 0);
        colGrad.addColorStop(0, 'rgba(0,255,255,0)');
        colGrad.addColorStop(0.5, `rgba(255,255,255,${colT * 0.5})`);
        colGrad.addColorStop(1, 'rgba(0,255,255,0)');
        ctx.fillStyle = colGrad;
        if (!_mobPerf) { ctx.shadowColor = 'cyan'; ctx.shadowBlur = 20 * colT; }
        ctx.fillRect(player.x - colW / 2, 0, colW, player.y);
        ctx.restore();
    }

    let r = 0, g = 255, b = 255;
    if (chargeDuration > maxChargeTime) {
        let over = (chargeDuration - maxChargeTime) / (overloadChargeTime - maxChargeTime);
        r = Math.floor(255 * over);
        g = 255 - Math.floor(200 * over);
        b = Math.floor(255 * (1 - over * 0.8));
    }
    const color = `rgba(${r},${g},${b},0.85)`;

    // screen shake, chỉ giật nhẹ lúc title flash, không giật liên tục
    if (chargeDuration < 250) {
        _setShake(5, 80);
    }

    // TINH VƯƠNG TITLE, flash ở đầu charge
    {
        const titleDur = 1400;
        const textT = chargeDuration < titleDur
            ? Math.min(chargeDuration / 120, 1) * Math.max(0, 1 - (chargeDuration - 120) / (titleDur - 120))
            : 0;
        if (textT > 0.02) {
            if (chargeDuration < 200) _setShake(6, 120);
            ctx.save();
            ctx.globalAlpha = textT * 0.32;
            ctx.font = 'bold 110px serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ff4400';
            if (!_mobPerf) ctx.shadowColor = '#ff2200'; if (!_mobPerf) ctx.shadowBlur = 50;
            ctx.fillText('星王滅世爆發', player.x, player.y - 85);

            ctx.globalAlpha = textT * 0.95;
            ctx.font = 'bold 30px "Arial Black", sans-serif';
            ctx.fillStyle = '#ffdd00';
            if (!_mobPerf) ctx.shadowColor = '#ff8800'; if (!_mobPerf) ctx.shadowBlur = 28;
            ctx.fillText('STAR SOVEREIGN', player.x, player.y - 128);

            ctx.font = 'italic 13px monospace';
            ctx.fillStyle = '#ffcc44';
            if (!_mobPerf) ctx.shadowBlur = 10;
            ctx.fillText('— Tinh Vương: Bộc Viêm Bá —', player.x, player.y - 104);
            ctx.restore();
        }
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    // ENERGY VORTEX, xoáy vào player khi đang tụ
    const spiralCount = 5;
    for (let i = 0; i < spiralCount; i++) {
        const spinDir = i % 2 === 0 ? 1 : -1;
        const spinOffset = now / (500 + i * 80) * spinDir;
        const streamLen = 80 + chargeRatio * 140;
        ctx.beginPath();
        const steps = 20;
        for (let s = steps; s >= 0; s--) {
            const t = s / steps;
            const dist = t * streamLen;
            const angle = (i / spiralCount) * Math.PI * 2 + spinOffset + t * 2.2 * spinDir;
            const px2 = Math.cos(angle) * dist;
            const py2 = Math.sin(angle) * dist;
            s === steps ? ctx.moveTo(px2, py2) : ctx.lineTo(px2, py2);
        }
        const streamA = (0.25 + chargeRatio * 0.5) * (0.5 + 0.5 * Math.sin(now / 180 + i));
        ctx.strokeStyle = `rgba(${r},${Math.min(g + 40, 255)},${b},${streamA})`;
        ctx.lineWidth = 0.8 + chargeRatio;
        ctx.stroke();
    }

    // SHOCKWAVE RINGS lan ra
    for (let w = 0; w < 3; w++) {
        const phase = ((now / (600 - chargeRatio * 200) + w / 3) % 1);
        const wR = 20 + phase * radius * 2.2;
        const wA = (1 - phase) * 0.4 * chargeRatio;
        ctx.strokeStyle = `rgba(${r},${g},${b},${wA})`;
        ctx.lineWidth = 2 * (1 - phase);
        ctx.beginPath(); ctx.arc(0, 0, wR, 0, Math.PI * 2); ctx.stroke();
    }

    // OUTER BLOOM
    ctx.strokeStyle = `rgba(${r},${g},${b},0.25)`;
    ctx.lineWidth = 10 + 8 * chargeRatio;
    if (!_mobPerf || _gfxLevel === 0) ctx.shadowColor = color;
    if (!_mobPerf || _gfxLevel === 0) ctx.shadowBlur = 25;
    ctx.beginPath(); ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2); ctx.stroke();

    // MAIN RING
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 + 4 * chargeRatio;
    if (!_mobPerf || _gfxLevel === 0) ctx.shadowBlur = 15;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();

    // ROTATING TICK MARKS
    const ticks = 8;
    ctx.strokeStyle = `rgba(${r},${g},${b},0.6)`;
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = 0;
    ctx.rotate(now / 400);
    for (let i = 0; i < ticks; i++) {
        const a = (i / ticks) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (radius - 4), Math.sin(a) * (radius - 4));
        ctx.lineTo(Math.cos(a) * (radius + 5), Math.sin(a) * (radius + 5));
        ctx.stroke();
    }
    ctx.restore();
}

// Charge meter bar
function drawChargeMeter() {
    if (!charging) return;
    const chargeDuration = performance.now() - chargeStartTime;
    const chargeRatio = Math.min(chargeDuration / overloadChargeTime, 1);
    const barWidth = 62, barHeight = 9;
    const barX = player.x - barWidth / 2, barY = player.y + player.height / 2 + 10;

    // back
    ctx.fillStyle = '#222'; ctx.fillRect(barX - 1, barY - 1, barWidth + 2, barHeight + 2);
    ctx.fillStyle = '#444'; ctx.fillRect(barX, barY, barWidth, barHeight);

    const grad = ctx.createLinearGradient(barX, barY, barX + barWidth, barY);
    grad.addColorStop(0, "cyan");
    grad.addColorStop(0.7, "lime");
    grad.addColorStop(1, "red");
    ctx.fillStyle = grad;
    ctx.fillRect(barX, barY, barWidth * chargeRatio, barHeight);

    // segmentation lines
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(barX + barWidth * i / 4, barY);
        ctx.lineTo(barX + barWidth * i / 4, barY + barHeight);
        ctx.stroke();
    }
    ctx.strokeStyle = 'white'; ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barWidth, barHeight);
}

// Wavy-edged beam path (flame-like organic silhouette instead of a plain
// rectangle) — same left/right offset function reused at several widths to
// build the layered beam below.
function _laserBeamPath(cx, cw, topY, botY, waveAmp, phase) {
    const segs = 18;
    const freq = 0.012;
    ctx.beginPath();
    for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const y = topY + (botY - topY) * t;
        const wob = Math.sin(y * freq + phase) * waveAmp;
        const x = cx - cw / 2 + wob;
        s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let s = segs; s >= 0; s--) {
        const t = s / segs;
        const y = topY + (botY - topY) * t;
        const wob = Math.sin(y * freq + phase + 1.7) * waveAmp;
        const x = cx + cw / 2 + wob;
        ctx.lineTo(x, y);
    }
    ctx.closePath();
}

// Overload laser
function drawLaser() {
    const now = performance.now();
    const laserBeamWidth = 100;
    const _gfx = window._gfxLevel || 0;
    const allLasers = [{ xOffset: 0 }, ...playerClones];
    allLasers.forEach(clone => {
        const laserX = player.x + clone.xOffset;
        ctx.save();

        const wobble = Math.sin(now / 28 + clone.xOffset / 50) * 9;
        const cw = laserBeamWidth + wobble;
        const cx = laserX;
        const wavePhase = now / 220 + clone.xOffset;
        // Uriel's death barrier stops the beam like a wall instead of it
        // just rendering straight through while damage alone is occluded.
        const topY = (typeof _urielBarrierClipTopY === 'function') ? _urielBarrierClipTopY(laserX, player.y) : 0;

        // outer glow — wide, soft, wavy
        _laserBeamPath(cx, cw + 40, topY, player.y, 14, wavePhase);
        const glow = ctx.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
        glow.addColorStop(0, "rgba(0,255,255,0)");
        glow.addColorStop(0.5, "rgba(0,200,255,0.2)");
        glow.addColorStop(1, "rgba(0,255,255,0)");
        ctx.fillStyle = glow;
        ctx.fill();

        // violet mid layer — extra ring so the beam has a visible step in
        // tone instead of one smooth gradient (same trick used on Skill F).
        _laserBeamPath(cx, cw * 0.8, topY, player.y, 11, wavePhase + 0.6);
        ctx.fillStyle = 'rgba(130,90,255,0.28)';
        if (!_mobPerf || _gfxLevel === 0) { ctx.shadowColor = '#8a5aff'; ctx.shadowBlur = 20; }
        ctx.fill();
        ctx.shadowBlur = 0;

        // main beam — gradient alpha jitters a little every frame instead of
        // holding one static value, so the cross-section doesn't read as a
        // fixed, painted-on gloss highlight (the biggest source of the
        // "plastic tube" look).
        _laserBeamPath(cx, cw, topY, player.y, 8, wavePhase);
        const _flicker = 0.85 + Math.random() * 0.15;
        let grad = ctx.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
        grad.addColorStop(0, "rgba(0,255,255,0)");
        grad.addColorStop(0.1, `rgba(0,220,255,${0.55 * _flicker})`);
        grad.addColorStop(0.5, `rgba(255,255,255,${0.95 * _flicker})`);
        grad.addColorStop(0.9, `rgba(0,220,255,${0.55 * _flicker})`);
        grad.addColorStop(1, "rgba(0,255,255,0)");
        ctx.fillStyle = grad;
        if (!_mobPerf || _gfxLevel === 0) ctx.shadowColor = 'cyan';
        if (!_mobPerf || _gfxLevel === 0) ctx.shadowBlur = 35;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(180,255,255,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();

        // core streak — jitters in width/position/alpha every frame instead
        // of sitting as one static straight bar (previously the single
        // biggest "specular highlight on a plastic rod" cue). Reads as
        // unstable plasma instead of a solid painted line.
        {
            const jx = laserX + (Math.random() - 0.5) * 6;
            const jw = 5 + Math.random() * 6;
            ctx.fillStyle = `rgba(255,255,255,${0.45 + Math.random() * 0.3})`;
            if (!_mobPerf || _gfxLevel === 0) ctx.shadowBlur = 15;
            ctx.fillRect(jx - jw / 2, topY, jw, player.y - topY);
            ctx.shadowBlur = 0;
        }

        // crackle lines — a few short jagged streaks flickering across the
        // beam width at random heights and lifetimes, breaking up the
        // smooth tube silhouette with visible energy instability.
        if (_gfx < 2) {
            const crackleCount = _gfx < 1 ? 3 : 1;
            ctx.strokeStyle = 'rgba(220,255,255,0.55)';
            ctx.lineWidth = 1;
            for (let i = 0; i < crackleCount; i++) {
                if (Math.random() < 0.35) continue; // flicker: not every frame
                const cy2 = topY + Math.random() * (player.y - topY);
                const half = cw / 2;
                ctx.beginPath();
                ctx.moveTo(cx - half + Math.random() * 4, cy2);
                ctx.lineTo(cx + (Math.random() - 0.5) * cw * 0.6, cy2 + (Math.random() - 0.5) * 14);
                ctx.lineTo(cx + half - Math.random() * 4, cy2 + (Math.random() - 0.5) * 10);
                ctx.stroke();
            }
        }

        // traveling energy pulses — bright bands flowing from the player up
        // the beam, synced to the actual damage-tick cadence (laserTickInterval)
        // so each visible pulse lines up with one real damage tick.
        {
            const pulseCount = _gfx < 1 ? 3 : _gfx < 2 ? 2 : 1;
            for (let i = 0; i < pulseCount; i++) {
                const cyclePos = (((now - laserStartTime) + i * laserTickInterval / pulseCount) % laserTickInterval) / laserTickInterval;
                const py = player.y - (player.y - topY) * cyclePos;
                const pulseA = Math.sin(cyclePos * Math.PI) * 0.5;
                ctx.fillStyle = `rgba(255,255,255,${pulseA})`;
                if (!_mobPerf) { ctx.shadowColor = 'white'; ctx.shadowBlur = 18; }
                ctx.fillRect(cx - cw / 2 - 6, py - 6, cw + 12, 12);
                ctx.shadowBlur = 0;
            }
        }

        // Impact flash where the beam is actually stopped by the barrier.
        if (topY > 0) {
            const impactPulse = 0.6 + 0.4 * Math.sin(now / 90);
            const ig = ctx.createRadialGradient(cx, topY, 0, cx, topY, cw * 0.7);
            ig.addColorStop(0, `rgba(255,255,255,${0.85 * impactPulse})`);
            ig.addColorStop(0.5, `rgba(150,220,255,${0.4 * impactPulse})`);
            ig.addColorStop(1, 'rgba(150,220,255,0)');
            ctx.fillStyle = ig;
            ctx.beginPath(); ctx.arc(cx, topY, cw * 0.7, 0, Math.PI * 2); ctx.fill();
        }

        ctx.restore();

        // particles
        if (Math.random() < 0.55) {
            const _lp = _acquireParticle();
            _lp.x = laserX + (Math.random() - 0.5) * cw; _lp.y = player.y;
            _lp.vx = (Math.random() - 0.5) * 5; _lp.vy = -Math.random() * 12 - 6;
            _lp.lifetime = 280; _lp.maxLifetime = 280;
            _lp.size = Math.random() * 3.5 + 1;
            _lp.color = `rgba(${Math.floor(150 + Math.random() * 105)},255,255,0.8)`;
            particles.push(_lp);
        }
    });

    // PULL VISUALIZATION — faint curved streaks drawn from nearby enemies
    // toward the beam, making the laser's existing enemy-pull mechanic
    // actually visible instead of an invisible gameplay-only force.
    if (_gfx < 2 && typeof enemies !== 'undefined') {
        const pullRange = 260;
        ctx.save();
        for (const enemy of enemies) {
            const dx = player.x - enemy.x;
            if (Math.abs(dx) > pullRange) continue;
            const dy = enemy.y - Math.min(enemy.y, player.y);
            const dist = Math.hypot(dx, dy);
            if (dist > pullRange || dist < 4) continue;
            const midX = enemy.x + dx * 0.5 + Math.sin(now / 160 + enemy.x) * 12;
            const midY = enemy.y + dy * 0.5;
            const a = (1 - dist / pullRange) * 0.35;
            ctx.strokeStyle = `rgba(120,220,255,${a})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(enemy.x, enemy.y);
            ctx.quadraticCurveTo(midX, midY, player.x, enemy.y);
            ctx.stroke();
        }
        ctx.restore();
    }

    // EXECUTION TITLE, chỉ hiện 1 giây đầu rồi tắt
    {
        const laserElapsed = now - laserStartTime;
        const fadeIn = Math.min(laserElapsed / 150, 1);
        const fadeOut = Math.max(0, 1 - (laserElapsed - 600) / 400);
        const textT = laserElapsed < 1000 ? fadeIn * fadeOut : 0;

        if (textT > 0.02) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            ctx.globalAlpha = textT * 0.35;
            ctx.font = 'bold 115px serif';
            ctx.fillStyle = '#ff6600';
            if (!_mobPerf || _gfxLevel === 0) ctx.shadowColor = '#ffaa00';
            if (!_mobPerf || _gfxLevel === 0) ctx.shadowBlur = 50;
            ctx.fillText('開炸斬決', player.x, player.y - 80);

            ctx.globalAlpha = textT * 0.98;
            ctx.font = 'bold 36px "Arial Black", sans-serif';
            ctx.fillStyle = '#ffffff';
            if (!_mobPerf || _gfxLevel === 0) ctx.shadowColor = '#ffcc00';
            if (!_mobPerf || _gfxLevel === 0) ctx.shadowBlur = 35;
            ctx.fillText('EXECUTION', player.x, player.y - 124);

            ctx.globalAlpha = textT * 0.98;
            ctx.font = 'italic 14px monospace';
            ctx.fillStyle = '#ffdd88';
            if (!_mobPerf || _gfxLevel === 0) ctx.shadowBlur = 12;
            ctx.fillText('— Khai Triển —', player.x, player.y - 100);
            ctx.restore();
        }
    }
}

function drawMirrorLaserEntities() {
    const now = performance.now();
    for (const ent of window._mirrorLaserEntities) {
        const ex = ent.side === 'left' ? 0 : canvas.width;
        const ey = ent.y;
        const wobble = Math.sin(now / 32 + ey / 60) * 7;
        const bw = 90 + wobble;

        ctx.save();

        // horizontal beam spanning full canvas width
        const hGlow = ctx.createLinearGradient(0, ey - bw / 2, 0, ey + bw / 2);
        hGlow.addColorStop(0, 'rgba(0,255,128,0)');
        hGlow.addColorStop(0.5, 'rgba(0,220,160,0.18)');
        hGlow.addColorStop(1, 'rgba(0,255,128,0)');
        ctx.fillStyle = hGlow;
        ctx.fillRect(0, ey - bw / 2 - 18, canvas.width, bw + 36);

        const hBeam = ctx.createLinearGradient(0, ey - bw / 2, 0, ey + bw / 2);
        hBeam.addColorStop(0, 'rgba(0,255,128,0)');
        hBeam.addColorStop(0.12, 'rgba(0,200,120,0.55)');
        hBeam.addColorStop(0.5, 'rgba(180,255,200,0.92)');
        hBeam.addColorStop(0.88, 'rgba(0,200,120,0.55)');
        hBeam.addColorStop(1, 'rgba(0,255,128,0)');
        ctx.fillStyle = hBeam;
        if (!_mobPerf) { ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 28; }
        ctx.fillRect(0, ey - bw / 2, canvas.width, bw);

        ctx.fillStyle = 'rgba(200,255,220,0.6)';
        if (!_mobPerf) ctx.shadowBlur = 12;
        ctx.fillRect(0, ey - 3, canvas.width, 6);

        // entity orb
        if (!_mobPerf) { ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 22; }
        ctx.fillStyle = '#00ff88';
        ctx.beginPath();
        ctx.arc(ex, ey, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(200,255,220,0.9)';
        ctx.beginPath();
        ctx.arc(ex, ey, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        if (Math.random() < 0.35) {
            const _mlp = _acquireParticle();
            _mlp.x = Math.random() * canvas.width;
            _mlp.y = ey + (Math.random() - 0.5) * bw;
            _mlp.vx = (Math.random() - 0.5) * 4;
            _mlp.vy = (Math.random() - 0.5) * 4;
            _mlp.lifetime = 220; _mlp.maxLifetime = 220;
            _mlp.size = Math.random() * 2.5 + 1;
            _mlp.color = `rgba(0,${Math.floor(180 + Math.random() * 75)},${Math.floor(80 + Math.random() * 80)},0.8)`;
            particles.push(_mlp);
        }
    }
}

// Mirror Laser bonus proc column (Gemini buff 2): green-purple gradient,
// vertical, no pull, piercing.
function drawMirrorLaserColumns() {
    if (!window._mirrorLaserColumns || window._mirrorLaserColumns.length === 0) return;
    const now = performance.now();
    for (const col of window._mirrorLaserColumns) {
        const lx = player.x;
        const baseW = 90;
        const topY = 0, botY = player.y;
        const segCount = 14;

        // Precompute a wavering centerline + width per segment so the beam
        // reads as a living plasma column instead of a static rectangle.
        const segX = [], segW = [];
        for (let i = 0; i <= segCount; i++) {
            const t = i / segCount;
            const y = topY + (botY - topY) * t;
            const wob = Math.sin(now / 90 + t * 9) * 10 + Math.sin(now / 150 + t * 4) * 6;
            segX.push(lx + wob);
            segW.push(baseW * (0.75 + 0.25 * Math.sin(now / 130 + t * 6)));
        }

        ctx.save();

        // outer soft glow following the wavering centerline
        ctx.beginPath();
        for (let i = 0; i <= segCount; i++) {
            const y = topY + (botY - topY) * (i / segCount);
            const x = segX[i] - segW[i] / 2 - 16;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        for (let i = segCount; i >= 0; i--) {
            const y = topY + (botY - topY) * (i / segCount);
            ctx.lineTo(segX[i] + segW[i] / 2 + 16, y);
        }
        ctx.closePath();
        const glow = ctx.createLinearGradient(lx - baseW, 0, lx + baseW, 0);
        glow.addColorStop(0, 'rgba(80,255,120,0)');
        glow.addColorStop(0.5, `rgba(160,80,255,${0.20 + 0.08 * Math.sin(now / 100)})`);
        glow.addColorStop(1, 'rgba(80,255,120,0)');
        ctx.fillStyle = glow;
        ctx.fill();

        // main plasma body, color-cycling green->purple along its length
        ctx.beginPath();
        for (let i = 0; i <= segCount; i++) {
            const y = topY + (botY - topY) * (i / segCount);
            const x = segX[i] - segW[i] / 2;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        for (let i = segCount; i >= 0; i--) {
            const y = topY + (botY - topY) * (i / segCount);
            ctx.lineTo(segX[i] + segW[i] / 2, y);
        }
        ctx.closePath();
        const beam = ctx.createLinearGradient(lx - baseW / 2, 0, lx + baseW / 2, 0);
        beam.addColorStop(0, 'rgba(60,255,140,0)');
        beam.addColorStop(0.15, 'rgba(80,220,120,0.60)');
        beam.addColorStop(0.5, 'rgba(210,180,255,0.95)');
        beam.addColorStop(0.85, 'rgba(160,80,220,0.60)');
        beam.addColorStop(1, 'rgba(80,60,200,0)');
        ctx.fillStyle = beam;
        if (!_mobPerf) { ctx.shadowColor = '#8a4dff'; ctx.shadowBlur = 30; }
        ctx.fill();

        // white-hot flickering core line, following the same wavering path
        ctx.beginPath();
        for (let i = 0; i <= segCount; i++) {
            const y = topY + (botY - topY) * (i / segCount);
            const jitter = Math.sin(now / 40 + i * 1.3) * 2;
            const x = segX[i] + jitter - 3;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        for (let i = segCount; i >= 0; i--) {
            const y = topY + (botY - topY) * (i / segCount);
            const jitter = Math.sin(now / 40 + i * 1.3) * 2;
            ctx.lineTo(segX[i] + jitter + 3, y);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(230,255,235,${0.55 + 0.35 * Math.sin(now / 55)})`;
        if (!_mobPerf) ctx.shadowBlur = 16;
        ctx.fill();

        // crackling lightning-arc branches shooting off the beam
        ctx.strokeStyle = 'rgba(200,255,210,0.7)';
        ctx.lineWidth = 1.4;
        if (!_mobPerf) { ctx.shadowColor = '#aef7c0'; ctx.shadowBlur = 8; }
        for (let b = 0; b < 3; b++) {
            const bt = ((now / 260 + b * 0.37) % 1);
            const bi = Math.floor(bt * segCount);
            const by = topY + (botY - topY) * bt;
            const bx = segX[bi] || lx;
            const dir = b % 2 === 0 ? 1 : -1;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            let cx = bx, cy = by;
            for (let seg = 0; seg < 3; seg++) {
                cx += dir * (14 + Math.random() * 10);
                cy += (Math.random() - 0.5) * 14;
                ctx.lineTo(cx, cy);
            }
            ctx.stroke();
        }

        // rotating energy ring at the emission point (player position)
        ctx.save();
        ctx.translate(lx, botY);
        ctx.rotate(now / 260);
        ctx.strokeStyle = 'rgba(210,180,255,0.8)';
        ctx.lineWidth = 2.5;
        if (!_mobPerf) { ctx.shadowColor = '#8a4dff'; ctx.shadowBlur = 14; }
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 1.5);
        ctx.stroke();
        ctx.restore();
        const ringPulse = 0.5 + 0.5 * Math.sin(now / 90);
        ctx.fillStyle = `rgba(180,255,200,${0.5 * ringPulse})`;
        ctx.beginPath();
        ctx.arc(lx, botY, 10 + 3 * ringPulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        if (Math.random() < 0.5) {
            const _p = _acquireParticle();
            const sparkT = Math.random();
            const sparkI = Math.floor(sparkT * segCount);
            _p.x = (segX[sparkI] || lx) + (Math.random() - 0.5) * baseW;
            _p.y = botY * sparkT;
            _p.vx = (Math.random() - 0.5) * 4;
            _p.vy = (Math.random() - 0.5) * 4;
            _p.lifetime = 220; _p.maxLifetime = 220;
            _p.size = Math.random() * 2.5 + 1;
            _p.color = Math.random() < 0.5 ? 'rgba(80,255,140,0.8)' : 'rgba(170,90,255,0.8)';
            particles.push(_p);
        }
    }
}

// Shadow Twin (Gemini buff 1): phantom ship apparition + piercing plasma orbs
function drawShadowTwin() {
    if (!window._shadowTwinGhosts) return;
    const now = performance.now();
    for (const g of window._shadowTwinGhosts) {
        const age = now - g.spawnTime;
        const t = age / g.life;
        let alpha;
        if (t < 0.2) alpha = t / 0.2;
        else if (t > 0.7) alpha = Math.max(0, 1 - (t - 0.7) / 0.3);
        else alpha = 1;
        alpha *= 0.85;
        if (alpha <= 0) continue;

        // Same ship model as the player, mirrored around its own center and
        // hue-shifted purple via canvas filter — a real phantom twin, not a
        // simplified silhouette.
        ctx.save();
        if (g.side === 'right') { ctx.translate(g.x, 0); ctx.scale(-1, 1); ctx.translate(-g.x, 0); }
        ctx.filter = 'hue-rotate(95deg) saturate(1.6) brightness(0.9)';
        drawPlayer(alpha, 0, { x: g.x, y: g.y });
        ctx.restore();
    }
}

// Golden Arrow (Virgo buff 1): vine-wrapped wooden fist sweeping across the screen
// Forest Guardian log: colors, curve/vine/leaf helpers ported near-verbatim
// from the reference art's canvas code (thin gripped end at local origin,
// thick knotty strike end ~760 units out along +x, ox/oy baked into every
// coordinate exactly like the source so the point lists can stay unchanged).
const _FG_COLORS = {
    woodDark: '#3A2618', woodBase: '#5C3A21', woodLight: '#7C5535', woodHighlight: '#9A7049',
    woodEndBase: '#6B4A31', woodEndRings: '#3A2618',
    vineDark: '#1E3F15', vineBase: '#366020', vineLight: '#548731',
    leafBase: '#427A26', leafLight: '#65B23A',
    outline: '#0F0905',
};

function _fgDrawCurve(ctx, points, color, lineWidth) {
    if (points.length < 4) return;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 6) {
        if (i + 5 < points.length) {
            ctx.bezierCurveTo(points[i], points[i + 1], points[i + 2], points[i + 3], points[i + 4], points[i + 5]);
        }
    }
    if (lineWidth > 0) {
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
    }
}

function _drawFGLog(ctx) {
    ctx.save();
    const ox = -350, oy = -20;

    ctx.beginPath();
    ctx.moveTo(-350 - ox, -30 - oy);
    ctx.lineTo(-300 - ox, -40 - oy);
    ctx.lineTo(-100 - ox, -60 - oy);
    ctx.lineTo(100 - ox, -80 - oy);
    ctx.lineTo(250 - ox, -100 - oy);
    ctx.lineTo(350 - ox, -90 - oy);
    ctx.lineTo(400 - ox, -50 - oy);
    ctx.lineTo(410 - ox, 0 - oy);
    ctx.lineTo(380 - ox, 80 - oy);
    ctx.lineTo(330 - ox, 110 - oy);
    ctx.lineTo(200 - ox, 90 - oy);
    ctx.lineTo(50 - ox, 70 - oy);
    ctx.lineTo(-150 - ox, 40 - oy);
    ctx.lineTo(-300 - ox, 10 - oy);
    ctx.lineTo(-350 - ox, -10 - oy);
    ctx.closePath();
    ctx.fillStyle = _FG_COLORS.woodBase;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = _FG_COLORS.outline;
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.strokeStyle = _FG_COLORS.woodDark;
    _fgDrawCurve(ctx, [-320 - ox, 0 - oy, -200 - ox, 10 - oy, -50 - ox, 20 - oy, 150 - ox, 30 - oy], _FG_COLORS.woodDark, 4);
    _fgDrawCurve(ctx, [-150 - ox, -30 - oy, 0 - ox, -40 - oy, 150 - ox, -50 - oy, 300 - ox, -60 - oy], _FG_COLORS.woodDark, 3);
    _fgDrawCurve(ctx, [50 - ox, 50 - oy, 150 - ox, 60 - oy, 250 - ox, 65 - oy, 320 - ox, 70 - oy], _FG_COLORS.woodDark, 3);

    ctx.strokeStyle = _FG_COLORS.woodLight;
    ctx.lineWidth = 2;
    _fgDrawCurve(ctx, [-250 - ox, -15 - oy, -150 - ox, -20 - oy, -50 - ox, -15 - oy, 50 - ox, -25 - oy], _FG_COLORS.woodLight, 2);
    _fgDrawCurve(ctx, [-100 - ox, 25 - oy, 0 - ox, 30 - oy, 100 - ox, 25 - oy, 200 - ox, 40 - oy], _FG_COLORS.woodLight, 2);
    _fgDrawCurve(ctx, [100 - ox, -20 - oy, 200 - ox, -30 - oy, 280 - ox, -25 - oy, 330 - ox, -40 - oy], _FG_COLORS.woodLight, 2);

    // extra fine grain streaks for added density
    ctx.strokeStyle = _FG_COLORS.woodHighlight;
    _fgDrawCurve(ctx, [-300 - ox, -20 - oy, -180 - ox, -25 - oy, -20 - ox, -32 - oy, 120 - ox, -42 - oy], _FG_COLORS.woodHighlight, 1.2);
    _fgDrawCurve(ctx, [-200 - ox, 35 - oy, -60 - ox, 45 - oy, 80 - ox, 48 - oy, 220 - ox, 55 - oy], _FG_COLORS.woodHighlight, 1.2);

    // cut end-face (mặt cắt) at the far/thick end
    ctx.beginPath();
    ctx.moveTo(350 - ox, -90 - oy);
    ctx.bezierCurveTo(420 - ox, -90 - oy, 440 - ox, 20 - oy, 380 - ox, 80 - oy);
    ctx.bezierCurveTo(360 - ox, 100 - oy, 310 - ox, 100 - oy, 330 - ox, 110 - oy);
    ctx.fillStyle = _FG_COLORS.woodEndBase;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = _FG_COLORS.outline;
    ctx.stroke();

    ctx.strokeStyle = _FG_COLORS.woodEndRings;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(380 - ox, 0 - oy, 10, 20, -0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(378 - ox, 2 - oy, 20, 35, -0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(375 - ox, 4 - oy, 30, 50, -0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(372 - ox, 6 - oy, 40, 65, -0.2, 0, Math.PI * 2); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(380 - ox, 0 - oy); ctx.lineTo(360 - ox, 50 - oy);
    ctx.moveTo(380 - ox, 0 - oy); ctx.lineTo(410 - ox, -20 - oy);
    ctx.moveTo(380 - ox, 0 - oy); ctx.lineTo(350 - ox, -40 - oy);
    ctx.lineWidth = 3;
    ctx.strokeStyle = _FG_COLORS.woodDark;
    ctx.stroke();

    // snapped branch stub
    ctx.beginPath();
    ctx.moveTo(280 - ox, -90 - oy);
    ctx.lineTo(310 - ox, -150 - oy);
    ctx.lineTo(340 - ox, -140 - oy);
    ctx.lineTo(330 - ox, -90 - oy);
    ctx.fillStyle = _FG_COLORS.woodBase;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = _FG_COLORS.outline;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(325 - ox, -145 - oy, 8, 15, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = _FG_COLORS.woodEndBase;
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

function _drawFGVineSection(ctx, points, thickness) {
    ctx.save();
    const ox = -350, oy = -20;
    const shifted = points.map((p, i) => i % 2 === 0 ? p - ox : p - oy);
    _fgDrawCurve(ctx, shifted, _FG_COLORS.outline, thickness + 4);
    _fgDrawCurve(ctx, shifted, _FG_COLORS.vineBase, thickness);
    _fgDrawCurve(ctx, shifted, _FG_COLORS.vineLight, thickness - 2);
    ctx.restore();
}

function _drawFGLeaf(ctx, x, y, angle, scale) {
    ctx.save();
    const ox = -350, oy = -20;
    ctx.translate(x - ox, y - oy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(15, -10, 30, 0);
    ctx.quadraticCurveTo(15, 10, 0, 0);
    ctx.fillStyle = _FG_COLORS.leafBase;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = _FG_COLORS.outline;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(25, 0);
    ctx.lineWidth = 1;
    ctx.strokeStyle = _FG_COLORS.vineDark;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(5, -3);
    ctx.quadraticCurveTo(15, -8, 20, -2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = _FG_COLORS.leafLight;
    ctx.stroke();

    ctx.restore();
}

function _drawFGTendril(ctx, x, y, seed) {
    ctx.save();
    const ox = -350, oy = -20;
    ctx.translate(x - ox, y - oy);
    ctx.rotate(seed * 1.3);
    ctx.strokeStyle = _FG_COLORS.vineLight;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(6, -4, 10, -12, 4, -16);
    ctx.bezierCurveTo(-2, -20, -8, -14, -4, -8);
    ctx.bezierCurveTo(-1, -4, 4, -6, 3, -11);
    ctx.stroke();
    ctx.restore();
}

function _drawFGVines(ctx) {
    // vines wrapped near the thick strike end
    _drawFGVineSection(ctx, [300, 100, 250, 120, 200, 50, 220, -100], 8);
    _drawFGVineSection(ctx, [220, -100, 250, -130, 350, -80, 360, 50], 10);
    _drawFGVineSection(ctx, [360, 50, 370, 100, 280, 110, 250, 50], 9);
    // vines crossing the middle of the shaft
    _drawFGVineSection(ctx, [100, 80, 50, 100, 0, 0, -50, -50], 7);
    _drawFGVineSection(ctx, [-50, -50, -80, -80, 50, -80, 120, -20], 8);
    _drawFGVineSection(ctx, [120, -20, 180, 20, 150, 90, 80, 80], 9);
    // vines winding down the gripped end
    _drawFGVineSection(ctx, [-300, 10, -250, -30, -200, 20, -100, 0], 6);
    _drawFGVineSection(ctx, [-100, 0, -50, -40, 50, 20, 100, -20], 7);
    _drawFGVineSection(ctx, [100, -20, 150, 10, 250, -30, 300, 20], 8);
    // hanging tendrils
    _drawFGVineSection(ctx, [300, 100, 280, 140, 320, 160, 290, 180], 3);
    _drawFGVineSection(ctx, [100, 80, 90, 120, 110, 140, 95, 150], 3);
    _drawFGVineSection(ctx, [-150, 30, -160, 60, -140, 70, -155, 90], 2);
    _drawFGVineSection(ctx, [350, -80, 380, -120, 360, -150, 400, -160], 3);
    // extra density pass — additional strands threading the remaining gaps
    _drawFGVineSection(ctx, [-250, -10, -180, 25, -60, 5, 40, -40], 5);
    _drawFGVineSection(ctx, [40, -40, 90, -60, 200, -10, 260, -60], 6);
    _drawFGVineSection(ctx, [-320, -25, -260, 5, -180, -20, -80, -10], 4);
    _drawFGVineSection(ctx, [180, 60, 130, 40, 60, 60, 0, 40], 5);
    _drawFGVineSection(ctx, [0, 40, -60, 20, -140, 45, -220, 25], 4);
    _drawFGVineSection(ctx, [230, -70, 280, -40, 310, 10, 340, 60], 6);
    _drawFGVineSection(ctx, [200, -100, 240, -125, 300, -110, 330, -75], 5);
    _drawFGVineSection(ctx, [-330, 0, -340, 30, -320, 55, -335, 75], 2);
    // curled tendril flourishes
    const tendrils = [[340, 130], [90, 160], [-170, 100], [370, -170], [-330, -40], [250, -140], [30, -95]];
    for (let ti = 0; ti < tendrils.length; ti++) _drawFGTendril(ctx, tendrils[ti][0], tendrils[ti][1], ti);

    // leaf clusters (verbatim reference placements)
    _drawFGLeaf(ctx, 350, 100, Math.PI / 4, 1.2);
    _drawFGLeaf(ctx, 330, 110, Math.PI / 2, 1.5);
    _drawFGLeaf(ctx, 310, 115, 3 * Math.PI / 4, 1.3);
    _drawFGLeaf(ctx, 370, 70, 0, 1.1);
    _drawFGLeaf(ctx, 380, 40, -Math.PI / 6, 1.4);
    _drawFGLeaf(ctx, 400, 80, Math.PI / 8, 1);
    _drawFGLeaf(ctx, 200, -100, -Math.PI / 2, 1.2);
    _drawFGLeaf(ctx, 230, -110, -3 * Math.PI / 4, 1);
    _drawFGLeaf(ctx, 150, 85, Math.PI / 2, 1.3);
    _drawFGLeaf(ctx, 120, 75, 3 * Math.PI / 4, 1);
    _drawFGLeaf(ctx, 50, -80, -Math.PI / 3, 1.2);
    _drawFGLeaf(ctx, 20, -70, -Math.PI / 2, 1);
    _drawFGLeaf(ctx, -50, -50, Math.PI + 0.5, 0.9);
    _drawFGLeaf(ctx, -150, -40, -Math.PI / 2, 1.1);
    _drawFGLeaf(ctx, -200, 20, Math.PI / 2, 1);
    _drawFGLeaf(ctx, -300, -20, -Math.PI / 4, 0.8);
    _drawFGLeaf(ctx, -320, 5, Math.PI / 3, 0.9);
    _drawFGLeaf(ctx, 300, -140, -Math.PI / 2, 1);
    _drawFGLeaf(ctx, 340, -130, 0, 1.2);
    // extra density pass — filling leaves along the gaps between clusters
    _drawFGLeaf(ctx, 260, 60, Math.PI / 3, 1.1);
    _drawFGLeaf(ctx, 180, -40, -Math.PI / 4, 1);
    _drawFGLeaf(ctx, 90, -30, Math.PI / 2, 0.9);
    _drawFGLeaf(ctx, -20, 10, -Math.PI / 3, 1);
    _drawFGLeaf(ctx, -90, -10, Math.PI / 6, 0.85);
    _drawFGLeaf(ctx, -250, -5, -Math.PI / 2, 0.8);
    _drawFGLeaf(ctx, 260, -90, Math.PI / 5, 1.1);
    _drawFGLeaf(ctx, 320, -30, -Math.PI / 6, 1);
    _drawFGLeaf(ctx, 60, 40, Math.PI, 0.9);
    _drawFGLeaf(ctx, -180, 35, Math.PI / 4, 0.85);
    _drawFGLeaf(ctx, 380, 0, Math.PI / 2, 1);
    _drawFGLeaf(ctx, 210, 30, -Math.PI / 2, 1);
    _drawFGLeaf(ctx, -60, -70, 0.6, 0.9);
    _drawFGLeaf(ctx, 150, -60, -0.8, 1);
    _drawFGLeaf(ctx, -280, -50, 1.1, 0.8);
}

// Reference art's log spans ~760 local units from the gripped pivot to the
// cut end-face — scaling that to `range` makes the drawn log's tip land
// exactly where the sweep's hitbox reaches, so a "60% of screen width"
// attack actually LOOKS like it spans 60% of the screen.
const _FG_REF_LENGTH = 760;

function drawGoldenArrowSweep() {
    const sw = window._goldenArrowSweep;
    if (!sw) return;
    const now = performance.now();
    const progress = (now - sw.startTime) / sw.duration;
    if (progress >= 1) return;
    const angle = -Math.PI + Math.PI * progress;
    const range = canvas.width * 0.6;

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(angle);

    // wide arc trail visualizing the strike range, behind the log itself
    const trailGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, range);
    trailGrad.addColorStop(0, 'rgba(120,200,60,0.30)');
    trailGrad.addColorStop(0.7, 'rgba(120,200,60,0.12)');
    trailGrad.addColorStop(1, 'rgba(120,200,60,0)');
    ctx.fillStyle = trailGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, range, -0.22, 0.05);
    ctx.closePath();
    ctx.fill();

    const logScale = range / _FG_REF_LENGTH;
    ctx.scale(logScale, logScale);
    if (!_mobPerf) { ctx.shadowColor = 'rgba(20,10,4,0.6)'; ctx.shadowBlur = 14 / logScale; }

    _drawFGLog(ctx);
    _drawFGVines(ctx);

    // impact glow pulsing at the leading (strike) tip
    const pulse = 0.5 + 0.5 * Math.sin(now / 60);
    const tipX = 410 - (-350), tipY = 0 - (-20);
    const impactGlow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 46);
    impactGlow.addColorStop(0, `rgba(200,255,140,${0.5 * pulse})`);
    impactGlow.addColorStop(1, 'rgba(200,255,140,0)');
    ctx.fillStyle = impactGlow;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // trailing splinter/leaf particles at the striking tip
    if (Math.random() < 0.6) {
        const px = player.x + Math.cos(angle) * range, py = player.y + Math.sin(angle) * range;
        createParticles(px, py, 2, Math.random() < 0.5 ? '#8a5a2e' : '#5fae3a', 1, 4);
    }
}

function drawShadowOrbs() {
    if (!window._shadowOrbs || window._shadowOrbs.length === 0) return;
    const now = performance.now();
    for (const orb of window._shadowOrbs) {
        const r = orb.isLarge ? 16.25 : 10;
        const pulse = 1 + 0.15 * Math.sin(now / 90 + orb.x * 0.05);
        const rr = r * pulse;

        ctx.save();
        ctx.translate(orb.x, orb.y);
        if (!_mobPerf) { ctx.shadowColor = '#d6148f'; ctx.shadowBlur = orb.isLarge ? 26 : 18; }

        // trailing motion streak
        const trailAngle = Math.atan2(-orb.vy, -orb.vx);
        const tg = ctx.createLinearGradient(0, 0, Math.cos(trailAngle) * rr * 3, Math.sin(trailAngle) * rr * 3);
        tg.addColorStop(0, 'rgba(220,40,140,0.5)');
        tg.addColorStop(1, 'rgba(220,40,140,0)');
        ctx.strokeStyle = tg;
        ctx.lineWidth = rr * 0.9;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(trailAngle) * rr * 3, Math.sin(trailAngle) * rr * 3);
        ctx.stroke();

        // outer plasma halo
        ctx.fillStyle = orb.isLarge ? 'rgba(180,10,110,0.30)' : 'rgba(180,10,110,0.22)';
        ctx.beginPath(); ctx.arc(0, 0, rr * 1.8, 0, Math.PI * 2); ctx.fill();

        // churning plasma tendrils
        const tendrilCount = orb.isLarge ? 6 : 4;
        ctx.strokeStyle = 'rgba(255,120,190,0.55)';
        ctx.lineWidth = 1.4;
        for (let ti = 0; ti < tendrilCount; ti++) {
            const ta = now / 160 + ti * (Math.PI * 2 / tendrilCount);
            const tr1 = rr * 0.6, tr2 = rr * 1.3;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ta) * tr1, Math.sin(ta) * tr1);
            ctx.lineTo(Math.cos(ta + 0.6) * tr2, Math.sin(ta + 0.6) * tr2);
            ctx.stroke();
        }

        // plasma sphere body
        const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.35, '#ff9fd0');
        bg.addColorStop(0.7, '#d6148f');
        bg.addColorStop(1, 'rgba(110,0,75,0.6)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.fill();

        // hot white core
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(0, 0, rr * 0.35, 0, Math.PI * 2); ctx.fill();

        ctx.restore();
    }
}

// Aries — Gate of Babylon + Enuma Elish. Ported from a standalone VFX demo
// (gilgamesh_vfx_demo.html) built to spec the timing/shapes before this was
// wired into the real game; kept close to that source so the two don't
// drift. HQ gate = !_mobPerf && _gfxLevel === 0 (FULL tier only), matching
// this file's existing shadowBlur convention elsewhere.
function _ariesHQ() { return !_mobPerf && _gfxLevel === 0; }

// Divine weapon art: generated reference renders, chroma-keyed and trimmed
// via scripts/cutout_weapons.py. `pivot` is where along the image's width
// the grip/guard sits (as a 0-1 fraction from the left edge) - that point
// lands on the local origin so the weapon rotates around its grip like the
// vector art it replaced, not around its visual center.
const _ariesWeaponImgs = [new Image(), new Image(), new Image()];
_ariesWeaponImgs[0].src = 'assets/images/game/weapons/1-longsword.webp';
_ariesWeaponImgs[1].src = 'assets/images/game/weapons/2-spear.webp';
_ariesWeaponImgs[2].src = 'assets/images/game/weapons/3-halberd.webp';
for (const img of _ariesWeaponImgs) img.decode().catch(() => {}); // force async decode now, not on first draw
const _ARIES_WEAPON_CFG = [
    { img: 0, length: 50, pivot: 0.28 }, // Longsword
    { img: 1, length: 56, pivot: 0.42 }, // Spear
    { img: 2, length: 50, pivot: 0.45 }, // Halberd
];
const _enumaSpearImg = new Image();
_enumaSpearImg.src = 'assets/images/game/weapons/5-enuma-spear.webp';
_enumaSpearImg.decode().catch(() => {});

function _drawDivineWeapon(x, y, angle, type, alpha, scale) {
    const cfg = _ARIES_WEAPON_CFG[type] || _ARIES_WEAPON_CFG[0];
    const img = _ariesWeaponImgs[cfg.img];
    if (!img.complete || !img.naturalWidth) return; // still loading, skip this frame

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    const w = cfg.length;
    const h = w * (img.naturalHeight / img.naturalWidth);

    // Breathing golden aura behind the blade - the one bit of "animation"
    // an otherwise-static sprite needs to not read as a flat pasted-in icon.
    // A radial gradient halo instead of shadowBlur (this project's convention
    // for glow effects — shadowBlur is a much heavier canvas op).
    if (!_mobPerf) {
        const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 260);
        const cx = -w * cfg.pivot + w / 2;
        const haloR = Math.max(w, h) * 0.32 * (0.85 + pulse * 0.3);
        const halo = ctx.createRadialGradient(cx, 0, 0, cx, 0, haloR);
        halo.addColorStop(0, `rgba(251,191,36,${0.4 + pulse * 0.2})`);
        halo.addColorStop(0.7, `rgba(251,191,36,${0.15 + pulse * 0.1})`);
        halo.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(cx, 0, haloR, 0, Math.PI * 2); ctx.fill();
    }
    ctx.drawImage(img, -w * cfg.pivot, -h / 2, w, h);

    ctx.restore();
}

function drawGateOfBabylon() {
    if (!window._gobSequences || window._gobSequences.length === 0) return;
    const hq = _ariesHQ();
    const now = performance.now();

    for (const seq of window._gobSequences) {
        seq.portals.forEach(pt => {
            if (pt.alpha <= 0) return;
            ctx.save();
            ctx.translate(pt.x, pt.y);
            ctx.scale(pt.scale, pt.scale);
            ctx.globalAlpha = pt.alpha;

            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                const radius = 10 + i * 8 + Math.sin(now * 0.01 + i) * 2;
                ctx.arc(0, 0, radius, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(251, 191, 36, ${1 - i * 0.2})`;
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.3, '#fbbf24');
            grad.addColorStop(1, 'rgba(212, 175, 55, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();

            if (seq.phase === 0) {
                const wx = Math.cos(pt.angle) * pt.weaponOffset;
                const wy = Math.sin(pt.angle) * pt.weaponOffset;
                ctx.save();
                ctx.beginPath();
                ctx.arc(0, 0, 100, pt.angle - Math.PI / 2, pt.angle + Math.PI / 2);
                ctx.clip();
                _drawDivineWeapon(wx, wy, pt.angle, pt.weaponType, pt.alpha, 2.0);
                ctx.restore();
            }
            ctx.restore();
        });

        seq.swords.forEach(sw => {
            if (sw.alpha <= 0) return;
            const tailX = sw.x - Math.cos(sw.angle) * 40;
            const tailY = sw.y - Math.sin(sw.angle) * 40;

            if (hq) { ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 12; } else { ctx.shadowBlur = 0; }
            ctx.beginPath();
            ctx.moveTo(sw.x, sw.y);
            ctx.lineTo(tailX, tailY);
            ctx.strokeStyle = `rgba(251, 191, 36, ${sw.alpha * 0.8})`;
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.shadowBlur = 0;

            _drawDivineWeapon(sw.x, sw.y, sw.angle, sw.type, sw.alpha, 2.0);
        });
    }
    ctx.globalAlpha = 1.0;
}

function drawEnumaElish() {
    if (!window._eeSequences || window._eeSequences.length === 0) return;
    const hq = _ariesHQ();
    const now = performance.now();

    for (const seq of window._eeSequences) {
        const elapsed = now - seq.startTime;
        const cosA = Math.cos(seq.angle), sinA = Math.sin(seq.angle);

        // Phantom double of the player, planted at the trigger position
        ctx.save();
        ctx.translate(seq.x, seq.y);
        ctx.rotate(seq.angle + Math.PI / 2);
        if (hq) { ctx.shadowColor = '#dc2626'; ctx.shadowBlur = 18; }
        ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -18); ctx.lineTo(12, 14); ctx.lineTo(0, 8); ctx.lineTo(-12, 14);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();

        if (elapsed < 600) {
            // Telegraph line + rift vortex, along the locked firing angle
            ctx.save();
            ctx.translate(seq.x, seq.y);
            ctx.rotate(seq.angle + Math.PI / 2);
            ctx.beginPath();
            ctx.setLineDash([10, 10]);
            ctx.lineDashOffset = -elapsed * 0.1;
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -Math.hypot(canvas.width, canvas.height));
            ctx.strokeStyle = 'rgba(220, 38, 38, 0.7)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.setLineDash([]);

            const vScale = Math.min(1.0, elapsed / 200) * 1.5;
            ctx.save();
            ctx.translate(0, -10);
            ctx.scale(vScale, vScale * 0.5);
            ctx.beginPath();
            ctx.arc(0, 0, 60, 0, Math.PI * 2);
            ctx.fillStyle = '#09090b';
            ctx.fill();
            ctx.rotate(elapsed * -0.02);
            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.arc(0, 0, 45 + Math.sin(elapsed * 0.01 + i) * 5, i * (Math.PI * 2 / 3), i * (Math.PI * 2 / 3) + Math.PI);
                ctx.strokeStyle = '#991b1b';
                ctx.lineWidth = 4;
                ctx.stroke();
            }
            ctx.restore();

            if (elapsed > 200 && _enumaSpearImg.complete && _enumaSpearImg.naturalWidth) {
                const spearScale = Math.min(1.0, (elapsed - 200) / 200);
                let thrustY = elapsed < 500 ? ((elapsed - 200) / 300) * 40 : 40 - (elapsed - 500) * 4;
                ctx.save();
                ctx.translate(0, -40 + thrustY);
                ctx.scale(spearScale, spearScale);
                // Image is drawn tip-to-hilt along +X; rotating -90deg here
                // puts the tip forward along local -Y (toward the target),
                // matching the telegraph line/beam this spear thrusts along.
                ctx.rotate(-Math.PI / 2);
                const len = 290;
                const h = len * (_enumaSpearImg.naturalHeight / _enumaSpearImg.naturalWidth);
                // Radial gradient halo instead of shadowBlur (this
                // project's glow convention — cheaper than a canvas blur).
                if (!_mobPerf) {
                    const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 220);
                    const haloR = len * 0.35 * (0.85 + pulse * 0.3);
                    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, haloR);
                    halo.addColorStop(0, `rgba(220,38,38,${0.4 + pulse * 0.2})`);
                    halo.addColorStop(1, 'rgba(220,38,38,0)');
                    ctx.fillStyle = halo;
                    ctx.beginPath(); ctx.arc(0, 0, haloR, 0, Math.PI * 2); ctx.fill();
                }
                ctx.drawImage(_enumaSpearImg, -len / 2, -h / 2, len, h);
                ctx.restore();
            }
            ctx.restore();
        }

        if (seq.phase > 0 && seq.beamAlpha > 0) {
            const bw = seq.beamWidth, bAlpha = seq.beamAlpha;
            const reach = Math.hypot(canvas.width, canvas.height) * 1.5;
            const endX = seq.x + cosA * reach, endY = seq.y + sinA * reach;
            const perpX = -sinA, perpY = cosA;

            ctx.save();
            ctx.globalAlpha = bAlpha;
            const coreGrad = ctx.createLinearGradient(
                seq.x + perpX * bw / 2, seq.y + perpY * bw / 2,
                seq.x - perpX * bw / 2, seq.y - perpY * bw / 2
            );
            coreGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
            coreGrad.addColorStop(0.3, '#dc2626');
            coreGrad.addColorStop(0.5, '#ffffff');
            coreGrad.addColorStop(0.7, '#dc2626');
            coreGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
            ctx.strokeStyle = coreGrad;
            ctx.lineWidth = bw;
            ctx.lineCap = 'butt';
            if (hq) { ctx.shadowColor = '#dc2626'; ctx.shadowBlur = 20; }
            ctx.beginPath();
            ctx.moveTo(seq.x, seq.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.restore();
        }

        // Smoke rings drifting outward along the beam - size the ellipse
        // directly rather than via ctx.scale() so lineWidth doesn't shrink
        // along with it (a scale transform scales stroke width too, which
        // made these nearly invisible while still small)
        if (seq.shockwaves && seq.shockwaves.length > 0) {
            for (const sw of seq.shockwaves) {
                const rx = seq.x + cosA * sw.dist, ry = seq.y + sinA * sw.dist;
                const radiusX = (seq.beamWidth || 100) * sw.scale;
                ctx.save();
                ctx.translate(rx, ry);
                ctx.rotate(seq.angle + Math.PI / 2);
                ctx.beginPath();
                ctx.ellipse(0, 0, radiusX, radiusX * 0.2, 0, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(252, 165, 165, ${sw.alpha})`;
                ctx.lineWidth = 4;
                ctx.stroke();
                ctx.restore();
            }
        }
    }
    ctx.globalAlpha = 1.0;
}

// Explosion
