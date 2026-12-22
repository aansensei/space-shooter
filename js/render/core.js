// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// render/core.js : extracted from render.js (lines 1-304, 424-1536).
// Module state (quality flags, sprite caches), init helpers, background
// rendering, the main draw() orchestrator, and the start screen.
// Loaded first among render/*.js : every other render file reads
// _mobPerf / _gfxLevel / the sprite-cache getters defined here.

let bgStars = [];
let nebulaPoints = null;
const _walpurgisIconImg = new Image();
_walpurgisIconImg.src = 'assets/images/game/icons/walpurgis-icon.webp';
_walpurgisIconImg.decode().catch(() => {}); // force async decode now, not on first draw
// Falling stars system
let _fallingStars = [];
let _skillGActivatedAt = -Infinity; // track khi nào G vừa được bật

// star-field with subtle twinkle
// MOBILE PERFORMANCE FLAGS
// Set once when platform is known. PC path untouched.
let _mobPerf = false; // true when mobile mode active
// True once _applyGfxLevel has actually run with a real tier - tracks
// whether a quality decision exists yet, independent of how many times
// _initMobilePerf itself has been called (see there for why the two must
// not be conflated).
let _gfxLevelDecided = false;
let _bgOffscreen   = null; // cached background canvas
let _nebulaCanvas  = null; // cached nebula layer (HIGH only)
let _bgDirty = true;    // redraw background this frame?
let _bgCacheFrame = 0;  // frame counter for cache refresh

// Intercept ctx.shadowBlur on mobile, return to 0 for most calls
// Wrapped lazily after canvas is set up (see initMobilePerf)
function _initMobilePerf() {
    if (!_gfxLevelDecided && window._smartQuality !== false && navigator.deviceMemory && navigator.deviceMemory <= 2) _applyGfxLevel(2);
    // Force safe mode immediately on entering mobile, instead of waiting for
    // the FPS watchdog to react (which used to cost a few seconds of visible
    // lag on real devices) - but ONLY while no real tier decision exists yet.
    // index.html also re-runs this on every resize/orientation-change event
    // (iOS toolbar show/hide, rotating the device, even mid-run) and,
    // depending on menu flow, it can even run for the first time AFTER the
    // player already picked a quality tier in Settings before starting the
    // game. Gating on _gfxLevelDecided (not "have I personally run before")
    // covers both orderings: it never stomps a tier that was already chosen,
    // whether that choice happened before or after this function's first call.
    _mobPerf = _gfxLevelDecided ? (_gfxLevel >= 2) : true;
    _bgDirty = true;
    _clearFreezeSnapshot();
    try {
        const proto = Object.getPrototypeOf(ctx);
        const nativeSB = Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
        const nativeSC = Object.getOwnPropertyDescriptor(proto, 'shadowColor');
        let _sbVal = 0, _scVal = 'transparent';
        // HIGH (level 0): soft-cap at 8px : same strategy as pixi-renderer's canvas.
        // MED/LOW/MIN (level 1+): zero-out for GPU savings.
        Object.defineProperty(ctx, 'shadowBlur', {
            get: () => _gfxLevel === 0 ? _sbVal : 0,
            set: (v) => {
                if (_gfxLevel !== 0) return;
                _sbVal = Math.min(v, 14);
                nativeSB?.set?.call(ctx, _sbVal);
            },
            configurable: true
        });
        Object.defineProperty(ctx, 'shadowColor', {
            get: () => _gfxLevel === 0 ? _scVal : 'transparent',
            set: (v) => {
                if (_gfxLevel !== 0) return;
                _scVal = v;
                nativeSC?.set?.call(ctx, v);
            },
            configurable: true
        });
    } catch(e) {}
}
// Auto quality tiers (0=FULL 1=MED 2=LOW 3=MIN 4=PER, mobile-only)
let _gfxLevel = 0;
window._gfxLevel = 0;
window._particleScale = 1.0;

// Screen HUDs keep their size while the world canvas expands.
function _beginScreenHud(x, y) {
    const scale = window._hudScale || 1;
    if (scale === 1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
}

function _endScreenHud() {
    if ((window._hudScale || 1) !== 1) ctx.restore();
}

// I advance visual time only with simulation updates.
let _vfxClock = performance.now();
function _fxNow() { return _vfxClock; }
function _advanceVfxClock(deltaTime) {
    if (gamePaused || loading || window._sigilPicker || window._kanadeCutscene || window._zenithActive || window._hitStopUntil > performance.now()) return;
    _vfxClock += Math.max(0, deltaTime);
}
const _fxPoolResets = [];
function _registerFxPoolReset(fn) {
    if (typeof fn === 'function' && !_fxPoolResets.includes(fn)) _fxPoolResets.push(fn);
}
function _runFxPoolResets() {
    if (typeof dimensionalRifts !== 'undefined') dimensionalRifts.length = 0;
    for (let i = 0; i < _fxPoolResets.length; i++) _fxPoolResets[i]();
}
if (typeof window !== 'undefined') {
    window._fxNow = _fxNow;
    window._registerFxPoolReset = _registerFxPoolReset;
    window._runFxPoolResets = _runFxPoolResets;
}

const _GFX_PARTICLE_SCALE = [1.0, 0.65, 0.35, 0.2, 0.12];
const _GFX_PARTICLE_CAP   = [350,  250,  150, 100, 60];

function _applyGfxLevel(level) {
    // Also re-applies when _mobPerf has drifted out of sync with the level
    // it's already supposedly at, or when no real decision has been recorded
    // yet - _initMobilePerf()'s pre-tier safe-mode bridge forces _mobPerf
    // true before any real tier is known, and if the player's first real
    // tier choice happens to be the already-default level 0, the plain
    // dedup guard alone would otherwise skip ever correcting it back,
    // silently leaving High/Medium mobile stuck with LOW-level detail.
    if (_gfxLevel === level && _mobPerf === (level >= 2) && _gfxLevelDecided) return;
    _gfxLevel = level;
    window._gfxLevel = level;
    window._particleScale = _GFX_PARTICLE_SCALE[level];
    _mobPerf = (level >= 2); // level 2 (LOW): disable all shadowBlur globally
    _gfxLevelDecided = true;
    _bgDirty = true;
    _nebulaCanvas = null;  // regenerate nebula on quality change
    window._lowPerfModeActive = (level >= 3);
}
window._applyGfxLevel = _applyGfxLevel;

// END MOBILE FLAGS

// Glow sprite cache: pre-rendered radial gradient drawn with drawImage (GPU path, no CPU blur)
const _glowSpriteCache = {};

// Explosion glow sprites (render/fx.js's drawExplosion, used by every
// addExplosion call in the game). radius grows/shrinks continuously over an
// explosion's ~500ms lifetime, so caching by exact radius like _getGlowSprite
// does would almost never hit - instead these bake at one fixed reference
// radius per color and get scaled to the real radius via drawImage at draw
// time (cheap raster scale vs rebuilding a gradient object every frame of
// every explosion on screen).
const _EXPLOSION_GLOW_REF_R = 128;
const _explosionGlowSpriteCache = {};
function _getExplosionGlowSprite(color) {
    color = color || 'orange';
    const key = 'fill_' + color;
    if (_explosionGlowSpriteCache[key]) return _explosionGlowSpriteCache[key];
    const r = _EXPLOSION_GLOW_REF_R;
    const c = document.createElement('canvas');
    c.width = c.height = r * 2;
    const cx = c.getContext('2d');
    const g = cx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.6, color);
    g.addColorStop(1, 'transparent');
    cx.fillStyle = g;
    cx.fillRect(0, 0, r * 2, r * 2);
    _explosionGlowSpriteCache[key] = c;
    return c;
}
function _getExplosionBloomSprite(color) {
    color = color || 'orange';
    const key = 'bloom_' + color;
    if (_explosionGlowSpriteCache[key]) return _explosionGlowSpriteCache[key];
    const r = _EXPLOSION_GLOW_REF_R;
    const c = document.createElement('canvas');
    c.width = c.height = r * 2;
    const cx = c.getContext('2d');
    const g = cx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.45, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(0, 0, r * 2, r * 2);
    _explosionGlowSpriteCache[key] = c;
    return c;
}
function _getGlowSprite(color, radius) {
    if (!isFinite(radius) || radius <= 0) return null;
    color = color || '#ffffff'; // defensive: a particle missing .color must never crash the whole draw pass
    const r = Math.ceil(radius);
    const key = color + '_' + r;
    if (_glowSpriteCache[key]) return _glowSpriteCache[key];
    const dim = r * 2;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const cx = c.getContext('2d');
    const g = cx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(0, 0, dim, dim);
    _glowSpriteCache[key] = c;
    return c;
}

// Ring-shaped glow: transparent at the center AND at the outer edge, a
// bright band in between - used for the enemy hit-flash (pixi-renderer.js)
// so the flash reads as a pulse around an enemy's own silhouette instead
// of a filled disc sitting on top of it and hiding the sprite underneath.
const _ringGlowSpriteCache = {};
function _getRingGlowSprite(color, radius) {
    if (!isFinite(radius) || radius <= 0) return null;
    color = color || '#ffffff';
    const r = Math.ceil(radius);
    const key = color + '_' + r;
    if (_ringGlowSpriteCache[key]) return _ringGlowSpriteCache[key];
    const dim = r * 2;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const cx = c.getContext('2d');
    const g = cx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.55, 'rgba(0,0,0,0)');
    g.addColorStop(0.75, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(0, 0, dim, dim);
    _ringGlowSpriteCache[key] = c;
    return c;
}

// Shared red "incoming attack" telegraph: a contracting ring + center cross
// at (x, y), sized by radius, closing in as progress goes 0 -> 1. Reused by
// every enemy special ranged attack that gets one (Marchosias's counter
// blade, Goliath's Absolute Verdict, Uriel's Holy Sword, Dargruel's chains)
// so they all read as the same "watch this spot" cue instead of each enemy
// inventing its own. Red specifically so it pops against a busy background
// of other enemies' own telegraphs (Marchosias's own is orange, Goliath's
// runway lanes already red, etc.) - no per-frame gradient allocation, the
// glow is the same cached ring sprite the hit-flash system already uses.
// Gated on skillShiftActive here (one choke point) rather than at every call
// site - this is Yog-Sothoth's own danger-sense read on the world, not a
// permanent HUD element.
function _drawThreatRing(x, y, radius, progress) {
    if (!skillShiftActive && !(typeof window !== 'undefined' && window._runGameMode === 'showdown' && window._duelSession && window._duelSession.shiftActive)) return;
    if (!isFinite(x) || !isFinite(y) || !isFinite(radius) || radius <= 0) return;
    const now = performance.now();
    const p = Math.min(1, Math.max(0, progress));
    const pulse = 0.6 + 0.4 * Math.sin(now / 80);

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.3 + 0.55 * p;

    const glowR = radius * 1.15;
    const tex = _getRingGlowSprite('#ff2e2e', glowR);
    if (tex) ctx.drawImage(tex, -glowR, -glowR, glowR * 2, glowR * 2);

    const closeR = radius * (1 + (1 - p) * 1.4);
    ctx.strokeStyle = `rgba(255,46,46,${0.75 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, closeR, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = `rgba(255,205,205,${0.5 + 0.5 * p})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.25, 0); ctx.lineTo(radius * 0.25, 0);
    ctx.moveTo(0, -radius * 0.25); ctx.lineTo(0, radius * 0.25);
    ctx.stroke();

    ctx.restore();
}

// Thin red aim line for an enemy shot that is still charging, fading in as
// the charge builds. Same red as the threat ring so every "this is coming at
// you" cue reads alike. Two flat strokes per frame with no blur or gradient,
// and the dashes march outward so the line reads as a direction, not a wall.
function _drawLaunchTelegraph(x, y, ang, progress, halfWidth = 15) {
    _drawDangerZone('strip', x, y, Math.hypot(canvas.width, canvas.height), progress, 0.3, performance.now(), ang, halfWidth);
}

// Round energy-orb bullet, baked once into a sprite: a soft falloff halo,
// the shaded body, a thin bright rim that keeps the edge crisp at small
// sizes, a hot white core and a glint. All of it lives in the cached
// sprite, so a screen full of these still costs one drawImage each.
function _bakeOrbBullet(cx, ctr, sz, highQ, p) {
    const TAU = Math.PI * 2;
    if (highQ) {
        const halo = cx.createRadialGradient(ctr, ctr, sz * 0.5, ctr, ctr, sz * 1.55);
        halo.addColorStop(0, `rgba(${p.glow},0.32)`); halo.addColorStop(1, `rgba(${p.glow},0)`);
        cx.fillStyle = halo; cx.beginPath(); cx.arc(ctr, ctr, sz * 1.55, 0, TAU); cx.fill();
    }
    const body = cx.createRadialGradient(ctr - sz * 0.25, ctr - sz * 0.25, 0, ctr, ctr, sz);
    for (const [o, col] of p.body) body.addColorStop(o, col);
    cx.fillStyle = body; cx.beginPath(); cx.arc(ctr, ctr, sz, 0, TAU); cx.fill();
    const rimW = Math.max(1, sz * 0.16);
    cx.strokeStyle = p.rim; cx.lineWidth = rimW;
    cx.beginPath(); cx.arc(ctr, ctr, sz - rimW / 2, 0, TAU); cx.stroke();
    if (p.innerRing) {
        cx.strokeStyle = p.innerRing; cx.lineWidth = Math.max(1, sz * 0.06);
        cx.beginPath(); cx.arc(ctr, ctr, sz * 0.62, 0, TAU); cx.stroke();
    }
    const core = cx.createRadialGradient(ctr, ctr, 0, ctr, ctr, sz * 0.45);
    core.addColorStop(0, 'rgba(255,255,255,0.9)'); core.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = core; cx.beginPath(); cx.arc(ctr, ctr, sz * 0.45, 0, TAU); cx.fill();
    cx.fillStyle = p.glint;
    cx.beginPath(); cx.ellipse(ctr - sz * 0.32, ctr - sz * 0.32, sz * 0.24, sz * 0.13, -0.8, 0, TAU); cx.fill();
}

// Golden spear pointing +x, drawBullet rotates it to the flight heading. The origin sits a little behind the tip so the hit box
// lines up with the blade.
function _bakeSentinelSpear(cx, ctr, sz, highQ) {
    const u = sz / 23, TAUS = Math.PI * 2;
    const P = (x, y) => [ctr + (x - 12) * u, ctr + y * u];
    const poly = (pts) => { cx.beginPath(); cx.moveTo(...P(...pts[0])); for (let k = 1; k < pts.length; k++) cx.lineTo(...P(...pts[k])); cx.closePath(); };
    const edge = Math.max(1.9, 1.1 * u);
    cx.lineJoin = 'round'; cx.lineCap = 'round';
    if (highQ) {
        const halo = cx.createRadialGradient(...P(17, 0), 3 * u, ...P(17, 0), 26 * u);
        halo.addColorStop(0, 'rgba(255,211,106,0.38)'); halo.addColorStop(0.4, 'rgba(242,183,46,0.16)'); halo.addColorStop(1, 'rgba(242,183,46,0)');
        cx.fillStyle = halo; cx.beginPath(); cx.arc(...P(17, 0), 26 * u, 0, TAUS); cx.fill();
    }
    // Curved ribbons fade into a transparent comet wake.
    const tail = cx.createLinearGradient(...P(-58, 0), ...P(-8, 0));
    tail.addColorStop(0, 'rgba(255,211,106,0)'); tail.addColorStop(0.4, 'rgba(242,183,46,0.12)'); tail.addColorStop(1, 'rgba(255,211,106,0.65)');
    cx.fillStyle = tail; cx.beginPath(); cx.moveTo(...P(-8, -3));
    cx.bezierCurveTo(...P(-28, -11), ...P(-43, -1), ...P(-58, 0));
    cx.bezierCurveTo(...P(-43, 2), ...P(-29, 11), ...P(-8, 3)); cx.closePath(); cx.fill();
    const wake = cx.createLinearGradient(...P(-56, 0), ...P(-12, 0));
    wake.addColorStop(0, 'rgba(255,240,184,0)'); wake.addColorStop(0.35, 'rgba(255,211,106,0.3)'); wake.addColorStop(1, 'rgba(255,251,230,0.88)');
    cx.strokeStyle = wake; cx.lineWidth = edge;
    for (const sg of [-1, 1]) {
        cx.beginPath(); cx.moveTo(...P(-55, sg * 0.8));
        cx.bezierCurveTo(...P(-41, sg * 1.5), ...P(-30, sg * 10), ...P(-14, sg * 3.5)); cx.stroke();
    }
    if (highQ) {
        cx.beginPath(); cx.moveTo(...P(-57, 0)); cx.bezierCurveTo(...P(-43, -3), ...P(-27, -2), ...P(-12, 0)); cx.stroke();
    }
    // A cylindrical shaft carries raised gold bindings.
    const shaft = cx.createLinearGradient(...P(0, -3), ...P(0, 3));
    shaft.addColorStop(0, '#8a5600'); shaft.addColorStop(0.22, '#f2b72e'); shaft.addColorStop(0.38, '#fffbe6');
    shaft.addColorStop(0.55, '#ffd36a'); shaft.addColorStop(0.73, '#8a5600'); shaft.addColorStop(1, '#6b3f00');
    cx.fillStyle = shaft; poly([[-40, -2.6], [6, -2.6], [6, 2.6], [-40, 2.6]]); cx.fill();
    cx.strokeStyle = '#6b3f00'; cx.lineWidth = edge; cx.stroke();
    cx.strokeStyle = '#fff0b8'; cx.lineWidth = edge;
    cx.beginPath(); cx.moveTo(...P(-39, -1)); cx.lineTo(...P(5, -1)); cx.stroke();
    const binding = cx.createLinearGradient(...P(0, -4), ...P(0, 4));
    binding.addColorStop(0, '#fffbe6'); binding.addColorStop(0.3, '#ffd36a'); binding.addColorStop(0.65, '#f2b72e'); binding.addColorStop(1, '#6b3f00');
    for (const x of [-32, -22, -12]) {
        cx.fillStyle = binding; poly([[x - 1.8, -3.6], [x + 1.8, -3.6], [x + 1.8, 3.6], [x - 1.8, 3.6]]); cx.fill();
        cx.strokeStyle = '#6b3f00'; cx.lineWidth = edge; cx.stroke();
        cx.strokeStyle = '#fff0b8'; cx.beginPath(); cx.moveTo(...P(x - 0.4, -2.7)); cx.lineTo(...P(x - 0.4, 1.8)); cx.stroke();
    }
    const gold = cx.createLinearGradient(...P(0, -14), ...P(0, 14));
    gold.addColorStop(0, '#fffbe6'); gold.addColorStop(0.28, '#ffd36a'); gold.addColorStop(0.48, '#f2b72e');
    gold.addColorStop(0.6, '#6b3f00'); gold.addColorStop(0.82, '#f2b72e'); gold.addColorStop(1, '#8a5600');
    cx.fillStyle = gold; poly([[-47, 0], [-41, -4.8], [-35, 0], [-41, 4.8]]); cx.fill();
    cx.strokeStyle = '#6b3f00'; cx.lineWidth = edge; cx.stroke();
    cx.fillStyle = '#fff0b8'; poly([[-46, 0], [-41, -3.4], [-38, -1], [-41, 0.5]]); cx.fill();
    // Swept wings expose bright bevels above recessed gold faces.
    for (const sg of [-1, 1]) {
        cx.fillStyle = gold; poly([[7, sg * 2.6], [-6, sg * 13.5], [-1.5, sg * 14], [12, sg * 6.5], [11, sg * 2.6]]); cx.fill();
        cx.strokeStyle = '#6b3f00'; cx.lineWidth = edge; cx.stroke();
        cx.fillStyle = sg < 0 ? '#fff0b8' : '#ffd36a';
        poly([[7, sg * 3.2], [-5, sg * 13.1], [-1.4, sg * 11.9], [10, sg * 4.2]]); cx.fill();
        cx.strokeStyle = '#8a5600'; cx.beginPath(); cx.moveTo(...P(7, sg * 6.3)); cx.lineTo(...P(-0.5, sg * 11.4)); cx.stroke();
    }
    // The leaf blade has a raised spine and a polished metal perimeter.
    const bladePath = () => {
        cx.beginPath(); cx.moveTo(...P(40, 0));
        cx.bezierCurveTo(...P(29, -6.5), ...P(17, -10), ...P(7, -5.2));
        cx.quadraticCurveTo(...P(5, -3), ...P(4, 0));
        cx.quadraticCurveTo(...P(5, 3), ...P(7, 5.2));
        cx.bezierCurveTo(...P(17, 10), ...P(29, 6.5), ...P(40, 0)); cx.closePath();
    };
    const blade = cx.createLinearGradient(...P(14, -8), ...P(23, 8));
    blade.addColorStop(0, '#fffbe6'); blade.addColorStop(0.18, '#fff0b8'); blade.addColorStop(0.35, '#f2b72e');
    blade.addColorStop(0.49, '#fff0b8'); blade.addColorStop(0.54, '#8a5600'); blade.addColorStop(0.76, '#6b3f00');
    blade.addColorStop(0.9, '#f2b72e'); blade.addColorStop(1, '#ffd36a');
    cx.fillStyle = blade; bladePath(); cx.fill();
    cx.strokeStyle = '#6b3f00'; cx.lineWidth = edge * 1.8; cx.stroke();
    cx.strokeStyle = gold; cx.lineWidth = edge; cx.stroke();
    cx.save(); bladePath(); cx.clip();
    const reflection = cx.createLinearGradient(...P(12, 0), ...P(32, 0));
    reflection.addColorStop(0, 'rgba(255,251,230,0)'); reflection.addColorStop(0.45, 'rgba(255,251,230,0.7)'); reflection.addColorStop(0.6, 'rgba(255,211,106,0.1)'); reflection.addColorStop(1, 'rgba(255,251,230,0)');
    cx.fillStyle = reflection; poly([[9, -10], [16, -10], [29, 10], [22, 10]]); cx.fill();
    cx.strokeStyle = '#fffbe6'; cx.lineWidth = edge;
    cx.beginPath(); cx.moveTo(...P(7, -4.4)); cx.bezierCurveTo(...P(18, -8.4), ...P(29, -4.8), ...P(39, 0)); cx.stroke();
    if (highQ) {
        // Open branch marks are engraved along the upper blade face.
        cx.strokeStyle = '#8a5600'; cx.lineWidth = edge;
        for (const x of [13, 22, 30]) {
            const y = x === 30 ? -3.1 : -4;
            cx.beginPath(); cx.moveTo(...P(x - 2.2, y + 1)); cx.lineTo(...P(x, y - 1)); cx.lineTo(...P(x + 2.2, y + 0.3));
            cx.moveTo(...P(x, y - 1)); cx.lineTo(...P(x + 0.7, y - 2.4)); cx.stroke();
        }
    }
    // A warm inset channel surrounds the white energy spine.
    cx.fillStyle = '#6b3f00'; poly([[6, 0], [13, -2], [25, -1.8], [38, 0], [25, 1.8], [13, 2]]); cx.fill();
    const energy = cx.createLinearGradient(...P(7, 0), ...P(38, 0));
    energy.addColorStop(0, '#f2b72e'); energy.addColorStop(0.25, '#ffd36a'); energy.addColorStop(0.6, '#fffbe6'); energy.addColorStop(1, '#fff0b8');
    cx.fillStyle = energy; poly([[7, 0], [14, -0.9], [25, -0.9], [38, 0], [25, 0.9], [14, 0.9]]); cx.fill();
    cx.restore();
    cx.fillStyle = binding; poly([[2, -4], [6, -4.8], [8, 0], [6, 4.8], [2, 4]]); cx.fill();
    cx.strokeStyle = '#6b3f00'; cx.lineWidth = edge; cx.stroke();
    cx.strokeStyle = '#fff0b8'; cx.beginPath(); cx.moveTo(...P(4, -2.6)); cx.lineTo(...P(5, 1.8)); cx.stroke();
    if (highQ) {
        // Sixteen alternating vertices form exactly eight star points.
        const [tx, ty] = P(40, 0), r = 5.5 * u;
        const flare = cx.createRadialGradient(tx, ty, 0, tx, ty, 10 * u);
        flare.addColorStop(0, 'rgba(255,251,230,0.7)'); flare.addColorStop(0.35, 'rgba(255,211,106,0.25)'); flare.addColorStop(1, 'rgba(255,211,106,0)');
        cx.fillStyle = flare; cx.beginPath(); cx.arc(tx, ty, 10 * u, 0, TAUS); cx.fill();
        cx.fillStyle = '#fffbe6'; cx.beginPath();
        for (let i = 0; i < 16; i++) {
            const a = i * Math.PI / 8, rr = i & 1 ? r * 0.28 : r * (i % 4 === 0 ? 1 : 0.75);
            if (i) cx.lineTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr); else cx.moveTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr);
        }
        cx.closePath(); cx.fill();
    }
}

// Bullet sprite cache: full bullet appearance pre-rendered once per (type, size, quality)
const _bulletSpriteCache = {};
function _getBulletSprite(type, size, gfxLvl) {
    const sz = Math.max(1, Math.round(size));
    const key = type + '_' + sz + '_' + gfxLvl;
    if (_bulletSpriteCache[key]) return _bulletSpriteCache[key];
    const highQ = gfxLvl < 1;
    const pad = Math.ceil(sz * (type === 'sentinel_special' ? 2.2 : 1.6));
    const dim = sz * 2 + pad * 2;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const cx = c.getContext('2d');
    const ctr = dim / 2;
    let grad;
    switch (type) {
        case 'sentinel_special': {
            _bakeSentinelSpear(cx, ctr, sz, highQ);
            break;
        }
        case 'player_charged': {
            // the charged shot gets an extra inner ring to read as a denser shot
            _bakeOrbBullet(cx, ctr, sz, highQ, {
                glow: '100,180,255',
                body: [[0, '#f0f8ff'], [0.35, '#8fcfff'], [0.75, '#2272dd'], [1, '#0a2f80']],
                rim: 'rgba(190,225,255,0.85)', innerRing: 'rgba(255,255,255,0.3)', glint: 'rgba(255,255,255,0.7)',
            });
            break;
        }
        case 'sentinel_auto': case 'sentinel_death': {
            _bakeOrbBullet(cx, ctr, sz, highQ, {
                glow: '0,210,225',
                body: [[0, '#eaffff'], [0.35, '#5ff7ea'], [0.75, '#00a5aa'], [1, '#004a5c']],
                rim: 'rgba(170,255,248,0.8)', glint: 'rgba(225,255,255,0.7)',
            });
            break;
        }
        default: { // player_auto and any unknown type
            _bakeOrbBullet(cx, ctr, sz, highQ, {
                glow: '170,90,255',
                body: [[0, '#f4e6ff'], [0.35, '#c27dff'], [0.75, '#7a12d6'], [1, '#3d0480']],
                rim: 'rgba(222,180,255,0.8)', glint: 'rgba(250,235,255,0.7)',
            });
            break;
        }
    }
    _bulletSpriteCache[key] = c;
    return c;
}

// Spirit bullet sprite cache (full quality, drawn with lighter blendMode)
const _spiritSpriteCache = {};
function _getSpiritSprite(isPhoto, size) {
    const sz = Math.max(1, Math.round(size));
    const key = (isPhoto ? 'ph' : 'sp') + '_' + sz;
    if (_spiritSpriteCache[key]) return _spiritSpriteCache[key];
    const pad = Math.ceil(sz * 1.6);
    const dim = sz * 2 + pad * 2;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const cx = c.getContext('2d');
    const ctr = dim / 2;
    cx.fillStyle = isPhoto ? 'rgba(0,180,60,0.15)' : 'rgba(255,80,200,0.15)';
    cx.beginPath(); cx.arc(ctr, ctr, sz * 1.4, 0, Math.PI * 2); cx.fill();
    const sg = cx.createRadialGradient(ctr - sz * 0.2, ctr - sz * 0.2, 0, ctr, ctr, sz);
    if (isPhoto) {
        sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.3, '#80ff90');
        sg.addColorStop(0.7, '#00aa30'); sg.addColorStop(1, 'rgba(0,40,10,0.5)');
    } else {
        sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.3, '#ff88dd');
        sg.addColorStop(0.7, '#cc00aa'); sg.addColorStop(1, 'rgba(80,0,60,0.5)');
    }
    cx.fillStyle = sg; cx.beginPath(); cx.arc(ctr, ctr, sz, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = isPhoto ? 'rgba(200,255,210,0.55)' : 'rgba(255,220,240,0.55)';
    cx.beginPath(); cx.ellipse(ctr - sz * 0.2, ctr - sz * 0.2, sz * 0.2, sz * 0.12, -0.8, 0, Math.PI * 2); cx.fill();
    _spiritSpriteCache[key] = c;
    return c;
}

// Enemy bullet sprite cache: static body (glow halo, gradient core, outline,
// inner spark, highlight) pre-rendered once per (isLarge, size, quality).
// The pulsing blink ring and the velocity-facing motion trail change every
// frame and stay live in _drawEnemyBullet() instead of being baked here.
const _enemyBulletSpriteCache = {};
function _getEnemyBulletSprite(isLarge, size, gfxLvl) {
    const sz = Math.max(1, Math.round(size));
    const key = (isLarge ? 'L' : 'S') + '_' + sz + '_' + gfxLvl;
    if (_enemyBulletSpriteCache[key]) return _enemyBulletSpriteCache[key];
    const highQ = gfxLvl < 1;
    const pad = Math.ceil(sz * 1.6);
    const dim = sz * 2 + pad * 2;
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const cx = c.getContext('2d');
    const ctr = dim / 2;

    if (highQ) {
        cx.fillStyle = isLarge ? 'rgba(255,100,20,0.22)' : 'rgba(220,0,0,0.2)';
        cx.beginPath(); cx.arc(ctr, ctr, sz * 1.5, 0, Math.PI * 2); cx.fill();
    }
    const bg = cx.createRadialGradient(ctr - sz * 0.25, ctr - sz * 0.25, 0, ctr, ctr, sz);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.25, isLarge ? '#ffaa33' : '#ff4400');
    bg.addColorStop(0.65, isLarge ? '#dd4400' : '#cc0000');
    bg.addColorStop(1, isLarge ? 'rgba(120,30,0,0.8)' : 'rgba(100,0,0,0.8)');
    cx.fillStyle = bg;
    cx.beginPath(); cx.arc(ctr, ctr, sz, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = isLarge ? 'rgba(255,150,50,0.7)' : 'rgba(255,60,20,0.7)';
    cx.lineWidth = 0.8;
    cx.beginPath(); cx.arc(ctr, ctr, sz, 0, Math.PI * 2); cx.stroke();
    if (isLarge) {
        const ig = cx.createRadialGradient(ctr, ctr, 0, ctr, ctr, sz * 0.42);
        ig.addColorStop(0, 'rgba(255,240,100,0.95)');
        ig.addColorStop(1, 'rgba(255,140,0,0.5)');
        cx.fillStyle = ig;
        cx.beginPath(); cx.arc(ctr, ctr, sz * 0.42, 0, Math.PI * 2); cx.fill();
    }
    if (highQ) {
        cx.fillStyle = 'rgba(255,255,200,0.4)';
        cx.beginPath(); cx.ellipse(ctr - sz * 0.28, ctr - sz * 0.28, sz * 0.2, sz * 0.12, -0.8, 0, Math.PI * 2); cx.fill();
    }
    _enemyBulletSpriteCache[key] = c;
    return c;
}

let _duelDimStars = null;
function _drawDuelDimStars(c, deltaTime, W, H) {
    if (!_duelDimStars || _duelDimStars.length !== 28) {
        _duelDimStars = [];
        for (let i = 0; i < 28; i++) {
            _duelDimStars.push({
                x: Math.random() * W,
                y: Math.random() * H,
                vy: 6 + Math.random() * 10,
                r: 0.6 + Math.random() * 0.4,
                alpha: 0.08 + Math.random() * 0.12
            });
        }
    }
    const dt = (deltaTime || 16.67) / 1000;
    c.save();
    c.fillStyle = '#ffffff';
    for (let i = 0; i < _duelDimStars.length; i++) {
        const s = _duelDimStars[i];
        s.y += s.vy * dt;
        if (s.y > H) {
            s.y = 0;
            s.x = Math.random() * W;
        }
        c.globalAlpha = s.alpha;
        c.fillRect(s.x, s.y, s.r, s.r);
    }
    c.restore();
}

function drawSpaceBackground(deltaTime) {
    // PIXI background (background.js) is active: just clear so it shows through
    if (window._bgReady) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (window._runGameMode === 'showdown') {
            ctx.fillStyle = 'rgba(3, 7, 20, 0.22)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        return;
    }
    // Mobile: cache background, redraw every 3 frames
    if (_mobPerf) {
        _bgCacheFrame++;
        const needRedraw = _bgDirty || (_bgCacheFrame % 4 === 0); // % 4 so animated bg elements don't freeze on cache

        if (needRedraw || !_bgOffscreen || _bgOffscreen.width !== canvas.width || _bgOffscreen.height !== canvas.height) {
            // Create or resize offscreen canvas
            if (!_bgOffscreen) _bgOffscreen = document.createElement('canvas');
            _bgOffscreen.width = canvas.width;
            _bgOffscreen.height = canvas.height;
            const oCtx = _bgOffscreen.getContext('2d');
            _drawSpaceBgTo(oCtx, deltaTime, canvas.width, canvas.height);
            _bgDirty = false;
        }
        ctx.drawImage(_bgOffscreen, 0, 0);
        return;
    }
    // PC: draw directly as before
    _drawSpaceBgTo(ctx, deltaTime, canvas.width, canvas.height);
}

function _drawSpaceBgTo(c, deltaTime, W, H) {
    c.fillStyle = '#02020c';
    c.fillRect(0, 0, W, H);

    // Nebula layer: HIGH quality only, generated once and cached
    if (_gfxLevel < 1) {
        if (W > 0 && H > 0 && (!_nebulaCanvas || _nebulaCanvas.width !== W || _nebulaCanvas.height !== H)) {
            _nebulaCanvas = document.createElement('canvas');
            _nebulaCanvas.width = W; _nebulaCanvas.height = H;
            const nc = _nebulaCanvas.getContext('2d');
            const blobs = [
                { x: W * 0.12, y: H * 0.22, r: W * 0.40, col: [70, 20, 140, 0.13] },
                { x: W * 0.82, y: H * 0.72, r: W * 0.44, col: [10, 70, 120, 0.14] },
                { x: W * 0.50, y: H * 0.38, r: W * 0.32, col: [ 0, 95,  80, 0.09] },
                { x: W * 0.22, y: H * 0.80, r: W * 0.29, col: [95, 15,  95, 0.08] },
                { x: W * 0.80, y: H * 0.14, r: W * 0.26, col: [25, 50, 145, 0.11] },
            ];
            for (const b of blobs) {
                if (b.r <= 0) continue;
                const [r, g, bv, a] = b.col;
                const ng = nc.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
                ng.addColorStop(0, `rgba(${r},${g},${bv},${a})`);
                ng.addColorStop(1, 'rgba(0,0,0,0)');
                nc.fillStyle = ng;
                nc.fillRect(0, 0, W, H);
            }
        }
        c.drawImage(_nebulaCanvas, 0, 0);
    }

    const dt = deltaTime ? deltaTime / 16.67 : 1;
    const now = performance.now();

    // Initialise falling stars pool
    if (_fallingStars.length === 0) {
        for (let i = 0; i < 80; i++) {
            _fallingStars.push(_makeFallingStar(W, H, true));
        }
    }

    // Update + draw each falling star
    c.save();
    for (let i = _fallingStars.length - 1; i >= 0; i--) {
        const s = _fallingStars[i];
        s.y += s.vy * dt;
        s.x += s.vx * dt;

        // Reset when off bottom edge
        if (s.y > H + s.len) {
            _fallingStars[i] = _makeFallingStar(W, H, false);
            continue;
        }

        const twinkle = 0.55 + 0.45 * Math.sin(now / 600 + s.phase);
        const alpha = s.brightness * twinkle;

        // Trail line
        const tx = s.x - s.vx * s.len / s.vy;
        const ty = s.y - s.len;

        c.globalAlpha = 0;
        const grad = c.createLinearGradient(tx, ty, s.x, s.y);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(1, s.color);

        c.globalAlpha = alpha;
        c.strokeStyle = grad;
        c.lineWidth = s.size;
        c.beginPath();
        c.moveTo(tx, ty);
        c.lineTo(s.x, s.y);
        c.stroke();

        // Bright head dot
        c.globalAlpha = Math.min(1, alpha * 1.4);
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(s.x, s.y, Math.max(0.3, s.size * 0.6), 0, Math.PI * 2);
        c.fill();
    }
    c.globalAlpha = 1;
    c.restore();

    if (window._runGameMode === 'showdown') {
        c.fillStyle = 'rgba(3, 7, 20, 0.22)';
        c.fillRect(0, 0, W, H);
    }
}

function _makeFallingStar(W, H, initial) {
    const colors = ['#ffffff', '#c8dfff', '#ffe8cc', '#aaddff', '#ffddff'];
    const vy = 1.8 + Math.random() * 5.5;
    const angle = (Math.random() - 0.5) * 0.18; // slight diagonal
    const size = 0.4 + Math.random() * 1.8;
    return {
        x: Math.random() * W,
        y: initial ? Math.random() * H : -(20 + Math.random() * 60),
        vx: Math.sin(angle) * vy,
        vy,
        len: 18 + size * 14 + Math.random() * 30,
        size,
        brightness: 0.35 + Math.random() * 0.65,
        color: colors[Math.floor(Math.random() * colors.length)],
        phase: Math.random() * Math.PI * 2
    };
}

// Commissioned Van Gogh "Starry Night" painting, drawn at low opacity as a
// textured base layer under the procedural swirls/stars below. Falls back
// to the procedural layers alone (already a complete scene on their own)
// until this file actually exists on disk.
const _yogDomainStarryImg = new Image();
_yogDomainStarryImg.src = 'assets/images/game/effects/yog-sothoth-starry-night.jpg';
_yogDomainStarryImg.decode().catch(() => {});

// Yog-Sothoth's domain, painted as a living Van Gogh "The Starry Night":
// thick swirling brushstroke currents, glowing stars with painterly halo
// rings, all in cobalt blue and gold. FULL gets the full scene; MED keeps
// the same elements at a lighter density. Boundary ring, title card and
// player core burst share the classic version's own math (elapsed/
// currentDomainRadius) so the domain's actual expansion timing reads
// identically either way.
function _drawYogSothothDomainMythos() {
    const now = performance.now();
    const elapsed = now - skillShiftChargeStart;
    const maxRadius = Math.hypot(canvas.width, canvas.height);
    const expandT = Math.min(elapsed / 600, 1);
    const easeExpand = 1 - Math.pow(1 - expandT, 3);
    const currentDomainRadius = maxRadius * easeExpand;
    const domainFull = expandT >= 1;
    const cx = player.x, cy = player.y;
    // The clip mask (below) is anchored to the player and expands from them,
    // same as always - but the painting/effects inside it are anchored to a
    // FIXED screen point instead. Anchoring them to cx/cy too used to mean
    // the whole backdrop re-centered on the player every frame; once the
    // player drifted toward an edge, the mask (which reaches the full canvas
    // diagonal once expanded) revealed area the backdrop had never actually
    // been painted into, showing a blank half-screen. A fixed backdrop with
    // a moving "window" (the mask) over it never runs out of canvas.
    const bgCx = canvas.width / 2, bgCy = canvas.height / 2;
    // 0 FULL, 1 MED, 2 LOW, 3 MIN - every section below scales its own
    // element counts off this instead of LOW/MIN falling back to the
    // unrelated old cursed-energy Classic version entirely.
    const tier = _gfxLevel;
    const isFull = tier === 0;
    // fxIn ramps every effect layer in together over the first 300ms instead
    // of most of them waiting behind domainFull (600ms) to pop in all at
    // once - the expanding clip mask already handles hiding what shouldn't
    // be visible yet, so there's no need for a second, more abrupt gate.
    const fxIn = Math.min(1, elapsed / 300);
    const breathe = (0.94 + 0.06 * Math.sin(now / 4000)) * fxIn;

    ctx.save();

    // Cobalt-blue Starry Night sky, not a flat purple wash.
    ctx.beginPath();
    ctx.arc(cx, cy, currentDomainRadius, 0, Math.PI * 2);
    const voidGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, currentDomainRadius);
    voidGrad.addColorStop(0, 'rgba(15,35,80,0.82)');
    voidGrad.addColorStop(0.55, 'rgba(10,20,50,0.90)');
    voidGrad.addColorStop(1, 'rgba(5,10,25,0.97)');
    ctx.fillStyle = voidGrad;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, currentDomainRadius, 0, Math.PI * 2);
    ctx.clip();

    // 0. Painted Starry Night base layer, low opacity. Sized off maxRadius
    // (the screen's own diagonal, a fixed value) with just a small safety
    // margin for the rotation, NOT off currentDomainRadius (which is that
    // same diagonal already, so squaring it up further here used to blow
    // the image up to ~5x the screen and read as an extreme zoomed-in crop
    // instead of the whole painting). A pure rotation around its own pivot
    // barely moves anything near that pivot (zero displacement right at the
    // center), reading as static - orbiting the image's own center on a
    // small radius on top of the rotation keeps the whole frame visibly
    // flowing, not just its outer edge.
    if (_yogDomainStarryImg.complete && _yogDomainStarryImg.naturalWidth) {
        const imgD = maxRadius * 1.1;
        ctx.save();
        // LOW/MIN skip the drift+rotation (a couple of trig calls saved).
        if (tier < 2) {
            const driftAngle = now / 22000;
            const driftR = maxRadius * 0.05;
            ctx.translate(bgCx + Math.cos(driftAngle) * driftR, bgCy + Math.sin(driftAngle) * driftR);
            ctx.rotate(now / 30000);
        } else {
            ctx.translate(bgCx, bgCy);
        }
        // Used to compensate LOW/MIN's missing decoration by bumping this
        // brighter than FULL's own value (0.60/0.65 vs FULL's 0.56) -
        // backwards, and the reported "too bright" tier turned out to be
        // PER (tier 4, mobile-only), which this array didn't even cover:
        // reading index 4 gave undefined, undefined*breathe is NaN, and
        // assigning NaN to globalAlpha is simply ignored by the canvas
        // spec - so PER silently kept whatever alpha was left over from
        // earlier in the frame instead of ever setting its own, which on
        // a weak device with less throttling elsewhere in between draws
        // could land close to fully opaque. Every tier now gets its own
        // real entry, darker as detail drops rather than brighter.
        const imgAlpha = [0.56, 0.46, 0.40, 0.34, 0.28][tier] || 0.28;
        ctx.globalAlpha = imgAlpha * breathe;
        ctx.drawImage(_yogDomainStarryImg, -imgD / 2, -imgD / 2, imgD, imgD);
        ctx.restore();
    }

    // 1. Void brushstroke texture: short curved dabs standing in for the
    // canvas texture of the painting itself, not a flat fill.
    {
        const dabCount = [150, 50, 15, 0][tier];
        for (let i = 0; i < dabCount; i++) {
            const p1 = (Math.sin(i * 11.1) + 1) / 2;
            const p2 = (Math.sin(i * 22.2) + 1) / 2;
            const r = p1 * maxRadius;
            const a = p2 * Math.PI * 2 + (now / 35000);
            const dabX = bgCx + Math.cos(a) * r;
            const dabY = bgCy + Math.sin(a) * r;
            const dabAngle = a + Math.PI / 2 + Math.PI / 8;

            const twinkle = (Math.sin(now / 800 + i) + 1) / 2;
            ctx.globalAlpha = (0.2 + 0.2 * twinkle) * breathe;

            const colors = ['#1a2b5a', '#294382', '#0d1633', '#253e7a'];
            ctx.strokeStyle = colors[i % 4];
            ctx.lineWidth = 4 + p2 * 6;
            ctx.lineCap = 'round';

            const len = 15 + p1 * 20;
            const halfLen = len * 0.5;
            const cosA = Math.cos(dabAngle), sinA = Math.sin(dabAngle);
            const x0 = dabX - cosA * halfLen, y0 = dabY - sinA * halfLen;
            const x1 = dabX + cosA * halfLen, y1 = dabY + sinA * halfLen;
            const cpx = dabX - sinA * (len * 0.2), cpy = dabY + cosA * (len * 0.2);

            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.quadraticCurveTo(cpx, cpy, x1, y1);
            ctx.stroke();
        }
    }

    // 2. Field of small stars, denser toward the edge.
    {
        const smallStarCount = [120, 40, 16, 6][tier];
        ctx.save();
        for (let i = 0; i < smallStarCount; i++) {
            const p1 = (Math.sin(i * 14.5) + 1) / 2;
            const p2 = (Math.sin(i * 39.1) + 1) / 2;
            const rDist = Math.pow(p1, 0.4) * maxRadius;
            const angle = p2 * Math.PI * 2 + now / 45000;
            const sx = bgCx + Math.cos(angle) * rDist;
            const sy = bgCy + Math.sin(angle) * rDist;
            const twinkle = (Math.sin(now / (200 + p1 * 500) + p2 * Math.PI * 2) + 1) / 2;
            ctx.globalAlpha = (0.2 + 0.8 * twinkle) * breathe;
            if (i % 5 === 0) ctx.fillStyle = '#ffdd66';
            else if (i % 7 === 0) ctx.fillStyle = '#aaccff';
            else ctx.fillStyle = '#ffffff';
            const size = 1 + p2 * (isFull ? 2 : 1.5);
            // A third of them get a tiny brush-dash cross instead of a
            // plain dot - a little paint texture even at this small scale.
            if (isFull && i % 3 === 0) {
                ctx.strokeStyle = ctx.fillStyle;
                ctx.lineWidth = Math.max(0.6, size * 0.5);
                ctx.lineCap = 'round';
                const dl = size * 2.2;
                ctx.beginPath();
                ctx.moveTo(sx - dl, sy); ctx.lineTo(sx + dl, sy);
                ctx.moveTo(sx, sy - dl); ctx.lineTo(sx, sy + dl);
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.arc(sx, sy, size, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    // 2b. Flowing current motes: bright particles that actually travel
    // inward along spiral streams (each mote's own radius/angle advance
    // with `now`), instead of a static shape that only rotates as a rigid
    // whole - this is the part that reads as real flow/motion at any zoom.
    if (tier < 2) {
        const moteCount = isFull ? 90 : 32;
        ctx.save();
        for (let i = 0; i < moteCount; i++) {
            const p1 = (Math.sin(i * 17.3) + 1) / 2;
            const p2 = (Math.sin(i * 51.7) + 1) / 2;
            const cycle = 5000 + p1 * 6000;
            const phase = ((now + p2 * cycle) % cycle) / cycle; // 0 at the edge, 1 at the core
            const startR = maxRadius * (0.5 + p1 * 0.6);
            const rr = startR * (1 - phase);
            const spiralTurns = 2.2 + p2 * 2.2;
            const angle = p2 * Math.PI * 2 + phase * Math.PI * 2 * spiralTurns;
            const mx = bgCx + Math.cos(angle) * rr;
            const my = bgCy + Math.sin(angle) * rr * 0.85;
            const moteAlpha = Math.sin(phase * Math.PI) * 0.9 * breathe;
            const moteSize = (isFull ? 1.4 : 1.1) + p1 * 2.2;
            ctx.globalAlpha = moteAlpha;
            ctx.fillStyle = i % 4 === 0 ? '#ffe08c' : '#8cbcfc';
            // No shadowBlur here - up to 90 of these drawn every frame (plus
            // their trail stroke below), and a blurred glow per mote was
            // costly enough on its own to trip the FPS-based auto-downgrade
            // mid-fight, stripping away the hero elements below that
            // actually need the budget (moon, big stars, Great Spiral).
            ctx.beginPath(); ctx.arc(mx, my, moteSize, 0, Math.PI * 2); ctx.fill();

            // Short trailing streak along the direction of travel, sells the flow
            const trailAng = angle - Math.PI / 2 * Math.sign(spiralTurns);
            const trailLen = moteSize * 3.5;
            ctx.globalAlpha = moteAlpha * 0.5;
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = moteSize * 0.6;
            ctx.beginPath();
            ctx.moveTo(mx, my);
            ctx.lineTo(mx + Math.cos(trailAng) * trailLen, my + Math.sin(trailAng) * trailLen * 0.85);
            ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    // 3. Swirling sky currents: thick overlapping brush-dab arms curling
    // outward, standing in for the warped-space rings.
    if (tier < 3) {
        const arms = isFull ? 3 : 1;
        for (let arm = 0; arm < arms; arm++) {
            ctx.save();
            ctx.translate(bgCx, bgCy);
            const armRot = now / (14000 + arm * 2000);
            ctx.rotate(armRot + (Math.PI * 2 / arms) * arm);

            const strokeCount = [60, 30, 12, 0][tier];
            for (let i = 0; i < strokeCount; i++) {
                // Starts at 0.12 instead of 0 so every arm's dabs don't all
                // converge into one dense overlapping knot right at the origin.
                const t = 0.12 + (i / strokeCount) * 0.88;
                const angle = t * Math.PI * 2.2;
                const radius = t * maxRadius * 1.1;
                const p1 = (Math.sin(i * 12.3) + 1) / 2;
                const p2 = (Math.sin(i * 45.6) + 1) / 2;
                const rOffset = (p1 - 0.5) * (maxRadius * 0.3);
                const finalR = Math.max(0, radius + rOffset);
                const px = Math.cos(angle) * finalR;
                const py = Math.sin(angle) * finalR;

                const tangent = angle + Math.PI / 2 + Math.PI / 6;
                const dabAng = tangent + (p2 - 0.5) * 0.5;
                const cosD = Math.cos(dabAng), sinD = Math.sin(dabAng);

                // Mostly cobalt blue, with an occasional warm ochre stroke
                // mixed in (real impasto Starry Nights always bleed a little
                // warmth into the blue currents, never pure monochrome).
                const colors = ['#295f9c', '#3c7cd4', '#599df2', '#8cbcfc', '#153663', '#4da6ff'];
                const warmColors2 = ['#c99a4a', '#e0b25e'];
                ctx.strokeStyle = (i % 9 === 0) ? warmColors2[Math.floor(i / 9) % 2] : colors[i % colors.length];
                ctx.lineWidth = 10 + p1 * 14;
                ctx.lineCap = 'round';
                ctx.globalAlpha = (0.58 + 0.42 * Math.sin(now / 600 + i)) * breathe;

                const len = 35 + p2 * 45;
                const halfLen = len * 0.5;
                const x0 = px - cosD * halfLen, y0 = py - sinD * halfLen;
                const x1 = px + cosD * halfLen, y1 = py + sinD * halfLen;
                const cpx = px + sinD * (len * 0.3), cpy = py - cosD * (len * 0.3);

                ctx.beginPath();
                ctx.moveTo(x0, y0);
                ctx.quadraticCurveTo(cpx, cpy, x1, y1);
                ctx.stroke();

                // Impasto highlight: a thin bright core down the middle of
                // the stroke, like paint caught in raking light. Skipped on
                // LOW - a second stroke() per dab isn't worth it there.
                if (tier < 2) {
                    ctx.strokeStyle = 'rgba(220,235,255,0.55)';
                    ctx.lineWidth = Math.max(1, (10 + p1 * 14) * 0.28);
                    const hx0 = px + cosD * (-len * 0.3) + sinD * (len * 0.06);
                    const hy0 = py + sinD * (-len * 0.3) - cosD * (len * 0.06);
                    const hx1 = px + cosD * (len * 0.3) + sinD * (len * 0.06);
                    const hy1 = py + sinD * (len * 0.3) - cosD * (len * 0.06);
                    const hcpx = px + sinD * (len * 0.28), hcpy = py - cosD * (len * 0.28);
                    ctx.beginPath();
                    ctx.moveTo(hx0, hy0);
                    ctx.quadraticCurveTo(hcpx, hcpy, hx1, hy1);
                    ctx.stroke();
                }
            }
            ctx.restore();
        }
    }

    // 3c. Cypress tree silhouette, the reference painting's signature dark
    // foreground shape, built from many layered curved brush strands instead
    // of a flat solid outline - fills what was previously a bare stretch of
    // sky with a real painted element instead of leaving it empty.
    if (tier < 2) {
        const treeX = bgCx - canvas.width * 0.34;
        const treeBaseY = bgCy + canvas.height * 0.55;
        const treeH = canvas.height * 0.62;
        ctx.save();
        ctx.translate(treeX, treeBaseY);
        ctx.rotate(Math.sin(now / 3000) * 0.02);
        const strandCount = isFull ? 26 : 14;
        for (let i = 0; i < strandCount; i++) {
            const p1 = (Math.sin(i * 21.3) + 1) / 2;
            const p2 = (Math.sin(i * 47.9) + 1) / 2;
            const strandH = treeH * (0.35 + p1 * 0.65);
            const baseX = (p2 - 0.5) * treeH * 0.16;
            const sway = Math.sin(now / (2200 + i * 90) + i) * treeH * 0.03;
            ctx.globalAlpha = (0.55 + p1 * 0.3) * breathe;
            ctx.strokeStyle = i % 5 === 0 ? '#0d2b28' : (i % 3 === 0 ? '#173f3a' : '#0a1f30');
            ctx.lineWidth = 3 + p2 * 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(baseX, 0);
            ctx.quadraticCurveTo(baseX + sway, -strandH * 0.55, baseX * 0.3 + sway * 0.6, -strandH);
            ctx.stroke();
        }
        // Brighter strokes along the strands, moonlight catching the edges.
        if (isFull) {
            for (let h = 0; h < 5; h++) {
                const p1 = (Math.sin(h * 33.1) + 1) / 2;
                const hH = treeH * (0.4 + p1 * 0.5);
                ctx.globalAlpha = 0.25 * breathe;
                ctx.strokeStyle = '#2f6b5e';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo((p1 - 0.5) * treeH * 0.1, -hH * 0.2);
                ctx.quadraticCurveTo((p1 - 0.3) * treeH * 0.14, -hH * 0.6, (p1 - 0.5) * treeH * 0.08, -hH);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    // 3d. Distant hillside village with a church spire, the reference
    // painting's other signature shape, balancing the cypress on the
    // opposite side so the right half of the sky isn't left bare.
    if (tier < 2) {
        const villX = bgCx + canvas.width * 0.30;
        const villBaseY = bgCy + canvas.height * 0.52;
        ctx.save();
        ctx.translate(villX, villBaseY);

        const roofCount = isFull ? 7 : 4;
        for (let i = 0; i < roofCount; i++) {
            const p1 = (Math.sin(i * 17.7) + 1) / 2;
            const p2 = (Math.sin(i * 39.1) + 1) / 2;
            const rx = (i - roofCount / 2) * (canvas.width * 0.028) + (p2 - 0.5) * 10;
            const rw = canvas.width * (0.02 + p1 * 0.018);
            const rh = canvas.height * (0.03 + p1 * 0.035);
            ctx.globalAlpha = (0.55 + p1 * 0.3) * breathe;
            ctx.fillStyle = i % 3 === 0 ? '#0d2b28' : (i % 2 === 0 ? '#173f3a' : '#0a1f30');
            ctx.beginPath();
            ctx.moveTo(rx - rw / 2, 0);
            ctx.lineTo(rx - rw / 2, -rh);
            ctx.lineTo(rx, -rh - rw * 0.5);
            ctx.lineTo(rx + rw / 2, -rh);
            ctx.lineTo(rx + rw / 2, 0);
            ctx.closePath();
            ctx.fill();

            // A warm little window light in a few of the roofs.
            if (isFull && i % 2 === 0) {
                ctx.globalAlpha = (0.5 + 0.3 * Math.sin(now / 900 + i)) * breathe;
                ctx.fillStyle = '#ffdd88';
                ctx.beginPath();
                ctx.arc(rx, -rh * 0.4, rw * 0.12, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Church spire, taller and centered, the tallest silhouette in the cluster.
        const spireH = canvas.height * 0.16;
        const spireW = canvas.width * 0.022;
        ctx.globalAlpha = 0.75 * breathe;
        ctx.fillStyle = '#0a1f30';
        ctx.beginPath();
        ctx.moveTo(-spireW / 2, 0);
        ctx.lineTo(-spireW / 2, -spireH * 0.55);
        ctx.lineTo(0, -spireH);
        ctx.lineTo(spireW / 2, -spireH * 0.55);
        ctx.lineTo(spireW / 2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // 3e. A smaller, playful accent vortex in a joyful multicolor palette
    // (the Great Spiral below is cobalt-only), filling the otherwise-bare
    // sky in the upper-right, under where the HUD numbers sit.
    if (isFull) {
        const avX = bgCx + canvas.width * 0.36, avY = bgCy - canvas.height * 0.28;
        ctx.save();
        ctx.translate(avX, avY);
        ctx.rotate(now / 9000);

        const avColors = ['#ffd76b', '#ff8fa3', '#7ee3c9', '#c299fc', '#ffb066'];
        const segCount = 22;
        for (let i = 0; i < segCount; i++) {
            const t = 0.08 + (i / segCount) * 0.92;
            const angle = t * Math.PI * 2 * 2.6;
            const radius = t * canvas.width * 0.09;
            const px = Math.cos(angle) * radius, py = Math.sin(angle) * radius * 0.85;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(angle + Math.PI / 2);
            ctx.strokeStyle = avColors[i % avColors.length];
            ctx.lineWidth = 4 + (i % 3) * 1.5;
            ctx.lineCap = 'round';
            ctx.globalAlpha = (0.55 + 0.35 * Math.sin(now / 500 + i)) * breathe;
            const len = 14 + (i % 4) * 5;
            ctx.beginPath();
            ctx.moveTo(-len / 2, 0);
            ctx.quadraticCurveTo(0, -len * 0.35, len / 2, 0);
            ctx.stroke();
            ctx.restore();
        }

        // A bright little core, like a captured star at the swirl's center.
        const coreR = canvas.width * 0.012;
        const coreG = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 3);
        coreG.addColorStop(0, `rgba(255,246,214,${0.9 * breathe})`);
        coreG.addColorStop(1, 'rgba(255,246,214,0)');
        ctx.fillStyle = coreG;
        ctx.beginPath(); ctx.arc(0, 0, coreR * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${0.85 * breathe})`;
        ctx.beginPath(); ctx.arc(0, 0, coreR, 0, Math.PI * 2); ctx.fill();

        ctx.restore();
    }

    // 3b. Great Spiral centerpiece: one big continuous painted spiral arm,
    // the single dominant swirl the real painting is built around, distinct
    // from the many small scattered dab-arms above.
    if (isFull) {
        // Offset from canvas dimensions, not maxRadius (the diagonal),
        // so the anchor point itself always stays on-screen at any aspect ratio.
        const gsCx = bgCx + canvas.width * 0.09, gsCy = bgCy + canvas.height * 0.03;
        ctx.save();
        ctx.translate(gsCx, gsCy);
        ctx.rotate(now / 26000);

        const turns = 2.3, maxR = maxRadius * 0.32, segs = 90;
        const spiralPath = (rMul) => {
            ctx.beginPath();
            for (let s = 0; s <= segs; s++) {
                const t = s / segs;
                const a = t * Math.PI * 2 * turns;
                const r = t * maxR * rMul;
                const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.9;
                s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
        };

        ctx.globalAlpha = 0.5 * breathe;
        ctx.strokeStyle = '#2b4f8c';
        ctx.lineWidth = maxRadius * 0.018;
        ctx.lineCap = 'round';
        spiralPath(1);
        ctx.stroke();

        // soft glowing outer aura stroke without software shadowBlur
        ctx.strokeStyle = 'rgba(63, 111, 196, 0.28)';
        ctx.lineWidth = maxRadius * 0.034;
        spiralPath(1);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(170,205,255,0.5)';
        ctx.lineWidth = Math.max(1.5, maxRadius * 0.006);
        spiralPath(0.92);
        ctx.stroke();

        ctx.globalAlpha = 0.7 * breathe;
        ctx.fillStyle = '#ffdf9a';
        ctx.beginPath(); ctx.arc(0, 0, maxRadius * 0.012, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 223, 154, 0.32)';
        ctx.beginPath(); ctx.arc(0, 0, maxRadius * 0.024, 0, Math.PI * 2); ctx.fill();

        ctx.restore();
    }

    // 4. Huge glowing stars with thick, dashed painterly halo rings, one
    // dedicated cool-toned star among the warm ones as an accent. MIN
    // skips these entirely and relies on the small-star field alone.
    if (tier < 3) {
        const bigStarCount = [4, 2, 1][tier];
        for (let i = 0; i < bigStarCount; i++) {
            const p1 = (Math.sin(i * 7.1) + 1) / 2;
            const p2 = (Math.sin(i * 13.2) + 1) / 2;
            const r = maxRadius * (0.25 + p1 * 0.55);
            const angle = (i * Math.PI * 2 / bigStarCount) + p2 + now / (18000 + i * 4000);
            const sx = bgCx + Math.cos(angle) * r;
            const sy = bgCy + Math.sin(angle) * r;

            ctx.save();
            ctx.translate(sx, sy);

            const ringCount = [5, 3, 2][tier];
            const isCool = (i === 1);

            for (let rIdx = ringCount; rIdx > 0; rIdx--) {
                const ringScale = rIdx * (isFull ? 20 : 16);
                ctx.save();
                ctx.rotate(now / (2500 + rIdx * 400) * (rIdx % 2 === 0 ? 1 : -1));

                const tOpacity = 0.9 - (rIdx / ringCount) * 0.7;
                ctx.globalAlpha = tOpacity * breathe;

                if (isCool) {
                    const coolColors = ['#ffffff', '#bbddff', '#77aaff', '#4477ee', '#2255cc'];
                    ctx.strokeStyle = coolColors[(rIdx - 1) % coolColors.length];
                } else {
                    const warmColors = ['#ffffff', '#ffeedd', '#ffcc55', '#ffaa22', '#ee7711'];
                    ctx.strokeStyle = warmColors[(rIdx - 1) % warmColors.length];
                }

                ctx.lineWidth = 7 + Math.sin(now / 500 + i + rIdx) * 3;

                ctx.setLineDash([14 + rIdx * 6, 8 + rIdx * 4]);
                ctx.lineCap = 'round';

                const segs = 24;
                ctx.beginPath();
                for (let s = 0; s <= segs; s++) {
                    const a = (s / segs) * Math.PI * 2;
                    const dist = ringScale + Math.sin(a * 4 + now / 700 + i) * (rIdx * 1.5);
                    const px = Math.cos(a) * dist;
                    const py = Math.sin(a) * dist;
                    if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.stroke();
                ctx.restore();
            }

            ctx.beginPath();
            ctx.arc(0, 0, 8 + p1 * 5, 0, Math.PI * 2);
            ctx.fillStyle = isCool ? '#ffffff' : '#ffffee';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(0, 0, (8 + p1 * 5) * 2.2, 0, Math.PI * 2);
            ctx.fillStyle = isCool ? 'rgba(170, 204, 255, 0.35)' : 'rgba(255, 221, 102, 0.35)';
            ctx.fill();

            // Radiating light spikes, a classic star-burst so the core reads
            // as a light source rather than a flat dot.
            const rayColor = isCool ? '#cfe4ff' : '#ffe6a0';
            const rayCount = [8, 4, 4][tier];
            const rayPulse = 0.6 + 0.4 * Math.sin(now / 450 + i);
            ctx.save();
            ctx.rotate(now / 6000 * (isCool ? -1 : 1));
            ctx.strokeStyle = rayColor;
            ctx.lineCap = 'round';
            for (let ry = 0; ry < rayCount; ry++) {
                const ra = (ry / rayCount) * Math.PI * 2;
                const rLen = (26 + p2 * 18) * (isFull ? 1 : 0.7) * rayPulse;
                ctx.globalAlpha = (ry % 2 === 0 ? 0.68 : 0.42) * rayPulse * breathe;
                ctx.lineWidth = ry % 2 === 0 ? 2.5 : 1.3;
                ctx.beginPath();
                ctx.moveTo(Math.cos(ra) * (10 + p1 * 5), Math.sin(ra) * (10 + p1 * 5));
                ctx.lineTo(Math.cos(ra) * rLen, Math.sin(ra) * rLen);
                ctx.stroke();
            }
            ctx.restore();

            // Orbiting sparkle motes, small shimmer circling the star.
            if (isFull) {
                const sparkleCount = 6;
                for (let sp = 0; sp < sparkleCount; sp++) {
                    const spAngle = (sp / sparkleCount) * Math.PI * 2 + now / (1600 + sp * 90);
                    const spR = 30 + (sp % 3) * 10;
                    const spx = Math.cos(spAngle) * spR, spy = Math.sin(spAngle) * spR * 0.8;
                    const spTwinkle = (Math.sin(now / 250 + sp * 2) + 1) / 2;
                    ctx.globalAlpha = spTwinkle * 0.8 * breathe;
                    ctx.fillStyle = rayColor;
                    ctx.beginPath(); ctx.arc(spx, spy, 1.4, 0, Math.PI * 2); ctx.fill();
                }
            }

            ctx.shadowBlur = 0;
            ctx.restore();
        }
    }

    // 4c. Crescent moon, the Starry Night's signature piece: a single fixed
    // glowing feature distinct from the round stars, with its own soft halo.
    if (isFull) {
        // Offset from canvas dimensions, not maxRadius (the diagonal),
        // so the anchor point itself always stays on-screen at any aspect ratio.
        const moonX = bgCx - canvas.width * 0.22, moonY = bgCy - canvas.height * 0.26;
        const moonR = maxRadius * 0.075;
        const moonPulse = 0.85 + 0.15 * Math.sin(now / 2200);

        ctx.save();
        ctx.translate(moonX, moonY);

        // Soft halo behind the crescent
        const haloG = ctx.createRadialGradient(0, 0, moonR * 0.5, 0, 0, moonR * 3.4);
        haloG.addColorStop(0, `rgba(255,238,190,${0.42 * breathe * moonPulse})`);
        haloG.addColorStop(1, 'rgba(255,238,190,0)');
        ctx.fillStyle = haloG;
        ctx.beginPath(); ctx.arc(0, 0, moonR * 3.4, 0, Math.PI * 2); ctx.fill();

        // Swirling corona: curved brushstroke bands curling around the
        // moon like the real painting's halo, not a UI-style dashed ring.
        const coronaBands = 5;
        for (let b = 0; b < coronaBands; b++) {
            const p1 = (Math.sin(b * 27.4) + 1) / 2;
            const p2 = (Math.sin(b * 61.8) + 1) / 2;
            const bandR = moonR * (1.5 + b * 0.42);
            const spin = now / (5000 + b * 1400) * (b % 2 === 0 ? 1 : -1);
            const sweep = Math.PI * (0.9 + p1 * 0.6);
            const startA = spin + p2 * Math.PI * 2;
            ctx.save();
            ctx.globalAlpha = (0.5 - b * 0.06) * breathe;
            ctx.strokeStyle = b % 2 === 0 ? '#ffe9b0' : '#fff3d0';
            ctx.lineWidth = moonR * (0.16 - b * 0.015);
            ctx.lineCap = 'round';
            if (!_mobPerf) { ctx.shadowColor = '#ffdf8a'; ctx.shadowBlur = 10; }
            const segs = 20;
            ctx.beginPath();
            for (let s = 0; s <= segs; s++) {
                const a = startA + (s / segs) * sweep;
                const wob = Math.sin(a * 3 + now / 900) * moonR * 0.06;
                const rr = bandR + wob;
                const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
                s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
        }

        // The crescent shape, clipped, then filled with real painted
        // texture instead of one flat color - the flat fill was the one
        // vector-smooth shape in an otherwise all-painterly scene.
        ctx.save();
        if (!_mobPerf) { ctx.shadowColor = '#ffdf8a'; ctx.shadowBlur = 22; }
        ctx.beginPath();
        ctx.arc(0, 0, moonR, Math.PI * 0.5, Math.PI * 1.5, false);
        ctx.arc(moonR * 0.55, 0, moonR * 0.92, Math.PI * 1.5, Math.PI * 0.5, true);
        ctx.closePath();
        ctx.globalAlpha = breathe;
        ctx.fillStyle = '#fff3d0';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.clip();

        // Layered curved strokes across the clipped crescent - actual
        // impasto brushwork instead of a flat wash underneath it.
        const moonTones = ['#ffedc2', '#fff6de', '#ffe4a6', '#fffaf0', '#ffdf95'];
        for (let m = 0; m < 9; m++) {
            const p1 = (Math.sin(m * 31.7) + 1) / 2;
            const p2 = (Math.sin(m * 58.2) + 1) / 2;
            const my = -moonR * 0.9 + p1 * moonR * 1.8;
            const mLen = moonR * (1.1 + p2 * 0.7);
            const mx0 = -moonR * 0.3 + (p2 - 0.5) * moonR * 0.6;
            ctx.globalAlpha = (0.35 + p1 * 0.35) * breathe;
            ctx.strokeStyle = moonTones[m % moonTones.length];
            ctx.lineWidth = moonR * (0.14 + p2 * 0.1);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(mx0, my);
            ctx.quadraticCurveTo(mx0 + mLen * 0.5, my - moonR * 0.12, mx0 + mLen, my);
            ctx.stroke();
        }

        // Bright impasto highlight near the crescent's inner rim
        ctx.globalAlpha = 0.6 * breathe;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = moonR * 0.06;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-moonR * 0.15, -moonR * 0.6);
        ctx.quadraticCurveTo(moonR * 0.1, 0, -moonR * 0.15, moonR * 0.6);
        ctx.stroke();

        ctx.restore();
    }

    // 4d. A hand-painted starburst: unlike the halo-ring stars above (smooth
    // dashed circles), this one is actually built from many short individual
    // brush dashes radiating outward at uneven lengths/angles, matching how
    // the smaller stars are textured in the real reference painting.
    if (isFull) {
        // Offset from canvas dimensions directly, not maxRadius (the full
        // diagonal - a fraction of that easily overshoots past the visible
        // canvas height and put this star below the bottom edge, unseen).
        // Two of them, mirrored left/right, so both sides of the sky carry
        // a hand-painted star instead of only the left half.
        const spots = [
            { x: bgCx - canvas.width * 0.16, y: bgCy + canvas.height * 0.27, seed: 0 },
            { x: bgCx + canvas.width * 0.30, y: bgCy - canvas.height * 0.06, seed: 40 },
        ];
        for (const spot of spots) {
            const bsX = spot.x, bsY = spot.y;
            const dashCount = 22;
            ctx.save();
            ctx.translate(bsX, bsY);
            ctx.rotate(now / 15000 + spot.seed);
            for (let d = 0; d < dashCount; d++) {
                const p1 = (Math.sin((d + spot.seed) * 19.7) + 1) / 2;
                const p2 = (Math.sin((d + spot.seed) * 63.4) + 1) / 2;
                const da = (d / dashCount) * Math.PI * 2 + (p1 - 0.5) * 0.35;
                const inner = maxRadius * 0.006 + p2 * maxRadius * 0.004;
                const outer = inner + maxRadius * (0.012 + p1 * 0.02);
                ctx.save();
                ctx.rotate(da);
                ctx.globalAlpha = (0.55 + 0.35 * p2) * breathe;
                ctx.strokeStyle = d % 6 === 0 ? '#bfe3ff' : '#ffe9b0';
                ctx.lineWidth = 2 + p1 * 2.5;
                ctx.lineCap = 'round';
                // No shadowBlur on the individual dashes - 22 per star, 2
                // stars, every frame; the bright core below (which does
                // keep its blur) already sells the glow.
                ctx.beginPath();
                ctx.moveTo(inner, 0);
                ctx.lineTo(outer, 0);
                ctx.stroke();
                ctx.restore();
            }
            ctx.globalAlpha = 0.9 * breathe;
            ctx.fillStyle = '#fff6de';
            if (!_mobPerf) { ctx.shadowColor = '#ffe9b0'; ctx.shadowBlur = 18; }
            ctx.beginPath(); ctx.arc(0, 0, maxRadius * 0.01, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.restore();
        }
    }

    // 4e. Shooting stars: two bright comets streak across the sky on
    // staggered, independent cycles, alternating gold/blue tails for extra
    // color variety, drawn last so they read on top of everything else.
    if (tier < 3) {
        const allComets = [
            { cycle: 7000, offset: 0, headColor: '255,255,255', tailColor: '255,224,150' },
            { cycle: 9000, offset: 4200, headColor: '210,230,255', tailColor: '140,190,255' },
        ];
        const comets = tier < 2 ? allComets : allComets.slice(0, 1);
        for (const comet of comets) {
            const t = (now + comet.offset) % comet.cycle;
            const shootT = t / comet.cycle;
            if (shootT >= 0.25) continue;
            const shootSeed = Math.floor((now + comet.offset) / comet.cycle);
            const travel = shootT / 0.25;
            const rnd = (n) => Math.abs(Math.sin(shootSeed * 12.9898 + n * 78.233) % 1);
            const pathAngle = rnd(comet.offset + 1) * Math.PI * 2;
            const startR = maxRadius * 0.05, endR = maxRadius * 0.85;
            const curR = startR + (endR - startR) * travel;
            const hx = bgCx + Math.cos(pathAngle) * curR;
            const hy = bgCy + Math.sin(pathAngle) * curR * 0.8;
            const tailLen = maxRadius * 0.12;
            const tailAngle = pathAngle + Math.PI;
            const tx = hx + Math.cos(tailAngle) * tailLen, ty = hy + Math.sin(tailAngle) * tailLen * 0.8;
            const fadeAlpha = Math.sin(travel * Math.PI);

            ctx.save();
            ctx.globalAlpha = fadeAlpha * breathe;
            const grad = ctx.createLinearGradient(hx, hy, tx, ty);
            grad.addColorStop(0, `rgba(${comet.headColor},0.95)`);
            grad.addColorStop(1, `rgba(${comet.tailColor},0)`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            if (!_mobPerf) { ctx.shadowColor = `rgb(${comet.headColor})`; ctx.shadowBlur = 10; }
            ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
            ctx.fillStyle = `rgb(${comet.headColor})`;
            ctx.shadowBlur = _mobPerf ? 0 : 14;
            ctx.beginPath(); ctx.arc(hx, hy, 2.2, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.restore();
        }
    }

    ctx.restore(); // undo domain clip

    // 5. Boundary wall, recolored cobalt/gold to match the new palette.
    if (!domainFull) {
        ctx.lineWidth = 16;
        ctx.strokeStyle = 'rgba(50,100,255,0.9)';
        if (!_mobPerf) { ctx.shadowColor = '#3264ff'; ctx.shadowBlur = 46; }
        ctx.beginPath(); ctx.arc(cx, cy, currentDomainRadius, 0, Math.PI * 2); ctx.stroke();
        const shockR = currentDomainRadius + 12 * (1 - expandT);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = `rgba(255,255,255,${(1 - expandT) * 0.9})`;
        if (!_mobPerf) ctx.shadowBlur = 12;
        if (shockR > 0) { ctx.beginPath(); ctx.arc(cx, cy, shockR, 0, Math.PI * 2); ctx.stroke(); }
        ctx.shadowBlur = 0;
    } else {
        const wallPulse = 0.6 + 0.4 * Math.sin(now / 280);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(now / 8000);
        // One dashed stroke around the whole ring instead of 24 separate
        // blurred arc segments - same segmented look (dash/gap lengths
        // match the old per-segment angles), but a single blurred draw
        // call instead of 24 every frame for the whole domain duration.
        const wallSegs = 24;
        const wallR = maxRadius * 0.998;
        const segAngle = Math.PI / (wallSegs * 0.6);
        const gapAngle = (Math.PI * 2 / wallSegs) - segAngle;
        ctx.strokeStyle = `rgba(200,170,60,${wallPulse * 0.8})`;
        ctx.lineWidth = 8;
        if (!_mobPerf) { ctx.shadowColor = '#e8c060'; ctx.shadowBlur = 16; }
        ctx.setLineDash([wallR * segAngle, wallR * gapAngle]);
        ctx.beginPath(); ctx.arc(0, 0, wallR, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.shadowBlur = 0;
    }

    // 6. Title card, recolored gold/cobalt, text unchanged.
    {
        const textT = Math.min(elapsed / 200, 1) * Math.max(0, 1 - (elapsed - 200) / 1500);
        if (textT > 0.02) {
            ctx.save();
            ctx.globalAlpha = textT * 0.38;
            ctx.font = 'bold 130px serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffcc44';
            if (!_mobPerf) { ctx.shadowColor = '#cc8800'; ctx.shadowBlur = 40; }
            ctx.fillText('律域展開', cx, cy - 30);

            ctx.globalAlpha = textT * 0.92;
            if (!_mobPerf) { ctx.shadowColor = '#5588ff'; ctx.shadowBlur = 22; }
            ctx.font = 'bold 32px "Arial Black", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('YOG-SOTHOTH', cx, cy - 72);

            ctx.font = 'italic 14px monospace';
            ctx.fillStyle = '#aaccff';
            if (!_mobPerf) ctx.shadowBlur = 10;
            ctx.fillText('Bành trướng lãnh địa', cx, cy - 46);
            ctx.restore();
        }
    }

    // 7. Core burst at the player, recolored gold/cobalt.
    {
        const coreSize = 22 + 10 * Math.sin(now / 160);
        const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreSize * 2.2);
        coreGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
        coreGrad.addColorStop(0.15, 'rgba(255,210,100,0.85)');
        coreGrad.addColorStop(0.4, 'rgba(80,130,255,0.55)');
        coreGrad.addColorStop(0.75, 'rgba(20,50,150,0.25)');
        coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = coreGrad;
        ctx.globalAlpha = Math.min(elapsed / 200, 1);
        ctx.beginPath(); ctx.arc(cx, cy, coreSize * 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
    }

    ctx.restore();
}

// Every tier gets the Van Gogh Starry Night treatment now - the function
// scales its own element counts down per tier internally instead of
// LOW/MIN falling back to the old, unrelated cursed-energy Classic version.
// _drawYogSothothDomainClassic() is kept below, unused, in case it's ever
// wanted back for a specific tier.
function drawYogSothothDomain() {
    _drawYogSothothDomainMythos();
}

// Teleport control hint: a real DOM pill (#yog-teleport-hint, index.html),
// same small floating-pill language the game already uses elsewhere (see
// #position-peek-hint), instead of canvas text - it sits above the canvas
// natively with no z-order juggling needed, and its own CSS keeps it small
// and translucent enough to never fully hide an enemy or the backdrop
// behind it. Toggled here each frame rather than at the domain's various
// activation/deactivation sites, so it can't drift out of sync with any of them.
function _drawYogShiftTeleportHint() {
    const hintEl = document.getElementById('yog-teleport-hint');
    if (!hintEl) return;
    const isShiftActive = skillShiftActive || (typeof window !== 'undefined' && window._runGameMode === 'showdown' && window._duelSession && window._duelSession.shiftActive);
    if (!(gameState === "playing" && isShiftActive)) { hintEl.style.display = 'none'; return; }
    const elapsed = performance.now() - skillShiftChargeStart;
    if (elapsed < 600) { hintEl.style.display = 'none'; return; } // wait for the domain's own expand-in
    hintEl.style.display = 'block';
    hintEl.style.opacity = Math.min(1, (elapsed - 600) / 400);
}

// Suspended brass pocket watch, the domain's "time" motif made literal.
// Used to be drawn inside _drawYogSothothDomainMythos() itself, last in
// its clipped painting pass, fine against the rest of the backdrop, but
// still only the topmost of THAT one pass, drawn early in the frame
// (see the call site near the top of the main render loop). Anything
// drawn afterward, enemies, bullets, particles, still rendered over
// it. Now its own function, called dead last in the frame (see the call
// site near the bottom, right by _drawYogShiftTeleportHint), so nothing
// in the scene can ever cover it.
function _drawYogShiftPocketWatch() {
    const isShiftActive = skillShiftActive || (typeof window !== 'undefined' && window._runGameMode === 'showdown' && window._duelSession && window._duelSession.shiftActive);
    if (!(gameState === "playing" && isShiftActive)) return;
    if (_gfxLevel !== 0) return; // FULL tier only, same as the rest of the domain's showcase detail
    const now = performance.now();
    const elapsed = now - skillShiftChargeStart;
    // No hard time gate here - fxIn alone (same 300ms ramp every other
    // domain element uses) fades it in from elapsed=0, so it opens up
    // together with the rest of the scene instead of popping in at full
    // brightness 300ms after everything else already finished fading in.
    const fxIn = Math.min(1, elapsed / 300);
    const breathe = (0.94 + 0.06 * Math.sin(now / 4000)) * fxIn;
    const bgCx = canvas.width / 2, bgCy = canvas.height / 2;

    const pwX = bgCx + canvas.width * 0.38, pwY = bgCy + canvas.height * 0.22;
    const pwR = canvas.width * 0.04;
    const sway = Math.sin(now / 2600) * 0.1;
    ctx.save();
    ctx.translate(pwX, pwY);

    // Outer glow halo, pulsing - sells "this thing bends time around
    // it" before a single gear is even visible.
    const haloPulse = 0.6 + 0.4 * Math.sin(now / 1400);
    const haloG = ctx.createRadialGradient(0, 0, 0, 0, 0, pwR * 2.6);
    haloG.addColorStop(0, `rgba(255,214,120,${0.35 * haloPulse * breathe})`);
    haloG.addColorStop(0.5, `rgba(200,150,60,${0.16 * haloPulse * breathe})`);
    haloG.addColorStop(1, 'rgba(200,150,60,0)');
    ctx.fillStyle = haloG;
    ctx.beginPath(); ctx.arc(0, 0, pwR * 2.6, 0, Math.PI * 2); ctx.fill();

    // Orbiting motes of gold dust, like the watch is actively pulling
    // time (and light) in around itself.
    const moteCount = 7;
    for (let m = 0; m < moteCount; m++) {
        const mAng = now / 1800 + (m / moteCount) * Math.PI * 2;
        const mR = pwR * (1.35 + 0.25 * Math.sin(now / 700 + m * 2));
        const mx = Math.cos(mAng) * mR, my = Math.sin(mAng) * mR * 0.9;
        const mAlpha = (0.4 + 0.4 * Math.sin(now / 500 + m)) * breathe;
        ctx.fillStyle = `rgba(255,224,150,${mAlpha})`;
        if (!_mobPerf) { ctx.shadowColor = '#ffdd88'; ctx.shadowBlur = 6; }
        ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
    }

    ctx.rotate(sway);

    // Bail + a short length of chain fading up into the painted sky,
    // selling that it hangs from somewhere rather than floating loose.
    ctx.strokeStyle = `rgba(180,150,90,${0.5 * breathe})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -pwR * 1.1);
    for (let k = 1; k <= 4; k++) {
        const ly = -pwR * 1.1 - k * pwR * 0.3;
        ctx.lineTo(Math.sin(now / 900 + k) * pwR * 0.05, ly);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -pwR * 0.98, pwR * 0.11, pwR * 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Crown (winding knob).
    ctx.fillStyle = `rgba(200,168,96,${0.7 * breathe})`;
    ctx.fillRect(-pwR * 0.05, -pwR * 0.98, pwR * 0.1, pwR * 0.18);

    // Case: a ring built from short overlapping arced brush strokes
    // instead of one perfect ctx.arc() stroke - a clean vector circle
    // was the one sterile shape sitting in an otherwise all-painterly
    // scene, same problem the domain's own moon crescent solves.
    ctx.globalAlpha = breathe;
    if (!_mobPerf) { ctx.shadowColor = '#c9a04a'; ctx.shadowBlur = 6; }
    const caseTones = ['#caa568', '#a9793a', '#e0bc7e', '#8f6a2e'];
    const caseStrokes = 16;
    for (let cs = 0; cs < caseStrokes; cs++) {
        const p1 = (Math.sin(cs * 24.3) + 1) / 2;
        const a0 = (cs / caseStrokes) * Math.PI * 2;
        const sweep = (Math.PI * 2 / caseStrokes) * (1.35 + p1 * 0.3);
        const rr = pwR * (0.97 + p1 * 0.06);
        ctx.strokeStyle = caseTones[cs % caseTones.length];
        ctx.lineWidth = 3 + p1 * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, rr, a0, a0 + sweep);
        ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Face: base tonal gradient first, then clipped impasto brush
    // strokes on top so the face itself reads as painted canvas, not a
    // flat vector fill.
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, pwR * 0.82, 0, Math.PI * 2); ctx.clip();
    const faceG = ctx.createRadialGradient(0, 0, 0, 0, 0, pwR * 0.88);
    faceG.addColorStop(0, 'rgba(250,238,205,0.85)');
    faceG.addColorStop(1, 'rgba(210,190,140,0.65)');
    ctx.fillStyle = faceG;
    ctx.beginPath(); ctx.arc(0, 0, pwR * 0.82, 0, Math.PI * 2); ctx.fill();
    const faceTones = ['#fff6de', '#f3e3b8', '#fffaf0', '#e8d19c'];
    for (let f = 0; f < 7; f++) {
        const p1 = (Math.sin(f * 41.3) + 1) / 2;
        const p2 = (Math.sin(f * 19.6) + 1) / 2;
        const fy = -pwR * 0.7 + p1 * pwR * 1.4;
        const fx0 = -pwR * 0.75 + p2 * pwR * 0.5;
        const fLen = pwR * (0.7 + p2 * 0.5);
        ctx.globalAlpha = (0.25 + p1 * 0.3) * breathe;
        ctx.strokeStyle = faceTones[f % faceTones.length];
        ctx.lineWidth = pwR * (0.1 + p2 * 0.06);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx0, fy);
        ctx.quadraticCurveTo(fx0 + fLen * 0.5, fy - pwR * 0.08, fx0 + fLen, fy);
        ctx.stroke();
    }
    ctx.globalAlpha = breathe;
    ctx.restore();

    // Hour ticks.
    ctx.strokeStyle = 'rgba(90,70,30,0.7)';
    ctx.lineWidth = 1.4;
    for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        const r1 = pwR * 0.68, r2 = pwR * 0.78;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
    }

    // Hands sweep at a visibly brisk, satisfying pace instead of
    // barely creeping - minute hand once every 6s, hour hand once a minute.
    const hourAngle = (now / 60000) * Math.PI * 2 - Math.PI / 2;
    const minAngle = (now / 6000) * Math.PI * 2 - Math.PI / 2;

    // Glowing motion trail behind the minute hand - a fan of fading
    // wedges sweeping backward from its tip, so the "brisk" sweep
    // actually reads as fast motion instead of just a moved line.
    const trailSteps = 10;
    for (let t = trailSteps; t >= 1; t--) {
        const trAngle = minAngle - t * 0.05;
        const trAlpha = (1 - t / trailSteps) * 0.35 * breathe;
        ctx.strokeStyle = `rgba(255,214,120,${trAlpha})`;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(trAngle) * pwR * 0.6, Math.sin(trAngle) * pwR * 0.6);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(60,45,20,0.85)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hourAngle) * pwR * 0.4, Math.sin(hourAngle) * pwR * 0.4); ctx.stroke();
    if (!_mobPerf) { ctx.shadowColor = '#ffe9b0'; ctx.shadowBlur = 8; }
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(minAngle) * pwR * 0.6, Math.sin(minAngle) * pwR * 0.6); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(60,45,20,0.9)';
    ctx.beginPath(); ctx.arc(0, 0, pwR * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.restore();

    // Time-pulse ripple: once per full minute-hand sweep (every 6s), a
    // ring of light bursts outward from the watch - a visible "beat".
    const pulsePhase = (now / 6000) % 1;
    if (pulsePhase < 0.4) {
        const pulseT = pulsePhase / 0.4;
        ctx.save();
        ctx.translate(pwX, pwY);
        ctx.globalAlpha = (1 - pulseT) * 0.5 * breathe;
        ctx.strokeStyle = '#ffdd88';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pwR * (1.1 + pulseT * 1.8), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

function _drawYogSothothDomainClassic() {
        const now = performance.now();
        let elapsed = now - skillShiftChargeStart;
        let maxRadius = Math.hypot(canvas.width, canvas.height);
        let expandT = Math.min(elapsed / 600, 1);
        let easeExpand = 1 - Math.pow(1 - expandT, 3);
        let currentDomainRadius = maxRadius * easeExpand;
        const domainFull = expandT >= 1;
        const cx = player.x, cy = player.y;
        // chargeRatio: 0→1 over skillShiftMaxCharge (3s), used for energy buildup visuals
        const chargeRatio = Math.min(elapsed / skillShiftMaxCharge, 1);

        ctx.save();

        // PHASE A, PRE-EXPANSION: CURSED ENERGY CHARGING VORTEX
        // Visible the entire time but peaks before domain opens

        // A1. DARK AURA GROUND PULSE, circular shockwave rings emanating outward
        {
            const ringCount = 4;
            for (let i = 0; i < ringCount; i++) {
                const phase = ((now / 900) + i / ringCount) % 1;
                const ringR = 30 + phase * 220 * (0.4 + chargeRatio * 0.6);
                const ringA = (1 - phase) * 0.55 * chargeRatio;
                ctx.strokeStyle = `rgba(120,0,255,${ringA})`;
                ctx.lineWidth = 3 * (1 - phase);
                ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, Math.PI * 2); ctx.stroke();
            }
        }

        // A2. SPIRAL ENERGY STREAMS, 6 cursed-energy tendrils spiraling INTO player
        {
            const spiralCount = 6;
            for (let i = 0; i < spiralCount; i++) {
                const baseAngle = (i / spiralCount) * Math.PI * 2;
                const spinOffset = now / 500 * (i % 2 === 0 ? 1 : -0.7);
                ctx.save();
                ctx.translate(cx, cy);

                const streamLen = 160 + chargeRatio * 180;
                const steps = 28;
                ctx.beginPath();
                for (let s = steps; s >= 0; s--) {
                    const t = s / steps; // 1 = far, 0 = near player
                    const dist = t * streamLen;
                    const spiral = baseAngle + spinOffset + t * 2.8 * (i % 2 === 0 ? 1 : -1);
                    const px2 = Math.cos(spiral) * dist;
                    const py2 = Math.sin(spiral) * dist;
                    s === steps ? ctx.moveTo(px2, py2) : ctx.lineTo(px2, py2);
                }
                const streamAlpha = (0.4 + chargeRatio * 0.55) * (0.6 + 0.4 * Math.sin(now / 220 + i));
                ctx.strokeStyle = i % 2 === 0
                    ? `rgba(180,0,255,${streamAlpha})`
                    : `rgba(255,80,255,${streamAlpha * 0.8})`;
                ctx.lineWidth = 1.2 + chargeRatio * 1.5;
                ctx.stroke();

                // bright core on stream
                ctx.strokeStyle = `rgba(255,200,255,${streamAlpha * 0.5})`;
                ctx.lineWidth = 0.5;
                ctx.stroke();
                ctx.restore();
            }
        }

        // A3. PARTICLE VORTEX, dozens of cursed sparks sucked inward
        {
            const pCount = Math.floor(18 + chargeRatio * 30);
            for (let i = 0; i < pCount; i++) {
                // each particle: orbit that shrinks over time (pulled in)
                const seed = i * 137.508; // golden angle distribution
                const orbitPhase = ((now / (700 + (i % 5) * 120) + i * 0.19) % 1);
                const orbitR = 20 + (1 - orbitPhase) * (100 + (i % 7) * 20) * (0.5 + chargeRatio * 0.5);
                const angle = seed + orbitPhase * Math.PI * 4 * (i % 2 === 0 ? 1 : -1) + now / (800 + i * 30);
                const px2 = cx + Math.cos(angle) * orbitR;
                const py2 = cy + Math.sin(angle) * orbitR;
                const pAlpha = orbitPhase * (0.6 + chargeRatio * 0.4);
                const pSize = 2 + (1 - orbitPhase) * 2.5;
                ctx.fillStyle = i % 3 === 0
                    ? `rgba(255,100,255,${pAlpha})`
                    : i % 3 === 1
                        ? `rgba(160,0,255,${pAlpha})`
                        : `rgba(220,180,255,${pAlpha * 0.7})`;
                ctx.beginPath(); ctx.arc(px2, py2, pSize, 0, Math.PI * 2); ctx.fill();
                // tiny white core
                ctx.fillStyle = `rgba(255,255,255,${pAlpha * 0.6})`;
                ctx.beginPath(); ctx.arc(px2, py2, pSize * 0.35, 0, Math.PI * 2); ctx.fill();
            }
        }

        // A4. EYE OF THE STORM, concentric charged rings tight around player
        {
            const ringCount = 3;
            for (let i = 0; i < ringCount; i++) {
                const r = (14 + i * 12) + 4 * Math.sin(now / 160 + i * 1.1);
                const a = (0.5 + chargeRatio * 0.5) * (0.7 - i * 0.15);
                ctx.strokeStyle = i === 0
                    ? `rgba(255,255,255,${a})`
                    : i === 1
                        ? `rgba(220,100,255,${a})`
                        : `rgba(120,0,200,${a * 0.7})`;
                ctx.lineWidth = 3 - i * 0.8;
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(now / (600 + i * 300) * (i % 2 === 0 ? 1 : -1));
                // segmented ring
                const segs = 6 + i * 2;
                for (let s = 0; s < segs; s++) {
                    const sa2 = (s / segs) * Math.PI * 2;
                    const ea2 = sa2 + Math.PI / (segs * 0.65);
                    ctx.beginPath(); ctx.arc(0, 0, r, sa2, ea2); ctx.stroke();
                }
                ctx.restore();
            }
        }

        // PHASE B, DOMAIN VOID FILL + HEX FLOOR

        // B1. HEX FLOOR, slowly scrolling to feel alive
        if (domainFull) {
            const hexR = 38;
            const hexW = hexR * Math.sqrt(3);
            const hexH = hexR * 2;
            const cols = Math.ceil(canvas.width / hexW) + 2;
            const rows = Math.ceil(canvas.height / (hexH * 0.75)) + 2;
            const gridT = Math.min((elapsed - 600) / 500, 1);
            // scroll offset
            const scrollX = (now / 6000 * hexW) % hexW;
            const scrollY = (now / 9000 * hexH * 0.75) % (hexH * 0.75);

            ctx.save();
            ctx.translate(-scrollX, -scrollY);
            for (let r = -2; r < rows + 1; r++) {
                for (let c = -2; c < cols + 1; c++) {
                    const hx = c * hexW + (r % 2 === 0 ? 0 : hexW * 0.5);
                    const hy = r * hexH * 0.75;
                    // distance-based dim from center
                    const dist = Math.hypot(hx + scrollX - cx, hy + scrollY - cy);
                    const distAlpha = Math.max(0, 1 - dist / (maxRadius * 0.6));
                    const pulse = 0.5 + 0.5 * Math.sin(now / 1200 + (hx * 0.02) + (hy * 0.015));
                    ctx.globalAlpha = gridT * distAlpha * pulse * 0.22;
                    ctx.strokeStyle = '#8800ff';
                    ctx.lineWidth = 0.9;
                    ctx.beginPath();
                    for (let i = 0; i < 6; i++) {
                        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
                        const px3 = hx + Math.cos(a) * hexR;
                        const py3 = hy + Math.sin(a) * hexR;
                        i === 0 ? ctx.moveTo(px3, py3) : ctx.lineTo(px3, py3);
                    }
                    ctx.closePath();
                    ctx.stroke();
                    // occasional hex fill glow
                    if ((r * 7 + c * 13) % 11 === 0) {
                        ctx.globalAlpha = gridT * distAlpha * 0.06;
                        ctx.fillStyle = '#6600ff';
                        ctx.fill();
                    }
                }
            }
            ctx.restore();
            ctx.globalAlpha = 1;
        }

        // B1b. PERSIAN TILE OVERLAY, hoa văn Ba Tư cuộn theo domain
        if (domainFull) {
            const tileT = Math.min((elapsed - 700) / 600, 1);
            const tSize = 52; // tile size
            const cols2 = Math.ceil(canvas.width / tSize) + 2;
            const rows2 = Math.ceil(canvas.height / tSize) + 2;
            // slow drift + rotation
            const driftX = (now / 7000 * tSize) % tSize;
            const driftY = (now / 9500 * tSize) % tSize;

            ctx.save();
            ctx.translate(-driftX, -driftY);
            // clip to domain circle
            ctx.beginPath();
            ctx.arc(cx + driftX, cy + driftY, maxRadius * 0.98, 0, Math.PI * 2);
            ctx.clip();

            for (let row2 = -1; row2 < rows2 + 1; row2++) {
                for (let col2 = -1; col2 < cols2 + 1; col2++) {
                    const tx3 = col2 * tSize + (row2 % 2 === 0 ? 0 : tSize * 0.5);
                    const ty3 = row2 * tSize;
                    // distance fade from center
                    const dist2 = Math.hypot(tx3 + driftX - cx, ty3 + driftY - cy);
                    const distFade = Math.max(0, 1 - dist2 / (maxRadius * 0.95));
                    const pulse2 = 0.5 + 0.5 * Math.sin(now / 1800 + tx3 * 0.025 + ty3 * 0.018);
                    const alpha2 = tileT * distFade * pulse2 * 0.30;
                    if (alpha2 < 0.04) continue;
                    // Alternate hue per tile for Ba Tư multi-color feel
                    const hue2 = 260 + ((row2 * 3 + col2 * 7) % 40) - 20;
                    _drawPersianTile(tx3, ty3, tSize * 0.9, alpha2, hue2);
                }
            }
            ctx.restore();
            ctx.globalAlpha = 1;
        }
        ctx.beginPath();
        ctx.arc(cx, cy, currentDomainRadius, 0, Math.PI * 2);
        const domGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, currentDomainRadius);
        domGrad.addColorStop(0, 'rgba(15,0,40,0.82)');
        domGrad.addColorStop(0.4, 'rgba(22,0,55,0.88)');
        domGrad.addColorStop(0.75, 'rgba(35,0,75,0.92)');
        domGrad.addColorStop(1, 'rgba(5,0,20,0.96)');
        ctx.fillStyle = domGrad;
        ctx.fill();

        // B2b. PURPLE TINT OVERLAY, flat screen-wide purple wash inside domain
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, currentDomainRadius, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = 'rgba(80,0,160,0.22)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();

        // PHASE C, BOUNDARY, CRACKS, RAYS, RUNES (full domain)

        // C1. BOUNDARY RING
        if (!domainFull) {
            // expanding shockwave wall
            ctx.lineWidth = 16;
            ctx.strokeStyle = 'rgba(160,0,255,0.95)';
            if (!_mobPerf) ctx.shadowColor = '#df00ff'; if (!_mobPerf) ctx.shadowBlur = 50;
            ctx.beginPath(); ctx.arc(cx, cy, currentDomainRadius, 0, Math.PI * 2); ctx.stroke();

            if (currentDomainRadius > 10) {
                ctx.lineWidth = 6;
                ctx.strokeStyle = 'rgba(255,180,255,0.75)';
                if (!_mobPerf) ctx.shadowBlur = 22;
                ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, currentDomainRadius - 7), 0, Math.PI * 2); ctx.stroke();
            }

            // trailing shockwave ring
            const shockR = currentDomainRadius + 12 * (1 - expandT);
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = `rgba(255,255,255,${(1 - expandT) * 0.95})`;
            if (!_mobPerf) ctx.shadowBlur = 12;
            if (shockR > 0) { ctx.beginPath(); ctx.arc(cx, cy, shockR, 0, Math.PI * 2); ctx.stroke(); }

            // second inner ring
            const innerR = currentDomainRadius * 0.85;
            if (innerR > 1) {
                ctx.lineWidth = 1;
                ctx.strokeStyle = `rgba(200,100,255,${(1 - expandT) * 0.6})`;
                ctx.shadowBlur = 0;
                ctx.beginPath(); ctx.arc(cx, cy, innerR, 0, Math.PI * 2); ctx.stroke();
            }
        } else {
            // stable domain wall: two counter-rotating segmented rings
            const wallPulse = 0.6 + 0.4 * Math.sin(now / 280);
            // outer slow ring
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(now / 8000);
            const wallSegs = 24;
            for (let i = 0; i < wallSegs; i++) {
                const wa = (i / wallSegs) * Math.PI * 2;
                const wa2 = wa + Math.PI / (wallSegs * 0.6);
                ctx.strokeStyle = `rgba(140,0,240,${wallPulse * 0.8})`;
                ctx.lineWidth = 8;
                if (!_mobPerf) ctx.shadowColor = '#9900ff'; if (!_mobPerf) ctx.shadowBlur = 18;
                ctx.beginPath(); ctx.arc(0, 0, maxRadius * 0.998, wa, wa2); ctx.stroke();
            }
            // inner fast ring opposite direction
            ctx.rotate(-now / 3500);
            for (let i = 0; i < 12; i++) {
                const wa = (i / 12) * Math.PI * 2 + 0.13;
                const wa2 = wa + Math.PI / 9;
                ctx.strokeStyle = `rgba(220,80,255,${wallPulse * 0.45})`;
                ctx.lineWidth = 3;
                if (!_mobPerf) ctx.shadowBlur = 8;
                ctx.beginPath(); ctx.arc(0, 0, maxRadius * 0.992, wa, wa2); ctx.stroke();
            }
            ctx.restore();
        }
        ctx.shadowBlur = 0;

        // C2. SPACE CRACKS from origin
        {
            const crackCount = 16;
            const crackAlpha = Math.min(elapsed / 280, 1);
            for (let i = 0; i < crackCount; i++) {
                const baseAngle = (i / crackCount) * Math.PI * 2 + (i % 2) * 0.12;
                const crackLen = (50 + (i % 4) * 35 + (i % 6) * 18) * crackAlpha;
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(baseAngle);
                ctx.strokeStyle = `rgba(180,0,255,${0.9 * crackAlpha})`;
                ctx.lineWidth = 1.2 + (i % 4) * 0.45;
                ctx.beginPath(); ctx.moveTo(0, 0);
                let lx = 0, ly = 0;
                const segments = 4 + (i % 3);
                for (let s = 0; s < segments; s++) {
                    const segLen = crackLen / segments;
                    const fork = ((s % 2 === 0) ? 0.28 : -0.22) * (1 + (i % 3) * 0.2);
                    lx += Math.cos(fork) * segLen;
                    ly += Math.sin(fork) * segLen * 0.55;
                    ctx.lineTo(lx, ly);
                    // branch crack on some segments
                    if (s === 2 && i % 3 === 0) {
                        ctx.save();
                        ctx.moveTo(lx, ly);
                        ctx.lineTo(lx + Math.cos(fork + 0.6) * segLen * 0.5, ly + Math.sin(fork + 0.6) * segLen * 0.3);
                        ctx.stroke();
                        ctx.restore();
                        ctx.beginPath(); ctx.moveTo(lx, ly);
                    }
                }
                ctx.stroke();
                // bright core on crack
                ctx.strokeStyle = `rgba(240,210,255,${0.55 * crackAlpha})`;
                ctx.lineWidth = 0.6;
                ctx.stroke();
                ctx.restore();
            }
        }

        // C3. SWEEPING VOID RAYS from center (rotate slowly)
        {
            const rayAlpha = domainFull ? Math.min((elapsed - 600) / 350, 1) * 0.6 : 0;
            if (rayAlpha > 0) {
                const rayCount = 12;
                for (let i = 0; i < rayCount; i++) {
                    const ra = (i / rayCount) * Math.PI * 2 + now / 5500 * (i % 2 === 0 ? 1 : -0.6);
                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.rotate(ra);
                    const rayGrad = ctx.createLinearGradient(0, 0, maxRadius, 0);
                    const isMain = i % 3 === 0;
                    rayGrad.addColorStop(0, `rgba(200,0,255,${rayAlpha * (isMain ? 1 : 0.5)})`);
                    rayGrad.addColorStop(0.25, `rgba(120,0,200,${rayAlpha * 0.4})`);
                    rayGrad.addColorStop(1, 'rgba(30,0,80,0)');
                    ctx.fillStyle = rayGrad;
                    const beamW = isMain
                        ? 10 + 6 * Math.abs(Math.sin(now / 500 + i))
                        : 3 + 2 * Math.abs(Math.sin(now / 700 + i));
                    ctx.globalAlpha = rayAlpha;
                    ctx.fillRect(0, -beamW / 2, maxRadius, beamW);
                    ctx.restore();
                }
                ctx.globalAlpha = 1;
            }
        }

        // C4. ORBITING CURSED RUNE RINGS (3 orbits, different speeds/dirs)
        {
            const runeAlpha = Math.min(elapsed / 450, 1);
            const runes = ['∞', '✦', '⬡', '✺', '∑', '⌬', '⊗', '◈', 'Ω', 'ϟ', '꩜', '⌖'];
            [[70, 4, 1], [130, 5, -0.65], [200, 7, 0.4]].forEach(([orbitR, count, dir], oi) => {
                const rotSpeed = dir * (now / (2200 + oi * 500));
                for (let i = 0; i < count; i++) {
                    const ra = (i / count) * Math.PI * 2 + rotSpeed;
                    const rx = cx + Math.cos(ra) * orbitR;
                    const ry = cy + Math.sin(ra) * orbitR;
                    const flicker = 0.55 + 0.45 * Math.sin(now / 250 + i * 1.9 + oi * 2.3);
                    ctx.save();
                    ctx.globalAlpha = runeAlpha * flicker;
                    ctx.translate(rx, ry);
                    ctx.rotate(ra + Math.PI / 2 + now / 1200 * dir);
                    const fSize = 11 + oi * 4;
                    ctx.font = `bold ${fSize}px monospace`;
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillStyle = oi === 0 ? '#dd55ff' : oi === 1 ? '#ff44ee' : '#9900ff';
                    if (!_mobPerf) ctx.shadowColor = '#cc00ff'; if (!_mobPerf) ctx.shadowBlur = 10;
                    ctx.fillText(runes[(i + oi * 4) % runes.length], 0, 0);
                    // trailing ghost rune
                    ctx.globalAlpha *= 0.25;
                    ctx.translate(-Math.cos(ra) * 8, -Math.sin(ra) * 8);
                    ctx.fillText(runes[(i + oi * 4) % runes.length], 0, 0);
                    ctx.restore();
                }
            });
        }

        // C5. LIGHTNING VEINS, random lightning that re-draws each frame inside domain
        if (domainFull) {
            const veinAlpha = Math.min((elapsed - 600) / 600, 1) * 0.7;
            const veinCount = 5;
            for (let i = 0; i < veinCount; i++) {
                // each vein: from player outward to a semi-random far point
                const seed = Math.floor(now / 180 + i * 7); // re-seeds every 180ms
                const ang = ((seed * 137.5 + i * 60) % 360) * Math.PI / 180;
                const len = 150 + (seed % 5) * 80;
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(ang);
                ctx.strokeStyle = `rgba(200,100,255,${veinAlpha * (0.5 + 0.5 * (i % 2))})`;
                ctx.lineWidth = 1 + (i % 3) * 0.5;
                ctx.beginPath(); ctx.moveTo(0, 0);
                let vx = 0, vy = 0;
                const vsegs = 6;
                for (let s = 0; s < vsegs; s++) {
                    vx += len / vsegs + (((seed * (s + 1) * 13) % 20) - 10);
                    vy += (((seed * (s + 3) * 17 + i) % 24) - 12) * 0.6;
                    ctx.lineTo(vx, vy);
                }
                ctx.stroke();
                // bright white core
                ctx.strokeStyle = `rgba(255,240,255,${veinAlpha * 0.35})`;
                ctx.lineWidth = 0.6;
                ctx.stroke();
                ctx.restore();
            }
        }

        // C5b. PERSIAN TILE PATTERN, Ottoman-style geometric overlay inside domain
        if (domainFull) {
            const tileAlpha = Math.min((elapsed - 600) / 800, 1) * 0.18;
            if (tileAlpha > 0) {
                const tileSize = 60; // tile unit size
                const cols = Math.ceil(canvas.width / tileSize) + 3;
                const rows = Math.ceil(canvas.height / tileSize) + 3;
                // Slow scroll + rotate
                const scrollX2 = (now / 12000 * tileSize) % tileSize;
                const scrollY2 = (now / 18000 * tileSize) % tileSize;

                ctx.save();
                ctx.clip(); // clip to domain circle (already set by void fill above? no, re-clip)
                ctx.beginPath(); ctx.arc(cx, cy, currentDomainRadius * 0.96, 0, Math.PI * 2);
                ctx.clip();
                ctx.translate(-scrollX2, -scrollY2);

                for (let r = -2; r < rows + 2; r++) {
                    for (let c = -2; c < cols + 2; c++) {
                        const tx2 = c * tileSize, ty2 = r * tileSize;
                        const dist2 = Math.hypot(tx2 + scrollX2 - cx, ty2 + scrollY2 - cy);
                        const distFade = Math.max(0, 1 - dist2 / (currentDomainRadius * 0.9));
                        if (distFade < 0.01) continue;
                        const alpha = tileAlpha * distFade;
                        const cx2 = tx2 + tileSize / 2, cy2 = ty2 + tileSize / 2;
                        const s = tileSize * 0.5;
                        const pulse2 = 0.8 + 0.2 * Math.sin(now / 1800 + r * 0.4 + c * 0.5);
                        const a = alpha * pulse2;

                        // Diamond outline
                        ctx.strokeStyle = `rgba(180,80,255,${a * 1.2})`;
                        ctx.lineWidth = 0.9;
                        ctx.beginPath();
                        ctx.moveTo(cx2, cy2 - s);
                        ctx.lineTo(cx2 + s, cy2);
                        ctx.lineTo(cx2, cy2 + s);
                        ctx.lineTo(cx2 - s, cy2);
                        ctx.closePath();
                        ctx.stroke();

                        // 4-petal flower in center
                        const pr = s * 0.32;
                        ctx.strokeStyle = `rgba(220,140,255,${a})`;
                        ctx.lineWidth = 0.8;
                        for (let p = 0; p < 4; p++) {
                            const pa = (p / 4) * Math.PI * 2;
                            const px4 = cx2 + Math.cos(pa) * pr * 0.45;
                            const py4 = cy2 + Math.sin(pa) * pr * 0.45;
                            ctx.beginPath();
                            ctx.ellipse(
                                cx2 + Math.cos(pa) * pr * 0.5,
                                cy2 + Math.sin(pa) * pr * 0.5,
                                pr * 0.55, pr * 0.28,
                                pa, 0, Math.PI * 2
                            );
                            ctx.stroke();
                        }

                        // Cross lines
                        ctx.strokeStyle = `rgba(160,60,255,${a * 0.7})`;
                        ctx.lineWidth = 0.6;
                        ctx.beginPath();
                        ctx.moveTo(cx2 - s * 0.5, cy2); ctx.lineTo(cx2 + s * 0.5, cy2);
                        ctx.moveTo(cx2, cy2 - s * 0.5); ctx.lineTo(cx2, cy2 + s * 0.5);
                        ctx.stroke();

                        // Corner dots
                        const cornersAt = [[cx2 - s * 0.6, cy2], [cx2 + s * 0.6, cy2], [cx2, cy2 - s * 0.6], [cx2, cy2 + s * 0.6]];
                        ctx.fillStyle = `rgba(240,180,255,${a * 0.9})`;
                        cornersAt.forEach(([dpx, dpy]) => {
                            ctx.beginPath(); ctx.arc(dpx, dpy, 1.5, 0, Math.PI * 2); ctx.fill();
                        });
                    }
                }
                ctx.restore();
                ctx.globalAlpha = 1;
            }
        }

        // C6. DOMAIN TITLE TEXT, fades in briefly
        {
            const textT = Math.min(elapsed / 200, 1) * Math.max(0, 1 - (elapsed - 200) / 1500);
            if (textT > 0.02) {
                ctx.save();

                // BIG KANJI BEHIND (mờ, to, đỏ tím)
                ctx.globalAlpha = textT * 0.38;
                ctx.font = 'bold 130px serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#cc44ff';
                if (!_mobPerf) ctx.shadowColor = '#8800cc'; if (!_mobPerf) ctx.shadowBlur = 40;
                ctx.fillText('律域展開', cx, cy - 30);

                // EN TITLE FRONT (sắc nét, sáng)
                ctx.globalAlpha = textT * 0.92;
                if (!_mobPerf) ctx.shadowColor = '#cc00ff'; if (!_mobPerf) ctx.shadowBlur = 22;

                // tên lớn
                ctx.font = 'bold 32px "Arial Black", sans-serif';
                ctx.fillStyle = '#ffffff';
                ctx.fillText('YOG-SOTHOTH', cx, cy - 72);

                // subtitle nhỏ
                ctx.font = 'italic 14px monospace';
                ctx.fillStyle = '#dd88ff';
                if (!_mobPerf) ctx.shadowBlur = 10;
                ctx.fillText(': Bành trướng lãnh địa :', cx, cy - 46);

                ctx.restore();
            }
        }

        // C7. CORE BURST at player, grows and pulses
        {
            const coreSize = 22 + 10 * Math.sin(now / 160);
            const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreSize * 2.2);
            coreGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
            coreGrad.addColorStop(0.15, 'rgba(240,180,255,0.85)');
            coreGrad.addColorStop(0.4, 'rgba(160,0,255,0.55)');
            coreGrad.addColorStop(0.75, 'rgba(60,0,120,0.25)');
            coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = coreGrad;
            ctx.globalAlpha = Math.min(elapsed / 200, 1);
            ctx.beginPath(); ctx.arc(cx, cy, coreSize * 2.2, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1;

            // four diagonal energy spikes from core
            const spikeLen = 18 + chargeRatio * 22;
            for (let i = 0; i < 4; i++) {
                const sa2 = Math.PI / 4 + i * Math.PI / 2 + now / 1800;
                ctx.strokeStyle = `rgba(220,120,255,${0.7 * Math.min(elapsed / 200, 1)})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + Math.cos(sa2) * spikeLen, cy + Math.sin(sa2) * spikeLen);
                ctx.stroke();
            }
        }

        ctx.restore();
}

// FROZEN-BATTLEFIELD SNAPSHOT
// While Kanade's cutscene holds time, the simulation is stopped: nothing under
// the overlay can move. Redrawing the whole battlefield every frame anyway was
// measured at 5.65ms with 36 enemies on screen, for a picture that is identical
// each time and then dimmed to 14% behind the freeze wash. It is captured once
// and blitted back instead.
//
// This is also more correct than what it replaces. draw() still receives a real
// deltaTime during the cutscene (gamePaused is false), so ambient animation
// underneath kept crawling along while everything else was supposed to be held
// still. The snapshot freezes it properly.
let _freezeSnap = null;
function _clearFreezeSnapshot() { _freezeSnap = null; }
window._clearFreezeSnapshot = _clearFreezeSnapshot;

function _captureFreezeSnapshot() {
    // The canvas can still be 0x0 for a frame or two around a resize or a
    // fresh start; capturing then would throw and there is nothing to keep.
    if (!canvas.width || !canvas.height) return;
    if (!_freezeSnap || _freezeSnap.width !== canvas.width || _freezeSnap.height !== canvas.height) {
        _freezeSnap = document.createElement('canvas');
        _freezeSnap.width = canvas.width;
        _freezeSnap.height = canvas.height;
    }
    const g = _freezeSnap.getContext('2d');
    g.clearRect(0, 0, _freezeSnap.width, _freezeSnap.height);
    g.drawImage(canvas, 0, 0);
    _freezeSnap._filled = true;
}

// Small UI icons drawn as paths so phones never swap in an emoji glyph.
// They take the current fillStyle. _iconText puts one in front of a label
// and works with whichever textAlign is set.
function _drawUiIcon(icon, cx, cy, s) {
    const r = s * 0.5;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = Math.max(1.2, s * 0.13);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    switch (icon) {
        case 'clock':
            ctx.arc(cx, cy + r * 0.08, r * 0.82, 0, Math.PI * 2);
            ctx.moveTo(cx, cy + r * 0.08); ctx.lineTo(cx, cy - r * 0.42);
            ctx.moveTo(cx, cy + r * 0.08); ctx.lineTo(cx + r * 0.36, cy + r * 0.24);
            ctx.moveTo(cx - r * 0.28, cy - r * 1.02); ctx.lineTo(cx + r * 0.28, cy - r * 1.02);
            ctx.stroke();
            break;
        case 'cycle': {
            const R = r * 0.74, e = Math.PI * 1.62;
            ctx.arc(cx, cy, R, Math.PI * 0.12, e);
            ctx.stroke();
            const px = cx + Math.cos(e) * R, py = cy + Math.sin(e) * R;
            const tx = -Math.sin(e), ty = Math.cos(e), nx = Math.cos(e), ny = Math.sin(e);
            ctx.beginPath();
            ctx.moveTo(px + tx * r * 0.5, py + ty * r * 0.5);
            ctx.lineTo(px + nx * r * 0.34, py + ny * r * 0.34);
            ctx.lineTo(px - nx * r * 0.34, py - ny * r * 0.34);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'target':
            ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
            ctx.fill();
            break;
        case 'diamond':
            ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy);
            ctx.closePath();
            ctx.fill();
            break;
        case 'heart':
            ctx.moveTo(cx, cy + r * 0.86);
            ctx.bezierCurveTo(cx - r * 1.3, cy - r * 0.08, cx - r * 0.56, cy - r * 1.05, cx, cy - r * 0.36);
            ctx.bezierCurveTo(cx + r * 0.56, cy - r * 1.05, cx + r * 1.3, cy - r * 0.08, cx, cy + r * 0.86);
            ctx.fill();
            break;
        case 'plus':
            ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
            ctx.moveTo(cx - r * 0.82, cy); ctx.lineTo(cx + r * 0.82, cy);
            ctx.moveTo(cx, cy - r * 0.82); ctx.lineTo(cx, cy + r * 0.82);
            ctx.stroke();
            break;
        case 'bolt':
            ctx.moveTo(cx + r * 0.18, cy - r);
            ctx.lineTo(cx - r * 0.58, cy + r * 0.14);
            ctx.lineTo(cx - r * 0.02, cy + r * 0.14);
            ctx.lineTo(cx - r * 0.2, cy + r);
            ctx.lineTo(cx + r * 0.58, cy - r * 0.16);
            ctx.lineTo(cx + r * 0.04, cy - r * 0.16);
            ctx.closePath();
            ctx.fill();
            break;
        case 'swords':
            ctx.moveTo(cx - r * 0.85, cy - r * 0.85); ctx.lineTo(cx + r * 0.6, cy + r * 0.6);
            ctx.moveTo(cx + r * 0.85, cy - r * 0.85); ctx.lineTo(cx - r * 0.6, cy + r * 0.6);
            ctx.moveTo(cx + r * 0.2, cy + r * 0.72); ctx.lineTo(cx + r * 0.72, cy + r * 0.2);
            ctx.moveTo(cx - r * 0.2, cy + r * 0.72); ctx.lineTo(cx - r * 0.72, cy + r * 0.2);
            ctx.stroke();
            break;
        case 'pisces':
            ctx.arc(cx - r * 1.15, cy, r * 0.95, -0.85, 0.85);
            ctx.moveTo(cx + r * 1.15 + Math.cos(Math.PI - 0.85) * r * 0.95, cy + Math.sin(Math.PI - 0.85) * r * 0.95);
            ctx.arc(cx + r * 1.15, cy, r * 0.95, Math.PI - 0.85, Math.PI + 0.85);
            ctx.moveTo(cx - r * 0.45, cy); ctx.lineTo(cx + r * 0.45, cy);
            ctx.stroke();
            break;
        case 'hex':
            for (let i = 0; i < 6; i++) {
                const a = Math.PI / 3 * i - Math.PI / 2;
                const hx = cx + Math.cos(a) * r * 0.9, hy = cy + Math.sin(a) * r * 0.9;
                if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
            }
            ctx.closePath();
            ctx.stroke();
            break;
    }
    ctx.restore();
}

if (typeof window !== 'undefined') {
    window._iconText = _iconText;
    window._drawUiIcon = _drawUiIcon;
}
function _iconText(icon, text, x, y, size) {
    const w = ctx.measureText(text).width;
    const gap = size * 0.5;
    const a = ctx.textAlign;
    let left, tx;
    if (a === 'right' || a === 'end') { left = x - w - gap - size; tx = x; }
    else if (a === 'center') { left = x - (w + gap + size) / 2; tx = x + (size + gap) / 2; }
    else { left = x; tx = x + size + gap; }
    _drawUiIcon(icon, left + size / 2, y - size * 0.36, size);
    ctx.fillText(text, tx, y);
}

function draw(deltaTime) {
    // How much of the frozen battlefield snapshot still covers the live scene.
    // The cutscene drops it below 1 while the freeze is releasing (see
    // _kanadeSnapAlpha in js/render/kanade-cutscene.js); at 1 the snapshot is
    // the whole picture and the live scene underneath is never drawn.
    const _snapA = typeof window._kanadeSnapAlpha === 'number' ? window._kanadeSnapAlpha : 1;
    const _snapFits = _freezeSnap && _freezeSnap._filled
        && _freezeSnap.width === canvas.width && _freezeSnap.height === canvas.height;
    // Cutscene running and the battlefield already captured: put the frozen
    // frame back and go straight to the overlay. Everything between here and
    // the capture below is exactly what this skips.
    if (window._kanadeCutscene && _snapFits && _snapA >= 0.999) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(_freezeSnap, 0, 0);
        if (typeof drawKanadeCutscene === 'function') drawKanadeCutscene();
        return;
    }
    if (!window._kanadeCutscene && _freezeSnap) _freezeSnap._filled = false;
    // While the Starport scene fully covers the screen the battlefield underneath is not drawn at all.
    if (window.Zenith && window.Zenith.coversBattlefield() && !(window._sigilPicker && window._sigilPicker.zenithMode)) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
    }
    // When Starport: Zenith displays the sigil picker, draw only the picker cards on a clear gameCanvas above the live Starport.
    if (window._zenithActive && window._sigilPicker && window._sigilPicker.zenithMode) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (typeof drawSigilPicker === 'function') drawSigilPicker();
        return;
    }

    ctx.save();
    if (screenShake.duration > 0 && _gfxLevel < 1 && window._screenShakeEnabled !== false && gameState !== 'gameover' && !window._sigilPicker) {
        const _sNow = performance.now();
        const _sFade = screenShake.duration / 500; // fade out khi gần hết
        // different freqs so x and y drift independently, same freq would feel like a diagonal slide
        ctx.translate(
            Math.sin(_sNow * 0.025) * screenShake.intensity * _sFade * 0.38,
            Math.cos(_sNow * 0.019) * screenShake.intensity * _sFade * 0.38
        );
    }

    const _isMobile = typeof _platform !== 'undefined' && _platform === 'mobile';
    const _MOB_SCALE = 0.78;

    // Particle cap (tier-aware)
    {
        const _pCap = _GFX_PARTICLE_CAP[_gfxLevel] || 350;
        if (particles.length > _pCap) particles.splice(0, particles.length - _pCap);
    }

    // Background full canvas
    drawSpaceBackground(deltaTime);
    if (window.DuelBackdrop) window.DuelBackdrop.frame(ctx, deltaTime);
    // Advanced Graphics: Sigil Backdrops off skips each sigil's scenery.
    if (window._runGameMode !== 'showdown') {
        if (!window._fxOpts || window._fxOpts.sigilBackdrop !== false) {
            _drawPiscesAmbience();
            _drawCapricornBackdrop();
            if (typeof _drawCancerOceanAmbience === 'function') _drawCancerOceanAmbience();
        }
        if (typeof _drawDauRing === 'function') _drawDauRing();
        _drawPiscesFish();
    }

    if (gameState === "playing" && (skillShiftActive || (window._runGameMode === 'showdown' && window._duelSession && window._duelSession.shiftActive))) {
        const _sT0 = performance.now();
        drawYogSothothDomain();
        window._lastShiftDrawMs = performance.now() - _sT0;
    }

    if (demonGiftEffect.active && performance.now() < demonGiftEffect.endTime) {
        drawDemonGiftAura();
    }

    drawSkillGBarrier();

    // camera zoom of the opening ship entry: the battlefield moves, the HUD below does not
    const _camZoom = gameState === "playing" ? _shipEntryZoom() : 1;
    if (_camZoom !== 1) {
        ctx.save();
        ctx.translate(canvas.width / 2, player.y);
        ctx.scale(_camZoom, _camZoom);
        ctx.translate(-canvas.width / 2, -player.y);
    }

    if (gameState === "playing") {
        _drawAmmitEntrances();
        if (typeof _drawMuiScreenUnder === 'function') _drawMuiScreenUnder();
        if (typeof _drawSkillSScreenUnder === 'function') _drawSkillSScreenUnder();
        if (typeof _drawMuiArray === 'function') _drawMuiArray();
        _drawMarchRain();
        _drawEnemyDangerWarnings();
        drawBossShockwaves();
        _drawUrielSwordTelegraphs();
        _drawRaphaelWisdomTelegraphs();
        _drawTyGround();
        sentinels.forEach(drawSentinel);
        // Vanguard Network threads (5+ sentinels)
        if (sentinels.length >= 5) _drawVanguardThreads();
        if (skillAActive) drawSkillA();
        // Ground-splat, not an on-body bloom - drawn early so enemies/bullets
        // still visually stand on top of it, unlike the lily bloom below.
        if (typeof _libraEyeDrawDomain === 'function') _libraEyeDrawDomain();
        if (typeof drawBloodPoolSplats === 'function') drawBloodPoolSplats();
        drawSolArrowParticles();
        drawSolArrows();
        if (typeof _libraEyeDrawArrows === 'function') _libraEyeDrawArrows();
        drawSkillDSpaceships();
        drawShadowTwin();
        drawShadowOrbs();
        drawGateOfBabylon();
        drawEnumaElish();
        _urielDrawCut(drawMirrorLaserColumns);
        drawGoldenArrowSweep();
        bladeArcProjectiles.forEach(drawBladeArcProjectile);
        if (typeof _drawGreatSageEffects === 'function') _drawGreatSageEffects();
        if (typeof _drawTidalSurgeEffects === 'function') _drawTidalSurgeEffects();
        if (typeof _drawOceanHunterBites === 'function') _drawOceanHunterBites();
        spiritSpinners.forEach(drawSpiritSpinner);
        marchosiasBlades.forEach(_drawMarchoBlade);
        if (typeof _drawThaelisWaves === 'function') _drawThaelisWaves();
        scatteredProjectiles.forEach(drawScatteredProjectile);
        if (typeof _sagFxDrawUnder === 'function') _sagFxDrawUnder(ctx);
        if (typeof _sagArtsDrawUnder === 'function') _sagArtsDrawUnder(ctx);
        _drawDimensionalRiftsCtx(); // always on ctx, drawn before enemies so rift appears behind them
        // A Phantom Portal is scenery: it sits under every bullet, ship and enemy
        enemies.forEach(e => { if (e.type === 'veilshroud_echo') drawEnemy(e); });

        teslaCoils.forEach(drawTeslaCoil);
        energyOrbs.forEach(drawEnergyOrb);
        teslaBolts.forEach(drawTeslaBolt);
        drawTeslaRings();

        drawRaphaelLasers();
        _drawLeviathanEffects(); // death lasers + perseverance sweep (outside enemy lifetime)
        // The portal sits beneath Echo hazards and the player on FULL and MED.
        if (!_mobPerf && _gfxLevel < 2) _drawGoliathEchoCasts();
        _drawGoliathEchoes(); // Endless Echo trail + ghosts
        _drawEchoSlashEffects();
        _drawBulletSlashFx();
        _drawVeilshroudEffects(); // lightning strikes + echo explosion zones
        if (typeof _drawUrielEffects === 'function') _drawUrielEffects(); // Holy Sword projectiles + death barrier
        _drawEgregorEffects();   // Psychic Tempest telegraphs/strikes + Null Slash
        _drawAmmitEffects();     // Jaws of Ammit, Weighing of the Heart and the Duat sand pits
        _drawDimBreakZones();   // Lingering Dimension Break arcs (world-space, independent of Egregor)
        _drawEgregorDeathBursts(); // Dedicated Egregor death explosion, independent of Egregor's own lifetime

        // player and sentinel bullets sit under the enemies so they never hide what they're hitting
        // specials go last so the other bullets never bury them
        bullets.forEach(b => { if (b.type !== 'sentinel_special') drawBullet(b); });
        bullets.forEach(b => { if (b.type === 'sentinel_special') drawBullet(b); });
        // Draw non-bullet enemies first (background layer) : Goliath vẽ RIÊNG
        // sau cùng (sau cả Sigil HUD) vì Goliath giờ hay lượn gần viền trên
        // màn hình, dễ bị icon Sigil HUD đè lên nếu vẽ chung ở đây.
        enemies.forEach(e => {
            if (e.type.startsWith('enemy_bullet') || e.type === 'abyssal_chain' || e.type === 'goliath' || e.type === 'veilshroud_echo') return;
            if (e._tut && window._tutorialActive) window._drawTutorialTarget(e);
            else drawEnemy(e);
        });
        _drawSentinelSpearFx();  // spear impacts and the twelve Sentinel volley lock on, above the enemies they hit
        if (window._runGameMode === 'showdown' && typeof window._duelRenderCombat === 'function') window._duelRenderCombat(ctx);
        // Blood Arrow's impact bloom draws AFTER enemies so it sits layered
        // on top of whatever it just hit, instead of hiding underneath it.
        drawSolArrowLilies();
        if (typeof _drawDauStatus === 'function') _drawDauStatus();
        if (typeof _drawAquariusWorld === 'function') _drawAquariusWorld();
        if (typeof _drawMuiCall === 'function') _drawMuiCall();
        if (typeof _drawMuiCallDetail === 'function') _drawMuiCallDetail();
        if (typeof _drawMuiBlades === 'function') _drawMuiBlades();
        if (typeof _drawMuiImpacts === 'function') _drawMuiImpacts();
        if (typeof _drawMuiScreenOver === 'function') _drawMuiScreenOver();
        if (typeof _drawSkillSScreenOver === 'function') _drawSkillSScreenOver();
        if (typeof _drawBloodArrowTargetRings === 'function') _drawBloodArrowTargetRings();
        if (typeof _libraEyeDrawOverlay === 'function') _libraEyeDrawOverlay();
        if (typeof drawSkillAEntityOverlays === 'function') drawSkillAEntityOverlays();
        if (typeof drawSkillAVfx === 'function') drawSkillAVfx();
        if (typeof _sagArtsDrawOver === 'function') _sagArtsDrawOver(ctx);
        if (typeof _sagFxDrawArrows === 'function') _sagFxDrawArrows(ctx);
        if (typeof _sagFxDrawOver === 'function') _sagFxDrawOver(ctx);
        _drawVineBinds(); // Phōtokrystos DNT Vine Bind : growth + slow aura, on top of rooted enemies
        if (window._usePixi && window._pixiDrawBullets) {
            const _pxbT0 = performance.now();
            window._pixiDrawBullets(bullets, spiritBullets);
            const _pxbDt = performance.now() - _pxbT0;
            if (_pxbDt > 15) console.warn('[PIXI] drawBullets took ' + _pxbDt.toFixed(0) + 'ms (bullets=' + bullets.length + ')');
        } else {
            spiritBullets.forEach(drawSpiritBullet);
        }
        if (!_sagUnionActive()) spirits.forEach(drawSpirit);
        photoBrangs.forEach(drawPhotoBrang);
        if (primevalSummonEffect) drawPrimevalSummonEffect(primevalSummonEffect);
        if (typeof _drawSkillSVfx === 'function') _urielDrawCut(_drawSkillSVfx);
        if (deathStar) { drawDeathStar(); drawSkillDMarks(); }
        _urielDrawCut(drawSkillDLasers);
        _urielDrawCut(drawSkillDBolts);

        _drawCapricornMountain();

        if (laserActive) {
            playerClones.forEach(clone => drawPlayer(0.45, clone.xOffset));
            drawLaser();
            if (window._mirrorLaserEntities) _urielDrawCut(drawMirrorLaserEntities);
        }
        _drawPiscesCurrent();
        _drawPiscesAura();
        // the opening sigil pick flies the ship and its shield in; only where they are drawn moves
        const _entryY = _shipEntryOffsetY();
        if (_entryY !== 0) {
            const _entryS = _shipEntryScale();
            ctx.save();
            ctx.translate(player.x, player.y + _entryY);
            ctx.scale(_entryS, _entryS);
            ctx.translate(-player.x, -player.y);
        }
        if (!(window.Zenith && window.Zenith.hidesCombatPlayer())) {
            drawPlayer();
            if (typeof drawSigilShipUpgrades === 'function') drawSigilShipUpgrades();
            if (typeof _sagFxDrawShip === 'function') _sagFxDrawShip(ctx);
        }
        _capReserveRingSpace();
        _tyReserveRingSpace();
        if (typeof _drawTidalSurgeMeter === 'function') _drawTidalSurgeMeter();
        if (typeof _drawLeoFateMeter === 'function') _drawLeoFateMeter();
        _drawCapricornMeter();
        if (typeof _drawMuiMeter === 'function') _drawMuiMeter();
        if (typeof _drawMuiUi === 'function') _drawMuiUi();
        if (typeof _drawMuiShipStatus === 'function') _drawMuiShipStatus();
        if (typeof _drawMuiShipFx === 'function') _drawMuiShipFx();
        _drawCapricornStackRing();
        _drawTyActors();
        if (typeof _drawAquariusShip === 'function') _drawAquariusShip();
        if (typeof _drawLeoReadyAura === 'function') _drawLeoReadyAura();
        if (typeof _drawCancerReadyAura === 'function') _drawCancerReadyAura();
        if (typeof _drawGreatSageReadyAura === 'function') _drawGreatSageReadyAura();
        if (typeof _drawGreatSageGemGrantBurst === 'function') _drawGreatSageGemGrantBurst();
        drawPlayerAura();
        _drawParryBursts(); // Yog-Sothoth Accurate Parry "Temporal Fracture" burst
        _drawTeleportBursts(); // Skill Shift teleport bloom
        _drawDomainCloseBursts(); // Skill Shift domain closing collapse
        _drawYogBulletClearBursts(); // Skill Shift bullet-clear paint streaks
        drawFinalDefense();
        if (_entryY !== 0) ctx.restore();
        // the boundary barrier stays put through the entry zoom
        if (_camZoom !== 1) {
            ctx.save();
            ctx.translate(canvas.width / 2, player.y);
            ctx.scale(1 / _camZoom, 1 / _camZoom);
            ctx.translate(-canvas.width / 2, -player.y);
        }
        drawBoundaryShield();
        if (_camZoom !== 1) ctx.restore();

        if (charging && !laserActive) drawChargeEffect();
        explosions.forEach(drawExplosion);
        // Batch particle draw
        {
            const _specials = [];
            const _pixiP = window._usePixi && window._pixiDrawParticles;
            // _batches is only ever read below in the !_pixiP branch : when
            // Pixi is handling normal particles, building it was pure wasted
            // per-frame Map allocation + get/set work (every particle, every
            // frame) for a result nothing consumes.
            const _batches = _pixiP ? null : new Map();
            for (const p of particles) {
                if (p.isSummonRing || p.isLaserLine || p.isSkillGAura || p.isBarrierBreakRing || p._bloodPetal || p.isGobImpact || p.isEeSlash) { _specials.push(p); continue; }
                if (_pixiP) continue; // normal particles routed to Pixi
                // Round alpha to 0.05 steps, imperceptible diff, enables color+alpha batching
                const _a = Math.round((p.lifetime / p.maxLifetime) * 20) / 20;
                const _k = p.color + '|' + _a;
                let _b = _batches.get(_k);
                if (!_b) { _b = { color: p.color, alpha: _a, ps: [] }; _batches.set(_k, _b); }
                _b.ps.push(p);
            }
            _specials.forEach(drawParticle);
            if (_pixiP) {
                const _pxpT0 = performance.now();
                window._pixiDrawParticles(particles);
                const _pxpDt = performance.now() - _pxpT0;
                if (_pxpDt > 15) console.warn('[PIXI] drawParticles took ' + _pxpDt.toFixed(0) + 'ms (particles=' + particles.length + ')');
            } else {
                ctx.save();
                if (!_mobPerf) ctx.shadowBlur = 5;
                for (const [, _b] of _batches) {
                    ctx.globalAlpha = _b.alpha;
                    if (!_mobPerf) ctx.shadowColor = _b.color;
                    ctx.fillStyle = _b.color;
                    ctx.beginPath();
                    for (const p of _b.ps) { ctx.moveTo(p.x + p.size, p.y); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); }
                    ctx.fill();
                }
                ctx.shadowBlur = 0; ctx.globalAlpha = 1;
                ctx.restore();
            }
        }
        chainLightningEffects.forEach(drawChainLightning);
        marchoDeathBursts.forEach(_drawMarchoDeathBurst);
        marchoBarrierBursts.forEach(_drawMarchoBarrierBurst);
        if (typeof _drawMarchosiasWorldVfx === 'function') _drawMarchosiasWorldVfx();
        raphaelDeathBursts.forEach(_drawRaphaelDeathBurst);
        _drawRaphaelWisdomZones();
        if (skillFState !== 'ready') {
            const _fT0 = performance.now();
            _urielDrawCut(drawSkillF);
            window._lastFDrawMs = performance.now() - _fT0;
        }
        if (skillDCharging) drawSkillDCharging();
        if (charging) drawChargeMeter();
        if (skillShiftActive || (window._runGameMode === 'showdown' && window._duelSession && window._duelSession.shiftActive)) drawSkillShiftEffects();

        if (typeof _drawDauHud === 'function') _drawDauHud();

        // TOP LAYER, ALWAYS VISIBLE: enemy bullets, plus the two fast
        // player-facing dodge hazards that used to be able to get buried
        // under everything drawn above (enemies, particles, explosions,
        // skill effects) - Uriel's Holy Sword and Raphael's Wisdom Orb.
        // Both must stay readable no matter how much else is on screen.
        enemies.forEach(e => { if ((e.type.startsWith('enemy_bullet') && !(e._tut && window._tutorialActive)) || e.type === 'abyssal_chain') drawEnemy(e); });
        if (typeof _drawUrielHolySwords === 'function') _drawUrielHolySwords();
        _drawRaphaelWisdomOrbs();
        if (_camZoom !== 1) ctx.restore();

        // boundary line
        ctx.save();
        ctx.strokeStyle = 'rgba(0,255,255,0.25)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(0, boundaryY);
        ctx.lineTo(canvas.width, boundaryY);
        ctx.stroke();
        ctx.restore();
    }

    if (gameState === "playing") {
        // Cinematic dark vignette (HIGH full / MED half-strength)
        if (_gfxLevel < 2) {
            const _vcx = canvas.width / 2, _vcy = canvas.height / 2;
            const _vIn  = Math.min(canvas.width, canvas.height) * (_gfxLevel < 1 ? 0.22 : 0.36);
            const _vOut = Math.hypot(canvas.width, canvas.height) * 0.65;
            const _vg = ctx.createRadialGradient(_vcx, _vcy, _vIn, _vcx, _vcy, _vOut);
            _vg.addColorStop(0,   'rgba(0,0,0,0)');
            _vg.addColorStop(0.6, _gfxLevel < 1 ? 'rgba(0,2,18,0.18)'  : 'rgba(0,1,10,0.07)');
            _vg.addColorStop(1,   _gfxLevel < 1 ? 'rgba(0,3,20,0.62)'  : 'rgba(0,2,12,0.28)');
            ctx.save();
            ctx.fillStyle = _vg;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
        }

        // Dark Souls red vignette
        {
            const _now = performance.now();
            const cx = canvas.width / 2, cy = canvas.height / 2;
            const innerR = Math.min(canvas.width, canvas.height) * 0.28;
            const outerR = Math.hypot(canvas.width, canvas.height) * 0.62;

            // Hit flash: 700ms fade after each life loss
            const hitElapsed = _now - (window._hitVignetteStart || -Infinity);
            // Advanced Graphics scales the hit flash; the low lives pulse is a
            // warning and always shows.
            const _fxo = window._fxOpts;
            const _flashMul = _fxo ? (_fxo.screenFlash === false ? 0 : (_fxo.flashIntensity != null ? _fxo.flashIntensity : 100) / 100) : 1;
            const flashAlpha = hitElapsed < 700 ? (1 - hitElapsed / 700) * 0.65 * _flashMul : 0;

            // Low-lives persistent pulse (< 5 lives)
            const pulseAlpha = lives < 5 ? 0.20 + 0.14 * Math.abs(Math.sin(_now / 380)) : 0;

            const _isShowdownVig = window._runGameMode === 'showdown';
            const vignetteAlpha = _isShowdownVig ? Math.min(0.22, Math.max(flashAlpha * 0.45, pulseAlpha * 0.60)) : Math.max(flashAlpha, pulseAlpha);
            if (vignetteAlpha > 0.01) {
                const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
                grad.addColorStop(0, 'rgba(160,0,0,0)');
                grad.addColorStop(1, `rgba(200,0,0,${vignetteAlpha})`);
                ctx.save();
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.restore();
            }

            // Low-HP "RPG blood border": a harder-edged frame hugging the
            // screen edges (distinct from the soft radial pulse above,
            // which reads more like ambient bruising than a border) plus a
            // faint slow-rotating "choáng" haze : a cheap, overlay-only
            // dazed effect since this code runs after the frame is already
            // drawn and can't displace anything already on screen.
            if (window._lowHpActive) {
                const bt = _now / 900;
                const borderA = 0.16 + 0.10 * Math.abs(Math.sin(_now / 500));
                ctx.save();
                const edgeDepth = Math.min(canvas.width, canvas.height) * 0.16;
                // top
                let g = ctx.createLinearGradient(0, 0, 0, edgeDepth);
                g.addColorStop(0, `rgba(120,0,0,${borderA})`); g.addColorStop(1, 'rgba(120,0,0,0)');
                ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, edgeDepth);
                // bottom
                g = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - edgeDepth);
                g.addColorStop(0, `rgba(120,0,0,${borderA})`); g.addColorStop(1, 'rgba(120,0,0,0)');
                ctx.fillStyle = g; ctx.fillRect(0, canvas.height - edgeDepth, canvas.width, edgeDepth);
                // left
                g = ctx.createLinearGradient(0, 0, edgeDepth, 0);
                g.addColorStop(0, `rgba(120,0,0,${borderA})`); g.addColorStop(1, 'rgba(120,0,0,0)');
                ctx.fillStyle = g; ctx.fillRect(0, 0, edgeDepth, canvas.height);
                // right
                g = ctx.createLinearGradient(canvas.width, 0, canvas.width - edgeDepth, 0);
                g.addColorStop(0, `rgba(120,0,0,${borderA})`); g.addColorStop(1, 'rgba(120,0,0,0)');
                ctx.fillStyle = g; ctx.fillRect(canvas.width - edgeDepth, 0, edgeDepth, canvas.height);
                ctx.restore();

                // dazed haze : a few slow-rotating faint arcs around the
                // screen center, cheap (no per-pixel work) but reads as
                // disoriented swirling at the edge of vision
                if (_gfxLevel < 2 && window._runGameMode !== 'showdown') {
                    ctx.save();
                    ctx.translate(cx, cy);
                    const arcCount = _gfxLevel < 1 ? 3 : 2;
                    for (let i = 0; i < arcCount; i++) {
                        const rot = bt * (i % 2 === 0 ? 1 : -1) * 0.6 + i * 2.1;
                        ctx.rotate(rot - (i === 0 ? 0 : 0)); // cumulative is fine, purely decorative
                        ctx.strokeStyle = `rgba(180,0,0,${0.08 + 0.05 * Math.sin(_now / 400 + i)})`;
                        ctx.lineWidth = 30;
                        ctx.beginPath();
                        ctx.arc(0, 0, outerR * 0.75, 0, Math.PI * 0.6);
                        ctx.stroke();
                    }
                    ctx.restore();
                }
            }

            // Maou Haki oppressive darkening: dims the whole screen while
            // Dargruel's shockwave is expanding, on top of the shockwave's
            // own denser/darker fill (see drawBossShockwaves in fx.js) :
            // makes the effect feel like it's dominating the whole arena,
            // not just a localized ring.
            if (typeof bossShockwaves !== 'undefined') {
                const _maouActive = bossShockwaves.some(w => w.active && !w._isBTMWave);
                if (_maouActive) {
                    const darkPulse = 0.16 + 0.06 * Math.sin(_now / 260);
                    ctx.save();
                    ctx.fillStyle = `rgba(20,0,35,${darkPulse})`;
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.restore();
                }
            }
        }

        if (window._runGameMode !== 'showdown' && !window._hudHidden) {
            if (typeof _platform === 'undefined' || _platform !== 'mobile') drawSkillButtons();
            if (typeof drawSigilHUD === 'function') drawSigilHUD();
            if (typeof _drawGreatSageReleasePrompt === 'function') _drawGreatSageReleasePrompt();
            if (typeof _drawTidalSurgeReadyPrompt === 'function') _drawTidalSurgeReadyPrompt();
            if (typeof _drawLeoFateReadyPrompt === 'function') _drawLeoFateReadyPrompt();
            if (typeof _drawMuiReadyPrompt === 'function') _drawMuiReadyPrompt();
            if (typeof _drawSagReadyPrompt === 'function') _drawSagReadyPrompt();
            if (typeof _drawBloodArrowReadyPrompt === 'function') _drawBloodArrowReadyPrompt();
            if (typeof _drawBloodArrowChargeVignette === 'function') _drawBloodArrowChargeVignette();
            if (typeof _drawGreatSageChargeVignette === 'function') _drawGreatSageChargeVignette();
            if (typeof _drawTidalSurgeChargeVignette === 'function') _drawTidalSurgeChargeVignette();
        }

        // Goliath vẽ SAU Sigil HUD : luôn nổi bật, không bị icon Sigil che khuất
        enemies.forEach(e => { if (e.type === 'goliath') drawEnemy(e); });
        _drawPiscesImpacts();
        if (_hasBuff('dong_chay_luan_hoi') || _hasBuff('coi_mong')) _drawPiscesEvents();
        if (typeof _drawLeoEffects === 'function') _drawLeoEffects();
        if (typeof _drawDauReflectImpacts === 'function') _drawDauReflectImpacts();
        // his projectiles launch from inside his body and halo, so they draw
        // above him; underneath, a Verdict orb that struck a nearby Sentinel
        // could live and die entirely hidden, reading as a charge that never fired
        _drawGoliathOrbs(); // Absolute Verdict orb (independent object)
        _drawGoliathSwords(); // Joker Marchosias-copy sword projectiles (independent objects)
        _drawGoliathMeteorProjectiles(); // Corrupted Meteor thrown projectile (independent objects)
        // screen-space, separate pass so it's unaffected by goliath's own transform
        if (typeof _drawGoliathBossBar === 'function') {
            enemies.forEach(e => { if (e.type === 'goliath') _drawGoliathBossBar(e); });
        }
        if (typeof _drawGoliathKillBanner === 'function') _drawGoliathKillBanner();

        // Wave announcement banner (center screen)
        const _wa = _waveAnnouncedAt || 0;
        const _wcx = canvas.width / 2, _wcy = canvas.height * 0.38;
        if (_wa > 0 && window._runGameMode !== 'showdown') {
            const _wAge = performance.now() - _wa;
            if (_wAge < 2800) {
                const _wAlpha = _wAge < 200 ? _wAge / 200 : (_wAge < 2100 ? 1 : Math.max(0, 1 - (_wAge - 2100) / 700));
                const _bW = 272, _bH = 116, _bX = _wcx - _bW / 2, _bY = _wcy - _bH / 2;
                _beginScreenHud(_wcx, _wcy);
                ctx.save();
                ctx.textAlign = 'center';

                // Background
                ctx.globalAlpha = _wAlpha * 0.62;
                const _bg = ctx.createLinearGradient(_bX, _bY, _bX, _bY + _bH);
                _bg.addColorStop(0, '#060e1e');
                _bg.addColorStop(1, '#02070f');
                ctx.fillStyle = _bg;
                if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(_bX, _bY, _bW, _bH, 7); ctx.fill(); }
                else ctx.fillRect(_bX, _bY, _bW, _bH);

                // Border
                ctx.globalAlpha = _wAlpha * 0.8;
                ctx.strokeStyle = '#1b3e82'; ctx.lineWidth = 1;
                if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(_bX, _bY, _bW, _bH, 7); ctx.stroke(); }
                else ctx.strokeRect(_bX, _bY, _bW, _bH);

                ctx.globalAlpha = _wAlpha;

                // "W A V E" label with flanking lines
                const _lblY = _bY + 30;
                ctx.strokeStyle = '#1a3870'; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.moveTo(_bX + 14, _lblY); ctx.lineTo(_wcx - 44, _lblY); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(_wcx + 44, _lblY); ctx.lineTo(_bX + _bW - 14, _lblY); ctx.stroke();
                ctx.font = 'bold 11px monospace';
                ctx.fillStyle = '#3a5e9a';
                ctx.fillText('W  A  V  E', _wcx, _lblY + 1);

                // Wave number
                ctx.shadowBlur = 28; ctx.shadowColor = '#1840cc';
                ctx.font = 'bold 62px Arial';
                ctx.fillStyle = '#cce2ff';
                ctx.fillText(String(_waveNumber), _wcx, _wcy + 34);
                ctx.shadowBlur = 0;

                // Bottom label
                ctx.font = '10px monospace';
                ctx.fillStyle = '#253c62';
                ctx.fillText(':  I N C O M I N G  :', _wcx, _bY + _bH - 11);

                ctx.restore();
                _endScreenHud();
            }
        }
        // Timeline Distortion announcement, for the runs where Kanade's cutscene
        // is skipped. Sits below the wave banner and opens after it so the two
        // never share the screen at full strength.
        const _tdb = window._tdSkipBannerAt || 0;
        if (_tdb > 0 && window._timelineDistortion) {
            const _tAge = performance.now() - _tdb - 1200;
            if (_tAge > 0 && _tAge < 4000) {
                const _tA = _tAge < 260 ? _tAge / 260 : (_tAge < 3200 ? 1 : Math.max(0, 1 - (_tAge - 3200) / 800));
                const _e = window._timelineDistortion;
                const _tdColors = _timelineDistortionColors(window._getTimelineDistortionArt(_e).art.accent);
                const _tW = 360, _tH = 92;
                const _tX = _wcx - _tW / 2, _tY = canvas.height * 0.60 - _tH / 2;
                _beginScreenHud(_wcx, canvas.height * 0.60);
                ctx.save();
                ctx.textAlign = 'center';

                ctx.globalAlpha = _tA * 0.66;
                const _tg = ctx.createLinearGradient(_tX, _tY, _tX, _tY + _tH);
                _tg.addColorStop(0, '#140a24');
                _tg.addColorStop(1, '#07030f');
                ctx.fillStyle = _tg;
                if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(_tX, _tY, _tW, _tH, 7); ctx.fill(); }
                else ctx.fillRect(_tX, _tY, _tW, _tH);

                ctx.globalAlpha = _tA * 0.85;
                ctx.strokeStyle = _tdColors.border; ctx.lineWidth = 1;
                if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(_tX, _tY, _tW, _tH, 7); ctx.stroke(); }
                else ctx.strokeRect(_tX, _tY, _tW, _tH);

                ctx.globalAlpha = _tA;
                ctx.font = 'bold 10px monospace';
                ctx.fillStyle = '#7a5aa8';
                ctx.fillText('T I M E L I N E   D I S T O R T I O N', _wcx, _tY + 22);

                ctx.shadowBlur = 18; ctx.shadowColor = _tdColors.glow;
                ctx.font = 'bold 26px Arial';
                ctx.fillStyle = _tdColors.title;
                ctx.fillText(_timelineDistortionName(_e), _wcx, _tY + 52);
                ctx.shadowBlur = 0;

                ctx.font = '11px monospace';
                ctx.fillStyle = '#9fd8ff';
                ctx.fillText(_e.playerHalf, _wcx, _tY + 70);
                ctx.fillStyle = '#ff9fbf';
                ctx.fillText(_e.enemyHalf, _wcx, _tY + 84);
                ctx.restore();
                _endScreenHud();
            }
        }

        // Rest-phase countdown banner
        if (_wavePhase === 'rest' && _waveRestTimer > 0 && !window._hudHidden) {
            const _restSec = Math.ceil(_waveRestTimer / 1000);
            const _isClear = _waveRestTimer <= 3100;
            const _age = (_isClear ? 3000 : (typeof WAVE_REST_DURATION !== 'undefined' ? WAVE_REST_DURATION : 5000)) - _waveRestTimer;
            const _alpha = _age < 300 ? _age / 300 : 0.72;
            _beginScreenHud(_wcx, _wcy);
            ctx.save();
            ctx.textAlign = 'center';
            ctx.globalAlpha = _alpha * 0.38;
            ctx.fillStyle = _isClear ? '#020f06' : '#020a18';
            ctx.fillRect(_wcx - 110, _wcy - 26, 220, 44);
            ctx.globalAlpha = _alpha * 0.5;
            ctx.strokeStyle = _isClear ? '#224433' : '#334466'; ctx.lineWidth = 1;
            ctx.strokeRect(_wcx - 110, _wcy - 26, 220, 44);
            ctx.globalAlpha = _alpha;
            ctx.font = '11px monospace';
            ctx.fillStyle = _isClear ? '#336644' : '#445566';
            ctx.fillText(_isClear ? 'WAVE CLEARED  :  NEXT IN' : 'NEXT WAVE IN', _wcx, _wcy - 6);
            ctx.font = 'bold 20px monospace';
            ctx.fillStyle = _isClear ? '#55cc88' : '#88aacc';
            ctx.shadowBlur = 8; ctx.shadowColor = _isClear ? '#22aa55' : '#2244aa';
            ctx.fillText(`${_restSec}s`, _wcx, _wcy + 16);
            ctx.restore();
            _endScreenHud();
        }

        // HUD panel (top right)
        if (window._runGameMode !== 'showdown' && !window._hudHidden) {
        _beginScreenHud(canvas.width, 0);
        ctx.save();
        const _hMob = _isMobile;
        const _hW = _hMob ? 148 : 192;
        const _hX = canvas.width - _hW - 12;
        const _hY = 10;
        const _hPad = 12;
        const _rH = _hMob ? 22 : 26;
        const _yuukiRow = _yuukiBonus > 0 ? _rH : 0;
        const _walpurgisRow = _walpurgisStacks() > 0 ? _rH : 0;
        const _hH = (_hMob ? 172 : 198) + _yuukiRow + _walpurgisRow;
        // Other screen elements read this edge in canvas coordinates.
        window._statsHudBottom = (_hY + _hH) * (window._hudScale || 1);

        // Panel background
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#050c1a';
        ctx.beginPath();
        ctx.moveTo(_hX + 8, _hY);
        ctx.lineTo(_hX + _hW - 8, _hY); ctx.arc(_hX + _hW - 8, _hY + 8, 8, -Math.PI/2, 0);
        ctx.lineTo(_hX + _hW, _hY + _hH - 8); ctx.arc(_hX + _hW - 8, _hY + _hH - 8, 8, 0, Math.PI/2);
        ctx.lineTo(_hX + 8, _hY + _hH); ctx.arc(_hX + 8, _hY + _hH - 8, 8, Math.PI/2, Math.PI);
        ctx.lineTo(_hX, _hY + 8); ctx.arc(_hX + 8, _hY + 8, 8, Math.PI, 3*Math.PI/2);
        ctx.closePath(); ctx.fill();

        ctx.globalAlpha = 0.20;
        ctx.strokeStyle = '#1a3a7a'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(_hX + 8, _hY);
        ctx.lineTo(_hX + _hW - 8, _hY); ctx.arc(_hX + _hW - 8, _hY + 8, 8, -Math.PI/2, 0);
        ctx.lineTo(_hX + _hW, _hY + _hH - 8); ctx.arc(_hX + _hW - 8, _hY + _hH - 8, 8, 0, Math.PI/2);
        ctx.lineTo(_hX + 8, _hY + _hH); ctx.arc(_hX + 8, _hY + _hH - 8, 8, Math.PI/2, Math.PI);
        ctx.lineTo(_hX, _hY + 8); ctx.arc(_hX + 8, _hY + 8, 8, Math.PI, 3*Math.PI/2);
        ctx.closePath(); ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.textAlign = 'right';
        let _ry = _hY + 10;

        // Timer
        const _elSec = Math.floor(gameElapsedTime / 1000);
        const _tmm = String(Math.floor(_elSec / 60)).padStart(2, '0');
        const _tss = String(_elSec % 60).padStart(2, '0');
        ctx.font = _hMob ? 'bold 13px monospace' : 'bold 18px monospace';
        ctx.fillStyle = '#7ab8f5';
        _iconText('clock', `${_tmm}:${_tss}`, _hX + _hW - _hPad, _ry + (_hMob ? 13 : 17), _hMob ? 12 : 16);
        _ry += _rH + 2;

        // Divider
        ctx.globalAlpha = 0.30; ctx.strokeStyle = '#2a4a8a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(_hX + 10, _ry); ctx.lineTo(_hX + _hW - 10, _ry); ctx.stroke();
        ctx.globalAlpha = 1; _ry += 7;

        // Wave number
        ctx.font = _hMob ? 'bold 14px Arial' : 'bold 18px Arial';
        ctx.shadowBlur = 7; ctx.shadowColor = '#3366cc';
        ctx.fillStyle = '#b8d0ff';
        ctx.fillText(`WAVE  ${_waveNumber}`, _hX + _hW - _hPad, _ry + (_hMob ? 13 : 17));
        ctx.shadowBlur = 0;
        _ry += _rH + 2;

        // Enemy count (manual loop instead of .filter().length : this runs
        // every frame in the HUD and enemies can hold 100+ entries in heavy
        // combat, no need to allocate a filtered copy just to count)
        let _aliveCount = 0;
        for (const e of enemies) {
            if (!e.type.startsWith('enemy_bullet') && e.type !== 'abyssal_chain' && e.type !== 'veilshroud_echo') _aliveCount++;
        }
        ctx.font = _hMob ? '11px monospace' : '13px monospace';
        if (_wavePhase === 'rest') {
            const _restSec = Math.ceil(_waveRestTimer / 1000);
            ctx.fillStyle = '#667788';
            _iconText('cycle', `${_restSec}s  ·  ${_aliveCount} alive`, _hX + _hW - _hPad, _ry + (_hMob ? 11 : 13), _hMob ? 10 : 12);
        } else {
            // _waveQueue is only populated for the old fixed-15s queue - waves
            // now always use the trickle spawner instead (_WAVE_TRICKLE_MIN
            // dropped to 1), whose still-to-spawn count lives in
            // _waveSpawnBudget instead, or this always undercounted down to
            // just _aliveCount once the queue-based path stopped being used.
            const _total = _aliveCount + (_waveSpawnBudget ? _waveTrickleBudgetLeft() : _waveQueue.length);
            const _pulseCnt = 0.7 + 0.3 * Math.abs(Math.sin(performance.now() / 600));
            ctx.fillStyle = _total > 0 ? `rgba(255,160,80,${_pulseCnt})` : '#446644';
            _iconText('target', _total > 0 ? `${_total} enemies` : 'clearing...', _hX + _hW - _hPad, _ry + (_hMob ? 11 : 13), _hMob ? 10 : 12);
        }
        _ry += (_hMob ? 16 : 20);

        // Divider
        ctx.globalAlpha = 0.30; ctx.strokeStyle = '#2a4a8a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(_hX + 10, _ry); ctx.lineTo(_hX + _hW - 10, _ry); ctx.stroke();
        ctx.globalAlpha = 1; _ry += 7;

        // Stats
        ctx.font = _hMob ? '12px Arial' : '16px Arial';
        const _fH = _hMob ? 12 : 16;

        ctx.fillStyle = '#cccccc';
        _iconText('diamond', score.toLocaleString(), _hX + _hW - _hPad, _ry + _fH, _hMob ? 10 : 13);
        _ry += _rH;

        if (lives < 5) {
            const _bt = performance.now();
            const _blink = 0.7 + 0.3 * Math.abs(Math.sin(_bt / 380));
            ctx.fillStyle = `rgb(255,${Math.round(40 * _blink)},${Math.round(40 * _blink)})`;
        } else { ctx.fillStyle = '#cccccc'; }
        _iconText('heart', String(lives), _hX + _hW - _hPad, _ry + _fH, _hMob ? 11 : 14);
        _ry += _rH;

        ctx.fillStyle = '#88ccff';
        _iconText('plus', String(sentinels.length), _hX + _hW - _hPad, _ry + _fH, _hMob ? 10 : 13);
        _ry += _rH;

        ctx.fillStyle = '#ffdd55';
        _iconText('bolt', String(teslaCoils.length), _hX + _hW - _hPad, _ry + _fH, _hMob ? 11 : 14);

        if (_yuukiRow > 0) {
            _ry += _rH;
            ctx.fillStyle = '#ffaaaa';
            _iconText('swords', `Yuuki +${Math.round(_yuukiBonus * 100)}%`, _hX + _hW - _hPad, _ry + _fH, _hMob ? 10 : 13);
        }

        if (_walpurgisRow > 0) {
            _ry += _rH;
            ctx.fillStyle = '#c86464';
            const _wpLabel = `Walpurgis x${_walpurgisStacks()}`;
            ctx.fillText(_wpLabel, _hX + _hW - _hPad, _ry + _fH);
            if (_walpurgisIconImg.complete && _walpurgisIconImg.naturalWidth > 0) {
                const _wpIconSize = _fH + 2;
                const _wpLabelW = ctx.measureText(_wpLabel).width;
                ctx.drawImage(_walpurgisIconImg, _hX + _hW - _hPad - _wpLabelW - _wpIconSize - 4, _ry + _fH - _wpIconSize, _wpIconSize, _wpIconSize);
            }
        }

        ctx.restore();
        _endScreenHud();
        }
    } else if (gameState === "start") {
        _drawStartScreen();
    } else if (gameState === "gameover") {
        const _cx = canvas.width / 2, _cy = canvas.height / 2;
        // Cinematic radial vignette
        const _rvg = ctx.createRadialGradient(_cx, _cy, canvas.height * 0.12, _cx, _cy, canvas.height * 0.72);
        _rvg.addColorStop(0, "rgba(14,2,2,0.84)");
        _rvg.addColorStop(1, "rgba(0,0,0,0.97)");
        ctx.fillStyle = _rvg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // The Voyage Recap (js/recap.js) covers the screen from here.
    }
    if (window._usePixi && window._pixiRender) {
        const _pxT0 = performance.now();
        window._pixiRender();
        const _pxDt = performance.now() - _pxT0;
        if (_pxDt > 15 && (window._runGameMode !== 'showdown' || window._debugSessionActive)) console.warn('[PIXI] render took ' + _pxDt.toFixed(0) + 'ms (bullets=' + bullets.length + ', particles=' + particles.length + ')');
    }
    if (typeof _drawSigilChromFlash === 'function') _drawSigilChromFlash();
    _drawYogShiftPocketWatch();
    _drawYogShiftTeleportHint();
    ctx.restore();
    if (window._sigilPicker && typeof drawSigilPicker === 'function') drawSigilPicker();
    // First frame of the cutscene: the battlefield below is final now, so take
    // the picture before the overlay goes on top of it.
    if (window._kanadeCutscene && (!_freezeSnap || !_freezeSnap._filled)) _captureFreezeSnapshot();
    // Releasing the freeze: the live scene above was drawn in full, and the
    // snapshot goes over it at whatever the front has left. It is a still
    // frame with nothing moving in it, so holding it opaque to the last frame
    // and then cutting showed as a jump; this way the live scene is already
    // all that is left by the time the cutscene ends.
    if (window._kanadeCutscene && _snapFits && _snapA > 0.002 && _snapA < 0.999) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = _snapA;
        ctx.drawImage(_freezeSnap, 0, 0);
        ctx.globalAlpha = 1;
    }
    // Mobile buttons are a DOM layer above the canvas, so the cutscene hides it
    // while it plays. visibility, not display, so the sigil picker's own
    // show/hide of #mc is left alone.
    if (!!window._kanadeCutscene !== !!window._kanadeMcHidden) {
        window._kanadeMcHidden = !!window._kanadeCutscene;
        const _mcLayer = document.getElementById('mc');
        if (_mcLayer) _mcLayer.style.visibility = window._kanadeMcHidden ? 'hidden' : '';
    }
    // Kanade's boss-wave cutscene sits on top of everything, same as the
    // sigil picker - the sim is frozen behind it while it plays.
    if (window._kanadeCutscene && typeof drawKanadeCutscene === 'function') drawKanadeCutscene();
    if (window._tutorialActive && typeof drawTutorial === 'function') drawTutorial();
    if (window._runGameMode === 'showdown' && typeof window._duelRenderHUD === 'function') window._duelRenderHUD(ctx);
    // Debug console's Kanade model viewer, over everything including the
    // cutscene so it can be opened at any time. The Pixi canvas sits above
    // this one, and its nebulae and particles would tint her through the
    // viewer, so it is hidden while the viewer is open.
    if (!!window._kanadeDebugModel !== !!window._kanadeDebugPixiHidden) {
        window._kanadeDebugPixiHidden = !!window._kanadeDebugModel;
        const _pxLayer = document.getElementById('pixiCanvas');
        if (_pxLayer) _pxLayer.style.visibility = window._kanadeDebugPixiHidden ? 'hidden' : '';
    }
    if (window._kanadeDebugModel && typeof window._kanadeDebugModelDraw === 'function') {
        window._kanadeDebugModelDraw();
    }
    // Cheap Echo retains its original overlay position.
    if (gameState === "playing" && (_mobPerf || _gfxLevel >= 2)) _drawGoliathEchoCasts();
}

// Start Screen, Pisces Constellation
const _startPiscesStars = [
        // Western fish (top-left loop)
        [-0.55, 0.10, 2.8], // η Psc
        [-0.72, 0.00, 3.6], // ο Psc
        [-0.82, -0.14, 4.1], // α Psc (Alrescha - knot)
        [-0.68, -0.28, 4.2],
        [-0.48, -0.32, 4.3],
        [-0.30, -0.20, 3.9],
        [-0.38, -0.06, 3.7],
        // Cord connecting
        [-0.22, 0.08, 4.4],
        [-0.06, 0.18, 4.3],
        [0.10, 0.12, 4.2],
        // Eastern fish (right circle)
        [0.26, 0.04, 3.5], // γ Psc
        [0.42, -0.10, 3.7], // κ Psc
        [0.58, -0.22, 4.0],
        [0.62, -0.06, 3.8],
        [0.54, 0.12, 4.1],
        [0.38, 0.22, 3.9],
        [0.22, 0.18, 3.6], // ε Psc
    ];
const _startPiscesLines = [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], // western fish loop
        [6, 7], [7, 8], [8, 9], [9, 10],                  // cord
        [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 16], [16, 10] // eastern fish loop
    ];

function _drawStartScreen() {
    const now = performance.now();
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    // Pisces constellation star positions (normalized -1..1 → screen)
    // Based on real Pisces star pattern: two fish connected by a cord
    const scale = Math.min(canvas.width, canvas.height) * 0.30;
    const offX = cx;
    const offY = cy - scale * 0.05;

    // Stars: [x, y, magnitude], normalized coords centered on constellation
    const piscesStars = _startPiscesStars;

    // Constellation lines (index pairs)
    const lines = _startPiscesLines;

    // Draw constellation lines, sáng rõ hơn
    ctx.save();
    lines.forEach(([a, b]) => {
        const ax = offX + piscesStars[a][0] * scale;
        const ay = offY + piscesStars[a][1] * scale;
        const bx = offX + piscesStars[b][0] * scale;
        const by = offY + piscesStars[b][1] * scale;

        const lineAlpha = 0.28 + 0.12 * Math.sin(now / 2000 + a * 0.4);
        ctx.strokeStyle = `rgba(140, 230, 255, ${lineAlpha})`;
        ctx.lineWidth = 1.2;
        if (!_mobPerf) ctx.shadowColor = '#40ccff';
        if (!_mobPerf) ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
        ctx.stroke();
    });
    ctx.shadowBlur = 0;
    ctx.restore();

    // Draw constellation stars, rực rỡ, nhấp nháy như ánh sáng cuối đường
    piscesStars.forEach(([sx, sy, mag], idx) => {
        const px = offX + sx * scale;
        const py = offY + sy * scale;

        // Nhấp nháy: dim xuống rồi sáng lại, mỗi sao lệch pha
        const t = now / 1000 + idx * 0.73;
        // "Ánh sáng cuối con đường", gần như tắt hẳn rồi bùng sáng lại
        const raw = Math.sin(t) * Math.sin(t * 0.7) * Math.sin(t * 1.3);
        const twinkle = 0.35 + 0.65 * (raw * 0.5 + 0.5);

        const r = Math.max(1.8, (5.2 - mag) * 1.1); // kích thước theo magnitude
        const baseAlpha = (5.5 - mag) / 4.5; // sao sáng hơn = alpha cao hơn

        ctx.save();

        // Diffraction spikes + halo (skip on mobile)
        if (!_mobPerf) {
            if (mag < 3.8) {
                ctx.globalAlpha = twinkle * baseAlpha * 0.55;
                ctx.strokeStyle = '#c0eeff';
                ctx.lineWidth = 0.8;
                const spikeLen = r * 4.5 * twinkle;
                [[px - spikeLen, py, px + spikeLen, py], [px, py - spikeLen, px, py + spikeLen]].forEach(([x1, y1, x2, y2]) => {
                    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
                });
            }
            // Outer glow halo
            ctx.globalAlpha = twinkle * baseAlpha * 0.45;
            const haloR = r * 5 * (0.8 + 0.2 * twinkle);
            const hG = ctx.createRadialGradient(px, py, 0, px, py, haloR);
            hG.addColorStop(0, 'rgba(140,220,255,0.9)');
            hG.addColorStop(0.4, 'rgba(80,180,255,0.3)');
            hG.addColorStop(1, 'transparent');
            ctx.fillStyle = hG;
            ctx.beginPath(); ctx.arc(px, py, haloR, 0, Math.PI * 2); ctx.fill();
        }

        // Core star, sáng rõ
        ctx.globalAlpha = twinkle * Math.min(1, baseAlpha * 1.3);
        const cG = ctx.createRadialGradient(px, py, 0, px, py, r * 1.6);
        cG.addColorStop(0, '#ffffff');
        cG.addColorStop(0.25, '#d0f0ff');
        cG.addColorStop(0.7, 'rgba(80,200,255,0.5)');
        cG.addColorStop(1, 'transparent');
        ctx.fillStyle = cG;
        ctx.beginPath(); ctx.arc(px, py, r * 1.6, 0, Math.PI * 2); ctx.fill();

        ctx.restore();
    });

    // Subtle "PISCES" label near constellation
    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = '11px monospace';
    ctx.fillStyle = `rgba(100,200,255,${0.25 + 0.12 * Math.sin(now / 2000)})`;
    ctx.letterSpacing = '3px';
    _iconText('pisces', 'PISCES', offX + piscesStars[14][0] * scale + 30, offY + piscesStars[14][1] * scale - 14, 9);
    ctx.restore();

    // Title text
    ctx.save();
    ctx.textAlign = 'center';

    // Subtle glow behind title
    if (!_mobPerf) ctx.shadowColor = '#00ddff';
    if (!_mobPerf) ctx.shadowBlur = 38;
    ctx.font = 'bold 62px "Georgia", serif';
    const titlePulse = 0.88 + 0.12 * Math.sin(now / 1800);
    ctx.fillStyle = `rgba(0, 220, 255, ${titlePulse})`;
    ctx.fillText('Pisces: Space Journey', cx, cy - scale * 0.72);
    ctx.shadowBlur = 0;

    // Thin underline
    const titleW = ctx.measureText('Pisces: Space Journey').width;
    const lineY = cy - scale * 0.72 + 10;
    const lineAlpha = 0.25 + 0.15 * Math.sin(now / 1400);
    const lineG = ctx.createLinearGradient(cx - titleW / 2, 0, cx + titleW / 2, 0);
    lineG.addColorStop(0, 'transparent');
    lineG.addColorStop(0.3, `rgba(0,200,255,${lineAlpha})`);
    lineG.addColorStop(0.7, `rgba(0,200,255,${lineAlpha})`);
    lineG.addColorStop(1, 'transparent');
    ctx.strokeStyle = lineG;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx - titleW / 2, lineY); ctx.lineTo(cx + titleW / 2, lineY); ctx.stroke();

    ctx.restore();
}

