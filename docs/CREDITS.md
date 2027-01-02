# ORBITAL PURGE — Credits and attribution

## ORBITAL PURGE

Original game design, code, narrative, worldbuilding, interface and pixel-art
direction: the ORBITAL PURGE project. *Vanguard Orbital Corps* is a fictional
in-game organisation. **Campaign I — Fallow Crown** follows *THE LONG LEDGER*
campaign bible in [`CAMPAIGN_STORYLINES.md`](CAMPAIGN_STORYLINES.md).

## Art — PixelLab

All runtime pixel sprites, animations, VFX frames, icons, biome swatches,
props and hazard art were generated with **PixelLab** and integrated from
recorded manifests. Prompt, seed, dimensions, hashes and budget records live
under [`assets/pixellab/`](../assets/pixellab/). Twenty-six recorded art passes total **1174.06682 generations**; remaining balance at the last recorded pass is **0.1540693370400277**. The visual upgrade pass adds five lite `/vfx` game_pack effects (arc slash, shrapnel sparks, toxic smoke puff, pickup chime, ember burst explosion =5 generations) and OpenGL lite normal maps for four 4-frame iso floor strips plus a 32-frame player-idle strip (0.5 generations total). Normal-map provenance is in [`assets/pixellab/upgrade/normals/manifest.json`](../assets/pixellab/upgrade/normals/manifest.json); VFX provenance is in [`assets/pixellab/upgrade/vfx-manifest.json`](../assets/pixellab/upgrade/vfx-manifest.json). The FALLOW CROWN campaign art pass adds two 512×288 illustrations, a 128×128 Crown root-nest target sprite and four 64×64 mission icons (9 generations), documented in [`assets/pixellab/campaign/`](../assets/pixellab/campaign/). The Armory expansion pass adds four 64×64 weapon icons and five 64×64 armor icons (9 generations), documented in [`assets/pixellab/armory-expansion/`](../assets/pixellab/armory-expansion/). The mission-map art pass adds four terrain tiles, road/lava/bridge route tiles and thirteen top-down building sprites (35 generations including one transparent-size regeneration batch), documented in [`assets/pixellab/maps/`](../assets/pixellab/maps/).

## Research and attribution

The supplied Helldivers Wiki snapshot was used for **mechanical and structural
research only**. No Helldivers names, prose, characters, factions, images,
audio or other protected content are included. Research notes:

- [`HELLDIVERS_STUDY.md`](HELLDIVERS_STUDY.md)
- [`RESEARCH_AUDIT.md`](RESEARCH_AUDIT.md)
- [`CAMPAIGN_STORYLINES.md`](CAMPAIGN_STORYLINES.md) — the original campaign
  bible, including its explicit wiki-structure / original-IP boundary.

Helldivers is the property of its respective rights holders. ORBITAL PURGE is
an unaffiliated original work and implies no endorsement.

## Technology and thanks

- Runtime: browser Canvas 2D, Web Audio API and vanilla ES modules.
- Desktop shell: Electron; build tools include esbuild. Electron and esbuild
  are used under the MIT license; their notices remain in their packages.
- Runtime fonts are system fonts; no web fonts are bundled.
- All sound is synthesized live; there are no third-party recordings.
- Campaign I mission **RIPE CHIMNEY** is an original four-mission adaptation
  of the story bible's three-operation Fallow Crown outline.

Thank you to everyone who played, tested and reported issues.

---

*In-game version: title screen → Credits; Campaign ending → View Credits.*

The advanced map-detail pass adds four building construction kits (58 pieces each), an 18-piece road autotile set, four pro cliff tilesets (30 tiles each with `transition_size: 1.0`, `extended: true`, `lower_walkable`/`upper_walkable: true`), eight map-object props and two one-direction landmark objects (178 generations), documented in [`assets/pixellab/map-detail/`](../assets/pixellab/map-detail/).

The animation/VFX/static refresh pass adds 96 `/animate-with-text-v3` jobs for four six-state directional atlases (128 generations), four `/vfx` pro effects repacked into the original runtime sheets (24 generations), and 59 `/edit-image-pixen` static refreshes plus one pilot (60 generations): **212 generations**, documented in `assets/pixellab/reanimate/`, `assets/pixellab/vfx-regen/`, `assets/pixellab/static-refresh/` and `docs/ASSET_AUDIT.md`.

The illustration/ground completion pass refreshes the three 512×288 illustrations through `/edit-images-v2` Pro edit-with-text at 25 generations each (75) and six opaque 64×64 expansion ground swatches through `/edit-image-pixen` (6): **81 generations**.

The Shrieker/Burrower animation pass adds two `/generate-8-rotations-v3` cardinal-sheet jobs (2 generations) and 48 `/animate-with-text-v3` jobs (64 generations) for two new six-state 10×12 directional atlases, for **66 generations**.

The interactive-object/ambient clip pass adds 12 `/animate-with-text-v3` jobs (23 generations) for 11 single-direction clip atlases: hive spire, dropship, drop pod, supply pod, Sentinel idle+attack, three POIs, and three environmental hazards. Runtime metadata is in `src/object-animation-assets.js` and `assets/pixellab/object-animations/manifest.json`.

The isometric ground pass uses `/create-tiles-pro` (quality crisp, tile_type isometric, 32px, view angle 30, depth ratio 0, 4 tiles per theme) for four 2:1 diamond floor sets: 80 generations, plus 20 for an earlier default-depth raised-block probe that was rejected and kept only as provenance (100 generations total).

The isometric structure pass regenerates all 13 map structure sprites as 2:1 3/4-view buildings via `/create-image-pixen` (22 generations), preserving each original map file and canvas dimensions; sources are in `assets/pixellab/iso/structures/results/`.

The isometric props pass regenerates ten 3/4-view terrain props, boulder and spore pod through create-image-pixen (10 generations, same paths/dimensions) and adds an isometric minimap projection branch.

The isometric player animation pass adds an edit-image-pixen 2:1 iso reference (1 generation), generate-8-rotations-v3 cardinal sheet (1) and 48 animate-with-text-v3 jobs (64) for eight-direction six-state player iso atlas: 66 generations.

The isometric enemy animation pass adds five edit-image-pixen iso references (5), five generate-8-rotations-v3 direction sheets (6) and 100 animate-with-text-v3 jobs (140) for skitter/spitter/brute/shrieker/burrower: 151 generations.

The isometric object/ambient pass adds 11 edit-image-pixen iso references (11) and 12 animate-with-text-v3 jobs (23) for spire, dropship, dropPod, supplyPod, sentinel idle+attack, three POIs and three hazards: 34 generations.

The isometric combat VFX pass uses /vfx artist=pro for orbital-impact (8 generations), ichor-burst (8), gore-burst (8) and blood-spurt (6): 30 generations and 109 frames.

The isometric backgroundless cleanup pass adds 23 edit-image-pixen edits (10 props, 8 object references, 5 structures); actor/object animation frames were padded-free via local colour-key masks with no API spend. Total: 23 generations.

Final object-background regeneration: five further edit-image-pixen edits (spire, hazardGeyser, hazardSpores, sentinel, poiSurvey) removed remaining ground plates; masks propagated to 38 animation frames. 5 generations.
