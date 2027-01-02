#!/usr/bin/env node
// Builds an exhaustive inventory of the current visual assets and maps each
// runtime image to the code path that loads it. Read-only for assets.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DIRECTIONAL_ASSETS } from '../src/directional-assets.js';
import { CARNAGE_VFX, CARNAGE_ART } from '../src/carnage-assets.js';
import { SUPPORT_ART } from '../src/support-assets.js';
import { ENEMY_ART } from '../src/enemy-assets.js';
import { EXPANSION_ART } from '../src/expansion-assets.js';
import { CAMPAIGN_ART } from '../src/campaign-assets.js';
import { MAP_ART } from '../src/map-assets.js';
import { MAP_DETAIL_ART, MAP_DETAIL } from '../src/map-detail-assets.js';
import { ARMORY_ART } from '../src/armory-assets.js';
import { OBJECT_ANIMATIONS, OBJECT_ANIMATION_ART } from '../src/object-animation-assets.js';
import { ISO_FLOORS, ISO_FLOOR_ART } from '../src/iso-floor-assets.js';
import { ISO_ACTORS, ISO_ACTOR_ART } from '../src/iso-actor-assets.js';
import { ISO_OBJECT_ANIMATIONS, ISO_OBJECT_ANIMATION_ART } from '../src/iso-object-animation-assets.js';
import { ISO_VFX } from '../src/iso-vfx-assets.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const OUT_JSON = path.join(ROOT, 'docs', 'asset-audit.json');
const OUT_MD = path.join(ROOT, 'docs', 'ASSET_AUDIT.md');
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function pngInfo(buf) { return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }; }
function gifInfo(buf) {
  const width = buf.readUInt16LE(6), height = buf.readUInt16LE(8);
  let pos = 13; const packed = buf[10];
  if (packed & 0x80) pos += 3 * (1 << ((packed & 7) + 1));
  let frames = 0;
  const skipSub = () => { for (;;) { const n = buf[pos++]; if (!n) break; pos += n; } };
  while (pos < buf.length) {
    const b = buf[pos++];
    if (b === 0x3b) break;
    if (b === 0x21) { pos++; skipSub(); continue; }
    if (b !== 0x2c) break;
    frames++; pos += 8; const p = buf[pos++]; if (p & 0x80) pos += 3 * (1 << ((p & 7) + 1)); pos++; skipSub();
  }
  return { width, height, frames };
}
function walk(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(abs));
    else if (/\.(png|gif)$/i.test(ent.name)) out.push(abs);
  }
  return out;
}
const relOf = (abs) => path.relative(PIX, abs).split(path.sep).join('/');
const files = walk(PIX).sort();

// All sprites merged into main.js's ART object, with the registry key that owns them.
const artPathToKey = new Map();
const addArt = (obj) => { for (const [key, rel] of Object.entries(obj || {})) if (typeof rel === 'string') artPathToKey.set(rel, key); };
const baseArt = {
  player: 'art/player.png', skitter: 'art/skitter.png', spitter: 'art/spitter.png', brute: 'art/brute.png',
  spire: 'art/hive-spire.png', dropPod: 'art/drop-pod.png', dropship: 'art/dropship.png',
  supplyPod: 'art/supply-pod.png', sample: 'art/sample.png', boulder: 'art/boulder.png', sporePod: 'art/spore-pod.png',
};
addArt(baseArt); addArt(SUPPORT_ART); addArt(ENEMY_ART); addArt({ bloodPool: CARNAGE_ART.bloodPool }); addArt(EXPANSION_ART); addArt(CAMPAIGN_ART); addArt(MAP_ART); addArt(MAP_DETAIL_ART); addArt(OBJECT_ANIMATION_ART); addArt(ISO_FLOOR_ART); addArt(ISO_ACTOR_ART); addArt(ISO_OBJECT_ANIMATION_ART);
addArt(Object.fromEntries(Object.values(ISO_VFX).map((v) => [v.image, v.image])));

const vfxFrameCounts = new Map();
for (const def of Object.values(CARNAGE_VFX)) if (def?.image) vfxFrameCounts.set(def.image, def.meta?.frames?.length || 1);
for (const id of ['orbital-impact', 'ichor-burst']) {
  const jf = path.join(PIX, 'vfx', id, id + '.json');
  if (fs.existsSync(jf)) { const j = JSON.parse(fs.readFileSync(jf, 'utf8')); vfxFrameCounts.set(`vfx/${id}/${id}.png`, (j.frames || []).length); vfxFrameCounts.set(`vfx/${id}/${id}.gif`, (j.frames || []).length); }
}
const directConfigRefs = new Set();
for (const f of ['src/config.js', 'src/main.js', 'index.html']) {
  const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const m of text.matchAll(/(?:['"`])((?:armory-expansion\/|armory\/|carnage\/|ui\/|art\/|combat\/|expansion\/|campaign\/)[A-Za-z0-9_\-\/.]+\.(?:png|gif))(?:['"`])/g)) directConfigRefs.add(m[1]);
}

const charByDir = new Map();
for (const [id, meta] of Object.entries(DIRECTIONAL_ASSETS)) {
  const cell = meta.cell;
  const prefix = `directions/${id}/`;
  charByDir.set(id, prefix);
  for (const [state, st] of Object.entries(meta.states)) {
    for (const dir of meta.dirs) {
      let rel;
      if (state === 'idle') rel = `${prefix}walk/${dir}.png`;
      else rel = `${prefix}actions/${state}/${dir}.png`;
      // populated below through file geometry
    }
  }
}

const rows = [];
for (const abs of files) {
  const rel = relOf(abs), buf = fs.readFileSync(abs), ext = path.extname(rel).slice(1).toLowerCase();
  const info = ext === 'png' ? pngInfo(buf) : gifInfo(buf);
  let [group, ...parts] = rel.split('/');
  if (!parts.length) { parts = [group]; group = 'preview'; }
  let frames = 1; let detail = 'single frame'; let loader = 'not loaded at runtime'; let key = artPathToKey.get(rel) || null;
  if (group === 'directions') {
    const charId = parts[0], m = DIRECTIONAL_ASSETS[charId];
    if (!m || ext !== 'png') { loader = 'generation artefact'; frames = 0; detail = 'non-runtime artefact'; }
    else if (rel.endsWith('/combat-atlas.png')) {
      let used = 0; for (const st of Object.values(m.states)) used += (st.stillColumn !== undefined ? 1 : 0) + (st.walkFrameCount ?? st.frameCount ?? 0);
      frames = used * m.dirs.length; detail = m.slotsPerDirection ? `reanimated ${m.layout} atlas ${m.columns}×${m.rows} cells of ${m.cell}px; ${used} slots per direction (idle/move/attack/defend/hit/death); ${m.dirs.length} directions` : `legacy combat atlas ${m.columns}×${m.rows} cells of ${m.cell}px; ${used} filled cells per direction incl. still; ${m.dirs.length} directions`; loader = 'loadDirectional() → Renderer._drawCharacter';
    } else if (rel.endsWith('/atlas.png')) {
      frames = m.columns * m.rows; detail = `legacy atlas ${m.columns}×${m.rows} cells of ${m.cell}px (superseded; not loaded)`; loader = 'legacy loader / generation artefact';
    } else {
      const dirFile = parts[parts.length - 1].replace('.png','');
      const state = parts.includes('walk') ? 'idle' : parts.includes('actions') ? parts[1] : null;
      if (state && m.states[state]) frames = state === 'idle' ? (m.states.idle.walkFrameCount || m.states.idle.frameCount) : m.states[state].frameCount;
      else frames = 1;
      detail = parts.includes('rotations') || parts.includes('stills') ? 'single-frame rotation/still source' : `${frames} horizontal frames of ${m.cell}px`;
      loader = 'generation source strip (not loaded; active atlas is combat-atlas.png)' + (state ? ` (${state} ${dirFile})` : ' (still/rotation frame)');
    }
  } else if (group === 'vfx') {
    frames = vfxFrameCounts.get(rel) || 1; detail = frames > 1 ? `${frames} frames (grid spritesheet via JSON or GIF preview)` : 'single metadata/preview frame';
    loader = rel.endsWith('.png') || rel.endsWith('.gif') ? 'loadVfx(id) → Renderer VFX layers' : 'loadVfx(id) metadata fetch';
  } else if (group === 'carnage' && rel.includes('/vfx/')) {
    frames = vfxFrameCounts.get(rel) || 1; detail = frames > 1 ? `${frames} frames from embedded CARNAGE_VFX meta` : 'single source frame'; loader = 'loadCarnageVfx(CARNAGE_VFX) → Renderer blood/gore layers';
  } else {
    loader = key ? `loadArt() → ART.${key} → Renderer.assets.${key}` : directConfigRefs.has(rel) ? 'direct asset path in config/renderer (assetUrl/icon)' : 'source/intermediate (no runtime reference)';
  }
  if (group === 'reanimate') {
    frames = 1; detail = parts.includes('frames') ? 'v3 generated frame source (composed into combat-atlas.png)' : 'generation manifest'; loader = 'source/intermediate (not loaded at runtime)';
  }
  if (group === 'objects') {
    const clip = Object.values(OBJECT_ANIMATIONS).find((o) => o.image === rel);
    if (clip) {
      frames = Object.values(clip.states).reduce((n, s) => n + s.frameCount, 0);
      detail = `single-direction clip atlas ${clip.columns}×${clip.rows} of ${clip.frameWidth}×${clip.frameHeight}; states: ` + Object.entries(clip.states).map(([k, s]) => `${k} ${s.frameCount}@${s.fps}`).join(', ');
      loader = 'loadArt() → Renderer._drawObjectClip'; key = artPathToKey.get(rel) || key;
    }
  }
  // Atlas tile groups: give a compact semantic frame count.
  if (group === 'map-detail') {
    if (parts[0]?.startsWith('building-')) { frames = 1; detail = 'building kit tile piece (one of 58)'; }
    else if (parts[0] === 'roads') { frames = 1; detail = '18-way road autotile piece'; }
    else if (parts[0]?.startsWith('tileset-')) { frames = 1; detail = 'cliff tileset tile (one of 30)'; }
    else if (parts[0] === 'props') { frames = 1; detail = 'environment map-object prop'; }
    else { frames = 1; detail = 'one-direction landmark'; }
  }
  rows.push({ file: rel, group, width: info.width, height: info.height, frames, bytes: buf.length, sha256: sha(buf), registryKey: key, loader, detail });
}

const groups = {};
for (const r of rows) {
  const g = groups[r.group] ??= { files: 0, frames: 0, bytes: 0, runtimeFiles: 0, dimensions: {}, loaders: {} };
  g.files++; g.frames += r.frames; g.bytes += r.bytes;
  if (!/not loaded|artefact|source\/intermediate|generation source|legacy loader|generation manifest/.test(r.loader)) g.runtimeFiles++;
  const d = `${r.width}×${r.height}`; g.dimensions[d] = (g.dimensions[d] || 0) + 1;
  const l = r.loader.split(' → ')[0]; g.loaders[l] = (g.loaders[l] || 0) + 1;
}
const report = {
  generatedAt: new Date().toISOString(), docs: 'https://api.pixellab.ai/v2/docs', openapi: 'https://api.pixellab.ai/v2/openapi.json', root: 'assets/pixellab',
  totals: { files: rows.length, png: rows.filter((r) => r.file.endsWith('.png')).length, gif: rows.filter((r) => r.file.endsWith('.gif')).length, frames: rows.reduce((n, r) => n + r.frames, 0) },
  groups, rows,
};
fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');

const md = [];
md.push('# ORBITAL PURGE — visual asset audit');
md.push('');
md.push(`Generated by \`tools/audit-visual-assets.mjs\`. Source of truth for every row: [\`docs/asset-audit.json\`](asset-audit.json). Documentation read before the audit: <https://api.pixellab.ai/v2/docs> (OpenAPI: <https://api.pixellab.ai/v2/openapi.json>).`);
md.push('');
md.push(`**Total: ${report.totals.files} visual files — ${report.totals.png} PNG + ${report.totals.gif} GIF; ${report.totals.frames} populated frames/cells** across ${Object.keys(groups).length} asset groups. Paths are relative to \`assets/pixellab/\`.`);
md.push('');
md.push('## Group summary');
md.push('');
md.push('| Group | Files | Runtime-loaded | Populated frames/cells | Dimensions (file count) | Load site |');
md.push('| --- | ---: | ---: | ---: | --- | --- |');
for (const [g, s] of Object.entries(groups)) {
  md.push(`| ${g} | ${s.files} | ${s.runtimeFiles} | ${s.frames} | ${Object.entries(s.dimensions).sort((a,b)=>b[1]-a[1]).map(([d,n])=>`${d} ×${n}`).join('; ')} | ${Object.keys(s.loaders).join('; ')} |`);
}
md.push('');
md.push('## Endpoint matching (regeneration map)');
md.push('');
md.push('| Asset group | Correct PixelLab v2 endpoint | Regeneration parameters / notes |');
md.push('| --- | --- | --- |');
const endpointMap = [
  ['art/* static portraits/spires/pods/boulder/title-art', '59 small sprites: EXECUTED edit-image-pixen; title-art 512×288: EXECUTED edit-images-v2 Pro', 'Same image_size as existing file; title-art is 512×288 and refreshed with method=edit_with_text (25 generations). Small sprites are 1 generation each.'],
  ['ui/* 64×64 HUD icons + combat/sentinel-icon.png', 'POST /create-image-pixen (static UI icon) or POST /generate-image-v2', '64×64, transparent, same filenames; palette: ivory #f4ead2, amber #ffb45f, teal #67c9c4, charcoal #17141f. UI panel endpoints (/create-ui-asset) are for panels, not these compact icons.'],
  ['expansion/* tiles, props, hazards, POIs, attachment/module icons', 'POST /create-image-pixen (static) or /create-texture for tile swatches', 'Preserve 64×64 icons; 96×96 props/POI/hazard; consistent dark wasteland palette.'],
  ['campaign/* key art, ending, root-nest, mission icons', 'Key+ending 512×288: EXECUTED edit-images-v2 Pro (edit_with_text, 25 generations each); root-nest/icons: EXECUTED edit-image-pixen (128/64px, 1 generation each)', 'Kept exact dimensions and composition; richer smoke, atmosphere, silhouettes and palette.'],
  ['armory*/art weapon+armor icons', 'POST /create-image-pixen', '64×64 transparent, same material/attunement colours per weapon.'],
  ['maps/* terrain/route/building pixen plates', 'POST /create-image-pixen or /create-texture (procedural top-down)', '128 tiles, 256×96 bridge, building dimensions from 96×96 to 384×272; already replaced by map-detail kits for main buildings.'],
  ['map-detail/* cliff tilesets', 'POST /create-tileset mode=pro (async) → GET /tilesets/{id} → /background-jobs/{id}', '4 sets ×30 tiles 32×32; transition_size 1.0, extended true, lower/upper_walkable true, boundary_amplitude 0.15–0.25; keep pattern_4x4/corners in manifest.'],
  ['map-detail/* building kits', 'POST /create-tiles-pro tile_feature=building (async)', '4 kits ×58 pieces; wall_tiles 2/3/1/2; building_layout grid; descriptions preserved.'],
  ['map-detail/roads/*', 'POST /create-tiles-pro tile_feature=roads', '18 masks, 32×32 square_topdown, quality pro.'],
  ['map-detail/props/* + landmarks/*', 'POST /map-objects (immediate download) / POST /create-1-direction-object', '8 props at existing sizes (64–128px); two 192×192 landmarks.'],
  ['directions/{player,skitter,spitter,brute,shrieker,burrower}/* (6 atlases, 130 PNGs)', 'EXECUTED: POST /animate-with-text-v3 (144 jobs, 192 generations) → GET /background-jobs/{id}; extras first got cardinal stills via /generate-8-rotations-v3 (2 jobs, 2 generations)', 'Replaced four original combat-atlas.png files and added Shrieker/Burrower atlases: player 640×768 (64px), skitter 480×576 (48), spitter 640×768 (64), brute 960×1152 (96), shrieker 640×768 (64), burrower 800×960 (80). Direction-major 30-slot layout per direction: idle 4, move 6, attack 8, defend 4, hit 4, death 4 =120 cells = 10×12 grid. DIRECTIONAL_ASSETS has six actors with layout/slotsPerDirection/state slots.'],
  ['vfx/ichor-burst + orbital-impact PNG/GIF/JSON', 'EXECUTED: POST /vfx artist=pro (2 jobs, 12 generations) → repacked into original sheet size', 'New source art: orbital 176×245×30 frames, ichor 114×120×28 frames. In-place sheets remain 604×656 (13 sampled frames) and 249×363 (8 sampled frames); JSON frame rects/durations/pivots and GIF previews refreshed.'],
  ['carnage/vfx/gore-burst + blood-spurt spritesheets', 'EXECUTED: POST /vfx artist=pro (2 jobs, 12 generations) → repacked into original sheet size', 'New source: gore 176×176×24, blood 93×99×18. In-place sheets remain 681×609 (9 frames) and 512×384 (12 frames); JS CARNAGE_VFX inline metadata, JSON, PNG and GIF previews refreshed.'],
  ['reanimate/* (480 generated source frames + manifest)', 'Output of the executed /animate-with-text-v3 jobs', 'Source frames for the four atlases; not directly loaded at runtime. Keep for provenance/repacking.'],
  ['vfx-regen/* (new raw VFX sheets, JSON, GIF)', 'Output of the executed /vfx pro jobs', 'Raw new effects kept for provenance; runtime uses the repacked original-path sheets.'],
  ['static-refresh/* (65 refreshed PNGs + manifest)', 'Output of the executed POST /edit-image-pixen pass (65 jobs, 65 generations + one pilot = 66)', '59 transparent sprites/icons plus six opaque ground swatches; same-size refreshed copies promoted over the original files; results kept for comparison.'],
  ['pro-edit/* (3 illustration results + manifest)', 'Output of the executed POST /edit-images-v2 Pro pass (3 jobs, 75 generations)', '512×288 title art, campaign key art and ending art refreshed with method=edit_with_text; promoted over original files.'],
  ['enemies/shrieker + burrower (art/*.png static 96×96)', 'POST /animate-with-text-v3 on existing still → animate additional states; optionally /create-character-v3 + /characters/animations', 'Keep art/shrieker.png, art/burrower.png 96×96; add per-direction or single-direction atlas metadata in DIRECTIONAL_ASSETS if promoted to animation.'],
  ['combat/sentinel-turret.png (96×96), art/dropship.png (128×96), drop-pod/supply-pod/hive-spire', 'POST /create-1-direction-object for interactive objects; POST /objects/{id}/animations or /animate-with-text-v3; static fallback /create-image-pixen', 'Keep source dimensions; if using object endpoints preserve object ids/jobs in manifest.'],
  ['objects/<id>/clip-atlas.png + object-animations/frames', 'EXECUTED: POST /animate-with-text-v3 (12 jobs, 23 generations) from the refreshed static first frames', '11 single-direction object clips: spire 8, dropship 8, dropPod 6, supplyPod 6, sentinel idle8+attack4, poiSurvey/poiCache/poiClutch each6, hazardGeyser/hazardCryo/hazardSpores each6. Renderer uses idle loops for ambient objects/POIs/hazards/dropship/drop pods and switches Sentinel to its attack clip via turret attackAnimTimer.'],
  ['iso/floor/<theme>/tile_0..3.png (16 runtime tiles)', 'EXECUTED: POST /create-tiles-pro quality=crisp, tile_type=isometric, tile_size=32, tile_view_angle=30, tile_view=low top-down, tile_depth_ratio=0, n_tiles=4 — 20 generations per theme', 'Four flat 2:1 diamond floor sets (32×32 canvas with 32×16 diamond art) for bleeding-seam slate, bellworks iron, caldera basalt, crown-rootworks infested stone. One earlier default-depth probe (raised blocks) cost 20 and was rejected/kept only as provenance. Renderer._buildIsoFloor tiles them in projected space for ?iso=1; old top-down map remains as a low-alpha feature overlay in this transition pass.'],
  ['iso/actors/*/iso-atlas.png + frames', 'EXECUTED: 6 edit-image-pixen iso refs (6) + 6 generate-8-rotations-v3 (7) + 148 animate-with-text-v3 jobs (204) = 217 generations in two passes (player66, enemies151)', 'Player: 8 dirs × 6 states (30 slots/dir, 16×15 grid, 1024×960). Five enemies skitter/spitter/brute/shrieker/burrower: 4 primary iso screen-compass directions SE/SW/NW/NE × 5 states (idle4 move6 attack8 hit4 death4 = 26 slots/dir, 16×7 grid). Renderer._drawCharacter switches to ISO_ACTORS[charKey] in iso mode and picks nearest bank via projected isoActorDirIndex(angle); _drawCorpse likewise.'],
  ['iso/objects/<id>/clip-atlas.png', 'EXECUTED: 11 edit-image-pixen iso references (11) + 12 animate-with-text-v3 jobs (23) = 34 generations', 'All 11 objects / 12 states (sentinel idle+attack), same fps/frame counts as topdown clips: spire8, dropship8, dropPod6, supplyPod6, sentinel idle8+attack4, poiSurvey/poiCache/poiClutch6 each, hazardGeyser/hazardCryo/hazardSpores6 each (76 frames). _drawObjectClip selects ISO_OBJECT_ANIMATIONS in iso mode and keeps topdown clips as fallback.'],
  ['iso/vfx/<id>/<id>-iso.png + inlined ISO_VFX frames', 'EXECUTED: POST /vfx artist=pro, 4 jobs (30 generations: orbital8 ichor8 gore8 blood6)', 'Isometric 3/4-view combat VFX: orbital-impact 29 frames (182×204), ichor-burst 24 (81×70), gore-burst 32 (162×84), blood-spurt 24 (78×64) =109 frames. _drawVfx selects orbitalIso/ichorIso/goreIso/bloodIso in iso mode with topdown sheets as fallback.'],
  ['iso/background-cleanup/** + cleaned iso atlases/props/structures', 'EXECUTED: 23 POST /edit-image-pixen background-removal edits (10 props incl. probe, 8 object references, 5 structures); local colour-key + outline cleanup for actor/object frames = no API spend', 'Removed baked opaque diorama ground pads: 725 actor files (474,034 pad pixels) and object frame masks (49,814 pixels) locally; AI edits produced clean references for props/objects and static structures. Object atlases recomposed with measured groundAnchor; actor anchors changed to cleaned foot-bottom (player .8438, skitter .8542, spitter .8672, brute .9219, shrieker .8594, burrower .8063). Report: iso/background-cleanup-report.json; manifest: iso/background-cleanup/manifest.json.'],
];
for (const [a,b,c] of endpointMap) md.push(`| ${a} | ${b} | ${c} |`);
md.push('');
md.push('## Runtime loading sites (current code)');
md.push('');
md.push('- `loadArt()` in `src/main.js` — batches `ART` entries four at a time through `loadImage`, stored in `Renderer.assets` (`src/main.js` ~339; ART object ~66).');
md.push('- `loadDirectional()` in `src/main.js` ~322 reads `DIRECTIONAL_ASSETS[id].atlas`; `Renderer._drawCharacter` (`src/renderer.js` ~291) selects row/column by direction and state (idle/walk, attack, defend).');
md.push('- `loadVfx()` in `src/main.js` ~305 reads `vfx/{id}/{id}.json` + `.png`; `loadCarnageVfx()` ~333 reads `CARNAGE_VFX` inline metadata; both feed renderer VFX layers.');
md.push('- `hydrateAssetImages()` (`src/main.js` ~354) fills every `<img data-asset="…">` in `index.html`; weapon/armor icons are read from `WEAPON_DEFS[*].icon` in `src/config.js` and direct `assetUrl` references in `src/main.js`.');
md.push('- `MAP_DETAIL` (`src/map-detail-assets.js`) is consumed directly by `Renderer._buildMap`, `_drawStructures`, `_drawMapProp`; cliff tiles are selected by corner/pattern signatures, building parts by `rules.parts`, roads by mask.');
md.push('');
md.push('## Exhaustive inventory');
md.push('');
md.push('Every visual file is listed below (the same rows are in `docs/asset-audit.json` with sha256, bytes, registryKey, loader). “Frames” means populated animation cells where known, otherwise 1.');
md.push('');
for (const [g, s] of Object.entries(groups)) {
  md.push(`### ${g} — ${s.files} files / ${s.frames} frames`);
  md.push('');
  md.push('| File | W×H | Frames | Registry key / loader | Note |');
  md.push('| --- | --- | ---: | --- | --- |');
  for (const r of rows.filter((row) => row.group === g)) md.push(`| ${r.file} | ${r.width}×${r.height} | ${r.frames} | ${r.registryKey ? 'ART.' + r.registryKey : r.loader.replaceAll('|','/')} | ${r.detail.replaceAll('|','/')} |`);
  md.push('');
}
fs.writeFileSync(OUT_MD, md.join('\n'));
console.log(`Audited ${rows.length} visual files (${report.totals.png} PNG, ${report.totals.gif} GIF); ${report.totals.frames} frames/cells -> docs/ASSET_AUDIT.md, docs/asset-audit.json`);
for (const [g,s] of Object.entries(groups)) console.log(g.padEnd(16),String(s.files).padStart(3),'files',String(s.runtimeFiles).padStart(3),'runtime',String(s.frames).padStart(4),'frames');
