# ORBITAL PURGE — expanded-scope status audit

Audit date: 2026-12-31. Scope source: the expanded goal handed off after the
research/self-audit commit. This is a requirement-to-evidence matrix, not a
claim that unfinished art exists.

## Requirement evidence

| Requested area | Implemented evidence | Status |
| --- | --- | --- |
| Helldivers Wiki research and self-audit | `docs/HELLDIVERS_STUDY.md`, `docs/RESEARCH_AUDIT.md` (confidence before/after, connection model, IP boundaries, gap analysis); `.tmp/wiki-study/` is untracked research material | Done |
| Deeper weapons | VK-7 pulse rifle, MK-2 Ripper, M-90 Grinder and L-7 Longspur with distinct ammo, cadence, spread, damage/range and HUD states; 4 attachments (Factory, Range Finder, Muzzle Brake, Match Rounds); Longspur is selectable as starting gun | Done |
| Deeper stratagems | Orbital Lance, Resupply, Sentinel Turret and mission-gated Extraction; **2-of-3 support loadout picker**; HUD/loadout validation; inactive codes are inert | Done |
| Armors / passives | Vanguard Issue, Sable Runner, Iron Bulwark with reload/spread, speed/dash and damage-taken passives; local unlock and equip flow | Done |
| Boosters | Field Standard, Butcher, Fleetfoot, Field Medic, Scavenger; rank unlocks and per-run effects | Done |
| Modules | Targeting Link (Orbital/Sentinel cooldown −15%), Supply Rigging (Resupply cooldown −15%), Reactive Plating (damage taken −8%) bought with samples + Requisition and always active once installed | Done |
| Seeded multi-biome maps | Six biomes/rules/atmospheres: Basalt Canyon, Ash Verge, Basalt Caldera, Stonewatch Highlands, Cobalt Frost, Verdant Mire; six Sector Ledger worlds | Done (procedural art pass) |
| Seeded multi-layout maps | `src/worldgen.js`: basin, corridor, terraces, outpost, arena; deterministic per seed/world/mission; rocks, decor, objective anchors, LZ and hazard/POI slots are per-game data; simulation and renderer consume generated data | Done |
| Hazards | Seeded Thermal Vents, Cryo Seams and continuous Toxic Spore Banks with warning/active cycles, damage and procedural canvas warnings; placements clear of anchors/POIs/rocks/LZ; Kestrel safe baseline | Done (procedural art pass) |
| POIs | Survey Relay (hold), Field Cache (walk-over reward) and destructible Brood Clutch (samples + Skitters); optional, minimap markers, extraction bonuses | Done (reused/placeholder sprites) |
| Planet-to-map rules | Sector Ledger world → biome → tint/haze/rule + layout pool + hazard set; selected front changes deployment and summary | Done (procedural art pass) |
| Local Galactic War / campaign | Six-world local Sector Ledger with liberation percent, supply-link unlock chain, 60 Requisition liberation bonus, local-only progress; no fake global player numbers | Done |
| Local Major Order analogue | Weekly Local Directive (Clean Sweep, Sample Drive, Brood Cull, Shift the Front, Veteran Contract) with eventual contract and rewards | Done |
| Battle Tracker | Personal last-12 result log with timestamps, extraction/signal-lost, world, mission and difficulty; Sector Ledger panel | Done |
| Deeper level/store/warbond progression | 5 rank thresholds; XP, Requisition, banked extraction samples and Merit; Armory armor/attachment/module purchases; free 6-tier Service Ledger; 3-offer weekly Requisition Exchange; profile migration | Done |
| PixelLab asset constraint | Existing delivered sprites/atlases were generated with PixelLab and credited in README/manifests; **no token was ever read from chat or hardcoded**. No new PixelLab assets were generated in this expansion because `PIXELLAB_API_KEY` is absent from the process/user/machine environment on every checked round. Current biome/hazard/POI/attachment visuals use existing PixelLab sprites and clearly labelled procedural canvas markers. | **Blocked externally** |
| Verify / publish / commit each milestone | `npm test` 32/32, `npm run test:e2e`, balance probe and live Ember checks recorded in README; milestones published on Ember rev 15–21 and committed through `f79cba9`; Windows bundle rebuilt after each runtime milestone | Done for shipped scope |

## PixelLab blocker and remaining art pass

The environment key is missing:

```
$env:PIXELLAB_API_KEY  -> not set (Process/User/Machine)
```

The project deliberately does not reuse the token pasted earlier in chat.
Last verified PixelLab budget: **90.56682 spent across seven passes;
1046.654069337044 remaining**. Manifest files:
`assets/pixellab/{manifest.json,directions/manifest.json,carnage/manifest.json,combat/manifest.json,enemies/manifest.json,armory/manifest.json}`.
The existing build uploads PNG/GIF from those manifests (40 asset URLs at last
build); any new manifest or asset folder needs an upload handler added to
`tools/build-ember.mjs`.

When the key is exported into the session environment, the remaining art pass is:

1. Generate and inspect six original top-down ground/tileset treatments with
   biome transitions for Basalt Canyon, Ash Verge, Basalt Caldera, Stonewatch
   Highlands, Cobalt Frost and Verdant Mire.
2. Generate biome-specific props/decor (rock alternatives, vents, spore banks,
   crystal/ice features) and dedicated hazard warning/active props to replace
   the procedural rings.
3. Generate POI props/icons for Survey Relay, Field Cache and Brood Clutch to
   replace reused pod/spore sprites.
4. Generate optional Armory icons for the four attachments, three modules and
   Service Ledger/Exchange items; keep UI fallback icons until these exist.
5. Record each pass in manifests and README budget/provenance; add upload
   handlers if a new manifest is needed; run unit/E2E/live verification,
   rebuild Windows artifacts, publish to Ember and commit.

## Verification snapshot

- Unit suite: **32/32 passing** (`npm test --prefix orbital-purge`).
- Browser E2E: passes through boot, deployment, arrows, loadout swap, Sentinel
  auto-fire, extraction, rematch, four weapons, pause/manual, Armory purchase
  (armor, attachment, module), Service Ledger claim, Exchange buy, Sector
  Ledger, Anvil unlock/ASH VERGE and Hatch Cull with generated map state.
- Balance probe on the default Kestrel/Canyon/Orbital+Resupply setup: all five
  seeds win; latest recorded values in README (1:24–2:32). Kestrel has no
  hazards by design, so hazard additions do not alter that probe.
- Live Ember: revision **21**, valid, <https://47.79.253.61.nip.io/play/orbital-purge>.
  Last live checks: generated layouts/biomes (rev15), POIs/survey hold (rev16),
  stratagem swap (rev17), directive/tracker victory (rev18), attachment/module
  purchase effects (rev19), service claim/exchange (rev20), active Cinder
  Thermal Vent (rev21). No console errors in those runs.
- Windows artifacts rebuilt after rev21: `dist-desktop/ORBITAL-PURGE-0.2.0-win-x64.zip`
  and `.exe`.

## Not required in this pass / deliberately deferred

Cloud accounts or shared Galactic War state, real-money purchases, co-op,
gamepad/remapping, per-weapon XP upgrade ranks, support-weapon slot and a
cosmetic wardrobe remain future ideas. Local Directive/Battle Tracker are
explicitly single-player profile systems and never claim live community totals.
