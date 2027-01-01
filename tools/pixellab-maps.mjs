#!/usr/bin/env node
// ORBITAL PURGE — mission map art pass.
// Generates top-down terrain tiles, route/bridge textures and top-down building sprites.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, decodeBase64Image, getApiKey } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX_ROOT = path.join(ROOT, 'assets', 'pixellab');
const DIR = path.join(PIX_ROOT, 'maps');
const META_FILE = path.join(DIR, 'manifest.json');
const RUNTIME_FILE = path.join(ROOT, 'src', 'map-assets.js');
const TERRAIN = { detail: 'highly detailed', view: 'high top-down', no_background: false };
const BUILDING = { detail: 'highly detailed', view: 'high top-down', no_background: true };
const SPECS = [
  { id: 'terrain-seam', key: 'mapTerrainSeam', title: 'Bleeding Seam mining-canyon terrain tile', w: 128, h: 128, seed: 98101, ...TERRAIN,
    description: 'Top-down seamless pixel-art terrain tile for a dark mining canyon: charcoal basalt gravel, broad slate flagstones, fine cracks, thin rust-orange mineral seams, pale ash dust, small riveted metal grates. Muted violet and teal shadows, readable on a large battlefield. No walls, no props, no text, no characters.' },
  { id: 'terrain-foundry', key: 'mapTerrainFoundry', title: 'Bellworks foundry-yard terrain tile', w: 128, h: 128, seed: 98102, ...TERRAIN,
    description: 'Top-down seamless pixel-art terrain tile for a dark foundry courtyard: heavy riveted iron floor plates, dark bronze steel, oil stains, worn amber hazard stripes, bolt heads, subtle orange heat glow in the seams. Rich but not noisy; no buildings, no text, no characters.' },
  { id: 'terrain-caldera', key: 'mapTerrainCaldera', title: 'Caldera Cistern bank terrain tile', w: 128, h: 128, seed: 98103, ...TERRAIN,
    description: 'Top-down seamless pixel-art terrain tile for a volcanic caldera bank: scorched dark basalt, ash drifts, thin glowing orange ember cracks, charred crust, sparse pale sulfur dust. No river, no props, no text, no characters.' },
  { id: 'terrain-root', key: 'mapTerrainRoot', title: 'Crown Rootworks infested stone terrain tile', w: 128, h: 128, seed: 98104, ...TERRAIN,
    description: 'Top-down seamless pixel-art terrain tile for a brood-infested highland fortress: dark violet-black compacted stone with woven crimson-purple root fibers, pale lichen veins, cracked tiles, subtle warm rim light. Menacing and readable; no objects, no text, no characters.' },
  { id: 'route-road', key: 'mapRouteRoad', title: 'Worn industrial service-road route tile', w: 128, h: 128, seed: 98105, ...TERRAIN,
    description: 'Top-down seamless pixel-art terrain tile of a worn industrial service road: dark grated steel plates and cracked paving, faded amber hazard chevrons, bolts, dust and rust, subtle worn lane stripes. No vehicles, no text, no characters.' },
  { id: 'terrain-lava', key: 'mapTerrainLava', title: 'Caldera lava channel terrain tile', w: 128, h: 128, seed: 98106, ...TERRAIN,
    description: 'Top-down seamless pixel-art lava-flow terrain tile: molten red-orange lava with yellow hot veins, thick black basalt crust islands, glowing cracks and small bright embers, flowing diagonally. No banks, no props, no text, no characters.' },
  { id: 'route-bridge', key: 'mapRouteBridge', title: 'Top-down iron and timber bridge deck', w: 256, h: 96, seed: 98107, ...TERRAIN,
    description: 'Top-down pixel-art horizontal bridge deck filling the whole image: heavy riveted iron rails and dark timber planks, steel cross-braces, bolts, a hazard-orange centre stripe, scuffed worn deck. Orthographic high top-down view, no water, no landscape, no text, no characters.' },
  { id: 'structure-mineworks', key: 'mapStructureMineworks', title: 'Top-down mining gantry / crusher building', w: 256, h: 160, seed: 98111, ...BUILDING,
    description: 'Top-down pixel-art mining gantry and crusher shed: rusty corrugated dark-steel roof, heavy horizontal conveyor, chunky pipes, small derrick tower, orange hazard markings, bolts, grime and a faint cyan lamp. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-pump', key: 'mapStructurePump', title: 'Top-down pump / valve station', w: 256, h: 160, seed: 98112, ...BUILDING,
    description: 'Top-down pixel-art pump station: two round metal storage tanks, thick copper pipes, valve wheels, cyan gauge lights, rusted steel housing, hazard-orange trim. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-bunker', key: 'mapStructureBunker', title: 'Top-down mining bunker', w: 192, h: 128, seed: 98113, ...BUILDING,
    description: 'Top-down pixel-art low mining bunker: thick riveted dark steel roof, concrete rim, narrow vent slits, dusty rust patches, amber warning lights and small pipes. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-foundry-hall', key: 'mapStructureFoundryHall', title: 'Top-down large foundry hall', w: 256, h: 192, seed: 98114, ...BUILDING,
    description: 'Top-down pixel-art large foundry hall: long dark iron roof with sawtooth ventilation ridges, giant furnace vents glowing orange at the edges, brick chimneys, riveted steel gutters, brass pipes and worn hazard stripes. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-boiler', key: 'mapStructureBoiler', title: 'Top-down wide boiler house', w: 256, h: 128, seed: 98115, ...BUILDING,
    description: 'Top-down pixel-art wide boiler house: three massive rounded boiler tanks in a row, three short chimney stacks, thick orange pipes, glowing furnace grates, dark steel roof and rivets. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-annex', key: 'mapStructureAnnex', title: 'Top-down foundry annex / hangar', w: 256, h: 172, seed: 98116, ...BUILDING,
    description: 'Top-down pixel-art foundry annex and hangar: medium dark steel warehouse roof, rolled access door, slatted vents, rooftop pipes, rust and oil stains, warm orange lamps. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-gatehouse', key: 'mapStructureGatehouse', title: 'Top-down foundry gatehouse', w: 320, h: 168, seed: 98117, ...BUILDING,
    description: 'Top-down pixel-art foundry checkpoint gatehouse: twin rounded roof sections joined by a steel gantry, hazard-orange stripes, ventilation fans, a pair of guard lamps, thick bolts and pipes. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-cargo', key: 'mapStructureCargoCover', title: 'Top-down cargo cover / crate stack', w: 96, h: 96, seed: 98118, ...BUILDING,
    description: 'Top-down pixel-art cargo cover: stacked reinforced crates and a stretched dark tarp over steel frames, hazard-orange bands, metal corners, bolts and worn paint. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-crown-core', key: 'mapStructureCrownCore', title: 'Top-down Brood Crown root temple core', w: 192, h: 216, seed: 98119, ...BUILDING,
    description: 'Top-down pixel-art colossal Brood Crown root temple core: twisted purple-black chitin arches forming a broken crown around a glowing lime-green heart, thick crimson roots, dark basalt plating, orange ember seams, small spore bulbs. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-root-bastion', key: 'mapStructureRootBastion', title: 'Top-down Brood root bastion', w: 192, h: 128, seed: 98120, ...BUILDING,
    description: 'Top-down pixel-art Brood root bastion: thick armored purple-black chitin wall segment with twisted root ridges, glowing lime-green nodes, orange ember cracks and bony spikes. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-root-wall', key: 'mapStructureRootWall', title: 'Top-down modular Brood root rampart', w: 256, h: 128, seed: 98121, ...BUILDING,
    description: 'Top-down pixel-art modular Brood root rampart segment: interwoven dark purple-black roots and chitin ribs forming a thick wall, small lime-green glowing nodes, orange ember seams and bone spurs. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-cistern', key: 'mapStructureCistern', title: 'Top-down caldera cistern / condenser facility', w: 256, h: 160, seed: 98122, ...BUILDING,
    description: 'Top-down pixel-art volcanic cistern facility: dark teal industrial condensation tank, heavy pipes, rusted vents glowing orange, metal catwalk grates, valves, small cyan lamp. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
  { id: 'structure-survey', key: 'mapStructureSurvey', title: 'Top-down survey outpost platform', w: 224, h: 128, seed: 98123, ...BUILDING,
    description: 'Top-down pixel-art survey outpost platform: small dark metal relay shack and antenna mast, taut cables, a few equipment crates, cyan beacon light and orange hazard trim. Chunky bold silhouette, thick dark outline, transparent background, no text, no people.' },
].map((s) => ({ ...s, request: { description: s.description, image_size: { width: s.w, height: s.h }, detail: s.detail, view: s.view, no_background: Boolean(s.no_background && s.w * s.h <= 65536), seed: s.seed } }));

function loadManifest() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); } catch {
    return { name: 'ORBITAL PURGE mission map art pass', startedAt: new Date().toISOString(), spec: 'orbital-purge/tools/pixellab-maps.mjs', balance: { previousBalance: null, startingGenerations: null, lastSeenGenerations: null, spent: null }, assets: {}, files: [] };
  }
}
const manifest = loadManifest();
manifest.assets ??= {};
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const pngSize = (buf) => buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : {};
const writeJson = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
function rebuildFiles() { manifest.files = []; for (const a of Object.values(manifest.assets)) for (const f of a.files ?? []) manifest.files.push(f); }
function saveManifest() { manifest.updatedAt = new Date().toISOString(); writeJson(META_FILE, manifest); }
function writeRuntime() {
  const art = {};
  for (const s of SPECS) if (manifest.assets[s.id]?.status === 'completed') art[s.key] = manifest.assets[s.id].output;
  fs.writeFileSync(RUNTIME_FILE, ['// GENERATED by tools/pixellab-maps.mjs — do not hand-edit.', 'export const MAP_ART = ' + JSON.stringify(art, null, 2) + ';', ''].join('\n'));
  return Object.keys(art).length;
}
function arg(name) { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; }
const only = arg('--only') ? new Set(arg('--only').split(',')) : null;
const force = process.argv.includes('--force');
async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance.startingGenerations ??= before.subscription?.generations ?? null;
  console.log('map art balance before', before.subscription?.generations);
  for (const spec of SPECS) {
    if (only && !only.has(spec.id)) continue;
    if (!force && manifest.assets[spec.id]?.status === 'completed' && fs.existsSync(path.join(PIX_ROOT, manifest.assets[spec.id].output))) { console.log('skip', spec.id); continue; }
    console.log('pixen start', spec.id, spec.w + 'x' + spec.h);
    const res = await pixellab('POST', '/create-image-pixen', { body: spec.request });
    const buf = decodeBase64Image(res.image);
    const out = path.join(PIX_ROOT, 'maps', spec.id + '.png');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    manifest.assets[spec.id] = { title: spec.title, kind: 'pixen', status: 'completed', output: 'maps/' + spec.id + '.png', files: [{ file: 'maps/' + spec.id + '.png', bytes: buf.length, sha256: sha(buf), ...pngSize(buf) }], usageGenerations: res.usage?.generations ?? null, generatedAt: new Date().toISOString(), seed: spec.seed, prompt: spec.description };
    rebuildFiles(); saveManifest();
    console.log('pixen done', spec.id, pngSize(buf));
  }
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const after = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = after.subscription?.generations ?? null;
  manifest.balance.spent = Number.isFinite(manifest.balance.startingGenerations) && Number.isFinite(manifest.balance.lastSeenGenerations) ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString();
  rebuildFiles(); saveManifest();
  console.log(`Done. runtime map art ${writeRuntime()}; balance ${manifest.balance.lastSeenGenerations}; pass spent ${manifest.balance.spent}`);
}
main().catch((error) => { console.error(error?.stack || error); try { saveManifest(); } catch {} process.exit(1); });
