# Phase 0 research audit — before expanded development

Date: 2026-12-31  
Purpose: satisfy the user's required research/self-audit gate before coding the expanded scope. This is an original-IP design reference; no wiki prose, images or exact content tables are reproduced in the game.

## Confidence ratings

Scale: 1 = almost no verified knowledge, 3 = working understanding with important gaps, 5 = comprehensive, source-checked understanding.

| Section | Before this audit | After this audit | What is now verified | Remaining gap / caution |
| --- | ---: | ---: | --- | --- |
| **Equipment — Weapons** | 4 | 4 | Weapon families: assault, marksman, sniper, SMG, shotgun, explosive, energy and special; primaries, secondaries, throwables and support weapons; recoil, handling, reload, falloff, damage types and support roles. Acquisition via Warbonds/Requisition. | Hundreds of variants exist and patch changes are frequent. Exact item stats and all attachment combinations were **not** memorised. |
| **Equipment — Stratagems** | 4 | 4 | Offensive, supply and defensive call-ins; unique code entry then targeting/throwing; cooldown and slot trade-offs; unlocked via ship purchases, Warbonds or campaigns. | The full catalogue and every upgrade were not read item by item. |
| **Equipment — Armors** | 3 | 4 | Light / medium / heavy body armor trade armor, speed and stamina; each has a passive. Helmets are cosmetic; capes are cosmetic. | Exact stat tables are too numerous to assert from memory; no exact set values are copied. |
| **Equipment — Boosters** | 3 | 4 | Pre-drop, squad-wide benefits; one per player; unique boosters normally stack to a squad maximum. Unlocked through Warbonds. | Full booster catalogue and current balance not exhausted. |
| **Equipment — Cosmetics** | 3 | 3 | Helmets, capes, player cards, emotes/poses, weapon patterns and titles; mostly cosmetic-only. | Store availability and update history were not audited exhaustively. |
| **Equipment — Attachments** | 2 | 4 | Weapon attachments use weapon-specific XP and Requisition; optics, underbarrel, muzzle and magazine categories; weapon patterns share the customization system. | Actual attachment stats and maps of allowed combinations were not read in full. |
| **Equipment — Passives** | 2 | 3 | Armor passives materially alter a build (examples seen include Fortified, Engineering Kit and Servo-Assisted). | Not every passive or its exact formula was verified. Current game uses three original passives, not a copy. |
| **Equipment — Modules** | 2 | 3 | Ship Modules are tiered upgrades in ship sections, bought with samples and (higher tiers) Requisition; they improve stratagems/support systems, often only for the owning player. | Full module lists, tier costs and interactions were not read exhaustively. |
| **Mechanics — Enemies** | 4 | 4 | Multiple factions and strains; roles include swarm melee, ranged acid, armored chargers, flyers, heavy specialists and structures. Difficulty changes density and composition. | Species counts and every strain are live/expansive. Our Brood uses five original species only. |
| **Mechanics — Damage** | 3 | 4 | Separates main health, enemy parts, armor and penetration, durable damage, explosion falloff and demolition, damage/status types and thresholds. | Exact formulas and per-weapon/engine values were not exhaustively verified. |
| **Mechanics — Combat** | 4 | 4 | Handling/recoil/sway, reloads, melee, weapon wheel, aiming and throwable utility; ammo and team mechanics matter. | The third-person control feel has not been reproduced; ORBITAL PURGE is a twin-stick 2D adaptation. |
| **Mechanics — Missions** | 4 | 4 | An Operation contains missions; objective types vary by faction/campaign; secondary/tactical objectives and operation modifiers exist; failing an operation mission fails the operation. | The full catalog and current rotation were not read item by item. |
| **Mechanics — Difficulties** | 4 | 4 | Ten difficulty steps from entry level to the highest tier, varying enemy quantity/composition, patrols, modifiers and reward multipliers. | Exact current multiplier tables are dynamic and not copied. Our four tiers are original tuning. |
| **Mechanics — Effects** | 4 | 4 | Operation modifiers, environmental conditions, armor passives, boosters and status effects are distinct layers. | Every named effect and its current values were not audited. |
| **Mechanics — Galactic War Mechanics** | 3 | 4 | Persistent sector/planet map, supply links, liberation and defense campaigns, planet health and enemy decay, player contributions and community orders. | A live shared war needs backend services; our Sector Ledger is explicitly local and offline. |
| **Acquisitions — Warbonds** | 3 | 4 | Non-expiring reward tracks bought with Medals; pages require a threshold to progress; free and paid tracks exist; rewards include gear and cosmetics. | The 28+ warbonds and all page contents were not read in full. Our game uses no real-money purchases. |
| **Acquisitions — Superstore** | 3 | 4 | Rotating premium-currency shop for cosmetics and occasional gear, separate from Warbonds. | Full rotation history was not audited. Our game intentionally has no premium store. |
| **Acquisitions — Stores & Unlocks** | 3 | 4 | Currencies include XP, Requisition Slips, Medals, Super Credits and samples; team-shared where applicable; Armory/Acquisition Center/ship facilities and ship modules. | Detailed price tables across all vendors were not read. |
| **Acquisitions — Levels** | 3 | 4 | XP from objectives, nests/outposts, extraction and time; difficulty multiplies it; ranks unlock titles and stratagems. | Exact level table not copied; our rank ladder is original. |
| **Story — HELLDIVERS II** | 4 | 4 | Third-person squad shooter; key pillars are squad play, friendly fire, loadout prep and mission variety wrapped in satirical propaganda. | The original IP tone, factions, names and history cannot be reused. |
| **Story — Major Orders** | 3 | 4 | Community-wide timed objectives with task bundles (liberate/defend/eliminate/gather/complete operations) that shape the war narrative. | The long historical timeline was only skimmed; a live implementation would need a shared backend. |
| **Story — Campaigns** | 2 | 3 | Narrative mini-campaigns tie Major Orders together and award equipment/cosmetics. | Every campaign and reward was not read. |
| **Story — Galactic War** | 3 | 3 | Lore conflict across fronts and the First/Second Galactic War framing; feeds Major Orders and planet control. | Historical timeline and faction lore are not read exhaustively; our Vanguard/Brood lore is original. |
| **Story — Lore** | 3 | 3 | Satirical militarist nation, defence ministries, corporate/ship structures and in-universe media. | Large wiki; no lore text or proper nouns are being copied. |
| **Story — Battle Tracker** | 2 | 2 | Very large chronological event log of battles, liberations, planetary attacks and campaign state changes. | I only verified its scope and format, not the whole history. Our local Battle Tracker will record the player's own events. |
| **Locations — Biomes** | 3 | 4 | Biomes group into archetypes and set layout plus environmental conditions; many named biome variants exist. | Full biome list and current hazards were not read item by item. Our three current biomes are procedural tint/rule variants and do not yet meet the new distinct-biome requirement. |
| **Locations — Planets** | 3 | 4 | Many planets/sectors with biome, terrain quirks and effects; supply relationships drive campaigns. | Planet catalog/history not read exhaustively. Our six Sector Ledger worlds are original. |
| **Locations — POIs** | 2 | 4 | In-mission minor POIs hold loot, samples, weapons, cargo/rescue/bunker events, guards and terrain/minimap affordances; amounts vary by mission/difficulty. | Every POI type was not read. Our game currently has no dedicated optional POI system. |

## System connections (the working model)

1. **Prepare a loadout:** primary/secondary/throwable/support weapon, armor with a passive, a booster and a constrained stratagem selection. Armor class affects mobility/survival; modules and attachments alter the toolkit.
2. **Drop into a Mission:** the planet biome determines terrain and environmental conditions; the operation/difficulty layer adds modifiers, enemy density/composition and objectives.
3. **Fight and explore:** combat, optional POIs and side objectives feed currencies; samples must be extracted to bank.
4. **Complete an Operation:** linked missions share campaign stakes. Success advances a planet's liberation/defense state and grants XP, Requisition, Medals and samples.
5. **Feed the meta layer:** levels unlock ranks/titles/stratagems; Requisition buys stratagems, modules, attachments; Medals progress Warbonds; the Galactic War state generates community objectives and shapes the next fronts.
6. **The loop repeats** through harder difficulties, new planets/biomes and new Major Orders.

## Translation boundary for ORBITAL PURGE

- **Mechanics can be adapted; protected expression cannot.** No Helldivers names, logos, exact item names, icon designs, art, music, story text or copied stat tables will be used. New names stay ours: Vanguard Orbital Corps, Brood, Sentinel, Shrieker, Burrower, Sector Ledger, etc.
- **Offline honesty:** no live community Galactic War, real-money Superstore, fake player counts or cloud persistence without a real backend. Any warbond/store/Battle Tracker is a local, offline single-player simulation using earned currencies.
- **Art:** all new bitmap assets must come from PixelLab when the environment key is available, with prompt/manifest and spend recorded. Any temporary procedural fallback would be labelled and replaced before release.
- **No token in source or logs:** the current environment does **not** contain `PIXELLAB_API_KEY` (checked Process/User/Machine). Per the user's instruction, it must be exported into the shell environment; it must not be pasted into files or committed. Asset generation is gated on that env var.

## Gap between current build and the expanded requirement

The live build (Ember rev14) already has four operations, four weapons, three armor classes with passives, five boosters, four stratagems, five enemy species, three biome rules/visuals, local XP/ranks/Requisition, a six-world Sector Ledger and briefing/after-action reports. It does **not** yet meet the full request:

- **Loadout:** needs selectable stratagem slots/loadout, secondary weapons, attachment system and module unlocks. Current stratagem list is fixed.
- **Maps:** current map is one hand-built 2400 × 1700 canyon reused for every mission, with only biome tint/haze and rule differences. The new requirement demands **distinct tilesets, terrain, hazards, sightlines, structural layouts and POI populations per biome/planet**.
- **Galactic War:** needs local Major Orders/directives, Battle Tracker event log, planet-to-biome/layout/enemy pools and a defensible offline simulation; no shared backend is available.
- **Economy/progression:** needs more complete levels, stores/unlocks, warbond-like non-expiring local pages and optionally a local rotating store; no real money.
- **Content breadth:** five enemy species and one enemy faction are far from the wiki's full scope. More enemy roles/factions would require substantial new PixelLab art and AI work.

## Implementation strategy for the next build rounds

1. **Worldgen foundation (highest priority):** define data-only `BIOMES`, `PLANETS`, `LAYOUTS`, `POIS`; build `src/worldgen.js` that outputs deterministic per-mission world data: layout, colliders, objective positions, POI sites, enemy spawn/patrol points, extraction, hazard zones and render hints.
2. **Break static world constants:** refactor simulation/renderer away from module-level `ROCKS`, `SPIRES`, `SPORE_DECOR`, `LZ` and fixed world-size assumptions to per-`Game` generated world. Keep a legacy canonical seed/layout so existing tests and balance probes can be updated deliberately.
3. **Six biome archetypes + five layout archetypes:** e.g. desert basin, jungle corridors, tundra plateau, volcanic arena, toxic swamp, rocky highlands; layouts such as open basin, canyon lane, terraced choke point, fortified outpost ring and compact defense arena. Tune hazards/sightlines and objective flow.
4. **POIs/landmarks:** optional survey relay, field cache, brood clutch, rescue pod; extraction zone and destructible props matched to biome/layout/difficulty.
5. **Loadout depth:** selectable stratagem loadout (e.g. 4 slots from an expanded pool), secondary weapon, attachments and module-based bonuses.
6. **Local war layer:** planet map → biome/layout pools, local Major Order generation, Battle Tracker feed of player results, deeper levels/Unlocks/Warbond pages and local store.
7. **Assets:** PixelLab generation scripts for tileset textures, biome props, UI panels/icons and any new faction; verify using local manifest and budget. **Later resolved:** the user supplied the key after eight blocked rounds; the 24-asset Expansion art pass is recorded in `docs/EXPANSION_STATUS.md`.
8. **Every milestone:** unit tests (worldgen invariants, loadout/currency math), browser E2E, live Ember validation, GitHub commit.

## Sources consulted in this audit

Primary pages: [Helldivers Wiki home](https://helldivers.wiki.gg/), [Equipment](https://helldivers.wiki.gg/wiki/Equipment), [Weapons](https://helldivers.wiki.gg/wiki/Weapons), [Stratagems](https://helldivers.wiki.gg/wiki/Stratagems), [Armor](https://helldivers.wiki.gg/wiki/Armor), [Boosters](https://helldivers.wiki.gg/wiki/Boosters), [Cosmetics](https://helldivers.wiki.gg/wiki/Cosmetics), [Attachments](https://helldivers.wiki.gg/wiki/Attachments), [Ship Modules](https://helldivers.wiki.gg/wiki/Ship_Modules), [Enemies](https://helldivers.wiki.gg/wiki/Enemies), [Damage](https://helldivers.wiki.gg/wiki/Damage), [Combat](https://helldivers.wiki.gg/wiki/Combat), [Missions](https://helldivers.wiki.gg/wiki/Missions), [Difficulty](https://helldivers.wiki.gg/wiki/Difficulty), [Effects](https://helldivers.wiki.gg/wiki/Effects), [Second Galactic War Mechanics](https://helldivers.wiki.gg/wiki/Second_Galactic_War_Mechanics), [Warbonds](https://helldivers.wiki.gg/wiki/Warbonds), [Superstore](https://helldivers.wiki.gg/wiki/Superstore), [Stores and Unlocks](https://helldivers.wiki.gg/wiki/Stores_and_Unlocks), [Levels](https://helldivers.wiki.gg/wiki/Levels), [HELLDIVERS II](https://helldivers.wiki.gg/wiki/Helldivers_2), [Major Orders](https://helldivers.wiki.gg/wiki/Major_Orders), [Campaigns](https://helldivers.wiki.gg/wiki/Campaigns), [Galactic War](https://helldivers.wiki.gg/wiki/Galactic_War), [Lore](https://helldivers.wiki.gg/wiki/Lore), [Battle Tracker](https://helldivers.wiki.gg/wiki/Battle_Tracker), [Biomes](https://helldivers.wiki.gg/wiki/Biomes), [Planets and Sectors](https://helldivers.wiki.gg/wiki/Planets_and_Sectors), [Minor Places of Interest](https://helldivers.wiki.gg/wiki/Minor_Places_of_Interest).

This audit is a system-level summary based on those pages, not a full copy of the wiki. Some subpages, item tables, timelines and patch histories remain unread and are marked as gaps above.
