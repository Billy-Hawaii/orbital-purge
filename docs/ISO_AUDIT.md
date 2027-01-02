# ORBITAL PURGE — 2:1 isometric migration audit

Audit date: 2026-01-02. Documentation read before changes: <https://api.pixellab.ai/v2/docs> and its embedded `/v2/openapi.json` source. This is the projection/spatial companion to [ASSET_AUDIT.md](ASSET_AUDIT.md) / [asset-audit.json](asset-audit.json).

> **Status: round 12 — 2:1 isometric is now the DEFAULT projection; legacy top-down is opt-in via `?topdown=1` (or `?iso=0`). All actors, objects, combat VFX, structures, props, floor tiles, minimap and terrain overlay use iso in default play. Optional bitmap terrain transitions remain a future polish item.**
> Round 1 drew the audit and pure projection math. Round 2 wires the 2:1 projection into the renderer for a live pilot; no existing runtime image has been overwritten yet and the PixelLab balance is unchanged (444.65406933704 generations).
> Known pilot gaps are listed at the end of section 4b: the pre-rendered top-down map textures are sheared through the iso affine, building kits are temporarily disabled in favour of upright fallback sprites, and actor direction banks remain top-down 4-way. Those need generated isometric tiles/buildings/8-direction actors in the next phases.

## 1. Visual asset inventory

The exhaustive inventory remains [ASSET_AUDIT.md](ASSET_AUDIT.md) and [asset-audit.json](asset-audit.json). Current totals:

- **1,490 visual files** (1,482 PNG + 8 GIF) under `assets/pixellab/`
- **2,850 populated frames/cells**, **19 groups**
- Per file: path, width×height, frame count, bytes, SHA-256, registry key, runtime loader, and endpoint mapping
- Runtime asset families: `art/*` 14, `ui/*` 8, `expansion/*` 24, `armory/*` + `armory-expansion/*` 10, `campaign/*` 7, `combat/*` 2, `carnage/*` 7 (3 art + 2 VFX sheets + 2 GIFs), `vfx/*` 4 (2 sheets + 2 GIFs), `maps/*` 20, `map-detail/*` 380, `directions/*` 6 atlases (plus generation sources), `objects/*` 11 clip atlases
- Directional actors: player/skitter/spitter/brute/shrieker/burrower — each `direction-major`, 4 directions `east/south/west/north`, 30 slots per direction (`idle 4`, `move 6`, `attack 8`, `defend 4`, `hit 4`, `death 4`) in `10×12` grids of 48/64/80/96px cells
- Object clips: 11 single-direction atlases (`spire`, `dropship`, `dropPod`, `supplyPod`, `sentinel` idle+attack, `poiSurvey`, `poiCache`, `poiClutch`, `hazardGeyser`, `hazardCryo`, `hazardSpores`)

## 2. Current projection / spatial logic (top-down)

| Concern | Current implementation | Where |
| --- | --- | --- |
| World units | Axis-aligned top-down world `3600×2400`, margin 56, tile pitch 32 | `src/config.js` `WORLD`, `src/worldgen.js` |
| Pre-rendered ground | `_buildMap()` builds a **3600×2400 top-down canvas** once: base terrain patterns, cliff tileset cells at raw (x,y), road masks, lava channels, bridges, props. No projection is applied at build time | `src/renderer.js` `_buildMap()` ~line 94 |
| World render transform | `ctx.translate(w/2,h/2); ctx.scale(zoom,zoom); ctx.translate(-camera.x,-camera.y)`; everything (ground, map, actors, structures, ground VFX, sparks, dropship) shares the same linear top-down transform | `src/renderer.js` `render()` ~lines 411–441 |
| Camera | `camera = {x,y}` in world pixels; follows `player + clamped aim look-ahead`; clamp uses half viewport in world units (`hw=width/(2zoom)`), center-locks when world fits; screen shake in screen pixels; zoom from `min(width/1760,height/1100)` clamped 0.72–0.86 | constructor/setGame/resize, `_clampCamera` 73, `_followCamera` 400, render 411 |
| Screen↔world | Pure linear top-down: `screenToWorld = (s-camera)/zoom + center`; `worldToScreen` inverse | `screenToWorld` 79, `worldToScreen` 86 |
| Input / targeting | Pointer click world position via `screenToWorld`; crosshair/target ring in screen space; orbital target picked in world | `src/main.js` ~1385, ~1623; renderer `_drawCrosshair` ~1468, `_drawEdgeMarkers` ~1419 |
| Y/depth sorting | `items.sort((a,b)=>a.y-b.y)` on rocks/props/corpses/spires/drop pod/supply pods/turrets/pickups/POIs/enemies/player; structures are drawn **before** the item queue sorted by `y+h`; low biome decor and charges drawn before sorting | `_drawWorld` 515–570; `_drawStructures` ~594 / sort ~619 |
| Entity pivots / anchors | `_sprite(ctx,img,x,y,size)` translates to `(x,y)` and centers the whole frame there; `_drawMapProp` uses top = `y - h*0.8`; kit rooms are anchored bottom (`oy = s.y+s.h-rows*24`); directional `_drawCharacter` centers the cell at `(x,y)`; `_drawObjectClip` centers clip cell at `(x,y)` | `_sprite` 273; `_drawMapProp` ~581; `_drawKitStructure` ~688; `_drawCharacter` 292; `_drawObjectClip` 367 |
| Shadows / footprints | Ground circles use `ctx.arc` directly (top-down circles); shadows manual ellipse width/height; character/body collision is a logical world-space circle | `_shadow`, `_drawRock`, `_drawHazard`, etc. |
| Collision / movement | All axis-aligned world-space math: circle-vs-circle rocks/actors, circle-vs-AABB structures, terrain rectangle tests, elevation zones + cliff gates; `_tryMove` tries diagonal/x/y; enemies steer around rectangles and cliff gates | `src/sim.js` `_blocked` 244, `_terrainSpeedMultAt` 255, `_elevationAt` 265, `_cliffCrossingAllowed` 273, `_tryMove` 302, `_enemyMoveToward` 1102 |
| Minimap | Independent **top-down** 240×160 canvas: draws pre-rendered `this.map` scaled `W/worldW,H/worldH`; structures as top-down rectangles; circles for actors; player arrow uses raw world angle | `src/renderer.js` `_renderMinimap` ~1495 |
| Map art metadata | Cliff tilesets store 32×32 top-down `corners`/`pattern_4x4`; road autotiles N/E/S/W masks; building kits `square_topdown`; landmarks 1-direction flat top-down; prop anchors bottom-ish | `assets/pixellab/map-detail/manifest.json`, `src/map-detail-assets.js`, `src/map-assets.js` |

### Gaps that block an isometric switch

1. Ground and upright entities share one transform, so a single global shear would turn characters/buildings into parallelograms. Ground and billboards must be split into separate passes.
2. Depth uses world `y`, not projected ground depth `(x+y)/2`; objects with the same `y` but different `x` sort incorrectly in iso.
3. All sprite pivots are image centers or bounding-box tops, not ground footprint anchors. Vertical height + shadow headroom are not represented in metadata.
4. `screenToWorld`/`worldToScreen` and keyboard/aim vectors assume screen axes = world axes. In iso, screen right = world (+x,−y) ground diagonal.
5. Tilesets/buildings/roads/directional atlases are top-down or 4-way cardinal; no 8-way isometric direction banks or 2:1 diamond tile masks exist yet.
6. Minimap, edge markers, orbital rings and other screen-space overlays convert through the top-down camera.

## 3. PixelLab v2 view capabilities relevant to the migration

| Asset kind | Endpoint capability | Implication |
| --- | --- | --- |
| Tiles / ground / roads / cliffs | `POST /create-tiles-pro` supports `tile_type: "isometric"` and continuous `tile_view_angle` / `tile_view` / `tile_depth_ratio`; `POST /create-isometric-tile` is dedicated. `create-tileset` is top-down (pro `view` only high top-down) | Iso terrain must be generated through `create-tiles-pro`/`create-isometric-tile`, not the old cliff tileset endpoint. Existing `pattern_4x4` cliff sets cannot be reused as-is. |
| Static objects / props / UI | `create-image-pixen` `view` is a prompt hint; use "2:1 isometric, angled 3/4 view, matching light from upper-left" + same palette; `edit-image-pixen` keeps composition and is limited to 256px inputs | Regenerate each static prop as a 3/4-ground sprite; reserve extra canvas height for roof/shadow headroom only where needed. |
| Characters / enemies | `create-character-v3` `view` enum is only `low top-down` / `high top-down` / `side` (no isometric enum); `animate-with-text-v3` has no view switch. Old `generate-8-rotations-v3` returns 8 clockwise rotations from an east-facing reference | Generate a 2:1 isometric still with the image endpoint + explicit prompt, then rotate/animate through eight screen-compass directions. Prompt-only isometric is less exact than a true camera parameter; must be reviewed per asset. |
| Interactive objects / ambient | `create-1-direction-object` / `map-objects` + `/animate-with-text-v3`; object animations have directions but no isometric camera enum | Generate iso stills first, then 8-direction clips; verify footprints/pivots against iso projection. |
| VFX | `POST /vfx` produces top-down effect sheets; no projection switch in schema | Regenerate/tilt via prompt and validate ground-plane ellipse orientation with `isoFootprint`. |

## 4. Isometric standard and implemented foundation (this round)

New pure module: [`src/isometric.js`](../src/isometric.js).

- Forward: `worldToIso(x, y) = { x: x - y, y: (x + y) * 0.5 }`
- Inverse: `isoToWorld(px, py)` restores world coordinates
- 32px world tile → diamond **64px wide × 32px high** (strict 2:1), verified by unit test
- Depth: `isoDepth(x, y) = (x + y) * 0.5`, so higher `x+y` draws in front
- Ground circle radius `r` → ellipse `rx = √2 r`, `ry = r/√2` (2:1); use for shadows, auras, range rings and hitbox debug overlays
- Grid helpers: `worldToGrid`, `gridToWorld`, `gridToIso`, `isoToGrid` (32px pitch default)
- Screen-compass facings: `isoFacing(dx,dy)` returns one of `E,SE,S,SW,W,NW,N,NE`; world east projects down-right (SE), world south down-left (SW), west up-left (NW), north up-right (NE); `isoFacingAngle` gives the screen-plane angle for the atlas row/bank selection
- Unit coverage added in `tests/sim.test.mjs` (`Isometric 2:1 projection: …`), bringing the suite to **47 tests**

The logical simulation stays in top-down world coordinates for now. That is deliberate: collision rectangles, cliff gates, arena bounds, AI steering and worldgen anchors keep working unchanged while rendering is migrated.

## 4b. Round 2 — opt-in isometric renderer pilot (`?iso=1`)

Added a runtime-selectable iso path in `src/renderer.js` (URL `?iso=1` or `window.__ORBITAL_PURGE_ISO__ = true`); default top-down rendering and all existing tests remain unchanged.

- **Camera**: in iso mode `this.camera` stores projected iso coordinates. Bounds are `minX=-worldH, maxX=worldW, minY=0, maxY=(worldW+worldH)/2`; adaptive zoom is `clamp(min(width/2400,height/1600),0.42,0.68)` (0.5625 at 1440×900). Follow target converts `(player+look-ahead)` through `worldToIso`; clamping uses projected half-extents.
- **Screen↔iso world**: `worldToScreen` computes `worldToIso` then applies the projected camera/zoom; `screenToWorld` inverts projected camera coordinates through `isoToWorld`. Existing pointer, crosshair, orbital targeting, edge-marker and minimap-adjacent call sites therefore switch automatically. Map E2E checks a 1040,1430 round-trip in both directions.
- **World transform**: the render pass adds the 2:1 ground affine after camera translate: `ctx.transform(1,0.5,-1,0.5,0,0)`. The pre-rendered map, ground rings, decals, telegraph arcs and vector overlays are projected as ground-plane geometry (circles become 2:1 ellipses).
- **Billboards**: `_sprite`, `_drawCharacter`, `_drawCorpse`, `_drawObjectClip`, `_drawMapProp`, upright structure sprites, VFX sheets (`_drawVfxFrame`), `_bar` and world text labels (`_worldLabel`) reset to canvas screen space and draw upright at the projected ground point. `_billboard` helper encapsulates the reset. World labels switched from `ctx.fillText` to `_worldLabel`; only the 10+ in-world labels are converted (screen HUD labels remain direct).
- **Depth sorting**: `_drawWorld` uses `isoDepth(x,y)` when `this.isoMode`; structures are interleaved into the same item queue (depth = footprint bottom centre `isoDepth(s.x+s.w/2, s.y+s.h)`) instead of being drawn as one upfront batch. Rocks, props, corpses, spires, drop pod, supply pods, turrets, pickups, POIs, enemies, player and structures share the queue.
- **Pilot fallback**: kit-room composition is skipped in iso mode until isometric building kits exist; the existing upright structure sprites are used instead. Top-down map textures and 4-way actor atlases are displayed through the new projection for this pilot only — they are **not** isometric-native art yet.
- **Verification**: 47 unit tests pass; default top-down map E2E and main smoke E2E pass unchanged; `MAPS_E2E_QUERY=iso=1 node tests/e2e-maps.mjs` passes all four missions, checks the iso round-trip and writes new `captures/map-*-iso.png` screenshots. No API calls this round; balance remains 444.65406933704.

**Remaining iso work:** generate 2:1 isometric tilesets/roads/buildings through `create-tiles-pro` (isometric) / `create-isometric-tile`; regenerate interactive/static assets with 3/4 iso prompts; author 8-direction iso actor banks; replace sheared top-down textures and fallback structure sprites; project minimap to iso; resize canvas headroom for vertical assets; validate ground-footprint hitboxes and occlusion across every map.

## 4c. Round 3 — isometric-native ground tile pass

- **Generated with PixelLab:** four flat 2:1 diamond floor sets through `POST /create-tiles-pro`, `quality: "crisp"`, `tile_type: "isometric"`, `tile_size: 32`, `tile_view: "low top-down"`, `tile_view_angle: 30`, `tile_depth_ratio: 0`, `n_tiles: 4`. Output tiles are 32×32 PNGs with a 32×16 diamond (bbox y=8..24), i.e. flat 2:1 isometric cells. Themes: `bleeding-seam` slate, `bellworks` riveted iron, `caldera-cistern` volcanic ash/basalt, `crown-rootworks` violet root-infested stone. Each set costs 20 generations (80 total). Raw data/runtime mapping: [`assets/pixellab/iso/floor/manifest.json`](../assets/pixellab/iso/floor/manifest.json), [`src/iso-floor-assets.js`](../src/iso-floor-assets.js), tiles under `assets/pixellab/iso/floor/<layout>/tile_0..3.png`, preview [`captures/iso-floor-tiles.png`](../captures/iso-floor-tiles.png).
- **Rejected probe:** the first `create-tiles-pro` call omitted `tile_depth_ratio: 0`; it produced thick raised 32×32 blocks (diamond body plus sides, bbox 32×21) unsuitable for seamless floor coverage. It cost 20 generations and is recorded as `experiments.rejectedRaisedBlockProbe` rather than used.
- **Renderer integration:** `Renderer._buildIsoFloor()` pre-renders a projected-space floor canvas of the world diamond bounds: every 32px world tile is placed at `worldToIso(center)`, drawn as a 64×64 copy of one of four diamond tiles chosen by a deterministic per-cell hash. The iso render pass draws this floor canvas before the ground affine transform, then retains the old top-down `this.map` at 34% opacity as a temporary feature overlay. Default top-down mode is untouched and all previous assets remain in place.
- **Validation:** 48 unit tests (new iso floor metadata/dimensions test); default top-down E2E and map E2E pass unchanged; `MAPS_E2E_QUERY=iso=1` map E2E passes all four missions and refreshed `captures/map-*-iso.png`. Budget: 444.65406933704 → **344.65406933704** (100 generations: 80 used + 20 rejected probe).

**Still not isometric-native:** cliff transitions/highGround terrain, roads, building kits/structures, props/decor, characters/enemies 8-direction banks, object/ambient clips, VFX, and the minimap. The old map's 34% feature overlay is only a bridge until those are regenerated/integrated.

## 4d. Round 4 — isometric structure sprites

- **Generated:** all **13 map structure sprites** via `POST /create-image-pixen` (`view: "low top-down"`, `outline: "single color outline"`, `detail: "highly detailed"`, `no_background: true`), each prompt explicitly requesting **2:1 isometric 3/4 angled view, camera pitched 30 degrees, soft key light from upper-left, ground footprint at bottom center**. Same filenames and exact original canvas dimensions were verified before promoting results over `maps/structure-*.png`: mineworks 256×160, pump 256×160, bunker 192×128, foundry-hall 256×192, boiler 256×128, annex 256×172, gatehouse 320×168, cargo 96×96, crown-core 192×216, root-bastion 192×128, root-wall 256×128, cistern 256×160, survey 224×128. Total **22 generations** (1–2 each); manifest/source: [`assets/pixellab/iso/structures/manifest.json`](../assets/pixellab/iso/structures/manifest.json), `iso/structures/results/*.png`, contact sheet [`captures/iso-structures.png`](../captures/iso-structures.png).
- **Renderer:** iso mode continues to use the sprite path (building kits disabled in iso). Upright iso structure draw now anchors at the **projected front ground footprint** `worldToScreen(s.x+s.w/2, s.y+s.h)`, draws the sprite upward from that point, and uses an ellipse footprint shadow. Vertical `root-wall` segments still use the rotated sprite path around their footprint centre.
- **Limits of this pass:** these are single static iso-view sprites. Per-structure multi-state animations and true isometric building-kit wall/floor/door/pillar pieces are still required. Raster dimensions were not enlarged (existing canvases already had enough headroom; the iso view uses more of the frame height).
- **Validation:** 49 unit tests (new test asserts 13 completed iso prompts, original dimensions and in-place promotion), default top-down E2E/maps and iso map E2E all pass; captures refreshed. Budget 344.65406933704 → **324.65406933704** (22 generations).

## 4e. Round 5 — isometric props + projected minimap

- **Generated:** 10 assets via `POST /create-image-pixen` (`view: "low top-down"`, `outline: "single color outline"`, `detail: "highly detailed"`, `no_background: true`) with explicit 2:1 isometric 3/4-view prompts: 8 map-detail props (rock-outcrop 128×128, basalt-spires 128×128, dead-tree 96×128, fern-clump 96×96, vanguard-banner 64×96, barricade 112×80, rubble-pile 96×80, bone-totem 80×112), `art/boulder.png` 96×96 and `art/spore-pod.png` 48×48. All were dimension-checked and promoted over the original paths; total **10 generations**. Manifest/results: [`assets/pixellab/iso/props/manifest.json`](../assets/pixellab/iso/props/manifest.json), `iso/props/results/...`, contact sheet [`captures/iso-props.png`](../captures/iso-props.png).
- **Renderer:** existing upright billboard draw paths for rocks/props/spore pods use the new iso art automatically; `_drawMapProp` still uses its bottom-weighted anchor. `_renderMinimap` now has an iso branch: draws the prebuilt iso floor canvas letterboxed 240×120 inside the 240×160 minimap, projects structures to four-corner footprints through `worldToIso`, projects LZ/spire/pickup/turret/POI/enemy positions with the same mapping, uses an ellipse for the LZ ring, and rotates the player arrow by the projected screen-facing angle. Default top-down minimap code is unchanged.
- **Validation:** 50 unit tests (new test verifies 10 completed iso props, prompts and in-place promotion); default top-down E2E/maps unchanged; `MAPS_E2E_QUERY=iso=1` maps E2E passes all four missions, refreshed `map-*-iso.png`. Budget: 324.65406933704 → **314.65406933704** (10 generations).

**Still pending:** isometric roads/bridges/cliffs/high-ground transitions, isometric 8-direction character/enemy animation banks, isometric object/VFX/ambient clips, isometric building construction kits (if replacing the static iso building sprites), and final footprint/hitbox/occlusion alignment tests. The old top-down map is still overlaid at 34% as a transition feature layer in iso mode.

## 4f. Round 6 — eight-direction isometric player animation

- **Iso still:** `POST /edit-image-pixen` re-rendered the 64×64 player east still as a 2:1 isometric 3/4 view facing down-right (SE) with a diamond ground footprint (1 generation; `iso/actors/player/reference-iso.png`).
- **Eight stills:** `POST /generate-8-rotations-v3` from that reference with `first_frame_direction: "south-east"` (1 generation). Raw frames 0–7 were mapped to screen-compass dirs `E:1, SE:0, S:7, SW:6, W:5, NW:4, N:3, NE:2`, verified on enlarged contact sheet; saved as `iso/actors/player/stills/<dir>.png`.
- **Animated bank:** 48 `POST /animate-with-text-v3` jobs = **64 generations**, one per direction × state (idle4@6, move6@12, attack8@11, defend4@14, hit4@22, death4@9 =30 slots/dir). Output 64px frames live under `iso/actors/player/frames/<state>/<dir>/NN.png`; manifest [`assets/pixellab/iso/actors/manifest.json`](../assets/pixellab/iso/actors/manifest.json) has all 48 job ids/frame hashes and reference provenance. Total for the pass **66 generations**.
- **Atlas/runtime:** `tools/compose-iso-actor-atlas.py` packs 8 dirs×30 =240 cells at 16 columns ×15 rows = **1024×960**; runtime [`src/iso-actor-assets.js`](../src/iso-actor-assets.js) exports `ISO_ACTORS.player` with dirs `E,SE,S,SW,W,NW,N,NE`, `layout:'isometric-direction-major'`, `slotsPerDirection:30`. `Renderer._drawCharacter` selects `ISO_ACTORS[charKey]` in `isoMode` and picks the bank with `isoFacing(cos(angle),sin(angle))`; `_drawCorpse` mirrors the selection. Top-down atlases and `DIRECTIONAL_ASSETS` remain untouched as fallback for non-iso mode and the other five actors. `main.js`/ART register `ISO_ACTOR_ART`; build-ember uploads from the iso actors manifest.
- **Validation:** 51 unit tests (new iso player atlas metadata/dimension/job-count test); default top-down E2E/maps pass; `MAPS_E2E_QUERY=iso=1` map E2E passes all four missions and refreshed captures show the new iso player. Budget: 314.65406933704 → **248.65406933704** (66 generations).

**Still pending:** iso 8-direction banks for skitter/spitter/brute/shrieker/burrower; iso object/ambient/VFX clips; iso roads/cliffs/high-ground transitions; optional true iso building kits; footprint/hitbox alignment tests against final visuals. Enemy units in iso mode currently still render with their top-down 4-way banks.

## 4g. Round 7 — isometric enemy actors (all five)

- **References:** one `POST /edit-image-pixen` per enemy (skitter, spitter, brute, shrieker, burrower) re-rendered its existing east still as a 2:1 isometric 3/4-view SE-facing sprite; 5 generations. Saved as `iso/actors/<actor>/reference-iso.png` and recorded in manifest.references.
- **Direction sheets:** one `POST /generate-8-rotations-v3` per enemy from that reference with `first_frame_direction:"south-east"`; 5 jobs / **6 generations** (brute's rotation job cost 2). Raw rotations stored under `iso/actors/<actor>/rotations/raw-0..7.png`; stills for primary isometric screen directions **SE, SW, NW, NE** copied to `iso/actors/<actor>/stills/`.
- **Animations:** 100 `POST /animate-with-text-v3` jobs = **140 generations**: five actors × four directions × five states (idle4@6, move6@12, attack8@11, hit4@22, death4@9). Defend was not regenerated for enemies; packs omit it and the renderer's guard falls through. Total pass **151 generations** (5+6+140).
- **Atlases / runtime:** all actors now exported by [`src/iso-actor-assets.js`](../src/iso-actor-assets.js) and grouped in `manifest.actors`; frames under `iso/actors/<actor>/frames/<state>/<dir>/`. Dimensions: skitter 48px →768×336; spitter 64→1024×448; brute 96→1536×672; shrieker 64→1024×448; burrower 80→1280×560. All enemy atlases are 16 columns ×7 rows, 26 slots/direction, dirs `SE,SW,NW,NE`, states idle/move/attack/hit/death.
- **Renderer:** `isoActorDirIndex(pack, worldAngle)` projects the facing angle through the 2:1 ground plane and picks the nearest stored bank; player's 8-bank uses exact direction, enemy 4-bank maps E→SE, W→NW, N→NE, S→SW by nearest projected angle. `_drawCharacter` and `_drawCorpse` both use it. Top-down `DIRECTIONAL_ASSETS` remain untouched for non-iso mode. Build-ember uploads all `manifest.actors[*].atlas` entries.
- **Validation:** 52 unit tests (new test validates five enemy atlases, dirs, five-state slots, dimensions and manifest job/reference/rotation counts); default top-down E2E/maps pass; `MAPS_E2E_QUERY=iso=1` passes all four missions and refreshed captures. Preview: [`captures/iso-enemy-actors.png`](../captures/iso-enemy-actors.png). Budget: 248.65406933704 → **97.65406933704** (151 generations).

**Still pending:** isometric object/ambient/VFX clips (spire, dropship, pods, sentinel, POIs, hazards, combat VFX), iso roads/bridges/cliff/high-ground transitions (the old top-down map still contributes a 34% feature overlay), optional true iso construction kits, and final footprint/hitbox/occlusion validation. Enemy iso sets cover four primary directions and omit defend; player covers all eight directions and defend.

## 4h. Round 8 — isometric object / ambient clips

- **References:** 11 `POST /edit-image-pixen` edits (one per object id, from that object's existing top-down idle frame 00) re-rendered each as a **2:1 isometric 3/4-view asset with diamond ground footprint**, same palette/details, upper-left light: **11 generations**. Saved as `iso/objects/<id>/reference-iso.png`, manifest.references.
- **Animations:** 12 `POST /animate-with-text-v3` jobs = **23 generations**, covering every state of the existing top-down object pack: spire idle8, dropship idle8, dropPod idle6, supplyPod idle6, sentinel idle8 + attack4, poiSurvey/poiCache/poiClutch idle6 each, hazardGeyser/hazardCryo/hazardSpores idle6 each = **76 frames**. Each action prompt repeats `preserve the exact same 2:1 isometric 3/4 angled view, camera pitch, screen-facing orientation, palette, ground footprint, crisp dark outline and transparent background` and loops request smooth seamless loops. Pass total **34 generations**.
- **Atlases/runtime:** `tools/promote-iso-objects.mjs` composes 8-column atlases under `iso/objects/<id>/clip-atlas.png` (sentinel 8×2; all others 8×1) and writes [`src/iso-object-animation-assets.js`](../src/iso-object-animation-assets.js) exporting `ISO_OBJECT_ANIMATIONS` / `ISO_OBJECT_ANIMATION_ART`. Manifest: [`assets/pixellab/iso/objects/manifest.json`](../assets/pixellab/iso/objects/manifest.json) records references, 12 job ids/frame hashes and atlas metadata. `Renderer._drawObjectClip` now picks `ISO_OBJECT_ANIMATIONS[key]` in iso mode and falls back to top-down clips otherwise; main ART registers the iso atlases and build-ember uploads every `manifest.objects[*].image`. Preview: [`captures/iso-objects.png`](../captures/iso-objects.png).
- **Validation:** 53 unit tests (new test counts 11 objects / 12 states / 76 frames, verifies sentinel two rows and iso atlas paths); default top-down E2E/maps pass; `MAPS_E2E_QUERY=iso=1` map E2E passes all four missions and refreshed captures. Budget: 97.65406933704 → **63.65406933704** (34 generations).

**Remaining:** combat VFX sheets (currently still top-down art rendered upright in iso mode), iso roads/bridges/cliffs/high-ground transitions (old top-down map still contributes the 34% feature overlay), optional true iso construction kits, and final footprint/hitbox/occlusion validation. Budget left: **63.65406933704**.

## 4i. Round 9 — isometric combat VFX

- **Generated:** four `POST /vfx` jobs with `artist:"pro"` and prompts explicitly specifying **2:1 isometric 3/4 angled view, camera pitched 30 degrees, isometric ground-plane shockwave/splash/anchoring**; **30 generations** total (orbital-impact 8, ichor-burst 8, gore-burst 8, blood-spurt 6). Results under `iso/vfx/<id>/<name>.png/.gif/.json`; manifest [`assets/pixellab/iso/vfx/manifest.json`](../assets/pixellab/iso/vfx/manifest.json).
- **Sheets:** orbital-impact **29 frames, 182×204**, anchor origin (91,156); ichor-burst **24 frames, 81×70**; gore-burst **32 frames, 162×84**; blood-spurt **24 frames, 78×64** = **109 frames**. Frame tables from PixelLab JSON are inlined by `tools/promote-iso-vfx.mjs` into [`src/iso-vfx-assets.js`](../src/iso-vfx-assets.js) (`ISO_VFX`).
- **Runtime:** `src/main.js` imports `ISO_VFX`, adds `loadIsoVfx(id)` and loads `orbitalIso/ichorIso/goreIso/bloodIso` into `assets.vfx`. `Renderer._drawVfx` picks the iso sheet first in `isoMode` (and keeps topdown sheets as fallback); `_drawVfxFrame` already draws upright at projected world points with frame anchor/pivot metadata. Build-ember uploads every `manifest.assets[*].runtimeImage` PNG.
- **Validation:** 54 unit tests (new test verifies 4 iso VFX sheets / 109 frames / atlas dimensions / anchors); iso map E2E now additionally asserts the four iso VFX assets load with frame counts 29/24/32/24; all four missions pass. Budget: 63.65406933704 → **33.65406933704** (30 generations).

**Remaining:** iso roads/bridges/cliffs/high-ground transitions (old top-down map still contributes 34% feature overlay), optional true iso construction kits, and final footprint/hitbox/occlusion/headroom validation. Budget left **33.65406933704**.

## 4j. Round 10 — isometric terrain overlay (code-drawn vector/plate geometry)

**No PixelLab generations were spent in this round.** Budget stays **33.65406933704**.

- **New `Renderer._buildIsoTerrain()`:** builds a transparent 6000×3000 canvas in projected space. It reads the authoritative `world.terrain` rectangles (highGround, road, channel, bridge), `world.path` trail and `world.cliffGates`, projects every world point through `worldToIso` minus `_isoBounds.min`, and draws theme-specific vector pixel-art geometry instead of using any top-down map pixels.
- **Features:** highGround slabs get a 12px downward extrusion silhouette, dark edge, theme top tint and hatch/rim highlight; roads get a deck fill, dark shoulder, subtle repetition lines, inset dashed edge and a dashed centre line along the longer axis; channels get dark fill, dark rim, glowing inner border, repeating flow dashes and centre flow line; bridges get a 5px drop silhouette, plank deck fill, bright inset edges and transverse planks every 17 world px. Gate thresholds are marked with lime dashed passable strips.
- **Compositing:** `isoOverlay` is built alongside `isoFloor` at construction/setGame. In iso `render()`: floor → overlay (both drawn in projected coordinates before the ground affine) → world geometry/entities. The previous `this.map` 34% top-down overlay is **not drawn** when `isoOverlay` exists; it remains a fallback only if the overlay is absent. Top-down default rendering of `this.map` is untouched. The isometric minimap now draws the overlay over the floor too.
- **Geometry remains authoritative:** overlay features are drawn exactly over the logical `world.terrain` rectangles after projection; no collision rectangles, spawns, camera math or sim world coordinates changed. This is vector-generated isometric terrain, not AI-regenerated bitmap transition tiles.
- **Validation:** iso map E2E now asserts `isoFloor`, `isoOverlay`, 6000×3000 overlay dimensions and terrain-zone count; all four missions pass and refreshed `captures/map-*-iso.png` show the roads/plateaus/channels/bridges without the old topdown feature layer. 54 unit tests unchanged.

**Remaining:** final footprint/hitbox/occlusion audit against the new sprites/terrain; optional PixelLab bitmap terrain transition tiles with remaining budget; default switch-over decision. The iso view is still opt-in via `?iso=1`.

## 4k. Round 11 — ground-footprint pivots + hitbox alignment audit

**No PixelLab generations were spent.** Budget stays **33.65406933704**.

- **Measured actor pivots:** `tools/compose-iso-actor-atlas.py` now derives a per-actor ground anchor from the generated iso stills: alpha bounding-box bottom minus the 0.2×cell half-height of a 2:1 diamond, median over the stored directions, normalised by cell. Values written into `ISO_ACTORS[].groundAnchor = {x:0.5,y}` and `manifest.actors[].groundAnchor`: player **0.7688**, skitter **0.6542**, spitter **0.7844**, brute **0.7271**, shrieker **0.7375**, burrower **0.6813**.
- **Renderer:** `_drawCharacter` and `_drawCorpse` iso branches now draw the atlas cell at `x = -size*z/2`, `y = -groundAnchor.y*size*z`, so the baked diamond footprint base lands on the logical world point instead of the cell centre. Top-down bank rendering is untouched. Buildings keep their front-footprint bottom anchor (round 4), props keep their authored bottom-weighted anchor, objects/VFX keep their generated frame pivots/anchors.
- **Debug overlay:** `?iso=1&footprints=1` (or `isoDebug=1`) sets `Renderer.debugFootprints`; `_drawIsoFootprints(ctx)` draws player/enemy/turret collision circles as projected 2:1 ellipses using `isoFootprint(r)` at `worldToScreen(x,y)` with zoom scaling, plus structure footprint polygons from their logical rectangles and a white anchor-centre dot. All use the same world coordinates as the simulation; it verifies that circles remain world circles in logic while appearing as 2:1 ellipses in iso.
- **Validation:** 54 unit tests now assert measured ground anchors in player and all five enemy atlas tests; iso map E2E produces [`captures/map-bleeding-seam-iso-footprints.png`](../captures/map-bleeding-seam-iso-footprints.png) on the first mission with the debug overlay on, then switches it off for normal captures. All four missions pass default and iso map E2E.

**Remaining:** default mode is still top-down (iso is opt-in `?iso=1`); optional true PixelLab bitmap terrain transition tiles within remaining budget; final default-switch decision and manual visual pass on the full move/attack/hit/death loops. Enemy iso sets remain 4-direction/5-state, player 8-direction/6-state.

## 4l. Round 12 — default projection switched to 2:1 isometric

**No PixelLab generations were spent.** Budget stays **33.65406933704**.

- **Default flip:** `Renderer` now computes `legacyTopdown = ?topdown=1 || ?iso=0 || window.__ORBITAL_PURGE_TOPDOWN__===true`; otherwise `isoMode=true`. The bare game URL and the Ember production URL now launch the isometric view. `window.__ORBITAL_PURGE_ISO__===true` still forces iso. `?iso=1` remains harmless/accepted for old links and tests.
- **Legacy fallback preserved:** `?topdown=1` (or `iso=0`) selects the original top-down camera/render path and topdown asset banks. The detailed legacy regression suites `tests/e2e.mjs` and `tests/e2e-tester-mode.mjs` append `topdown=1` so they continue to validate the compatibility mode. `tests/e2e-maps.mjs` now treats any run without `topdown=1` as the iso test, so plain `npm run test:maps` validates the new default and writes iso captures; legacy map mode remains runnable with `MAPS_E2E_QUERY=topdown=1`.
- **Real-input default check:** `tests/e2e-armory-gameplay.mjs` now runs at the bare default URL (no `topdown=1`): all four new weapons and both armors passed with real mouse input under the default iso camera after `worldToScreen` pointer mapping was already proven by the iso round-trip test.
- **Validation executed:** `npm test` 54/54; `npm run test:maps` (default iso, all four missions with iso floor/overlay/VFX/footprint assertions/captures) PASS; `npm run test:e2e` (legacy topdown compat) PASS; `npm run test:tester` (legacy topdown compat) PASS; `npm run test:armory-gameplay` (default iso, real mouse) PASS; `npm run test:balance` completed with victory/defeat result lines and exit 0.

**What is iso in default play:** generated 2:1 floor tiles, vector projected terrain overlay (roads/channels/bridges/raised slabs/gates), 13 iso 3/4 structures, 10 iso props + boulder/spore pod, measured-anchor iso actor banks for all six actors, 11 iso object/ambient clips (12 states, 76 frames), four iso combat VFX sheets (109 frames), iso minimap, depth sorting by `isoDepth`, ground-ellipse collision debug overlay. **Known boundaries:** enemy banks are 4 primary iso directions ×5 states (no enemy defend clip; guard falls through), vector terrain is not AI bitmap transition tiles, static HUD icons/illustrations intentionally remain their authored art.

## 4m. Post-round fix — invisible iso character (Fallow Crown report)

**Report:** the player character was invisible in the Fallow Crown mission after the default switch.

**Root cause:** `src/iso-actor-assets.js` stores atlas paths in `image`, but `Renderer._drawCharacter`/`_drawCorpse` checked `pack.atlas` and the raw metadata had no loaded image. `_drawCharacter` therefore returned `false` for every iso actor. Enemies silently fell back to their top-down static sprite inside `_drawEnemy`, masking the issue; `_drawPlayer` has no fallback, so the player was never drawn. The earlier screenshot/zoom E2E did not assert that the player draw call succeeded.

**Fix:** `main.js` now has `loadIsoActors()`, loads each `ISO_ACTORS[id].image` via `loadImage` into an actual browser Image, and returns `isoActors` in the loaded assets. Renderer stores `this.isoActors = assets.isoActors`; `_drawCharacter` and `_drawCorpse` select that loaded pack and use `atlas = pack.atlas || pack.image`. This also re-enables the intended iso animation banks for all five enemies (they no longer fall back to top-down art) and iso corpse death frames.

**Regression coverage:** iso map E2E now asserts all six iso actor packs are loaded with real image objects (player naturalWidth 1024, dirs 8/4), wraps `_drawCharacter` to count successful draws, and requires `__actorDraw.player > 0` on every mission. Re-ran after the fix: `npm run test:maps` PASS on all four missions including Fallow Crown with iso player now visible in refreshed capture; `npm test` PASS; legacy `npm run test:e2e` PASS; default-iso `npm run test:armory-gameplay` real-mouse PASS. No PixelLab generations spent.

## 4n. Backgroundless cleanup — baked diorama ground pads removed

**Report:** user noticed several generated iso sprites still carried an opaque ground tile / diorama base ("not real backgroundless").

**Audit:** all iso PNGs were checked for alpha transparency, opaque borders and visual ground pads. None of the images were fully opaque rectangular canvases (alpha transparency generally 40–90%), but many `edit-image-pixen` / generated sprites contained a *real-alpha baked ground pad*: props on bright green moss / tan stone tiles, actors on slate/brown/ice slabs, objects on dark stone or pale sidewalk tiles, and five structures on lawns/asphalt/purple floor slabs. These pixels cannot be removed by ordinary PNG background checks because alpha=255.

**Fix — local mask pass (no generation spend):** [`tools/clean-iso-baked-background.py`](../tools/clean-iso-baked-background.py) keys out actor pad palettes per actor, protects bright body/outline neighbours, and removes orphan dark pad outlines. 725 actor files were cleaned (frames, stills, rotations, references), removing **474,034** opaque pad pixels from player/spitter/brute/shrieker/burrower. Skitter had no solid pad. Cleaned actor atlases were recomposed and `groundAnchor.y` recomputed from the cleaned lowest foot/claw row: player **0.8438**, skitter **0.8542**, spitter **0.8672**, brute **0.9219**, shrieker **0.8594**, burrower **0.8063**.

**Fix — PixelLab edit-image-pixen (23 generations):** [`tools/pixellab-clean-iso-backgrounds.mjs`](../tools/pixellab-clean-iso-backgrounds.mjs) asked for removal of the entire ground tile/grass/moss/dirt/pedestal/diorama base while keeping only the subject on 100% transparent alpha:
- **10 props:** all cleaned (boulder, spore-pod, barricade, basalt-spires, bone-totem, dead-tree, fern-clump, rock-outcrop, rubble-pile, vanguard-banner) and promoted over `iso/props/results`, map-detail prop runtime files, art/boulder.png and art/spore-pod.png.
- **8 object reference stills:** dropPod, dropship, hazardCryo, hazardSpores, poiCache, poiClutch, spire, supplyPod cleaned. The AI-derived removal mask was applied to every animation frame (52 frame files, **49,814** pixels removed) so moving effects outside the old silhouette remain; references now hold the cleaned still. Cleaned object atlases recomposed with measured `groundAnchor.y` (e.g. spire 0.9583, dropPod 0.75, dropship 0.8438, hazardCryo 0.7188, poiCache/poiClutch 0.8594); renderer `_drawObjectClip` iso branch uses `clip.groundAnchor.y` so bases sit on the logical world point. hazardGeyser, sentinel and poiSurvey retain their integral round/structural mounting bases (not environment tiles); they now also use measured bottom anchors.
- **5 structures:** boiler, bunker, crown-core, root-bastion and survey cleaned (asphalt, lawn, purple floor, moss pad, foundation pad respectively) and promoted over iso sources and runtime maps/structure files. The other eight structures already had clear transparent backgrounds.

**Artifacts / budget:** [`assets/pixellab/iso/background-cleanup-report.json`](../assets/pixellab/iso/background-cleanup-report.json) totals **777 locally edited files / 523,848 pad pixels removed**; [`assets/pixellab/iso/background-cleanup/manifest.json`](../assets/pixellab/iso/background-cleanup/manifest.json) records 23 jobs (10 props incl. probe, 8 objects, 5 structures). Pass spent **23 generations**; remaining balance **10.65406933704**. Refreshed checkerboard previews replace the earlier sheets: `captures/iso-props.png`, `iso-structures.png`, `iso-objects.png`, `iso-player-directions.png`, `iso-enemy-actors.png`.

**Validation:** 54 unit tests pass after updating measured-anchor ranges; default iso map E2E all four missions passes with refreshed captures showing no baked green/tan pads around characters, props, structures or objects; build-ember now content-hashes changed iso actor/object/vfx atlas paths so Ember re-uploads cleaned versions.

## 4o. Enemy grounding + performance pass

**Report:** after baked pads were removed, enemies looked ungrounded / their background shadow had disappeared, and the game felt a little laggy.

**Runtime contact shadows (not baked backgrounds):** `Renderer._shadow` now has an iso-mode branch that draws two soft screen-space ellipses at `worldToScreen(x,y)` (wide faint halo + tighter darker centre) scaled by zoom. `_drawPlayer`, `_drawEnemy`, rocks/props/objects call `_shadow` before their sprite, so every actor now gets a clean runtime contact shadow on the 2:1 plane while the PNGs remain truly transparent. Enemy sprite anchors were already updated to the cleaned foot-bottom row; shadows sit under the visible feet/claws.

**Performance work:**
- Iso mode no longer builds the legacy top-down 3600×2400 `renderer.map` canvas (E2E asserts `renderer.map === null`). It builds one **precomposed** 6000×3000 `isoMap` (floor + terrain overlay) instead of two canvases; original `isoFloor`/terrain builder remain the construction steps.
- The frame loop blits only the visible source sub-rectangle of `isoMap` under the camera/zoom transform; this is the single map draw per frame.
- Minimap base is pre-scaled once into a 240×120 `isoMini` canvas; `_renderMinimap` blits that instead of resampling 6000×3000 every frame.
- `imageSmoothingEnabled=false` is set before the map blit (essential: smoothing made the scaled blit ~2× slower in the headless benchmark).
- Iso backing-store DPR cap is **1.5** (top-down keeps 2) to avoid needless Retina/4K fill cost for pixel art.

**Measured locally (Chrome headless, 1440×900, Fallow Crown, 13 enemies):** render call average went from **24.5 ms** (before optimization, baseline captured in this session) to **10.98 ms** after the final pass; after the first map merge it was 17.4 ms / ~49 fps, and the final headless requestAnimationFrame sample was **60.9 fps**. Metrics are machine-dependent; the relative improvement is the point.

**Validation:** 54 unit tests, default iso four-mission E2E (updated for merged isoMap/6000 width/no legacy map), legacy top-down smoke and default-iso real-mouse armory all pass after the final changes.

## 4p. Final object background regeneration (user report: some objects still had ground)

Re-audit found five object sprites still contained ground slabs after the first cleanup: **spire** (residual gold/green platform fragments), **hazardGeyser** (grey square foundation under round vent), **hazardSpores** (green triangular grass patch), **sentinel** (grey hexagonal ground plate), **poiSurvey** (brown platform/cyan ground rim). These were regenerated with five more `POST /edit-image-pixen` edits using the current first frames as input and explicit prompts to keep only the described subject on transparent background. Clean results are in `iso/background-cleanup/objects-final/`; AI-derived masks were applied to all frames of the five objects (38 files, 25,072 pixels removed), references overwritten, object anchors recomputed (hazardGeyser .7604, hazardSpores .6875, poiSurvey .8906, sentinel .875, spire .9583) and all eleven atlases recomposed. Captures/iso-objects.png refreshed.

Pass spent **5 generations**; cumulative **1168.56682**; remaining **5.65406933704**. Cleanup report totals: 815 files / 548,920 locally masked pad pixels plus 28 edit-image-pixen edits. All actor frames were re-scanned for wide opaque bottom bands; flagged spitter/brute/shrieker frames were visually checked on checkerboard and were clean legs/wings/body, not background.

## 4q. Graphics settings (title + pause)

Added persisted display settings in the title and pause screens: **GRAPHICS** select (`high` / `balanced` / `performance`) and a **SCREEN SHAKE** checkbox. Values live in `profile.settings`, are validated by `loadProfile`, saved through `saveProfile`, and applied by `applyDisplaySettings` via `Renderer.setQuality` and `screenShakeEnabled`. Presets: high DPR cap 1.5 (top-down 2), two-layer shadows, all sparks; balanced DPR cap 1.25, two-layer shadows, every 2nd spark; performance DPR cap 1, single contact-shadow layer, every 3rd spark. Screen-shake still uses the same timed simulation and simply zeroes the camera shake offset. Labels localized for en/zh-Hant/zh-Hans/de. Iso map E2E asserts both selects/checkboxes exist, switching performance disables shake and sets particleStride 3, profile persistence object updates, both UI copies sync, and high is restored for captures. 

## 4r. Walk-while-firing animation fix

Report: the character looked like it was standing while walking and shooting. Root cause: automatic weapons refresh `player.attackAnimTimer` (0.76s) on every shot, and the actor state resolver prioritised attack over walking. Holding fire while moving therefore played the standing attack frames continuously. `Renderer._resolveActorState` now resolves iso actor state with priority hit → defend → **player moving ⇒ move** → attack → enemy walking ⇒ move → idle. Stationary firing still plays attack; hit/defend still override; enemies unchanged. Muzzle flash/upper telegraph remain independent. Iso map E2E now asserts moving+attackTimer returns `move`, stationary+attackTimer returns `attack`, and plain walking returns `move`. 54 unit tests and four-mission iso map E2E pass.

## 5. Planned migration phases

1. **Foundation — done this round:** audit, projection helpers, ground-circle footprint math, facing/grid helpers and tests.
2. **Dual-view renderer foundation — next:** split ground and upright entity passes; add iso camera (`screenToIso` / `isoToScreen`), `isoDepth` powering item sorting, ground shadow ellipses using `isoFootprint`, projected range/telegraph rings, iso-aware crosshair/aim conversion and minimap. Keep a temporary top-down flag until the scene is complete.
3. **Isometric tile regeneration:** `create-tiles-pro` with `tile_type:"isometric"` / `create-isometric-tile` for 2:1 diamond floors, cliff diamonds, roads and building kits; resize sheet bounds only for vertical height/shadow headroom. Regenerate `map-detail` and map-specific props in place; retire top-down-only masks from runtime metadata.
4. **Isometric actors:** 8 screen-compass directional banks (NE/SE/SW/NW + cardinal diagonals as needed), generation via iso still → rotations → `animate-with-text-v3`; states idle/move/attack/defend/hit/death for all six actors. Replace `DIRECTIONAL_ASSETS` row/column mapping with iso ground-footprint pivots and bank selection.
5. **Isometric objects/VFX/ambient:** objects, POIs, hazards, dropship/pods/Sentinel and four combat VFX through iso prompts; ground ellipse hitboxes and depth queues.
6. **Verification:** update renderer/unit/e2e tests for 2:1 tile dimensions, screen↔iso round-trips, ground pivot alignment, occlusion/depth order, collision footprint overlay, and capture before/after screenshots on all four missions.

The remaining visual work is intentionally not claimed complete. Round 1 establishes the math and audit needed to convert the renderer without invalidating gameplay.
