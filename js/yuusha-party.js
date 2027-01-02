// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Yuusha Party (Tổ Đội Dũng Giả) — Taurus sigil: Squad Formation system

const YUUSHA_ROLES = { Tank: '#3b82f6', Support: '#22c55e', Marksman: '#f59e0b', Mage: '#a855f7' };

const YUUSHA_ARROW_CYCLE_MS = 300;
const YUUSHA_ARROW_RELEASE_MS = 120;
const YUUSHA_CRYSTAL_FLY_MS = 350;
const YUUSHA_CRYSTAL_DONE_MS = 950;

const _yEaseOutCubic = t => 1 - Math.pow(1 - t, 3);
const _yEaseInQuad   = t => t * t;
const _yEaseOutBack  = t => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

class YuushaMember {
    constructor(role) {
        this.role = role;
        this.id = Math.random();
        this.radius = 18;
        this.state = 'idle';
        this.activeStart = 0;

        this.scale = 0;
        this.spawnStart = performance.now();

        this.lastShot = performance.now() + Math.random() * 1000; // Marksman auto-fire cadence
        this.lastCastCheck = performance.now() + Math.random() * 1000; // Support/Mage auto-cast cadence
        this.crystal = { angle: 0, x: 0, y: 0, active: false, flyStart: 0, targetX: 0, targetY: 0 }; // Mage
        this.absorb = 0; // Tank

        this.maxHp = role === 'Tank' ? 300 : 200;
        this.hp = this.maxHp;

        // Position — set by _updateYuushaFormation
        this.x = player.x;
        this.y = player.y - 70;

        // Ally-wide buff fields, matching the shape sentinels/skillDSpaceships expose
        this.shield = 0;
        this._blessingDR = 0;
        this._blessingDmg = 0;
        this._blessingShield = 0;

        this._healApplied = false;
        this.healTargets = null;
    }

    _findTarget() {
        if (typeof enemies === 'undefined' || enemies.length === 0) return null;
        let best = null, bestDist = Infinity;
        for (const e of enemies) {
            if (e.hp <= 0) continue;
            if (e.type && e.type.startsWith('enemy_bullet')) continue;
            if (e.type === 'abyssal_chain') continue;
            if (e.type === 'veilshroud_echo') continue; // untargetable
            if (e.inCoronation) continue; // untargetable during coronation
            if (e._stealthed) continue; // Uriel mid-Camouflage: fully invisible and untargetable
            const d = Math.hypot(e.x - this.x, e.y - this.y);
            if (d < bestDist) { bestDist = d; best = e; }
        }
        return best ? { x: best.x, y: best.y, enemy: best } : null;
    }

    arrowCycle() {
        return (typeof gloryForJusticeActive !== 'undefined' && gloryForJusticeActive) ? YUUSHA_ARROW_CYCLE_MS / 1.20 : YUUSHA_ARROW_CYCLE_MS;
    }

    triggerActive() {
        if (this.state === 'active') return;
        this.state = 'active';
        this.activeStart = performance.now();

        if (this.role === 'Tank') {
            const tgt = this._findTarget();
            if (tgt) {
                window._yuushaBlades.push(new YuushaBlade(this.x, this.y - this.radius - 20, tgt.x, tgt.y));
            }
        }

        if (this.role === 'Support') {
            const squadCandidates = (window._yuushaSquad || []).filter(s => s.hp > 0); // Support can heal itself too
            const sentinelCandidates = typeof sentinels !== 'undefined' ? sentinels.filter(s => s.hp > 0) : [];
            const candidates = squadCandidates.concat(sentinelCandidates)
                .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
            this.healTargets = candidates.length > 0 ? candidates.slice(0, 2) : [this];
            this._healApplied = false;
        }

        if (this.role === 'Mage') {
            this.crystal.active = true;
            this.crystal.flyStart = performance.now();
            this.crystal.exploded = false;
            // Role Match: every 4th Mage cast (running count) empowers that
            // crystal - it lights the caster up, throws a richer bolt, and
            // its zone tags enemies with Soul Reaver for 3.5s.
            window._yuushaMageCasts = (window._yuushaMageCasts || 0) + 1;
            this.crystal._roleMatch = (window._yuushaMageCasts % 4 === 0);
            const tgt = this._findTarget();
            if (tgt) {
                this.crystal.targetX = tgt.x + (Math.random() - 0.5) * 100;
                this.crystal.targetY = tgt.y + (Math.random() - 0.5) * 50;
            } else {
                this.crystal.targetX = this.x + (Math.random() - 0.5) * 200;
                this.crystal.targetY = this.y - 300;
            }
        }
    }

    // the release pose is shorter than the cycle, so no shot is ever skipped
    _fireArrow(now) {
        this.state = 'active';
        this.activeStart = now;
        const tgt = this._findTarget();
        if (tgt) window._yuushaProjectiles.push(new YuushaProjectile(this.x, this.y - this.radius - 14, tgt.x, tgt.y));
    }

    _updateCrystal(now) {
        const c = this.crystal;
        if (!c.active) {
            c.angle = (now / 2500 * Math.PI * 2) % (Math.PI * 2);
            c.x = this.x + Math.cos(c.angle) * (this.radius + 12);
            c.y = this.y + Math.sin(c.angle) * (this.radius + 12);
            return;
        }
        const elapsed = now - c.flyStart;
        if (elapsed >= YUUSHA_CRYSTAL_FLY_MS && !c.exploded) this._crystalLands();
        if (elapsed >= YUUSHA_CRYSTAL_DONE_MS) {
            c.active = false;
            c.exploded = false;
            this.state = 'idle';
        }
    }

    _crystalLands() {
        const c = this.crystal;
        const zone = new YuushaDoTZone(c.targetX, c.targetY);
        zone._roleMatch = c._roleMatch;
        window._yuushaDotZones.push(zone);
        c.exploded = true;
        if (typeof _taurusFxCrystal === 'function') _taurusFxCrystal(c.targetX, c.targetY, c._roleMatch);
        if (c._roleMatch && window.AudioMgr) window.AudioMgr.playSfxAt('spirit-arc-slash', c.targetX, c.targetY);
    }

    update(now) {
        if (this.scale < 1) {
            // spawnStart can lie ahead: the squad waits for the bull to break up
            const t = Math.max(0, (now - this.spawnStart) / 300);
            this.scale = t >= 1 ? 1 : _yEaseOutBack(t);
        }

        // Slide toward the formation slot _updateYuushaFormation last assigned
        if (this.targetX !== undefined) {
            const t = (now - this.slideStart) / 300;
            if (t >= 1) {
                this.x = this.targetX;
                this.y = this.targetY;
            } else {
                const ease = _yEaseOutCubic(t);
                this.x = this.oldX + (this.targetX - this.oldX) * ease;
                this.y = this.oldY + (this.targetY - this.oldY) * ease;
            }
        }

        if (typeof _taurusSquadAway === 'function' && _taurusSquadAway()) {
            this.lastShot = now;
            this.lastCastCheck = now;
            if (this.crystal) { this.crystal.active = false; this.crystal.exploded = false; }
            this.state = 'idle';
            return;
        }

        // Marksman fires on its own clock regardless of squad damage state
        if (this.role === 'Marksman') {
            const cycle = this.arrowCycle();
            const elapsed = now - this.lastShot;
            if (elapsed > cycle) {
                // a long gap, like a respawn, does not bank shots
                this.lastShot = elapsed > cycle * 2 ? now : this.lastShot + cycle;
                this._fireArrow(now);
            }
        }
        if (this.role === 'Mage') this._updateCrystal(now);

        // Support checks periodically for a hurt ally (squad or real Sentinels) to heal
        if (this.role === 'Support' && this.state === 'idle') {
            if (now - this.lastCastCheck > 1200) {
                this.lastCastCheck = now;
                const squad = window._yuushaSquad || [];
                const squadHurt = squad.some(s => s.hp > 0 && s.hp < s.maxHp);
                const sentinelHurt = typeof sentinels !== 'undefined' && sentinels.some(s => s.hp > 0 && s.hp < s.maxHp);
                if (squadHurt || sentinelHurt) this.triggerActive();
            }
        }

        // Mage checks periodically for a live enemy to bombard
        if (this.role === 'Mage' && this.state === 'idle') {
            if (now - this.lastCastCheck > 1000) {
                this.lastCastCheck = now;
                if (this._findTarget()) this.triggerActive();
            }
        }

        if (this.role === 'Support' && this.state === 'active') {
            const targets = (this.healTargets && this.healTargets.length > 0) ? this.healTargets : [this];
            const t = now - this.activeStart;
            if (t >= 350 && !this._healApplied) {
                this._healApplied = true;
                for (const tgt of targets) _yuushaHeal(tgt);
            }
        }

        if (this.state === 'active') {
            const elapsed = now - this.activeStart;
            const duration = this.role === 'Tank' ? 300
                : (this.role === 'Support' ? 550
                : (this.role === 'Marksman' ? YUUSHA_ARROW_RELEASE_MS : 0)); // Mage goes idle in _updateCrystal
            if (duration > 0 && elapsed >= duration) {
                this.state = 'idle';
            }
        }
    }
}

// Tank's piercing crescent — travels straight toward the point it was aimed at on cast
class YuushaBlade {
    constructor(x, y, tx, ty) {
        this.x = x; this.y = y;
        const angle = Math.atan2(ty - y, tx - x);
        const speed = (typeof gloryForJusticeActive !== 'undefined' && gloryForJusticeActive) ? 15 * 1.25 : 15;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.angle = angle; // crescent's bulge leads the direction of travel
        this.height = 190;
        this.life = 1;
        this.hitEnemies = new Set();
    }
    update(k) {
        this.x += this.vx * k;
        this.y += this.vy * k;
        this.life -= 0.015 * k;
    }
}

// Marksman's arrow, piercing
class YuushaProjectile {
    constructor(x, y, tx, ty) {
        this.x = x; this.y = y;
        const angle = Math.atan2(ty - y, tx - x);
        const speed = (typeof gloryForJusticeActive !== 'undefined' && gloryForJusticeActive) ? 25 * 1.25 : 25;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.angle = angle;
        this._dead = false;
        this.hitEnemies = new Set();
    }
    update(k) {
        this.x += this.vx * k;
        this.y += this.vy * k;
    }
}

// Mage's arcane AoE zone — ticks damage to any enemy standing inside it
class YuushaDoTZone {
    constructor(x, y) {
        this.x = x; this.y = y;
        this.radius = 80;
        this.life = 3000;
        this.maxLife = 3000;
        this.hitEnemies = new Map(); // enemy -> timestamp of its last tick
    }
    update(dt) {
        this.life -= dt;
    }
}

function _spawnYuushaMember(role) {
    const member = new YuushaMember(role);
    window._yuushaSquad = window._yuushaSquad || [];
    window._yuushaSquad.push(member);
    _updateYuushaFormation(true);
}

// Formation slots are relative offsets from the player, re-applied every frame
// so the squad tracks player movement. A slide-in animation (oldX/slideStart)
// only restarts when a member's slot actually changes (spawn/row reflow) —
// recomputing it every frame would trap members at their spawn point forever.
function _updateYuushaFormation(slotsChanged) {
    const squad = window._yuushaSquad || [];
    if (squad.length === 0) return;

    const n = squad.length;
    let spacing = 90;
    const maxWidth = canvas.width - 100;

    const expectedWidth = (n - 1) * spacing;
    if (expectedWidth > maxWidth) {
        spacing = Math.max(60, maxWidth / (n - 1 || 1));
    }

    // Wrap to a 2nd row once even the minimum spacing can't fit in one row
    let row1 = [], row2 = [];
    if (n > 1 && (n - 1) * 60 > maxWidth) {
        const row1Count = Math.ceil(n / 2);
        row1 = squad.slice(0, row1Count);
        row2 = squad.slice(row1Count);
    } else {
        row1 = squad;
    }

    const assignRow = (rowArr, offsetY, currentSpacing) => {
        const w = (rowArr.length - 1) * currentSpacing;
        const startOffsetX = -w / 2;
        const now = performance.now();
        rowArr.forEach((s, i) => {
            const offsetX = startOffsetX + i * currentSpacing;
            const slotMoved = slotsChanged || s._slotOffsetX === undefined
                || Math.abs(s._slotOffsetX - offsetX) > 0.5 || s._slotOffsetY !== offsetY;
            s._slotOffsetX = offsetX;
            s._slotOffsetY = offsetY;
            s.targetX = player.x + offsetX;
            s.targetY = player.y + offsetY;
            if (slotMoved) {
                s.oldX = s.x !== undefined ? s.x : s.targetX;
                s.oldY = s.y !== undefined ? s.y : s.targetY;
                s.slideStart = now;
            }
        });
    };

    assignRow(row1, -70, spacing);
    if (row2.length > 0) {
        assignRow(row2, -130, spacing);
    }
}

function _yuushaHeal(tgt) {
    // docs/combat-scaling-rebalance.md Part 3
    const _healAmt = Math.min(0.075 * player.atk, 0.20 * tgt.maxHp);
    tgt.hp = Math.min(tgt.maxHp, tgt.hp + _healAmt);
    if (typeof _taurusFxHeal === 'function') _taurusFxHeal(tgt.x, tgt.y);
}

// A piercing enemy attack that's about to hit the player is instead redirected
// onto EVERY living squad member at once, each taking 1.5x whatever that same
// attack already deals to a real Sentinel — piercing/AoE attacks sweep through
// every entity in their path, so all 4 members share that fate together, not
// just one. Called from each piercing enemy attack's own player-hit call
// site, with `value` already the exact same attacker-derived damage number
// that attack deals to a real Sentinel (docs/combat-scaling-rebalance.md
// Part 2's Yuusha audit fix - never a fraction of each member's own maxHp).
// `isTrueDamage` mirrors the source attack's own flag, so it bypasses DR/
// shield here exactly as it would against a real Sentinel (Part 3).
// Returns true if redirected (caller should skip its own playerTakesHit call).
let _yuushaPierceCount = 0;
function _yuushaPierceRedirect(value, isTrueDamage, attacker = null) {
    if (_capBlocksSource(attacker, player)) return true;
    if (!_hasBuff('doi_hinh_chien') || !(value > 0)) return false;
    // the squad is inside the bull, so the ship takes the hit itself
    if (typeof _taurusSquadAway === 'function' && _taurusSquadAway()) return false;
    const alive = (window._yuushaSquad || []).filter(s => s.hp > 0);
    if (alive.length === 0) return false;

    const now = performance.now();
    alive.forEach(member => {
        if (_capBlocksSource(attacker, member)) return;
        const rawDmg = value * 1.5;
        const actualDmg = _yuushaApplyDamage(member, rawDmg, now, isTrueDamage);
        if (actualDmg > 0 && typeof _taurusOnSquadHurt === 'function') _taurusOnSquadHurt(actualDmg);
        if (member.role === 'Tank' && actualDmg > 0) _yuushaFillTankAbsorb(member, actualDmg * 2.2);
        if (member.hp <= 0) member._deathTime = now;
        addExplosion(member.x, member.y, 40, 'cyan');
    });
    if (window.AudioMgr) window.AudioMgr.playSfxAt('shield-hit', alive[0].x, alive[0].y);
    _yuushaPierceCount = (_yuushaPierceCount + 1) % 3;
    return _yuushaPierceCount !== 0;
}

// A living Tank actually tanks part of the hit for a real Sentinel: 30% of
// an incoming hit (hooked from entities.js's dealDamage, called BEFORE the
// hit is subtracted from hp so a lethal blow can actually be softened
// instead of applying in full and getting partially refunded from a corpse)
// is shaved off, and that same absorbed amount fills the Tank's meter.
// Returns the HP amount to shave off the hit (0 if no Tank is alive).
function _yuushaTankAbsorbFromSentinelDamage(amount) {
    if (!_hasBuff('doi_hinh_chien') || amount <= 0) return 0;
    if (typeof _taurusSquadAway === 'function' && _taurusSquadAway()) return 0;
    const squad = window._yuushaSquad || [];
    const tank = squad.find(s => s.role === 'Tank' && s.hp > 0);
    if (!tank) return 0;
    const absorbed = amount * 0.30;
    _yuushaFillTankAbsorb(tank, Math.min(30, absorbed * 2.2));
    return absorbed;
}

function _yuushaFillTankAbsorb(tank, amount) {
    tank.absorb = Math.min(100, (tank.absorb || 0) + amount);
    if (tank.absorb >= 100) {
        tank.absorb = 0;
        // docs/combat-scaling-rebalance.md Part 3
        tank.hp = Math.min(tank.maxHp, tank.hp + Math.min(0.03 * player.atk, 0.08 * tank.maxHp));
        tank.triggerActive();
    }
}

// Applies incoming damage to a squad member through the same defensive
// layers real Sentinels get (Absolute Shield / Iron Body / Sentinel Parry /
// Blessing DR / Glory for Justice DR+parry / Lunar Aegis evade / Gaia
// Barrier), since those buffs are now granted to _yuushaSquad too via the
// same forEach loops that grant them to `sentinels`. Returns the HP damage
// actually applied (0 if fully blocked/evaded).
function _yuushaApplyDamage(member, dmg, now, isTrueDamage) {
    if (member.absoluteShield) {
        member.absoluteShield = false;
        return 0;
    }
    if (member.ironBody && now < member.ironBodyEnd) return 0;
    if (typeof gloryForJusticeActive !== 'undefined' && gloryForJusticeActive && Math.random() < 0.20) {
        if (typeof _triggerSentinelParry === 'function') _triggerSentinelParry(member);
        return 0;
    }
    if (_hasBuff('giap_nguyet') && Math.random() < 0.15) return 0; // docs/combat-scaling-rebalance.md Part 5

    // docs/combat-scaling-rebalance.md Part 3: true damage bypasses DR,
    // Gaia, and ordinary shield consistently, same as a real Sentinel.
    let mitigated = dmg;
    if (!isTrueDamage) {
        // Base 8% DR (was 0%), Glory unified to +25%, shared friendly DR cap of 65%.
        let dr = 0.08 + (member._blessingDR || 0);
        if (member.sentinelParryBuff && now < member.sentinelParryBuffEnd) dr += 0.10;
        if (typeof gloryForJusticeActive !== 'undefined' && gloryForJusticeActive) dr += 0.25;
        mitigated = dmg * (1 - Math.min(0.65, dr));

        if ((member._gaiaBarrier || 0) > 0) {
            const absorbed = Math.min(member._gaiaBarrier, mitigated);
            member._gaiaBarrier -= absorbed;
            mitigated -= absorbed;
        }
        // Ordinary shield was granted to Yuusha members (via the shared
        // _allyUnits loops in main.js) but never actually drained here -
        // it just sat inert while every hit went straight through to HP.
        if ((member.shield || 0) > 0) {
            const absorbedShield = Math.min(member.shield, mitigated);
            member.shield -= absorbedShield;
            mitigated -= absorbedShield;
        }
    }
    member.hp = Math.max(0, member.hp - mitigated);
    return mitigated;
}

// Enemies don't specifically target the squad, but bullets already flying
// through the player's vicinity (where the squad stands) can clip a member
// on the way past — mirrors how bullets already collide with real Sentinels.
function _checkYuushaBulletCollisions(now) {
    const squad = window._yuushaSquad || [];
    if (squad.length === 0 || typeof enemies === 'undefined') return;
    if (typeof _taurusSquadAway === 'function' && _taurusSquadAway()) return;

    const tanks = squad.filter(s => s.role === 'Tank' && s.hp > 0);

    for (const e of enemies) {
        if (e.hp <= 0 || !e.type || !e.type.startsWith('enemy_bullet')) continue;

        // A hit only exists if the bullet is actually within range of some
        // living member — find the closest one that's actually in range.
        let nearest = null, nearestDist = Infinity;
        for (const s of squad) {
            if (s.hp <= 0) continue;
            const d = Math.hypot(e.x - s.x, e.y - s.y);
            if (d < e.size + s.radius && d < nearestDist) { nearestDist = d; nearest = s; }
        }
        if (!nearest || _capBlocksSource(e, nearest, 'bullet')) continue;

        // Once a hit is confirmed, a Tank soaks it for the squad 75% of the time
        const member = (tanks.length > 0 && Math.random() < 0.75)
            ? tanks[Math.floor(Math.random() * tanks.length)]
            : nearest;

        // docs/combat-scaling-rebalance.md Part 3: the 30% member Max HP cap
        // is preserved as a post-scaling cap, but its source is now the
        // bullet's own real damage payload, not its remaining interception
        // HP (Part 2 decoupled the two - a partially-shot-down bullet no
        // longer deals less damage).
        const rawDmg = e.type === 'enemy_bullet_small' ? member.maxHp * 0.15 : Math.min(member.maxHp * 0.3, e.damage || 0);
        if (_capBlocksSource(e, member, 'bullet')) continue;
        const actualDmg = _yuushaApplyDamage(member, rawDmg, now, false);
        e.hp = 0;

        if (actualDmg > 0 && typeof _taurusOnSquadHurt === 'function') _taurusOnSquadHurt(actualDmg);
        if (member.role === 'Tank' && actualDmg > 0) _yuushaFillTankAbsorb(member, actualDmg * 2.2);
        if (member.hp <= 0) member._deathTime = now;
    }
}

// Keeps the real point-defense Sentinel fleet from going fully extinct —
// checks once a second, and if none are left on the map, spawns 2 back in.
function _checkYuushaSentinelReplenish(now) {
    if (now - (window._yuushaReplenishLastCheck || 0) < 1000) return;
    window._yuushaReplenishLastCheck = now;
    if (now < (window._yuushaReplenishCooldownEnd || 0)) return;
    if (typeof sentinels === 'undefined' || sentinels.length > 0) return;
    if (typeof spawnSentinel !== 'function') return;

    window._yuushaReplenishCooldownEnd = now + 2000;
    spawnSentinel(player.x, player.y, false);
    spawnSentinel(player.x, player.y, false);
}

function updateYuushaParty(deltaTime) {
    if (!_hasBuff('doi_hinh_chien')) return;
    try {
        _updateYuushaPartyInner(deltaTime);
    } catch (err) {
        console.error('updateYuushaParty failed:', err);
    }
}

function _updateYuushaPartyInner(deltaTime) {
    const squad = window._yuushaSquad || [];
    const now = performance.now();

    _updateYuushaFormation();
    _checkYuushaBulletCollisions(now);
    _checkYuushaSentinelReplenish(now);

    for (const s of squad) {
        if (s.hp <= 0) {
            if (!s._taurusShattered && typeof _taurusFxShatter === 'function') {
                s._taurusShattered = true;
                _taurusFxShatter(s.x, s.y, YUUSHA_ROLES[s.role]);
            }
            // Respawn a fallen member 7s after it drops
            if (s._deathTime && now - s._deathTime > 7000) {
                s.hp = s.maxHp;
                s.scale = 0;
                s.spawnStart = now;
                s._deathTime = null;
                s.absorb = 0;
                s._taurusShattered = false;
            }
            continue;
        }
        s.update(now);
        const crystal = s.role === 'Mage' && s.crystal;
        if (crystal && crystal.active && !crystal.exploded) {
            const elapsed = Math.max(0, now - crystal.flyStart);
            const end = _yEaseInQuad(Math.min(1, elapsed / 350));
            const start = _yEaseInQuad(Math.min(1, Math.max(0, elapsed - deltaTime) / 350));
            const dx = crystal.targetX - crystal.x, dy = crystal.targetY - crystal.y;
            if (_marchCutsPath(crystal.x + dx * start, crystal.y + dy * start, crystal.x + dx * end, crystal.y + dy * end, 9)) {
                crystal.active = false; crystal.exploded = false; s.state = 'idle';
            }
        }
    }

    // speeds are tuned per frame at 60 fps, k keeps them the same at any refresh rate
    const k = deltaTime / 16.67;
    const blades = window._yuushaBlades || [];
    for (const blade of blades) {
        const marchX = blade.x, marchY = blade.y;
        blade.update(k);
        if (_marchCutsShot(blade, marchX, marchY, blade.height / 2)) { blade.life = 0; continue; }
        if (typeof enemies !== 'undefined') {
            for (const e of enemies) {
                if (e.hp <= 0 || blade.hitEnemies.has(e)) continue;
                const eRadius = e.size ? e.size / 2 : 15;
                if (Math.hypot(blade.x - e.x, blade.y - e.y) < blade.height / 2 + eRadius) {
                    blade.hitEnemies.add(e);
                    const ep = typeof primevalEnergy !== 'undefined' ? primevalEnergy : 0;
                    const dmg = 0.06 * player.atk + ep * 0.04;
                    if (typeof dealDamage === 'function') {
                        dealDamage(e, {
                            damage: dmg, percentDamage: 0,
                            isTrueDamage: true, isPiercing: true,
                            _statSrc: 'Sigil: Yuusha Party',
                            _isYuushaParty: true
                        });
                    }
                    if (typeof _taurusFxSlashHit === 'function') _taurusFxSlashHit(e.x, e.y, blade.angle);
                }
            }
        }
    }
    window._yuushaBlades = blades.filter(b => b.life > 0);

    const projs = window._yuushaProjectiles || [];
    for (const p of projs) {
        const marchX = p.x, marchY = p.y;
        p.update(k);
        if (_marchCutsShot(p, marchX, marchY, 6)) { p._dead = true; continue; }
        if (typeof enemies !== 'undefined' && !p._dead) {
            for (const e of enemies) {
                if (e.hp <= 0 || p.hitEnemies.has(e)) continue;
                const eRadius = e.size ? e.size / 2 : 15;
                const dist = Math.hypot(p.x - e.x, p.y - e.y);
                if (dist < eRadius + 6) {
                    p.hitEnemies.add(e);
                    const ep = typeof primevalEnergy !== 'undefined' ? primevalEnergy : 0;
                    const dmg = 0.112 * player.atk + ep * 0.05;
                    if (typeof dealDamage === 'function') {
                        dealDamage(e, {
                            damage: dmg, percentDamage: 0,
                            isPiercing: true,
                            _statSrc: 'Sigil: Yuusha Party',
                            _isYuushaParty: true
                        });
                    }
                    if (typeof _taurusFxArrowHit === 'function') _taurusFxArrowHit(p.x, p.y);
                }
            }
        }
    }
    window._yuushaProjectiles = projs.filter(p =>
        !p._dead && p.y > -50 && p.y < canvas.height + 50 && p.x > -50 && p.x < canvas.width + 50
    );

    const zones = window._yuushaDotZones || [];
    for (const z of zones) {
        z.update(deltaTime);
        const tickNow = performance.now();
        if (typeof enemies !== 'undefined') {
            for (const e of enemies) {
                if (e.hp <= 0) continue;
                const eRadius = e.size ? e.size / 2 : 15;
                const dist = Math.hypot(z.x - e.x, z.y - e.y);
                if (dist < z.radius + eRadius) {
                    const lastTick = z.hitEnemies.get(e) || 0;
                    if (tickNow - lastTick >= 500) {
                        z.hitEnemies.set(e, tickNow);
                        const ep = typeof primevalEnergy !== 'undefined' ? primevalEnergy : 0;
                        const dmg = 0.075 * player.atk + ep * 0.04;
                        if (typeof dealDamage === 'function') {
                            dealDamage(e, {
                                damage: dmg, percentDamage: 0,
                                _statSrc: 'Sigil: Yuusha Party',
                                _isYuushaParty: true,
                                _noBase60: true
                            });
                        }
                        // Role Match: an empowered zone refreshes Soul Reaver
                        // (3.5s) on anything it ticks.
                        if (z._roleMatch && e.type !== 'uriel' && (!e.type || !e.type.startsWith('enemy_bullet'))) {
                            e.soulReaver = true;
                            e.soulReaverEnd = performance.now() + 3500;
                        }
                    }
                }
            }
        }
    }
    window._yuushaDotZones = zones.filter(z => z.life > 0);
}

function drawYuushaParty() {
    if (!_hasBuff('doi_hinh_chien')) return;
    if (typeof _taurusFxDrawSquad === 'function') _taurusFxDrawSquad(ctx);
}
