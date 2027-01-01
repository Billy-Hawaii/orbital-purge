#!/usr/bin/env node
// ORBITAL PURGE — advanced PixelLab map pass:
// create-tiles-pro building kits + roads, create-tileset (pro) cliff sets,
// create-1-direction-object landmarks and map-objects props.
// Every async job is polled via /background-jobs/{id}; metadata is preserved.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX_ROOT = path.join(ROOT, 'assets', 'pixellab');
const META_FILE = path.join(PIX_ROOT, 'map-detail', 'manifest.json');
const RUNTIME_FILE = path.join(ROOT, 'src', 'map-detail-assets.js');
const TMP = path.join(ROOT, '..', '.tmp');
const START_BALANCE = 1004.654069337044;
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const pngSize = (buf) => buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : {};
const writeJson = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };

const TILESET_BASE = { tile_size: { width: 32, height: 32 }, mode: 'pro', transition_size: 1.0, extended: true, lower_walkable: true, upper_walkable: true, view: 'high top-down' };
const BUILDING_BASE = { quality: 'pro', tile_type: 'square_topdown', tile_size: 32, tile_view: 'high top-down', tile_feature: 'building', building_layout: 'grid', outline_mode: 'outline' };
const SPECS = [
  {
    id: 'building-seam', kind: 'tiles-pro', title: 'Bleeding Seam mining-outpost building kit', dir: 'map-detail/building-seam',
    request: { ...BUILDING_BASE, description: 'Bleeding Seam mining outpost construction kit: weathered rusty corrugated-steel walls, dark timber beams and riveted concrete footings, hazard-orange mining trim; floor tiles, connectable walls, doorways, support columns, metal stairs and roof pieces. Readable top-down tactical shooter pieces, soot and dust, no text.', building_wall_tiles: 2, building_wall_description: 'weathered corrugated steel and dark timber walls with riveted concrete footings and orange mining hazard trim', building_floor_description: 'cracked blue-grey stone flagstones, steel grate inserts and gravel dust', building_floor2_description: 'dusty corrugated metal roof with rust streaks, beams and small skylights', seed: 98302 },
  },
  {
    id: 'building-cistern', kind: 'tiles-pro', title: 'Caldera Cistern pump-station building kit', dir: 'map-detail/building-cistern',
    request: { ...BUILDING_BASE, description: 'Caldera Cistern volcanic pump-station construction kit: heat-blackened steel and red basalt plated walls, heavy copper pipes, orange valve vents and cyan indicator lights; floor tiles, connectable walls, doorways, support columns, metal stairs and roof pieces. Readable top-down tactical shooter pieces, no text.', building_wall_tiles: 1, building_wall_description: 'heat-blackened steel and red basalt plates with copper pipes and orange valve vents', building_floor_description: 'cool teal steel plates with rivets, drain grates, damp metal and orange hazard trim', building_floor2_description: 'rounded boiler roof with rusted tanks and cyan lamp', seed: 98303 },
  },
  {
    id: 'building-rootworks', kind: 'tiles-pro', title: 'Crown Rootworks Brood-fortress building kit', dir: 'map-detail/building-rootworks',
    request: { ...BUILDING_BASE, description: 'Crown Rootworks Brood fortress construction kit: dense twisted purple-black chitin roots over dark basalt walls, glowing lime bioluminescent nodes and bone spurs; floor tiles, connectable walls, organic doorways, root-wrapped columns, stone steps and root canopy roof pieces. Menacing top-down tactical shooter pieces, no text.', building_wall_tiles: 2, building_wall_description: 'dense twisted purple-black chitin roots over dark basalt with glowing lime nodes and bone spurs', building_floor_description: 'dark basalt tiles threaded with crimson roots, green fungus light and cracked stone', building_floor2_description: 'overgrown root canopy with purple chitin ridges and small lime bulbs', seed: 98304 },
  },
  {
    id: 'tileset-foundry', kind: 'tileset', title: 'Bellworks foundry retaining cliff tileset', dir: 'map-detail/tileset-foundry',
    request: { ...TILESET_BASE, lower_description: 'dark oil-stained foundry yard floor, riveted steel plates, slag grime and ash', upper_description: 'elevated industrial loading platform of riveted steel, thick concrete, brass pipes and worn hazard stripes', transition_description: 'reinforced steel retaining wall with heavy rivets, buttresses, pipes and short metal stairs', boundary_amplitude: 0.15, boundary_seed: 22, seed: 98402 },
  },
  {
    id: 'tileset-caldera', kind: 'tileset', title: 'Caldera Cistern volcanic ridge tileset', dir: 'map-detail/tileset-caldera',
    request: { ...TILESET_BASE, lower_description: 'cooled black basalt valley floor, ash drifts and thin glowing ember cracks', upper_description: 'raised volcanic ridge of jagged basalt columns, orange lava fissures and sulfur dust', transition_description: 'sheer black basalt cliff face, lava-lit ledges, chipped stone stairs and dark obsidian shards', boundary_amplitude: 0.25, boundary_seed: 33, seed: 98403 },
  },
  {
    id: 'tileset-rootworks', kind: 'tileset', title: 'Crown Rootworks rooted plateau cliff tileset', dir: 'map-detail/tileset-rootworks',
    request: { ...TILESET_BASE, lower_description: 'dark violet-black infested lowland soil with fine root veins and pale spores', upper_description: 'elevated chitin-root plateau of thick woven crimson roots, dark basalt slabs and bone spikes', transition_description: 'living root-wall cliff face, chitin ribs, glowing green nodes and carved root steps', boundary_amplitude: 0.2, boundary_seed: 44, seed: 98404 },
  },
  {
    id: 'landmark-crown-core', kind: 'object-1dir', title: 'Crown Rootworks colossal root temple landmark', dir: 'map-detail/landmark-crown-core',
    request: { description: 'colossal Brood Crown root temple landmark, high top-down orthographic pixel art: jagged purple-black chitin arches like a broken crown around a glowing lime-green heart, thick crimson roots gripping a tiered basalt dais, bone spurs, orange ember cracks and small spore bulbs. Chunky bold silhouette, rich shading, transparent background, no text, no people.', size: 192, view: 'top-down' },
  },
  {
    id: 'landmark-anvil-furnace', kind: 'object-1dir', title: 'Bellworks Anvil furnace landmark', dir: 'map-detail/landmark-anvil-furnace',
    request: { description: 'colossal foundry furnace heart landmark, high top-down orthographic pixel art: huge riveted iron furnace bowl glowing orange with magma, three brick chimney stacks, brass pipes, iron supports and a hazard-striped gantry. Chunky bold silhouette, rich shading, transparent background, no text, no people.', size: 192, view: 'top-down' },
  },
  ...[
    ['rock-outcrop', 'jagged canyon rock outcrop with slate slabs and rust mineral seams', 128, 128],
    ['basalt-spires', 'cluster of black basalt spires with glowing orange ember cracks', 128, 128],
    ['dead-tree', 'scorched dead alien tree with twisted charcoal trunk and bare rust-orange branches', 96, 128],
    ['fern-clump', 'dense clump of alien fern fronds with teal and lime tips', 96, 96],
    ['vanguard-banner', 'tattered Vanguard military banner on a battered steel pole, ivory cloth with orange emblem stripes', 64, 96],
    ['barricade', 'forward portable barricade with riveted steel plates and a stretched dark tarp cover, orange hazard trim', 112, 80],
    ['rubble-pile', 'rubble and scrap pile with broken concrete, bent pipes, rusted metal and small embers', 96, 80],
    ['bone-totem', 'ancient Brood bone totem made of dark horn, chitin and crimson sinew with a small glowing lime core', 80, 112],
  ].map(([name, d, w, h], i) => ({
    id: `prop-${name}`, kind: 'map-object', title: `Environment prop — ${name}`, dir: `map-detail/props`,
    request: { description: `Top-down pixel-art environment prop for a dark sci-fi wasteland battlefield: ${d}. Rich shading, chunky readable silhouette, transparent background, no text, no people.`, image_size: { width: w, height: h }, view: 'high top-down', outline: 'single color outline', shading: 'detailed shading', detail: 'high detail', seed: 98501 + i },
  })),
];

const KEYS = { 'tiles-pro': 'tiles-pro', tileset: 'tileset', 'object-1dir': 'object-1dir', 'map-object': 'map-object' };
function load() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); } catch {
    return { name: 'ORBITAL PURGE advanced map art pass', startedAt: new Date().toISOString(), spec: 'orbital-purge/tools/pixellab-map-detail.mjs', balance: { startingGenerations: START_BALANCE, lastSeenGenerations: null, spent: null }, jobs: {}, assets: {}, files: [] };
  }
}
const manifest = load();
manifest.jobs ??= {}; manifest.assets ??= {}; manifest.files ??= [];

function addFile(relFile, buf) {
  const out = path.join(PIX_ROOT, relFile);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buf);
  return { file: relFile, bytes: buf.length, sha256: sha(buf), ...pngSize(buf) };
}
function rebuildFiles() {
  manifest.files = [];
  for (const a of Object.values(manifest.assets)) {
    for (const f of a.files ?? []) manifest.files.push({ file: f.file, bytes: f.bytes, sha256: f.sha256, ...(f.width ? { width: f.width, height: f.height } : {}) });
    // Tileset tiles live in `tiles` rather than `files`; register them for the runtime/upload too.
    for (const f of a.tiles ?? []) manifest.files.push({ file: f.file });
  }
}
function save() { rebuildFiles(); manifest.updatedAt = new Date().toISOString(); writeJson(META_FILE, manifest); writeRuntime(); }
function writeRuntime() {
  const md = { roads: null, buildings: {}, tilesets: {}, landmarks: {}, props: {} };
  const a = manifest.assets;
  if (a.roads) md.roads = { tileSize: 32, rules: a.roads.rules, tiles: Object.fromEntries((a.roads.files || []).map((f) => [f.key, f.file])) };
  const bmap = { 'building-seam': 'seam', 'building-foundry': 'bellworks', 'building-cistern': 'cistern', 'building-rootworks': 'rootworks' };
  for (const id of Object.keys(bmap)) if (a[id]) md.buildings[bmap[id]] = { tileSize: a[id].tileSize || 32, rules: a[id].rules, tiles: Object.fromEntries((a[id].files || []).map((f) => [f.key, f.file])) };
  const tmap = { 'tileset-seam': 'bleeding-seam', 'tileset-foundry': 'bellworks', 'tileset-caldera': 'caldera-cistern', 'tileset-rootworks': 'crown-rootworks' };
  for (const id of Object.keys(tmap)) if (a[id]) md.tilesets[tmap[id]] = { tileSize: a[id].tileSize, totalTiles: a[id].totalTiles, terrainTypes: a[id].terrainTypes, tiles: a[id].tiles };
  for (const id of ['landmark-crown-core', 'landmark-anvil-furnace']) if (a[id]) md.landmarks[id.replace('landmark-', '')] = { files: a[id].files };
  for (const id of Object.keys(a).filter((k) => k.startsWith('prop-'))) md.props[id.replace('prop-', '')] = a[id].files[0];
  const art = {};
  for (const f of manifest.files) art[f.file] = f.file;
  fs.writeFileSync(RUNTIME_FILE, ['// GENERATED by tools/pixellab-map-detail.mjs — do not hand-edit.', 'export const MAP_DETAIL = ' + JSON.stringify(md) + ';', 'export const MAP_DETAIL_ART = ' + JSON.stringify(art) + ';', ''].join('\n'));
}
function readProbe(name) { const f = path.join(TMP, name); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; }
function hydrate() {
  // Import the three already-finished first calls (roads, foundry kit, seam cliff tileset).
  if (!manifest.assets.roads) {
    const meta = readProbe('probe-roads.json'), tiles = readProbe('probe-roads-tiles.json');
    if (meta && tiles) {
      const files = [];
      for (const key of Object.keys(tiles.storage_urls)) {
        const src = path.join(TMP, 'roads-preview', key + '.png');
        if (!fs.existsSync(src)) continue;
        const file = addFile(`map-detail/roads/${key}.png`, fs.readFileSync(src));
        files.push({ key, ...file });
      }
      manifest.assets.roads = { kind: 'tiles-pro', title: '18-way worn industrial road autotiles', tileId: meta.response.tile_id, jobId: meta.response.background_job_id, request: meta.request, usage: tiles.usage, rules: tiles.tile_rules, tileSize: 32, files };
      manifest.jobs.roads = meta.response; manifest.jobs.roads.usage = tiles.usage;
    }
  }
  if (!manifest.assets['building-foundry']) {
    const meta = readProbe('probe-foundry-kit.json'), tiles = readProbe('probe-foundry-kit-tiles.json');
    if (meta && tiles) {
      const files = [];
      for (const key of Object.keys(tiles.storage_urls)) {
        const src = path.join(TMP, 'foundry-kit-preview', key + '.png');
        if (!fs.existsSync(src)) continue;
        const file = addFile(`map-detail/building-foundry/${key}.png`, fs.readFileSync(src));
        files.push({ key, ...file });
      }
      manifest.assets['building-foundry'] = { kind: 'tiles-pro', title: 'Bellworks foundry three-storey building kit', tileId: meta.response.tile_id, jobId: meta.response.background_job_id, request: meta.request, usage: tiles.usage, rules: tiles.tile_rules, tileSize: 32, stacking: { stridePx: tiles.tile_rules?.stack_stride_px, wallTiles: tiles.tile_rules?.wall_tiles }, files };
      manifest.jobs['building-foundry'] = meta.response; manifest.jobs['building-foundry'].usage = tiles.usage;
    }
  }
  if (!manifest.assets['tileset-seam']) {
    const meta = readProbe('probe-seam-tileset.json'), result = readProbe('probe-seam-tileset-result.json');
    if (meta && result) {
      const tiles = [];
      for (const tile of result.tileset.tiles) {
        const src = path.join(TMP, 'tileset-seam-preview', tile.id + '.png');
        const buf = fs.existsSync(src) ? fs.readFileSync(src) : decodeBase64Image(tile.image);
        const file = addFile(`map-detail/tileset-seam/${tile.id}.png`, buf);
        tiles.push({ id: tile.id, name: tile.name, file: file.file, corners: tile.corners, pattern_4x4: tile.pattern_4x4, original_position: tile.original_position });
      }
      manifest.assets['tileset-seam'] = { kind: 'tileset', title: 'Bleeding Seam mine-shelf cliff tileset', tilesetId: meta.response.tileset_id, jobId: meta.response.background_job_id, request: meta.request, metadata: result.metadata, tileSize: result.tileset.tile_size, totalTiles: result.tileset.total_tiles, terrainTypes: result.tileset.terrain_types, tiles };
      manifest.jobs['tileset-seam'] = meta.response; manifest.jobs['tileset-seam'].usage = result.usage;
    }
  }
}

async function submitSpec(spec) {
  if (manifest.assets[spec.id]) return;
  if (manifest.jobs[spec.id]) return;
  console.log('submit', spec.id, spec.kind);
  let endpoint, response;
  if (spec.kind === 'tiles-pro') { endpoint = '/create-tiles-pro'; response = await pixellab('POST', endpoint, { body: spec.request }); }
  else if (spec.kind === 'tileset') { endpoint = '/create-tileset'; response = await pixellab('POST', endpoint, { body: spec.request }); }
  else if (spec.kind === 'object-1dir') { endpoint = '/create-1-direction-object'; response = await pixellab('POST', endpoint, { body: spec.request }); }
  else { endpoint = '/map-objects'; response = await pixellab('POST', endpoint, { body: spec.request }); }
  manifest.jobs[spec.id] = { endpoint, ...response, submittedAt: new Date().toISOString() };
  save();
  console.log(' queued', spec.id, response.background_job_id);
}

async function fetchFiles(urls, dir, keyPrefix = '') {
  const files = [];
  for (const [key, url] of Object.entries(urls || {})) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`download ${key} failed ${resp.status}`);
    const buf = Buffer.from(await resp.arrayBuffer());
    const file = addFile(`${dir}/${keyPrefix}${key}.png`, buf);
    files.push({ key: keyPrefix + key, ...file });
  }
  return files;
}

async function finishSpec(spec) {
  if (manifest.assets[spec.id]) return;
  const job = manifest.jobs[spec.id];
  if (!job) return;
  let asset;
  if (spec.kind === 'tiles-pro') {
    const res = await pixellab('GET', '/tiles-pro/' + job.tile_id);
    const files = await fetchFiles(res.storage_urls, spec.dir);
    asset = { kind: 'tiles-pro', title: spec.title, tileId: job.tile_id, jobId: job.background_job_id, request: spec.request, usage: res.usage ?? job.usage ?? null, rules: res.tile_rules, tileSize: res.tile_rules?.tile_size ?? spec.request.tile_size, files };
  } else if (spec.kind === 'tileset') {
    const res = await pixellab('GET', '/tilesets/' + job.tileset_id);
    const tiles = [];
    for (const tile of res.tileset.tiles) {
      const file = addFile(`${spec.dir}/${tile.id}.png`, decodeBase64Image(tile.image));
      tiles.push({ id: tile.id, name: tile.name, file: file.file, corners: tile.corners, pattern_4x4: tile.pattern_4x4, original_position: tile.original_position });
    }
    asset = { kind: 'tileset', title: spec.title, tilesetId: job.tileset_id, jobId: job.background_job_id, request: spec.request, metadata: res.metadata, tileSize: res.tileset.tile_size, totalTiles: res.tileset.total_tiles, terrainTypes: res.tileset.terrain_types, usage: res.usage ?? job.usage ?? null, tiles };
  } else if (spec.kind === 'object-1dir') {
    let res;
    for (let i = 0; i < 120; i++) {
      res = await pixellab('GET', '/objects/' + job.object_id);
      if (res.status === 'completed') break;
      if (res.status === 'review') {
        const chosen = res.frame_urls?.[0] ? [0] : [];
        try { await pixellab('POST', `/objects/${job.object_id}/select-frames`, { body: { frame_indices: chosen } }); } catch (e) { console.log('select-frames note', e.message); }
      }
      if (res.status === 'failed') throw new Error('object failed: ' + JSON.stringify(res).slice(0, 500));
      await new Promise((r) => setTimeout(r, 5000));
    }
    if (!res || res.status !== 'completed') throw new Error('object not completed for ' + spec.id + ': ' + JSON.stringify(res).slice(0, 400));
    const urls = { ...(res.storage_urls || {}) };
    for (const [key, entry] of Object.entries(res.rotation_urls || {})) {
      if (!entry) continue;
      if (!Object.values(urls).includes(entry)) urls[key] = entry;
    }
    const files = [];
    for (const [key, entry] of Object.entries(urls || {})) {
      const u = typeof entry === 'string' ? entry : entry?.url;
      if (!u) continue;
      const r = await fetch(u); if (!r.ok) throw new Error('download ' + key + ' failed ' + r.status);
      const file = addFile(`${spec.dir}/${key}.png`, Buffer.from(await r.arrayBuffer()));
      files.push({ key, ...file });
    }
    asset = { kind: 'object-1dir', title: spec.title, objectId: job.object_id, jobId: job.background_job_id, request: spec.request, usage: job.usage ?? null, files };
  } else {
    let res;
    for (let i = 0; i < 180; i++) {
      try { res = await pixellab('GET', '/map-objects/' + job.object_id); } catch (e) { if (e.status === 423) { await new Promise((r) => setTimeout(r, 4000)); continue; } throw e; }
      if (res.status === 'completed') break;
      if (res.status === 'failed') throw new Error('map object failed: ' + JSON.stringify(res).slice(0, 500));
      await new Promise((r) => setTimeout(r, 4000));
    }
    if (!res || res.status !== 'completed' || !res.download_url) throw new Error('map object not completed for ' + spec.id + ': ' + JSON.stringify(res).slice(0, 400));
    const r = await fetch(res.download_url); if (!r.ok) throw new Error('map object download failed ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const file = addFile(`${spec.dir}/${spec.id.replace('prop-', '')}.png`, buf);
    asset = { kind: 'map-object', title: spec.title, objectId: job.object_id, jobId: job.background_job_id, request: spec.request, width: res.width, height: res.height, files: [file] };
  }
  manifest.assets[spec.id] = asset;
  save();
  console.log('completed', spec.id, (asset.files || asset.tiles || []).length, 'pieces');
}

async function pollAll(pending) {
  const waitMs = 4500;
  while (pending.length) {
    const remain = [];
    for (const spec of pending) {
      if (manifest.assets[spec.id]) continue;
      const job = manifest.jobs[spec.id];
      let status = 'processing'; let raw = null;
      try { raw = await pixellab('GET', '/background-jobs/' + job.background_job_id); status = raw.status; } catch (e) { console.log('poll error', spec.id, e.status || e.message); }
      if (raw?.usage && !job.usage) { job.usage = raw.usage; manifest.jobs[spec.id] = job; save(); }
      if (status === 'completed') await finishSpec(spec);
      else if (status === 'failed' || status === 'cancelled') throw new Error(`${spec.id} job ${status}: ${JSON.stringify(raw?.last_response ?? raw ?? {}).slice(0, 500)}`);
      else remain.push(spec);
    }
    pending = remain;
    if (pending.length) { console.log('pending', pending.map((x) => x.id).join(', ')); await new Promise((r) => setTimeout(r, waitMs)); }
  }
}

async function main() {
  getApiKey();
  hydrate();
  save();
  const argv = process.argv.slice(2);
  let specs = SPECS;
  const onlyIdx = argv.indexOf('--only');
  if (onlyIdx >= 0) specs = specs.filter((s) => argv[onlyIdx + 1].split(',').includes(s.id));
  const stageIdx = argv.indexOf('--stage');
  if (stageIdx >= 0) { const stage = argv[stageIdx + 1]; specs = specs.filter((s) => stage === 'kits' ? s.kind === 'tiles-pro' : stage === 'tilesets' ? s.kind === 'tileset' : stage === 'objects' ? s.kind === 'object-1dir' || s.kind === 'map-object' : false); }
  for (const spec of specs) await submitSpec(spec);
  await pollAll(specs.filter((s) => !manifest.assets[s.id]));
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = Number.isFinite(manifest.balance.startingGenerations) && Number.isFinite(manifest.balance.lastSeenGenerations) ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString();
  save();
  console.log(`Done. assets ${Object.keys(manifest.assets).length}; balance ${manifest.balance.lastSeenGenerations}; spent ${manifest.balance.spent}`);
}
main().catch((error) => { console.error(error?.stack || error); try { save(); } catch {} process.exit(1); });
