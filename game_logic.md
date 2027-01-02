# Pisces: Space Journey, Game Logic

The full rules of the game: Settings, General Combat Rules, Player Stats and Attacks, Passive Abilities, Active Skills, Sigils, every enemy and boss, the Enemy Class System, the Spawn System and the Administrator Class. The in-game Guide is built from this material.

Looking for the overview, controls and how to run the game? Go back to the [README](README.md).

---

## Settings

Settings opens from the pause screen and applies live. **Restore Defaults** puts everything back as on first launch (the language stays as it is).

- **Graphics:** **Smart Quality** adjusts the graphics level by itself to keep the game smooth; turn it off to pick **LOW**, **MEDIUM**, **HIGH** or **PER** (performance) yourself. **High FPS** removes the roughly 45 fps cap on mobile, and **Show FPS** puts the frame rate next to the sound button.
- **Advanced Graphics:** switches that only turn effects off on top of the graphics level: **Explosions**, **Debris and Sparks**, **Glow**, **Screen Flashes**, **Sigil Lighting**, **Sigil Backdrops**, **Moving Nebula**, **Trails** and **Jewel Twinkle**. **Effect Brightness** and **Flash Intensity** are sliders, and **Turn All Off** clears the switches. Enemy attack warnings always stay on.
- **Audio:** **BGM**, **SFX** and **Global** volume, and a picker for which in-game music tracks may play.
- **Gameplay:** **Screen Shake**, **Red danger warning** (removes the red fill and glow from area attack warnings while the neutral boundary, ring and ticks stay), **Tap Effect**, **Vibration** and **Skip Kanade Animation** (the boss wave still rolls and applies its Timeline Distortion either way).

---

## General Combat Rules

**Damage Reduction (DR)** is a percentage of incoming damage that is negated before it is applied. All DR sources stack additively and are capped at **85%** for sustained enemy defense (**65%** for friendly summons) — two timed exceptions (Veilshroud's own 3s Phantom and its Goliath Joker copy, Leviathan's 1s post-shield-break grace) still reach 99%.

**Shields** are an HP buffer that absorbs incoming damage before the body's HP is touched. Shields can be stacked from multiple sources, but ordinary shields share an aggregate cap: **50% Max HP** for enemies, **30% Max HP** for allies (Goliath's own is stricter still, see its own passives below). Destroying a shield does not reduce the target's Max HP.

**Percentage damage** is calculated against the target's raw **Max HP** alone, never its current Shield — a big shield doesn't make percentage-based hits land harder. It still hits the shield first before reaching body HP, same as all other damage.

**True damage** bypasses all **Shields** and **Barriers** entirely and is applied directly to HP. It also skips Damage Reduction and flat DR. It does not bypass per-hit damage caps or Iron Body invulnerability.

**Evade** is a base stat shared by all enemy tiers that gives a percentage chance to completely negate any incoming hit (dodge, no damage dealt). It scales linearly from a minimum to a maximum over the first **3 minutes** of game time, then stays at maximum. When an evade procs, a light-blue flash appears on the enemy. Evade applies before all other damage resolution.

| Class | Evade (t=0 → t=3 min) |
|---|---|
| Normal | 1% → 2% |
| Abnormal | 3% → 5% |
| Elite | 5% → 10% |
| Dominator | 10% → 15% |
| Digiform (Goliath) | 40% → 25% over 15s post-transform, +10% (3.5s, non-stacking) per HP milestone crossed — see its own Evasion passive below, not this generic system |

**Iron Body** is a state of complete invulnerability — the target is immune to all damage from all sources, including base damage, percentage damage, true damage, Death Star, and Skill F. Iron Body is fundamentally different from high DR: it is absolute, not a reduction. Examples: Leviathan's All for One shield, the player inside Yog-Sothoth Domain.

**CC Immunity** means the target cannot be displaced or slowed by any crowd control effect — Death Star pull, Tesla Coil slow, Dimensional Rift slow, Orb Sacrifice slow. CC Immunity does not block damage. **Egregor** and **Dargruel** have permanent CC Immunity. **Goliath** (True Form, via Inevitable) also has permanent CC Immunity. Leo's petrification is dominant: it holds CC immune enemies too and Unbroken Will cannot cleanse it, though Goliath's Endless Echo and Joker keep running.

When **Glory for Justice** is active, all friendly damage is multiplied by **1.55×**. When **Accurate Parry** is active, all friendly damage is additionally multiplied by **1.25×** (stacks on top of Glory for Justice).

---

**Erasing ally fire:** an enemy attack that wipes shots removes only the ordinary auto shots of the ship and the Sentinels. Charged shots, spears, skill and sigil projectiles pass through. The one exception is **Uriel's barrier**, which stops everything from the player's side: projectiles that fly into it vanish, and an enemy behind it (seen from the ship) takes no damage from lasers, sweeps, skills or sigils. Damage over time already on a target keeps ticking.

---

## Player Stats & Attacks

Every friendly damage number below (and every Sigil/Sentinel number elsewhere in this doc) is expressed as a percentage of the player's own **ATK** stat, which stays constant across rebalances. ATK starts at a base value and grows two ways: **+3%/wave up to Wave 18** (plateaus at +50%), and a flat bonus per equipped Sigil (each of the 15 grants a different amount, from 4% to 20%: less for a kit that already multiplies damage or defends well, more for one that needs raw ATK, and the most for Pisces, which has no attack of its own).

**Auto-Fire** — Fires 5 bullets in a 45-degree spread every **135ms** (+20% vs base). Each bullet deals **16% ATK**. Bullet speed increased +20%. Each bullet independently rolls a **28% chance** to apply Vulnerability (Trọng Thương).

**Charged Shot** — Hold Space to charge for up to 1 second, then release. Each charge-unit deals **8% ATK + 0.6% of target's Max HP**, scaling up to **10×** (80% ATK + 6% Max HP) at full charge.

**Overload Laser:** Hold Space for a full **3 seconds** without releasing. Fires a continuous beam for **12 seconds** (9s cooldown after). Deals **54.34% ATK + 0.08% Max HP** per tick every 155ms (Mirror Laser sigil: +20%). Also pulls nearby enemies toward the beam.

---

## Passive Abilities

### Vulnerability (Trọng Thương)

A stacking debuff inflicted by all friendly attacks that progressively weakens enemies.

- **Application Chance:** Player auto-fire bullets each have a **28% chance** per hit. All other allied sources — Sentinels, Spirits, Skill A orbs, Death Star, Overload Laser, Chain Lightning, Tesla DoT, and all other damage sources — have a **15% chance**.
- **On Application — Shield Shred:** Instantly destroys **20% of the enemy's current Shield HP** (scales down as the shield depletes — it always shreds 20% of whatever shield HP remains at that moment).
- **Damage Amplification:** Each stack increases all incoming damage to that enemy by **+12%**. At maximum stacks (4 stacks) the enemy takes **+48% more damage** from all sources.
- **Stacking:** Caps at **4 stacks**. Applying a new stack fully **refreshes the 3-second duration**. All stacks are lost at once when the timer expires. When an enemy reaches all 4 stacks, for the next **2.5 seconds** every player-side hit still eats Shield/Barriers normally but gains additional bonus true damage on top, **decaying linearly from +30% down to +15%** of the hit's damage over the window. When the window ends, the enemy takes **57.5% ATK true damage** and its stacks reset to 0 (a fresh climb back to 4 is required to trigger another window). Goliath specifically also has a **5-second cooldown** between windows, starting only once the current window ends (not overlapping it). Veilshroud sheds every stack while in Phantom and refuses new ones, and its shield is never shaved by this debuff.

---

### Glory for Justice

Activates automatically when **any of the following** is true:

- More than 4 enemies are on screen
- Any **Abnormal or higher** enemy is present (Veilshroud, Uriel, Thaelis, Raphael, Marchosias, Egregor, Ammit, Dargruel, Leviathan, or Goliath)
- Skill G is active
- **Phōtokrystos** (Đại Tinh Linh Khởi Nguyên) is active

**While active:**

- All friendly damage ×**1.55** (player, sentinels, chain lightning, tesla DoT)
- Player and Sentinel fire rate ×**1.2**
- Spirit bullets (Skill S) move **30%** faster
- Attacks trigger **Chain Lightning** (150ms cooldown) that arcs to up to **8** nearby enemies for **50%** of the triggering hit's damage
- Chain Lightning hits have a **60% chance** to apply **Soul Reaver** for **2 seconds** — a debuff (marked by a crossed-swords icon) that reduces all healing and shielding the target receives by **40%**
- **Soul Devourer (Cắn nuốt linh hồn):** Every **0.35 seconds**, enemies with Soul Reaver take **6.9% ATK** as true damage (bypasses all shields)
- All active Sentinels gain **+25% Damage Reduction**

---

### Sentinels

A Sentinel spawns automatically every **4 enemy kills**. Maximum **12 Sentinels** at once — if the cap is hit, the weakest Sentinel self-destructs to make room.

Each enemy kill has a **30% chance** to grant an extra kill count — meaning a single kill can count as 2 toward the next Sentinel spawn. When a Sentinel spawns, it has a **36% chance** to be a **Fortified Sentinel** with **+50% Max HP**.

**Base stats:** 300–450 HP (scales up over the first 5 minutes) | **83.3ms fire interval** *(Fortified: 450–675 HP)*

- Loses **1 HP** every time it fires (recoil).
- Takes damage equal to the HP of any enemy bullet that hits it.
- Every **2.5 seconds** each Sentinel throws a golden **Spear** (its Special Shot): homing, deals **15% ATK**, flies as fast as a plain shot, goes on through up to **3 enemies** (turning to the next one after each hit) and **heals the throwing Sentinel for 2% Max HP** per hit. Spears spread across targets instead of piling onto one, and deal only **25% damage to Goliath**. Blessings that raise Sentinel fire rate also shorten the cooldown. The spear charges visibly: a dragon bow bends back, the string draws the lance, motes fall into the muzzle, and the body leans with it before the throw.

**Herd Mentality** — bonuses scale with how many Sentinels are alive:

| Count | Bonus | Glow |
|---|---|---|
| 1–4 | +30% Max HP → **389 HP total**, +10% bullet speed | Cyan |
| 5–11 | +20% fire rate, +10% damage, +8% Damage Reduction | Magenta |
| 12 | **+12% Damage Reduction** (the +8% of the previous tier is kept and raised), spears pierce **4** enemies and heal **3%** Max HP, and every **12 seconds** all twelve throw a spear at once at the strongest enemy after a 0.5s lock on (the Volley) | Gold |

All Sentinels have **8% base Damage Reduction** at all times (stacks with all other DR sources). Every enemy except Goliath deals **25% more damage** to Sentinels (Goliath has its own +20%); damage to the ship is not affected.

**Sentinel Parry** — While Glory for Justice is active, every hit a Sentinel receives has a **20% chance** to be completely negated (the damage is fully ignored). On a successful parry:

- A golden burst flares at the parrying Sentinel.
- **Counter-buff activates for 4 seconds** (same as Accurate Parry):
  - All friendly damage output ×**1.25** (stacks with Glory for Justice).
  - A golden aura appears around the player.
  - All Sentinels gain **+10% Damage Reduction** for 4 seconds (stacks with all other DR sources).
- Tesla DoT, Chain Lightning and the ticks of Raphael's Wisdom Orb scorched zone cannot trigger Sentinel Parry.

**Vanguard Network (Liên kết Vanguard)** — Activates automatically when **5 or more** Sentinels are alive (Magenta or Gold glow). All Sentinels are connected by energy threads and share incoming damage.

*Damage Dampening:* Incoming damage is reduced based on how many distinct sources hit the network within a 100ms window — **1–2 sources:** ×1.00 | **3–4:** ×0.84 | **5–6:** ×0.72 | **7–8:** ×0.62 | **9+:** ×0.52. Additionally, any single source that hits 3+ times within 200ms: hit 3 = ×0.62, hit 4+ = ×0.32.

*Damage Sharing (Option A):* Any hit directed at a Sentinel is intercepted by the network. **60%** of the dampened damage goes directly to the targeted Sentinel, while the remaining **40%** is split equally among all N Sentinels (including the target). Damage is absorbed by shield first then HP. Sentinels with Iron Body active are skipped.

*AoE Dampening (Layer 1 — Bộ Giảm Chấn):* The network tracks how many Sentinels a given source has already hit. Each source (a Perseverance sweep, a death laser, etc.) gets its own independent hit counter:

| Hit count from same source | Damage into network |
|---|---|
| 1st and 2nd Sentinel | 100% |
| 3rd Sentinel | 62% |
| 4th Sentinel onward | 32% |

A Perseverance sweep passing through 10 Sentinels only delivers the equivalent of ~4.9× a single hit's damage to the network, instead of 10×. Each distinct source resets after 200ms of inactivity.

*Fuse Protocol (Layer 2 — Cầu Chì Hy Sinh):* The network tracks total damage received over the last **0.5 seconds**. If this sum exceeds **26% of the combined Max HP of all Sentinels**, the fuse blows:

1. The **Sentinel with the lowest HP** is sacrificed — it explodes and fires its death projectiles normally.
2. All remaining Sentinels instantly receive **Iron Body for 1.25 seconds** — complete invulnerability, immune to all damage from all sources with no exceptions.
3. The Magenta/Gold glow flickers white rapidly during Iron Body.
4. The fuse cannot trigger again for **3 seconds**.

Iron Body from the Fuse Protocol protects against all damage sources including Perseverance true damage and Last Rites lasers — giving the formation time to survive the remainder of a sweep or AoE burst. The cost is always exactly 1 Sentinel.

Sentinels with Iron Body active are individually immune in all damage paths (dealDamage, Perseverance, Last Rites). Tesla DoT and Chain Lightning are excluded from AoE Dampening tracking — they do not consume hit counts.

**Gaia Protection** — Sentinel Max HP grows by wave milestone: **+5%** at Wave 2 · **+10%** at Wave 6 · **+15%** at Wave 10; then **+3% per wave** afterwards until the total bonus reaches **+60% cap**. Current HP scales proportionally with each increase. While **Glory for Justice** is active, every **8 seconds** (reduced to **5 seconds** after Wave 10) each Sentinel generates a **Gaia Barrier** equal to **20% of lost HP + 12% Max HP** — non-stacking (each pulse replaces the previous). Fires immediately upon GfJ activation. The Barrier absorbs incoming damage up to its own remaining pool (no fixed percentage passes through regardless of size). **True damage bypasses the Gaia Barrier entirely.** Does **not** count as Max HP. Displayed as a green crescent above the Sentinel with a dedicated HP bar.

**On death** — explodes into 10 scattered projectiles (0.23% ATK each, speed 8) and causes a brief screen shake.

---

### Final Defense & Last Stand

**Final Defense** is an automatic safety net with two hidden shields:

- **Player Shield** — completely absorbs the next hit that would cost a life, regardless of damage amount. Regenerates after **25 seconds**.
- **Boundary Shield** — absorbs 1 enemy that crosses the bottom boundary. Regenerates after **25 seconds**.

**Last Stand** — triggers once per game only. If the player takes a fatal hit on their **last life**, they survive. The player and all active Sentinels instantly gain an **Absolute Shield** — a one-hit shield that completely blocks the next incoming hit of any damage amount. This can only happen once per game.

**Hit absorption priority (highest to lowest):**

1. Yog-Sothoth Domain — Iron Body (complete immunity, + triggers Accurate Parry if a hit occurs)
2. Thunder Orb Sacrifice (yellow orb from Skill A)
3. Final Defense Player Shield
4. Last Stand Absolute Shield
5. Lose a life

---

### Yuuki — Will to Fight

A passive that builds momentum as the run progresses, rewarding survival deep into the game.

- **Trigger:** Starting at **Wave 8**, and every **2 waves** thereafter (Wave 8, 10, 12, …), all allied units permanently gain **+20% damage output**.
- **Cap:** Stacks additively until the total bonus reaches **+300%** (15 triggers, reached at Wave 36), after which it stays fixed.
- **Bonus target-Max-HP damage:** On its own separate schedule (every wave from Wave 6 through Wave 20), each tier also adds **+0.35% of the target's own Max HP** as flat bonus damage, maxing out at **+5.25% target Max HP** by Wave 20 — this part reaches its cap much earlier than the damage-multiplier bonus above, which keeps growing on its own pace out to Wave 36.
- **Scope:** Applies to all player and sentinel damage — auto-fire, charged shot, skills, spirits, chain lightning, tesla DoT, and all other sources processed through `dealDamage`.
- **Display:** Once active, shown in the HUD as **⚔ Yuuki +X%**.

---

## Active Skills

### Shift — Yog-Sothoth: Cursed Domain Expansion

**Cooldown:** scales with hold duration (using teleport forces max CD):

- Held < 2s, no teleport → **1.1s** (−90%)
- Held 2–5s, no teleport → **4.4s** (−60%)
- Held 5–7s, no teleport → **9.9s** (−10%)
- Held ≥ 7s or teleported → **9s** (max CD) | **Max duration:** 8s (auto-cancels)

Hold Shift to open a cursed domain. Everything on the battlefield — enemies, movement, all timers — slows to **15% of normal speed**. You enter **Iron Body** (complete invulnerability — no damage source can touch you) while the domain is active.

**All enemy bullets on screen are immediately destroyed** when the domain opens, and no new enemy bullets can exist while the domain is active.

While active, press **← or →** to teleport. The teleport range increases the longer you hold Shift (up to half the screen width). A ghost shadow shows where you'll land.

**Accurate Parry** — If an enemy attack reaches the player while the domain is active, it is automatically blocked. This triggers a powerful counter-buff lasting **4 seconds**:

- All friendly damage output increases by **+25%**.
- All active Sentinels gain **Iron Body for 1.25 seconds** (complete invulnerability).
- A golden aura appears around the player while the buff is active.
- **The buff persists even after the domain ends** — closing the domain early does not cancel Accurate Parry.

---

### A — Thunder Orbs: Celestial Thunderburst

**Cooldown:** 6s

Homing orbs leave their orbit along a gentle outward curve, then converge onto the live target. Their starting speed remains 10 px per reference frame and increases by 0.8 each reference frame. The curve narrows near contact, and Astral Pierce continues along the impact tangent. The aquamarine celestial range chart marks the actual sensor radius; violet, rose and gold accents distinguish the stars and impact fragments.

Summons **20 homing energy orbs** (up to 80 total on screen). Each orb homes in on the nearest enemy and deals **23% ATK + 2% Max HP** on impact (27.6% ATK + 2% Max HP for the split-orb path, e.g. Libra's Astral Pierce below), plus an additional **11.5% ATK + 15% of the target's lost HP** (13.8% ATK + 18% lost HP, split path) as true damage, then shatters into **16 scattered projectiles** (0.9% ATK each) that fly outward in all directions.

**Dimensional Rift** — When a targeting orb hits an enemy and actually deals damage (not blocked by Iron Body, Absolute Shield, or Evade), a **50 px spatial rift zone** tears open at the impact point and lasts **3 seconds**. Enemies inside the zone:
- **−35% movement speed**
- Immediately receive **Soul Reaver + Soul Devourer DoT** (6.9% ATK every 0.35s, true damage — skips Embryo)
- Take **+25% incoming damage** from all sources
- Enemy bullets (`enemy_bullet*`) within **2.5× the radius** are pulled toward the center; any bullet reaching the inner core (radius × 0.45) is destroyed
- The DoT has a **20% chance per tick** to trigger a Chain Lightning arc to up to **8** nearby enemies within 150 px, each hit for 3.45% ATK (independent of Glory for Justice)

**Orb Sacrifice** — Up to 3 orbs glow yellow at any time. If the player takes a hit, one yellow orb is automatically consumed to completely absorb the damage (acts as an Absolute Shield for that single hit). When an orb is sacrificed, the attacker (excluding untargetable types: `enemy_bullet`, Abyssal Chain, Veilshroud Echo, and enemies in Coronation) is immediately cursed:
- Receives **Soul Reaver + Soul Devourer DoT** (6.9% ATK every 0.35s, true damage)
- **−25% movement speed** for **3 seconds**

**Blood Arrow (Libra sigil's SPEC buff)** : Skill A's cooldown is reduced by **2s** while Libra is equipped, and casting it works completely differently: instead of firing right away, each press banks 1 stack. Pressing it with no enemy on screen just adds another stack, with no cap on how many can pile up while waiting for a target to show up. The next press that lands with a target releases **every** banked stack at once (or the stack auto-releases after 2s with a target while unsilenced) : each stack fires its own volley of **5 arrows** after a **0.5s windup**:
- **1 big arrow** marks whichever enemy currently has the highest HP + shield total.
- **4 small arrows** each prefer a different enemy from every arrow already marked earlier in the same volley (weighted toward denser enemy clusters), only repeating a target once every enemy on screen has already been marked once.
- The big arrow **pierces all enemies** it passes through for **45% ATK**, then **explodes** on its own marked target for **60% ATK + 3.5% of the target's Max HP**, scaled up by the target's estimated damage reduction (up to **+60%** more against very tanky targets). The explosion is **true damage** — bypasses shield entirely.
- The 4 small arrows pierce for **27% ATK** and explode for **27% ATK + 2.5% of the target's Max HP** (same DR scaling as the big arrow applies) **plus a flat 3% of the target's already-lost HP** on top, but fly **20% faster**; the big arrow is **15% bigger** than the small ones. The explosion is **piercing damage, not true damage** — shield still absorbs it normally.
- Every pierce hit (from either arrow size, on any enemy that isn't its own marked target) is also piercing damage, never true damage.
- Every explosion applies **2 Vulnerability stacks**.
- **Anti-focus discount:** within a single volley, the first arrow (any of the 5) to hit a given enemy deals full damage — every hit after that on that *same* enemy deals **30% less**, whether it's a pierce hit or an explosion. Stops one juicy target standing in multiple arrows' path from eating 5 full hits.
- **Demon Eye:** every arrow steers after its marked target while flying (up to 0.07 radians per reference frame, and it never turns back for a target it has passed).
- **Demon Eye, new mark:** if the marked target dies or turns untargetable, during the windup or in flight, the arrow locks a new one and snaps onto it: the highest HP + shield total for the big arrow, the nearest enemy for a small one. With nothing left to lock, it flies on and still pierces whatever it crosses.
- Libra also reskins the base Thunder Orb kit itself: every orb (orbiting, homing, or piercing) is wrapped in a thin blood-red visual coating, trails ink-red instead of cyan/yellow while in flight, and leaves a spreading blood-pool splat on hit instead of the normal explosion — cosmetic only, none of the numbers above change. Dimensional Rift (below) is also reskinned into a small blood-flower garden while Libra is equipped.

**Astral Pierce (Libra sigil's ATK buff)** — Skill A orbs no longer stop at their target: on impact they punch straight through and keep flying to the screen edge, dealing **27.6% ATK + 2% Max HP** plus **13.8% ATK + 18% of the target's lost HP** as true damage to every enemy they cross (the split-orb path numbers from the Thunder Orbs section above). Orb size is also **+30%**.

---

### S — Remembrance Spirit: Summoned Spirit Judgment

**Cooldown:** 12s | Max 1 active Spirit

Summons a Spirit that orbits near you for **35 seconds**, firing homing bullets automatically every **54ms** (+20% vs base).

- **Spirit Bullet:** 13.8% ATK, homing, +10% flight speed bonus.
- **Blade Arc:** Every 5 shots, fires a wide sweeping arc (radius 125) dealing 20.7% ATK + 1.5% Max HP (24.8% ATK + 1.5% Max HP with the Twin Blades sigil).
- **Finale (at 35s):** The Spirit drifts to the screen center, charges for 2.5 seconds while firing continuous lasers (1.15% ATK per tick, true damage), then launches a single Spinner: 5-second lifetime, bounces off every screen edge (speed boost on launch and each bounce), 20% ATK + 1.8% Max HP true damage on contact (900ms cooldown per enemy, so it can re-hit the same target repeatedly over its life without doing it every single frame), every 0.3s near an enemy slashes 4 mini Arc Blades in a cross pattern (43% ATK piercing each, 50% ATK with Twin Blades), and every full second it stays alive throws 4 more mini Arc Blades (41% ATK piercing each, 47% ATK with Twin Blades). Every Spinner hit, contact or blade, applies Soul Reaver for 2s (refreshed, never stacked). Both the contact hit and the arc blades share one diminishing-returns rule: a repeat hit on a target within 1s of the last Spinner hit that landed on it deals 30% less.

---

**Sagittarius sigil**

- **Twin Blades:** the Spirit's Blade Arc fires 2 blades, Phōtokrystos throws 3 boomerangs, Skill F throws 2 boomerangs, auto fire throws an arc blade (34.5% ATK) every 7th volley and the Spinner doubles its mini blades. Every blade and boomerang hit slows by 30% for 2s. Nothing pulls.
- **Eight Stars, charging:** a blade or boomerang cut lights 1 star, at most one every 1.5s.
- **Eight Stars, the union:** with 8 stars, S fuses the ship with the Spirit, even while S is cooling down or the ship is silenced. It waits for a Spirit finale or Phōtokrystos beam to finish. The Spirit's own clocks pause until the archer has faded.
  - 0.6s intro, then 6s. Each kill adds 0.5s, up to 3s more.
  - The player is invincible and immune to crowd control, and enemy bullets within 260px are cleared at the start.
  - Enemies, enemy bullets, hostile zones and spawns run at half speed. Skill Shift's slowdown does not stack with it. Boss cooldowns timed by the clock are not slowed.
  - Auto fire turns into small piercing crescents: 22% ATK each.
  - Every 0.12s, 3 homing star arrows (strongest, nearest, any): 40% ATK + 0.25% Max HP true damage.
  - Union hits ignore every per-hit damage cap. Shields, damage reduction, Iron Body and boss phase changes still apply.
  - It ends with a giant centaur archer rising behind the ship for a 1s bow draw (the world stays at half speed) and one great arrow into the strongest enemy (300% ATK + 6% Max HP) that splits into 6 shards of 40% ATK. With no enemy left it is loosed into open sky and bursts there.
  - No stars are lit during the union or for 10s after it.
- **Eight Stars, union arts:** while fused, A, D and F each hold one special cast. The first press spends the art and leaves the normal skill and its cooldown alone; after that the button works as usual. Arts can be cast until the great arrow leaves the bow, and they ignore per-hit damage caps like every union hit.
  - **A, Twin Moons:** 2 giant crescents sweep the field for 4.5s: 90% ATK + 0.5% Max HP per cut (each blade can cut the same enemy every 0.18s), 30% slow, bullets they touch are cleared.
  - **D, Falling Star:** a comet flies through up to 5 of the toughest enemies and back to the ship: 150% ATK + 1% Max HP to whatever it passes. Closing the loop detonates the constellation for 250% ATK + 2% Max HP on everything inside or close to its lines, and clears bullets there. Spare points land in open sky when there are fewer than 5 enemies.
  - **F, Star Rain:** 2.2s of falling stars, one every 0.055s, about 70% aimed at enemies: 50% ATK + 0.15% Max HP within 70px, clearing bullets.
- **Eight Stars, Genesis union:** each Phōtokrystos opens one union in this tier. Any union that started normal can climb to it: with the Primeval meter full, press S again. That spends the meter, turns a normal Spirit into Phōtokrystos on the spot and gives all three arts back. A Phōtokrystos that has already powered a Genesis union starts the next one in the normal tier, so Genesis always costs one full meter. Kills during a normal union charge the meter by 4% more.
  - The ship also fires Phōtokrystos's homing bullets and boomerangs, as it does in any union with Phōtokrystos on the field. Its beam and Back to Motherland wait until the union ends.
  - Twin Moons sends 4 crescents. Falling Star links up to 7 enemies and flies twice. Every 4th star of Star Rain throws lightning at the 3 closest enemies for 50% ATK.
  - The great arrow deals 450% ATK + 9% Max HP and its 6 shards 60% ATK each.
  - When the great arrow lands, thunder strikes every enemy on screen 4 times for 80% ATK + 2% Max HP each and clears all enemy bullets.

**Passive: Primeval Creation**

Every time the Spirit (or its attacks) kills an enemy, it charges a **mana meter** displayed on the Skill S button: **+2% per spirit kill**, **+1.25% per kill from any other source**. At **100%**, press S again to transform the Spirit into **Phōtokrystos**. Cannot activate if the Spirit has already entered its Finale. The meter resets if the Spirit enters Finale without transformation.

Against any single enemy with **over 50,000 Max HP** (in practice, only Goliath True Form reaches this), the meter also charges from raw damage dealt: **+1.5% per 1% of that enemy's Max HP dealt as damage**, on top of the normal kill-based charging above.

---

### Phōtokrystos — Đại Tinh Linh Khởi Nguyên

Phōtokrystos replaces the normal Spirit when Primeval Creation activates. A summoning circle appears and the Spirit transforms. The 40-second duration begins on the **first attack** after transformation.

**Duration:** 40s (from first shot) | **Cooldown:** 12s (starts at summon, unlocks after BTM ends) | **Size:** +20% vs normal Spirit

**Normal Attack** — Every **42ms** (+20% fire rate), fires **3 homing bullets** all tracking the nearest targets: **14.4% ATK** each. All attacks destroy enemy bullets on contact, apply Glory×1.55 and Vulnerability (15% chance).

**Skill: Boomerang.** Every 6 volleys, throws **2 spinning boomerangs** (3 with Twin Blades) that chain all enemies: **57.5% ATK + 2% Max HP (True Damage)** per hit. Any contact (even a glancing blow) deals damage (re-hittable every 200ms). Destroys enemy bullets along path. If no enemies are present when the volley triggers, the throw is queued (up to **5 pending**). Maximum **10 boomerangs** on screen simultaneously, if the cap is reached, the oldest active boomerang is recalled to make room. Instead of disappearing, boomerangs **fly back to Phōtokrystos** after 2 bounces or when their lifetime expires (return speed is **60% faster** than flight speed). Back to Motherland instantly recalls all active boomerangs.

**Passive: Danger? Not Today!** — Triggers when any enemy comes within **170px of the player** or within **170px of the bottom boundary**. Phōtokrystos halts all attacks and aims for **100ms**, continuously re-locking onto the nearest threatening enemy each frame. It then unleashes a **2-second primeval laser beam** that sweeps **±20°** around the locked angle — the beam extends to the screen edge and **instantly destroys every enemy it touches**, bypassing all shields, Iron Body, and invulnerability. Allies are unaffected. Each enemy killed by the beam produces a burst effect. After firing, Phōtokrystos suffers **−20% damage output for 3 seconds** from primeval energy exhaustion. The **10-second cooldown begins after the beam ends**.

**Companion Effect: Vine Bind** — The instant Danger? Not Today! locks on, Phōtokrystos also calls on the primeval forest: vines erupt from nothing to bind the enemy nearest the bottom boundary **and** the enemy nearest the player (the same enemy if it qualifies for both). Vines take **1 second** to fully grow in, then a **green aura** appears and the bound enemy(s) are slowed **50% for 2 seconds** — aura and slow end together. CC-immune enemies (Egregor, Dargruel, Leviathan, barrier-shielded Marchosias, invulnerable Raphael) are unaffected.

**Passive: Blessing of the Primordial** — While Phōtokrystos is active: all Sentinels' shot recoil HP cost is reduced by **15%**, all allied damage is boosted by **+15%**, all Sentinels regenerate **+1.5% Max HP every 0.75s**, and every **3 seconds** each Sentinel individually receives a **+4.6% ATK shield** (capped at 15% of that Sentinel's own Max HP).

**Skill: Back to Motherland (@37s from first shot)** — Phōtokrystos stops moving and activates a **full-screen lightning barrier** for **3.5 seconds**: a green energy field covers the entire screen, every enemy is struck by a lightning bolt every 100ms dealing **20 base + 35% Max HP (True Damage)**. All enemy bullets are destroyed each tick. After the barrier ends, Phōtokrystos fires a **final shockwave** sweeping the entire map (**10 base + 99% Max HP**, bypasses ALL shields/Iron Body, destroys all enemy bullets), then vanishes.

---

### D — Death Star: Draconic Annihilation (Tinh Vương Long: Tử Long Tinh)

**Cooldown:** 10s | **Charge:** 2s

After a 2-second charge, spawns a Death Star that pulls all enemies and enemy bullets toward its center at speed 5.25. Anything that touches it takes **999,999,999 damage** — instant kill, even through Absolute Shields.

- Embryos have **CC Immunity** — immune to the gravitational pull but still die at the center.
- **Egregor**, **Dargruel** and **Ammit** are CC Immune — the Death Star cannot pull them. If they are at the center, they take **30% of their Max HP as true damage** instead of instant kill.
- The Death Star slowly floats upward and disappears off-screen.

**Mark & Annihilate** — Every ~2 seconds while the Death Star is alive, it marks 3 targets (CC-Immune enemies first, since those can't be pulled to the center at all; otherwise the 3 highest-current-HP valid targets). After a 1.5s telegraph, it fires a **piercing true-damage beam** through each marked target and on to the screen edge — **100 base + 15% Max HP**, hitting every enemy the beam crosses, not just the marked one.

**Galactic Spaceships** — Every enemy the Death Star kills (center instakill, a Mark & Annihilate beam, or an accumulated CC-Immune tick finally finishing one off) reduces Skill D's own cooldown by **0.25s**. Separately, any enemy that dies for any reason — killed by an ally, the player, or the Death Star itself — while within **the Death Star's radius + 180px** spawns an allied spaceship (Tier 1, cyan). Each spaceship homes toward the current highest-HP enemy on screen, firing a **fixed 100 true damage** bolt every 250ms while in flight, then on contact deals **100 + 8% Max HP true damage** and applies **1 stack of Vulnerability**. Spaceships have **560 HP** and can be shot down by enemy fire before reaching their target.

**Fusion** — Two same-tier spaceships within 50px of each other merge into one higher-tier ship at their midpoint. Two Tier 1s fuse into a **Tier 2 (purple)** with all stats ×1.5 (840 HP, 150 true dmg bolt, 150+12% Max HP on contact). Two Tier 2s fuse into a **Tier 3 (red)**, all Tier 2 stats ×2 (1,680 HP, 300 true dmg bolt, 300+24% Max HP on contact) — the maximum tier.

---

### F — Annihilation Sweep: Thiên Ý Trảm

**Cooldown:** 7s | **Charge:** 1.5s | **Sweep:** 1s

Charges up, then sweeps a massive plasma beam across the entire screen. Every enemy in the sweep path takes **999,999,999 damage** — instant kill, even through Absolute Shields.

**Slash direction:** during the 1.5s charge, press **→** to sweep from left to right (the default when nothing is pressed) or **←** to sweep from right to left. The last press wins and locks when the sweep starts. With Cycle of Flow, which skips the charge, the arrow held when F is pressed decides. A small rounded pill at the top of the screen lights the chosen arrow and disappears as the slash fires. Cooldown, charge, sweep time and damage do not change.

**Endless Echo ghosts:** the sweep in every variant, the boomerangs and blade arcs Skill F launches, and Great Sage's stolen gem attacks cut Endless Echo ghosts they hit (flying out of Kanade's palm, waiting or running), using the same hit test they use on enemies. A cut ghost gives no score, no sigil charge and no on-kill effects, and Uriel's Protection barrier still blocks the cut.

---

### G — Life Domain / Tesla Matrix: Sinh Mệnh Kết Giới

**Charge:** fills +0.5% per enemy kill | **Duration:** 30s

Activates Glory for Justice immediately. Spawns Energy Orbs at enemy kill locations throughout the duration.

**Energy Links** — Orbs automatically pair up and connect. Enemies passing through the link slow down by 8% and take **8% ATK** damage every 250ms (Circuit Engineer sigil: +30%). Aquarius's Twin Pole Verdict multiplies the ATK part of every Skill G hit (links, coils, bolts and blasts) by **1.40**, stacking with Circuit Engineer.

**Tesla Coils** — After 5 seconds, each linked pair of orbs merges into a Tesla Coil (max 4 total). Each coil has a radius-200 aura that slows enemies and strips **5% DR and 100 flat DR** from them (a target with less than that to lose takes the shortfall as bonus damage: 5% per missing DR point, 1:1 for flat). Every ~0.42 seconds (0.5s with a +20% fire rate) each coil picks up to **5 different enemies** inside the aura, charges for ~0.08 seconds, then fires a homing bolt at each one, ~0.08 seconds apart, for **25% ATK piercing** damage (Circuit Engineer sigil: +30%). Piercing here is literal: a bolt doesn't stop at its assigned target, it keeps homing onto the next untried enemy in range and can land on several targets before its 2.2s life runs out or it flies off-screen. A bolt hit also **slows** its target 32% for 1.5 seconds (a fixed strength that only refreshes the timer, never stacks; CC-immune enemies ignore it). Bolts do not trigger Glory for Justice's Chain Lightning. Coils have no health. Instead every bolt a coil fires adds one **stack** (max 5), shown as a 5-cell bar above the coil; the whole combo shares one 1.5-second timer that every new bolt refreshes, so sustained fire keeps building instead of the oldest stack quietly expiring mid-combo, and the whole bar only lapses back to 0 after 1.5s with no bolt fired at all. Each stack adds **+8% fire rate** to that coil and **+5% ATK** to every bolt hit, all cumulative. Once the coil holds 5 stacks, its next bolt is **empowered**: it deals an extra **18% ATK plus 10% of the target's lost HP plus 2.25% of the target's Max HP**, roots the target for **0.75s**, and resets the stacks to 1 (the empowered bolt counts as the first stack of the next cycle). Enemy bullets no longer hurt a coil, and each enemy bullet that flies into an aura has a **25% chance to vanish** (rolled once per bullet), on top of being slowed. When several coils slow the same enemy (overlapping auras or bolts from different coils), the first slow lands in full and each extra coil's slow is **40% less effective**. A coil that has fired 500 bolts self-destructs.

**Detonation** — When the 30-second duration ends, all remaining orbs and coils explode. Each blast deals **2.3% ATK** in a large area (Circuit Engineer sigil: +30%).

---

## Sigils

Every wave 5 and wave 10, a sigil-pick screen offers 4 random choices from the full pool; picking one grants **both** of its buffs permanently for the rest of the run, and that sigil cannot be offered again. Twelve entries in the pool are tied to the Western zodiac signs (Aries through Pisces). **Great Sage**, **Dawn Herald** and **Umbral Serpent** are the first entries of a separate, growing "Vietnamese Zodiac" (12 con giáp) set, drawn from their own pool alongside the zodiac signs rather than replacing any of them. Element: Earth (its 72 Transformations map to the 72 Earthly Fiends of Chinese numerology, not to any metal).

**Starport: Zenith (Endless Voyage only):** the sigil pick happens inside a starport. At the start of a run the ship docks after the hyperjump, four crystals appear for the four offered sigils, the picked crystal is absorbed and the ship jumps through the gate to its start spot. The shield, frame and HUD fade in only after the ship has landed. After the wave 5 and wave 10 bosses a return gate opens, the ship flies back to the starport for the pick, then jumps back to the same spot. Cooldowns, buffs, HP, lives and Spirits are kept, enemy fire is cleared, and the game clock stands still for the whole visit. From wave 15 on the usual 5 second rest applies. Tutorial, Showdown and Custom Voyage keep the plain picker.

**Sigil ATK bonuses:** Aries +10%, Taurus +5%, Gemini +11%, Cancer +8%, Leo +6%, Virgo +8%, Libra +14%, Scorpio +10%, Sagittarius +10%, Capricorn +9%, Aquarius +13%, Pisces +20%, Thân +12%, Dậu +7%, Mùi +16%, Thìn +6%. Tỵ has no entry in `SIGIL_ATK_BONUS` and receives no bonus from that table.

**Other trigger rules:** Cancer fills Riptide Surge by absorption, passive Sentinel feed or 12 enemy kills since release; active whirlpools move toward the densest cluster and retain the shared bite/tick limits. Virgo sweeps when at least 3 targetable enemies are present. Aries retains its every-30-hit Enuma trigger, and Elite or Goliath appearance adds a separate 8s spawn-trigger cooldown. Dậu's wave-start crow preserves the regular 10s timer. Damage formulas for these existing skills are unchanged.

### Rift Sovereign: Cang Kim Tinh Quan (Thìn)

**Voidrending**, violet #8B5CF6, passive **+6% ATK**.

**Riftwyrm (Tử Hoại Long, SPEC):** A permanent dragon spawns on selection. Enemies cannot target or hit it directly. Its maximum health is fixed at **50,000** (`THIN_MAX_HP`). `THIN_SIZE_MULT` scales its visual size (default 1; base 265px PC, 160px mobile). It follows a continuous curved path with depth (`v.z`, 0.75x to 1.30x perspective scale), quaternion orientation aligned to velocity, minimum forward speed 140 px/s, and banking turns inside the visible arena. Each art pays its health cost immediately; a lethal cost completes the current art before Supernova. Hitstop freezes both pose and world position.

**Vanguard Link & Player Guard:** After Vanguard DR, shields and Gaia Barrier, Vanguards take 10% of incoming enemy damage while Riftwyrm absorbs 90% with 30% DR applied only to this transferred share (overflow returns to the Vanguard). Applies to `dealDamage`, `_applyVanguardDamage`, `_chainDmg`, `_levDmg` and `_levBeamDmg`; excludes self-inflicted `_hpCost` and Taurus squad. Hits exceeding 8% Vanguard Max HP, and any hit on the player that would cost a life, trigger Mirror Counter (1.5s shared CD, 0.25% HP). Each hit that would cost a player life while the dragon is alive is blocked for a fixed **15%** maximum HP ignoring DR (no cooldown; even below 15%, after which the dragon dies) with a 1s grace window so one multi-hit attack never double-drains. While alive its Death Domain makes enemies except Goliath take 18% additional allied damage.

**Soul Reap Healing:** Defeated enemies launch soul shards (merged when crowded, max 24 active) toward the dragon chest: 0.15% normal (including Abnormal), 2% Elite (Marchosias, Raphael, Egregor, Ammit), 4.5% Boss/Dominator (Dargruel, Leviathan, Goliath); doubled for the dragon's own kills. Each art hitting a boss or Goliath heals 0.25%. Vanguards healed pass one quarter of the fractional recovery to the dragon. An empty field heals 0.5%/s. Total healing is limited by a rolling 1s cap of 0.3%/s with no banked overflow.

On death the dragon performs Supernova and returns at full HP after a **12s** rebirth; each kill reduces the wait by **0.3s**, with a **6s** floor. On respawn cooldowns clear and rest resets to 300ms so it casts within 1s of becoming alive. During rebirth Vanguards take normal damage. Death Qi charges 2.6/sec, +1 per kill, +0.6 for every percentage point of own health spent, and +25 per actual player life lost, capped at 9 Qi per rolling second. A full meter enables Space/CHARGE while alive and unsilenced; if unused for 4s, Convergence of Worlds casts automatically. While the meter is full the dragon rears, its eyes burn and a five claw ring counts those 4s down. Space priority: Cancer, Leo, Mùi, Thìn, Capricorn.

**Blood Rage:** the lower its health, the harder the dragon hits: both the ATK part and the Max HP part grow linearly up to **+50%** at 10% health or less. Supernova is excluded. Below 70% health the dragon shows it: a crimson heartbeat glow, red flames, rising embers and glowing cracks that grow with the rage.

**Reach:** on the same curve as Blood Rage, hit areas and attack shapes grow up to **+15%** (claw length and width, breath cone, tail and rain radius, dive width, seal blast, counter, splash and the fourth breath). The size is fixed when an art starts, and the dragon itself does not grow. The dragon rests 0.5s between two arts.

**Riftwyrm Arts (Vạn Giới Liệt Không, ATK):** the dragon rests 0.5s between arts and selects the eligible art ready for the longest. Every dragon hit sets `isPiercing: true` and `_capLeak: 0.35`: across Max-HP per-hit caps in `dealDamage` and Goliath's Inevitable 2s window, 35% of excess damage leaks past the cap up to 2x the base cap. Against rolling HP-loss caps (`_goliathClampHpLoss` and `_ammitClampHpLoss`), dragon damage can draw up to +50% above the window limit. Single-target hits (Mirror Counter, reflected bullets, 3 Prism folds, Goliath Rend ticks, 8 Supernova shards) splash 50% damage in a 110px radius with no double-hit or recursion. Four strikes deal **true damage** (`isTrueDamage: true`): Threefold Breath tier 3, Prism Seal break, Convergence of Worlds final slam, and Supernova main blast. All damage values sit in one table (`THIN_DMG`) with no hidden scale factors; against Goliath, non-Rend hits use `goliathMult = 4.0` and Rend uses `rendGoliathMult = 3.6`. Claw, Breath and Rain target the densest cluster, Breath retargets if its target dies mid-cast, and Rain shards follow their targets. Cooldowns are 0.8/3.8/14.5/15/1.5/15.5 seconds for Claw/Breath/Tail/Dive/Rain/Prism respectively. A successful Riftwyrm art on Goliath refreshes one nonstacking 2.2s Rift Rend wound, ticking every 0.4s for base 1.7x ATK + 0.23% Max HP (`6.12x ATK + 0.828% Max HP` on Goliath).

Every art also erases normal enemy bullets in the area it strikes (laser beams are not erased): claw and dive along their lines, breath inside its cone, tail, rain, prism and the final slam inside their circles, and Supernova across the whole screen.

| Art | Cooldown | Health cost | Damage in `THIN_DMG` (ATK + target Max HP) | Effect |
|---|---:|---:|---|---|
| Rift Claw (Vuốt Xé Không) | 0.8s | 0.5% | 3 rifts, 16x + 1.6% opening; 21x + 2.6% collapse | Piercing, 52px half-width, pull 40px at collapse; tracks Goliath; 240/520ms |
| Threefold Breath (Tam Tức) | 3.8s | 1.0/1.25/1.5% | 27x + 3.4%; 43x + 5.6%; 64x + 9%, six ticks | Piercing; tier 3 is **true damage**. 22/26/34 degree half-cones from mouth bone; 350 to 1200/1300ms, tier 3 680 to 1900ms |
| Severing Tail (Long Vĩ Đoạn Giới) | 14.5s | 0.65% | 25x + 2.8% | Piercing; 260px radius, push 90px and erase normal bullets at 620ms |
| Rift Dive (Xuyên Giới Lao) | 15s | 0.75% | 25x + 2.8% per pass | Piercing; three passes, 110px half-width; 300 to 650, 850 to 1200, 1400 to 1750ms |
| Worldbreaker Breath (Diệt Giới Tức) | 17s | 2.5% | 84x + 10% once per target | Piercing; gathers for 2.2s, then a 70px half width lance sweeps a 110 degree arc until 3.8s (the arc tilts up when the heaviest foe or thickest pack is high) and erases ordinary bullets; the swept fan stays torn for 5s and slows foes inside by 40% (CC-immune ignore it); needs 3 foes or a heavy one |
| Shard Rain (Mưa Toái Giới) | 1.5s | 0.9% | 14 shards, 16x + 1.8% each | Piercing; 96px impact radius; density-ordered tracking; 650 to 1500ms |
| Prism Seal (Khóa Giới) | 15.5s | 0.9% | Three folds 11x + 1.4% each, break 36x + 4.5% (nearby 21x + 2.5%) | Piercing; folds splash 110px (50%); break and 240px AoE are **true damage**. Hold strongest target 1.1s; folds 500/800/1100ms, break 1350ms |
| Mirror Counter (Phản Giới) | 1.5s | 0.25% | 4.6x + 0.6% per counter | Piercing, splashes 110px (50%). When the player takes a hit that would cost a life (the guard blocks it) or a Vanguard takes >8% Max HP, reflect normal bullets within 140px |
| Convergence of Worlds (Vạn Giới Quy Khư) | Death Qi | 3.75% | Three passes 21x + 2.5%, final 50x + 7% | Piercing; final slam at 3100ms of a 4s act is **true damage** and clears ordinary bullets. Nine rift cuts from 1900 to 2620ms are visual only; the blast centres on the boss or Elite, else the densest pack, and every foe struck gets its own impact (up to 24) |
| Supernova (Siêu Tân Tinh) | Death | All | 52x + 8%, eight shards 4.6x + 0.6% | Main blast at 1000ms is **true damage**, clears ordinary bullets, heals Vanguards 20%; shards splash 110px (50%) at 1900 to 2600ms |

CC-immune targets are never pulled, pushed or imprisoned. A cleared battlefield does not interrupt an art already started. On tier 3 breath, if at least 50 Primeval Energy and 20s since last borrow, consume 15 energy and enable 6s of primeval glow. Claw or breath leaves a 350ms delayed echo at 25% damage with a 10% cumulative damage budget relative to normal damage. **Looks:** the whole renderer is 2D canvas with sprites baked once and no `shadowBlur` or `ctx.filter`. The dragon is drawn in one violet family from head to tail. Rift Claw is a five talon void hand raking five wounds across the pack. Rift Dive and each Convergence pass turn the dragon into a black wyrm that charges along the path, then a storm of five claw cuts hangs over the field, the world holds its breath and the final slam shatters it like glass on the marked foes. These arts are wrapped in the same violet fire smoke as the breath, with blood red and abyss blue edges. The Rift Sovereign emblem is a coiled five clawed Eastern dragon in red, violet and blue. Every action has its own layered sound. Convergence, the third breath and Supernova frame the whole screen and bring up a low drone, and the dragon gives off a rising aura while it casts. Reduced motion disables shake, flashes and screen splits, and lower Graphics Quality draws fewer smoke puffs and body segments. Players without the sigil never initialize the renderer.

### Dawn Herald: Mão Nhật Tinh Quan

The second Vietnamese Zodiac sigil is **Dậu**, element **Metal (Kim)**, color **#FFD23F**, with **+7% ATK**.

**Daybreak Clarion (SPEC):** every 10s of active simulation time and at each wave start, a light ring clears enemy bullets, shoves enemies upward by **36px over 220ms** as a **Dominant** force, and reveals camouflaged Uriel. The shove slows toward the end and moves CC immune enemies. An enemy without room for the whole push below the top edge, and True Form Goliath, who follows a fixed path, are instead lifted the same 36px and settle back over 0.7s, even during Unbroken Will immunity. Stealth, coronation, chains, echoes, cocoons and death sequences are excluded. Enemies touched receive Daybreak for the remainder of a global 4s window: +20% incoming damage and no body evade. Goliath loses 30 percentage points of evade. Each Daybreak enemy killed brings the next crow 0.3s closer, up to 5s per crow. Uriel's landed hits still permanently erode his evade by 5 percentage points down to 30%, and ten hits still trigger Camouflage. Debuff immunity and separate barriers keep their native rules. Pause, the sigil picker and Kanade's cutscene hold the clock.

**Starfall Needles (ATK):** each erased bullet returns from its position as a homing needle, up to 16 per crow, for **60% ATK true damage**. A dead target is replaced by the nearest living target. Each crow also sends one star needle at each of the **7 strongest enemies by Max HP**, after a **350ms warning**, for **200% ATK true damage** and a **1.5s pin**. Fewer targets get fewer needles. CC immunity prevents the pin.

Enemy skill projectiles the ring touches are turned back on their caster. A turned skill cannot be evaded, though Goliath only loses 30 percentage points of evade against it, and it passes ordinary Iron Body layers and the ones Uriel grants. Each launched object is turned at most once per crow, with at most 9 reflections per crow. Anything past the ninth flies on untouched. Golden copies home to their caster, retarget the nearest valid enemy when necessary and dissolve if none remains. Reflected originals cannot leave DoT, root or splash.

| Reflected skill | True damage |
| --- | --- |
| Marchosias Swords | 150% ATK + 1% target Max HP |
| Uriel Judgment (Holy Sword) | 250% ATK + 2% target Max HP |
| Raphael Wisdom Orb | 250% ATK + 2% target Max HP |
| Dargruel Abyssal Chains | 200% ATK + 1.5% target Max HP |
| Thaelis Ulysses' Return (flying wave only) | 200% ATK + 1.5% target Max HP |
| Goliath Corrupted Meteor | 300% ATK + 2% target Max HP |
| Goliath Absolute Verdict | 600% ATK + 3% target Max HP |

Ordinary bullets keep their existing needle conversion. Lumen Nova, Perseverance, Leviathan death laser, Maou Haki, Psychic Tempest, Null Slash, Void Strike, Endless Echo and every Joker copy cannot reflect. Delayed Marchosias blades and gathering Wisdom Orbs are skipped. Native Absolute Verdict and Corrupted Meteor remain eligible even while Goliath has Joker active.

Golden replicas preserve their original shape, with a fire trail at Full and Medium, a flash at reversal and a larger impact than star needles. The reflected Absolute Verdict produces the largest impact. Low removes the fire trail. Minimum and Performance draw one replica layer and the impact.

Light gathers progressively throughout the 10s cycle: quiet embers, orbiting lights and feathers, a faint rooster, then a contracting ring and faster pulses before the crow. A fiery rooster rises against a large sun, broad sunrise rays and a warm dawn, followed by soft layered light ripples, Dominant impact streaks and luminous needles. Full and Medium retain the whole sequence. Low removes the large sun, wing edge flames, echo ring, impact speed streaks, charge silhouette, convergence streaks and needle tails, and halves particles. Minimum and Performance retain one ring, needle impacts, Daybreak suns and the charge HUD arc. The glyph is white transparent line art tinted by the game. The crow sound awaits its supplied audio file; needle hits reuse the existing impact cue.

### Great Sage — Đấu Chiến Thắng Phật

Reskins **Annihilation Sweep (Skill F)** into Sun Wukong's own Ruyi Jingu Bang (Như Ý Kim Cô Bổng), with its own charge-up visuals, a Kim Cô binding-ring lock-on in place of the base skill's cyan reticle, its own title card (鬥戰勝佛 / VICTORIOUS FIGHTING BUDDHA / Đấu Chiến Thắng Phật), and a commissioned gold gem-slot frame hovering above the ship. Players without this sigil see zero change to Skill F.

Every real cast of Annihilation Sweep also phases the player and every sentinel out for 1 second: untargetable and immune to all damage, fading and shedding smoke wisps, the same rule as Veilshroud's own ghost.

**Ransacked Treasury (SPEC)**
- Within a single sweep, the staff's width grows with every kill it lands during that cast, not with elapsed time, up to **4.5x** its starting width, resetting at the start of each new cast.
- Killing an **Elite-tier-or-higher** enemy (Thaelis, Raphael, Egregor, Marchosias, Veilshroud, Dargruel, or Leviathan; Apostle kills never count) by **any** means, not just a Skill F sweep kill, immediately steals that enemy's own **gem**, one of each kind, up to **3 held at once**. A duplicate of a gem already held is not collected. Gems never decay on their own.
- **Goliath is the exception:** since it's already made of 3 other bosses' stolen powers, killing it steals all **3** of the gems it currently holds (whichever 3 abilities its own Joker system absorbed) in one go, instead of a single generic gem.
- Pressing Skill F at any time with at least 1 gem held spends the **oldest** gem first: it fires a scaled-down copy of that enemy's own signature attack (see table below) without touching Skill F's own charge/cooldown cycle at all, since the sweep already clears most of the screen on its own. A center-screen prompt appears the whole time at least 1 gem is banked.

**72 Transformations (ATK)**
- Every Skill F press still spends exactly **1** gem (oldest first), never more. While **3 different** gems are held at the same time, though, the one being spent hits **1.65x** as hard - a passive reward for staying topped up, not a separate all-3-at-once trigger.

**Stolen attacks, by gem** — each one reuses the real joker attack's own render code (`_drawGoliathJokerEffects` and friends, `js/render/enemy-goliath.js`) recolored blue instead of the gem's own color, so the visual is a faithful copy of Goliath's own version, not an approximation. Values below are expressed as a percentage of the player's own ATK stat (so they stay readable across future rebalances instead of a single number computed at one specific baseline) and are at 1x strength; 72 Transformations multiplies each by 1.65x.

| Gem | Real joker attack | Stolen copy |
|---|---|---|
| Thaelis | Persistent damage reduction | Player: 1 Iron Body layer that blocks the next hit outright. Sentinels: a 3s window of 50% dodge chance per hit instead. |
| Raphael | Marks up to 3 lines (player + 2 more), 1s telegraph, fires straight along each | Marks lines toward 3 locked points (nearest enemy + 2 more enemies, or random on-screen points if there aren't enough), 0.5s telegraph, fires along each fixed line: 33% ATK + 3.5% Max HP per line to everything still on it (Lumen Nova). |
| Marchosias | 1s windup, throws a sword at each of 3 locked points (player + 2 more), piercing | 0.5s windup (the launch point tracks the player live, only the 3 target points - nearest enemy + 2 more, or random points if not enough - are locked at cast time), throws a real piercing blade (reuses the Blade Arc projectile) toward each: 39% ATK + 3.5% Max HP each (Arc Barrier). |
| Veilshroud | Marks 3 positions (player + 2 more), 1.5s delay, lightning strikes each spot only if something is still there | Marks 3 locked points (nearest enemy + 2 more, or random points if not enough), 0.75s delay, a bolt strikes each spot, only damaging whatever is still standing there: 48% ATK + 3.5% Max HP true damage per bolt (Phantom Strike). |
| Egregor | Windup tracking the target, then a 180° tentacle-whip slash reaching however far the target is | 0.5s windup that keeps tracking the player's position and the current nearest enemy the whole time (locking only the instant it fires), then a real 180° arc slash centered on the player reaching up to the full screen diagonal: 39% ATK + 3.5% Max HP (Null Slash). |
| Dargruel | An expanding shockwave ring covering the full screen (`spawnBossShockwave`), clearing enemy bullets in its path before damaging what's left, not an instant flat hit | An expanding ring covering the full screen diagonal over 0.7s: wipes any enemy bullet it passes through outright, and damages every other enemy the instant it passes through them: 28.4% ATK + 3.5% Max HP (Root Shockwave). |
| Leviathan | 1.5s warning, then one full 360° rotation of a sweeping beam | 0.3s warning, then one full 360° rotation around the player over 0.9s at full screen range: 30% ATK + 3.5% Max HP (Perseverance Sweep). |
| Goliath | 3s channel, locks aim, fires a piercing orb | 0.6s channel that keeps tracking the player's position and the current toughest enemy the whole time (locking only at launch), then fires a real piercing **true damage** orb (reuses the Blade Arc projectile) straight through every enemy in its path: 63% ATK + 2.5% Max HP, applying 1 Vulnerability stack and a 2.5s Soul Reaver curse to each one it pierces (Absolute Verdict), real judgment against foes tough enough to shrug off one hit, Goliath's own Warding Palm and Inevitable DR chief among them. |

---

### Leo

**Lion's Roar (ATK):** While GFJ is active, attacks inflict Burn: 30% ATK per stack every 500ms for 3s (a new hit refreshes it and adds a stack, up to 3). Burn bypasses 50% of enemy DR. Every hit also deals bonus damage equal to 1% of the target's lost HP. Wildfire: an enemy that dies while Burning passes its Burn stacks to up to 6 enemies within 150px.

**Divine Fate (SPEC):** Wave start: every enemy is petrified for 5s (new spawns too) and all damage is +60%. Petrify is Dominant; Goliath's UNIQUE SKILLs (Endless Echo and Joker) still run. With Lion's Roar, a Fate meter fills: Burning kills charge it (Apostle 5%, Abnormal and Elite 20%, Dominator 35%), each Burn tick on an Abnormal or higher enemy adds 1.5% and each hit on a Digiform enemy adds 0.1%. Every 1% grants +0.15% ATK (up to +15%). When full, press Space (CHARGE on mobile) to petrify every enemy for 3s with the same +60% damage. When any petrify ends, every enemy still petrified shatters for 100% ATK. The meter then empties, and charging resumes 8s after the petrify ends.

The Fate meter and its ATK bonus need both Leo skills. It does not charge while petrify is running, while it is full, or during the 8s rest. Space and the mobile CHARGE button release one banked sigil per press, Cancer's Riptide Surge first, and Silence blocks both. Petrified enemies' cooldowns and casts pause and resume where they stopped, with no burst afterwards. Launched projectiles and ghosts keep flying, outside pulls such as Riptide still move petrified enemies, and Goliath Alpha, his transformation and every death sequence are never petrified. Wildfire spreads on the frame after the kill, never above the Burn stack cap, and never onto DoT immune targets (Uriel, Thaelis Guards and cocoons, Raphael under Custos Aeternus, Goliath under Unbroken Will) or enemies in Coronation.

---

### Capricorn

**Compound Interest (SPEC):** Each kill charges +0.8 Primeval Energy for Skill S on top of the usual 1.25, and every 5 points it charges gives all allies +1.5% fire rate (max +40%, kept through summons). While Phōtokrystos lives, primary ally hits deal +22.5% ATK true damage, once per 250ms per target, never on Goliath. Every kill, and every whole Primeval Energy point charged from hitting a giant enemy, is one stack: +0.5% damage each, up to 80 stacks (+40%). All stacks are lost after 9s without a new one; the ink circle around the ship cracks from the 4th second as a warning.

**Mountainfall (SPEC):** Every stack fills 2.5% of the Ley meter (40 stacks fill it). When full, Space or the mobile CHARGE button drops a mountain on the densest enemy group at least 200px above the ship (an 80px grid search, ties broken by total HP). After 350ms it lands for **12x ATK + 4% Max HP** to every enemy within 170px and buries them for **1.5s** (Dominant, the same hold as Leo's petrify and the Pisces fish stun). Stacks are kept. The mountain splits into three rock screens in an arc along its foot that block from 600ms to 4900ms: enemy bullets are erased, launched skills (Marchosias blades, Uriel swords, Raphael orbs, Dargruel chains) are stopped, enemy bodies are held on the far side, and any hit whose attacker sits behind a screen (beams, shockwaves) is stopped by the line of sight check in playerTakesHit. Allied shots pass through. Goliath keeps his own rules: his meteors and Verdict orbs break a screen, while his body and ordinary shots pass through. With Cancer or Leo also ready, one press releases Cancer, then Leo, then Mountainfall.


### Taurus

Element: **Earth**, with **+5% ATK**.

**Yuusha Party (SPEC):** summons Tank (300 HP), Support, Marksman and Mage (200 HP each) above the ship. They share Sentinel buffs, soak nearby enemy bullets (the Tank takes about 75% of those hits) and take piercing hits that would cost the ship a life, each member taking 1.5x that attack's Sentinel damage. Every third redirected piercing hit also reaches the ship through its normal protection pipeline. A fallen member returns after **7s**. If no real Sentinels remain, 2 spawn back in every 1s, with a 2s cooldown. The Tank also soaks 30% of hits on real Sentinels. Regular attacks stay: Tank blade **6% ATK**, Marksman arrow **11.2% ATK** every **0.3s**, Mage zone **7.5% ATK** per tick, Support heal up to **7.5% ATK**.

**Squad Synergy (ATK):** every **4.5s**, if a foe can be targeted, the squad Chain Strikes the densest pack. A downed member skips that beat and the chain continues.
* **Mage, 0ms:** opens a Gravity Seal of radius **280px** that pulls foes for **900ms**. Goliath and CC immune foes stay put. The seal ticks **0.7 ATK + 0.1% Max HP** every **400ms**. With no Tank, it fades after **2s**.
* **Marksman, 600ms:** a great arrow bursts at the centre of the seal, hits foes within **160px** for **10 ATK + 1% Max HP**, then splits into 3 homing arrows of **9 ATK + 1.2% Max HP**.
* **Tank, 1100ms:** a great slash of **14 ATK + 1.4% Max HP** detonates the seal for **36 ATK + 1.5% Max HP** in radius **300px**.
* **Support, 1600ms:** a heal wave restores the current Support heal to the squad and the 4 weakest Sentinels.

A **100** point meter fills from squad HP lost (at most 8 points a second), **14** per chain beat that hits, and **3** per foe in the Tank blast, at most **12**. When full, and at least one member lives, Taurus Charge runs: gather **600ms**, charge **900ms**, outro **500ms**, then a **10s** rest. Heading locks at charge start, at most **35** degrees off vertical. An empty field still charges straight up the middle. Each foe is hit once for **60 ATK + 8% Max HP**, or **1.5% Max HP** on Goliath. Ordinary foes are knocked **120px** over **250ms**. Enemy bullets inside the bull are erased. During gather and charge the squad takes no damage. The ship does not.

### Aquarius

Element: **Air**, with **+13% ATK**.

Every hit of this sigil is **piercing damage** (lash, pour, pulse, coil links, finale strikes and the Break beam), except the Polarity Break hits on marked enemies, which are **true damage**.

**Twin Pole Verdict (SPEC):** flying left gives the ship's auto and charged shots a negative pole, flying right a positive one, and standing still keeps the last pole (a manual switch needs 90ms of movement). After 2.5s without changing horizontal direction the pole automatically flips after every 8 tagged ship shots; a direction change resets this count. A hit leaves a **4s** mark of that pole. A **Polarity Break** happens when a marked enemy is hit with the opposite pole, or when two enemies carrying opposite marks are within **200px** (checked every 100ms, at most 4 pairs). Each marked enemy in the Break takes **1.30x ATK + 1% Max HP** as **true damage**, and a pair also fires an 18px beam between them that deals **1.20x ATK** to everyone else on it. One enemy can Break once every **1.5s**. Every Break grants one **Storm Authority** stack: **+3% ATK** each, max **10**, on a shared **6s** timer that each new stack refreshes and that stands still while the Astral Amphora is on screen. Enemy bullets within **120px** of the ship fly **30%** slower. Skill G charges **35%** faster, its ATK damage is multiplied by **1.40**, and it is redrawn as the Astral Storm Matrix.

**Celestial Libation (ATK):** an **80** point meter fills from kills (+1), overkill on the killing hit (up to +1, overkill divided by Max HP), Polarity Breaks (+1) and **1.5 per second** on its own. Allies never count, and it does not fill while an amphora exists. The little jar beside the ship wears a fill ring, and each kill or Break sends a mote of light flying into it. In its last stretch it shakes and sends out faster rings, and when full, the **Astral Amphora** forms for 0.8s with two rings spreading out of the ship, and rises from just above the ship toward 12% of the screen height over **8s**; a Uriel barrier stops its climb.

* **Zone:** radius **320px** (**+25%** while Skill G is active, capped on phones). Enemies inside move **35%** slower. CC immune enemies ignore the slow but take **15%** more damage from every amphora attack.
* **Drinking:** enemy bullets inside the zone are swallowed (Goliath's shots pass through). Every **12** bullets buy one extra pour, with up to **2** waiting.
* **Lash:** every 400ms, up to **6** of the nearest enemies inside the zone take **0.66x ATK + 0.25% Max HP** and get the amphora's pole mark.
* **Pour:** every 2s it picks the enemy on screen with the most HP, tilts toward it for 350ms, then pours a stream of lightning that arches over and falls onto its head: everything within **120px** of it takes **3.30x ATK + 2% Max HP** and gets the amphora's pole mark. Enemies behind a Uriel barrier are never picked, and with nothing to pour on, the full vessel waits.
* **Opposite pole:** the amphora always holds the pole opposite the ship's, so a ship shot on an enemy it has marked (or its lash on an enemy the ship has marked) sets off a Polarity Break.
* **Replenish:** an enemy killed inside the zone while the amphora is up adds **0.3s** to its life, sharing the **+4s** cap with Energy Orbs.
* **Pole Pulse:** when the ship switches pole the amphora switches too and bursts across the zone for **1.65x ATK** and marks everything hit (1.2s cooldown).
* **Skill G resonance:** a Tesla Coil entering the zone gets full stacks once per amphora, and the line from the amphora to each coil in the zone deals **0.50x ATK** every 300ms. Unpaired Energy Orbs in the zone are absorbed for **+0.5s** each, up to **+4s**.
* **Finale:** it cracks for 600ms, shows the Aquarius constellation for 700ms, then calls up to **10** strikes, 60ms apart, for **4.40x ATK + 3% Max HP** each on the highest HP enemies. With fewer enemies they take turns, up to **3** strikes each.

### Umbral Serpent (Tỵ)

Element: Venomancy.

**Umbral Devour (ATK):** Charges in 10s, and every kill hastens it by 0.3s. The next ship bullet that touches a targetable enemy triggers it, even when tentacles, armor, barriers or immunity would have blocked the bullet. It deals **4 bites (85.8% ATK + 0.2% Max HP each)**, then **4 piercing shards (64.4% ATK + 0.15% Max HP; repeat hits on the same target deal 25%)**. The ship gains 50% speed for 1s and refunds 1s on Skills D and S. A ready cue shows when the charge is full.

**Serpent Array (SPEC):** Skill S opens a **190px array** (10s cooldown, usable even while the spirit is out). For 1.25s it pulls enemies to the centre with a Dominant hold, dealing 20% ATK + 0.1% Max HP every 0.25s, then it bursts for **403.3% ATK + 1.2% Max HP** and holds them 1.25s more. Array hits cannot be evaded, and Goliath is not pulled. It also summons **10 serpents for 8s**: each bites for 72.9% ATK + 0.1% Max HP every 0.45s, up to 3 on one target, with a 51% chance to latch on for 3 bites in a row. Kills extend the swarm by 2s up to 12s, and bites charge Skill S by 3%. The ship gains a one hit shield (restored after 12 bites) and slows nearby enemies 50% for 2s. Each swarm bite gives the player side +1% damage (up to 40%) and adds 0.5% ATK to serpent bites (up to 20%); the stacks fade after 2s without a bite. A serpent crossing an ordinary enemy bullet erases it and gains 5% movement speed and 5% bite damage for 3s (it does not stack and only affects that serpent).

**Venom (Kịch Độc):** Every 5th bite in a row adds a Venom stack to the bitten enemy and applies Soul Reaver and Soul Devourer. Venom deals **35% ATK per second for 3s (65% on the third second)**, and each stack after the first adds 15% ATK, up to 5 stacks. Gaining a stack renews them all, and after 3s they fade out over 1s. At rest the venom reads as a violet radiation haze on the enemy with a row of pips that fills as stacks build.

### Wraith Warden (Quỷ Kim Tinh Quan, id `mui`)

Vietnamese Zodiac sigil for the Goat (**Mùi**), element **Necromancy (Âm Binh Thuật)**, color **#3DDBB0**.

**Legion of Souls (`quy_mon_diem_quan`, SPEC):** Passively grants **+16% ATK** (no passive move speed bonus).
* **Soul Qi meter & activation mechanics (100 Soul Qi, 500ms windup, 5000ms base Legion):** Kills and combat time charge **Soul Qi** up to **100** (Apostle +2, Abnormal +6, Elite +15, Dominator +25, Goliath +40, plus +1 per second of active combat while Legion is not running, or +3 per second while a Digiform lives on the field). The HUD features a dedicated Soul Qi meter rendered with jade fluid, 10-tier division ticks, fast-charge badge while a Digiform is alive, and goat skull eye auras. When full at 100 Soul Qi, a center prompt (**LEGION READY** / **BINH ĐOÀN SẴN SÀNG**) alerts the pilot. Pressing **Space** (or **CHARGE** on mobile; priority order Cancer, Leo, Mui, Capricorn; blocked by Silence) triggers a **500ms windup** before the **5000ms Legion** begins:
* **Immediate effects during 500ms windup:** Iron Body orbiting beads and full player CC immunity activate immediately from the very first frame to protect the ship during windup. Energy radiates in shockwave rings across the entire screen. The 5000ms Legion timer, blade rain, Spirit Array, and +40% speed boost engage once windup completes.
* **Battlefield atmosphere:** A brief jade flash and bronze drum rings mark the start of Legion. Edge mist and a faint rotating sigil fill the battlefield beneath enemies and danger warnings. The mist retreats in the final 600ms of the total Legion duration, and the closing ring returns to the ship as the effect fades over the next 500ms. This effect is visual only and scales with the graphics and reduced motion settings.
* **+40% move speed:** active after the 500ms windup for the full Legion duration (1.40x move speed).
* **Iron Body 5 orbiting beads (5x damage negation):** manifests orbiting jade beads providing damage negation (each bead negates 1 incoming hit, including collision damage and boundary leaks via `loseLife()`). Active immediately upon pressing Space; unused beads expire when the Legion window ends.
* **Full player CC immunity:** active immediately upon pressing Space, cleanses active Silence, Root, Null Slash slow, Leviathan laser slow, and Wisdom Orb slow, and prevents new Silence, Root, and movement slows throughout the 500ms windup and Legion window.
* **Spirit Array (Ma Trận):** opens **8 small round pools** (radius **86px**) for the full Legion duration (5000ms base plus any Soul Harvest extensions), then they shrink closed over **0.6s**. Each pool sits at a random spot of the field, at least **150px above the ship's row** and at least **230px away from the ship**, and no two pools overlap (the field is cut into a grid and 8 cells are drawn at random). Targetable enemies whose centre is inside a pool (a quarter of their body counts as slack) are held with a **Dominant hold of 1.5s, applied once per enemy per Legion**. The hold is **Dominant**: it works through CC immunity, bosses included, and runs in the same freeze as Leo's petrify, so the enemy's casts and movement stop and its action clocks resume where they paused (Goliath outside True Form is left alone). Afterwards they are slowed **45%** until **1.5s** after leaving every pool; CC-immune enemies (and bosses) are slowed **25%** while inside, since the slow is an ordinary CC. Every **0.4s**, enemies inside take **12% ATK true damage** (+10% against units below Elite tier), and all **sigil-sourced damage** (including Soul Blade Rain, excluding Skills S/A/D/F/G and Overload Laser) is **doubled** against targets inside.
* **Soul Sunder (Phá Hồn):** Every Wraith Warden damage hit (`Wraith Warden:` source: Soul Blade Rain, Spirit Array, Pool Echo) has a flat **1.5%** chance (`MUI_SUNDER_CHANCE = 0.015`, rolled independently before DR, not rolled on evaded or Iron Body blocked hits, still rolled on shield/barrier hits, and never rolled while already sundered) to inflict **Soul Sunder for 750ms** (`MUI_SUNDER_MS = 750`). While sundered, all percentage DR and flat DR on the target become **0** against all friendly damage (the triggering hit already bypasses DR; Iron Body, shields, barriers, evasion, per-hit caps, and Goliath invulnerable phases remain intact), the target is **Dominant stunned** through CC immunity via `_leoFreezeEnemy` (`_muiSunderMs`), and any **windup or telegraphed cast** in progress is cancelled with its cooldown restarted and warning/channel audio cleared.
* **Soul Harvest (Thu Hồn):** During an active Legion, each eligible real enemy kill landed by a Wraith Warden source (`Wraith Warden:`) adds **+1 bonus Soul Blade** and extends the Legion (including Spirit Array, screen atmosphere, and HUD) by **100ms**, up to **60 bonus blades** (`+6000ms`) per call. Multi-phase enemies count once on true death.

**Soul Blade Rain (`van_kiem_quy_hon`, ATK):** While Legion of Souls is active, **79 waves of 2 spectral blades (158 blades total)** plus any bonus Soul Harvest blades (1 blade per 100ms extension, up to 60 bonus blades) (capped at **40** active at once with overflow deferred to the next frame) emerge from the 180-degree semicircle behind the ship (radius 130 to 220px, vertically flattened by 0.45 and clamped to `y >= player.y - 4`). Each blade spawns over **140ms** (emerging tip-first from a small jade portal), locks onto a weighted target ahead of the ship over **120ms** (Elite and higher weight 3, others weight 1, +/-3 degree spread; falls back to an upward +/-12 degree fan when no enemy is ahead), then flies in a straight line at **30px per 60fps frame**, piercing all enemies along its segment.
* **Enemy bullet wiping mechanics:** each blade wipes every enemy bullet it cuts through (anything of an enemy_bullet type within 30px of the blade plus the bullet's own size, with a small jade ring where each one vanished); Abyssal Chains are not bullets and are never wiped.
* **Pool Echo (40% Echo chance, +25% damage):** an enemy standing inside a Spirit Array pool has a **40% chance on each blade hit** to take **25% of that hit again as true damage** (a second slash flashes across it); like every Wraith Warden source it also counts as sigil damage, so the pool's x2 applies to it. Blade hits and Spirit Array ticks roll Vulnerability like any other source (15% each). Each blade damages every enemy at most once for **14% ATK + 0.06% target Max HP true damage** (+10% against units below Elite tier). A blade hit deals **25% more** to an enemy that still has **more than 50% of its Max HP** (checked at the moment of the hit; the Pool Echo copies the boosted hit). Weapons roll across five ancient types: Duong Dao (30%), Thuong (25%), Qua (20%), Quan Dao (15%), and Dong Son Sword (10%).

---

## Enemies

*All enemies have a hidden +15% HP bonus applied to their base stats.*

Kill score is **Max HP × k**, where k is **4** on wave 1 and eases down to **3** by wave 10. A Goliath kill is worth at most **500,000**. An enemy that leaves on its own, such as Uriel after 90 seconds, awards nothing.

**Danger zone warnings** — every strong enemy's area attack (Lumen Nova, Void Strike, Holy Sword, Null Slash, Perseverance, Psychic Tempest and the big Goliath attacks) shows the same warning: a bright red zone with a bright rim and a soft glow, a band of light inside the edge, a fill that grows toward the hit, a closing ring and a tick clock that lights up as the attack nears. Smaller attacks get a lighter warning, and none of them ever covers the whole screen. Settings has a **Red danger warning** switch under Gameplay: when it is off the red fill and glow go away, but the neutral boundary, ring and ticks stay so the attack can still be read.

---

### Apostles (Normal)

Spawns continuously from the start. HP starts between **22–42** and scales up over time (capped at **330 HP**). Fires 1 bullet per second — the bullet's HP equals the enemy's HP at the moment of firing.

**Score on kill:** Max HP × k points

**Passive: Coronation (Đăng Cơ)** — Each Apostle on screen has a chance every second to undergo a transformation into a higher-tier enemy:

- **Above the midscreen line**: **0.67% per second** base chance.
- **Below the midscreen line**: **1% per second** base chance.
- **Death bonus**: Each Apostle that dies normally adds **+0.67%** (above midline) or **+1%** (below) to all remaining Apostles' base chance — cumulative. Resets to 0 when a Coronation triggers.
- **Global limit**: At most **1 Coronation** starts per **8 seconds**, sharing the wave specialist caps and spacing. Its destination tier is reserved during the animation. Without an available slot the Apostle stays targetable and does not start transforming.
- When triggered, the Apostle undergoes a ≈2.2s animation. During this time: it is **slowed 45%**, **immortal** (immune to all damage), and **untargetable** (cannot be selected by Sentinels, Skill A, or any player mechanic).
- After the animation ends, the Apostle is consumed and replaced by an eligible higher-tier enemy: Marchosias, Thaelis, Dargruel, Veilshroud, Egregor, or Leviathan, subject to species and shared caps. Wave 1 cannot trigger Coronation; Dominators require wave 3. The result starts at full HP with **1-hit Iron Body**.
- Coronation transformations do not grant kill score.

---

### Veilshroud (Abnormal)

**Available after:** Wave 2 | **Spawn rate:** 12% → 25% | **Cap:** 2 on screen | **Score on kill:** Max HP × k points | **Speed:** 2.0 u/s

HP: **1,320 to 3,300**. Innate **45% Damage Reduction** and **34 flat DR**, plus **2 percentage points** of evade on top of the Abnormal tier.

A shifting entity that phases in and out of reality to avoid damage and punish careless positioning.

**Passive — Void Echo (Phantom Portal)** — On death, leaves an **untargetable, immortal Phantom Portal** at the death position. When Veilshroud enters this form, the wave system counts it as dead, so the wave can progress without waiting for the portal to collapse.

- **Seconds 0–3:** the portal births **real Apostles**, 2 every **600ms** (~10 total). Each is telegraphed by a dark patch at its spawn spot for 450ms before it forms. Apostle HP = `max(60, ceil(0.30 × total damage this Veilshroud took while in Phantom over its lifetime))`. Portal Apostles move **10% slower** than a normal wave Apostle.
- **Second 5:** the portal **collapses**. White core flash, screen shake, and every ordinary ally shot within **345px** is erased. A Player inside 345px at the instant of collapse loses **1 life** (the normal save stack still applies: Dream Realm, Great Sage, Yog-Sothoth, Skill A's orb, Final Defense).
- The collapse leaves a **2-second** damage zone (345px, ticks every 500ms, 4 ticks): **Sentinels take 1.5% of the dead Veilshroud's scaled HP per tick** (about 6% of a Sentinel's Max HP early in a run); the Player takes no life loss from the zone, only from the collapse itself.
- The portal is fully immune to all damage and CC for its whole lifetime. It is drawn beneath every bullet, ship and enemy, and shows no HP number. When Veilshroud dies its body folds into its core over about half a second as the portal opens out of the same spot. During the last 2 seconds the vortex is drawn in toward its core and the core turns white-hot, and the collapse is a flash with rays thrown outward before the zone settles.
- **Echo Mantle:** every enemy standing inside the portal's **345 px** radius while it lives, and inside the damage zone for the **2 seconds** after the collapse, takes **10% less damage**, added to its other DR and subject to the usual cap. Bullets, Sentinels and the portal itself are not covered. A dashed violet ring marks each enemy it covers.

**Normal Attack** — Fires **2 bullets** every **450ms** at the nearest target at bullet speed **5.3**. Every third volley, one of the two bullets flies dead on the aim line while the other stays **0.11 rad** off it; each Veilshroud starts at a random point of that cycle, so two of them do not fire aimed bullets together. Disabled while in Phantom or during a Void Strike countdown.

**Skill: Alteration (Phantom Cycle and Void Strike):** A passive skill that runs Veilshroud's whole rhythm:

- **Phantom Cycle:** Veilshroud enters **Phantom** for **1.5 seconds** exactly **3.5 seconds** after its previous Phantom ended (the first one comes **2.5 seconds** after it spawns), once any lightning countdown has finished. It never rolls for Phantom, and a hit never sends it into Phantom. A ring closes in on its body for the last **0.5 seconds**. In Phantom: **99% DR**, movement and attacks stop. Additionally, while in Phantom, **no single hit can exceed 15% of Veilshroud's Max HP** (absolute damage cap on top of the 99% DR). Healing and shields received by Veilshroud are also **reduced by 25%** while in Phantom.
- **Veil Thresholds:** the first time its HP drops under **75%**, **50%** and **25%** of Max HP, Veilshroud forces one extra Phantom as soon as no lightning countdown is running. The cycle clock restarts from that Phantom, and each threshold fires once.
- On Phantom exit, marks the Player with a **red targeting reticle** and a second spot on a random Sentinel, preferring one at least **140 px** from the ship's mark so the two bolts do not stack. With no Sentinel standing, the second mark is a column **200 to 280 px** to the side of the ship at the same height (moved to the other side, or clamped, when it would leave the screen). After a **1.5-second countdown**, two **lightning bolts** strike together: Player = **1 life lost** (protections apply); Sentinels within **100px** of either bolt = **18% Max HP** damage. Both bolts still fall if Veilshroud dies first. A dashed line runs down each marked column from the top of the screen. The ship's bolt is red and a Sentinel's bolt is violet; each bolt kinks and forks, flashes down its column and throws sparks where it lands.
- **In normal state only**: incoming healing also grants equal **shield**; incoming shield is boosted by **+20%**. Neither bonus applies while in Phantom. Receiving healing in normal state also grants **+10% DR for 3 seconds**.

**Static Veil:** For **3 seconds** after each Phantom exit (never before its first Phantom), a field of **170 px** follows its body and scrambles ally projectiles. Each projectile is rolled once, the first moment it is inside the field: **50%** of the ship's bullets, Sentinel bullets and Remembrance Spirit bullets are erased, and **15%** of every other ally projectile (Arc Blades and Skill A shards). Beams, lasers, area attacks and attacks that are not projectiles are not affected. A dashed violet rim marks the field at every graphics tier. Goliath's Joker copy, Endless Echo and the Phantom Portal do not have it. A scrambled projectile flashes a small ring, and the field carries a counter-rotating inner ring and drifting static specks.

**Void Burst:** On Phantom exit, a dark patch gathers around the real Veilshroud for **0.4 seconds**, then releases **10 bullets** spaced **36 degrees** apart from its current position. Speed stays fixed at **2.88**, **60% of the former 4.8 bullet speed**, independently of the normal volley speed of 5.3. Damage, HP and size use the normal bullet formula. Death, removal or Phantom reentry cancels the burst. Yog-Sothoth clears these bullets through the usual enemy bullet rule. The warning remains visible at every graphics tier and the release reuses a Phantom sound. Ten spokes mark the directions the bullets leave in. Its HP is shown above the body only, never over the core. A hit that lands makes it shudder, flash and throw off a ripple for 0.2 seconds, with its wing edges splitting into red and blue copies; the ripple and flash are cyan when the hit lands in Phantom.

**Veil Guard:** For the first **0.75 seconds** after Phantom exit, normal state base DR is **70%** instead of 45%, shown by a faint violet rim. The timer uses game time, preserving pauses and time slowing. Other DR remains additive: the healing bonus brings it to **80%**, subject to the existing **85%** normal enemy cap. Outside Veil Guard, the healing bonus brings normal DR to **55%**. Energy Accumulation is unchanged. Neither buff applies to Goliath's Joker copy, Endless Echo or the Phantom Portal. Goliath's Veilshroud Joker copies only Phantom and lightning, not the real Veilshroud's normal bullet volley.

**Phase Purge:** While Veilshroud is in Phantom, from its cycle or a threshold, it removes every **Vulnerability** stack and the true damage window those stacks opened, so the burst at the end of that window never lands, and it refuses new stacks until Phantom ends. Outside Phantom it takes Vulnerability normally, except that Vulnerability's **20% shield shave** never applies to Veilshroud's shield. Neither part applies to Goliath's Joker copy, Endless Echo or the Phantom Portal. The Phantom shield is drawn as a violet ring around the body that unwinds as the shield is worn down, a cyan ring with dissolving red marks spreads out as Phantom starts, and the armillary rings turn faster and thicker for the last 0.5 seconds before Phantom.

**Passive: Energy Accumulation** — While in **Phantom** state, Veilshroud records all damage it absorbs. On Phantom exit, the accumulated absorption is converted into a shield: **min(1500, ⌈(50% × absorbed + 280) × 1.15⌉)**. The base 280 guarantees a minimum shield of **322** even if no damage was absorbed. Resets each time Phantom is entered.

---

### Uriel (Abnormal)

**Cap:** 1 on screen | **Spawn cooldown:** 5s between spawns | **Never spawns on a Goliath wave** (wave number divisible by 5)

HP: **1,725–4,140**. Innate **40% Damage Reduction**, and every hit is separately hard-capped at **30% of Max HP** regardless of DR.

A herald-boss that never attacks the player directly. It patrols the **upper half of the arena only** and never descends past mid-screen, shields the whole horde, and answers every broken ward with a Holy Sword.

**Passive: Covenant King** — Refreshes its own **1-hit Iron Body** every 2 seconds. Every 1 second, scans and grants **every other living enemy** on screen **infinite CC Immunity** plus a **Uriel Iron Body layer** (re-granted every 5 seconds per enemy once consumed). Consuming one of these layers fully negates that hit and feeds a shared counter: **every consumption** tries to trigger Camouflage; **every 3rd consumption** tries to fire a Holy Sword. If that scan goes over **3 seconds** without finding another living enemy to buff, Uriel stops sitting idle and fires a Holy Sword on its own every **1.5 seconds** instead. Uriel itself is immune to every DOT source and every debuff (Vulnerability, Soul Reaver, slows, root, silence).

**Passive: Against Chaos** — Starts at **99% evade**. Every hit that actually lands permanently knocks it down **5%**, floored at **30%** (never recovers). Each successful dodge also stacks a 1-second **+5% move speed** bonus, capped **+40% total**.

**Passive: Protection** — On death, leaves a **stationary barrier** at the death spot for **4 seconds**, **1.2×** its own body diameter wide. Blocks and cannot be pierced by normal bullets (deleted on contact), piercing projectiles (stopped), Skill F's sweep, Skill D's core (which simply waits at the barrier instead of passing through, never consumed), and the Overload Laser (which now visually stops at the barrier's edge instead of just having its damage occluded). It is never a valid target for any ally. Vanishes after 4 seconds, at which point the rest of the horde also loses Covenant King's CC Immunity and any unspent Uriel Iron Body layer.

**Skill: Judgment (Holy Sword)** — Can only actually fire while Uriel is visible; a trigger during Camouflage is banked and auto-released the instant it's free again. **0.5-second charge-up** (energy converges into the core, wings flare, and a faint dashed red aim line traces the exact path the sword will take), then launches straight toward the player's position **from 100ms ago** (not the live position) at roughly **806px/s**, piercing along its line. On hitting the player: normal life loss through the usual save stack, plus **Judged** (3 seconds: any further hit costs 1 extra life, net −2). On hitting a Sentinel: **30% Max HP true damage**, and the sword keeps flying afterward.

**Skill: Camouflage** — Triggers every time a Uriel Iron Body layer is consumed anywhere, or after **10 hits** land directly on Uriel itself (a safety net for when there's nothing else around to consume a granted layer), on a **3-second cooldown** measured from the moment the previous stealth ends. **1.75 seconds** fully invisible, untargetable, absolute Iron Body, regenerating **1.5% Max HP per second** the whole time. On reappearing, Uriel teleports to a fresh random point in the upper half of the arena (same margin its normal patrol waypoints use) with a **15% Max HP shield** plus **200 flat DR for 2 seconds**.

---

### Thaelis (Abnormal)

**Available after:** Wave 2 | **Spawn rate:** 12% → 25% | **Cap:** 2 on screen | **Score on kill:** Max HP × k points | **Speed:** 1.4 u/s

HP: **1,520–3,170**. It carries **60 flat DR** from the start.

Thaelis has no normal attack. Its attack is **Ulysses' Return**:

- Every **4% of its Max HP** in damage it takes (Shield included, **3%** while under 40% HP) is **1 Ordeal point**, at most 2 from one hit. It also earns 1 point on its own every 6 seconds.
- **3 points** queue one wave, and up to **2 waves** are stored. A queued wave fires at the nearest Sentinel or the ship after a **0.9 second** gate of hoops, with 4 seconds between casts of one Thaelis, and several Thaelis can cast together.
- When the nearest target is within **190 px** at cast start, living Thaelis uses a close slash instead. Its locked sector spans **2.0 radians**, reaches **240 px**, and strikes after **1.14 seconds** (0.9 second windup plus 0.24 second swing). Each Sentinel in the sector takes **1.6 times 45% ATK**, including snapshotted enrage and Ordeal bonuses, once; the ship loses **1 life** through its usual defenses. It cuts ally shots once on impact. There is no flying wave, focus multiplier, or slowing lane, and stored slow points are preserved. The strike survives its caster dying. The Cocoon always uses waves.
- The wave is a **200 pixel wide lane**, drawn as a red sonic wave, that nothing can destroy or deflect and that cuts every ally shot (the ship's bullets, Sentinel spears, spirit bullets) touching its front or trail. It hits the ship once for **1 life** and each Sentinel once for **45%, 38% then 35%** of Thaelis's ATK.
- If fewer than **3 targets** (Sentinels and the ship) stand in the lane when the wave leaves, the wave is focused: it deals **50% more damage** and drags black lightning.
- A point earned while 2 waves are stored is not lost: it shaves **0.5 seconds** off the cooldown (one Thaelis never casts twice within 2.5 seconds) and adds **+4% damage** to the next wave (max +20%), and 4 of them make that wave leave a lane that slows the ship by **25%** for 1.5 seconds.
- A wave that has been cast keeps going even if Thaelis dies, and while it resurrects the Cocoon can still fire the waves already stored, but earns no points (the revived Thaelis then keeps half of what is left). Its gate uses the same red warning as other area attacks and follows the Red danger warning setting and goes out as soon as the wave launches.

**Skill: Tenacity** — A passive scaling skill that activates as Thaelis loses HP:

- For every **1% of Max HP lost**, Thaelis gains **+1% Damage Reduction** on its body. Capped at **65% total DR** from this source.
- For every **0.5% of Max HP lost**, Thaelis's wave speed increases by **+3.5%**. Capped at **+25%**. Its Ordeal timers also run up to **10%** faster.
- No single hit can exceed **max(35%, 90% − 5% × HP% lost) × MaxHP** damage (scales down as HP is chipped away).
- Every time Thaelis loses **30% of its Max HP** (at 70%, 40%, and 10% HP thresholds), it generates a **Shield** worth **35% MaxHP + 10% HP lost + 100**: it must be fully destroyed before any damage (normal or piercing) reaches Thaelis's body. Displayed as a pulsing gold ring. The sole exception is **Spirit Laser**, which bypasses it; even true damage from other sources must destroy the Shield first.

**Passive: Penelope's Shroud:** Damage its Shield soaks heals Thaelis for **38%** of the amount soaked. With no Shield standing it recovers **1.5% of its Max HP per second**. Its healing and Shield effectiveness is **+35%** while it has no Shield and **+10%** while one stands; this covers Tenacity Shields and the heals and Shields it receives from Raphael. Soul Reaver cuts its healing by 40%. Healing past its Max HP is not lost: **55%** of the excess becomes Shield. **Axe parry:** every hit has a **15%** chance (**8%** while a Shield stands) to be cut out of the air by Thaelis's axe, which blocks that hit whole and spends no Iron Body layer. Hits originating within **190 px**, measured from Thaelis to the source (or the ship if source coordinates are unavailable), add **20 percentage points**: **35%** without Shield and **28%** with Shield. The swing is quick, and every hit that lands inside it (the rest of a volley, a follow up hit) is cut by the same sweep and spends no Iron Body layer. The axe needs **1.2 seconds** between parries, cannot parry damage over time or the Spirit Laser, and can parry while Ulysses' Return gathers, but not while it chops.

**Ulysses' Return boon:** a flying wave or close slash that lands empowers its living Thaelis for **1.25 seconds** (the Cocoon gets nothing). The tier follows how many targets, Sentinels and the ship, that one strike has hit so far: **1**, **3**, then **4 or more**. Healing and Shield effectiveness rises by **+10% / +15% / +20%** (added to the Penelope's Shroud bonus), Thaelis heals **10% / 15% / 17% Max HP** at once, and its evade rises by **+10% / +12% / +14%**. The instant heal goes through Penelope's Shroud effectiveness, Soul Reaver and the overheal rule. Reaching a higher tier during the same strike refreshes the 1.25 seconds and pays only the step up in healing, and each wave or slash counts its own targets. Thaelis's flame aura swells, brightens and sends out a bright ring while the boon lasts.

**Reincarnation:** At 0 HP, Thaelis collapses into an untargetable **Cocoon**.

- The Cocoon itself carries no HP and cannot be hit directly: it's **CC Immune**, has an absolute **Iron Body**, and cannot receive outside heals or shields. It's guarded by **4 Guards** at all times, each with **500–1,000 flat HP** (not tied to Thaelis's own Max HP), the same evade chance as Thaelis's own tier, **40% + 20 flat Damage Reduction**, and full immunity to every DoT source in the game.
- Killing a Guard doesn't damage the Cocoon directly. It banks a flat **250 Shield** (carried over to Thaelis if it revives, capped at 50% of its revived Max HP, see below) and counts toward a random **12–16 kill quota** rolled fresh each time, shown live as a number on the Cocoon's body. A dead Guard is replaced after **1 second**.
- Meeting the kill quota within the **7.5-second** timer destroys the Cocoon for good, killing Thaelis. Falling short, Thaelis climbs back out at **40% of its original Max HP** plus whatever Shield was banked and a free **20% of its revived Max HP** in Shield, with **1 second of invulnerability**, a **12-second cooldown** before it can trigger Reincarnation again if it dies again right away, and three permanent Reincarnation buffs: **+100% Max HP** (so effectively 80% of its original Max HP), **+10% DR**, and **+150 flat DR** on top of its usual Tenacity scaling. It also climbs out wearing **5 Iron Body layers**, each soaking one whole hit. The layers are counted one per **0.2 seconds**, so a burst of near simultaneous hits (a Skill A cast, say) spends one, and a damage over time tick never spends one (the tick still hurts). It also keeps half of the Ordeal points it held when it died.

---

### Heavenly Raphael (Elite)

**Available after:** Wave 2 | **Spawn rate:** 6% → 14% | **Cap:** 2 on screen | **Score on kill:** Max HP × k points | **Speed:** 1.65 u/s

HP: **2,500–4,500**. Permanent **50% Damage Reduction** at all times.

**Custos Aeternus** — Spawns with an **Iron Body shield**: the **first 20 hits** it receives from any source — including Death Stars and Skill F — are completely nullified. Each hit triggers a white flash, and hit-counting is throttled to at most 1 per ~175ms so a single burst of near-simultaneous attacks (e.g. Skill A's Thunder Orbs) can't blow through the whole pool in one cast. After the 20th hit the shield breaks and Raphael takes damage normally. **While Custos is active, Raphael is CC Immune** — immune to Death Star pull, Tesla slow, Dimensional Rift slow, and Orb slow — and takes **zero damage from any DoT tick** (Tesla Coil, Dimensional Rift's Soul Devourer, Solar Flare, Yog-Sothoth's tick, Soul Reaver) while the shield is up, sparking a small cyan flicker instead of counting toward the 20. After Iron Body expires, **Support Aura gains +35% heal efficiency** permanently for the rest of the encounter. When Custos breaks, Raphael also gets a one-time Shield based on how many allies were inside its aura at that moment: 0 allies → +8% Max HP, 1 ally → +10%, 2 → +15%, 3 → +20%, 4+ → +25%.

**Support Aura** — Constantly emits a field covering half the screen width:

- Heals all ally units inside for **4% of Raphael's Max HP per second, capped at 3% of the recipient's own Max HP per second** (×1.35 after Custos expires; Raphael itself heals at 55% efficiency). Cannot heal units at 0 HP.
- Grants every allied unit inside a shield every second, capped at **min(2% of Raphael's Max HP, 2% of the recipient's own Max HP)** (passive tick — stacks on top of the one-time shield below; units with any remaining shield also benefit from the +12% DR bonus).
- Grants a **shield** equal to **min(20% of Raphael's Max HP, 25% of the recipient's own Max HP)** to all allies inside (once per ally). Shielded units gain **+12% Damage Reduction** while the shield has any HP remaining.
- If a heal exceeds the target's Max HP, the overflow becomes a shield at 25% efficiency.
- All enemies and enemy bullets inside move 5% faster.

**Lumen Nova** — Every 5 seconds, marks the player and 3 random Sentinels with targeting lines. After 1 second, fires fast lasers along those paths. Hitting the player costs 1 life (or consumes a protective layer). Hitting a Sentinel deals **20% of its Max HP**.

**Wisdom King** — Raphael's title backed by a real mechanic, split across two states:

- **Custos Aeternus still up:** every hit that lands on Raphael (including DoT ticks that Custos otherwise no-sells) builds a hidden tally. Every **80 hits**, Raphael gathers for ~0.65 seconds — a seam of light cracking open with a ring of its own etched glyphs spinning inward, with a faint red aim line showing the line the orb will take — then launches a piercing **Wisdom Orb**. The orb doesn't fire in a fixed or random direction: it picks whichever straight line out of Raphael threatens the most targets at once (Sentinels plus the player), with a tie-break bonus for a line that also catches the player. It accelerates as it flies and pierces everything on that line — **Sentinel hit:** **25% of its Max HP as piercing true damage**, plus a scorched zone left behind that deals **5% of the Sentinel's Max HP per second for 1.5 seconds** and slows anything standing in it by **25%**. **Player hit:** costs **1 life** and applies a **50% movement slow for 1 second**.
- **Custos Aeternus broken:** Raphael's evade is replaced entirely by a flat **20%**, boosted to **25%** specifically against player, Sentinel, and spirit/Photokrystos fire.

---

### Marchosias (Elite)

**Available after:** Wave 2 | **Spawn rate:** 5% → 13% | **Cap:** 2 on screen | **Score on kill:** Max HP × k points | **Speed:** ~1.6 u/s

HP: **2,112 to 4,092**. Permanent **45% Damage Reduction** on its body at all times.

**Sword & Barrier**

Marchosias carries a rotating **Arc Barrier** , a glowing 90-degree arc that continuously tracks and faces the player. The barrier and Marchosias's body HP are **completely independent pools**, and the barrier's pool is about **1.86 times** Marchosias's Max HP at spawn.

*Barrier properties:*

- **60% Damage Reduction** on all incoming damage to the barrier. No single hit can exceed **35% of the barrier's current HP**.
- **Completely buff-immune:** the barrier cannot receive heals, DR boosts, Raphael shields, or any other beneficial effect.
- While the arc barrier is alive, Marchosias and the barrier gain **+10% evade** (applies to both body hits and barrier hits).
- **Piercing attacks** (Spirit Arc Blade, Boomerang, Overload Laser) that connect with the barrier first: body damage is reduced **−30%**, the barrier takes **+15% extra damage**, and the attack continues through. **True damage** bypasses the Arc Barrier entirely and hits the body directly. All other attacks are fully absorbed by the barrier, **Chain Lightning** (Glory for Justice, Skill A and Tesla) included: an arc has no direction to check, so the barrier soaks it from wherever it comes. **Last Ward:** below **30% HP**, while the barrier still stands, it soaks **every** hit meant for the body, true damage and damage over time included, and a golden ring shows it around Marchosias. Breaking the barrier ends it.
- **Lifesteal per hit:** each hit on the barrier heals the barrier for **5% of damage dealt** (max 1000 HP); Marchosias's body heals for **10% of damage dealt** (max 1000 HP, overflow → **50% converted to shield** on Marchosias's body).
- **Barrier break:** when the barrier's HP reaches 0, Marchosias immediately gains **5 Iron Body layers** (**7** when the barrier breaks below 30% HP, never more than 7 at once; counted the way Raphael's Custos Aeternus counts, one layer per **250 ms**, so a burst such as a Skill A cast spends one and damage over time cannot touch them; Marchosias is CC immune while any layer stands), gains **+20% DR**, heals **40% Max HP** (overflow → 50% shield), and gains a **shield equal to 15% Max HP + 15% of HP lost**. The **+20% DR is removed** when the barrier revives. Revive time depends on sword cycle: if all 5 swords were used before the barrier breaks → burst explosion animation, fixed **3-second** revive; otherwise **4 to 5 seconds** (5s at start, scaling to 4s at 3 min).
- **Tracking speed** scales from ×1.0 at match start up to **×1.67 at 3 minutes** of play.

*Sword trigger conditions:*

- Every barrier hit or **evaded hit** has a **25% independent chance** to queue a Sword.
- If the barrier is fully destroyed, a Sword is queued immediately.
- When Marchosias's body HP drops to **1%**, all queued Swords fire simultaneously (spread slightly apart). The count is displayed as Roman numerals below Marchosias at all times (dim dot when none are queued).

Each Marchosias can trigger a **maximum of 5 Swords per barrier cycle** , the counter resets each time the barrier revives. Two Roman numeral counters are displayed below Marchosias at all times: **green** shows the active sword queue, **gold (I→V)** shows how many cycle swords have been used , glows bright gold at V to signal that the next barrier break will use the 3-second revive. Each Marchosias has its own independent **0.5-second cooldown** between triggers. **Pressure Clock:** with no Sword queued for **8 seconds** (6 seconds below 50% HP, 4.5 seconds below 30%) it casts one on its own. These free Swords are not counted in the 5 per barrier cycle, so they never shorten the revive. Every barrier break also sends out a **shockwave**: a ship within **420px** is slowed **25% for 1 second**. Multiple queued Swords count down their 750ms windups in parallel and fire independently. **Swords cannot be interrupted** , even if Marchosias dies mid-windup, all pending Swords still fire from the death position.

*Sword sequence:*

1. A static orange warning beam extends from Marchosias to **your position at the moment of trigger** for **750ms**, with an 88px half-width matching the swept blade hitbox.
2. After **750ms**, a jade-spined, flame-orange sword (radius 88) launches along that exact line. It does not home.
3. Hits the player → all normal protective layers apply (Orb Sacrifice → Final Defense → Last Stand → lose a life).
4. Direct Sword damage is about 8% stronger; rain stays at 0.25 ATK per beat. Hits a Sentinel: deals **1.75 / 1.49 / 1.36 x the Sword's snapshotted ATK** to the first / second / third and later Sentinels.
5. In flight it cuts only ordinary player auto shots (`player_auto`) and ordinary Sentinel auto shots (`sentinel_auto`), using swept relative paths before their on-hit effects. It does not cut Skill A orbs or shards, charged shots, gold spears, Spirit/Photokrystos attacks, Blood Arrows, sigil projectiles or Yuusha attacks. Sword speed, damage and durability stay unchanged. Windups do not cut.
6. Mountainfall screens stop it, and Dau can reflect it before impact. Otherwise it pierces and persists until it exits the screen. Goliath's Joker copy keeps its own visuals and mechanics.

**Scorched Ground and Sword Rain**

- The first player or Sentinel contacted by a Sword creates one stationary **120px radius** zone for **2 seconds**, including death-launched Swords. Each Sword creates at most one zone. Zones outlive Marchosias, with at most **8** active, discarding the oldest.
- The first **600ms** are a circular danger warning. Rain strikes at **600 / 950 / 1300 / 1650ms**. Each zone consumes at most **one player hit attempt**, even if Mountainfall, Yuusha redirect, an orb or another protection blocks it. An unprotected rain hit costs **1 life**.
- First entry consumes that zone's single slow application: **25% for 750ms**. It combines with other movement slows by minimum multiplier, never addition. Existing CC immunity and Mountainfall block it.
- Each rain strike deals **0.25 x snapshotted Sword ATK** to a Sentinel in the circle through the ordinary skill damage and Mountainfall pipeline. Each Sentinel accepts at most one rain hit per **350ms**, shared across overlapping zones; four beats total **1.0 x ATK** before defenses.
- Rain and slow timers use simulation `deltaTime`, obeying the same pause, cutscene and time scaling as Swords. Starting, restarting or leaving a run, including debug exit, clears them.
- Continuous beams and lasers, effect zones and rings, melee attacks, summoned entities (including spirits, Spinners and Serpents), and Skill A defensive or orbiting orbs remain intact. Launched offensive Skill A orbs can be cut. Tesla bolts, golden needles and thrown blades are discrete shots and can be cut.
- Effects share jade cores, orange cutting edges and fang/wing plates. Cached canvases cover blades, barrier plates, minion wards and scorched ground. Low graphics and reduced motion omit decorative trails and sparks; danger geometry stays visible.

**Normal Attack**

Every second, fires **2 bullets** simultaneously at the nearest player or Sentinel. Each bullet's HP equals ⌈1.25% of Marchosias's current HP⌉.

**Assimilation , Death Passive**

At 0 HP, explodes and spawns **3 Minion Robots**, each inheriting **25 to 35%** of Marchosias's Max HP at random, then boosted by a further **+30%**. If the Arc Barrier still stood at the moment of death, a **4th minion** with **25%** of Marchosias's Max HP joins them. Each minion has **75% innate Damage Reduction**, and no single hit can exceed **50% of its max Max HP**. Every minion also carries a **ward**, a small barrier worth **20% of the barrier Marchosias had**, drawn as a small arc facing the ship. It works as a shield on the minion, which the ordinary shield cap holds to 50% of the minion's HP. The minions **spread over the hosts in range**, the host with the fewest minions first, instead of piling onto one.

Each minion scans within **170px** for a valid host (excluding other Marchosias):

**Host found → Parasite Mode:** Attaches as a **Parasite Shield** (up to 15% of the host's Max HP, and its ward adds up to 5% more) , absorbs damage before all other shields, including Raphael shields. Completely buff-immune: no heals, no regeneration, no DR bonuses can affect it. A green rotating ring marks infected hosts.

**No host nearby → Hunt Mode:** Charges the player at **+55% speed**, and runs faster the less HP it has left (**+75% of the HP fraction it has lost, at most +50%**), firing bullets and dealing contact damage. During hunt mode the minion rescans every 500ms , if a valid host enters range, it attaches immediately. Minions flash a glowing ring to signal their presence in the bullet chaos.

---

### Egregor (Elite)

**Available after:** Wave 2 | **Spawn rate:** 3.5% → 12% | **Cap:** 1 on screen | **Score on kill:** Max HP × k points | **Speed:** 0.8 u/s

HP: **2,530–5,980**. No single hit takes more than **15% of its Max HP** (its own Vessel backlash excepted). Permanent **40% Damage Reduction** on its body at all times. **Permanent CC Immunity** — immune to all crowd control including Tesla slow, Dimensional Rift slow, Orb Sacrifice slow, and Death Star pull. A massive psychic entity with 10 waving tentacles, an organic pulsing body, and 4 eyes that track the player at all times. Descends toward the player, then holds position in the upper screen while cycling between Null Slash and Psychic Tempest.

**Passive: Collective Mind** — Egregor has **10 independent tentacles**, each with their own HP pool equal to **78% of Egregor's current MaxHP**. Every non-true-damage, non-piercing hit triggers a tentacle interception roll: the **deflect chance scales with alive tentacles** (alive/10 × 60% — 60% at full strength, declining as tentacles are destroyed); on a miss, the hit is absorbed by one tentacle at **35% × 75% DR** (net ~26% of the original hit). **When a tentacle dies:** Egregor's body **heals 4% MaxHP**, **MaxHP increases by 20% of that tentacle's HP**, and the body gains **+3% DR** per lost tentacle (max +15%). Once **4 or more tentacles are lost**, normal attacks (and all non-piercing, non-true sources) also **bleed through to the body** after tentacle interception at **12% of their damage**, hard-capped at **12% MaxHP** per hit. When all 10 tentacles are dead, normal attacks deal **50% damage, capped at 20% MaxHP**. Egregor's body can also be damaged by **true damage** (capped at **15% MaxHP** per hit) or **piercing attacks** (tentacle takes 26% of hit, body takes **30% of original damage**, capped at **20% MaxHP**). Egregor cannot coexist with Veilshroud on the field.

**Passive: Mind Link** — Each time a non-Egregor enemy dies within **600px**, Egregor gains a **Rage Stack** (max 5 active at once, each lasting 8 seconds). A pulsing red dashed ring marks the 600px range. Per stack gained: **+18% movement speed**, **+15% Max HP**, **heals 12% of the new MaxHP**, all alive tentacles are **healed 10% of their max HP**, and the tentacles gain **+5% DR** (stacks additively, max +25% at 5 stacks). Gaining a Rage Stack immediately triggers a Psychic Tempest cast (if not already casting). Rage stacks are shown as red stars around Egregor's body. Null Slash charges visibly: the sector fills out to an advancing bright front under an aim line, with comet streaks and eight pointed stars; the swing carries beads of light along the tentacle, a white and violet blade trails it, and the landing bursts into an eight pointed star with spreading cracks.

**Skill: Psychic Tempest** (CD 4s, 15% faster with any rage) — Selects up to **3 random targets** from the player and active Sentinels. Target positions are **locked at the moment of cast** — the bolts do not track movement. A giant tentacle plants and portals open over every target, each marked by a red danger zone with a closing ring. After a **1.2-second telegraph** (15% faster with rage), all selected targets are struck simultaneously by psychic lightning from Egregor's original position. The strike hits within **100px radius**: costs **1 player life** (protections apply) or deals **1.4 times Egregor's ATK** to a Sentinel as normal damage, scaled by its enrage (it rises as Egregor loses HP), and each Sentinel is hit at most once per cast. If Egregor dies during the telegraph phase, the bolts still fire.

**Skill: Null Slash** (CD 3.5s between strikes) — Egregor locks onto the player and begins a windup of **1–3 seconds** (base 3s no rage / 2.5s with any rage, reduced by 0.35s per stack, minimum 1s). During the windup Egregor continues moving forward, tracks the player live, and gains **+25% DR**. At release, the target position is locked and a giant tentacle arc sweeps a **180° semicircle** toward that point. Anything inside the arc is hit: **Player** — movement slowed **50% for 1.5s** (visible purple ring + falling particles), and with **more than 3 Mind Link stacks** the slash also costs **1 life** after every protection has had its say (Yog-Sothoth dodges it entirely). **Sentinels** — **2.0 / 2.3 / 2.6 times Egregor's ATK** as true damage when **one / two / three or more** Sentinels are inside the arc, scaled by its enrage (it rises as Egregor loses HP). After the sweep, a **Dimension Break** zone (glowing purple arc) lingers on the slash path for **1 second** — moving through it slows the player an additional **20%**. The torn space itself stays visible for 1.8s and closes from both ends.

**Passive: Boon and Bane** — Throughout the entire Null Slash windup (charging phase), every body hit Egregor receives grants it a **Barrier equal to 75% of that damage**. This barrier accumulates and absorbs subsequent non-true-damage hits before they reach Egregor's body HP. True damage pierces the Boon and Bane barrier. The total barrier accumulated is tracked throughout the full windup. **Immediately when the Null Slash fires**, Egregor deals **self-inflicted true damage equal to 50% of the total accumulated barrier**, bypassing its own Damage Reduction and per-hit caps, hard-capped at **40% of its Max HP**. This is a pure self-damage that cannot be influenced by the player. The barrier and accumulation counter reset to zero after each Null Slash cycle.

---

### Dargruel (Dominator)

**Available after:** Wave 3 | **Spawn rate:** 4% → 13% | **Cap:** 1 on screen | **Score on kill:** Max HP × k points | **Speed:** ~1.6 u/s

HP: **6,200–16,000**. DR is fully dynamic — see Passive below. **Permanent CC Immunity** — immune to all crowd control including Tesla slow, Dimensional Rift slow, Orb Sacrifice slow, and Death Star pull.

**Demon Gift** — Triggers when HP crosses **90%, 70%, 50%, 30%, and 1%**:

- Heals all other enemies for **28% of Dargruel's Max HP**. Enemies with Soul Reaver receive only 75% of this heal. Overflow converts to a shield at 30% efficiency. Cannot heal enemies at 0 HP. Affected enemies emit a **purple flame aura** for 4 seconds.
- All units gain **+20% Damage Reduction for 4 seconds**, stacking up to 2 times (max **+40%**).
- Dargruel gains **+3 Iron Body hits** per trigger.

**Passive: Inevitable** — Dargruel's innate damage mitigation:

- When any single hit would exceed **25% of Dargruel's Max HP** (after DR), activates a **3.5-second protection window**: all damage is capped at **11% of Max HP per hit**. The protection has a **2-second cooldown** before it can activate again.
- For every **6% of Max HP lost**, Dargruel gains **+5% evasion** (capped at **+30%** from this mechanic).

**Passive: Maître Suprême** — Dargruel's Damage Reduction scales dynamically with Sentinels:

- **45% base DR** at all times.
- **+1% DR per active Sentinel** on screen. Capped at **55% total DR**.
- Below **60% of its Max HP** it gains **+0.75% DR for every 1% of HP lost under that line**, up to **+30%**.
- **+5% normal attack speed per active Sentinel**, capped at **+20%**.

**Skill: Abyssal Chains (Xiềng xích hắc ám)** — Every **2.1 seconds**, fires **4 dark chains** (−10% speed vs prior) in a fan aimed at the player. Chains are **piercing** — immune to all player and ally attacks: bullets, Skill A orbs, Skill F sweep, Death Star, Yog-Sothoth Domain, spirit blade arcs, spirit finale, Overload Laser, and Tesla DoT. Chains cannot be targeted by Skill A or Sentinel AI.

- **Normal chain — Hit player** → **Root & Silence for 1 second** (no life loss). The chain is **not consumed** by the player hit — it continues and can also hit a Sentinel simultaneously. Re-applies silence even if already silenced.
- **Normal chain — Hit Sentinel** → **true damage equal to 15% of that Sentinel's Max HP**, chain consumed on contact.
- **Darkened chain** — each volley has an **18% base chance** for one random chain to be darkened (black-red visuals). Chance increases **+2% per clean volley** without a darkened chain, resetting to 18% when one fires. Darkened chain — **Hit player**: costs **1 life** (no root/silence). **Hit Sentinel**: **20% Max HP true damage**.
- **On death at HP = 1**: immediately fires one extra volley of 4 chains.

**Maou Haki** — Triggers once at **50% HP**:

- Fires a screen-wide purple shockwave that instantly destroys all player and ally projectiles. The anti-bullet zone lingers for **0.5 seconds** after the sweep completes.
- Any Sentinel hit loses **38% of its Max HP**.

---

### Leviathan (Dominator)

**Available after:** Wave 3 | **Spawn rate:** 2% → 6% | **Cap:** 1 on screen | **Respawn cooldown:** 8s after kill | **Score on kill:** Max HP × k points | **Speed:** ~1.5 u/s

HP: **8,820–15,435**. A massive armored entity with 9 segmented wing-plates surrounding a black-hole core with a living eye that tracks the player at all times.

**Passive: Inevitable** — Leviathan's core resilience mechanics:

- **55% base Damage Reduction** and **150 flat DR** at all times (active once the All for One shield breaks). For **1 second** right after that shield breaks, its DR is at least **90%**.
- When any single hit would exceed **20% of Leviathan's Max HP** (after DR), activates a **3-second protection window**: all damage is capped at **10% of Max HP per hit**. The protection has a **2-second cooldown** after the window ends before it can activate again.
- The instant Leviathan's HP first crosses **50%**, this protection window activates immediately and unconditionally — regardless of the triggering hit's size or the normal cooldown. This can only happen once per Leviathan.
- Leviathan's own bullets destroy **player auto bullets**, **Sentinel bullets**, and **both Remembrance Spirit and Phōtokrystos bullets** on contact — even ones that would normally pierce straight through. No other friendly projectile types are affected.

**Passive: Bulwark Barrier**

Every **1 second**, if its shield has not yet reached the cap, Leviathan gains a shield layer worth **0.5% of Max HP × the number of enemies currently on screen** (each layer individually capped at **15% of Max HP**), up to **2 layers stacked** (~30% of Max HP total). Once the shield is fully depleted, the layer count resets and it builds back up from scratch.

The instant the **All for One** shield breaks, Leviathan additionally gains a one-time barrier worth **50% of Max HP** and **90% Damage Reduction for 1 second** — a grace period covering the vulnerable transition out of Iron Body.

**Passive: Herd Leader (Thủ Lĩnh Bầy Đàn)**

When Leviathan appears, every enemy on screen instantly receives the **Envy** mark — visible as a red pulsing ring. Envy is re-applied every **2.5 seconds** to catch enemies that spawn after Leviathan. Envy is permanent on each target and cannot be removed:

- **+25% Damage Reduction** (stacks with all other DR, hard-capped at 99%).
- **+25% effectiveness from all healing sources**.
- **+1% Max HP regeneration per second** (continuous, cannot exceed Max HP).

**Passive: All for One**

Leviathan spawns with a secret **kill quota Y** (10–20). Until that many enemies are killed, Leviathan is encased in an **Iron Body shield** — every damage source deals absolutely zero damage. Not reduced — zero. The shield is displayed as a glowing sphere; the wing-plates fold inward while it is active.

When Leviathan spawns (including via Coronation), the game immediately checks if enough killable enemies exist to satisfy the quota. If not, it spawns the missing number of Apostles at once, so the shield can always be broken.

Every attack that lands on the shield counts as a **hit** (capped at 250). Displayed as `X/Y kills` and `N/250 hits` below Leviathan. While shielded, Leviathan has **CC Immunity** — immune to Death Star pull and Tesla slow.

When the quota is reached, Leviathan charges a **Perseverance sweep** (red warning + full 360° laser), then the shield shatters and combat begins.

**Passive: Last Rites**

When Leviathan's HP reaches **1** — by any source, including Death Star and Skill F — Last Rites triggers. Each of its 9 wing-plates rotates to aim at a specific target (sentinels and the player) over **1 second**, projecting a warning beam as it turns — a power-surge band now travels along each wing toward the tip as it charges, with crackling sparks once nearly ready. All 9 lasers then fire simultaneously (layered void-purple/red/white-hot beams with a shockwave ring at the origin), reaching the edge of the screen and remaining active for **0.9 seconds**. These lasers are independent objects that persist even after Leviathan is removed. Only a player caught by the shot itself (the first 150ms after it fires) loses a life, and only 1 for the whole volley. Touching a beam afterwards slows the player **30%**, cuts their ATK by **20%** and silences them for **1 second**, refreshed while they stay on it and never stacking.

- Hitting the player costs **1 life** (subject to normal protection layers).
- Hitting a Sentinel deals **true damage**: **3% of that Sentinel's Max HP × (AFO shield hits ÷ 2) per laser**, capped at **55% of Max HP** (the cap is reached at 37 shield hits).

**Normal Attack**

Active only once the All for One shield has broken. Every **0.75 seconds**, fires 3 bullets in a slight spread at the nearest player or Sentinel. Each bullet's HP equals **2% of Leviathan's Max HP**.

**Skill: Perseverance**

Leviathan's only active attack. It fires automatically after the **All for One** shield breaks (as a combat opener) and again whenever triggered by other mechanics.

1. A full red warning ring appears around Leviathan for **1 second**.
2. A **360° laser** sweeps the entire screen, starting from a fixed angle and completing a full rotation. The sweep lasts approximately **1.5 seconds**.
3. The laser deals true damage to everything it crosses: hitting the player costs **1 life** (subject to normal protection layers); hitting a Sentinel deals **5% of that Sentinel's Max HP × AFO shield hits per tick**, capped at **50% of Max HP** (the cap is reached at 10 shield hits). It also burns the ordinary shots in its path.
4. The sweep cannot be blocked, deflected, or avoided by Yog-Sothoth Domain.

---

### Goliath (Digiform)

**Availability:** every wave that's a multiple of 5 (5, 10, 15, 20...), once per such wave. A testbed boss for the future Administrator class. | **Cap:** 1 on screen | **Speed:** 0 (does not move under normal physics; positions itself)

Goliath exists in three phases: **Alpha** (a dormant, invulnerable seed that feeds on the rest of the wave), **Transition** (a 4-stage transform sequence), and **True Form** (the actual boss fight).

**Phase: Alpha**

Spawns near the top of the screen at **1 HP**, absolutely invulnerable and fully untargetable — no exception of any kind applies during this phase.

- **Circuit Link:** the instant it spawns (and continuously afterward, to catch anything spawned later), Goliath links to every other enemy currently on screen. Any hit that would land on a linked enemy is capped at **80% of that enemy's own Max HP**, with the difference redirected into Goliath's **Damage Pull** ledger instead of being lost — this is what determines True Form's eventual Max HP.
- **Corrupted Genesis:** when a linked Abnormal-tier-or-higher enemy dies, a colored gem (matching one of 7 possible enemy types) drops at the death location and flies in a curved arc into one of Alpha's 3 open sockets — landing triggers a slight shockwave shake on Alpha's body. Filling all 3 sockets with 3 *distinct* gem colors begins Transition. Any gem that arrives too late for an open socket (a duplicate color, or one still in flight the instant the 3rd distinct socket fills) isn't wasted: once True Form finishes forming, it's redirected to the nearest living enemy as a one-time shield worth 20% of that enemy's own Max HP.
- **Feeding Ground (passive):** the instant Goliath spawns, `ceil(current enemy count / 3)` of the wave's current enemies are consumed outright (with a death-burst effect), and every enemy that survives the culling gains **+15% Max HP**.

**Transition**

A 4-stage, ~4-second transform sequence: meteors converge on Alpha from all directions and fuse into a molten mass (Summon), the mass swells and bubbles as everything melds together (Fusion), it cools and crystallizes into the True Form body with the 3 absorbed gems igniting in sequence (Crystallize), then both arms extend and settle into place with a final shockwave ring (Settle). Goliath remains invulnerable and untargetable throughout.

On completion, True Form's Max HP is set to `(65000 + min(damagePull, 320000)) × (1 + 0.25 × gemPoints) × Walpurgis's Max HP multiplier × 2.00`.

**Passive: Inevitable**

- **4-second absolute Iron Body** immediately upon successfully transforming into True Form — no exceptions, not even piercing or true damage.
- **70% base Damage Reduction** at all times (decayed further by Waning Might, see below).
- **Permanent CC Immunity** and **0.75% of its True-Form-entry Max HP ("Hentry") regeneration per second**, drawn from a shared repeatable heal budget rather than an unbounded tick.
- When any single hit would exceed **8% of Max HP** (after DR), activates a **2-second protection window**: all further damage during the window is capped at **2.5% of Max HP per hit** (0.5-second cooldown after the window ends).
- Regular %Max HP-scaling damage — including the player's and sentinels' basic auto-fire — is hard-capped at **1.21% of Max HP per hit** (still subject to DR), **+0.25% per stack** of any debuff currently on Goliath — Vulnerability stacks, Soul Reaver, any active slow (including Astral Amphora slow and Polarity Mark), Venom stacks, Yog-Sothoth's mark, standing inside a Dimensional Rift, Leo's Burn stacks, or standing in a Tesla Coil's aura — capped at **2.6% of Max HP total**. **Piercing, true damage, and DoT hits are not unbounded either** — they get their own separate, higher per-hit cap: **3% of Max HP** (still subject to DR), **+0.25% per debuff stack**, capped at **5% of Max HP total**. This second cap is what governs Tesla/Leo/Aquarius/Soul-Reaver-style DoT ticks specifically, the most continuous of the sustained damage sources. Since Goliath is otherwise CC-immune, these debuff-stack bonuses are effectively the only way sigils can meaningfully punish it beyond raw damage. Neither cap affects Skill F, Skill D, or the Phōtokrystos finale laser, which have their own Warding Palm rule below.
- **Shield Burst:** tracks *actual HP+shield loss* (not raw incoming damage — true damage that bypasses shield only counts its HP portion) within a rolling 1-second window. The instant that total exceeds **12% of Hentry**, Goliath gains a new **Shield** worth **20% of the damage accumulated in that window, capped at 8% of Hentry**, then immediately consumes up to **10% of Hentry** worth of its *current* Shield and converts **50%** of whatever was consumed into a heal. **3-second cooldown** between triggers; the damage window resets the instant it fires.
- **HP Loss Ceiling:** every source that takes real HP off True Form, Warding Palm and Back to Motherland included, passes through one shared ceiling of **13% of Hentry per rolling 4 seconds**. The bucket starts full and refills evenly, so a burst can still land but a second one has to wait. Shield is not counted, only HP actually lost. Without it, the Phōtokrystos laser, Skill F, Skill D and Back to Motherland skipped every DR layer and cap and could delete Goliath in moments once Unbroken Will was spent.

**Skill pacing**

Goliath uses one skill at a time. When a skill ends, the next one waits **0.5 seconds** before it can start, and while Absolute Verdict is channeling no other skill can start at all. Skills that come off cooldown during that wait take turns in the order they became ready, so the 2-second Fracture Step cannot crowd out the longer Joker skills. This covers Fracture Step, Corrupted Meteor and every Joker copy. Absolute Verdict runs on its own cooldown, and Kanade's Endless Echo keeps its own rules.

**Passive: Fracture Step**

Teleports away whenever a threat (player ship or a player bullet) closes within **100px**, or automatically every **2 seconds** regardless (2-second cooldown on the teleport action itself). Each teleport grants **+1 layer of Iron Body**, absorbing the next **4 hits** completely. The teleport itself is a deliberately slow, telegraphed transition — not an instant blink: a magic-circle portal closes over the old position (~400ms), then opens at the new position (~400ms), with the body fading out and back in to match.

For **1 second** after arriving, Goliath gains **+30% damage dealt**, **+10% flight speed**, and **+10% effectiveness on all heal/shield it receives** (stacks with Thaelis's own +20%, if copied; the combined heal/shield effectiveness bonus is capped at +40%).

**Passive: Unbroken Will**

Triggers exactly **once** per Goliath: the first hit that would otherwise kill it is negated entirely instead. Goliath becomes fully invulnerable for **4 seconds** (the same absolute Iron Body rule as the post-transform window — no exceptions), is revived to a **full 100% of its Max HP**, and immediately gains a Barrier layer worth **15% of its entry Max HP (Hentry)**. For the following **6 seconds**, starting the instant the 4-second invulnerability ends (not overlapping it): **+15% effectiveness on all heal/shield it receives** (stacks with everything else), **+12% of Hentry as Max HP** (granted as real, usable HP, reverted automatically when the window ends), and **+15% flight speed** — the body visibly flickers for the duration as a tell. On top of that, once Unbroken Will has triggered, Goliath permanently keeps an extra **+12% Damage Reduction**, **+550 flat DR**, and **+10% evade** for the rest of the fight — the second phase is meant to be a genuine full second fight, not a weakened continuation. The instant the 4-second invulnerability ends, Goliath releases an orange shockwave identical in mechanics to Maou Haki (same speed, radius, and screen-wide bullet-clearing behavior) — but this wave costs the player **no lives** and deals **50% of each Sentinel's own Max HP as true damage** to every Sentinel it reaches, never shaved by the Vanguard AoE dampening; it's a release of the pent-up invulnerability, telegraphed by a brief casting flash on Goliath's body.

**Passive: Absolute Verdict**

A self-cast channeled attack, not a reaction. Every time it comes off cooldown: both arms clasp together at Goliath's eye for a **2.6-second channel**, tracking the player's live position — but only until **0.5 seconds before it fires**, at which point the aim locks and no longer follows. On completion, a piercing orb launches from the eye along the locked direction: **35% of Max HP as true damage** to a Sentinel it hits, or **-5 lives** to the player. Hitting the player also **silences them for 1.25 seconds** (see Root & Silence below — no root here, silence only). 8-second cooldown after firing.

**Skill: Corrupted Meteor**

CD **4s**. Goliath raises a hand and pulls up to **3 random living Apostles** at once (fewer if fewer are available) into a compressed meteor core over **0.8 seconds**, consuming each one as fuel, then throws **more meteors than Apostles consumed**: 1 Apostle → 3 meteors, 2 → 4, 3 → 5 (the maximum), all in a fan spread — any extra meteors beyond the Apostles actually consumed are "empty" (no fuel, same as the zero-Apostle case). If no Apostle is available to pull, it still throws exactly **1** empty meteor (never a no-op). Hitting the player costs **1 life** and **silences them for 0.75 seconds** (no root) per meteor; hitting a Sentinel explodes for **25% of that Sentinel's own Max HP** as splash damage to nearby Sentinels.

**Skill: Endless Echo**

CD **11s** after each cast, the first one **8 seconds** into True Form. Kanade reaches into the fight. Goliath records the player's flight every 100ms and keeps the last **1.5 seconds** of it. Kanade opens her reality gate (the same one from the boss-wave cutscene) by the screen edge on the side away from Goliath, placed once when the cast begins so it never follows him, raises her casting arm and gathers light in her palm for **1.4 seconds** while two ghosts of the player's ship take shape. While she casts, Goliath keeps flying at full speed and can still Fracture Step, staying in his own half of the screen so he never lands on her gate. Tempered Resolve still applies.

On release the ghosts fly from her palm to the start of the recorded path. Ghost 1 replays it at once, ghost 2 waits there **1.2 seconds**. Each ghost replays at **0.6x** speed and lives exactly **2.5 seconds**, and a teleport in the recorded path is replayed as a jump. Touching a ghost costs **1 life** and **silences the player for 0.75 seconds** (hit radius 26px). Ghosts do not hurt Sentinels and vanish if Goliath dies. The path is drawn as a violet trail with arrows, every running ghost carries a red lethal ring, and a waiting ghost carries a ring that fills until its turn, so the skill is always dodgeable. Kanade then lowers her arm, fades, and the gate closes. The dev console has a GOLIATH: ENDLESS ECHO section to spawn and cast it on demand.

Skill F, the boomerangs and blade arcs it launches, and Great Sage's stolen gem attacks can cut these ghosts while they fly out, wait or replay, with no kill reward. Uriel's Protection barrier blocks the cut, and once both ghosts of a cast are cut the trail fades out. Endless Echo and Joker are Goliath's UNIQUE SKILLs and keep running while Leo has him petrified.

**Passive: Warding Palm**

Incoming hits specifically from **Skill F**, **Skill D**'s center pull-kill (the Death Star's Mark & Annihilate beams and its spaceships' damage are unaffected — only the center-contact hit itself), or the **Phōtokrystos finale laser** are simply too powerful to ever be fully negated. Each hit has a **35% chance** to be deflected, taking only **10% of Max HP**; the other **65% of the time** it lands for **22% of Max HP**. This is per hit, with no lifetime cap. This rule, like every other Goliath-specific rule, takes priority over any sigil that would otherwise bypass Iron Body or trigger an unconditional instakill (e.g. Death Mark's ≤5%-HP lightning instakill, or its Skill F Iron-Body-piercing effect) — Goliath cannot die to those regardless of sigil. Landing a Skill F hit against Goliath through Warding Palm also refunds **1.5 seconds** off Skill F's own cooldown, whether the hit was deflected or not (otherwise the fight is little more than waiting out Skill F's full cooldown 3+ times in a row). Whatever HP these hits take still goes through the HP Loss Ceiling above, so a 22% hit lands as at most what the ceiling has left.

Separately, **all damage from Phōtokrystos itself** (its homing bullets and its boomerang) is reduced **40%** against Goliath — applied before Damage Reduction and before Inevitable's per-hit cap, so it reduces both the capped normal-type hits and the uncapped true-damage boomerang alike.

**Passive: Threshold Ward**

Starts True Form at **40% evade**, decaying linearly down to **33%** over the first **15 seconds**, then holding there for the rest of the fight — evade applies against everything except Skill F, Skill D's center pull-kill, and the Phōtokrystos finale laser, which bypass it entirely via Warding Palm's own return path above.

On top of the base evade, crossing each of the **75%, 50%, and 25%** HP milestones (downward) does two things at once: a **one-time** (never re-triggers) **15% of Hentry** shield grant, and a **+10% evade bump for 3.5 seconds** that, unlike the shield, can retrigger any number of times over the fight (healing back above a milestone and dropping through it again re-fires it), though it never stacks past a single +10% layer no matter how many milestones are crossed at once.

**Passive: Unified Front**

Every 1 second, recounts every living player-side unit on the map right now (the player always counts as 1, plus every real Sentinel, plus the Remembrance Spirit if summoned — Yuusha Party squad members deliberately don't count, since their attacks already eat the heavier of the two flat DR brackets in this section) and refreshes 3 defensive stats off that count (N), rather than compounding tick over tick:

- **Flat DR:** `200 + 340 × (1 + 5% × min(N, 12))` (the 200 is Goliath's own standing flat DR and stays outside the ally-count multiplier) — subtracted after the % DR above, same shared flat DR pool Tempered Resolve (below) and Walpurgis add into.
- **Healing/shield effectiveness:** `+2% per ally, capped at +20%` — stacks with every other heal/shield bonus Goliath has.
- **Shield top-up:** every second, grants a Shield worth `0.25% of Hentry × min(N, 8)`, drawn from the shared shield budget.

**Passive: Sentinel Breaker**

Every Goliath attack that lands on a Sentinel deals **20% more** damage, on top of everything else that scales it.

**Passive: Second Phase**

Once Unbroken Will has spent itself and its 4-second invulnerability is over, Goliath burns for the rest of the fight: a flame corona and a crimson rune ring turn around his body, embers rise off him, and his halo runs red. It is purely a tell for the permanent bonuses Unbroken Will already grants.

**Passive: Weaken on Hit**

Any Goliath damage that actually lands on the player — body attacks, Absolute Verdict, Corrupted Meteor, any Joker copy — cuts their ATK by **30% for 1.5 seconds**. Getting hit again while it's still active just refreshes the window; it never stacks deeper or lasts longer than 1.5 seconds from the most recent hit.

**Passive: Waning Might**

Every **60 seconds** spent in True Form, Goliath grows weaker across 3 axes at once — base Damage Reduction, its own heal/shield effectiveness, and the damage its own attacks deal — each multiplied down (not subtracted, so none of them can go negative) rather than capped, ensuring a fight that drags on long enough always winds down instead of grinding forever at full strength. The first 2 stacks decay at a plain per-stack rate; every stack past that squares the rate instead, so a fight still going by the 3rd stack (180+ seconds in True Form) falls apart noticeably faster than the first two stacks alone would suggest. Goliath starts at 0 stacks and only begins decaying after the first 60-second mark.

**Passive: Casting Restriction / Tempered Resolve**

While channeling any skill — its own Absolute Verdict, or any Joker-copied ability below — Goliath is **35% slower**, cannot use Fracture Step, and gains **+12% Damage Reduction** plus a separate **+600 flat DR** (Tempered Resolve, on top of Unified Front's own flat DR below) for the duration. Separately, a **Cast-end recovery** triggers the instant a cast actually ends (not when it begins): a heal worth **4% of Hentry**, drawn from the shared heal budget, on its own **4-second cooldown** shared across every cast.

**Skill: Joker System**

True Form gains working, independently-cooldown copies of exactly the **3 abilities** tied to the 3 gems it absorbed during Alpha (out of 7 possible). Each copy is rebalanced to fit a boss and re-telegraphed against its own timing/size — not a flat, one-size-fits-all approximation. Every copy below that actually lands on the player also **silences them for 0.75 seconds** (no root), same rule as Absolute Verdict and Corrupted Meteor above:

- **Veilshroud — Phantom + Lightning:** randomly (~50% chance per 450ms once off cooldown) enters a 3s Phantom (+99% DR). On exit, locks 3 points (the player plus 2 Sentinels, or random on-screen positions filling in for any Sentinel the fight doesn't have), telegraphs for 1.5s, then strikes each: the player takes a `playerTakesHit()` hit (dodgeable if it's moved out of the marked spot), Sentinels take **5% Max HP true damage**.
- **Thaelis — Tenacity:** `max(10%, 25% − 0.15% × %HP lost)` DR — starts at 25% DR at full HP and decays down to a 10% floor as Goliath takes damage, the opposite direction of the real Thaelis's own Tenacity (which gains DR as it loses HP). On top of that, +20% effectiveness on **every** heal/shield Goliath receives from any source (stacks additively with everything else — Inevitable regen, Unified Front, Fracture Step, Unbroken Will), and every **5% of Max HP** lost (a fresh 5%-bracket, never re-triggers the same bracket twice) heals **0.75% of Hentry** (lifetime cap 15% of Hentry from this source) and grants **0.5% of Hentry** as shield (lifetime cap 10% of Hentry).
- **Raphael — Lumen Nova:** every 4s, marks 3 fixed targeting lines (chosen once, not re-tracked) toward the player plus 2 Sentinels, or random on-screen positions filling in for any Sentinel the fight doesn't have, telegraphs 1s, then fires along each line. Player hit → `playerTakesHit()`. Sentinel hit → **25% Max HP true damage**.
- **Marchosias — Sword & Barrier (full port):** a separate **8000 HP barrier** (fixed value, not scaled to Goliath's own Max HP) absorbs incoming hits before they reach the body — 60% DR on the barrier itself, no single hit exceeding 35% of the barrier's *current* HP, 10% flat evade per hit (also on a miss), piercing hits get +15% extra barrier damage but pass through to the body at −30%, true damage bypasses the barrier entirely. Every hit landed on the barrier repairs it 3% of the actual barrier loss (capped at 160 per rolling second) and steals 5% of that loss as a heal for Goliath's body (rate-capped at 0.5% of Hentry per second, drawn from the shared heal budget; overflow above Max HP → 25% converted to shield, drawn from the shield budget), and has a **25% chance** (10% on an evaded hit) to queue a Sword strike — up to **10** per barrier cycle, 650ms between triggers, each trigger throwing 3 swords (1000ms windup each) at the player plus 2 more locked points (Sentinels, or random on-screen positions filling in for any Sentinel the fight doesn't have): costs the player 1 life per sword that hits, and Sentinels caught in a sword's path (it pierces through, not destroyed on a Sentinel hit) take **27% / 23% / 21% Max HP** for the 1st / 2nd / 3rd-and-later Sentinel it hits — the same formula the real Marchosias's blades use. Reaching the 10th sword self-detonates the barrier immediately, same as running it down to 0 HP. When the barrier breaks: +5-hit Iron Body, a heal worth 5% of Hentry (heal budget), a shield worth 5% of Hentry (shield budget), and +10% DR until the barrier revives. Revive takes a fixed 3s if all 10 swords fired before the break, otherwise 4–5s (scaling faster later in the match). Note: unlike the real Marchosias, Goliath's barrier has no facing direction — it absorbs from every angle, since most damage sources reaching it carry no positional data to check against.
- **Egregor — Null Slash (not Psychic Tempest):** a 3s windup tracking the player continuously, locking angle and target at release. At the 460ms mark of the strike, sweeps a 180° arc: the player is slowed 50% for 1.5s (no life lost, dodgeable through Yog-Sothoth Domain), and every Sentinel caught in the arc takes true damage scaled by how many were hit at once (30% / 35% / 40% of their Max HP for 1 / 2 / 3+ hit). At 720ms, opens a Dimension Break zone (the same shared world-object system the real Egregor uses). 3.5s cooldown after. Visually, this is **not** Egregor's real tentacle — the arm itself stretches out into a long orange plasma/slime tendril (matching Goliath's own material) that sweeps through the arc, rather than a dark octopus tentacle or a bare fist.
- **Dargruel — Maou Haki:** every 8s, a screen-wide shockwave clears player projectiles in range and slows the player 30% for 2s if within range.
- **Leviathan — Perseverance:** 1.5s warning, then a 360° sweep over 1.8s. The player takes one `playerTakesHit()` hit per full rotation if caught in the beam. Every Sentinel caught in the beam also takes true damage each rotation, using the real formula (`min(50% Max HP, 5% Max HP × stacks)`) with a fixed 150 stacks in place of Leviathan's own AFO-shield-hit counter — since that always exceeds the real formula's 10-stack saturation point, this Sentinel tick always lands at the full 50% Max HP cap, matching a Leviathan whose AFO shield broke long ago.

**Movement**

True Form drifts slowly and continuously across most of the screen (biased toward the upper area, staying away from the bottom edge) rather than holding a fixed position — it only ever holds still during Fracture Step's portal transition or while Veilshroud's Phantom (if copied) is active. It always renders above the Sigil HUD so it is never visually obscured while flying near the top of the screen.

---

## Enemy Class System

Enemies are divided into six tiers of power.

| Class | Examples |
|---|---|
| **Normal** | Apostles |
| **Abnormal** | Thaelis, Veilshroud, Uriel |
| **Elite** | Marchosias, Heavenly Raphael, Egregor, Ammit |
| **Dominator** | Dargruel, Leviathan |
| **Digiform** (testbed) | Goliath |
| **Administrator** | Kanade of the Endless Nights |

The wave spawner does not follow these labels exactly. Its Abnormal pool is Marchosias, Veilshroud and Uriel, its Elite pool is Thaelis, Heavenly Raphael, Egregor and Ammit, and its Dominator pool is Dargruel and Leviathan. Evade follows the labels in this table.

**Cap (individual, on-screen simultaneously):** Marchosias 2 · Veilshroud 2 · Thaelis 3 · Raphael 2 · Egregor 1 · Dargruel 2 · Leviathan 1 · Goliath 1 (spawns once on every wave 5/10/15/20...). A single wave can have more of a given type than its cap — new ones simply wait until a slot opens. There is no combined cap across tiers.

---

## Spawn System

Enemies spawn in **waves**. Each wave defines a roster per tier. Wave 1 has a nominal **15-second** timeline; waves 2-10 use **36 seconds**. Admission limits extend this timeline while enemies remain alive. Wave 11 onward spends a live budget with the same limits.

**Wave flow:**

- **Spawning phase:** Due entries wait for room. At most one roster or Leviathan reinforcement enters per **450ms** on PC/tablet or **550ms** on phones. Blocked higher tiers do not obstruct eligible Apostles. An overdue queue never releases a catch-up burst. Later waves include short lulls and have no cap-bypassing surges.
- **Clear condition:** The queue or budget must be empty and every living enemy body gone. On-screen survivors prevent the next wave from starting. After 45 seconds with an empty queue, a non-boss wave can retire a remainder only if every survivor is stranded offscreen. Boss waves always require a full clear.
- **Rest phase (5s after a normal clear):** A countdown announces the next wave. Waves 5 and 10 can open the Sigil picker instead.

**Wave templates (repeats from wave 9 onward):**

| Wave | Apostles | Abnormals | Elites | Dominators | Goliath |
|---|---|---|---|---|---|
| 1 | 32 | — | — | — | — |
| 2 | 38 | 6 | 4 | — | — |
| 3 | 40 | 7 | 6 | 2 | — |
| 4 | 44 | 8 | 7 | 3 | — |
| 5 | 48 | 9 | 8 | 4 | 1 |
| 6 | 52 | 11 | 9 | 5 | — |
| 7 | 56 | 12 | 10 | 6 | — |
| 8 | 60 | 13 | 11 | 7 | — |
| 9 | 64 | 14 | 12 | 8 | — |
| 10+ | +5/wave | +1/wave | +1/wave | +1/wave | 1 every 5th wave |

Wave-roster spawns apply HP multipliers before the +20 HP per extra wave growth: Apostle 2.0x, Abnormal 1.5x, Elite 1.4x, Dominator 1.3x. Marchosias Arc Barrier receives the same factor on current and maximum HP. A fallback Apostle uses the Apostle factor. Bosses, tutorial, Showdown and directly summoned enemies are not affected. Goliath Alpha and Administrator Blessing retain their separate HP effects.

Within each tier, enemies are chosen randomly: **Abnormals** (Marchosias, Veilshroud, Uriel), **Elites** (Thaelis, Raphael, Egregor, Ammit), **Dominators** (Dargruel, Leviathan). Uriel and Ammit do not enter Goliath waves. Species caps still apply. **Goliath** spawns exactly once on each wave divisible by 5; its Alpha cull still removes one third of the queued roster.

**Shared admission limits:**

| Limit | Regular waves | While Goliath is alive |
|---|---|---|
| Living bodies | 16 PC/tablet, 12 phone; wave 1 uses 14/10 | Same, including Goliath |
| Abnormal + Elite + Dominator | Wave 2: 3; waves 3-4: 4; waves 5-14: 5; wave 15+: 6 | 3 escorts |
| Elite + Dominator | Waves 2-8: 2; later: 3 | 2 escorts |
| Dominators | 1 through wave 11; later: 2 | 1 escort |
| Specialist arrival gap | 2s across higher tiers | 3s; 6s opening grace |
| Elite/Dominator arrival gap | 5.5s shared | 6s shared |
| Dominator arrival gap | 12s | 12s |

These limits gate new arrivals. Summoned guards/minions occupy body capacity and may temporarily push the count above the admission ceiling. Pending Coronations reserve their destination tier. New specialists also wait when **120 enemy bullets** are active (**80** on phones). Existing attacks and warning art continue normally.

**Leviathan quota support:** Missing killable targets enter as individual Apostles, at most one per **900ms**, sharing roster capacity and arrival spacing. The remaining need accounts for kills earned and live killable targets. Support stops once the quota is covered or the shield breaks, and can resume if targets disappear before satisfying it.

### Walpurgis (Huyết Dạ)

Every **5 waves**, all enemies permanently gain **1 stack** of Walpurgis (the buff never expires or resets; wave 5 = 1 stack, wave 10 = 2 stacks, and so on). Each stack grants, to **every enemy on the field, including ones already spawned**:

- **+20% Max HP**: pushed the hardest of the four on purpose, since this game's real death clock is lives lost to contact, not raw damage taken, so a longer time-to-kill matters far more than a harder-hitting enemy would. Stacks forever, no cap.
- **+5% Evade**, capped at **+40%** from Walpurgis alone (8 stacks' worth) so a very long run never makes enemies outright unhittable; every other stat here keeps stacking past that point.
- **+25 flat damage reduction**: a separate stat from the percentage-based DR above, subtracting a flat amount from each hit *after* percentage DR is applied, floored at 0 (never blocks a killing blow outright, only shaves a fixed amount off each hit). Stacks forever, no cap.
- **+5% effectiveness on all healing and shields the enemy receives**. Stacks forever, no cap.

Enemies already on screen when a new stack triggers are rescaled immediately, not just future spawns. A red glow aura appears around every enemy once at least 1 stack is active, growing more intense with each additional stack.

---

## Administrator Class

### Kanade of the Endless Nights

*— Undefined —*

An Administrator-class entity exists beyond reality and governs it as a system rather than living within it. She created the Endless Nights Protocol to endlessly replicate universes and timelines, preventing all forms of finality and turning existence into an infinite chain of rewritten outcomes. With absolute control over causality, she can duplicate, overwrite, and define reality itself, yet she remains a distant overseer driven by the fear of an irreversible end. However, the emergence of Irregulars, entities beyond her authority, introduces a flaw in her perfect system and threatens the endless continuity she maintains.

### Boss Waves

Every wave that is a multiple of 5 opens with Kanade rather than with Goliath simply appearing. Time stops dead, a reality gate tears open, and she comes through to decide what the fight is going to be: she summons Goliath Alpha herself, casts a Timeline Distortion on the encounter, and leaves before time restarts.

The cutscene is forced the first time a player ever reaches a boss wave. After that, **Skip Kanade Animation** appears in Settings under Gameplay. With it on the boss wave still rolls and applies its Distortion and still spawns Goliath, and the Distortion announces itself with its own banner in the cutscene's place.

### Timeline Distortion

One paired anomaly per boss fight, rolled when the wave starts. Each pair has one half in the player's favour and one half in the enemy's. It is active for that fight only, never cumulative, and fully removed when the fight ends. The next boss wave rolls its own, and it never rolls the same Distortion as the boss wave before it.

**Stack Overflow** (first pair): every hard-capped stacking mechanic on both sides loses its ceiling for the fight.

| Mechanic | Side | Normal cap |
|---|---|---|
| Tesla Coil combo stacks | Player | 5 |
| Storm Authority | Player | 10 |
| Compound Interest | Player | 80 stacks / +40% |
| Sun Lion's burn | Player | 3 |
| Spirit bounce damage | Player | 3 |
| Walpurgis heal/shield scaling | Enemy | +30% |
| Walpurgis flat DR | Enemy | 100 |
| Egregor Mind Link rage DR | Enemy | 25% |

The result is a speed contest: kill the boss fast and the uncapped stacks are yours, drag it out and they belong to him.

**Vulnerability is deliberately excluded.** Its stacks are a trigger rather than a counter, since reaching 4 is what opens the true-damage window and that window expiring is what resets them. Uncapped, Goliath could climb past 4 while the window's own cooldown was still running, never hit the trigger again, and sit on permanent stacks with nothing left to reset them.

Walpurgis's evade bonus is excluded for a different reason: it grows 0.05 per 5-wave stack, so uncapped it crosses 100% evade around wave 100 and the boss stops being killable at all.

**Spacetime Flow** (cyan): time runs faster for both sides.

- Player: Skill A, S, D and F cooldowns tick **35% faster** while they are cooling down. A skill that is still mid cast is not sped up, and Shift and G are unaffected.
- Enemy: enemy bullets and Goliath's projectiles (Absolute Verdict's orb, Corrupted Meteor, the Marchosias swords) move **25% faster**, and Goliath's skill and Joker cooldowns tick **25% faster**. Windups and channels keep their normal length.

**Administrator's Favor** (gold): Kanade's blessing reaches both sides.

- Player: a one-hit violet shield on the ship, spent before Final Defense and recharged after **30s**. Every Sentinel gets a shield of **1000 + 20 x wave**, which the usual 30% Max HP shield cap trims in practice. **+10% ATK**.
- Enemy: every eligible enemy that spawns is given Administrator's Blessing. Marchosias, Veilshroud and Uriel become eligible on top of the usual Elites and Dominators, the wave 6 gate and the 10% roll are ignored, and the 12 per wave cap stays. Goliath is never blessed. Blessed enemies also regenerate **1% Max HP per second** and carry **+100 flat DR and +10% DR** that stay on after the granted shield breaks.

**Adaptive Counter** (emerald): the boss learns from the order of your casts among Skill A, S, D and F. This is not a timer.

- Casting the same skill as your previous cast raises Goliath's resistance to that skill by **15 points per repeat**, up to **45%**.
- Casting a different skill, or your first cast, clears all resistance and makes that cast fresh: **+20% damage** from that skill while it stays your most recent cast.
- Only Skill A, D and F damage, plus Skill S's finale laser and Spinner, are affected, and only against Goliath True Form (Warding Palm included). Auto fire, Sentinels, ordinary spirit shots, Photokrystos and Skill G are untouched.
- A small tag beside each skill on the panel shows the current value, red for a resistance and green for the fresh bonus.

### Administrator's Blessing

From wave 6 on, every Elite or Dominator that spawns has a **10% chance** to be marked by Kanade, at most **12 per wave**. Digiform is excluded, being her own summon rather than something she blesses.

A blessed enemy gains:

- **+20% Max HP**
- A shield worth **1000 + 20 x wave**
- **+100 flat DR and +10% DR** while that shield holds

The trade is **10% less movement speed** for the rest of its life. Break the shield and the extra defence goes with it, though the Max HP and the speed penalty stay.

Blessed enemies are ringed by a violet aura whose edge churns like the surface of something liquid. The ripple travels on MEDIUM and HIGH. On the tiers below it the same ring is drawn static, with its ripple frozen at a shape derived from when the enemy was blessed, so blessed enemies still do not all look alike.

---

## Showdown Voyage (Quyet Chien)

Showdown Voyage is a dedicated danmaku boss duel mode featuring Egregor the Overmind. Showdown plays on a computer. While the Mobile tab of the title screen is chosen, or on a touch screen (coarse pointer, SHOWDOWN_MOBILE_LOCKED), the mode stays locked. All roguelike progression systems are removed: no skill A, S, D, G, no Sentinels, no Sigils, no passive perks, and no regular enemy waves. Normal game HUD elements (the 10-heart life bar, wave banner, elapsed timer, stat counters, and mobile skill pads) are completely hidden. Only horizontal ship movement, chosen Divine Arm auto fire, Yog-Sothoth Shift, Player Shield, Skill F (Annihilation Sweep), pause, and settings remain available.

### Opponent Selection and Match Setup

Before entering combat, the player chooses an opponent and difficulty setting on the Opponent Select screen:
* **Egregor Card**: Features an animated procedural preview, boss lore, key stats (18 attacks, 3 phases, 10 to 12 minutes average duration), and difficulty selector (Standard or Hard).
* **Teaser Cards**: Visual placeholders displaying locked entities for future showdown encounters.
* **Practice Mode**: Accessed via the "Practice" ("Luyện Tập") button. Opens an 18-attack selection modal organized into three phase columns. Allows targeted practice against any individual attack with any chosen Divine Arm, featuring a dedicated practice result screen with Retry and Pick Another options without overwriting full-run records.

### Divine Arm Selection

The player selects one of five Divine Artifacts, each offering calibrated damage profiles balanced within a 3.7% TTK discrepancy:

1. **Celestial Blade / Thanh Kiếm Thiên Hà (Sword)**: A five-projectile fan spanning 18 degrees. Deals 1.35 damage per blade at 135ms fire intervals. Curved blade projectiles with cyan glow.
2. **Void Piercer / Ngọn Giáo Hư Không (Spear)**: Dual forward thrusts spaced 16 pixels apart. Deals 2.60 damage per spear at 135ms fire intervals. High precision spearhead projectiles with trailing photonic needle.
3. **Eclipse Cleaver / Lưỡi Kích Nhật Thực (Halberd)**: A three-projectile fan spanning 18 degrees. Deals 1.80 damage per projectile at 135ms fire intervals. Sweeping crescent axe arc projectiles with amber trail.
4. **Phantom Blades / Bộ Phi Đao Bóng Ma (Dagger Array)**: Four parallel blades spaced across a 64 pixel width. Deals 1.25 damage per dagger at 135ms fire intervals. Flying dagger projectiles with violet-cyan sheen.
5. **Titan Greatlance / Chiến Thương Cự Thần (Heavy Lance)**: Cyclic weapon cycling seven light piercing shots (2.0 damage each) followed by an explosive heavy blast on the eighth volley (26.0 damage). Large heavy lance projectiles with shockwave aura.

All player projectiles utilize a pre-allocated pool of 128 elements to eliminate dynamic runtime allocations and array splicing. Projectiles measure between 18 and 40 pixels in length, render at 55% to 70% opacity under enemy bullets, and trigger distinct hit sparks on the boss.

### Pre-Battle and Inter-Spell Transitions

* **Pre-Battle Slide and Countdown**: Egregor slides smoothly downward from above the screen into patrol altitude y = 0.18H while the player ship ascends from the bottom. A dramatic 3-2-1 countdown overlay appears, skippable after 1.0 second.
* **Spell Card Transition**: Upon depleting a boss spell card or surviving its timer, a 1.5 second resolution banner appears ("THU PHỤC PHÙ THẺ / SPELL CARD RESOLVED") while bullets clear and the next pattern prepares.
* **Phase Transition (Phase Shift)**: Dedicated sequence triggered at Attack 7 (Phase 2, 5 seconds) and Attack 14 (Phase 3, 6 seconds). Each one also replaces the sky (see Living Phase Backdrops). Features 0.25 second freeze frame, bass boom audio cue (dimension-break for Phase 2, egregor-death-roar for Phase 3), expanding shockwave ring, 6px screen shake, boss transformation (Phase 2 adds rage stars and expands tentacles, Phase 3 opens dimensional portals and limbs), smooth 1.2 second screen palette lerp (Phase 1 teal #00E5FF, Phase 2 violet #9C7BFF, Phase 3 crimson #FF4D6D), phase banner sweep ("PHASE II: COLLECTIVE" / "PHA II: Ý THỨC HỘI TỤ", "PHASE III: OVERMIND" / "PHA III: TÂM TRÍ TỐI CAO"), and free player shield recharge with 1.5 seconds calm breathing room before combat resumes.

### Boss Movement and Visual Scaling

Egregor model scaling and movement are tightly regulated:
* **Visual Scale**: Egregor body size is scaled to 118 (58% of original 200), hit radius is calibrated to 32 pixels, and tentacle anchor points are placed at 48 pixels radius. When centered at y = 0.18H (129.6px on 720p), the boss body remains fully inside the screen (>50px below top edge) and completely below the HUD HP bar (y = 12 to 24) and spell banner (y = 28 to 46).
* **Deterministic Movement State Machine**: Boss horizontal movement strictly follows an alternating HOLD (1.8 to 3.2s) and MOVE (1.2 to 1.8s) smoothstep state machine. Peak horizontal velocity is mathematically capped at 140 px/s (satisfying the 150 px/s ceiling), average horizontal speed remains below 70 px/s, and hold ratio ranges from 36.5% to 100%.
* **Movement Constraints**: Egregor remains completely stationary on Attack 6, and remains stationary during laser telegraph and beam phases on Attacks 9 and 10.
* **Hit Flash and Smooth HP Depletion**: Body hits trigger procedural white-violet hit flashes and micro-shakes via _egBodyHitAt. The HUD boss HP bar displays smooth trailing damage lag bars.

### Truly Dark Danmaku Background

To maximize bullet readability while preserving visual depth, Showdown Voyage utilizes the authentic game background dimmed with a soft translucent dark panel overlay (rgba(3, 7, 20, 0.65)), guaranteeing mean relative luminance below 0.06 across the playfield, supplemented by 40 slow floating ambient dust motes in menu screens. Phase 1 keeps the parallax asteroid field exactly as in Endless Voyage.

### Living Phase Backdrops

Phase 2 and Phase 3 each own a moving sky, drawn by `js/duel/duel-backdrop.js` as one WebGL shader on `#duelBackdropCanvas`, between `#bgCanvas` and `#gameCanvas`. It only reads the session, so bullets, timing and hitboxes do not depend on it.

* **Phase 2, Descent of Ten Thoughts**: the realm seen through the opening rift now fills the arena. Its painting drifts and breathes, pulses of light run along the threads toward Egregor, limbs sway at the rim, and ten eyes blink and follow the ship. Attack 7 starts with four eyes awake and every following attack wakes one more, so all ten are open from Attack 13.
* **Phase 2 entrance**: the Phase 1 sky cracks outward from Egregor from 0.25s, the ten eyes glare through the gaps, and at 2.6s the panes shrink away. Six eyes fall asleep again after 4.05s.
* **Phase 3, Voidword of the Final End**: the ten minds become one eye wider than the screen, with teeth along its lids. The fight takes place inside its black pupil. The iris streams inward, void letters turn inside it, and the eye follows the ship. It blinks during every spell transition. On Attack 18 the pupil widens and the ten eyes open around it.
* **Phase 3 entrance**: the ten eyes turn to Egregor and shut one by one, the realm implodes into it from 2.6s to 3.55s, a line of light crosses the dark at 3.6s, the lids open from 3.96s, and the pupil snaps tight at 4.5s.
* **Boss death**: the sky fades back to normal space between 2.1s and 4s of the victory burst.
* **Readability**: mean relative luminance of both skies stays near 0.02 and the lower middle of the field is darker still.
* **Settings**: Low graphics render the sky at 360 lines and every other frame. Reduced Motion freezes the drift and uses plain fades. Particles and Glow remove dust and light pulses. Without WebGL a still picture is drawn instead. `#bgCanvas` stops rendering while the sky covers it.

### Yog-Sothoth Shift Mechanics

Shift operates with immediate availability and aggressive active recovery:
* **Immediate Availability**: Shift is fully available at t = 0 without requiring graze accumulation or energy charging.
* **Cooldown and Duration**: Opening Shift projects a temporal domain slowing enemy projectiles to 35% speed for up to 2.0 seconds. Releasing Shift or exceeding duration initiates a 4.0 second cooldown.
* **Graze Recovery**: Grazing within 20 pixels of an active bullet reduces remaining cooldown by 0.15 seconds per graze, capped at 8 grazes per second.
* **Continuous Teleportation**: While Shift is active, pressing the left or right directional inputs teleports the ship across min(0.15W, 192) pixels without closing Shift or incurring separate cooldowns, allowing sequential dodges.
* **Visual and Audio Polish**: Features Yog-Sothoth cursed domain distortion shaders, afterimage trails, and an illuminated ship hitbox core dot.

### Player Shield (Final Defense in Duel)

Showdown Voyage preserves the player ship's Final Defense shield as an essential safety net:
* **Initial State**: Combat begins with an active shield surrounding the ship.
* **Hit Absorption**: Sustaining a lethal hit or bullet collision breaks the shield instead of losing a life. The hit is completely absorbed and does not deduct a life or register as damage taken.
* **Break VFX**: Shatters into cyan crystal fragments accompanied by an 80 pixel localized bullet clearance shockwave that dissolves nearby enemy bullets into light motes.
* **Cooldown and Auto Recharge**: Recharges automatically over 25 seconds following a break, or recharges to full immediately upon recovery invulnerability expiring after losing a life.
* **Free Phase Shift Recharge**: Every Phase Shift sequence (Attack 7 and Attack 14) immediately grants a free instantaneous shield recharge.
* **HUD Indicator**: Displayed in the top right HUD cluster alongside lives and elapsed time.
* **Solver Independence**: The life path solver operates strictly assuming zero shields exist. The shield functions purely as player protection without altering underlying mathematical pattern solvability.

### Skill F: Annihilation Sweep in Duel

Skill F is fully enabled in Showdown Voyage as a tactical bullet clearing and time dilation tool:
* **Charging and Aiming**: 1.5 second charge time followed by a 1.0 second sweep. Pressing Left or Right arrow keys during charging sets sweep direction, indicated by an onscreen capsule reticle.
* **Bare Variable Scope & Visual Effects**: State and timing variables (skillFState, skillFChargeStart, skillFSweepStart, skillFDirection, skillShiftChargeStart) are directly bound to script-level identifiers, ensuring the full inward energy particle vortex, ship aura bloom, sweeping energy blade, and scorch marks render continuously without depending on regular game loop ticks.
* **Zero Boss Damage**: Annihilation Sweep deals zero damage to Egregor, preserving exact phase health balancing. The regular game's updateSkillF and updateSkillD loops are bypassed during showdown mode to prevent unintended multi-billion damage ticks. Damage dealt is strictly clamped by actual boss health lost.
* **Bullet Clearing**: The sweeping energy blade dissolves regular enemy bullets within its cone into light motes (pool maximum 120 motes). Non-bullet hazards (telegraph lasers, active beams, Tempest lightning columns, Null Slash arcs, rift cracks, and physical tentacle sweeps) cannot be cleared and must be dodged.
* **Boss Time Dilation**: Hitting with the sweep slows Egregor and all active enemy projectiles to 50% speed for 4.0 seconds via enemyTimeScale = 0.5. The attack timer advances at half speed, preserving pattern geometry. The player ship moves at normal speed.
* **Visual Indicators**: Egregor displays a frosty cyan aura, faint clock dial markings, sluggish tentacle animation, and an icy cyan border on the boss HP bar during dilation.
* **Cooldown**: 18.0 second cooldown. Displayed in the bottom left HUD cluster and as an onscreen touch button on mobile devices.
* **Solver Independence**: The life path solver operates strictly assuming Skill F is never used, guaranteeing that all 18 attacks remain 100% beatable without relying on Skill F.

### Cinematic Opening Sequence and Readability

The opening runs about 12.3 seconds and can be skipped with Enter, Space or a click after 1.2 seconds. It has two clocks: the scene clock (`preBattleElapsed`) and the ship computer's voice clock. The scene clock is held at 2.2 seconds while the voice line "contact" plays, so the warning, the escalation and the rupture follow the voice and not a fixed timer. The short orchestral cue `egregor-opening.mp3` (12.95 seconds) starts with the scene and the background music rests until it ends or is skipped.

* **Systems and radar**: flight, shield and armament checks come online and a radar sweep crosses the ship.
* **Contact and warning**: a constant interval chime (never rising in pitch) sounds until the voice finishes. A red WARNING with the entity class and a range and mass readout appears, a colossal silhouette grows out of the contact point, the screen edges turn red and the world shakes harder as the warning escalates.
* **Rupture and portal (scene clock 2.2 to 3.4)**: a light line splits the sky, the rift tears open into an elliptical portal with a ritual rim and crackling energy that crawls around it. The inside of the portal shows another dimension: a painted picture (`assets/images/duel/egregor/opening-dimension.png`) that turns slowly under a second, counter rotating copy for depth, with light streaks rushing outward. While that file is missing a generated violet nebula is used, so the opening never fails without it.
* **Limbs and arrival (3.15 to 5.0)**: four tentacles with suckers, tapered tips and a faint glow reach out of the dimension, over the rim and toward the ship, debris is thrown out of the portal and shock rings roll outward at the tear, at the grip and at the arrival. The Egregor then rises through the portal, the world freezes for a beat at 4.67 seconds and an impact wave marks the roar at 4.75.
* **Name card (5.17 to 6.6)**: the title "The Slumbering Elder" is inscribed with its phase.
* **Health bar and HUD (6.6 to 7.3)**: the boss bar unrolls, the match HUD and skill buttons deploy, ENGAGE is shown and control returns to the pilot around 8.9 seconds of scene time.
* **Reduced motion and low quality**: `reducedMotion` removes the zoom, shake and sway, `particles` and `glow` switch off debris and lightning, and the lowest graphics tier uses fewer limbs and particles.
* **Boss face readability**: the boss renders at full alpha with luminous white sclera and a crisp outline over background skills.
* **Skill rendering**: Null Slash, Thought Cube, Psychic Tempest, Tendril Lash, Eye Beams and Dimension Rift each have their authentic telegraph and effect drawing (see the attack list below). The Starry Night texture and the F hex canvas are pre warmed during the opening so the first Shift and F cause no hitch.

### Lives and Hit Recovery

The player enters combat with 8 lives (DUEL_LIVES = 8). Sustaining a hit without an active shield deducts 1 life, creates a 120 pixel localized clearance burst, triggers an 80ms hit stop, initiates a 700ms red screen vignette, and grants 2.0 seconds of recovery invulnerability with a ship warning halo and ship sprite blinking. When remaining lives drop to 5 or fewer, a low HP red ambient pulse engages and the HUD heart icon blinks red (see Presentation, audio and flow).

### Danmaku Patterns: Egregor 18 Attacks and Core Boss Skills

All 18 attacks are engineered around Egregor's authentic boss identity, featuring 9 signature boss skills rather than generic bullet storms. Regular bullets serve strictly as secondary rhythm fill and are held beneath strict live caps (Phase 1 <= 45, Phase 2 <= 65, Phase 3 <= 85):

1. **Null Slash (Trảm Kích Hư Vô)**: Aim locks onto the player with a 1.0 to 3.0 second telegraph (filling fan indicator, eight-pointed star, comet trace). A massive tentacle sweeps a 180-degree arc, leaving a lingering Dimension Break rift that slows movement. In Phase 1 and 2, hits inflict a 50% slow for 1.5s; in Phase 3, hits cost 1 life. Outer arena edges provide guaranteed safe zones accessible via 2-key horizontal movement.
2. **Psychic Tempest (Bão Tố Tâm Linh)**: Locks up to 3 spatial reticles at cast time (static, does not track ship movement). Inward red telegraph rings collapse over 1.2s before psychic lightning columns strike across a 100px radius. Dodged by stepping sideways.
3. **Tendril Lash (Xúc Tu Quất)**: Massive tentacle extends from boundary portals, telegraphed by a shadow projection before sweeping horizontally across 60% arena width or slamming vertically, leaving predictable safe lanes.
4. **Eye Beams (Tia Mắt)**: Four eyes lock aim angles over 0.9s via glowing targeting lines, firing 36px wide concentrated beams for 0.5s with slow rotational sweeps in advanced variants.
5. **Mind Link Pulse (Xung Liên Kết)**: Orbiting rage stars revolve around Egregor before detaching into slow expanding pulse rings connected to the boss by glowing energy filaments.
6. **Boon and Bane (Ban Phước và Giáng Họa)**: Egregor raises a hexagonal absorption barrier during Null Slash charging, absorbing player bullets. Upon executing the slash, Egregor suffers recoil damage, rewarding player survivability with boss health deduction.
7. **Chorus (Đồng Ca)**: Egregor's 10 tentacles strike sequentially across successive horizontal lanes like traveling portal waves.
8. **Dimension Rift (Vết Nứt Không Gian)**: Spatial rifts deploy persistent slowing distortion zones and rhythmic projectile expulsions.
9. **Thought Cube (Khối Tư Duy)**: A monolithic 3D geometric cube constructed via 8-vertex perspective projection with back-face culling, 3-face phase shading (teal, purple, crimson), neon edges, and floor shadow. The cube drops at 150px/s, absorbing player bullets, and shatters at 62% screen height into 8 mini-cubes with guaranteed 110px safe corridors.

### Continuous Match HP Bar and Spell Card HUD

* **Continuous Monotonic HP Bar**: Total match health equals 12,215 base HP across all 18 attacks (Phase 1: 3,500 HP, Phase 2: 4,640 HP, Phase 3: 4,075 HP). The HP bar drains continuously without ever refilling between attacks. Phase boundary ticks are marked at exactly 8,715 / 12,215 (Phase 1 boundary) and 4,075 / 12,215 (Phase 2 boundary). Visual styling uses Goliath boss bar specifications with flat dark frame (rgba(8, 8, 8, 0.88)), Playfair Display italic gold typography, and lagging ghost bar.
* **Touhou Floating Spell Card Banner**: Attack names ("x / 18" text removed) appear as an elegant floating spell card banner at top-left (x=24, y=116, positioned 56px below the mute button and clearing the debug FPS overlay by 26px) for 2.5s before fading smoothly out of the boss movement path.
* **Streamlined Top-Right HUD**: Displays distinct rows for match elapsed timer (monospace blue-white), remaining lives (heart icon with low HP blink), and player shield status (cyan READY or amber recharge timer).
* **Persistent Boss Entity**: The boss object persists across all frames and phase transitions, preserving eye blink timers (`_eyeBlinkTimers`, `_eyeNextBlinks`) and visual rage states without facial distortion.
* **Phase Transitions**: Phase shifts execute in 5s (Phase 2) and 6s (Phase 3) with full-screen palette transitions (teal to purple to crimson) and the ornate `Theme.drawPhaseShiftBanner`, replacing previous 12-second dead black screens.

* **Phase 1: Awakening (Attacks 1 to 6, Live bullet cap <= 45)**:
  1. *Tendril Probe / Thăm Dò Xúc Tu* (25s): Slow telegraphed Tendril Lash followed by single-point Psychic Tempest and light curved bullet fans.
  2. *Locked Thought / Ý Khóa Tâm* (50s): Sequential Psychic Tempest targeting with twin eye beam lines, minimal bullet density.
  3. *Eye Lines / Tia Nhìn Hội Tụ* (25s): Dual then quad eye beam sweep with safe center pocket.
  4. *Ripple of Dimensions / Gợn Sóng Không Gian* (50s): Portal wave ripples accompanied by the introductory Thought Cube (110px edge).
  5. *Whisper Rain / Mưa Lời Thì Thầm* (25s): Sparse, curved droplet trajectories with a single telegraphed tentacle strike.
  6. *Mirror Mind / Phản Chiếu Vọng Tâm* (50s): Mirrored boss phantom projecting symmetrical eye beams and cross kunai streams.
* **Phase 2: Multiple Minds (Attacks 7 to 13, Live bullet cap <= 65)**:
  7. *Ten Voices / Mười Tiếng Nói* (25s): 10-tentacle sequential Chorus wave sweeping left to right.
  8. *Collective Mind / Ý Thức Hợp Nhất* (55s): Coordinated dual-point Tempest combined with 150px Thought Cube drop.
  9. *Null Prelude / Khúc Dạo Đầu Hư Vô* (25s): 3.0s Null Slash charge with hexagonal Boon barrier.
  10. *Null Slash / Trảm Kích Hư Vô* (55s): Quad Null Slash sweeps leaving lingering Dimension Break slow rifts.
  11. *Mind Link Pulse / Xung Liên Kết Tâm Trí* (25s): Detaching rage stars emitting filament-linked pulse rings.
  12. *Boon and Bane / Ban Phước và Giáng Họa* (55s): Hexagonal barrier absorbing player bullets, converting slash recoil into boss damage.
  13. *Dimension Break / Phá Vỡ Diện* (30s): Linked portals capture enemy projectiles within a 56px radius. Each projectile travels once, waits 0.35s, then exits the partner at its original speed, aimed at the ship position locked on capture with fan offsets preserved. The shot does not home after release. A shrinking pulse and direction trace warn of the exit. Boss fans use 5 projectiles, 6 on Hard, every 2s. Swaps have a 1.2s warning and 1.1s slide, with capture paused during movement. Twin Thought Spheres launch at second 9. From second 18, offset portals form interference rings with a 38-degree gap, 32 on Hard, every 3.2s or 2.8s on Hard. Active plus held projectiles are capped at 56. Circular portal fields slow movement by 35% without contact damage.
* **Phase 3: One Voice (Attacks 14 to 18, Live bullet cap <= 85)**:
  14. *Overmind Chorus / Đồng Ca Thống Lĩnh* (30s): Accelerated 10-tentacle Chorus wave with 3-point Psychic Tempest.
  15. *Psychic Tempest Maelstrom / Bão Tố Tâm Linh Cuồng Nộ* (60s): Rapid sequential 3-point Tempest strikes.
  16. *Echo of Ten / Tiếng Vọng Mười Ý Thức* (30s): Synthesis of quad eye beams and wide tentacle sweeps.
  17. *Rage of the Collective / Cơn Thịnh Nộ Tập Thể* (60s): Maximum rage stars, lethal Null Slash, and 190px Thought Cube drop.
  18. *Ten Minds, One Voice / Mười Tâm Trí, Một Tiếng Nói* (75s): Climax encounter combining sweeping eye beams, 10-tentacle waves, and giant monolithic Thought Cube shatter.

### Results and Records

* **Showdown Log**: Full voyage completion or defeat opens the Showdown Log recap screen (cloned from Voyage Recap), featuring Overview, Hits Taken, and Timeline tabs.
* **Scoring Formula**: Score equals Base Score (1,000,000 for full clear, scaled by attacks cleared on defeat) plus Time Bonus (up to 500,000 based on clearance speed) plus Life Bonus (50,000 per remaining life) plus Graze Bonus (100 per graze) minus Damage Penalty (100,000 per life lost).
* **Defeat Flow and Recap Architecture**: When lives reach 0, player ship triggers gold and crimson explosion particles and enters defeat_burst state (1.2s burst duration). Global lives are clamped to Math.max(1, session.lives) during Showdown to strictly prevent the regular Endless game loop (main.js line 2148) from executing _endRun(false) or displaying Endless recap. During defeat_burst, combat rendering smoothly darkens the screen over 1.2s with a deep dark translucent overlay (rgba(2, 6, 18, 0.90)). Between 1.5s and 2.5s (protected by a 3.0s safety fallback), session transitions cleanly to result state, invoking the single layer DOM duelRecapOverlay (z-index 99999). Canvas UI rendering in duel-core.js is eliminated in result state in favor of a clean dark canvas backdrop (rgba(2, 6, 18, 0.95)), completely removing double layer results. "Fight Again" cleanly aborts and restarts Showdown session via DuelSession.restart(), restoring window._runGameMode = 'showdown', resetting 8 lives, 320 HP, shield, and re-entering pre-battle without Endless HUD leaks.
* **Rank Thresholds**: S Rank requires clearing all 18 attacks with score at or above 1,200,000. A Rank requires score at or above 900,000. B Rank requires score at or above 600,000. C Rank requires score at or above 300,000. D Rank represents scores below 300,000.
* **Practice Result Mode**: Practicing an individual attack displays focused stats (hits taken, shield absorptions, graze count, shifts used, clear time) without overall match score or rank stamping.
* **Record Persistence**: Best full voyage completion time is persisted to localStorage (pisces_duel_best_egregor). Practice mode completions do not overwrite full run records.

### Visual and Skill Polish (Milestone 12)

* **Weapon Selection UI Clearance**: Bottom of procedural weapon icon to weapon title top is calibrated with >= 12px clearance (41.5px verified across 1280x720, 1366x768, and 1917x767 resolutions) to prevent title text overlap. Unselected weapon cards display high-contrast tactical role description text (#9bb5d1 at 100% opacity) for high legibility on dark card backgrounds. Weapon preview window displays continuous 3-wave streams of authentic animated weapon projectiles.
* **Boss Visuals and Bioluminescence**: Duel Egregor features enhanced bioluminescence: neural bio-circuitry gradient veins (Phase 1 cyan/teal, Phase 2 violet, Phase 3 ruby) preventing the boss body from turning pitch-black (#1d112b) during skills like Dimension Break, Mind Link, Tendril Lash, and Thought Cube. All 18 attacks maintain boss 220x220 region average brightness >= 96% of Attack 1 baseline (exceeding the 70% requirement). Boss eyes maintain pure white sclera (#ffffff) with maximum blink closure capped at 60% so eyes never vanish or shut completely.
* **Cosmic Rift and Slow Zone Redesign**: Replaced flat rectangular slow zones with authentic vertical cosmic fissures: glowing cyan and violet jagged edges, trembling spatial noise, deep gravitational vortex, concentric slow ripple waves expanding outward, inward motes, and tether distortion connecting to caught player ships.
* **Polished Skills**:
  * *Tendril Lash*: 42% thicker body (ptsW = 54px base), radiant glowing cyan/violet rim, bioluminescent suction cups, high-velocity motion blur ghost ribbons, tip shockwave ring, and bursting spark particles upon impact.
  * *Eye Beams*: 3-tier beam tapering at both ends (intense white core streak, blazing amber body, golden aura), boss eye lens flare burst, and floor explosive splash.

### Void Horizon: horizontal safe cell

A horizontal sweep (`gap_bar`, `axis: x`) uses a locked square on the ship row: 170px Standard or 150px Hard. Its centre X is 200px to at most 320px from the ship, bounded by half of the real ship speed times the telegraph duration minus 0.25s reaction time. Hard has a maximum displacement of about 270.845px. The warning lasts 1.5s Standard or 1.3s Hard. The 54px bar still sweeps in 1.25s; the square cuts a visible opening from the bar. Standing in the square avoids the bar, and Shift retains its normal immunity. Placement avoids active stone pillars or waits for space. The square artwork is lifted enough to keep a 12px bottom margin, with the ship fully inside it. Its X hit clearance uses the same square width. Vertical sweeps (`axis: y`) retain their existing gap and behaviour.

## Showdown: thánh di vật, phím A

A kích hoạt kỹ năng của vũ khí đang cầm. A và F hoạt động độc lập, bị khóa khi giữ Shift. A không cấp bất tử.

| Vũ khí | Kỹ năng | Hồi (giây) | Ngân sách hit |
| --- | --- | --- | --- |
| Kiếm | Nguyệt Luân Hộ Thân | 13 | 18 hit, mỗi hit 8 sát thương, hủy tối đa 18 đạn |
| Giáo | Xuyên Hư Thương | 15 | 6 nhân 30 sau 0,6 giây nạp |
| Kích | Nhật Thực Trảm | 15 | 5 nhân 30 trong 0,9 giây, hủy tối đa 18 đạn |
| Phi Đao | Ảnh Phi Đao | 14 | 37 loạt, 8 viên mỗi loạt, mỗi viên 0,76 trong 5 giây |
| Chiến Thương | Cự Thần Phá | 16 | 90 cộng sóng 30, đặt bộ đếm viên nặng tiếp theo 40,5 |

Mọi hit đi qua _damageBoss, có hệ số quá hạn và cộng damageDealt cùng skillADamage. Mỗi lần tung A chỉ tính một hit cho Boon and Bane. Đạn thường giữ cách đếm từng viên. Hồ đạn người chơi 256, hết chỗ bỏ viên an toàn. Các thực thể A bị xóa khi chuyển cảnh hoặc rời trận.

## Showdown: presentation, audio and flow

* **Battle theme**: `assets/audio/bgm/egregor-theme.mp3` ("Ruler of the Violet Domain", 6:00, loops) is flagged `duelOnly` in the music list. It starts when the opening ends or is skipped, also in Practice, fades in over 1.6 seconds, runs on the shared music bus and is therefore ducked by ship voice lines. It fades out when the Egregor falls (1.5 seconds) or the ship is lost (1.2 seconds), stops when the recap opens and stops at once on the way to the main menu. It never enters the Voyage music rotation or the Settings track picker, and it is listed in the Music Archive of the Guide.
* **Control tips**: three plates (Shift, F, A) fade in during the first 5 seconds of game time and then fade away.
* **Low HP**: at 5 lives the ship computer says a warning line and at 3 lives a critical one. Both are on the bypass bus, so they are not muffled by the low HP filter. Each line comes with a cockpit frame around the screen and a report panel in the upper left corner. A new match that starts at 3 lives jumps straight to the critical line. On defeat the "mission failed" line replaces the plain game over voice.
* **Idle audio**: Phase 1 has its own ambience bed, breathing and murmur loops plus random growl, coo and roar lines; Phases 2 and 3 reuse the older pair until their own sets are made.
* **Skill casts**: when the Egregor casts a skill, ribbons of the skill colour reach out of its body toward the target, its eyes flare and rings burst out on release. Boss death and ship death have their own sequences.
* **Time**: the HUD clock and `stats.timeSec` advance by game time, so Shift (0.35) and the F sweep (0.5) slow them along with the boss. The clock never restarts between attacks.
* **Leaving a match**: Esc pauses and silences every sound. Quitting to the recap shows the Showdown Log with the rank gauge (S, A, B, C, D) beside the total score, and a quit epitaph when the match was abandoned. Returning to the main menu from pause or from the recap stops all Showdown audio, ends the duel and restores the menu theme.
* **Mobile**: when the Mobile tab of the title screen is chosen, or the screen is touch only (coarse pointer without hover), the Showdown card shows a Soon tag and the note that it is not available on phones and tablets yet, and the start button reads Coming soon and is locked. The card can still be selected, and switching back to the PC tab unlocks it at once. The session itself also refuses to start while locked.
* **Debug panel**: F4 on localhost opens the Showdown debug panel to jump to any attack or phase, toggle god mode and speed, trigger idle sounds and preview skill effects.
