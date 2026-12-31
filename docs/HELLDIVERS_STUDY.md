# Helldivers Wiki study — original-IP translation notes

Research date: 2026-12-31. This is a design-reference note for ORBITAL PURGE, not a content dump. No wiki prose, art, icons, stat tables or names are copied into the game. The sources below are cited for mechanics and fact-checking only.

## 1. Self-audit before this study

What I already knew with confidence:

- The four-player squad fantasy, top-down/orbital-drop framing, friendly fire and timed extraction pressure.
- The arrow-code → targeted orbital strike flow and the distinction between offensive, supply and defensive call-ins.
- Core enemy archetypes in broad strokes: swarm melee, ranged acid, armored chargers, and flying insects.
- Difficulty has stepped reward/enemy multipliers; weapons and stratagems are acquired with several different currencies.

What I only knew partially:

- Armor weight classes and passive abilities; armor in Helldivers 2 is not just a cosmetic or a flat HP upgrade.
- Warbond page progression, Medals, Superstore rotations, ship modules and weapon attachments.
- The difference between an Operation, an individual Mission and a planetary Campaign.
- How the Galactic War connects community orders, planet health, supply lines, defense/liberation states and decay.
- The breadth of minor places of interest, environmental effects and operation modifiers.

What I could not truthfully claim before reading:

- Every weapon, armor set, warbond, enemy variant, biome or historical Major Order on the wiki.
- Exact current balance values or live Galactic War state (the wiki is updated continuously).
- That the Helldivers 2 third-person 3D game maps one-to-one to a twin-stick 2D prototype.

I have now reviewed the top-level overview pages for the categories the user listed; I have **not** read every article, every item table or every change history on the wiki. The feature map below is a working model, not a claim of encyclopaedic completeness.

## 2. Reference model — what the systems actually do

| Domain | Mechanics observed in the reference | ORBITAL PURGE today | Next original-IP translation |
| --- | --- | --- | --- |
| **Equipment / Armory** | Primaries, secondaries, support weapons, throwables, armor, boosters and cosmetics are assembled before a mission. | 3 primary-style guns, 1 grenade type, 1 stim, 5 boosters, 4 stratagems. | Add selectable armor classes/passives, a support-weapon slot and distinct throwable choices. |
| **Weapons** | Different damage types, recoil, handling, falloff, reload time and role (assault, marksman, SMG, shotgun, explosive, energy). Primary weapons gain experience and attachments; support weapons are a separate layer. | Rifle, pellets shotgun, rotary chaingun; ammo pools and switching are implemented. | Add one slow high-impact precision weapon with armor interaction, plus weapon upgrade ranks that improve stated handling rather than raw power. |
| **Stratagems** | Offensive, supply and defensive permits; unique arrow codes; most need a thrown beacon/target; cooldown and loadout-slot budgets matter. | Orbital Lance, Resupply, Sentinel Turret, Extraction; 4-slot input buffer and cooldowns. | Add a defensive call-in with deployment limit, then let players choose a limited stratagem loadout before dropping. |
| **Armor** | Light / medium / heavy sets trade armor, movement and stamina, each carrying a passive ability. Helmets and capes are cosmetic; body armor carries stats. | No armor system yet. | Add three original armor classes and build-defining passives: e.g. Blast Padding, Steady Hands, Sprint Servo. Sell them through an in-game Requisition/Medal analogue, not real money. |
| **Boosters** | Squad-wide passive benefits equipped pre-drop, one per player, normally up to four unique ones per squad. | Local single-player boosters unlocked by rank: Butcher, Fleetfoot, Field Medic, Scavenger. | Keep the current local system; add one booster that affects a team resource if/when co-op exists. |
| **Cosmetics** | Helmets, capes, player cards, emotes, poses, weapon patterns and titles; usually cosmetic only. | Procedurally tinted suit, title screen, emblem; no mix-and-match cosmetics. | Add original cape/helmet palettes and player-card titles earned through ranks rather than paid storefront. |
| **Enemies** | Multiple factions and named strains; roles include swarmers, ranged acid, armored chargers, flyers, heavy specialists and structure-like threats. | One Brood faction: Skitter, Spitter, Brute, Shrieker. | Add a burrower/ambusher and a larger brood-mother set piece, then expand patrol composition. |
| **Damage** | Hit location matters; armor can be penetrated or broken; durable parts reduce chipped damage; explosions have falloff and demolition; damage types and status thresholds differ. | Flat HP damage per projectile, per weapon; some gore RNG. No armor pen/parts. | Add armor value + penetration on heavy targets, weak-point multipliers on a boss, blast falloff and a burn/acid status. Keep the numbers readable in the HUD. |
| **Combat** | Handling, recoil, sway, reloads, melee, weapon wheel, aiming modes; throwables can smoke or shield. | Twin-stick aim/fire, dash, reload, three weapons, frags, stims. | Add a quick melee shove on a cooldown and one defensive grenade type if input space allows. |
| **Missions** | An Operation is a sequence of missions; fail one and the operation fails. Main objectives, tactical objectives and modifiers vary by faction and campaign. | One mission per drop, 4 objective templates and optional conditions. | Chain 2–3 operations into an Operation: shared modifiers, limited redeploys, end-of-operation bonus. |
| **Difficulty** | Trivial → Super Helldive; higher tiers raise enemy quantity/types/patrols and reward multipliers, and vary which missions/modifiers appear. | Recruit, Standard, Veteran, Legend with HP/damage/tempo/XP scaling. | Make objective complexity depend on tier: Veteran adds a secondary objective, Legend adds a fifth condition choice and an elite spawn. |
| **Effects** | Operation modifiers, environmental conditions, armor passives, boosters and status effects are separate layers. | 5 conditions (Frenzied Brood, Ironhide Shells, Orbital Static, Spore Fog, Dry Vaults) + 5 boosters. | Add biome/environment layer (heat, cold, ion storm) separate from mission conditions. |
| **Galactic War** | Persistent planetary map with sectors, supply lines, liberation/defense campaigns, enemy decay, player contributions and community Major Orders. | None — local profile only. | Build an original **Sector Ledger**: 7 frontier planets with supply links, local progress saved per profile, weekly directive and liberation bars. No live community backend claim. |
| **Acquisitions** | Currencies: XP, Requisition Slips, Medals, Super Credits, Samples. Shared team currencies; many are only banked after extraction. | Vanguard XP persisted locally plus per-mission samples; boosters auto-unlock by rank. | Add **Requisition** and **Salvage** as local currencies: mission rewards, armory purchases, armor/weapon unlocks. Samples must still be extracted. |
| **Warbonds** | Non-expiring reward tracks with pages, paid for with Medals; a free standard track and paid premium tracks. | Rank thresholds auto-unlock boosters. | Add original **Service Ledgers** (free, non-expiring pages) earned with Salvage; no real-money shop. |
| **Superstore / stores** | Rotating cosmetic/gear shop using premium currency; separate from warbonds; occasional weapons. | None. | No real-money store. If added, make it an in-game rotation using earned Requisition only, for original cosmetics. |
| **Levels** | XP from objectives, extraction and nests; difficulty multiplies the payout; ranks unlock titles and stratagems. | Ranks: Cadet 0, Vanguard 120, Sergeant 320, Specter 650, Purger 1100. | Keep the ladder; add per-mission XP breakdown and rank-gated stratagems/armor. |
| **Story / Lore** | Satirical militarist propaganda wraps the war; multiple factions and a long community-driven history. | Vanguard Orbital Corps / Brood / Sector 7G with its own words and sprites. | Expand original lore through mission briefings and radio chatter; never reuse Super Earth, Helldivers or other protected names/characters. |
| **Locations / Biomes / POIs** | Planets have biomes and environmental conditions; missions contain optional POIs with loot, hazards, samples or encounters. | One canyon map, 15 rocks, 14 spore props, 4 objective layouts. | Add 2 biome palettes/rules (e.g. Ash Fen, Rust Basin) and 3 minor POIs: survey relay, ammo cache, brood clutch. |

## 3. What I would build next (priority translated for a solo browser/Electron game)

### Milestone A — Armory (shipped in revision 11)

The original-IP armory is now live: Vanguard Issue (Medium, Steady Hands), Sable Runner (Light, Fleetweave) and Iron Bulwark (Heavy, Blast Padding); extraction Requisition unlocks and equips suits; L-7 Longspur is the fourth weapon with a PixelLab-generated icon. A 2-of-3 support stratagem loadout picker, four global weapon attachments (Range Finder, Muzzle Brake, Match Rounds) and three permanent sample+Requisition ship modules are now shipped. A free six-tier Service Ledger (earned with extraction Merit) and a once-per-week Requisition Exchange are now shipped in the Armory, so the local warbond/service-progression layer exists without real-money tiers. Remaining future ideas: support-weapon slot, per-weapon XP/upgrade ranks and a cosmetic wardrobe.

1. Three original armor classes: **Runner** (fast, light), **Vanguard** (balanced), **Bulwark** (heavy, slow, blast-resistant).
2. Three original passives with visible HUD feedback: e.g. **Blast Padding** (−30% self-explosion/acid damage), **Quick Hands** (+25% reload speed), **Steady Servo** (−20% spread while moving).
3. Local **Requisition** earned on extraction; an armory panel that unlocks armor and a second support-weapon choice.
4. One new weapon role, e.g. **Longspur DMR** (semi-auto, high damage, pierces light armor); generate icon + world sprite with PixelLab.
5. Persist selected armor and loadout in the existing local profile; migration-safe default for existing saves.

### Milestone B — Enemy ecology (in progress)

Shipped so far: **Shrieker** (flying 32 HP pest, 20% ambient slots and nest defenders) and **Burrower** (120 HP underground ambusher with telegraph > eruption > exposed cycle, seeded in Dead Drop/Silent Uplink and specialist waves). Still future: Brood Matron boss, armor/penetration, more composition tables.

1. **Burrower**: submerges, telegraphs a ground ring and erupts for heavy melee; needs a distinct silhouette and tell.
2. **Brood Matron** boss for Hatch Cull's final nest: weak-point cycle, periodic Skitter release, one HP bar.
3. Armor/penetration: Brute and Matron have armored front hit points; DMR and orbital breach it; display “ARMORED” hits as reduced numbers.
4. More patrol composition tables and one operation-level elite condition.

### Milestone C — Operations & local campaign (in progress)

Shipped: a six-world **Sector Ledger** local campaign (Kestrel-9 → Morrow's Anvil → Cinder Reach → Tallow Gate → Velvet Null → Thorne's Wake), with victory-driven liberation, linear supply-link unlocks, 60 Requisition liberation bonus, and front selection carried into drops. Shipped later: weekly local Local Directive with XP/Requisition rewards and a personal Battle Tracker of the last 12 results. Still future: multi-mission Operation chains and failure consequences.

1. Operation chains of 2–3 missions with a shared seed, streak rewards and failure consequence.
2. Original **Sector Ledger** map with 7 planet nodes and supply links; each victory raises local liberation, defeat raises Brood pressure. No fake global player count.
3. Local weekly directive with a fixed seed and a modifier bundle.

### Milestone D — Biomes, POIs and polish (in progress)

Shipped: seeded worldgen (`src/worldgen.js`) with five structural layouts (basin, corridor, terraces, outpost, arena) generating per-drop rocks, decor and objective anchors; six biomes across the six Sector Ledger worlds (Basalt Canyon, Ash Verge, Basalt Caldera, Stonewatch Highlands, Cobalt Frost, Verdant Mire) with distinct tint/haze/atmosphere and field rules. PixelLab expansion art now adds six tiled biome ground swatches, six biome props, three hazard props, three dedicated POI sprites and six Armory icons. Earlier shipped: three optional world POIs (Survey Relay hold, Field Cache reward, destructible Brood Clutch), placed by `generateWorld()` and rewarded on extraction; plus biome-specific seeded environmental hazards (Thermal Vent, Cryo Seam, Toxic Spore Bank) with warning/active cycles and damage. Still future: PixelLab biome tilesets/props, deeper planet effects, gamepad/rebind/accessibility.

1. Two additional biome renders/rules (palette + hazard + one map prop set; all new bitmaps via PixelLab).
2. Minor POIs: survey uplink (XP), field cache (ammo/stim), brood clutch (optional sample encounter).
3. Gamepad remapping, key rebinds, cloudless save export/import and accessibility toggles.

### Deferred — online co-op

Online 2–4 player co-op remains intentionally deferred. The current `Game` is already deterministic and DOM-free; the missing work is an authoritative room server, lobby/matchmaking, input lockstep or snapshots, reconnect, shared economy/friendly-fire rules and hosted operations. See the main README's **Deferred: online co-op** section for the concrete architecture.

## 4. Original-IP guardrails for every future milestone

- Use mechanics, roles and pacing patterns as references; do not copy names, icons, text, maps, character designs, music, sound effects or exact stat tables.
- Replace every Helldivers proper noun with ORBITAL PURGE fiction: Vanguard Orbital Corps, the Brood, Sector 7G, Hive Protocol, Sentinel, Shrieker, Purge Protocol, Hatch Cull, Dead Drop, Silent Uplink.
- Avoid live-service claims that are not implemented: no real-money store, no fake player counts, no global Galactic War, no cloud saves unless a backend exists.
- Keep all future bitmap art PixelLab-generated or explicitly procedural/vector, and record generation spend in a manifest.
- Cite wiki pages as research sources only; never paste wiki prose into the game.

## 5. Sources consulted

- [Helldivers Wiki home](https://helldivers.wiki.gg/)
- [Equipment](https://helldivers.wiki.gg/wiki/Equipment), [Weapons](https://helldivers.wiki.gg/wiki/Weapons), [Stratagems](https://helldivers.wiki.gg/wiki/Stratagems), [Armor](https://helldivers.wiki.gg/wiki/Armor), [Boosters](https://helldivers.wiki.gg/wiki/Boosters), [Cosmetics](https://helldivers.wiki.gg/wiki/Cosmetics)
- [Enemies](https://helldivers.wiki.gg/wiki/Enemies), [Damage](https://helldivers.wiki.gg/wiki/Damage), [Combat](https://helldivers.wiki.gg/wiki/Combat), [Missions](https://helldivers.wiki.gg/wiki/Missions), [Difficulty](https://helldivers.wiki.gg/wiki/Difficulty), [Effects](https://helldivers.wiki.gg/wiki/Effects)
- [Second Galactic War Mechanics](https://helldivers.wiki.gg/wiki/Second_Galactic_War_Mechanics), [Galactic War](https://helldivers.wiki.gg/wiki/Galactic_War), [Campaigns](https://helldivers.wiki.gg/wiki/Campaigns), [Major Orders](https://helldivers.wiki.gg/wiki/Major_Orders)
- [Warbonds](https://helldivers.wiki.gg/wiki/Warbonds), [Superstore](https://helldivers.wiki.gg/wiki/Superstore), [Stores and Unlocks](https://helldivers.wiki.gg/wiki/Stores_and_Unlocks), [Levels](https://helldivers.wiki.gg/wiki/Levels)
- [HELLDIVERS II](https://helldivers.wiki.gg/wiki/Helldivers_2), [Lore](https://helldivers.wiki.gg/wiki/Lore), [Biomes](https://helldivers.wiki.gg/wiki/Biomes), [Planets and Sectors](https://helldivers.wiki.gg/wiki/Planets_and_Sectors), [Minor Places of Interest](https://helldivers.wiki.gg/wiki/Minor_Place_of_Interest)

**Coverage note:** the pages above were fetched and skimmed for system understanding on 2026-12-31. Individual item lists, change histories, live-order timelines and the wider Helldivers 1/2 article space were not read exhaustively. No raw downloaded wiki text is stored in this repository.
