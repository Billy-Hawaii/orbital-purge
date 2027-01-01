#!/usr/bin/env node
// Regenerate the 13 map structure sprites as 2:1 isometric 3/4-view assets.
// Same filenames and canvas dimensions; generated previews stay under iso/structures/results
// until promoted over the original maps/structure-*.png paths.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'iso', 'structures', 'manifest.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const STYLE = '2:1 isometric 3/4 angled view, camera pitched 30 degrees, consistent soft key light from upper-left, crisp single-color dark outline, rich pixel-art shading, clean readable block shapes, transparent background, ground footprint at bottom center, building rises upward with no tilt, no text.';
const SPECS = {
  'structure-mineworks': { title: 'Bleeding Seam mining gantry', detail: 'mining crusher shed with rusty blue-grey corrugated roof, small derrick tower, conveyor and pipes, orange hazard ladder and cyan lamp' },
  'structure-pump': { title: 'Bleeding Seam pump station', detail: 'two round steel tanks and pumps with copper pipes, cyan gauge lights, rusted framing, hazard-orange trim' },
  'structure-bunker': { title: 'Bleeding Seam bunker', detail: 'low riveted concrete-and-steel bunker with vent slit, beacon lamp, pipes and sandbags' },
  'structure-foundry-hall': { title: 'Bellworks foundry hall', detail: 'large long iron-roofed foundry with sawtooth vents, glowing orange furnace openings, brick chimneys and brass pipes' },
  'structure-boiler': { title: 'Bellworks boiler house', detail: 'wide boiler house with three rounded tanks and chimneys, glowing orange vents, hazard stripes and pipework' },
  'structure-annex': { title: 'Bellworks annex hangar', detail: 'medium dark steel warehouse with rolled door, slatted vents, pipes, rust and warm lamps' },
  'structure-gatehouse': { title: 'Bellworks gatehouse', detail: 'twin rounded roof sections joined by steel gantry, hazard-orange stripes, vent fans and guard lamps' },
  'structure-cargo': { title: 'Bellworks cargo cover', detail: 'stacked reinforced crates and dark tarp on steel frames with hazard-orange bands' },
  'structure-crown-core': { title: 'Crown Rootworks Brood core', detail: 'colossal purple-black chitin root temple with jagged crown arches, glowing lime-green heart, crimson roots and ember cracks' },
  'structure-root-bastion': { title: 'Crown Rootworks root bastion', detail: 'armored purple-black chitin root-wall bunker with lime-green nodes, crimson root ridges and bone spurs' },
  'structure-root-wall': { title: 'Crown Rootworks root wall', detail: 'horizontal modular rampart segment of woven purple-black roots and chitin ribs with small glowing lime nodes and bone spurs' },
  'structure-cistern': { title: 'Caldera Cistern condenser station', detail: 'dark teal volcanic cistern tank with copper pipes, rusted vents glowing orange, catwalk grating and cyan lamp' },
  'structure-survey': { title: 'Caldera survey post', detail: 'small dark metal survey relay platform with shack, antenna mast, cables, crates, cyan beacon and hazard-orange trim' },
};
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE isometric structure sprites', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/create-image-pixen', assets: {} }; }
manifest.assets ??= {};
const save = () => writeJson(META, manifest);
async function main() {
  getApiKey();
  const onlyArg = process.argv.indexOf('--only');
  const only = onlyArg >= 0 ? new Set(process.argv[onlyArg + 1].split(',')) : null;
  const mapMeta = JSON.parse(fs.readFileSync(path.join(PIX, 'maps', 'manifest.json'), 'utf8'));
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= { startingGenerations: before.subscription?.generations ?? null };
  let n = 0;
  for (const [id, spec] of Object.entries(SPECS)) {
    if (only && !only.has(id)) continue;
    if (manifest.assets[id]?.status === 'completed') { console.log('skip', id); continue; }
    const meta = mapMeta.assets[id]; const file = meta?.output || meta?.files?.[0]?.file;
    if (!file) throw new Error('no map structure file for ' + id);
    const buf = fs.readFileSync(path.join(PIX, file)); const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20);
    const prompt = `Pixel-art game-building asset for ORBITAL PURGE. ${spec.title}: ${spec.detail}. ${STYLE}`;
    console.log('generate', id, width + 'x' + height);
    const res = await pixellab('POST', '/create-image-pixen', { body: { description: prompt, image_size: { width, height }, view: 'low top-down', no_background: true, outline: 'single color outline', detail: 'highly detailed', seed: 97200 + Object.keys(manifest.assets).length } });
    const img = decodeBase64Image(res.image); const iw = img.readUInt32BE(16), ih = img.readUInt32BE(20);
    if (iw !== width || ih !== height) throw new Error(`${id}: output ${iw}x${ih} != ${width}x${height}`);
    const rel = `iso/structures/results/${id.replace('structure-', '')}.png`;
    fs.mkdirSync(path.dirname(path.join(PIX, rel)), { recursive: true }); fs.writeFileSync(path.join(PIX, rel), img);
    manifest.assets[id] = { status: 'completed', title: spec.title, originalFile: file, result: rel, width, height, prompt, bytes: img.length, sha256: sha(img), usageGenerations: res.usage?.generations ?? null, generatedAt: new Date().toISOString() };
    save(); n++; console.log('  ok', rel, img.length);
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = manifest.balance.startingGenerations != null && manifest.balance.lastSeenGenerations != null ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done', n, 'generated; balance', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
