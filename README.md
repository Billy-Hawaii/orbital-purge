# ORBITAL PURGE

**HIVE PROTOCOL // SECTOR 7G**  
*Drop. Purge. Extract.*

An original-IP, **2:1 isometric twin-stick extraction shooter** built for the browser and packed into Ember. One Vanguard trooper deploys into a toxic canyon, picks an operation and loadout, breaks the Brood's hold, survives the escalating swarm, and calls a dropship home. The loop is inspired by Helldivers; the setting, faction names, sprites, UI and rules are original.

**Play the live Ember build:** <https://47.79.253.61.nip.io/play/orbital-purge>  
**Source:** <https://github.com/Billy-Hawaii/orbital-purge>
**PixelLab API v2 study report:** [`docs/PIXELLAB_API_V2_STUDY.md`](docs/PIXELLAB_API_V2_STUDY.md) — endpoint map, pricing/limits, quality and cost-efficiency playbook
**Full upgrade audit & phased plan:** [`docs/UPGRADE_AUDIT_PLAN.md`](docs/UPGRADE_AUDIT_PLAN.md) — renderer/entity/data bottlenecks, new content list, PixelLab API budget gates
**Upgrade progress log:** [`docs/UPGRADE_PROGRESS.md`](docs/UPGRADE_PROGRESS.md) — completed slices, measured density gains, remaining phases
**Content Workbench (local):** `npm run editor` → `/editor.html` — JSON waves are live source of truth; schema validation, atomic save and localhost hot reload. Level drafts also get an auto-fit visual **LEVEL MAP PREVIEW** (terrain colors, hold zones, dynamic object markers, objective counts; updates as valid JSON is edited). **Drag orange dynamic-object markers or cyan hold-zone centers directly on the preview** to move them; **drag terrain rectangles to move and their bright corner handles to resize**. JSON updates live and stays unsaved until Validate/Save (Reload disk discards). See [`data/waves.json`](data/waves.json), [`captures/content-workbench-terrain.png`](captures/content-workbench-terrain.png) and [`docs/UPGRADE_PROGRESS.md`](docs/UPGRADE_PROGRESS.md) Round 15.

![ORBITAL PURGE title screen](captures/title.png)

![Orbital Lance impact during a live Ember session](captures/orbital.png)

## At a glance

- **Canvas 2D** at 60 Hz deterministic simulation, `1 / 60 s` fixed timestep, 3600 × 2400 world, no game framework and no server state.
- **Controls:** WASD + mouse twin-stick combat, quick dash, a twelve-weapon armory with four standard-issue, four prior unlockables and four new JSON-generated arms (Z-4 Arc Loom, KV-9 Railspike, C-6 Rimecaster, M-0 Anchor), reload, frags, stims, and arrow-key stratagem codes.
- **Five original enemies:** fast **Skitter** swarms, ranged acid **Spitters**, telegraphed charging **Brutes**, winged **Shriekers** that fly over boulders to dive at Vanguard-01, and **Burrowers** that tunnel untargetable, mark a dashed eruption ring and expose themselves only after surfacing.
- **Four operations:** **Purge Protocol** (destroy 3 Brood Spires, 420 HP each), **Hatch Cull** (burn 4 egg nests, 150 HP each), **Dead Drop** (recover 4 walk-over data caches) and **Silent Uplink** (hold 3 relay rings while the swarm closes in). Each is a different objective loop, now generated into a seeded biome/layout instead of one fixed canyon.
- **Campaign Director:** deployment board with 4 operations, 4 threat tiers, 5 optional tactical conditions (up to 2), starting-weapon choice, **2-of-3 support stratagem loadout**, 5 rank-unlocked Vanguard boosters, briefing announcements, after-action reports and persistent Vanguard XP/rank saved locally.
- **Armory:** five original armor classes with build-defining passives — **VANGUARD ISSUE** (Medium, Steady Hands), **SABLE RUNNER** (Light, Fleetweave), **IRON BULWARK** (Heavy, Blast Padding), **CINDER VEIL** (Light, Ashwalker) and **QUARRY WARDEN** (Heavy, Last Ledger). The **WEAPON RACK** carries eight guns: four standard-issue plus four unlockable arms (C-12 Pyre Carbine, R-5 Splitfang, T-8 Riptide, X-9 Gravewarden). Extraction awards local **Requisition** and banks **samples**; Requisition, samples, Merit and campaign completion unlock build options, while attachments and permanent modules are also bought in the Armory.
- **Sector Ledger (local progress map):** six original frontier worlds linked in a supply chain. Campaign victories add local liberation (15 + 5 × threat tier + 5 per condition); liberating a world unlocks the next and pays 60 Requisition. The deployment world is fixed by the selected campaign mission, while the ledger remains a local progress map and front inspector. Progress is saved only in this profile — no fake global player count or server.
- **Local Directive & Battle Tracker:** a weekly-rotating offline objective (missions/samples/kills/liberation/veteran operations) with XP+Requisition rewards, plus a personal last-12 extraction/signal-lost log. No global/community claim.
- **Service Ledger & Requisition Exchange:** victory-extracted **Merit** unlocks a free seven-tier reward track in the Armory (attachment/module/weapon licenses, Requisition drafts, a profile title). A once-per-week local exchange trades Requisition, samples and XP through three offers. No real-money store.
- **Mission maps (latest):** the world is now **3600 × 2400** with per-mission battlefields: a winding rock canyon (Quiet Seed), a foundry block plan (Foundry Choir), braided lava channels with four bridges (Ripe Chimney), and concentric root-works bunkers (Fallow Crown). Maps define rectangular buildings/walls, terrain zones, mission-matched garrisons and patrol routes, and a per-mission reinforcement profile. The camera zoom adapts to the viewport, the minimap preserves the 3:2 world aspect and shows structure footprints. Every drop calls the deterministic mission-specific `generateWorld()`.
- **Seeded hazards:** worldgen places biome-specific environmental zones — timed **Thermal Vents**, **Cryo Seams** and continuous **Toxic Spore Banks** — with warning/active rings and deterministic damage cycles. See the hazard matrix below.
- **World POIs:** every generated map gets three optional places of interest — a hold-to-scan Survey Relay, a walk-over Field Cache and a destructible Brood Clutch. They pay bonus XP/Requisition on extraction, appear on the minimap, and use current PixelLab sprites/procedural markers as placeholders for dedicated biome props.
- **Fourth stratagem — Sentinel Turret:** a PixelLab-generated autonomous twin-cannon sentry deployed with `↓ → ↑ ↓`; it acquires targets within 520 px for 24 seconds, fires 150 rounds, then expires.
- **Four stratagems:** Orbital Lance, Resupply, Sentinel Turret and the mission-gated Extraction dropship.
- **A full extraction beat:** clear the operation's primary objectives → enter `↑ ↑ ↓ ↓` → survive the 22-second inbound countdown → stand in the green landing ring to board.
- **Friendly fire:** your own Orbital Lance and frags hurt you. Dash gives a brief i-frame window for dodging acid, bites and your own bad targeting.
- **Complete shell:** title poster, field manual, tactical minimap, pixel HUD, pause, victory/defeat after-action report, rematch and synthesized Web Audio.
- **Languages:** **English, 繁體中文, 简体中文 and Deutsch** with a persistent language setting in the title screen and pause menu. UI, HUD, alerts, announcements, Armory, Sector Ledger, end-of-mission report, manual and canvas labels localize at runtime.
- **Directional character art:** the Vanguard and all three Brood NPCs have north / south / east / west stills and generated 9-frame walk loops. The trooper faces the cursor; enemies face their target/facing.
- **Attack + defend animations:** every actor also has a generated **attack** and **defend** animation in all four cardinal directions, wired to real gameplay beats.
- **Carnage pass:** switchable weapons with separate ammo pools — pulse rifle / Ripper shotgun / Grinder chaingun / Longspur precision rifle plus four unlockable expansion arms — generated gore and arterial-blood VFX, persistent blood decals, gib bursts, crimson screen feedback and wet new combat audio. Stylised, gory, adult-oriented pixel violence.
- **Budget PixelLab art:** **1174.06682 generations total** across twenty-six passes — base pack 22 + directional/walk pass 22.56682 + attack/defend pass 32 + carnage pass 9 + Combat Systems pass 2 + Brood Ecology pass 2 (Shrieker + Burrower) + Armory pass 1 + **Expansion art pass 24** (6 biome ground swatches, 6 biome props, 3 hazard props, 3 POI sprites, 6 Armory icons) + **FALLOW CROWN campaign pass 9** (key art, ending art, Crown root-nest, four mission icons) + **Armory expansion pass 9** (four weapon icons, five armor icons) + **Mission map art pass 35** (7 terrain/route tiles, 13 building sprites; includes a 7-generation transparent-size regeneration batch) + **Advanced map-detail art pass 178** (4 building kits × 58 pieces, 18 road autotiles, 4 extended 30-tile cliff tilesets, 8 map-object props, 2 one-direction landmarks) + **Animation/VFX/static refresh pass 212** (96 `animate-with-text-v3` actor jobs 128, four `vfx` pro effects 24, 60 `edit-image-pixen` static refreshes 60) + **Illustration/ground completion pass 81** (three `edit-images-v2` Pro 512×288 illustrations at 25 each =75, six `edit-image-pixen` opaque ground swatches =6) + **Shrieker/Burrower animation pass 66** (two `generate-8-rotations-v3` rotation jobs =2 plus 48 `animate-with-text-v3` jobs =64) + **Interactive-object/ambient clip pass 23** (12 `animate-with-text-v3` jobs for 11 single-direction clip atlases) + **Isometric ground tile pass 100** (four flat 2:1 floor sets via create-tiles-pro =80, plus a rejected raised-block probe =20) + **Isometric structure pass 22** (13 create-image-pixen 2:1 3/4-view buildings, same map filenames and dimensions) + **Isometric props pass 10** (8 terrain props + boulder + spore pod via create-image-pixen; same paths/dimensions) + **Isometric player animation pass 66** (edit-image-pixen iso reference 1, generate-8-rotations-v3 1, 48 animate-with-text-v3 jobs 64) + **Isometric enemy animation pass 151** (5 edit-image-pixen refs, 5 rotation sheets costing 6, 100 animate-with-text-v3 jobs costing 140) + **Isometric object/ambient animation pass 34** (11 edit-image-pixen iso references costing 11, 12 animate-with-text-v3 jobs costing 23) + **Isometric combat VFX pass 30** (four /vfx pro jobs: orbital-impact 8, ichor-burst 8, gore-burst 8, blood-spurt 6) + **Isometric backgroundless cleanup pass 23** (10 props, 8 object references and 5 structures edited via edit-image-pixen; actor/object frames masked locally at zero API cost) + **Final object background regeneration 5** (spire, hazardGeyser, hazardSpores, sentinel, poiSurvey re-edited via edit-image-pixen; masks propagated to 38 frames). + **Visual upgrade pass 5.5** (five `/vfx` artist lite `game_pack:true` effects =5 generations; four iso-floor normal strips and one 32-frame player-idle OpenGL normal-map strip at lite 0.1 each =0.5 generations). The remaining balance is **0.1540693370400277**.
- **Desktop export:** Electron 45 window app for Windows/macOS/Linux. Windows portable EXE + ZIP are in `dist-desktop/`; a GitHub Actions matrix builds macOS DMG/ZIP and Linux AppImage/tar.gz. See [`desktop/README.md`](desktop/README.md).

![Initial gameplay HUD](captures/gameplay.png)

![Directional character pack — four characters × four directions × walk frames](captures/directional-pack.png)

![Attack and defend animation pack — all four actors](captures/action-pack.png)

![Carnage update in the live build — Ripper shotgun, gore bursts, blood decals and red screen feedback](captures/carnage.png)

![Campaign Director deployment board — pick operation, threat, conditions, weapon and Vanguard booster](captures/deployment.png)

![Armory — unlock armor classes with extraction Requisition](captures/armory.png)

![L-7 Longspur precision rifle in the live HUD](captures/longspur.png)

![Sector Ledger — original local campaign with six frontier worlds](captures/ledger.png)

![Ash Verge biome — warm ash haze over Morrow's Anvil](captures/ash-biome.png)

![Cobalt Frost biome — blue snow drift over Velvet Null](captures/tundra-biome.png)

![Generated world POIs — Survey Relay, Field Cache and Brood Clutch](captures/world-pois.png)

![Hatch Cull in the live build — four nests, Veteran threat and Ironhide condition](captures/hatch-cull.png)

![Silent Uplink in the live build — holding a relay ring with the PixelLab Sentinel Turret deployed](captures/uplink-sentinel.png)

![Three PixelLab Shriekers closing on Vanguard-01 during Hatch Cull](captures/shrieker.png)

![Burrower — dashed eruption telegraph and surfaced PixelLab sprite](captures/burrower.png)

## Campaign I — FALLOW CROWN (complete modest campaign)

**Open the Campaign dossier from the Operation Board → Campaign.** This is the first playable chapter of *THE LONG LEDGER*, adapted from [`docs/CAMPAIGN_STORYLINES.md`](docs/CAMPAIGN_STORYLINES.md) into four linked missions. Since revision 31 the Operation Board itself lists only these campaign missions — there is no separate generic free-play mission list. Sector Ledger liberation, directives, Armory and loadouts still work.

| # | Mission | World | Base operation | Difficulty | Conditions | Briefing hook |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | **QUIET SEED** | Kestrel-9 | Purge Protocol | Standard | none | Clear the spires above the bleeding seam; do not read the miners' names aloud |
| 2 | **THE FOUNDRY CHOIR** | Morrow's Anvil | Silent Uplink | Standard | Orbital Static | Hold relay rings and record what the foundry bells are answering |
| 3 | **RIPE CHIMNEY** | Cinder Reach | Dead Drop | Veteran | Spore Fog | Recover four spore-valve cores before the chimney opens |
| 4 | **FALLOW CROWN** | Cinder Reach | Hatch Cull | Veteran | Frenzied Brood | Burn four root-nests before the spore plume launches |

**RIPE CHIMNEY** is an original bridge mission added to the story bible's three-operation outline so the slice has four missions and uses all four existing mission loops.

### Operation Board — campaign-only mission selector

**Revision 31 removes the four generic mission cards (`Purge Protocol`, `Hatch Cull`, `Dead Drop`, `Silent Uplink`) from the Operation Board.** The `01 / OPERATION` panel now lists the four campaign missions directly:

| Operation Board card | State on a fresh profile | Unlocks after |
| --- | --- | --- |
| **QUIET SEED** | READY — selected by default | available from the start |
| **THE FOUNDRY CHOIR** | LOCKED — `COMPLETE QUIET SEED` | QUIET SEED completed |
| **RIPE CHIMNEY** | LOCKED — `COMPLETE THE FOUNDRY CHOIR` | THE FOUNDRY CHOIR completed |
| **FALLOW CROWN** | LOCKED — `COMPLETE RIPE CHIMNEY` | RIPE CHIMNEY completed |

Each card shows the campaign title, `OP-I-n` code, briefing and world name. Clicking an unlocked card selects it on the board; locked cards are disabled and their label names the prerequisite campaign mission. `startMatch` independently checks `isCampaignMissionUnlocked`, so locked missions cannot be launched through edited state. Completed missions remain selectable for replay.

The panel heading is now **`01 / CAMPAIGN PROGRESS`** with `FALLOW CROWN` beneath it. Above the mission cards, `#campaign-progress` shows `completed / 4`, a progress bar and either `NEXT MISSION` followed by the next unfinished campaign title or `CAMPAIGN COMPLETE`. Mission card footer lines show `READY` / `COMPLETE` alongside the world, so the section reads as a campaign tracker rather than a generic objective picker.

There is **one progression path now**: any deployment is a campaign mission. The campaign strip above the board shows the selected briefing and objectives, the deployment summary and HUD use the campaign title, and the selected mission's difficulty and conditions are fixed (their controls are disabled). The four simulation loops still exist internally (Quiet Seed uses the Purge loop, The Foundry Choir the Uplink loop, Ripe Chimney the Dead Drop loop, Fallow Crown the Hatch Cull loop) but their generic names are no longer presented as separate missions on the board or in the dossier metadata.

After a victory, **Again** rematches the same mission. Returning to the title and pressing **Begin Drop** selects the next unfinished campaign mission automatically; the Campaign dossier remains the place to read the full briefing, archive, memoranda and ending, or to replay a completed mission.

**Sector Ledger is now a local progress map, not the drop selector.** Clicking an unlocked world only moves the ledger's viewing focus; it does not change the selected campaign mission. Campaign victories still push the relevant world's liberation bar, liberating a world still unlocks the next supply link and pays 60 Requisition, and the Local Directive / Battle Tracker still record every extraction. The Ledger front remains frozen to campaign worlds (Quiet Seed → Kestrel-9, The Foundry Choir → Morrow's Anvil, Ripe Chimney and Fallow Crown → Cinder Reach).

### What the campaign adds

- **Campaign dossier** (`src/story.js` + `#campaign-screen`): campaign premise, driving question, mission list, selected briefing, per-mission objective checklist, victory memorandum, and a five-entry **Field Archive** background panel.
- **Campaign strip on the deployment board** showing the selected campaign operation, its briefing and objectives. The board's mission cards are the campaign missions themselves.
- **Sequential unlock progression** saved in `profile.campaign.completed`: only the next mission unlocks after the previous victory; completed missions can be replayed. Unlocking does not require prior Sector Ledger liberation, so the campaign is a complete standalone slice.
- **Mission briefings and objectives**: each of the four missions has its own narrative briefing, two or three explicit objectives and an after-action victory memorandum shown on the end screen.
- **Ending**: after the final victory, a **THE LEDGER REMAINS OPEN** epilogue overlay plays, followed by the normal after-action report; a hidden epilogue/next-chapter hook remains in the story bible.
- **Credits and attribution** (title screen → **Credits**, campaign ending → **View Credits**, plus [`docs/CREDITS.md`](docs/CREDITS.md)): original-work attribution, PixelLab art provenance and generation budget, Helldivers Wiki research-only attribution/no-affiliation notice, technology licences and thanks.
- **Four-language UI**: all new campaign UI, mission text, archive entries, ending copy and credits have English / 繁體中文 / 简体中文 / Deutsch translations in `src/i18n-catalog.js`.
- **Persistence migration**: older profiles gain `campaign: { completed: [] }` on load; existing saves are preserved.

![FALLOW CROWN campaign dossier](captures/campaign-dossier.png)

![Deployment board with the selected campaign briefing and objectives](captures/campaign-board.png)

![FALLOW CROWN campaign ending](captures/campaign-ending.png)

![In-game credits and attribution](captures/campaign-credits.png)

## Campaign Director — operations, loadouts and progression

**Begin Drop** opens the Operation Board before every deployment. Its 01 / Operation panel lists the four FALLOW CROWN campaign missions; on a fresh profile Quiet Seed is selected and Standard / Pulse Rifle / Field Standard are the starting configuration, so the first drop is one click away. The table below documents the four underlying simulation loops — their generic names are no longer selectable on the board.

| Operation | Objective | Base XP |
| --- | --- | ---: |
| **PURGE PROTOCOL** | Destroy 3 Brood Spires. Each 420 HP structure drops a sample and releases a 5-bug defender pack. | 100 |
| **HATCH CULL** | Burn 4 egg nests (150 HP each). Each nest cracks for a Skitter + Shrieker + Spitter pack. | 110 |
| **DEAD DROP** | Walk over 4 data caches scattered around the valley. Caches are non-solid; each also counts as a recovered sample. | 120 |
| **SILENT UPLINK** | Hold 3 relay rings for 8 seconds each. Progress climbs while Vanguard-01 stands inside and bleeds away outside; each completed relay drops a sample and alerts defenders. | 130 |

**Silent Uplink** is a hold-the-ring operation: a cyan progress ring, beacon count and `UPLINK A — HOLD 47%` HUD prompt show your progress. All three relays are live from the drop, so you can choose the order; leaving a ring slowly loses signal. Finishing a relay alerts Brood within 600 px and contributes a sample.

**Threat tiers** scale enemy health, enemy damage, wave tempo, wave pack size and XP. **Recruit** is 0.75× XP, 0.85× HP, 0.8× damage and 1.15× wave interval. **Standard** is the baseline. **Veteran** is 1.5× XP, 1.25× HP, 1.2× damage, 0.8× interval and +1 enemy per wave. **Legend** is 2× XP, 1.5× HP, 1.35× damage, 0.68× interval and +2 enemies per wave.

Pick **up to two tactical conditions**:

| Condition | Effect |
| --- | --- |
| **FRENZIED BROOD** | Ambient waves arrive 25% sooner and bring +1 Skitter. |
| **IRONHIDE SHELLS** | All Brood have +25% health. |
| **ORBITAL STATIC** | Orbital Lance and Resupply cooldowns +35%. |
| **SPORE FOG** | A thick purple haze and drifting spores limit visibility; nearby-hostile dots disappear from the minimap. |
| **DRY VAULTS** | Start every weapon with 25% less reserve ammo. Resupply still refills all three completely. |

**Loadout:** choose the VK-7 Pulse Rifle, MK-2 Ripper or M-90 Grinder as the weapon in hand when the pod lands (all three remain switchable). Choose one Vanguard booster:

| Booster | Unlock | Effect |
| --- | --- | --- |
| **FIELD STANDARD** | Rank 1 — Cadet | No modifier; clean baseline. |
| **BUTCHER** | Rank 2 — Vanguard | +35% gib chance. |
| **FLEETFOOT** | Rank 2 — Vanguard | Dash cooldown −25%, move speed +5%. |
| **FIELD MEDIC** | Rank 2 — Vanguard | +1 starting stim, +15 maximum HP. |
| **SCAVENGER** | Rank 3 — Sergeant | Enemy sample drop chance +50%. |

Ranks are **Cadet** 0 XP → **Vanguard** 120 → **Sergeant** 320 → **Specter** 650 → **Purger** 1,100. A successful extraction awards `mission base XP × threat multiplier × (1 + 0.15 per condition) + 5 XP per sample`; a failed drop still banks 30% of base mission XP. Progress is stored in `localStorage` under `orbital-purge-profile-v2` and is displayed on the board and after-action report. It is local to that browser/Electron profile — there are no accounts or cloud saves.

## Armory — suits, passives and Requisition

The deployment board's **Armory** button opens the armor locker. Armor is a build choice with a real passive, not a cosmetic; helmets and capes remain purely cosmetic (cosmetic wardrobe itself is not built yet). The selected suit and unlocked list are saved in the local profile.

| Suit | Class | Passive | Effect | Unlock |
| --- | --- | --- | --- | ---: |
| **VANGUARD ISSUE** | Medium | Steady Hands | Reload 15% faster; spread −10% | Free / default |
| **SABLE RUNNER** | Light | Fleetweave | Move speed +8%; dash cooldown −20% | 80 Requisition |
| **IRON BULWARK** | Heavy | Blast Padding | Damage taken −20%; move speed −8% | 120 Requisition |
| **CINDER VEIL** | Light | Ashwalker | Move speed +10%; reload 10% faster; spread −8% | 110 Requisition |
| **QUARRY WARDEN** | Heavy | Last Ledger | +25 maximum HP; damage taken −15%; move speed −6% | 160 Requisition |

Extractions bank **Requisition**: `round(base(req) × threat multiplier × (1 + 0.15 per condition))`, where base is `30 + mission XP base × 0.25` for a win and 5 for a failed drop. Requisition is displayed in the Armory and included in the after-action report. Purchases deduct it immediately, and there is no real-money currency — only the in-game unlock.

The **L-7 LONGSPUR** joins the arsenal on every drop and can be chosen as the starting weapon. It is a semi-automatic precision rifle: 8 / 48 ammo, 66 damage per shot, 0.36 s cadence, 1.8 s reload, 1,280 px/s rounds with a 1.05 s lifetime, very low spread, 45 knockback and a 0.075 s muzzle flash. Hold-to-fire discharges only one shot per trigger pull; release and click again for the next. It has its own PixelLab-generated icon and HUD state `PRECISION`. Use **`1` `2` `3` `4`** or wheel/Q to cycle.

### Weapon Rack — Batch I & II (four new arms)

The Armory now begins with a **WEAPON RACK** section. Four standard-issue guns are always owned; four new arms are unlocked through distinct routes, equipped from the rack, and then join the in-mission owned arsenal. Number keys **1–8**, Q and the wheel cycle only the weapons owned by this profile.

| Weapon | Role | Ammo | Damage / cadence | Mechanic | Acquisition |
| --- | --- | ---: | --- | --- | --- |
| **C-12 PYRE CARBINE** | Batch I — rapid incendiary carbine | 32 / 192 | 14 / 0.075 s | Bullets ignite: 3 damage/s for 2.4 s, refreshing on hit | **140 Requisition** in the Weapon Rack |
| **R-5 SPLITFANG** | Batch I — semi-auto rail marksman | 6 / 30 | 58 / 0.52 s | Rounds pierce up to two extra enemies | **150 Requisition + 4 samples** in the Weapon Rack |
| **T-8 RIPTIDE** | Batch II — rapid submachine gun | 40 / 200 | 9 / 0.045 s | Very high fire rate, wide 0.13 spread, light knockback | **Service Ledger at 16 Merit** (T-8 Riptide License; then equip from the Weapon Rack) |
| **X-9 GRAVEWARDEN** | Batch II — semi-auto grenade launcher | 4 / 20 | 78 / 0.8 s | 60 splash damage in a 92-radius blast on impact | **Campaign reward** — automatically awarded for completing FALLOW CROWN; no Requisition cost |

- Weapon icons are the new 64 × 64 PixelLab art pass in `assets/pixellab/armory-expansion/art/`. The weapon rack displays all eight cards, their icon, role tag, damage/ammo stats, acquisition type and action text (owned = EQUIP/EQUIPPED; locked = cost or requirement).
- Only owned weapons appear in the deployment loadout and in `game.weaponOrder`. A profile can select any owned gun as the starting weapon; `startMatch` falls back to the rifle if state references an unowned weapon.
- Balance: Pyre adds sustained burn to a slightly under-rifle bullet DPS at a 140 REQ one-time cost. Splitfang trades a slow semi-auto cadence and smaller magazine for line penetration at 150 REQ + 4 samples. The Riptide has the highest raw fire rate but wide spread, and is earned at the new 16-Merit Service Ledger tier. Gravewarden is a four-round launcher with slow reload/fire cadence and no direct store price — its reward is finishing the campaign. Existing standard-issue guns remain free so unlocks are optional build choices, not a paywall.
- Armor icons for all five suits come from the same pass and appear in the armor cards. **CINDER VEIL** and **QUARRY WARDEN** join the earlier three suits; `maxHpFlat` is applied before Field Medic and additive with its +15 HP, while damage/reload/spread/speed multipliers stack as usual.

### Cost and reward targets

| Unlock | Cost | Expected progression | Payout context |
| --- | ---: | --- | --- |
| Cinder Veil | 110 Requisition | ~2 Standard Quiet Seed victories | Standard Quiet Seed pays ~55 Requisition before sample/POI bonuses; Veteran uses the ×1.5 difficulty reward multiplier |
| C-12 Pyre Carbine | 140 Requisition | ~3 Standard victories | One-time permanent unlock; afterwards selectable from loadout |
| R-5 Splitfang | 150 Requisition + 4 samples | ~3 Standard victories plus sample pickups/drops | Adds a permanent piercing option alongside the 90-REQ Match Rounds attachment and 80/160-REQ suits |
| Quarry Warden | 160 Requisition | ~3 Standard victories | Most expensive suit; +25 max HP and −15% damage taken justify the premium over 120-REQ Iron Bulwark |
| T-8 Riptide | 16 Merit (Service Ledger) | ~8 Veteran-tier wins at 2 Merit each, or ~16 Standard-tier wins at 1 Merit each | Service Ledger uses lifetime Merit thresholds; the new tier sits after the 12-Merit Ledger Keeper title and is claimed once |
| X-9 Gravewarden | FALLOW CROWN completion | 4 campaign missions | Automatic reward, no Requisition cost; the ending remains the primary reward, the launcher is a post-campaign trophy that can be equipped immediately |

All costs are one-time profile unlocks. Requisition is never sold for real money, the only accelerants are gameplay extraction rewards, and no new weapon is required to finish the campaign.

The L-7 Longspur and all standard-issue guns keep their earlier stats. New weapon icons load through the new `assets/pixellab/armory-expansion/manifest.json` (uploaded by `tools/build-ember.mjs`).

### Weapon attachments

The Armory now carries one global weapon attachment slot, shared across every owned gun. Unlock with Requisition and equip one:

| Attachment | Cost | Effect |
| --- | ---: | --- |
| **FACTORY SETTING** | Free | No modifier |
| **RANGE FINDER** | 60 REQ | Weapon spread −20% |
| **MUZZLE BRAKE** | 70 REQ | Firing shake/recoil −35% |
| **MATCH ROUNDS** | 90 REQ | Weapon damage +10% |

The spread factor multiplies armor and biome factors; the recoil factor scales `_firePlayer` shake; Match Rounds scales every player projectile's damage. Attachments do not change orbital/sentry damage. The attachment is saved to the local profile and carried into the next drop.

### Ship modules

Extracted samples now bank into the local profile on victory. The Armory's module bay sells three permanent, always-on upgrades using **samples + Requisition**:

| Module | Cost | Effect |
| --- | --- | --- |
| **TARGETING LINK** | 6 samples + 60 REQ | Orbital Lance and Sentinel cooldowns −15% |
| **SUPPLY RIGGING** | 8 samples + 70 REQ | Resupply cooldown −15% |
| **REACTIVE PLATING** | 10 samples + 80 REQ | Damage taken −8% |

Modules are stored in `profile.modules` and applied in the `Game` constructor. They stack multiplicatively with armor/biome/condition multipliers (for example, Orbital Static 1.35 × Targeting Link 0.85). No real-money currency exists. The Armory shows the current Requisition total, banked sample count and the installed/equipped state of each item.

### Service Ledger — free Merit track

Extractions also earn **Merit** (1 for Recruit/Standard, 2 for Veteran/Legend, plus +2 for completing the weekly Local Directive). Merit unlocks a non-expiring, free **Service Ledger** in the Armory; rewards are claimed manually once their threshold is reached and never expire:

| Merit | Reward |
| ---: | --- |
| 2 | Muzzle Brake license |
| 4 | +200 Requisition |
| 6 | Supply Rigging module license |
| 8 | +300 Requisition |
| 10 | Targeting Link module license |
| 12 | Profile title: **LEDGER KEEPER** |

Licenses add the item to the same owned inventory as direct Requisition/sample purchases; they do not bypass the Armory's equip step for attachments. No real-money tier exists.

### Requisition Exchange — weekly local offers

The Armory also has a local, once-per-cycle **Requisition Exchange** with three original offers (one purchase each per week):

| Offer | Cost | Grant |
| --- | ---: | --- |
| **Sample Crate** | 80 Requisition | +3 banked samples |
| **Requisition Draft** | 3 samples | +50 Requisition |
| **Field Commission** | 100 Requisition | +25 Vanguard XP |

The exchange cycle is stored in `profile.exchange` and resets with the same UTC-week clock as the Local Directive. It is a resource sink/source inside the local profile, not a real-money store or global market.

![Service Ledger and weekly Requisition Exchange](captures/armory-service.png)

## Support stratagem loadout

The Operation Board Threat column includes a **SUPPORT LOADOUT** picker: choose any **2 of 3** support stratagems — **Orbital Lance**, **Resupply** or **Sentinel Turret** — for the drop. The default is the balanced `Orbital Lance + Resupply`; to bring the Sentinel you must give up one of the other two. Extraction is always appended to the HUD and is not part of the two-slot limit.

The selection is validated in both the UI and `Game` constructor, filters the HUD stratagem cards, and inactive codes are inert in the arrow-code matcher. The summary line shows the active supports. The chosen pair is held in the current deployment board state; it is not yet persisted as part of the saved profile.

## Sector Ledger — local campaign

The Operation Board's **Sector Ledger** button opens a local six-world campaign chain. It is deliberately **single-player and profile-local**: there is no shared Galactic War server, no invented player count and no online status. The original front names and supplied-link order are:

**KESTREL-9 → MORROW'S ANVIL → CINDER REACH → TALLOW GATE → VELVET NULL → THORNE'S WAKE**

Each world has its own sector, threat tag, descriptive brief, colour treatment and liberation bar (0–100%). A victory on the selected front adds `15 + threat tier × 5 + optional conditions × 5` liberation — 25% for a clean Standard Purge Protocol, 30% on Veteran, up to 35% with conditions. A liberated world unlocks the next front in the chain, pays **60 Requisition**, and automatically becomes the suggested next front. Defeat adds no liberation. The selection is carried into the game, briefing and after-action meta line; the after-action progress panel reports the ledger gain and any liberation bonus.

All ledger state lives in the same local profile under `ledger.selected` and `ledger.liberation`, with a migration that fills missing worlds at 0% so existing saves keep working. The six planet orbs are CSS art (not claimed as PixelLab assets); no gameplay or economy is tied to real money.

### Local Directive

The Sector Ledger also shows an offline weekly **Local Directive**. The cycle is computed from UTC weeks since 2024-01-01; a deterministic hash picks one of five original directives: **Clean Sweep** (3 extractions), **Sample Drive** (12 extracted samples), **Brood Cull** (140 kills at extraction), **Shift the Front** (60% local liberation) or **Veteran Contract** (2 extractions at Veteran+). Winning drops add progress; a completed directive automatically pays **+60 XP / +80 Requisition** (Veteran Contract: **+80 XP / +100 Requisition**) once per cycle. It is local-only and resets when the week cycle changes; it does not invent community totals.

### Battle Tracker

The **Battle Tracker** panel records the last 12 results in this profile: `Extraction` or `Signal lost`, world, mission and difficulty, with local timestamps. It is a personal log, not the global historical archive. Both panels are stored in `profile.directive` and `profile.battleLog` with migration defaults, and the after-action report shows directive progress.

## Biomes and mission-specific maps

**World size: 3600 × 2400** (2.1× the former 2400 × 1700 area), boundary margin 56, landing zone at **1800, 2140** with radius 108.

The deterministic world generator (`src/worldgen.js`) now owns four mission-specific battlefield grammars instead of selecting a reused layout from a world pool. Every drop returns terrain zones, rectangular structures/walls, seeded rocks, decor, objective anchors, POIs, hazards, `enemyPlan` (garrisons + routes), `wavePlan`, landing zone and map name. The simulation and renderer read those data; they do not read the legacy fixed rock arrays.

| Biome | World | Visual treatment | Field rule |
| --- | --- | --- | --- |
| **BASALT CANYON** | Kestrel-9 | Violet/teal canyon ground | Baseline |
| **ASH VERGE** | Morrow's Anvil | Warm rust tint, ash haze/motes | Reload +15% slower |
| **BASALT CALDERA** | Cinder Reach | Ember tint, rising sparks, dark red vignette | Dash cooldown +10% |
| **STONEWATCH HIGHLANDS** | Tallow Gate | Pale stone/dust tint, dust flecks, mountain haze | Reload +5% slower |
| **COBALT FROST** | Velvet Null | Cool blue tint, falling snow, frost vignette | Dash cooldown +20% |
| **VERDANT MIRE** | Thorne's Wake | Green spore haze and drifting spores | Nearby hostile minimap dots hidden |

### Four mission battlefields (revision 37)

| Mission | Map | Terrain | Buildings / barriers | Tactical route and enemy plan |
| --- | --- | --- | --- | --- |
| **QUIET SEED** | **BLEEDING SEAM** | Zig-zag mined canyon; two **highGround** ledges (+4% speed) and a service road (+6%); rock walls flank the entire winding route | 6 structures: mineworks, pump houses, bunker; dense rock chokepoints around three staggered Spires | 9 garrison (6 Skitter + 3 Spitter) + 3 Skitter patrols = **12 initial**; canyon-swarm waves 5.6s base / 0.62s step, Shrieker flankers after the first kill, early Spitters, late Brutes |
| **THE FOUNDRY CHOIR** | **BELLWORKS** | Industrial block plan with paved road courtyards (+4–5% speed); long sight lines between buildings and narrow alleys | 13 structures: 2 foundry halls, boiler house, 2 annex blocks, 2 gatehouses, 6 cargo cover blocks | 9 garrison + 2 Brute gatekeepers + 2 Skitter patrols = **13 initial**; foundry-choir waves 6.4s base, early Spitter support, higher Brute chance, Burrowers from the side lanes |
| **RIPE CHIMNEY** | **CALDERA CISTERN** | Two broad lava channels (0.6× movement speed) split west / central / east banks; four hatched bridges restore normal speed; northern highGround island | 5 structures only: 3 pump houses, a cistern and a survey post; sparse hard cover, long open firing lanes | 4 Skitter nest guards, 2 Spitters, 2 Burrowers + 2 Shrieker patrols + 2 Skitter patrols = **12 initial**; open-skirmish waves 5.9s base, strong Shrieker (42%) and Burrower (22%) pressure, routes split by bridges |
| **FALLOW CROWN** | **CROWN ROOTWORKS** | Great highGround fortress; outer moat channels split by a central bridge; 14 root-wall segments form four U-shaped bunkers around the root-nests plus outer gate walls | 17 structures: 14 root-wall segments, crown-core temple block, 2 root bastions; dense concentric cover | 4 Skitter + 4 Spitter nest guards, 2 Brute gatekeepers, 1 Burrower + 2 Shrieker patrols = **13 initial**; root-siege waves 5.3s base with 3 base enemies, early Spitters, later Brutes and heavier Burrower pressure |

Terrain directly changes play: **channel** zones multiply player/enemy ground speed by 0.6; a **bridge** cancels the channel penalty; **highGround** gives +4% and **road** +4–6%. Rectangular structures are solid for movement, block bullets and acid, steer enemy pathing and show as footprints on the minimap. Rocks remain circular solid boulders. Each mission has its own shape signature, map name and minimap silhouette; seeds still vary rocks, decor, POIs and hazards.

Camera/minimap: at 1440 × 900 the adaptive zoom is about **0.818** so the visible area stays useful while the 3600 × 2400 field is larger; zoom is clamped to 0.72–0.86 for smaller/larger windows. The minimap uses a 240 × 160 world aspect mapped to a 480 × 320 canvas, draws structure block footprints and shows nearby hostiles out to 1040 px. Boundary clamping uses the world's 56 px margin throughout movement, bullets, spawns and camera.

### Seeded environmental hazards

Every world maps to a seeded hazard set; zones are placed clear of objectives, POIs, boulders and LZ. They are local environmental zones, not attacks owned by any enemy, and damage uses the normal armor/module damage-taken pipeline (so Reactive Plating reduces it).

| Hazard | Worlds placed | Radius | Cycle | Effect |
| --- | --- | ---: | --- | --- |
| **THERMAL VENT** (`geyser`) | Anvil ×1, Cinder ×2, Tallow ×1 | 96 px | 10 s cycle · 2.2 s warning · 1.4 s active | 15 damage/s while inside active ring |
| **CRYO SEAM** (`cryo`) | Tallow ×1, Velvet ×2 | 104 px | 12 s cycle · 2.6 s warning · 1.6 s active | 10 damage/s while inside active ring |
| **TOXIC SPORE BANK** (`spores`) | Thorne ×2 | 108 px | Continuous | 4.5 damage/s while inside |
| Basalt Canyon | Kestrel | — | — | Tutorial-safe baseline: no hazards |

Each zone gets a seeded phase so they do not fire in lockstep. Rendering draws a faint idle circle, dashed warning ring and bright active core with a text label; procedural rings are placeholders until PixelLab hazard props are generated. The live Cinder capture below shows an active Thermal Vent.

![Active Thermal Vent on Cinder Reach](captures/hazard.png)

### Optional POIs

`generateWorld()` places three optional places of interest per drop, clear of objective anchors, the LZ, boulders and decor. They are marked by small cyan/green rings on the minimap and do not gate extraction.

| POI | Interaction | In-mission reward | Extraction reward |
| --- | --- | --- | --- |
| **Survey Relay** | Stand in its 46 px cyan ring for 2.2 s; leaving bleeds progress | +25 score | +10 XP, +10 Requisition |
| **Field Cache** | Walk over it; auto-opens | +1 stim (capped at max), +20% reserve for every gun, +20 score | +10 XP, +10 Requisition |
| **Brood Clutch** | Destructible sac; 70/90/110/130 HP by Recruit/Standard/Veteran/Legend; supports rifle/pellet/energy shots, grenades, Orbital and turret fire | Two Brood Skitters burst out, two samples scatter, +35 score | +10 XP, +10 Requisition |

All POI XP/Requisition bonuses only bank on a successful extraction. Events drive the existing HUD alert stream (`poiFound`). Dedicated biome-specific POI sprites/props are still pending PixelLab generation; the current visuals reuse spore-pod/supply-pod sprites plus procedural markers.

**Expansion PixelLab art:** 24 new assets generated in the expansion pass replace the placeholder look: six tiled 64 px biome ground swatches (one per biome), six top-down biome props, three 96 px hazard props (Thermal Vent, Cryo Seam, Toxic Spore Bank), three dedicated POI sprites (Survey Relay, Field Cache, Brood Clutch) and six Armory icons for attachments/modules. The runtime tiles the ground swatch beneath the existing map palette (alpha 0.34), draws biome props for decor, draws hazard props inside the procedural warning/active rings and uses dedicated POI sprites. Transitions, biome haze/tint, warning rings and the underlying canvas rills remain procedural; no claim of a full authored multi-tile terrain set is made. See [`docs/EXPANSION_STATUS.md`](docs/EXPANSION_STATUS.md) for the asset pass inventory.

The selected mission's world biome name appears in the Operation Board summary, the Sector Ledger card, and the deployment alert. Biome rules combine multiplicatively with armor (for example, Ash Verge turns Vanguard Issue's 0.85 reload multiplier into 0.9775). Biome layers draw beneath the DOM HUD; Spore Fog can still stack as a tactical condition.

## Mission loop — Purge Protocol (default)

1. **Drop** at the generated landing pad in the south of Sector 7G with the four-weapon loadout, 2 stims and 3 frags.
2. **Close on a Brood Spire.** Guards idle around each objective and wake when you approach or fire. Ambient wave spawns start after a short grace period.
3. **Destroy all three Spires** at their generated objective anchors. Every broken Spire makes future waves larger and faster.
4. **Call Extraction.** The `↑ ↑ ↓ ↓` code is locked until all three are ash. Once entered, a dropship is 22 seconds out and every living hostile is alerted.
5. **Hold the landing ring.** When the dropship arrives, stand inside the original drop-zone ring to complete the mission. If Vanguard-01 reaches 0 HP first, the run is a loss.

Samples from Brutes and Spires are optional score. The HUD/minimap keeps the remaining Spires, their distance, the drop zone and nearby hostiles in view; off-screen markers point to objectives.

## Controls

| Input | Action |
| --- | --- |
| **W A S D** | Move |
| **Mouse** | Aim the active weapon; the trooper's four-way facing follows the cursor |
| **Left mouse (hold)** | Fire the active weapon |
| **1 / 2 / 3 / 4** | VK-7 pulse rifle / MK-2 Ripper shotgun / M-90 Grinder chaingun / L-7 Longspur precision rifle |
| **Q**, **Shift+Q** or **mouse wheel** | Cycle active weapon |
| **R** | Reload the active weapon from its own reserve |
| **Space** | Dash in the movement direction (short i-frames; 1.25 s cooldown) |
| **G** | Throw a frag toward the cursor (0.68 s fuse, 88 px blast radius, self-damage) |
| **H** | Use a stim (48 HP, up to 3 held) |
| **Arrow keys** | Enter stratagem codes — ↑ → ↓ ←, separate from WASD movement |
| **Left mouse while armed** | Mark an Orbital Lance target (reticle shows the 108 px blast radius) |
| **Right mouse / Esc** | Cancel Orbital targeting / pause the mission |
| **P / Esc** | Pause or resume |
| **M** | Toggle all audio |
| **Enter** on title / operation board | Open the Operation Board / launch the selected drop |

`Esc` while paused returns to play; the pause dialog also has Field Manual, Restart Drop and Abort to Menu. The manual is available from the title and pause screens. `Esc` on the operation board goes back to the title; Enter there launches the selected loadout.

## Weapons

The four standard-issue guns are in the loadout from the drop; unlocked expansion arms join the owned arsenal. They keep separate magazines and reserves; switching cancels a reload, and Resupply refills every owned gun. The HUD weapon panel swaps its generated icon, name, ammo, fire-mode tag and reload bar when you switch.

| Weapon | Magazine / reserve | Damage & handling | Gore bias |
| --- | --- | --- | --- |
| **VK-7 Pulse Rifle** | 24 / 144 | 24 dmg automatic; 0.125 s cadence, 1.25 s reload. Balanced all-rounder. | Baseline |
| **MK-2 Ripper** | 7 / 42 | 7 pellets × 14 dmg, 0.19 rad spread, 0.62 s pump cadence, 1.7 s reload, short 0.34 s pellet life, knockback. Point-blank shredder. | +58% gib chance on Skitter/Spitter, +25% on Brute |
| **M-90 Grinder** | 80 / 320 | 13 dmg heavy automatic; 0.06 s cadence, 0.085 rad spread, 2.6 s reload, 1,100 px/s bullets, 0.8 s life. Hold the trigger. | +26% gib on Skitter/Spitter, +12% on Brute |
| **L-7 Longspur** | 8 / 48 | 66 dmg semi-automatic precision rifle; one shot per trigger pull, 0.36 s cadence, 1.8 s reload, 1,280 px/s rounds, 0.012 rad spread, 1.05 s life, 45 knockback. | Gore factor 1.6; default gib roll |

The Ripper's seven pellets each count toward accuracy; the Grinder fires 16.7 rounds/s and visibly churns the HUD reserve; the Longspur's trigger latch requires release between shots. A `shot` event includes the active weapon id so the Web Audio layer gives each gun its own report (the Longspur reuses the pulse-rifle report pitch until a bespoke cue is added).

## Gore, blood and gibs

The Carnage pass is deliberately gory, stylised pixel violence for an adult audience. It remains insects-versus-power-armour fiction; there is no realistic human-on-human violence.

- **Every kill** fires the generated lime **ichor-burst** plus the generated crimson **blood-spurt** VFX, sprays crimson and toxic-lime sparks, and leaves a persistent generated **blood-pool** decal where the body fell.
- **Dismemberment/gib roll** is deterministic per seed. Orbital Lance and frag kills always gib. The Ripper adds +58% gib chance on Skitter/Spitter (+25% on Brute); the Grinder adds +26% / +12%; the rifle has baseline 10% / 16% / 28% by species. A gib spawns the 9-frame generated **gore-burst** (chunks, viscera, chitin and blood), adds an ichor decal, extra crimson sparks, a bigger screen shake and a deeper wet-squelch audio layer. `stats.gibs` records the count.
- **Wounded Vanguard:** every hit spawns arterial blood at the player, crimson particles and a blood decal. The generated blood-spurt also fires on death, followed by a gore burst and a large pool. The screen gets a red edge flash on each hit and a pulsing dark-red vignette below 35 HP.
- **Persistence:** up to 220 decals are kept per mission and rendered under characters (the world remains readable); they reset on rematch. The blood/gore VFX are short-lived world-space animations layered above characters.
- **Audio:** kills got a low wet burst, gibs add a three-layer squelch/thump, and the Ripper/Grinder have distinct gunshots. All are procedural Web Audio; no sound files were added.

## Stratagem uplink

Codes are read as the latest arrow inputs and fire immediately on a complete suffix match. Inputs are buffered up to four arrows; a full code clears the buffer even if it is denied by cooldown or objective lock.

| Stratagem | Code | Cost / lock | Effect |
| --- | --- | --- | --- |
| **ORBITAL LANCE** | `↑ → ↓` | 18 s cooldown; armed after code entry, cooldown starts on confirmation | A 1.0 s delayed, 108 px-radius strike for 190 damage to enemies and 125 to Spires/nests (caches are immune and handled by walking over them). **42 self-damage** inside the ring. |
| **RESUPPLY** | `↓ ↓ ↑ →` | 30 s cooldown | Canister lands on your position after 0.85 s; refills the current magazine and reserve to 24 / 144, adds +1 stim and +1 frag (capped at 3 each), and clears a reload. |
| **SENTINEL TURRET** | `↓ → ↑ ↓` | 24 s cooldown | Drops a PixelLab sentinel beside Vanguard-01 for 24 s. It rotates to the nearest hostile within 520 px, fires 15-damage rounds every 0.17 s (150 rounds) and does not count toward player accuracy. |
| **EXTRACTION** | `↑ ↑ ↓ ↓` | Locked until all primary objectives are cleared; one call per mission | Starts a 22 s dropship countdown at the original landing ring. All living enemies are alerted and waves arrive quicker. |

The right-hand uplink shows each icon, code, status (`READY`, cooldown seconds, `LOCKED`, `INBOUND`, `TARGETING`, `ON STATION`) and the current four-slot input buffer.

## Enemies and hazards

| Enemy | HP | Behaviour |
| --- | --- | --- |
| **Skitter** | 26 | Fast melee swarmer; 8 damage per bite. Dies to two rifle hits. |
| **Spitter** | 52 | Keeps ~255 px range and lobs 13-damage acid orbs (2.15 s attack cooldown). Projectiles collide with rocks and Spires. |
| **Brute** | 240 | Slow armored charger. A red dashed lane telegraphs its 0.55 s windup; then it charges for up to 0.43 s at 545 speed for 26 damage. Three-second effective cooldown. Always drops a sample. |
| **Shrieker** | 32 | Fast winged Brood (168 speed, 7 damage per dive, 0.62 s attack cooldown) that ignores boulders and Spires, weaving directly toward Vanguard-01 with a hover bob. Nests release one in their defender pack; from after the first cleared objective, ambient wave slots can roll a Shrieker at 20%. Rarely drops a sample. |
| **Burrower** | 120 | Subterranean ambusher (138 speed while tunnelling, 14 bite damage). It moves underground untargetable, then marks a 72 px dashed ring with a 1.15 s warning and erupts for 21 damage. It is vulnerable for 4.2 s after surfacing before digging again (3.0 s). Drops a sample at 50%. One seeds the initial guards in Dead Drop and Silent Uplink; from after the second cleared objective, specialist wave slots can roll it at 22%. |

Maps carry mission-specific cover: 56 rocks and 6 mining/pump bunker structures in Bleeding Seam; 30 rocks and 13 foundry buildings/covers in Bellworks; 34 rocks and 5 pump/cistern/survey structures in Caldera Cistern; 38 rocks and 17 root-wall/core/bastion pieces in Crown Rootworks. Rocks are circular solid obstacles; structures are solid rectangles for movement, bullets and acid, and steer enemy pathing.

Mission plans replace the old single wave formula. Wave `style`, base interval, interval step, count base/max, flanker chance and starting point, support types and Burrower chance live in `world.wavePlan`: canyon-swarm, foundry-choir, open-skirmish and root-siege. Initial garrisons always match their map: 12 / 13 / 12 / 13 enemies with 3 / 2 / 4 / 2 moving patrols. Patrol units follow 3–4 point seeded routes around open map landmarks; alerted units switch to normal chase/attack behaviour. Difficulty, Frenzied Brood and extraction still scale timers/counts; the cap remains 68.

## Languages and localization

ORBITAL PURGE now supports four display languages:

| Code | Language | Selector label |
| --- | --- | --- |
| `en` | English | English |
| `zh-Hant` | Traditional Chinese | 繁體中文 |
| `zh-Hans` | Simplified Chinese | 简体中文 |
| `de` | German | Deutsch |

The **LANGUAGE** selector appears in the title screen and in the pause menu. It applies instantly and is stored in `localStorage` under `orbital-purge-language-v1`; `document.documentElement.lang` is kept in sync (`zh-Hant`, `zh-Hans`, `de`, `en`). English remains the default.

Implementation:

- `src/i18n.js` — language state, persistence, DOM localization, attributes and a `MutationObserver` for gameplay text rendered after a language change.
- `src/i18n-catalog.js` — English source strings mapped to Traditional Chinese / Simplified Chinese / German, plus regex patterns for generated strings (numbers, rewards, alerts, HUD counters and composite labels separated by `//`, `·` and `+`).
- `src/renderer.js` — canvas labels (hazards, POIs, sentries, burrow warnings, orbital targeting and sector marks) use the translation helper.
- Static browser-DOM coverage was checked against all extracted text nodes and accessibility attributes; the E2E run switches title → board → HUD through `zh-Hans`, `de` and `zh-Hant`, asserts translated mission names/summary, and returns to English before the existing flow.

Internal ids, data attributes, item keys, storage keys and control bindings stay English; only displayed strings are translated. To add a language or a new UI string, add the English source key plus translations to the catalog (or a regex pattern for generated composites). This pass covers UI, prompts, descriptions, alerts, announcements, manual, armory, progression, ledger and end report; no localized audio was added.

![Simplified Chinese title screen](captures/i18n-title-zh-Hans.png)

![Simplified Chinese Operation Board](captures/i18n-board-zh-Hans.png)

## Project layout

```text
orbital-purge/
  index.html, styles.css       pixel-poster shell, HUD, manual, pause, reports
  src/directions.js            angle → east / south / west / north facing helper
  src/directional-assets.js    GENERATED runtime map of the four character atlases
  src/carnage-assets.js        GENERATED gore/blood VFX metadata + icon/art paths
  src/config.js                tunables, map coordinates, enemy defs, weapons, codes
  src/sim.js                   deterministic Game class; no DOM/browser imports
  src/renderer.js              Canvas terrain, sprites, VFX sheets, minimap, HUD markers
  src/audio.js                 fully procedural Web Audio engine (no sound files)
  src/main.js                  asset loading, input, HUD sync, game flow
  src/i18n.js                  language state, persistence, DOM translation + MutationObserver
  src/i18n-catalog.js          English → 繁體中文 / 简体中文 / Deutsch strings and regex patterns
  server.mjs                   zero-dependency local static server
  desktop/main.cjs             Electron window, loopback asset server, menu, navigation guard
  desktop/launch.mjs           desktop dev launcher (strips ELECTRON_RUN_AS_NODE)
  desktop/README.md            Windows/macOS/Linux build and signing instructions
  desktop/build-resources/     app icon PNG/ICO derived from the PixelLab emblem
  dist-desktop/                built Windows exe/zip (generated, gitignored)
  assets/pixellab/             PixelLab outputs + prompt/usage manifest + previews
  tools/pixellab-assets.{json,mjs}   budget art generator with resume and dry-run
  tools/pixellab-directions.mjs     directional rotations + PixMiniMax walk generator
  tools/pixellab-actions.mjs        attack + defend PixMiniMax generator
  tools/pixellab-carnage.mjs        weapon icons, blood decal, lite gore/blood VFX
  tools/pixellab-support.mjs        Sentinel Turret icon + deployed-sentry sprite
  tools/pixellab-enemies.mjs        Shrieker + Burrower enemy sprites
  tools/pixellab-armory.mjs         L-7 Longspur precision-rifle icon
  tools/compose-sprites.py          exact-size RGBA frame strip compositor
  tools/compose-character-atlas.py  four-row walk atlas compositor
  tools/compose-combat-atlas.py     twelve-row combat atlas compositor
  tools/write-directional-runtime.mjs  generated runtime-state exporter
  tools/build-ember.mjs        esbuild single-script bundle → Ember upload/validate/publish
  tests/sim.test.mjs           41 Node unit tests
  tests/e2e.mjs                real Chrome + CDP interaction test
  tests/cdp-client.mjs         dependency-free minimal CDP client
  tests/balance-probe.mjs      autopilot that completes full missions on 5 seeds
```

The simulation owns all game state. Rendering reads it; input calls small methods such as `setMove`, `setAim`, `setFiring`, `dash`, `startReload`, `throwGrenade`, `inputArrow` and `callOrbital`. `Game.step(dt)` never reads wall-clock time, DOM or Math.random: seeded `mulberry32` drives drops, wave placement and enemy variation. Events are drained by the browser layer for audio, toasts, announcements, stats and end screens. This is what lets the Node tests, balance probe and browser use exactly the same rules.

## PixelLab budget art

### Base pack (first pass)

All bitmap art in the game — characters, enemies, environment objects, title illustration, UI icons and VFX — was generated with PixelLab v2. No third-party game sprites, photos or downloaded audio are used.

| Category | Assets | Settings | Generations |
| --- | --- | --- | ---: |
| Characters | `player`, `skitter`, `spitter`, `brute` | Pixen, `low detail`, `high top-down`, transparent background; 48–96 px | 4 |
| Objects | `hive-spire`, `drop-pod`, `dropship`, `supply-pod`, `sample`, `boulder`, `spore-pod` | Pixen, `low detail`, 48–128 px, transparent | 7 |
| Title illustration | `title-art` | Pixen, `low detail`, 512 × 288, opaque | 1 |
| UI icons | `orbital`, `resupply`, `extraction`, `stim`, `ammo`, `sample`, `grenade`, `emblem` | Pixen, `low detail`, 64 × 64, transparent | 8 |
| VFX | `orbital-impact`, `ichor-burst` | `POST /vfx`, artist `lite`, one-shot, transparent PNG sheet + GIF + JSON | 2 |
| **Total** | **22 assets** | | **22** |

**Base-pack budget:** started at **1137.220889337044** generations and ended at **1115.220889337044** — exactly **22 generations** spent. Only the cheapest Pixen detail tier and the `lite` VFX artist were used for this first pass. Balance and request metadata are recorded in the manifest; the API key was never written to disk.

### Directional animation pass

The four actor/NPC sprites — **Vanguard trooper**, **Skitter**, **Spitter**, **Brute** — were extended from one east-facing Pixen still each into a complete top-down directional set:

| Step | Endpoint / settings | Jobs | Generations |
| --- | --- | --- | ---: |
| Eight-view rotation from the existing east-facing reference | `POST /generate-8-rotations-v3`, `first_frame_direction: "east"`, transparent, seed | 4 (player=1, skitter=1, spitter=1, brute=2) | 5 |
| Walk loops | `POST /animate-pixminimax`, `frame_count: 8`, `high top-down`, all four cardinal `direction` captions, no prompt enhancement | 16 (four directions × four characters, 1 each) | 16 |
| **Paid asset jobs** | | **20** | **21** |
| Exploratory direction checks | eight `POST /image-to-text` classification questions | 8 | 0.56682 |
| Unused named-direction pilot | one `POST /create-character-v3` reference-mode pilot (lower-detail 4-way set, not shipped) | 1 | 1 |
| **Directional pass total** | | | **22.56682** |

- Balance at start of this pass: **1115.220889337044**.
- Balance after the final animation settled: **1092.654069337044**.
- Pass spend (paid assets + research questions + unused pilot): **22.56682 generations**. Paid asset jobs alone: **21**.
- **After the directional pass: 44.56682 generations spent; 1092.654069337044 remaining.**

Artifacts:

- [`assets/pixellab/directions/manifest.json`](assets/pixellab/directions/manifest.json) — per-character provider job IDs, seeds, usage, file hashes, frame sizes/counts, prompt text, the verified direction-index mapping, exploration cost notes and balance. `jobs/` inside that folder holds the sanitized PixelLab job records.
- [`src/directional-assets.js`](src/directional-assets.js) — GENERATED runtime mapping from character → atlas path / cell / direction order / per-state row block, frame count and fps. Both the standalone build and the Ember bundle import it directly. After the attack/defend pass it points at each actor's combat atlas.
- `assets/pixellab/directions/<character>/stills/{east,south,west,north}.png` — 16 cardinal stills.
- `assets/pixellab/directions/<character>/walk/{east,south,west,north}.png` — **16 horizontal walk strips × 9 frames = 144 frames**. `frame_count: 8` on PixMiniMax returns the input frame plus 8 generated frames; all 9 play as the loop. Frame sizes: player 64, skitter 48, spitter 64, brute 96. Looping speeds: 11 / 15 / 8 / 7 fps.
- `assets/pixellab/directions/<character>/atlas.png` — intermediate walk atlases packed by `tools/compose-character-atlas.py`: 4 direction rows; column 0 is the still and columns 1–9 are the walk cycle. The combat atlases below supersede these at runtime.
- `assets/pixellab/directions/<character>/rotations/raw-0..7.png` — raw eight-rotation results, kept for provenance; not shipped in the game.
- [`captures/orbital-purge/directional-pack.png`](captures/directional-pack.png) — preview showing all four directions and sample walk frames for each character.

The v3 rotator returned an array for this account. Comparing it with an independently named `create-character-v3` pilot showed the order for an east-facing reference is `[east-source, east-generated, north-east, north, north-west, west, south-west, south]` — the two east frames are the original plus a generated same-facing variant, and a separate south-east frame is not returned. The four verified cardinal indices used are **east 0, north 3, west 5, south 7**. Only those four are shipped. A separate pilot that regenerated four views under a named character lowered the detail level and was intentionally discarded; its cost is still included above.

Runtime behaviour:

- `src/directions.js` quantizes `atan2(dy, dx)` to the nearest cardinal. The player's angle is the exact mouse-aim vector; enemies use their current facing/target angle (Spitters keep facing the target while strafing, Brutes face their charge lane).
- `Renderer._drawCharacter` picks the direction row from the angle, uses column 0 (the generated still) while an actor is idle and columns 1–9 while `player.moving` / `enemy.moving` is true. Enemy walk cycles are phase-offset so a swarm does not march in lockstep. The later attack/defend pass overrides the walk row while an action timer is active.
- The former single-sprite rotation path (`ctx.rotate`) remains only as a fallback if directional assets are absent. The rendered sizes were nudged up slightly (player 60, Skitter 40, Spitter 52, Brute 84) for readability; hitboxes and simulation tuning are unchanged.

To regenerate or resume the directional pass:

```powershell
$env:PIXELLAB_API_KEY = '<your key>'
npm run art:directions --prefix orbital-purge
# optional: node orbital-purge/tools/pixellab-directions.mjs --only player
```

The generator skips completed stills/animations, resumes any `processing` job id from the manifest, writes `src/directional-assets.js`, and uses `tools/compose-sprites.py` plus `tools/compose-character-atlas.py` (Pillow) to assemble the frame strips and final atlases. The same API key is only read from the environment.

### Attack + defend pass

Each actor received a custom PixMiniMax **attack** and **defend** motion in all four cardinal directions, started from that direction's generated still:

| Animation | Per-character motion | Settings | Jobs | Generations |
| --- | --- | --- | ---: | ---: |
| **Attack** | Player: aimed rifle burst with muzzle flash and recoil. Skitter: mandible bite lunge. Spitter: acid sac pulse + snout spit. Brute: heavy claws-forward charge/melee. | `POST /animate-pixminimax`, `frame_count: 8` → 9 returned frames, `high top-down`, transparent, all four directions | 16 | 16 |
| **Defend** | Player: quick evasive guard/brace used for the dash. Skitter: hit hunker. Spitter: hit tuck. Brute: heavy windup brace. | `POST /animate-pixminimax`, `frame_count: 4` → 5 returned frames, same captions and four directions | 16 | 16 |
| **Total** | | | **32** | **32** |

- Action-pass balance: **1092.654069337044 → 1060.654069337044**, exactly **32 generations** for 32 paid jobs.
- **All three passes combined: 76.56682 generations spent; 1060.654069337044 remaining.**
- New files: `directions/<character>/actions/attack/<direction>.png` — **16 attack strips × 9 frames**; `directions/<character>/actions/defend/<direction>.png` — **16 defend strips × 5 frames**. Frame sizes match the actor: 64 / 48 / 64 / 96 px. Fps: attack 12 / 14 / 10 / 10; defend 16 / 16 / 12 / 10 for player / Skitter / Spitter / Brute.
- New runtime files: `directions/<character>/combat-atlas.png` — **4 atlases, 12 rows × 10 columns each**: rows 0–3 idle/walk, rows 4–7 attack, rows 8–11 defend, with east/south/west/north inside each state block. Sizes: player 640 × 768, skitter 480 × 576, spitter 640 × 768, brute 960 × 1152. The browser still fetches only one PNG per actor.
- [`captures/orbital-purge/action-pack.png`](captures/action-pack.png) — preview of every attack/defend strip (east-facing; all four directions exist). [`captures/orbital-purge/attack-live.png`](captures/attack-live.png) is a live Ember firing capture.

How the actions are driven (visual timers only — damage/cooldowns are unchanged):

- **Player:** firing refreshes the attack timer; dash refreshes the defend/evade timer. Attack loops while the trigger is held, then falls back to walk or idle.
- **Skitter:** a bite triggers attack; surviving a hit triggers the defensive hunker.
- **Spitter:** each acid shot triggers attack; surviving a hit triggers the defensive tuck.
- **Brute:** entering the charge plays attack (melee hits also refresh it); the telegraphed windup plays the defensive brace.
- `Renderer._drawCharacter` state priority is **defend → attack → walk → idle** using the generated frames. At the 0.125 s rifle cadence, the player attack timer stays refreshed so a held burst plays continuously; a new burst after the timer expires starts from frame 0. Timers live in `src/config.js` (`ACTION_TIMERS`) and are decremented deterministically in `src/sim.js`.

Regenerate/resume the action pass after the directional pass:

```powershell
$env:PIXELLAB_API_KEY = '<your key>'
npm run art:actions --prefix orbital-purge
# optional: node orbital-purge/tools/pixellab-actions.mjs --only skitter
```

`pixellab-actions.mjs` skips completed jobs, resumes `processing` job ids from the manifest, composes strips via `compose-sprites.py`, builds each actor's combat atlas via `compose-combat-atlas.py`, and calls `write-directional-runtime.mjs`. Per-action job ids, seeds, usage, fps, frame counts, hashes, `actionBudget` and the atlas layout are recorded in the same [direction manifest](assets/pixellab/directions/manifest.json).

### Carnage pass

The gore/weapons/VFX update adds a new PixelLab pack under [`assets/pixellab/carnage/`](assets/pixellab/carnage/manifest.json):

| Asset | Kind / settings | Frames | Generations |
| --- | --- | --- | ---: |
| `weapon-ripper.png` | Pixen, low detail, side-view icon, 64 × 64 RGBA | 1 | 1 |
| `weapon-grinder.png` | Pixen, low detail, side-view icon, 64 × 64 RGBA | 1 | 1 |
| `blood-pool.png` | Pixen, low detail, top-down transparent decal, 96 × 96 | 1 | 1 |
| `gore-burst` (`alien-gore-burst.{png,gif,json}`) | `/vfx`, artist `lite`, 227 × 203 cells, 9 frames | 9 | 2 |
| `blood-spurt` (`arterial-blood-spurt.{png,gif,json}`) | `/vfx`, artist `lite`, 128 × 128 cells, 12 frames | 12 | 1 |
| **Final asset set** | | | **6** |
| VFX re-roll | The first generator run's manifest-skip check missed completed VFX. Running it again re-submitted both VFX jobs once before the bug was fixed; both rounds were billed. | — | 3 |
| **Carnage pass total** | | | **9** |

- Carnage balance: **1060.654069337044 → 1051.654069337044**, **9 generations** spent.
- **After the carnage pass: 85.56682 generations spent; 1051.654069337044 remaining.**
- The manifest records the balance, all final prompts/job ids/sha256 hashes, the frame metadata, and an explicit note about the 3-generation re-roll. `pixellab-carnage.mjs` now skips completed VFX when its files exist, so a normal resume costs nothing.
- `src/carnage-assets.js` is GENERATED: it inlines both VFX JSONs and their atlas paths, plus the blood-pool/icon paths. `main.js` loads `gore` and `blood` into `assets.vfx` and `bloodPool` into the renderer sprites. `build-ember.mjs` uploads the carnage PNG/GIF files from the carnage manifest (JSON stays inlined).
- Runtime use: `sim.js` pushes VFX kinds `gore` and `blood`, creates persistent `decals`, and tracks `stats.gibs`; `renderer.js` draws the generated sheets in `_drawVfx`, the generated blood pool in `_drawDecals`, crimson sparks, larger weapon muzzle flashes and the low-HP blood vignette; `audio.js` adds weapon-specific firing sounds and a gib-squelch layer.
- Preview: [`captures/orbital-purge/carnage.png`](captures/carnage.png) is the staged live-build capture showing the Ripper HUD (7 / 42), nine gibbed enemies, generated gore bursts, crimson decals and the red hit vignette.

Rebuild/resume:

```powershell
$env:PIXELLAB_API_KEY = '<your key>'
npm run art:carnage --prefix orbital-purge
```

### Combat Systems pass

The Sentinel Turret update adds a new PixelLab pack under [`assets/pixellab/combat/`](assets/pixellab/combat/manifest.json):

| Asset | Kind / settings | Dimensions | Generations |
| --- | --- | --- | ---: |
| `sentinel-icon.png` | Pixen low-detail top-down UI icon, transparent | 64 × 64 RGBA | 1 |
| `sentinel-turret.png` | Pixen low-detail top-down world sprite, transparent | 96 × 96 RGBA | 1 |
| **Combat Systems pass total** | | | **2** |

- Balance: **1051.654069337044 → 1049.654069337044**, exactly **2 generations** spent.
- **After the Combat Systems pass: 87.56682 generations spent; 1049.654069337044 remaining.**
- Manifest: [`assets/pixellab/combat/manifest.json`](assets/pixellab/combat/manifest.json) records prompts, seeds, generation timestamps, usage, SHA-256 and png dimensions. `src/support-assets.js` is GENERATED with the runtime paths.
- The world sprite is drawn rotated toward its target with a cyan range ring, turret lifetime bar and muzzle flash. The UI icon is loaded through the new combat manifest by `build-ember.mjs`.
- Rebuild/resume: `npm run art:support --prefix orbital-purge`.

### Brood Ecology pass

The Brood Ecology pass adds two new enemy species — **Shrieker** and **Burrower** — generated around the Armory pass:

| Asset | Kind / settings | Dimensions | Generations |
| --- | --- | --- | ---: |
| `art/shrieker.png` | Pixen low-detail high-top-down sprite, transparent | 64 × 64 RGBA | 1 |
| `art/burrower.png` | Pixen low-detail high-top-down sprite, transparent | 80 × 80 RGBA | 1 |
| **Brood Ecology pass total** | | | **2** |

- Shrieker draw: **1049.654069337044 → 1048.654069337044**. After the interleaved Armory generation, Burrower draw: **1047.654069337044 → 1046.654069337044**.
- The enemies manifest's `spent` field reads 3 because the 1-generation Armory icon was generated between the two Brood passes; the Brood assets themselves cost exactly **2 generations**.
- Manifest: [`assets/pixellab/enemies/manifest.json`](assets/pixellab/enemies/manifest.json) records both prompts, seeds, timestamps, usage, sha256 and dimensions. `src/enemy-assets.js` is GENERATED with both runtime paths; `build-ember.mjs` uploads new files from the manifest.
- Rebuild/resume: `npm run art:enemies --prefix orbital-purge`.

### Armory pass

The Armory update adds one PixelLab-generated weapon icon:

| Asset | Kind / settings | Dimensions | Generations |
| --- | --- | --- | ---: |
| `armory/art/weapon-longspur.png` — L-7 Longspur | Pixen low-detail side-view icon, transparent | 64 × 64 RGBA | 1 |
| **Armory pass total** | | | **1** |

- Balance: **1048.654069337044 → 1047.654069337044**, exactly **1 generation** spent.
- **After all seven earlier passes (including the later Burrower generation): 90.56682 generations spent; 1046.654069337044 remaining.** The Expansion art pass below adds 24 generations, bringing the total to **114.56682 spent / 1022.654069337044 remaining**.
- Manifest: [`assets/pixellab/armory/manifest.json`](assets/pixellab/armory/manifest.json); runtime path: [`src/armory-assets.js`](src/armory-assets.js). `build-ember.mjs` uploads the icon from the manifest.
- Rebuild/resume: `npm run art:armory --prefix orbital-purge`.

### Expansion art pass (24 assets)

The expansion pass used `tools/pixellab-expansion.mjs` with the user-provided environment key (never written to repo files or printed) and `create-image-pixen`:

| Group | Assets | Dimensions | Generations |
| --- | --- | --- | ---: |
| Biome ground swatches | canyon, ash, volcanic, highlands, tundra, jungle | 64 × 64 full-bleed | 6 |
| Biome props | canyon cairn, ash reef, volcanic crystal, highlands stone, tundra spire, jungle fern | 64 × 64 transparent | 6 |
| Hazard props | thermal vent, cryo seam, spore bank | 96 × 96 transparent | 3 |
| POI sprites | survey relay, field cache, brood clutch | 64 × 64 transparent | 3 |
| Armory icons | optic, brake, match, targeting, supply, plating | 64 × 64 transparent | 6 |
| **Total** | | | **24** |

- Balance: **1046.654069337044 → 1022.654069337044**, exactly **24 generations** spent.
- Manifest: [`assets/pixellab/expansion/manifest.json`](assets/pixellab/expansion/manifest.json); generated runtime paths: [`src/expansion-assets.js`](src/expansion-assets.js). `tools/build-ember.mjs` uploads the 24 PNGs from the manifest; the live project now exposes 64 asset URLs.
- Runtime integration: `_drawBiomeGround` tiles the biome swatch under the map; decor uses biome props; hazard props draw inside the existing warning/active rings; POI drawing uses the dedicated three sprites; Armory attachment/module cards show the six icons.
- Asset loading now batches sprite requests in groups of four and retries failed `Image` loads up to three times. This fixed live Ember throttling where many concurrent new art requests produced missing-image warnings.
- Live revision 23 checks all expansion images have nonzero natural width before deployment and 0 missing assets/no console warnings after a canyon drop; Cinder Reach and Thorne's Wake were captured with their new swatches/props/hazards/POIs.
- Rebuild/resume: `npm run art:expansion --prefix orbital-purge` (requires `PIXELLAB_API_KEY`).

### FALLOW CROWN campaign art pass (7 assets)

The campaign slice adds dedicated PixelLab art through `tools/pixellab-campaign.mjs`:

| Asset | Kind | Dimensions | Generations |
| --- | --- | --- | ---: |
| `campaign/art/fallow-crown-key.png` | Campaign key illustration — Vanguard-01 facing the Brood Crown | 512 × 288 full-bleed | 3 |
| `campaign/art/fallow-crown-ending.png` | Ending epilogue illustration — broken Crown and a single spore plume | 512 × 288 full-bleed | 3 |
| `campaign/art/crown-root-nest.png` | Dedicated Crown root-nest target sprite for the final mission | 128 × 128 transparent | 1 |
| `campaign/icons/quiet-seed.png` | Mission icon | 64 × 64 transparent | 1 |
| `campaign/icons/foundry-choir.png` | Mission icon | 64 × 64 transparent | 1 |
| `campaign/icons/ripe-chimney.png` | Mission icon | 64 × 64 transparent | 1 |
| `campaign/icons/fallow-crown.png` | Mission icon | 64 × 64 transparent | 1 |
| **Total** | | | **9** |

- Balance: **1022.654069337044 → 1013.654069337044**, exactly **9 generations** spent. Running nine-pass total: **123.56682 spent / 1013.654069337044 remaining**.
- Manifest: [`assets/pixellab/campaign/manifest.json`](assets/pixellab/campaign/manifest.json); generated runtime: [`src/campaign-assets.js`](src/campaign-assets.js). `tools/build-ember.mjs` uploads the seven PNGs from the manifest.
- Integration: key art appears in the Campaign dossier overview; ending art appears in the campaign ending overlay; the Crown root-nest replaces the generic nest sprite in the final mission (root-nest labels still show nest names); the four mission icons appear in the dossier mission list. `npm run art:campaign --prefix orbital-purge` regenerates or resumes the pass (requires `PIXELLAB_API_KEY`).
- Captures: [`captures/campaign-dossier.png`](captures/campaign-dossier.png), [`captures/campaign-ending.png`](captures/campaign-ending.png), [`captures/campaign-art-contact-sheet.png`](captures/campaign-art-contact-sheet.png).

### Armory expansion art pass (9 icons)

The Armory expansion pass adds four 64 × 64 transparent weapon icons and five 64 × 64 transparent armor icons, all generated with PixelLab Pixen through `tools/pixellab-armory-expansion.mjs`:

| Asset | Output | Size | Generations |
| --- | --- | --- | ---: |
| C-12 Pyre Carbine weapon icon | `armory-expansion/art/weapon-pyre.png` | 64 × 64 | 1 |
| R-5 Splitfang weapon icon | `armory-expansion/art/weapon-splitfang.png` | 64 × 64 | 1 |
| T-8 Riptide weapon icon | `armory-expansion/art/weapon-riptide.png` | 64 × 64 | 1 |
| X-9 Gravewarden weapon icon | `armory-expansion/art/weapon-warden.png` | 64 × 64 | 1 |
| Vanguard Issue armor icon | `armory-expansion/art/armor-vanguard.png` | 64 × 64 | 1 |
| Sable Runner armor icon | `armory-expansion/art/armor-runner.png` | 64 × 64 | 1 |
| Iron Bulwark armor icon | `armory-expansion/art/armor-bulwark.png` | 64 × 64 | 1 |
| Cinder Veil armor icon | `armory-expansion/art/armor-cinder-veil.png` | 64 × 64 | 1 |
| Quarry Warden armor icon | `armory-expansion/art/armor-quarry-warden.png` | 64 × 64 | 1 |
| **Total** | | | **9** |

- Balance: **1013.654069337044 → 1004.654069337044**, exactly **9 generations** spent. Running ten-pass total: **132.56682 spent / 1004.654069337044 remaining**.
- Manifest: [`assets/pixellab/armory-expansion/manifest.json`](assets/pixellab/armory-expansion/manifest.json) stores prompt, seed, dimensions, bytes, SHA-256, usage and balance. `tools/build-ember.mjs` uploads all nine PNGs; `npm run art:armory-expansion --prefix orbital-purge` resumes/regenerates the pass.
- Integration: weapon icons appear in the Weapon Rack, deployment loadout and HUD; armor icons appear in all five Armory armor cards. Captures: [`captures/armory-expansion-contact-sheet.png`](captures/armory-expansion-contact-sheet.png).

### Mission map art pass (20 assets, 35 generations)

Generated with PixelLab Pixen in **highly detailed / high top-down** mode through `tools/pixellab-maps.mjs`:

| Category | Assets | Output |
| --- | ---: | --- |
| Terrain tiles | 4 × 128×128 | Bleeding Seam slate/rust mining stone, Bellworks riveted foundry plates, Caldera scorched basalt/ember crust, Rootworks violet root-infested stone |
| Route and hazard tiles | 3 | Worn industrial road 128×128, molten lava flow 128×128, iron/timber bridge deck 256×96 |
| Main building sprites | 13 | mineworks, pump station, mining bunker, foundry hall, boiler house, annex, gatehouse, cargo cover, Crown core, root bastion, root wall, cistern, survey post |
| **Total** | **20** | **35 generations** = 28 for the base pass + 7 for four transparent-size regenerations |

- **Balance:** 1004.654069337044 → **969.65406933704**, exactly **35 generations** spent. Running eleven-pass total: **167.56682 spent / 969.65406933704 remaining**.
- Manifest: [`assets/pixellab/maps/manifest.json`](assets/pixellab/maps/manifest.json); generated runtime keys: [`src/map-assets.js`](src/map-assets.js); generator: [`tools/pixellab-maps.mjs`](tools/pixellab-maps.mjs); `tools/build-ember.mjs` uploads the 20 PNGs.
- Integration: `_buildMap` repeats the mission base tile across the map, clips road/lava/bridge textures to their terrain zones and adds vector route edges; `_drawStructures` maps each structure type to its generated building sprite (root-wall sprites rotate for vertical segments) with the old geometric renderer kept only as a fallback. The map still adds vector border, lane, hazard and glow accents for readability.
- Rebuild/resume: `npm run art:maps --prefix orbital-purge` (supports `--only id1,id2` and `--force`). Captures: [`captures/map-art-contact-sheet.png`](captures/map-art-contact-sheet.png), [`captures/map-bleeding-seam.png`](captures/map-bleeding-seam.png), [`captures/map-bellworks.png`](captures/map-bellworks.png), [`captures/map-caldera-cistern.png`](captures/map-caldera-cistern.png), [`captures/map-crown-rootworks.png`](captures/map-crown-rootworks.png).

### Advanced map-detail art pass (revision 39, 178 generations)

Prompted by the flat terrain and simple building sprites, this pass uses PixelLab's advanced async endpoints and preserves every job id, request and tileset pattern rule in [`assets/pixellab/map-detail/manifest.json`](assets/pixellab/map-detail/manifest.json). Generator: [`tools/pixellab-map-detail.mjs`](tools/pixellab-map-detail.mjs) (`npm run art:map-detail --prefix orbital-purge`), runtime: [`src/map-detail-assets.js`](src/map-detail-assets.js).

| Asset group | Endpoint / request | Result |
| --- | --- | --- |
| 4 building kits | `POST /create-tiles-pro`, `tile_feature: "building"`, `tile_type: "square_topdown"`, `tile_size: 32`, `tile_view: "high top-down"`, `quality: "pro"`, `building_layout: "grid"` | 58 pieces each (floors, connectable walls, corners, doors, pillars, stairs, roof/outer parts). Wall heights: Seam 2, Bellworks 3, Cistern 1, Rootworks 2. Each request sets `building_wall_description`, `building_floor_description`, `building_floor2_description`, and `building_wall_tiles`. |
| 8 map-object props | `POST /map-objects` (`high top-down`, `single color outline`, `detailed shading`, `high detail`, individual seeds) | rock outcrop, basalt spires, dead tree, fern clump, Vanguard banner, barricade, rubble pile, bone totem; downloaded immediately after completion. |
| 2 landmarks | `POST /create-1-direction-object` (`top-down`, size 192) | Brood Crown root temple and Anvil furnace; Crown Core replaces the old core sprite and the furnace crowns the Bellworks boiler room. |
| 1 road autotile set | `POST /create-tiles-pro`, `tile_feature: "roads"`, `square_topdown`, 32px | 18 tile images with masks for all 15 connected shapes. Renderer reads each cell's N/E/S/W neighbourhood and picks the matching mask; Bellworks now has connected road corridors from the LZ through the plaza to west/east halls, north gate and all main buildings. |
| 4 cliff/mountain tilesets | `POST /create-tileset`, `mode: "pro"`, `transition_size: 1.0`, `extended: true`, `tile_size: 32×32`, `view: "high top-down"`, `lower_walkable: true`, `upper_walkable: true`, `boundary_amplitude: 0.15–0.25` | 30 tiles per set (25 transitions plus extended step/wall-foot tiles), each with `corners`, `pattern_4x4` and `original_position`. Seam slate canyon, Foundry steel retaining wall, Caldera volcanic ridge, Rootworks rooted plateau. |

**Integration:** The map bitmap now selects cliff tiles by matching `pattern_4x4`/corner signatures around each highGround plateau, including transition and extended pieces, instead of drawing a flat colour box. Building structures are assembled from the building kits (floor field, boundary walls/corners, south door, stairs, inner pillars, storey height per theme); the old sprite path remains as a fallback. Eight map-object kinds are placed procedurally (~30 per mission, including banners flanking the landing road).

**Gameplay alignment:** `highGround` is a walkable upper layer and each mission has explicit `cliffGates` (Seam two, Bellworks north terrace, Caldera cache ridge, Rootworks bridge gate). In `Game._tryMove`, crossing lower↔upper is refused unless the old/new/mid point is inside a gate; enemies on a different elevation first route to the nearest gate; bullets and acid are stopped by cliff faces outside gates. `lower_walkable` / `upper_walkable` both true means both layers are walkable, with the cliff transition itself acting as the barrier. Cliff-aware BFS tests confirm every objective remains reachable from the LZ on a 45px grid.

**Budget:** 1004.654069337044 → **826.65406933704**, exactly **178 generations** spent. Running twelve-pass total: **345.56682 spent / 826.65406933704 remaining**. Generation costs recorded by API: roads 15, four building kits 10 each (40), cliff sets and objects accounted in the global balance; all 19 asset groups carry job ids and manifest records.

**Captures:** [`captures/map-detail-building-kits.png`](captures/map-detail-building-kits.png), [`captures/map-detail-cliff-tilesets.png`](captures/map-detail-cliff-tilesets.png), [`captures/map-detail-objects.png`](captures/map-detail-objects.png), and refreshed `map-*.png` plus new `map-*-cliff.png` boundary captures.

### Animation, VFX and static refresh pass (revision 40, 212 generations)

Audit first: [`docs/ASSET_AUDIT.md`](docs/ASSET_AUDIT.md) and its machine-readable twin [`docs/asset-audit.json`](docs/asset-audit.json) list every current visual file — **2,511 files (2,499 PNG + 12 GIF), 3,871 populated frames/cells across 20 groups** — with dimensions, frame counts, registry key, loader and regeneration endpoint. The audit was produced after reading <https://api.pixellab.ai/v2/docs> (its embedded `/v2/openapi.json`) and is refreshed by `npm run audit:assets --prefix orbital-purge`.

#### Directional actors — `POST /animate-with-text-v3`

- **96 async jobs** (4 cardinal directions × 6 states × 4 actors), **128 generations**, polled via `GET /background-jobs/{job_id}`; every job id, seed, usage and frame hash is in [`assets/pixellab/reanimate/manifest.json`](assets/pixellab/reanimate/manifest.json). Frames are generated from each actor's existing cardinal still; the v3 response contains the reference frame plus the requested new frames, so the reference frame is dropped before packing.
- Six gameplay states: **idle 4 @6fps, move 6 @12fps, attack 8 @11fps, defend 4 @14fps, hit 4 @22fps, death 4 @9fps** = **30 slots per direction** × 4 directions = 120 cells = the original **10×12** grid. Actor atlases keep their original filenames and dimensions: player 640×768 (64px cells), skitter 480×576 (48), spitter 640×768 (64), brute 960×1152 (96).
- `src/directional-assets.js` now stores `layout: "direction-major"`, `slotsPerDirection: 30` and contiguous `{slot, frameCount, fps, loop}` states. `Renderer._drawCharacter` supports both this layout and the legacy row-major metadata; it selects hit/defend/attack/move/idle from the simulation timers and moving flag. `Game` gained `hitAnimTimer/hitAnimStart` for player and enemies; non-gibbed kills leave a short-lived `corpses` entry rendered through the death state by `_drawCorpse`.
- `npm run art:reanimate -- --only player` generates/resumes; `npm run art:promote-reanimate` runs [`tools/compose-reanimated-atlas.py`](tools/compose-reanimated-atlas.py) to overwrite the four atlases in place. Captures: [`captures/reanimated-player-states.png`](captures/reanimated-player-states.png).

#### VFX — `POST /vfx` (artist: pro)

Four new effects, **24 generations**, raw results kept under [`assets/pixellab/vfx-regen/`](assets/pixellab/vfx-regen/) with job/effect ids in its manifest. Each generated sheet was repacked into the original runtime sheet's dimensions, frame count and frame rectangles by [`tools/repack-vfx.py`](tools/repack-vfx.py): orbital-impact 176×245/30 → old 604×656/13 sampled frames; ichor-burst 114×120/28 → 249×363/8; gore-burst 176×176/24 → 681×609/9; blood-spurt 93×99/18 → 512×384/12. Frame pivots follow the new effect anchor, durations are spread across the original frame count, metadata JSON and preview GIFs were rewritten, and `src/carnage-assets.js` was regenerated from the repacked gore/blood JSON. Source preview: [`captures/vfx-refresh-sources.png`](captures/vfx-refresh-sources.png).

#### Static icons and sprites — `POST /edit-image-pixen`

**First batch: 59 refreshed images (59 generations + one pilot = 60)** via `edit-image-pixen` at exact original sizes with `no_background: true`: 13 `art/*` sprites (title illustration excluded), 8 `ui/*` HUD icons, 18 transparent expansion props/hazards/POIs/icons, 10 weapon/armor icons, 5 campaign icons/root-nest, 2 combat Sentinel sprites and 3 carnage weapon/blood-pool sprites. **Follow-up in rev41:** six opaque 64×64 expansion ground swatches were also refreshed through `edit-image-pixen` with `no_background: false` (6 generations). Prompts kept each subject/silhouette/pose and asked for cleaner clusters, bolder outlines, richer shading and the shared ivory/amber/teal palette. Results were dimension-verified and promoted over the original paths; manifest and same-size results live in [`assets/pixellab/static-refresh/`](assets/pixellab/static-refresh/). Before/after: [`captures/static-refresh-before-after.png`](captures/static-refresh-before-after.png).

**Animation status after rev43:** dropship, drop pods, supply pods, hive spires, Sentinel turret and POI/hazard ambient motion now use generated clip atlases; the original static sprites remain fallback. The 520 map/map-detail images were already generated with the map-specific endpoints in the preceding pass and were not regenerated again here.

**Budget:** 826.65406933704 → **614.65406933704**, exactly **212 generations** spent this pass. Running thirteen-pass total: **557.56682 spent / 614.65406933704 remaining**.

### Illustration and ground completion (revision 41, 81 generations)

The three wide illustrations now use **POST /edit-images-v2** (Pro, `method: "edit_with_text"`, `edit_images[0].width/height = 512×288`, `image_size: 512×288`, `no_background: false`), **25 generations each = 75**. Raw outputs and job ids are in [`assets/pixellab/pro-edit/manifest.json`](assets/pixellab/pro-edit/manifest.json) and `pro-edit/results/`; all were verified 512×288 and promoted over title art, FALLOW CROWN key art and ending art. Preview: [`captures/pro-edit-illustrations.png`](captures/pro-edit-illustrations.png).

Six opaque expansion ground swatches (64×64) were refreshed with **POST /edit-image-pixen**, `no_background: false`, 1 generation each = 6; the static-refresh manifest now records **65 jobs + one pilot = 66 generations**, starting from 674.65406933704 and leaving 608.65406933704 conceptually. Preview: [`captures/ground-refresh-preview.png`](captures/ground-refresh-preview.png) (copy of the before/after sheet).

**Budget:** 614.65406933704 → **533.65406933704**, exactly **81 generations** this round. Running fourteen-pass total: **638.56682 spent / 533.65406933704 remaining**.

### Shrieker/Burrower directional animation (revision 42, 66 generations)

- `POST /generate-8-rotations-v3` on the refreshed `art/shrieker.png` and `art/burrower.png` stills produced 8 rotation frames each (2 jobs = **2 generations**); the four cardinals were saved under `directions/{shrieker,burrower}/stills/` using the verified east=0/north=3/west=5/south=7 mapping. Raw rotations and job ids: [`assets/pixellab/reanimate/extra-rotations.json`](assets/pixellab/reanimate/extra-rotations.json).
- `POST /animate-with-text-v3`: **48 jobs = 64 generations** (24 jobs each) generated the same six-state, 30-slot-per-direction layout as the main actors. Shrieker: 64px cell, 640×768 atlas; Burrower: 80px cell, 800×960 atlas. Both atlases are new files under `directions/{shrieker,burrower}/combat-atlas.png` with `layout: "direction-major"`, `slotsPerDirection: 30` in [`src/directional-assets.js`](src/directional-assets.js).
- **All six enemies/player now have idle/move/attack/defend/hit/death animation states**; the same hit timer, death corpse renderer and four-direction facing code applies to Shrieker (flying) and Burrower (surfaced). Visual review: [`captures/reanimated-shrieker-states.png`](captures/reanimated-shrieker-states.png), [`captures/reanimated-burrower-states.png`](captures/reanimated-burrower-states.png).
- Budget for this pass: **66 generations** (rotations 2 + animations 64). Running lifetime: **704.56682 spent / 467.65406933704 remaining**.

### Interactive objects and ambient clips (revision 43, 23 generations)

- Added **11 single-direction clip atlases** generated through `POST /animate-with-text-v3` from each already-refreshed static first frame: **12 jobs = 23 generations** (Sentinel has separate idle + attack clips). Source frames/job ids/usage: [`assets/pixellab/object-animations/manifest.json`](assets/pixellab/object-animations/manifest.json); runtime metadata: [`src/object-animation-assets.js`](src/object-animation-assets.js).
- Objects/clips: hive spire idle 8@7, dropship idle 8@10, drop pod idle 6@6, supply pod idle 6@7, **Sentinel idle 8@8 + attack 4@14**, survey relay 6@7, field cache 6@7, brood clutch 6@6, thermal vent 6@7, cryo seam 6@6, spore bank 6@7. All idle clips loop; the Sentinel attack is one-shot.
- `Renderer._drawObjectClip` draws the clip atlas with the same anchor, alpha, rotation and sizing as `_sprite` and is now used by `_drawSpire` (hive spire + uplink drop pod), `_drawDropship`, `_drawSupplyPod`, `_drawPoi`, `_drawHazards` and `_drawTurret`. The original static sprites remain the fallback. `Game` turrets gained `attackAnimTimer/attackAnimStart`, set on each shot, so the Sentinel shows idle→attack→idle.
- **This completes the animation-priority scope:** all six directional actor/enemy atlases have six states each; four combat VFX were regenerated; interactive objects, POIs and three environmental hazards now have ambient clips. Legacy direction-generation source strips/rotations are retained only as provenance; runtime uses the new atlases.
- Budget for this pass: **23 generations**. Running lifetime: **727.56682 spent / 444.65406933704 remaining**.

### 2:1 isometric migration — round 1 audit + math foundation

Spatial/projection audit lives in [`docs/ISO_AUDIT.md`](docs/ISO_AUDIT.md): current pre-rendered 3600×2400 top-down map, shared camera transform, linear screen↔world, y-only depth sort, centered sprite pivots, world-space circle/AABB collision and top-down minimap are all documented with code locations. PixelLab view-capability notes distinguish isometric-capable tile endpoints from prompt-only character/object views. New pure module [`src/isometric.js`](src/isometric.js) provides 2:1 `worldToIso`/`isoToWorld`, `isoDepth`, 64×32 tile diamond, 2:1 ellipse footprints, grid conversions and eight screen-compass facings; it is unit-tested (47 total) but **not yet wired into the running renderer**. No runtime asset or PixelLab balance changed in this round; the game remains top-down until the dual-view renderer and iso asset passes in later rounds.

### 2:1 isometric renderer pilot — round 2 (opt-in `?iso=1`)

`Renderer.isoMode` is selected by the `iso=1` URL flag (or `window.__ORBITAL_PURGE_ISO__ = true`); default play remains top-down so existing tests/references stay intact. In iso mode the camera/clamp/zoom/follow use projected coordinates, `worldToScreen`/`screenToWorld` use `worldToIso`/`isoToWorld`, the ground pass adds `ctx.transform(1,0.5,-1,0.5,0,0)`, `_drawWorld` sorts by `isoDepth(x,y)` and interleaves structures, and upright billboards reset to screen space (`_sprite`, `_drawCharacter`, `_drawCorpse`, `_drawObjectClip`, `_drawMapProp`, structure sprites, VFX frames, bars and world labels). Kit-room composition is temporarily skipped in iso mode pending isometric building kits.

Validation: 47 unit tests; default `npm run test:e2e` and `npm run test:maps` pass unchanged; `MAPS_E2E_QUERY=iso=1 node tests/e2e-maps.mjs` passes all four missions, verifies the screen↔world round-trip and writes [`captures/map-bleeding-seam-iso.png`](captures/map-bleeding-seam-iso.png) plus the other three mission iso captures. Full details/gaps: [`docs/ISO_AUDIT.md`](docs/ISO_AUDIT.md). **Still required:** isometric-native tile/road/building art, 8-direction iso actors and objects, iso-native VFX, iso minimap, headroom-adjusted canvases and final footprint verification. No PixelLab generations were spent in this renderer round; balance remains 444.65406933704.

### 2:1 isometric ground tiles — round 3 (100 generations)

Four themes of actual flat isometric floor diamonds were generated with `POST /create-tiles-pro` (`quality: "crisp"`, `tile_type: "isometric"`, `tile_size: 32`, `tile_view_angle: 30`, `tile_depth_ratio: 0`, `n_tiles: 4`): 4 sets × 4 tiles × 20 generations = **80 generations**. Output 32×32 PNGs contain a flat 32×16 diamond. A first probe using default depth produced raised blocks and cost 20 generations; it is recorded as rejected and not used. Manifest: [`assets/pixellab/iso/floor/manifest.json`](assets/pixellab/iso/floor/manifest.json); runtime metadata: [`src/iso-floor-assets.js`](src/iso-floor-assets.js); preview: [`captures/iso-floor-tiles.png`](captures/iso-floor-tiles.png).

Renderer `_buildIsoFloor()` tiles those diamond images in projected space (every 32px world cell at `worldToIso(center)`, 64×64 draw of one of four variants selected by a deterministic cell hash). `render()` draws the iso floor canvas before the ground affine pass and kept the previous top-down map at 34% opacity as a bridge overlay in round 3 (superseded in round 10 by the generated isometric terrain overlay). This is only active with `?iso=1`; default top-down remains unchanged. 48 unit tests and both top-down and iso map E2E pass; budget is **344.65406933704 remaining**.

### Isometric structure sprites — round 4 (22 generations)

All **13 map structure sprites** were regenerated through `POST /create-image-pixen` with `view: "low top-down"` and explicit **2:1 isometric 3/4 angled view, 30° pitch, upper-left key light, bottom-centre ground footprint** prompts, at their exact original canvas dimensions. Results were dimension-checked then promoted over `maps/structure-*.png` (same filenames): mineworks/pump 256×160, bunker 192×128, foundry-hall 256×192, boiler 256×128, annex 256×172, gatehouse 320×168, cargo 96×96, crown-core 192×216, root-bastion 192×128, root-wall 256×128, cistern 256×160, survey 224×128. **22 generations**. Manifest: [`assets/pixellab/iso/structures/manifest.json`](assets/pixellab/iso/structures/manifest.json); contact sheet: [`captures/iso-structures.png`](captures/iso-structures.png).

`Renderer._drawStructures` in iso mode now anchors these at the projected front ground-footprint point `(s.x+s.w/2, s.y+s.h)` and draws the building upward from that point, with an ellipse footprint shadow; vertical root walls retain the rotated sprite path. These are static iso-view sprites only — true iso building kits and per-state structure animation remain in the plan.

Validation: 49 unit tests, default top-down E2E/maps and iso map E2E all pass. Budget: **324.65406933704 remaining**.

### Isometric props + isometric minimap — round 5 (10 generations)

Ten further iso 3/4-view assets were generated with `POST /create-image-pixen` at exact original dimensions and promoted in place: eight map-detail props (rock-outcrop, basalt-spires, dead-tree, fern-clump, vanguard-banner, barricade, rubble-pile, bone-totem), `art/boulder.png` and `art/spore-pod.png`. **10 generations**. Manifest/results: [`assets/pixellab/iso/props/manifest.json`](assets/pixellab/iso/props/manifest.json) and `iso/props/results/`; contact sheet [`captures/iso-props.png`](captures/iso-props.png).

`_renderMinimap` gained an iso branch: the iso floor canvas is letterboxed into a 240×120 band, structures become projected four-corner footprints, all markers use `worldToIso` mapping, the LZ ring is an ellipse, and the player arrow rotates by the projected screen-facing angle. Top-down minimap remains unchanged. 50 unit tests, default top-down E2E/maps and iso map E2E pass. Budget **314.65406933704 remaining**.

### Isometric player animation — round 6 (66 generations)

The player now has a full **eight-direction × six-state isometric atlas**. `edit-image-pixen` produced the 2:1 iso SE reference (1 gen), `generate-8-rotations-v3` produced eight directions (1 gen), then 48 `animate-with-text-v3` jobs (64 gen) generated idle 4 / move 6 / attack 8 / defend 4 / hit 4 / death 4 per direction. Directions are screen-compass `E,SE,S,SW,W,NW,N,NE`. Atlas: `iso/actors/player/iso-atlas.png` (1024×960, 16×15 grid of 64px cells); manifest: [`assets/pixellab/iso/actors/manifest.json`](assets/pixellab/iso/actors/manifest.json); runtime: [`src/iso-actor-assets.js`](src/iso-actor-assets.js). `Renderer._drawCharacter` now chooses `ISO_ACTORS[charKey]` in iso mode and selects the bank via `isoFacing(angle)`; `_drawCorpse` mirrors that. 51 unit tests + default top-down E2E/maps + iso map E2E pass. **248.65406933704 remaining**. The other five actors still use top-down banks in iso mode.

### Isometric enemy actors — round 7 (151 generations)

All five enemy actors now have **isometric animation banks**. Each got an `edit-image-pixen` iso SE reference (5 total), a `generate-8-rotations-v3` sheet (5 jobs / 6 generations — brute cost 2), then 100 `animate-with-text-v3` jobs (140 generations): five actors × four primary isometric screen directions **SE, SW, NW, NE** × five states idle4@6, move6@12, attack8@11, hit4@22, death4@9 (26 slots/direction, 16×7 grids). Defend is not present on enemy iso packs; the renderer guard falls through to the next applicable state. Atlases: skitter 768×336, spitter 1024×448, brute 1536×672, shrieker 1024×448, burrower 1280×560. Runtime: [`src/iso-actor-assets.js`](src/iso-actor-assets.js); manifest: [`assets/pixellab/iso/actors/manifest.json`](assets/pixellab/iso/actors/manifest.json); preview: [`captures/iso-enemy-actors.png`](captures/iso-enemy-actors.png). `isoActorDirIndex()` projects the world facing through the 2:1 plane and maps to the nearest stored bank (E→SE, W→NW, N→NE, S→SW for 4-bank enemies); `_drawCharacter` and `_drawCorpse` use it. 52 unit tests, default top-down E2E/maps and iso map E2E pass. **97.65406933704 remaining**. Objects/VFX clips and roads/cliffs remain pending.

### Isometric object / ambient clips — round 8 (34 generations)

All **11 object ids / 12 states / 76 frames** were regenerated in iso 3/4 view. Eleven `edit-image-pixen` edits made iso references from the existing idle frame (11 generations), then 12 `animate-with-text-v3` jobs (23 generations) produced: spire idle8, dropship idle8, dropPod idle6, supplyPod idle6, sentinel idle8+attack4, poiSurvey/poiCache/poiClutch idle6 each, hazardGeyser/hazardCryo/hazardSpores idle6 each. Atlases live at `iso/objects/<id>/clip-atlas.png` (8 columns; sentinel 8×2, others 8×1); runtime [`src/iso-object-animation-assets.js`](src/iso-object-animation-assets.js); manifest [`assets/pixellab/iso/objects/manifest.json`](assets/pixellab/iso/objects/manifest.json); preview [`captures/iso-objects.png`](captures/iso-objects.png). `Renderer._drawObjectClip` picks `ISO_OBJECT_ANIMATIONS[key]` in iso mode; top-down clips remain fallback. 53 unit tests + default top-down E2E/maps + iso map E2E pass. **63.65406933704 remaining**. Combat VFX and roads/cliffs remain pending.

### Isometric combat VFX — round 9 (30 generations)

Four combat VFX sheets were regenerated in iso 3/4 view with `POST /vfx` (`artist:"pro"`): orbital-impact **29 frames / 182×204**, ichor-burst **24 / 81×70**, gore-burst **32 / 162×84**, blood-spurt **24 / 78×64** =109 frames. Prompts specify 2:1 isometric 3/4 view, 30° pitch and isometric ground-plane shockwave/splash. Costs: 8+8+8+6=**30 generations**. Raw PNG/GIF/JSON: `assets/pixellab/iso/vfx/<id>/`; manifest: [`assets/pixellab/iso/vfx/manifest.json`](assets/pixellab/iso/vfx/manifest.json); runtime: [`src/iso-vfx-assets.js`](src/iso-vfx-assets.js). `main.js` loads `orbitalIso/ichorIso/goreIso/bloodIso`; `Renderer._drawVfx` routes iso mode to them with topdown fallback. 54 unit tests; iso map E2E asserts the four iso VFX sheets loaded with frame counts 29/24/32/24 and passes all four missions. **33.65406933704 remaining**; true iso terrain transitions remain.

### Isometric vector terrain overlay — round 10 (no generation spend)

`Renderer._buildIsoTerrain()` creates a transparent projected-space 6000×3000 overlay from the authoritative `world.terrain` rectangles, `world.path` and `world.cliffGates`: raised high-ground slabs with a downward extrusion and rim highlights; roads with shoulders, texture lines, dashed borders and centre lines; channels with dark rims, glowing borders and flow dashes; bridges with plank decks and drop shadows; bright gate thresholds. In iso mode `render()` now draws **floor → iso terrain overlay** before the ground affine and no longer draws the old top-down map feature layer (the old map stays a fallback if the overlay is absent). The minimap draws the overlay too. No collision, sim or camera coordinates changed; this is vector-generated iso terrain, not new AI bitmap terrain transitions. Iso map E2E now asserts the overlay exists at 6000×3000 and all four maps still pass; refreshed `map-*-iso.png` captures show the new terrain. **No generations spent; budget still 33.65406933704.** Default top-down remains top-down.

### Ground-footprint pivots + iso hitbox audit — round 11 (no generation spend)

`compose-iso-actor-atlas.py` now measures each actor's iso still alpha bounds and derives `groundAnchor.y` = median((alpha-bottom − 0.2×cell)/cell): player **0.7688**, skitter **0.6542**, spitter **0.7844**, brute **0.7271**, shrieker **0.7375**, burrower **0.6813**. `_drawCharacter`/`_drawCorpse` in iso mode now place that anchor at the logical world point rather than centring the cell; top-down banks untouched. Added `?iso=1&footprints=1` debug overlay: `_drawIsoFootprints` renders player/enemy/turret collision circles as projected 2:1 ellipses via `isoFootprint(r)`, structure footprint polygons from logical rects, and white anchor-centre dots. Unit tests assert measured anchors on all six actors. Iso map E2E captures [`captures/map-bleeding-seam-iso-footprints.png`](captures/map-bleeding-seam-iso-footprints.png) with the overlay then turns it off; four-mission iso and default E2E pass. **No generations spent; budget remains 33.65406933704.**

### Default projection switched to 2:1 isometric — round 12 (no generation spend)

The bare game URL now launches the **isometric** view. `Renderer` treats `?topdown=1`, `?iso=0` or `window.__ORBITAL_PURGE_TOPDOWN__===true` as the legacy top-down compatibility mode; all other URLs (including the live Ember URL) are iso. Old `?iso=1` links still work. `tests/e2e.mjs` and `tests/e2e-tester-mode.mjs` now append `topdown=1` to keep exercising the compatibility renderer, `tests/e2e-maps.mjs` treats plain runs as iso tests, and `tests/e2e-armory-gameplay.mjs` was intentionally left on the bare default URL and passed all four weapons + both armors with real mouse input in isometric mode. Full validation: `npm test` 54/54, `npm run test:maps` (default iso, all four missions) PASS, `npm run test:e2e` (legacy) PASS, `npm run test:tester` (legacy) PASS, `npm run test:armory-gameplay` (default iso) PASS, `npm run test:balance` exit 0. **No generations spent; budget remains 33.65406933704.** Legacy top-down fallback remains available for comparison; optional bitmap terrain transitions remain future polish.

### Hotfix — iso character invisible in Fallow Crown

Root cause: iso atlas metadata stores the path in `image`; `_drawCharacter`/`_drawCorpse` required `pack.atlas` and the browser Image was never loaded into the iso actor packs, so every iso actor draw returned false. `_drawEnemy` hid this with a top-down static fallback, while `_drawPlayer` has no fallback and drew nothing. Fix: `main.js` `loadIsoActors()` loads all six iso atlases into real Image objects, Renderer stores `this.isoActors`, and character/corpse drawing uses `pack.atlas || pack.image` from that loaded pack. This restores the iso player and also switches enemies/corpses from silent fallback to their intended iso animation atlases. Iso map E2E now asserts six loaded actor packs and counts successful player draws (must be > 0 on all four missions). Re-test after fix: `npm run test:maps` PASS (all four), `npm test` PASS, legacy `npm run test:e2e` PASS, default-iso real-mouse `npm run test:armory-gameplay` PASS. No generation spend.

### Backgroundless cleanup — baked diorama ground pads removed (23 generations)

Generated iso sprites were audited for real-alpha baked ground pads. Local palette masks cleaned **725 actor files / 474,034 pad pixels**; AI-derived masks cleaned **52 object frame files / 49,814 pixels**. Then 23 `edit-image-pixen` edits removed ground tiles from all 10 props, 8 object reference stills and 5 structures (boiler, bunker, crown-core, root-bastion, survey); cleaned references were promoted to runtime paths. Actor atlases were recomposed with foot-bottom anchors, and object clips now carry measured `groundAnchor.y` used by `_drawObjectClip` in iso mode. hazardGeyser, sentinel and poiSurvey retain their integral mounting bases; all other iso props/characters/objects/structures now have transparent surroundings. Report: [`assets/pixellab/iso/background-cleanup-report.json`](assets/pixellab/iso/background-cleanup-report.json); manifest: [`assets/pixellab/iso/background-cleanup/manifest.json`](assets/pixellab/iso/background-cleanup/manifest.json). **23 generations spent; remaining balance 10.65406933704.** Checkerboard previews (`captures/iso-props.png`, `iso-structures.png`, `iso-objects.png`, `iso-player-directions.png`, `iso-enemy-actors.png`) were refreshed from cleaned assets. 54 unit tests and default iso four-mission map E2E pass.

### Enemy grounding + renderer performance pass

After removing baked pads, `Renderer._shadow` gained an iso branch drawing two soft screen-space ellipses at each actor/prop's projected contact point — enemies/player are grounded again without baked backgrounds. Performance: iso mode skips the legacy top-down map build entirely; floor + terrain are precomposed into one 6000×3000 `isoMap`; per-frame draw blits only the visible source sub-rectangle with image smoothing off; minimap base is pre-scaled once to a 240×120 `isoMini`; iso canvas DPR is capped at 1.5. Local headless benchmark (1440×900 Fallow Crown, 13 enemies) improved from **24.5 ms → 10.98 ms** average render call and reached **60.9 fps** headless (after partial merge 17.4 ms / ~49 fps). Iso map E2E now asserts `isoMap` 6000 wide, `renderer.map === null`, and all four missions plus unit, legacy top-down smoke and default-iso real-mouse armory pass. No PixelLab generations spent in this pass.

### Final object background regen — 5 generations

Five object ids still had ground tiles after the first cleanup and were re-edited through PixelLab: spire, hazardGeyser, hazardSpores, sentinel, poiSurvey. Masks from the new clean references were applied to their 38 animation frames, anchors recomputed and atlases recomposed. Cleanup report totals 815 locally masked files / 548,920 pixels plus 28 edit-image-pixen jobs. **5 generations spent; remaining 5.65406933704.** See `docs/ISO_AUDIT.md` §4p and `captures/iso-objects.png`.

### Graphics settings — title + pause

Persisted **GRAPHICS** presets (`high` / `balanced` / `performance`) and **SCREEN SHAKE** toggle added to both title and pause screens. High mirrors the optimized defaults; balanced uses DPR cap 1.25 and half the sparks; performance uses DPR cap 1.0, single-layer contact shadows and one-third of sparks. Values store in `profile.settings`, survive reload, and sync across both UI copies. Localized labels for English, 繁體中文, 简体中文 and Deutsch. E2E covers the controls, preset application and profile update. No API spend.

### Walk-while-firing animation fix

`Renderer._resolveActorState` now keeps the player's move animation while `moving` even when `attackAnimTimer` is continuously refreshed by automatic fire; stationary firing still uses attack frames and hit/defend still override. E2E asserts moving+attackTimer → move, stationary+attackTimer → attack, plain walking → move. No API spend.

### Provenance and rebuild

- [`assets/pixellab/manifest.json`](assets/pixellab/manifest.json) — complete prompt/spec list, per-asset `kind`, request details, dimensions, byte sizes, SHA-256, generated timestamp, usage count, VFX job id/frame metadata, run history and starting/ending balance.
- [`assets/pixellab/preview-sprites.png`](assets/pixellab/preview-sprites.png) — nearest-neighbour contact sheet of the sprites and icons.
- [`assets/pixellab/jobs/`](assets/pixellab/jobs) — the two raw VFX background-job records.
- [`assets/pixellab/art/title-art.png`](assets/pixellab/art/title-art.png) — original low-detail key illustration.

Re-running the generator skips completed assets and resumes pending VFX jobs:

```powershell
# from the repo root; put the key only in the shell environment
$env:PIXELLAB_API_KEY = '<your key>'
node orbital-purge/tools/pixellab-assets.mjs --kind pixen
node orbital-purge/tools/pixellab-assets.mjs --kind vfx
node orbital-purge/tools/pixellab-assets.mjs --dry-run
# directional stills + walk loops (separate manifest + generator)
npm run art:directions --prefix orbital-purge
# attack + defend strips and final combat atlases
npm run art:actions --prefix orbital-purge
# weapon icons, blood decal, gore/blood VFX and carnage runtime metadata
npm run art:carnage --prefix orbital-purge
# Sentinel Turret icon + deployed sentry sprite
npm run art:support --prefix orbital-purge
# Shrieker + Burrower enemy sprites
npm run art:enemies --prefix orbital-purge
# L-7 Longspur precision-rifle icon
npm run art:armory --prefix orbital-purge
```

Useful flags: `--only player,brute`, `--force`, `--kind pixen|vfx`. The generator writes each response/download under `assets/pixellab/` and never stores the key. Do not pass `--starting-generations` on normal budget resumes; the manifest retains the first recorded start balance.

The **VFX JSON** is Aseprite-style: each frame has `frame.{x,y,w,h}` and `duration` in ms; `meta.anchor` marks the ground/impact origin. `renderer.js` converts those frame durations, maps the anchor to the world effect position and advances one-shot frames. Ember's asset endpoint rejects JSON uploads, so `build-ember.mjs` uploads the PNG/GIF and inlines this small JSON metadata in the bundled runtime. Standalone serves it by `fetch`.

What is **not** a bitmap asset: the canyon map, light pools, telemetry rings, shadows, crosshair, bullets, acid orbs, spark pixels, health bars and all DOM/CSS UI are drawn procedurally at runtime. Audio is generated through Web Audio oscillators/noise — there are zero audio files. The favicon is a tiny local SVG.

## Tester Mode — super player and sandbox

The title screen now has a local **Tester mode** button. It is off by default and is stored only in this browser/Electron profile; no server or account flag is involved.

Turning it on:

- grants every weapon, armor suit, attachment and ship module; raises XP to 2500 (Purger) and gives 999999 Requisition / banked samples / Merit; sets all six Sector Ledger liberation bars to 100
- unlocks all four FALLOW CROWN missions for selection without pre-filling `profile.campaign.completed` (so real completions still count and the ending can trigger normally)
- enables **Super Player** in matches: god mode (no damage), infinite magazines/reserves (firing leaves the ammo count and reserve full), 3× weapon damage including burn/splash, and stratagem cooldowns always zero
- reveals a **Tester Sandbox** button on the Operation Board

**Level draft preview (Round 8):** the Tester Sandbox now has a **LEVEL DRAFT** selector. Choosing `Arena Drill (draft)` loads `data/levels/example-drill.json` through `src/levels.generated.js`: draft terrain zones replace world terrain, wave overrides/sequence apply, two destructible dynamic objects (currently using existing hazardGeyser/hazardSpores clips as placeholder art) render with HP bars, an `objectDestroyed` trigger emits its message and grants its sample reward. All trigger action types (message/grantReward/spawnWave/setWaveBudget/setObjective/enableObject/disableObject) are wired, required draft objectives gate extraction and victory, and draft requisition/xp/sample rewards bank into the local profile on sandbox victory. Drafts are also available to normal profiles through the Operation Board **Field Drafts** button (no Tester Mode; current loadout, normal HP/ammo/damage; draft wins do not complete campaign missions). Campaign and Sector missions ignore draftId. `npm run test:level-draft` validates the real Chrome flow, including reward banking. Round10 adds the **Signal Siege (draft)** option: hold the cyan Relay overwatch zone for 6 seconds, survive orbital static for 8 seconds (progress decays if you leave the hold zone), then extract. Completing hold grants +3 samples; survive grants +25 requisition and +15 xp, all banked on victory. Draft HUD shows the draft title, objective pips and live hold/survive progress; hold zones are drawn on the isometric ground. Round16 adds **Convoy Run (draft)**: follow the amber escort beacon as it advances through four authored waypoints while you stay within its radius; hold the escort for 6 seconds to earn +4 samples and +30 requisition, then extract. The escort zone moves along its JSON path only while you remain in range.

The Tester Sandbox can launch a drop with any combination of:

| Choice | Options |
| --- | --- |
| World | all six: Kestrel-9, Morrow's Anvil, Cinder Reach, Tallow Gate, Velvet Null, Thorne's Wake |
| Mission loop | Purge Protocol, Hatch Cull, Dead Drop, Silent Uplink |
| Difficulty | Recruit, Standard, Veteran, Legend |
| Conditions | any up to 2 of the five existing conditions |

The sandbox uses the currently equipped loadout and starts a normal game loop with the selected world/mission/difficulty/conditions. A sandbox victory shows the normal after-action report but does **not** add campaign completion, does not show a campaign memo/ending, and cannot advance the story. It still uses the normal extraction reward/directive/ledger paths locally. This is the route for testing all six biomes and all four objective loops, including Tallow Gate, Velvet Null and Thorne's Wake which the four campaign missions do not visit.

Turning Tester mode off returns the title label to **Tester mode**, hides the Sandbox button, returns super-player damage/ammo/cooldown effects to normal and restores sequential campaign locks. Gear and resources granted while it was on remain in the local profile.

Implementation: `setTesterMode`, `openTesterSandbox`, `renderTester`, `handleTesterClick` and `startTesterSandbox` in `src/main.js`; `testerMode` options in the `Game` constructor, `_firePlayer`, `damagePlayer` and `_updateCooldowns` in `src/sim.js`.

## Testing and verification

From the repo root:

```powershell
npm test --prefix orbital-purge          # 41 deterministic Node tests
npm run test:e2e --prefix orbital-purge  # real headless Chrome + CDP
npm run test:armory-gameplay --prefix orbital-purge  # real mouse-fire checks for all four new weapons and both new armors
npm run test:tester --prefix orbital-purge  # Tester Mode, super-player effects and six-world sandbox
npm run test:maps --prefix orbital-purge    # four mission maps in real Chrome
npm run test:balance --prefix orbital-purge
```

- **Unit suite — 54 / 54 passing.** Covers initial state, movement/collision, dash and i-frames, rifle/reload/dry-fire, projectile hits, Skitter/Spitter/Brute/Shrieker/Burrower behaviour, VFX triggers, friendly fire, extraction and determinism. Directional/action tests cover cardinal facing and action timers. Carnage tests cover the standard arsenal, owned-weapon cycling and gore. Campaign tests cover all mission loops, conditions, difficulty/biome rules, starting weapons, boosters, ranks, Sentinel, Shrieker/Burrower, six-biome four-mission map system (3600×2400, structures, terrain, reachability, mission garrisons/patrols/wave plans), all POIs and biome hazard placement/damage. Armory/loadout tests cover all five armor passives, Longspur trigger latching, attachments/modules, weapon acquisition data, Pyre burn, Splitfang piercing, Gravewarden splash and Merit/exchange data. Tester Mode has a unit test for god mode, infinite ammo, triple damage and zero stratagem cooldowns. Browser E2E covers all eight Weapon Rack cards and their unlock flows. Five map tests now also cover 4 building kits (floor/walls/doors/pillars/stairs, 1–3 storey heights), 15 non-empty masks in an 18-image road autotile set, pro extended 30-tile cliff sets, cliff-gate movement rules and cliff-aware objective reachability. Two further tests lock the six-state direction-major atlas metadata and the hit/death animation timers and corpse lifecycle; a third asserts the 11 object clip atlases, their slots/fps/loops and Sentinel attack frames. The isometric migration foundation adds a 2:1 projection test (forward/inverse, tile diamond ratio, depth, ellipse footprints, grid round-trip and eight screen-compass facings) an isometric floor-set metadata/dimension test, an isometric structure manifest/in-place promotion test, an isometric props manifest/in-place promotion test, an isometric player atlas/job-count test, five-enemy isometric atlas/direction/slot tests, an isometric object/ambient clip metadata test, and an isometric VFX sheet/frame/anchor test.
- **Browser suite — passing.** Real mouse hold/clicks and key events in a newly launched headless Chrome at 1440 × 900. It switches the language selector through zh-Hans, de, zh-Hant and back to English, asserting translated campaign mission cards, board heading, deployment summary and synced selectors. It covers generated default world, Orbital Lance and Resupply, swapping Sentinel into the loadout and redeploying, Sentinel auto-fire, Extraction/victory, rematch, four weapon HUDs, pause/manual/resume/mute. After victory it asserts Kestrel ledger 25%, Battle Tracker entry and Local Directive reward, opens Armory: 400 test Requisition / 20 banked samples / 12 test Merit, buys/equips Sable Runner, buys/equips Range Finder, installs Targeting Link, claims Muzzle Brake License, buys the 80-REQ Sample Crate, checks DOM states, then Sector Ledger (six worlds, two panels, Anvil ASH VERGE unlocked), uses the ledger only as a progress map, then selects Fallow Crown on the campaign board and launches it with Grinder + Field Medic + Runner + Range Finder + Targeting Link; confirms 4 nests, 115 HP, 3 stims, armor runner, speed 1.08, attachment optic, spread 0.8, world cinder, biome volcanic. The armory expansion block then buys C-12 Pyre, buys R-5 Splitfang (REQ + samples), unlocks Cinder Veil and Quarry Warden (110 + 160 REQ), claims the T-8 Riptide Merit licence at 16 Merit, equips them, and after campaign completion confirms X-9 Gravewarden is awarded and equippable. Finally it plays all four campaign missions from the dossier through sequential unlocks, ending and credits. No console errors or page exceptions.
- **Mission map validation — passing.** `tests/e2e-maps.mjs` starts each campaign mission in a fresh Chrome at 1440 × 900 and asserts 3600×2400, adaptive zoom (0.818), map canvas width 3600, layout/map names, structure types and terrain types, initial enemy counts and patrol counts. Captures for review: [Bleeding Seam](captures/map-bleeding-seam.png), [Bellworks](captures/map-bellworks.png), [Caldera Cistern](captures/map-caldera-cistern.png), [Crown Rootworks](captures/map-crown-rootworks.png). No browser errors.
- **Tester Mode validation — passing.** A fresh Chrome profile clicks the title **Tester mode** button: the profile reaches 8 weapons, 5 armors, 4 attachments, 3 modules, 2500 XP, 999999 Requisition/samples/Merit, six worlds at 100% liberation and zero campaign completions. The board shows all four campaign missions enabled, 8 loadout weapons, all eight Weapon Rack cards and all five armor cards equip-able. The Tester Sandbox is opened and configured for **Tallow Gate / HATCH CULL / LEGEND / FRENZIED BROOD + IRONHIDE SHELLS** (biome highlands); the launched game reports 8 owned weapons and `campaignRun: null`. In that real match a 60-damage hit is ignored, stratagem cooldowns are zero, real mouse fire fired twice while ammo stayed 24/24 and reserve 144, and a 450-HP Legend Ironhide Brute took two 72-damage tester hits (450→306). Clearing the sandbox and extracting yields victory with `campaign.completed.length = 0`, no campaign memo and no ending overlay. Toggling Tester mode off restores sequential campaign locks and hides the Sandbox button while the granted gear remains. No console errors.
- **Armory real-play validation — passing.** `tests/e2e-armory-gameplay.mjs` launches a fresh browser, unlocks the eight-weapon roster, starts a live match with each new arm, and drives the mouse input the same way a player does. C-12 Pyre: 4–5 shots while holding mouse, ammo drops 32→27–28, Brute 240→169–183 HP, burn timer 2.2s active and burning after release; Cinder Veil asserts speed 1.1, reload 0.9, spread 0.92. R-5 Splitfang: one click, ammo 6→5, three lined-up Skitters killed by one piercing round; HUD name/icon (64px) verified. T-8 Riptide: 6–7 shots during a 300ms hold, 40→33–34 ammo, Brute damaged; Runner speed 1.08 verified. X-9 Gravewarden: one click, ammo 4→3, both Skitters killed by direct+splash, explosion VFX queued; HUD name/icon verified; Quarry Warden maxHp/hp 125, damageTakenMult 0.85, speed 0.94, and a 20-damage hit lands as 17 (hp 125→108). All eight weapons appear in canonical slot order. Local run passes with a clean console; the same script also accepts `ARMORY_E2E_URL` for a live target. The live rev35 run passed all gameplay/HUD assertions but logged one HTTP 429 for an existing asset URL, so only the local run can be called console-error-free.
- **Balance probe.** With the redesigned 3600×2400 maps, an autopilot using the public simulation API completes five seeds (1, 2, 3, 11, 42) in **1:13–8:15**, killing **94–633** hostiles with **38–272** damage taken. The great variance comes from the new chokepoints, braided channels, mission garrisons and patrols; all five still end in extraction. It exercises full objective clears, resupply, orbital/frag usage and extraction. This is an aimbot sanity check, not a human skill estimate.
- **Campaign slice verification (FALLOW CROWN).** The browser E2E now walks all four campaign missions through the Campaign dossier: it verifies sequential unlock gates, selected-world/operation overrides, campaign-aware after-action memos, the four-step `campaign.completed` profile progression, the final `THE LEDGER REMAINS OPEN` ending overlay, the Credits screen from both title and ending, and the `4 / 4 COMPLETE` campaign dossier after returning. All campaign text is also checked in the localized UI; static coverage for the new DOM/campaign strings has no missing translations.
- **Live Ember check (Localization, revision 24).** A fresh headless-Chrome profile loaded `/play/orbital-purge` at 1440 × 900. Switching the title selector to zh-Hans set `<html lang="zh-Hans">`, stored `zh-Hans`, rendered `轨道 / 净化`, `开始空投`, translated the mission list (`净化协议`, `巢卵清除`, `暗投回收`, `静默上行`) and summary (`标准`, `部署产出`), and in-game HUD (`剩余 3 座尖塔`, `VK-7 脉冲步枪`, `就绪`, translated stratagem names and deployment alert). The pause-menu selector switched to German live (`MISSION PAUSIERT`, `Feuer einstellen.`, `3 SPIREN ÜBRIG`, `VK-7-PULSGEWEHR`, `BEREIT`). Switching to zh-Hant (`軌道 / 淨化`) and reloading preserved `zh-Hant`, `localStorage`, `<html lang>` and the selector value. No console errors. Captures: [`captures/i18n-title-zh-Hans.png`](captures/i18n-title-zh-Hans.png), [`captures/i18n-title-zh-Hant.png`](captures/i18n-title-zh-Hant.png), [`captures/i18n-board-zh-Hans.png`](captures/i18n-board-zh-Hans.png), [`captures/i18n-hud-zh-Hans.png`](captures/i18n-hud-zh-Hans.png), [`captures/i18n-pause-de.png`](captures/i18n-pause-de.png). Earlier rev23 verified the expansion PixelLab art; prior revisions through rev21 are recorded in `docs/EXPANSION_STATUS.md`.
- **Live Ember check (FALLOW CROWN campaign, revision 25).** A fresh headless-Chrome profile opened the Campaign dossier on `/play/orbital-purge` at 1440 × 900: `0 / 4`, missions `QUIET SEED`, `THE FOUNDRY CHOIR`, `RIPE CHIMNEY`, `FALLOW CROWN`, with only the first unlocked. The live run completed all four missions in sequence (1/4 → 4/4), confirmed the final ending `THE LEDGER REMAINS OPEN` with 4 paragraphs, opened Credits from the ending (`Credits & attribution.`, PixelLab budget `114.56682`, Helldivers Wiki research notice and MIT notice present), and returned to the normal after-action report. No console errors. Captures: [`captures/campaign-dossier.png`](captures/campaign-dossier.png), [`captures/campaign-board.png`](captures/campaign-board.png), [`captures/campaign-ending.png`](captures/campaign-ending.png), [`captures/campaign-credits.png`](captures/campaign-credits.png), [`captures/campaign-dossier-zh-Hans.png`](captures/campaign-dossier-zh-Hans.png), [`campaign-live-credits.png`](captures/campaign-live-credits.png) (live capture). Earlier rev24 verified localization; rev23 verified art loading.
- **Live Ember check (FALLOW CROWN campaign art, revision 26).** A fresh headless-Chrome profile loaded `/play/orbital-purge` and reported 71 asset URLs. The Campaign dossier showed the 512px key illustration and four 64px mission icons; the renderer loaded the 128px Crown root-nest and the 512px ending artwork. Starting the final campaign mission showed `campaignMissionId = fallow-crown` and the Crown root-nest sprites in-world. Opening the campaign ending displayed the ending illustration (512px). No console errors. Captures: [`captures/campaign-dossier.png`](captures/campaign-dossier.png), [`captures/campaign-ending.png`](captures/campaign-ending.png), [`captures/campaign-crown-mission-live.png`](captures/campaign-crown-mission-live.png), [`captures/campaign-art-contact-sheet.png`](captures/campaign-art-contact-sheet.png). Earlier rev25 verified all four mission completions, ending and Credits.
- **Live Ember check (mission gating, revision 27).** A fresh headless-Chrome profile opened the Operation Board: `purge` enabled; `hatch`, `recovery`, `uplink` disabled. After completing campaign mission Quiet Seed, `profile.campaign.completed = [quiet-seed]` and the board refreshed with `purge` and `uplink` enabled while `hatch` and `recovery` remained disabled — confirming sequential mission-type gating in the live game. No console errors. Capture: [`captures/campaign-gated-board-live.png`](captures/campaign-gated-board-live.png). Earlier rev26 verified campaign art; rev25 verified the four-mission campaign flow.
- **Live Ember check (campaign board labels, revision 29).** Selecting Campaign → Quiet Seed returned to the Operation Board with the mission card reading `QUIET SEED / OP-I-1`, the base-mission line reading `PURGE PROTOCOL`, the campaign strip reading `CAMPAIGN I // OP-I-1 // QUIET SEED`, and the deployment summary beginning `KESTREL-9 // QUIET SEED // STANDARD …`. All difficulty and condition controls were locked. Base mission buttons were absent while the campaign mission was selected. No console errors. Capture: [`captures/campaign-board.png`](captures/campaign-board.png). Earlier rev27 verified Operation Board mission gating; rev26 verified campaign art.
- **Live Ember check (lock prerequisite labels, revision 30).** On a fresh profile the Operation Board showed `hatch` = disabled + `LOCKED — COMPLETE / RIPE CHIMNEY`, `recovery` = disabled + `LOCKED — COMPLETE / THE FOUNDRY CHOIR`, `uplink` = disabled + `LOCKED — COMPLETE / QUIET SEED`, and `purge` enabled. This corrects the earlier circular-looking labels that named the mission using the loop rather than the mission required to unlock it.
- **Live Ember check (campaign-only board, revision 31).** A fresh headless-Chrome profile opened `/play/orbital-purge` → Operation Board. The `01 / OPERATION` panel listed four campaign cards: `quiet-seed` enabled/selected and `foundry-choir`, `ripe-chimney`, `fallow-crown` disabled. Searching the board and Campaign dossier text for `PURGE PROTOCOL|HATCH CULL|DEAD DROP|SILENT UPLINK` returned zero matches. The Sector Ledger copy read `local progress map of six fronts`, its focus was `KESTREL-9`, and the ledger card is visually a progress map, not the drop selector. No console errors. Captures: [`captures/campaign-board.png`](captures/campaign-board.png), [`captures/campaign-dossier.png`](captures/campaign-dossier.png), [`captures/ledger.png`](captures/ledger.png).
- **Live Ember check (campaign progress panel, revision 32).** Fresh headless-Chrome board at 1440×900 showed title `01 / CAMPAIGN PROGRESS / FALLOW CROWN`, progress block `CAMPAIGN I // FALLOW CROWN`, `0 / 4`, `NEXT MISSION / QUIET SEED`, bar width `0%`; mission rewards read `KESTREL-9 · READY` for Quiet Seed and world names for the three locked missions. E2E also asserts progress increments `1 / 4` … `4 / 4`, the next-mission label, and `CAMPAIGN COMPLETE` after the ending. No console errors. Capture: [`captures/campaign-board.png`](captures/campaign-board.png).
- **Live Ember check (Armory expansion, revision 34).** Fresh headless-Chrome at 1440 × 900 loaded `/play/orbital-purge` with 80 asset URLs. The Armory heading read `Armory.`, the Weapon Rack rendered 8 weapon cards and 5 armor cards, and all 13 icon images loaded at 64px. With test-fixture balances of 600 Requisition / 30 samples / 16 Merit, the live UI accepted C-12 Pyre (140 REQ), R-5 Splitfang (150 REQ + 4 samples), Cinder Veil (110 REQ), Quarry Warden (160 REQ), and the T-8 Riptide Merit licence at 16 Merit, ending at 40 REQ / 26 samples; the profile owned seven weapons and three armors and equipped T-8 Riptide + Quarry Warden. The board loadout then showed 7 owned weapon cards and the campaign deployment summary named T-8 RIPTIDE / QUARRY WARDEN. No console errors. Capture: [`captures/armory-expansion-live.png`](captures/armory-expansion-live.png).
- **Live Ember check (Tester Mode, revision 36).** The tester E2E ran against `/play/orbital-purge` with `TESTER_E2E_URL` and passed: title toggle granted 8 weapons / 5 armors / 4 attachments / 3 modules and 2500 XP / 999999 Requisition+samples+Merit; all four campaign cards and all armory cards became enabled with zero campaign completions. The sandbox launched Tallow Gate / HATCH CULL / LEGEND / FRENZIED BROOD + IRONHIDE SHELLS (biome highlands), real mouse fire held ammo at 24/24 + 144 reserve and a 450-HP Brute took two tester hits to 306 HP. Sandbox extraction returned victory without campaign completion or memo; toggling Tester mode off restored sequential locks while keeping granted gear. No browser console errors or exceptions.
- **Live Ember check (mission maps, revision 37).** `MAPS_E2E_URL` pointed `tests/e2e-maps.mjs` at `/play/orbital-purge`; all four campaign missions passed the same assertions as the local run: 3600×2400 worlds, 0.818 zoom, map names, terrain/structure types, 12/13/12/13 initial enemies, patrol counts and wave plans. Screenshots were refreshed from live: [`captures/map-bleeding-seam.png`](captures/map-bleeding-seam.png), [`captures/map-bellworks.png`](captures/map-bellworks.png), [`captures/map-caldera-cistern.png`](captures/map-caldera-cistern.png), [`captures/map-crown-rootworks.png`](captures/map-crown-rootworks.png). No browser exceptions or console errors.
- **Live Ember check (mission map art, revision 38).** `/play/orbital-purge` loaded 100 asset URLs and `e2e-maps` passed again on all four missions, refreshing the four live screenshots. The map views now show generated base terrain (seam/Foundry/caldera/root tiles), road lanes, lava channels, iron-timber bridges and generated top-down sprites for every building type; root-wall segments rotate for vertical spans. No browser exceptions or console errors.
- **Live Ember check (advanced map detail, revision 39).** `/play/orbital-purge` now loads **480 asset URLs** (rev38 100 + 380 new kit/cliff/road/object files). `MAPS_E2E_URL` runs of `tests/e2e-maps.mjs` passed on all four missions and refreshed the objective screenshots plus the new `map-*-cliff.png` elevation captures with no browser exceptions or console errors. Live checks confirmed the new `highGround` terrain on Bellworks, all structure types and enemy counts unchanged, and the expanded 427 KB bundle validated cleanly.
- **Live Ember check (animation/VFX/static refresh, revision 40).** Publishing uploaded 71 new content-hashed files for the four refreshed actor atlases, four VFX PNG/GIF pairs and 59 static refreshed paths; `/play/orbital-purge` again passed `MAPS_E2E_URL` `tests/e2e-maps.mjs` on all four missions with no browser exceptions or console errors, and the refreshed map screenshots load the new art. Local browser smoke, Tester Mode and Armory gameplay E2E passed with the refreshed assets.
- **Live Ember check (illustration/ground completion, revision 41).** Publishing uploaded 9 content-hashed files (3 illustrations + 6 ground swatches) at 480 asset URLs; `/play/orbital-purge` passed `MAPS_E2E_URL` `tests/e2e-maps.mjs` on all four missions with no browser exceptions or console errors. Local unit, smoke, Tester Mode and Armory gameplay suites passed after the changes.
- **Live Ember check (Shrieker/Burrower direction animation, revision 42).** Publishing uploaded 2 new enemy atlases (482 asset URLs) and the six-actor runtime metadata. `/play/orbital-purge` passed `MAPS_E2E_URL` `tests/e2e-maps.mjs` on all four missions with no browser exceptions or console errors. Local unit and interactive smoke E2E passed with all six direction-major atlases and the refreshed credits total.
- **Live Ember check (interactive object and ambient clips, revision 43).** Publishing uploaded 11 clip atlases (493 asset URLs) and the object-animation runtime metadata; `/play/orbital-purge` passed `MAPS_E2E_URL` `tests/e2e-maps.mjs` on all four missions with no browser exceptions or console errors. Local unit, smoke, Tester Mode and Armory gameplay E2E suites passed with the animated objects and refreshed credits total.
- **Live Ember check (isometric renderer pilot, revision 44).** `/play/orbital-purge?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1`, including the iso world/screen round-trip and fresh `map-*-iso.png` captures; no browser exceptions or console errors. Default top-down mode remains unchanged. No new assets uploaded; 493 URLs; budget unchanged.
- **Live Ember check (isometric ground tiles, revision 45).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1` with the 16 new 2:1 diamond floor files (509 asset URLs) and refreshed `map-*-iso.png` captures; no browser exceptions or console errors. Default top-down E2E and map E2E passed unchanged. Balance 344.65406933704.
- **Live Ember check (isometric structures, revision 46).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1` after 13 content-hashed isometric structure sprites were uploaded (509 asset URLs); refreshed `map-*-iso.png` captures show the new 3/4-view buildings on the generated iso floor. No browser exceptions or console errors; default top-down E2E passed. Balance 324.65406933704.
- **Live Ember check (isometric props + minimap, revision 47).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1` after 10 content-hashed iso prop/boulder/spore files were uploaded (509 asset URLs). Refreshed `map-*-iso.png` captures now show iso props and the projected diamond minimap; no browser exceptions or console errors. Default top-down E2E passed. Balance 314.65406933704.
- **Live Ember check (isometric player animation, revision 48).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1` after the 1024×960 eight-direction player atlas was uploaded (510 asset URLs). Refreshed `map-*-iso.png` captures show the iso player bank; no browser exceptions or console errors. Default top-down E2E passed. Balance 248.65406933704.
- **Live Ember check (isometric enemies, revision 49).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1` after five enemy iso atlases were uploaded (515 asset URLs). Refreshed `map-*-iso.png` captures show the six-actor iso banks; no browser exceptions or console errors. Default top-down E2E passed. Balance 97.65406933704.
- **Live Ember check (isometric objects, revision 50).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1` after 11 iso object/ambient atlases were uploaded (526 asset URLs). Refreshed `map-*-iso.png` captures show iso objects/hazards; no browser exceptions or console errors. Default top-down E2E passed. Balance 63.65406933704.
- **Live Ember check (isometric combat VFX, revision 51).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1` after four iso VFX sheets were uploaded (530 asset URLs); E2E asserts orbitalIso/ichorIso/goreIso/bloodIso loaded with 29/24/32/24 frames. No browser exceptions or console errors. Default top-down E2E passed. Balance 33.65406933704.
- **Live Ember check (isometric terrain overlay, revision 52).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1`; E2E asserts isoFloor + isoOverlay exist, overlay 6000×3000, and all four iso VFX loaded. Refreshed captures show code-drawn iso roads/channels/bridges/raised slabs; old topdown map feature layer no longer drawn. No exceptions/console errors. Default top-down E2E passed. Budget unchanged 33.65406933704.
- **Live Ember check (footprint anchors + debug overlay, revision 53).** `?seed=12345&iso=1` passed all four missions through `MAPS_E2E_URL` + `MAPS_E2E_QUERY=iso=1`; the E2E wrote `captures/map-bleeding-seam-iso-footprints.png` with `debugFootprints` on, then cleared it for normal captures. No exceptions/console errors. Default top-down E2E passed. Budget unchanged 33.65406933704.
- **Live Ember check (default isometric, revision 54).** Bare production URL `https://47.79.253.61.nip.io/play/orbital-purge` (no `iso=1`) passed all four missions through `MAPS_E2E_URL`; `zoom 0.5625`, iso floor/overlay/VFX assertions and footprint debug capture all passed. Live `LIVE_URL` default-URL armory gameplay passed all four weapons + both armors with real mouse input in iso. Live `MAPS_E2E_QUERY=topdown=1` passed all four missions through the legacy topdown fallback. No exceptions/console errors; budget unchanged 33.65406933704.
- **Live Ember check (iso actor draw hotfix, revision 55).** Bare production URL passed `e2e-maps` on all four missions with new assertions: six iso actor packs loaded as images, player naturalWidth1024/dirs8, enemy dirs4, and `__actorDraw.player > 0` on every mission including Fallow Crown. Refreshed `map-crown-rootworks-iso.png` now shows the player. Local default-iso real-mouse armory E2E, unit tests and legacy top-down E2E re-ran PASS. Budget unchanged 33.65406933704.
- **Live Ember check (backgroundless cleanup, revision 56).** Bare production URL passed default iso `e2e-maps` on all four missions with refreshed cleaned actor/object/structure/prop captures and actor-draw assertions. Ember re-uploaded 36 content-hashed cleaned atlas/asset files (530 asset URLs). Local `npm test`, default iso maps, legacy top-down E2E, and default-iso real-mouse armory all pass after cleanup. Budget now 10.65406933704.
- **Live Ember check (shadows + performance, revision 57).** Bare production URL passed default iso `e2e-maps` on all four missions with updated assertions: `isoMap` 6000 wide, legacy topdown `renderer.map === null` in iso mode, actor draws succeeded. Final code passed local unit54, default iso maps, legacy top-down E2E and default-iso real-mouse armory. Local benchmark 24.5ms → 10.98ms average render / 60.9fps headless. Budget unchanged 10.65406933704.
- **Live Ember check (final object regen + graphics settings, revision 58).** Bare production URL passed `e2e-maps` on all four missions with final cleaned `spire/hazardGeyser/hazardSpores/sentinel/poiSurvey` assets uploaded (5 new hashed files, 530 asset URLs), plus new settings assertions for title/pause GRAPHICS presets and SCREEN SHAKE persistence. Local unit54, iso maps, legacy topdown smoke and default-iso real-mouse armory re-ran PASS. Budget 5.65406933704 remaining.
- **Live Ember check (walk-while-firing fix, revision 59).** Bare production URL passed default iso `e2e-maps` on all four missions including the new state-policy assertions; legacy top-down E2E also passed. Walking + automatic fire now plays move frames instead of standing attack frames. Budget unchanged.
- **Previous carnage live check (revision 7)** confirmed gore VFX sheets, decals, gib stats and the Ripper/Grinder live HUD.

The local server listens on `127.0.0.1:4180` by default; the browser test chooses its own ports and Chrome temp profile, and cleans both up. Chrome is auto-detected (or set `CHROME_PATH`). The test uses no Playwright/Puppeteer dependency: `tests/cdp-client.mjs` speaks the DevTools protocol over Node's built-in WebSocket/fetch.

## Run locally and publish to Ember

```powershell
# local standalone
npm install --prefix orbital-purge
npm start --prefix orbital-purge
# → http://127.0.0.1:4180 (append ?autostart=1&seed=12345 to skip the title)

# publish / update the Ember build
node orbital-purge/tools/build-ember.mjs
```

Ember's runtime only stores a 3D scene document with an attached script. `build-ember.mjs`:

1. esbuild-bundles `src/main.js` into one IIFE and minifies it;
2. uploads every PixelLab PNG/GIF — including the four combat character atlases from `directions/manifest.json` and the weapon icons, blood decal and gore/blood sheets from `carnage/manifest.json` — as an Ember project asset and maps relative asset paths to returned URLs;
3. prepends a small prelude that overwrites/inserts `#app`, our `<style>` and `window.__ORBITAL_PURGE_ASSETS__` / `window.__ORBITAL_PURGE_VFX_META__`;
4. validates and publishes the single-script document to slug `orbital-purge`.

It defaults to Ember host `https://47.79.253.61.nip.io`, creates one guest session if `.ember-orbital-token.json` is absent, and caches project state in `.ember-orbital-build.json` (both are gitignored, along with other workspace credentials). Override with `EMBER_BASE` or `ORBITAL_SLUG`. The published project is `c7a816be-7988-4b9a-960e-c667c6ea2846`, the published page is <https://47.79.253.61.nip.io/play/orbital-purge>, and the publish record is the ignored `.ember-orbital-build.json` in the workspace root.

The game document uses `kind: "3d"`, a single runtime-script entity, zero gravity and a fixed `1/60` timestep. The bundled app mounts itself as a full-viewport overlay so Ember's player chrome never obscures the HUD; `document.title` is restored to `ORBITAL PURGE — Hive Protocol` after mount.

## Desktop window builds

The same standalone game also runs offline as a native Electron desktop window.

| Target | Build command (on that OS) | Output |
| --- | --- | --- |
| Windows x64 | `npm run dist:win --prefix orbital-purge` | `dist-desktop/ORBITAL-PURGE-0.2.0-win-x64.exe` + `.zip` |
| macOS x64 + arm64 | `npm run dist:mac --prefix orbital-purge` | `.dmg` + `.zip` for both architectures |
| Linux x64 | `npm run dist:linux --prefix orbital-purge` | `.AppImage` + `.tar.gz` |

Run from source with `npm run desktop --prefix orbital-purge`. The Windows artifacts are built and the unpacked app was launched from the generated ZIP: title, local game runtime, all four VFX sets and the weapon HUD switch were verified inside the Electron window. The builds are unsigned; macOS/Linux outputs must be produced by their native builders (the included GitHub Actions matrix does this). Full instructions, signing notes and Gatekeeper/FUSE caveats are in [`desktop/README.md`](desktop/README.md).

## Design lineage and original-IP boundary

The brief was *inspired by Helldivers*, so the mechanical lineage is explicit:

**Research notes:** [`docs/HELLDIVERS_STUDY.md`](docs/HELLDIVERS_STUDY.md) records the pre-study self-audit, the wiki system model, what is implemented today, and the original-IP roadmap for the remaining armory, enemy ecology, local campaign and biome work. It is a design reference, not a copy of wiki content.

**Expanded-scope research gate:** [`docs/RESEARCH_AUDIT.md`](docs/RESEARCH_AUDIT.md) adds confidence ratings for every requested wiki section, the system-connection model, the concrete gap between the current build and the new multi-biome/multi-layout/deeper-loadout requirement, and the worldgen migration plan. It is the Phase-0 artifact that must be read before the expanded map-generator work begins.

**Expanded-scope completion audit:** [`docs/EXPANSION_STATUS.md`](docs/EXPANSION_STATUS.md) maps every requested gameplay/system area to its implementation and verification evidence, and records the delivered PixelLab expansion art pass, verification evidence and budget.

**Campaign story bible:** [`docs/CAMPAIGN_STORYLINES.md`](docs/CAMPAIGN_STORYLINES.md) — **THE LONG LEDGER**, an original four-campaign narrative arc for future development: *Fallow Crown*, *The Ripe Season*, *The Second Shift* and *The Long Audit*. It includes cast voices, operation-by-operation beats, endings, existing-system hooks and a wiki-derived structure/guardrail note.
Chinese editions: [简体中文](docs/CAMPAIGN_STORYLINES.zh-Hans.md) · [繁體中文](docs/CAMPAIGN_STORYLINES.zh-Hant.md).

- top-down solo twin-stick combat against alien bugs, friendly fire, and drops into a hostile sector — [Helldivers on Wikipedia](https://en.wikipedia.org/wiki/Helldivers);
- a two-step stratagem flow: arrow authorization sequence first, then a targeted call — [Destructoid's Helldivers review](https://www.destructoid.com/reviews/review-hell-divers/) describes the arrow-code then beacon-throw pattern;
- escalating bug pressure and a timed extraction under a final swarm — [Helldivers wiki.gg enemy notes](https://helldivers.wiki.gg/wiki/Helldivers_1:Enemies) and stratagem reference snippets (Fandom returned HTTP 403 during research; no content was copied from it).
- the Campaign Director pass read the [Helldivers Wiki home](https://helldivers.wiki.gg/), [Missions](https://helldivers.wiki.gg/wiki/Missions) and associated mechanic lists for high-level ideas (mission variety, modifiers, loadout choice and progression). ORBITAL PURGE implements original operations (Purge Protocol / Hatch Cull / Dead Drop / Silent Uplink), its own conditions, ranks, booster names and numbers; no wiki text, icons, stats, names or media were copied.

**Nothing from Helldivers is reused.** No Super Earth/Terminids/SEAF names, logos, armour designs, stratagem names, icons, maps, sounds, music or lifted text. ORBITAL PURGE uses its own Vanguard Orbital Corps, Hive Protocol, Sector 7G, Brood Spires, Skitter/Spitter/Brute/Shrieker taxonomy, codes, sprites, PixelLab low-detail key art and synthesized sounds. Reference reading was for design understanding only.

## Prototype scope

Four operations on seeded, generated maps, solo play only, keyboard/mouse only. Local Vanguard progression, four threat tiers, tactical conditions, starting-weapon choice, five boosters, five armor classes with passives, local Requisition unlocks, an eight-weapon armory including the L-7 Longspur precision rifle, the Sentinel Turret stratagem, the flying Shrieker, the Burrower ambusher, the six-world local Sector Ledger, six biome rules/visuals and four mission-specific 3600×2400 battlefield maps with terrain zones, solid structures and custom enemy plans are implemented; progression is stored per browser/Electron profile, not in accounts or the cloud. Multi-mission Operation chains, minor POIs, final PixelLab biome tilesets/props, more enemy species/bosses, deeper loadout/attachment/module systems, cloud saves, touch controls and gamepad mapping remain future work. Samples and accuracy are recorded for the after-action report.

## Deferred: online co-op

Online **2–4 player co-op** was part of the original recommendation but is intentionally not shipped in this prototype. It cannot be delivered honestly as a client-only change: the Ember player and the Electron wrapper currently serve a single-player page with no authoritative multiplayer service, accounts or matchmaking. A real co-op release needs a different architecture and a separate milestone:

- an authoritative room server that owns each seeded `Game` instance and accepts only player inputs, so clients cannot teleport or forge damage;
- a lobby/join flow with room codes, ready-up, squad slot and host migration or graceful disconnect;
- input sequence numbers, deterministic `Game.step(1/60)` lockstep or snapshots, late-join/reconnect and interpolation for latency;
- shared difficulty and modifiers chosen by the host, individual loadouts and independent stratagem cooldowns;
- explicit friendly-fire rules, downed/revive (or reinforcement drop) flow, shared samples and squad after-action stats;
- abuse/rate limiting, telemetry, code signing and a hosted server to operate the service.

The current `Game` class is deterministic, seeded, DOM-free and records events through `drainEvents()`, which is a solid foundation for that server. What is shipped here is **solo play only**; there is no hidden co-op code or claim of network play. The next step would be an authoritative WebSocket server plus a 2-player vertical slice before expanding to four players.


Localization was added after the PixelLab-expansion milestone and is documented in the **Languages and localization** section above; the statically extracted DOM coverage check found **0 untranslated strings** (aside from proper nouns/control labels) in all three target languages.
