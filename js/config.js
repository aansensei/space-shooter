// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
const TD_FLOW_PLAYER_CD = 0.35;
const TD_FLOW_ENEMY_BULLET = 1.25;
const TD_FLOW_ENEMY_CD = 0.25;
const TD_FLOW_JOKER_SWORD_CD = 650;
const TD_FAVOR_REGEN = 0.01;
const TD_FAVOR_FLAT_DR = 100;
const TD_FAVOR_DR = 0.10;
const TD_FAVOR_SHIELD_RECHARGE = 30000;
const TD_FAVOR_SENTINEL_SHIELD_BASE = 1000;
const TD_FAVOR_SENTINEL_SHIELD_PER_WAVE = 20;
const TD_FAVOR_ATK = 0.10;
const TD_ADAPT_STEP = 0.15;
const TD_ADAPT_CAP = 0.45;
const TD_ADAPT_FRESH = 1.20;
const TD_ADAPT_SKILLS = ['A', 'S', 'D', 'F'];

const canvas = document.getElementById("gameCanvas");
// Synchronize presentation because each frame clears and redraws this canvas.
// Keep alpha enabled so the separate background canvas remains visible.
const ctx = canvas.getContext("2d", { desynchronized: false });
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;
// Default smoothing quality is browser-dependent and can look noticeably
// pixelated/aliased when the large generated sprite art (weapons, bullets,
// sentinel shell, etc.) gets scaled way down to its small in-game render
// size — request the browser's best resampling filter explicitly.
ctx.imageSmoothingQuality = "high";

// Fisher-Yates shuffle. `arr.sort(() => Math.random() - 0.5)` looks random
// but is measurably biased (V8's TimSort makes fewer comparisons than a true
// shuffle needs, so items tend to stay closer to their original position) —
// this was the reason certain sigils were showing up far less often in the
// picker than others. Always use this instead of a random sort comparator.
function _shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

const btnMarginLeft = 20, btnMarginBottom = 20, btnRadius = 25, btnGap = 12;
// A run starts with START_LIVES; no source of extra lives goes past MAX_LIVES.
const START_LIVES = 10, MAX_LIVES = 12;
let gameState = "start", lives = START_LIVES, score = 0, gameStartTime = 0;
let gameElapsedTime = 0; // Thời gian game thực tế (bị slow bởi Yog-Sothoth)
let _gameOverPlayTime = 0; // ms played, captured at game over
let nextLifeMilestone = 500000;

// atk: the player's attack-power stat every in-scope friendly damage
// formula is expressed as a coefficient of (docs/combat-scaling-rebalance.md).
// Starts at PLAYER_BASE_ATK and grows via _atkWaveMult() as waves clear
// (recalculated in _updateWaveSystem, main.js; reset here on a new run).
// Rescaled to a round 1000 baseline per AanSensei (was 115): every formula
// below that multiplies player.atk had its own coefficient divided by the
// same 115/1000 ratio, so that rescale alone didn't change output - only
// removing each formula's separate target-Max-HP percent term did. Had a
// temporary +40% compensating buff (1400) layered on top after the strip;
// reverted back to the plain 1000 baseline per AanSensei once the sigil
// power pass, player-only wave scaling and Goliath buffs landed instead.
const PLAYER_BASE_ATK = 1000;
const player = { x: canvas.width / 2, y: canvas.height - 60, width: 40, height: 40, speed: 8.6, hitRadius: 5.75, atk: PLAYER_BASE_ATK }; // must match the cyan dot drawn in render.js, change both or neither
let playerClones = [];
let lastAutoFire = 0;
const autoFireInterval = 135; // 135ms = base 168ms with the +20% fire rate bonus already baked in

let bullets = [], enemies = [], explosions = [], particles = [], chainLightningEffects = [], marchoDeathBursts = [], marchoBarrierBursts = [], raphaelDeathBursts = [], raphaelWisdomOrbs = [], raphaelWisdomZones = [];
let demonGiftEffect = { active: false, endTime: 0 };
let gloryForJusticeActive = false;
let finalDefense = { playerShield: true, boundaryShield: true, playerCooldownEnd: 0, boundaryCooldownEnd: 0 }; // both start true so they are ready from hit 1
let chainLightningCooldownEnd = 0;

let hasTriggeredLastStand = false;
let playerAbsoluteShield = false;

let bossShockwaves = [];
let raphaelLasers = [];
let marchosiasBlades = []; // Global array, blades tồn tại độc lập, không bị ngắt
let _thaelisSlashes = []; // close range axe strikes, live on their own so they outlast the caster
let _thaelisWaves = []; // Ulysses' Return waves, independent of the Thaelis that cast them
let _thaelisCutFx = []; // sparks where a wave cut an ally shot, {x, y, angle, age}
let _thaelisClock = 0;
let _thaelisDeathFx = []; // Thaelis going down: {x, y, r, kind ('fall' into a Cocoon, 'slain' for good), age, dur, rot}

// Accurate Parry (Yog-Sothoth)
let accurateParryActive = false;
let accurateParryEndTime = 0;

// Nội tại Vệ Binh
let sentinels = [];
let killCountForPassive = 0;
const MAX_SENTINELS = 12;

// Skill Shift: Yog-Sothoth (Thao túng Không Thời Gian)
let skillShiftActive = false;
let skillShiftChargeStart = 0;
const skillShiftCooldown = 11000; // base CD 11s (scales with hold duration)
let lastSkillShift = -Infinity; // -Infinity so the skill is ready immediately, 0 would lock it for 11s on start
const skillShiftMaxCharge = 3000; // 3 giây tụ lực tối đa
const skillShiftMaxHold = 8000; // 8 giây giữ tối đa tự hủy

// Skill A
let skillAOrbs = [], skillAActive = false, lastSkillA = -Infinity;
const skillACooldown = 6000, maxSkillAOrbs = 80;
let skillASensorRadius = 0;
let scatteredProjectiles = [];
let skillADefensiveCharges = 0;
let dimensionalRifts = []; // Dimensional Rift zones spawned on Skill A hit

// Skill S
let spirits = [];
const MAX_SPIRITS = 2; // kept for compatibility
let primevalEnergy = 0; // 0–100: Primeval Creation meter
let photoBrangs = []; // bouncing boomerangs from Phōtokrystos
let primevalSummonEffect = null; // summoning circle animation
let _spiritCooldownOverrideUntil = 0; // after Phōtokrystos BTM, force 40s CD
let lastSkillS = -Infinity;
const skillSCooldown = 12000;
let spiritBullets = [], spiritParticles = [], bladeArcProjectiles = [], spiritSpinners = [];

// Skill D
let skillDCharging = false, skillDChargeStartTime = 0;
const skillDChargeTime = 2000;
let deathStar = null, lastSkillD = -Infinity;
const skillDCooldown = 10000;
// Death Star's actual visible/contact radius = deathStar.size * this
// multiplier (matches the base disc drawn at size*2.5 scaled by DS_SCALE =
// 2.0/2.8 in js/render/skill-d.js) — shared between js/skills/skill-d.js's own contact
// check and entities.js's Galactic Spaceships proximity-spawn check so the
// two can never drift apart.
const SKILLD_CONTACT_MULT = 2.5 * (2.0 / 2.8);
window.skillDSpaceships = []; // allied drones spawned on Death Star kills
window.skillDLasers = []; // {startX,startY,endX,endY,life} — mark->laser cycle beams
window.skillDBolts = []; // {x1,y1,x2,y2,life} — short-lived spaceship firing-bolt visuals

// Skill F
let lastSkillF = -Infinity;
const skillFCooldown = 7000;
let skillFState = "ready", skillFChargeStart = 0, skillFSweepStart = 0;
let skillFDirection = 1;
let skillFSweepDuration = 1000;
const BULLET_SLASH_FX_MS = 380;
// Great Sage sigil (Ransacked Treasury): up to 3 stolen enemy gems held at
// once, one of each kind (FIFO — oldest is the one spent first), each one an
// enemy type string from SKILL_F_ELITE_TIERS below. Never decays on its own.
let _greatSageGems = [];
// Great Sage sigil (Ransacked Treasury): widens the sweep cone with every
// kill landed during the current cast; resets to 0 at the start of each sweep
let _skillFKillsThisSweep = 0;
const SKILL_F_ELITE_TIERS = ['thaelis', 'raphael', 'egregor', 'marchosias', 'veilshroud', 'dargruel', 'leviathan', 'goliath'];
// Great Sage sigil only: impact flashes for the Ruyi staff sweep, one per
// enemy struck this sweep, drawn by js/render/skill-f.js and pruned there
let _skillFHitFlashes = [];
// Great Sage sigil only: active stolen-attack effects (telegraphs, sweeps,
// delayed strikes) spent gems enqueue - see _castStolenGemAttack/
// _updateGreatSageEffects in js/skills/sigil-great-sage.js and _drawGreatSageEffects in
// js/render/skill-f.js
let _greatSageEffects = [];

// Cancer sigil (Tidal Flow / Riptide Surge): fed by every hit a Gaia Barrier
// or a Tidal Flow Iron Body layer absorbs (see dealDamage, entities/core.js).
// Fills to TIDAL_SURGE_METER_MAX, then spawns a whirlpool and resets to 0.
let _tidalSurgeMeter = 0;
const TIDAL_SURGE_METER_MAX = 4000;
// Active whirlpools: {x, y, phase, timer, hitEnemies}. Advanced by
// _updateTidalSurge (js/skills/sigil-cancer.js), drawn by js/render/sigil-cancer.js.
let _tidalSurgeEffects = [];
// Cancer sigil (Lunar Aegis / Ocean Hunter): queued bite visuals, one per
// enemy executed at low HP - {x, y, spawnAt, duration, fromLeft}.
let _oceanHunterBites = [];

let screenShake = { intensity: 0, duration: 0 };
// Throttle: chỉ upgrade shake nếu mạnh hơn hoặc shake hiện tại đã hết
function _setShake(intensity, duration) {
    if (intensity >= screenShake.intensity || screenShake.duration <= 0) {
        screenShake = { intensity, duration };
    }
}

// Skill G
let skillGCharge = 0;
let skillGActive = false;
let skillGEndTime = 0;
let skillGBorderOpacity = 0;
let energyOrbs = [];
let teslaCoils = [];
let teslaBolts = [];
let teslaRings = [];
const MAX_TESLA_COILS = 4;
const ENERGY_ORB_SIZE = 15;
const TESLA_COIL_SIZE = 20;
const TESLA_AURA_RADIUS = TESLA_COIL_SIZE * 10;
// Visual only: the ring is drawn wider than the coil's 20px hitbox
// (TESLA_COIL_SIZE), with 6 pylons on a circle of TESLA_PYLON_R.
const TESLA_COIL_VISUAL_R = 26;
const TESLA_PYLON_R = 20;
const TESLA_AURA_DR_SHRED = 0.05;
const TESLA_AURA_FLAT_DR_SHRED = 100;
// Base volley timing is 500ms scan / 100ms windup / 100ms stagger, all
// divided by the +20% fire rate bonus.
const TESLA_BOLT_FIRE_RATE_MULT = 1.2;
const TESLA_BOLT_SCAN_MS = 500 / TESLA_BOLT_FIRE_RATE_MULT;
const TESLA_BOLT_WINDUP_MS = 100 / TESLA_BOLT_FIRE_RATE_MULT;
const TESLA_BOLT_STAGGER_MS = 100 / TESLA_BOLT_FIRE_RATE_MULT;
// When several coils slow the same enemy (overlapping auras, or bolts from
// different coils), the strongest slow lands in full and every extra coil
// contributes only this fraction of its slow (i.e. 40% less effective).
const TESLA_OVERLAP_SLOW_EFFECT = 0.60;
const TESLA_BOLT_SLOW_MS = 1500;
const TESLA_BOLT_SLOW_MULT = 0.68;
// Coil stacks: every bolt launched adds one, each lasting TESLA_STACK_MS.
// Per stack: +8% fire rate, +5% ATK on every bolt hit. At 5 stacks the next
// bolt is empowered (root, extra ATK and lost-HP damage) and stacks reset
// to 1 (the empowered bolt counts as the first stack of the next cycle).
// Enemy bullets entering a coil aura roll once, this chance to vanish.
const TESLA_AURA_BULLET_VANISH_CHANCE = 0.25;
const TESLA_STACK_MAX = 5;
const TESLA_STACK_MS = 1500;
const TESLA_STACK_FIRE_RATE = 0.08;
const TESLA_STACK_ATK = 0.05;
const TESLA_EMPOWER_ATK = 0.18;
const TESLA_EMPOWER_LOST_HP = 0.10;
const TESLA_EMPOWER_MAXHP = 0.0225;
const TESLA_EMPOWER_ROOT_MS = 750;
const TESLA_BOLT_MAX_TARGETS = 5;
const TESLA_BOLT_DAMAGE = 0.25;
const TESLA_COIL_MAX_BOLTS = 500;

// Tụ đạn & Overload
let charging = false, chargeStartTime = 0;
const maxChargeTime = 1000;
const maxMultiplier = 10;
const overloadChargeTime = 3000;

// Tia laze
const LASER_ATK_RATIO = 0.5434;
const LASER_MAXHP_RATIO = 0.0008;
let laserActive = false, laserStartTime = 0, lastLaserTick = 0;
const laserDuration = 12000;
const laserCooldownDuration = 9000;
const laserTickInterval = 155;
let laserCooldownEnd = 0;

// Spawn enemy (legacy timer kept for Yog-Sothoth offset)
let lastEnemySpawn = 0;
const initialSpawnInterval = 1494, spawnDecreaseRate = 50, minSpawnInterval = 370;

// Combat scaling (docs/combat-scaling-rebalance.md Part 2): the wave-based
// growth multiplier every enemy's own ATK stat scales by - +2% per wave up
// to +30% at wave 16+, so bounded flat damage keeps some relevance against
// armor without compounding on top of Yuuki/Sigil multipliers, which already
// grow independently.
function _atkWaveMult(wave) { return 1 + 0.02 * Math.min(15, Math.max(0, wave - 1)); }

// Player-only wave growth (per AanSensei: buff the player's own scaling
// so it pulls ahead of the enemy curve above rather than tracking it 1:1).
// +3% per wave, capped at +50% from wave 18 on.
function _playerAtkWaveMult(wave) { return Math.min(1.5, 1 + 0.03 * Math.max(0, wave - 1)); }

// Base HP multipliers for enemies dispatched by the wave spawner.
const ENEMY_HP_TIER_MULT = { apostle: 2.0, abnormal: 1.5, elite: 1.4, dominator: 1.3 };

// Per-sigil ATK bonus (per AanSensei): each sigil grants a flat percentage
// bump to player.atk on top of everything else, sized to make up for what
// its kit lacks. A kit that already multiplies damage or defends well gets
// little, one that needs raw ATK gets more. Pisces receives 20% to support
// its cooldown focused kit.
// Additive across every equipped sigil, applied in _sigilAtkMult() below.
const SIGIL_ATK_BONUS = {
    aries: 0.10, taurus: 0.05, gemini: 0.11, cancer: 0.08, leo: 0.06,
    virgo: 0.08, libra: 0.14, scorpio: 0.10, sagittarius: 0.10,
    capricorn: 0.09, aquarius: 0.13, pisces: 0.20, than: 0.12, dau: 0.07,
    mui: 0.16, thin: 0.06,
};
function _sigilAtkMult() {
    const sigils = (typeof window !== 'undefined' && window._playerSigils) || [];
    let bonus = 0;
    for (const s of sigils) bonus += SIGIL_ATK_BONUS[s.sigilId] || 0;
    return 1 + bonus;
}

function _playerAtkBuffMult() {
    const favor = window._administratorsFavorActive ? 1 + TD_FAVOR_ATK : 1;
    const fate = typeof _leoFatePercent === 'function' ? _leoFatePercent() : 0;
    const aqSurge = typeof _aqSurgeAtkMult === 'function' ? _aqSurgeAtkMult() : 1;
    return favor * (1 + LEO_FATE_ATK_PER_PERCENT * fate) * aqSurge;
}

// Leo: Burn, Wildfire and the Divine Fate meter (js/skills/sigil-leo.js).
const LEO_FATE_METER_MAX = 100;
const LEO_FATE_APOSTLE_KILL = 5;
const LEO_FATE_ABNORMAL_KILL = 20;
const LEO_FATE_DOMINATOR_KILL = 35;
const LEO_FATE_BURN_TICK_CHARGE = 1.5;
const LEO_FATE_DIGIFORM_HIT_CHARGE = 0.1;
const LEO_FATE_ATK_PER_PERCENT = 0.0015;
const LEO_FATE_WAVE_MS = 5000;
const LEO_FATE_ACTIVE_MS = 3000;
const LEO_FATE_REST_MS = 8000;
const LEO_FATE_DAMAGE_MULT = 1.60;
const LEO_FATE_SHATTER_ATK = 1.00;
const LEO_BURN_ATK_PER_STACK = 0.30;
const LEO_BURN_TICK_MS = 500;
const LEO_BURN_DURATION_MS = 3000;
const LEO_WILDFIRE_TARGETS = 6;
const LEO_WILDFIRE_RADIUS = 150;
const LEO_FX_MAX = 96;

// Dawn Herald: Daybreak Crow and Golden Needle (js/skills/sigil-dau.js).
const DAU_CROW_INTERVAL_MS = 10000;
const DAU_CHARGE_CUE_MS = 1000;
const DAU_RING_SPEED = 0.65;
const DAU_DAYBREAK_MS = 4000;
const DAU_KILL_REFUND_MS = 300;
const DAU_KILL_REFUND_MAX_MS = 5000;
const DAU_DAYBREAK_DAMAGE_MULT = 1.20;
const DAU_GOLIATH_EVADE_CUT = 0.30;
const DAU_KNOCKBACK_PX = 36;
const DAU_KNOCKBACK_MS = 220;
const DAU_KNOCKBACK_RECOVER_MS = 700;
const DAU_NEEDLE_RETURN_MAX = 16;
const DAU_NEEDLE_RETURN_ATK = 0.60;
const DAU_STAR_NEEDLES = 7;
const DAU_STAR_NEEDLE_ATK = 2.00;
const DAU_PIN_MS = 1500;
const DAU_FX_MAX = 64;
const DAU_REFLECT_CHANCE = 1.00;
const DAU_REFLECT_MAX = 9;
const DAU_REFLECT = {
    marchosias: { atk: 1.50, percentDamage: 0.01 },
    uriel: { atk: 2.50, percentDamage: 0.02 },
    raphael: { atk: 2.50, percentDamage: 0.02 },
    dargruel: { atk: 2.00, percentDamage: 0.015 },
    thaelis: { atk: 2.00, percentDamage: 0.015 },
    meteor: { atk: 3.00, percentDamage: 0.02 },
    verdict: { atk: 6.00, percentDamage: 0.03 },
};

const PISCES_FISH_COST_MS = 12000;
const PISCES_FLOW_CAP_MS = 24000;
const PISCES_FISH_INTERVAL_MS = 2000;
const PISCES_FISH_FORM_MS = 420;
const PISCES_FISH_LIFE_MS = 3200;
const PISCES_FISH_SPEED = 0.6875;
// A fish that lands a hit holds the enemy for this long, through CC immunity (Dominant).
const PISCES_FISH_STUN_MS = 1000;
const PISCES_FISH_ATK = 0.65;

// Player ATK debuffs. Goliath's on-hit weaken cuts player.atk by 30% for
// 1.5s, Leviathan's death laser cuts it by 20% while the player is on the beam
// and 1s after. Each one only refreshes its own window, and when both are up
// the deeper cut applies instead of the two multiplying.
function _playerAtkDebuffMult() {
    if (typeof player === 'undefined') return 1.0;
    const now = performance.now();
    let mult = 1.0;
    if (player._goliathAtkDebuffEnd && now < player._goliathAtkDebuffEnd) mult = 0.70;
    if (player._levLaserSlowEnd && now < player._levLaserSlowEnd) mult = Math.min(mult, 0.80);
    return mult;
}

// Per-species enemy ATK base (E0) and the fixed Max HP calibration (H0)
// "own Max HP"-category attacks scale against (docs/combat-scaling-rebalance.md
// Part 2). E0 is unrelated to the species' actual spawn HP - it exists so an
// attack's threat doesn't silently ride the same HP roll a build/Walpurgis
// stack inflates. H0 is a fixed reference point, not the instance's own Max
// HP - see _enemySnapshotAtk's Hs bound below.
const _ENEMY_ATK_TABLE = {
    apostle: { e0: 36, h0: 100 },
    thaelis: { e0: 180, h0: 3000 },
    thaelis_cocoon: { e0: 30, h0: 750 },
    embryo: { e0: 0, h0: 1 },
    uriel: { e0: 90, h0: 3000 },
    raphael: { e0: 60, h0: 4000 },
    marchosias: { e0: 50, h0: 4000 },
    marchosias_minion: { e0: 100, h0: 1500 },
    veilshroud: { e0: 54, h0: 3000 },
    dargruel: { e0: 25, h0: 12000 },
    egregor: { e0: 60, h0: 4000 },
    ammit: { e0: 60, h0: 4000 },
    leviathan: { e0: 180, h0: 12000 },
    goliath: { e0: 132, h0: 200000 }, // h0 applies to True Form only; Alpha has no numeric attack
};

// Snapshots an enemy's ATK (E = E0 * g(wave at spawn)) and H0 onto the
// instance at spawn time - every attack this enemy fires reads enemy.atk /
// enemy._h0 rather than re-deriving them later, so a build-up mid-fight
// (Walpurgis Max HP stacks, Sentinel count, etc.) never silently changes an
// already-launched or already-spawned enemy's own offense.
function _enemySnapshotAtk(enemy, speciesKey) {
    if (window.AudioMgr && window.AudioMgr.prepareEnemy) window.AudioMgr.prepareEnemy(speciesKey);
    const spec = _ENEMY_ATK_TABLE[speciesKey];
    if (!spec) return;
    enemy.atk = spec.e0 * _atkWaveMult(typeof _waveNumber !== 'undefined' ? Math.max(1, _waveNumber) : 1);
    enemy._h0 = spec.h0;
}

// Bounded own-Max-HP basis for "own Max HP" category attacks: Hs = min(H, 2*H0).
// Lets a real HP build still make these hit harder (up to double the
// species' calibration point) without unbounded late-run HP inflation
// turning one of these into a one-shot.
function _enemyHs(enemy) {
    const h0 = enemy._h0 || 1;
    return Math.min(enemy.maxHp || h0, 2 * h0);
}

// Damage multiplier for an enemy attack landing on a Sentinel. Goliath keeps its own multiplier, and every
// other hostile source (anything tagged with an owner) shares this buff, from Apostle up to Dargruel and Leviathan.
const ENEMY_SENTINEL_DMG_MULT = 1.25;
function _sentinelIncomingMult(source) {
    if (source._attackerType === 'goliath') return GOLIATH_SENTINEL_DMG_MULT;
    const owner = source._capSource;
    if (owner && (owner.type === 'goliath' || owner._ownerType === 'goliath')) return 1;
    return (owner || source._attackerType || source._vanguardTag || source._isWisdomZoneDot) ? ENEMY_SENTINEL_DMG_MULT : 1;
}

// Enrage multiplier for the handful of attacks that scale off how much HP
// the attacker itself has already lost (docs/combat-scaling-rebalance.md
// Part 2) - averages the old nominal amount over a uniformly traversed HP
// bar rather than assuming any particular fight duration.
function _enemyEnrageMult(enemy) {
    const r = Math.max(0, Math.min(1, 1 - (enemy.hp / (enemy.maxHp || 1))));
    return 0.80 + 0.40 * r;
}

// Wave System
let _waveNumber = 0;
let _wavePhase = 'rest'; // 'spawning' | 'rest'
let _waveRestTimer = 0;
let _waveQueue = [];
let _waveQueueTimer = 0;
let _waveAnnouncedAt = 0;
let _waveForceEndTimer = 0;
// Simulation-time deadlines shared by the roster and Leviathan reinforcements.
let _waveNextDispatchAt = 0;
let _waveNextSpecialAt = 0;
let _waveNextMajorAt = 0;
let _waveNextDominatorAt = 0;
let _yuukiBonus = 0;
// Separate tier counter for Yuuki's target-Max-HP bonus (per AanSensei: this
// part alone maxes out by wave 20; the damage-multiplier bonus above keeps
// growing on its own original, slower schedule out to wave 36).
let _yuukiHpPctTiers = 0;
// Minimum gap between two charges of Yuuki's Max-HP bonus against the same
// target. Without it the bonus rode on every single damage source, so each
// DoT tick and each auto-fire bullet collected the full amount and a
// fast-firing build pulled several times the nominal value out of one tier.
const YUUKI_HP_PCT_INTERVAL_MS = 250;

// ADMINISTRATOR'S BLESSING (Chuc phuc Quan tri vien)
// From wave 6 on, Kanade marks some of the heavier enemies as they spawn.
// Rolled per spawn, so a wave that fields few Elites simply sees fewer of
// them blessed rather than the same total being redistributed.
const ADMIN_BLESSING_MIN_WAVE = 6;
const ADMIN_BLESSING_CHANCE = 0.10;
const ADMIN_BLESSING_MAX_PER_WAVE = 12;
const ADMIN_BLESSING_HP_BONUS = 0.30;      // +30% Max HP, applied at spawn
const ADMIN_BLESSING_SHIELD_BASE = 1500;   // shield = base + per-wave * wave
const ADMIN_BLESSING_SHIELD_PER_WAVE = 30;
const ADMIN_BLESSING_FLAT_DR = 200;        // both only while that shield holds
const ADMIN_BLESSING_DR = 0.15;
// Iron Body layers (each absorbs one whole hit): this many when blessed, and
// the same again, once, the moment the granted shield breaks.
const ADMIN_BLESSING_IRON_BODY = 3;
const ADMIN_BLESSING_SPEED_MULT = 0.90;    // the cost: 10% slower
// Which enemies can be blessed. Listed by type rather than by spawn tier
// because _spawnWaveTier falls back to spawnApostle() when a tier's pool is
// momentarily empty, so the tier it was asked for does not always match what
// actually spawned. Goliath (Digiform) is excluded: it is Kanade's own summon.
const ADMIN_BLESSING_TYPES = {
    thaelis: 1, raphael: 1, egregor: 1,   // Elite
    dargruel: 1, leviathan: 1,            // Dominator
};
let _adminBlessedThisWave = 0;

// Wave 11+ live trickle spawner (see _updateWaveTrickle).
// Budget is the remaining per-tier count
// for the current wave; the rest are countdown/count-up timers in ms.
let _waveSpawnBudget = null;
let _waveNextSpawnAt = 0;
let _waveLastEliteAt = 0;
let _waveLastDomAt = 0;

// Walpurgis (Huyết Dạ): every 5 waves, all enemies permanently gain +20% Max
// HP, +5% evade (capped at +40% total from Walpurgis alone, i.e. 8 stacks'
// worth - past that, more stacks keep buffing everything else but stop
// pushing evade further, so a very long run never makes enemies outright
// unhittable), and +5% effectiveness on heals/shields they receive. HP is the
// one stat pushed hardest here on purpose: this game's real death clock is
// lives lost to contact, not raw incoming damage, so a longer time-to-kill
// means more exposure to that over a fight rather than a harder-hitting one.
// Stacks forever, derived directly from _waveNumber so there's no separate
// counter to track/reset.
function _walpurgisStacks() { return Math.floor(_waveNumber / 5); }
// Takes an explicit stack count when given (used to compare an old stack
// count against the current one, e.g. main.js's retroactive on-screen
// rescale), defaulting to the current real stack count otherwise.
function _walpurgisHpMult(stacks) { return 1 + 0.20 * (stacks != null ? stacks : _walpurgisStacks()); }
function _walpurgisEvadeBonus() { return Math.min(0.40, 0.05 * _walpurgisStacks()); }
// Flat damage reduction (a separate stat from the %-based DR above),
// subtracted straight off a hit before the enemy hp<=0 check, same as every
// other flat-DR source in dealDamage - it can only shave a hit down to a
// graze, never block a kill outright. Scales with the raw wave number
// instead of Walpurgis's own 5-wave stack count so it grows smoothly every
// wave (+5 flat DR each) rather than in stair-step jumps, and is computed
// live off the enemy's current wave rather than frozen at spawn, so an
// enemy that survives across a wave boundary keeps pace automatically.
// docs/combat-scaling-rebalance.md Part 3: capped at 100 so it can no
// longer grow into eventual immunity to all small normal hits; the 60%
// post-DR armor cap in dealDamage bounds it further on any single hit.
function _walpurgisFlatDR() { return Math.min(_stackCap('walpurgisFlatDR'), 5 * _waveNumber); }
// docs/combat-scaling-rebalance.md Part 3: lower per-stack rate, capped at +30%
function _walpurgisHealShieldMult() { return 1 + Math.min(_stackCap('walpurgisHealShield'), 0.03 * _walpurgisStacks()); }

let keys = {}, gamePaused = false, loading = false, lastTimeStamp = 0;
// A performance.now() snapshot that only advances while the game is NOT
// paused - render code that needs "how much time has passed" for an
// in-progress animation (e.g. Skill F's sweep angle) should read this
// instead of calling performance.now() directly, or the animation keeps
// advancing in real time even while frozen behind the pause screen. Updated
// once per frame in main.js's gameLoop, right before draw() runs.
let _frozenNow = performance.now();

// match stats, reset in startGame. label -> cumulative total (damage
// maps) or count (lifeLoss). amount defaults to 1 for lifeLoss calls.
// kills counts defeated enemies by label, and timeline keeps one bucket per
// step of game time (5s, doubled whenever the list would pass 720 buckets)
// for the Voyage Recap chart.
const MATCH_TIMELINE_STEP_MS = 5000;
const MATCH_TIMELINE_MAX = 720;
function _newMatchStats() {
    return { allyDamage: {}, enemyDamage: {}, lifeLoss: {}, kills: {}, killsTotal: 0, livesLost: 0, lastCause: '', quit: false, timeline: [], step: MATCH_TIMELINE_STEP_MS };
}
window._matchStats = _newMatchStats();
function _matchBucket() {
    const st = window._matchStats, now = typeof gameElapsedTime === 'number' ? gameElapsedTime : 0;
    let tl = st.timeline, idx = Math.floor(now / st.step);
    while (tl.length <= idx) {
        if (tl.length >= MATCH_TIMELINE_MAX) {
            // Halve the resolution: each pair of buckets becomes one.
            const merged = [];
            for (let i = 0; i + 1 < tl.length; i += 2) {
                const a = tl[i], b = tl[i + 1];
                merged.push({ t: b.t, wave: b.wave, allyDamage: a.allyDamage + b.allyDamage, damageTaken: a.damageTaken + b.damageTaken, kills: a.kills + b.kills });
            }
            st.timeline = tl = merged; st.step *= 2; idx = Math.floor(now / st.step);
            continue;
        }
        tl.push({ t: (tl.length + 1) * st.step / 1000, wave: typeof _waveNumber === 'number' ? _waveNumber : 0, allyDamage: 0, damageTaken: 0, kills: 0 });
    }
    return tl[idx];
}
function _recordStat(category, label, amount) {
    const bucket = window._matchStats[category];
    const amt = amount === undefined ? 1 : amount;
    if (!bucket || !amt) return;
    bucket[label] = (bucket[label] || 0) + amt;
    if (category === 'allyDamage') _matchBucket().allyDamage += amt;
    else if (category === 'enemyDamage') _matchBucket().damageTaken += amt;
}
function _recordKill(label) {
    const st = window._matchStats;
    st.kills[label] = (st.kills[label] || 0) + 1;
    st.killsTotal++;
    _matchBucket().kills++;
}
// label a dealDamage() source for stats only, doesn't touch gameplay.
// checks existing flags first, falls back to source._statSrc, else "Other"
const _BULLET_TYPE_LABELS = {
    player_auto: 'Player Auto-Fire', player_charged: 'Player Charged Shot',
    sentinel_auto: 'Sentinel Auto-Fire', sentinel_special: 'Sentinel Spear',
};
function _classifyDamageSource(source, isAllyDealt) {
    if (!source) return 'Other';
    if (source._statSrc) return source._statSrc;
    if (source.type && _BULLET_TYPE_LABELS[source.type]) return _BULLET_TYPE_LABELS[source.type];
    if (isAllyDealt) {
        if (source._isSkillD) return 'Skill D: Death Star';
        if (source.isChainLightning) return 'Chain Lightning';
        if (source.isTeslaDot) return 'Skill G: Tesla Coil';
        if (source.isSpiritLaser) return 'Skill S: Remembrance Spirit';
        if (source._yogExplosion) return 'Yog-Sothoth Domain';
        if (source._isDtuDot) return 'Dimensional Rift';
        if (source._isNocToiDot) return 'Soul Devourer';
        if (source._isSthDot) return 'Solar Flare';
        if (source._boonBaneBacklash) return 'Boon & Bane';
        if (source._isSlashVfx) return 'Blade Arc';
        if (source.isPiercing && source.isTrueDamage) return 'Skill D: Mark & Annihilate';
        return 'Other';
    }
    if (source._attackerType) return _enemyTypeLabel(source._attackerType);
    if (source._vanguardTag) {
        const tag = source._vanguardTag;
        if (tag.startsWith('bsm_') || tag.startsWith('blt_')) return 'Enemy Bullet';
        if (tag.startsWith('chain_')) return 'Enemy Chain Lightning';
        if (tag.startsWith('veil_')) return 'Veilshroud';
        return 'Boss Attack';
    }
    return 'Other';
}

// enemy.type -> display name, used by _classifyAttacker + wherever else
const _ENEMY_TYPE_LABELS = {
    goliath: 'Goliath', leviathan: 'Leviathan', egregor: 'Egregor', dargruel: 'Dargruel',
    marchosias: 'Marchosias', veilshroud: 'Veilshroud', veilshroud_echo: 'Veilshroud',
    raphael: 'Raphael', thaelis: 'Thaelis', apostle: 'Apostle', embryo: 'Embryo',
    abyssal_chain: 'Abyssal Chain', normal: 'Normal Enemy',
};
function _enemyTypeLabel(type) {
    if (_ENEMY_TYPE_LABELS[type]) return _ENEMY_TYPE_LABELS[type];
    if (!type) return 'Unknown';
    // not in map -> just titlecase the snake_case type instead of raw dump
    return type.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
// attacker -> label for the Lives Lost tab
function _classifyAttacker(attacker) {
    if (!attacker) return 'Unknown';
    if (attacker.type && attacker.type.startsWith('enemy_bullet')) {
        return (attacker.ownerRef && attacker.ownerRef.type) ? _enemyTypeLabel(attacker.ownerRef.type) + ' Bullet' : 'Enemy Bullet';
    }
    if (attacker.type) return _enemyTypeLabel(attacker.type);
    return 'Unknown';
}

// Sigil System state (reset in startGame)
window._sigilPool = [];
window._sigilRerollsLeft = 2;
window._playerSigils = [];
window._sigilPicker = null;
window._yuushaSquad = [];
window._yuushaBlades = [];
window._yuushaProjectiles = [];
window._yuushaDotZones = [];
window._yuushaReplenishLastCheck = 0;
window._yuushaReplenishCooldownEnd = 0;
window._coiMongEndTime = 0;
window._cofAuraEnd = 0;
window._piscesFlowMs = 0;
window._cdGlowEnd = { SH: 0, A: 0, S: 0, D: 0, F: 0, SPC: 0 };
window._piscesRefundMs = 0;
window._piscesRefundSlots = 0;
function _markCdGlow(slot, now, reduction = 0) {
    window._cdGlowEnd[slot] = now + 450;
    if (reduction > 0) {
        _piscesOnCdReduction(reduction, now);
        window._piscesRefundMs += reduction;
        window._piscesRefundSlots++;
    }
}
// Hands the refunds gathered since the last call to the Pisces effects as one
// event. x, y is the enemy that was killed, or NaN when movement paid for it.
function _flushPiscesRefund(x, y) {
    if (window._piscesRefundMs > 0 && typeof _piscesRefund === 'function') _piscesRefund(window._piscesRefundMs, window._piscesRefundSlots, x, y);
    window._piscesRefundMs = 0;
    window._piscesRefundSlots = 0;
}
window._thanMenhEndTime = 0;
window._muiTenVangHitCount = 0;
window._sthBurning = new Map();
window._laiKepPEAccum = 0;
window._laiKepFireRateBonus = 0;
window._solArrows = [];
window._bongDoiHitCount = 0;
window._bongDoiCharging = false;
window._bongDoiChargeStart = 0;
window._bongDoiCooldownEnd = 0;
window._shadowTwinGhosts = [];
window._shadowOrbs = [];
window._shadowTwinVolleysPending = 0;
window._shadowTwinNextVolleyAt = 0;
window._mirrorLaserColumns = [];
window._mlProcChance = 0.05;
window._mlProcCooldownEnd = 0;
window._goldenArrowNextSweepAt = 0;
window._goldenArrowSweep = null;
window._gobSequences = [];
window._gobCooldownEnd = 0;
window._eeSequences = [];
window._eeHitCounter = 0;
let boundaryY = canvas.height - 10;
