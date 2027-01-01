#!/usr/bin/env node
// Regenerate terrain props + boulder/spore pod as 2:1 isometric 3/4-view sprites.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'iso', 'props', 'manifest.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const STYLE = '2:1 isometric 3/4 angled view, camera pitched 30 degrees, soft key light from upper-left, crisp single-color dark outline, rich pixel-art shading, clean readable shape, transparent background, ground footprint at bottom center, no text.';
const SPECS = {
  'map-detail/props/rock-outcrop.png': { title: 'Slate rock outcrop', detail: 'cluster of jagged dark blue-grey slate boulders with rust-orange mineral seams, pale ash and small rubble at the base' },
  'map-detail/props/basalt-spires.png': { title: 'Volcanic basalt spires', detail: 'cluster of black basalt columns with glowing orange ember cracks and glowing heat at the base' },
  'map-detail/props/dead-tree.png': { title: 'Scorched dead alien tree', detail: 'twisted charcoal dead tree with bare rust-orange branches and exposed tangled roots' },
  'map-detail/props/fern-clump.png': { title: 'Alien fern clump', detail: 'dense clump of teal and lime-green alien fern fronds with glowing tips' },
  'map-detail/props/vanguard-banner.png': { title: 'Vanguard banner', detail: 'tattered ivory military banner with orange emblem on a battered steel pole, anchored in a small rock base' },
  'map-detail/props/barricade.png': { title: 'Forward barricade', detail: 'portable riveted steel barricade with stacked crates, stretched dark tarp cover and hazard-orange trim' },
  'map-detail/props/rubble-pile.png': { title: 'Rubble pile', detail: 'broken concrete slabs, bent pipes, rusted steel debris, gravel and small glowing embers' },
  'map-detail/props/bone-totem.png': { title: 'Brood bone totem', detail: 'ancient alien totem of dark horn, chitin and crimson sinew with a small glowing lime core' },
  'art/boulder.png': { title: 'Isometric boulder', detail: 'single chunky faceted dark slate boulder with magenta-lime moss patches and a few loose pebbles, readable rock mass' },
  'art/spore-pod.png': { title: 'Isometric spore pod', detail: 'cluster of bulbous glowing lime-green alien spore sacs on a dark purple organic base with a few orange flecks' },
};
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE isometric props', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/create-image-pixen', assets: {} }; }
manifest.assets ??= {}; const save = () => writeJson(META, manifest);
async function main() {
  getApiKey();
  const onlyArg = process.argv.indexOf('--only');
  const only = onlyArg >= 0 ? new Set(process.argv[onlyArg + 1].split(',')) : null;
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= { startingGenerations: before.subscription?.generations ?? null };
  let n = 0;
  for (const [rel, spec] of Object.entries(SPECS)) {
    if (only && !only.has(rel)) continue;
    if (manifest.assets[rel]?.status === 'completed') { console.log('skip', rel); continue; }
    const abs = path.join(PIX, rel), buf = fs.readFileSync(abs), width = buf.readUInt32BE(16), height = buf.readUInt32BE(20);
    const prompt = `Pixel-art game environment asset for ORBITAL PURGE. ${spec.title}: ${spec.detail}. ${STYLE}`;
    console.log('generate', rel, width + 'x' + height);
    const res = await pixellab('POST', '/create-image-pixen', { body: { description: prompt, image_size: { width, height }, view: 'low top-down', no_background: true, outline: 'single color outline', detail: 'highly detailed', seed: 97500 + Object.keys(manifest.assets).length } });
    const img = decodeBase64Image(res.image), iw = img.readUInt32BE(16), ih = img.readUInt32BE(20);
    if (iw !== width || ih !== height) throw new Error(`${rel}: output ${iw}x${ih} != ${width}x${height}`);
    const outRel = `iso/props/results/${rel}`; fs.mkdirSync(path.dirname(path.join(PIX, outRel)), { recursive: true }); fs.writeFileSync(path.join(PIX, outRel), img);
    manifest.assets[rel] = { status: 'completed', title: spec.title, originalFile: rel, result: outRel, width, height, prompt, bytes: img.length, sha256: sha(img), usageGenerations: res.usage?.generations ?? null, generatedAt: new Date().toISOString() };
    save(); n++; console.log('  ok', rel);
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8));
  manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done', n, 'generated; balance', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
