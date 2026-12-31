#!/usr/bin/env node
// ORBITAL PURGE — ExpA art pass (biome tiles, biome props, hazard props, POI sprites, Armory icons).
// Run from repo root with PIXELLAB_API_KEY in the environment:
//   node orbital-purge/tools/pixellab-expansion.mjs [--only id,id] [--force]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, decodeBase64Image, getApiKey } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX_ROOT = path.join(ROOT, 'assets', 'pixellab');
const DIR = path.join(PIX_ROOT, 'expansion');
const META_FILE = path.join(DIR, 'manifest.json');
const RUNTIME_FILE = path.join(ROOT, 'src', 'expansion-assets.js');

const propBase = 'Top-down pixel art game prop, chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no text, no characters, no scenery.';
const iconBase = 'Bold pixel art game menu icon, chunky silhouette, thick dark outline, flat shading, transparent background, centered, no text.';
const SPECS = [
  // Six full-bleed biome ground swatches (64 × 64) used as subtle tiled ground overlays.
  { id: 'ground-canyon', key: 'groundCanyon', title: 'Basalt Canyon ground tile', output: 'expansion/tiles/ground-canyon.png', request: { description: 'Seamless tileable top-down pixel art terrain swatch, full-bleed 64x64, dark slate-purple and cold teal basalt stone with sparse mossy green cracks and faint violet mineral veins, low contrast, no objects, no characters, no text, no border, flat shading.', image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', seed: 68001 } },
  { id: 'ground-ash', key: 'groundAsh', title: 'Ash Verge ground tile', output: 'expansion/tiles/ground-ash.png', request: { description: 'Seamless tileable top-down pixel art terrain swatch, full-bleed 64x64, warm rust-umber ash flats with charcoal soot patches and thin orange ember cracks, low contrast, no objects, no characters, no text, no border, flat shading.', image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', seed: 68002 } },
  { id: 'ground-volcanic', key: 'groundVolcanic', title: 'Basalt Caldera ground tile', output: 'expansion/tiles/ground-volcanic.png', request: { description: 'Seamless tileable top-down pixel art terrain swatch, full-bleed 64x64, dark scorched obsidian and deep red-brown basalt with glowing orange magma seams, low contrast, no objects, no characters, no text, no border, flat shading.', image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', seed: 68003 } },
  { id: 'ground-highlands', key: 'groundHighlands', title: 'Stonewatch Highlands ground tile', output: 'expansion/tiles/ground-highlands.png', request: { description: 'Seamless tileable top-down pixel art terrain swatch, full-bleed 64x64, pale grey-tan weathered mountain stone with muted moss and dusty cracks, low contrast, no objects, no characters, no text, no border, flat shading.', image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', seed: 68004 } },
  { id: 'ground-tundra', key: 'groundTundra', title: 'Cobalt Frost ground tile', output: 'expansion/tiles/ground-tundra.png', request: { description: 'Seamless tileable top-down pixel art terrain swatch, full-bleed 64x64, dark cobalt-blue frozen ground with pale cyan frost veins and scattered snow grains, low contrast, no objects, no characters, no text, no border, flat shading.', image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', seed: 68005 } },
  { id: 'ground-jungle', key: 'groundJungle', title: 'Verdant Mire ground tile', output: 'expansion/tiles/ground-jungle.png', request: { description: 'Seamless tileable top-down pixel art terrain swatch, full-bleed 64x64, deep matte moss-green and dark fern-brown earth with round spore spots and muddy teal puddles, low contrast, no objects, no characters, no text, no border, flat shading.', image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', seed: 68006 } },

  // Biome-specific props that replace the generic spore-pod decor look.
  { id: 'prop-canyon-cairn', key: 'propCanyon', title: 'Canyon basalt cairn', output: 'expansion/props/canyon-cairn.png', request: { description: `${propBase} A small stack of slate-purple basalt shards with teal moss growing in the cracks and a faint violet mineral glint.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68101 } },
  { id: 'prop-ash-reef', key: 'propAsh', title: 'Ash Verge cinder reef', output: 'expansion/props/ash-reef.png', request: { description: `${propBase} A jagged rust-orange cinder outcrop with charcoal crust, one glowing ember crack, and a small buried metal scrap plate.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68102 } },
  { id: 'prop-volcanic', key: 'propVolcanic', title: 'Caldera magma crystal', output: 'expansion/props/volcanic-crystal.png', request: { description: `${propBase} A cluster of black obsidian shards with bright molten-orange cores and glowing ember flecks around the base.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68103 } },
  { id: 'prop-highlands', key: 'propHighlands', title: 'Highlands standing stone', output: 'expansion/props/highlands-stone.png', request: { description: `${propBase} A weathered pale-grey standing stone with chipped corners, lichen patches and a shallow orange survey scratch.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68104 } },
  { id: 'prop-tundra', key: 'propTundra', title: 'Tundra frost spire', output: 'expansion/props/tundra-spire.png', request: { description: `${propBase} A low cluster of pale blue crystal ice blades with white snow caps and deep navy shadows.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68105 } },
  { id: 'prop-jungle', key: 'propJungle', title: 'Verdant Mire brood fern', output: 'expansion/props/jungle-fern.png', request: { description: `${propBase} A fat tropical fern rosette with glossy green fronds and a cluster of two small lime-green spore bulbs at its center.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68106 } },

  // Dedicated hazard props, drawn over the procedural warning rings.
  { id: 'hazard-geyser', key: 'hazardGeyser', title: 'Thermal Vent prop', output: 'expansion/hazards/thermal-vent.png', request: { description: `${propBase} A circular top-down thermal geyser vent: cracked charcoal-orange rock basin with a bright molten-orange center, small rising sparks and thick orange rim, no ring frame outside the vent.`, image_size: { width: 96, height: 96 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68201 } },
  { id: 'hazard-cryo', key: 'hazardCryo', title: 'Cryo Seam prop', output: 'expansion/hazards/cryo-seam.png', request: { description: `${propBase} A circular top-down cryo hazard: a frozen dark-blue ground seam with bright cyan ice shards and white frost cracks, no ring frame outside the hazard.`, image_size: { width: 96, height: 96 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68202 } },
  { id: 'hazard-spores', key: 'hazardSpores', title: 'Toxic Spore Bank prop', output: 'expansion/hazards/spore-bank.png', request: { description: `${propBase} A circular top-down toxic spore bank: a cluster of three lime-green bulbous spore sacs on dark fern leaves with pale green haze dots, no ring frame outside the cluster.`, image_size: { width: 96, height: 96 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68203 } },

  // Dedicated POI sprites.
  { id: 'poi-survey', key: 'poiSurvey', title: 'Survey Relay sprite', output: 'expansion/pois/survey-relay.png', request: { description: `${propBase} A compact top-down field survey relay: tripod mast with a bright cyan signal lamp, small dark base plate, white-cyan accent stripes.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68301 } },
  { id: 'poi-cache', key: 'poiCache', title: 'Field Cache sprite', output: 'expansion/pois/field-cache.png', request: { description: `${propBase} A top-down sealed supply crate with olive-drab plates, hazard-orange corner bands, a bright lime sample vial glowing through a small top window.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68302 } },
  { id: 'poi-clutch', key: 'poiClutch', title: 'Brood Clutch sprite', output: 'expansion/pois/brood-clutch.png', request: { description: `${propBase} A top-down brood clutch: a pulsing cluster of four lime-green egg sacs wrapped in dry brown roots with a handful of yellow spores.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 68303 } },

  // Armory icons for the four attachments and three ship modules.
  { id: 'icon-optic', key: 'iconOptic', title: 'Range Finder icon', output: 'expansion/icons/attachment-optic.png', request: { description: `${iconBase} A compact rifle optic sight with a cyan glass lens and brass adjustment knob, diagonal silhouette.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 68401 } },
  { id: 'icon-brake', key: 'iconBrake', title: 'Muzzle Brake icon', output: 'expansion/icons/attachment-brake.png', request: { description: `${iconBase} A heavy steel muzzle brake compensator with three orange-rimmed side ports, diagonal silhouette.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 68402 } },
  { id: 'icon-match', key: 'iconMatch', title: 'Match Rounds icon', output: 'expansion/icons/attachment-match.png', request: { description: `${iconBase} A single heavy rifle cartridge with a brass casing, copper bullet tip and a small orange match-ring stripe.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 68403 } },
  { id: 'icon-targeting', key: 'iconTargeting', title: 'Targeting Link icon', output: 'expansion/icons/module-targeting.png', request: { description: `${iconBase} A green radar dish and orange reticle crosshair linked by a short cyan data arc.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 68404 } },
  { id: 'icon-supply', key: 'iconSupply', title: 'Supply Rigging icon', output: 'expansion/icons/module-supply.png', request: { description: `${iconBase} A military supply crate hanging from a small orange cargo hook with a lime status lamp.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 68405 } },
  { id: 'icon-plating', key: 'iconPlating', title: 'Reactive Plating icon', output: 'expansion/icons/module-plating.png', request: { description: `${iconBase} A dark steel hex armor plate with a glowing lime energy seam and two rivets.`, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 68406 } },
];

function args() {
  const flags = {};
  for (let i = 2; i < process.argv.length; i++) {
    const a = process.argv[i]; if (!a.startsWith('--')) continue;
    if (i + 1 < process.argv.length && !process.argv[i + 1].startsWith('--')) flags[a.slice(2)] = process.argv[++i];
    else flags[a.slice(2)] = true;
  }
  return flags;
}
const flags = args();
const only = typeof flags.only === 'string' ? new Set(flags.only.split(',')) : null;
const force = Boolean(flags.force);
const selected = SPECS.filter((s) => !only || only.has(s.id));
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const writeJson = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
const pngSize = (buf) => buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : {};
function usageGens(...objs) {
  for (const o of objs) for (const u of [o?.usage, o?.billing_usage]) {
    if (u?.type === 'generations' && typeof u.generations === 'number') return u.generations;
  }
  return null;
}
function loadManifest() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); }
  catch {
    return {
      name: 'ORBITAL PURGE Expansion art pass', startedAt: new Date().toISOString(),
      spec: 'orbital-purge/tools/pixellab-expansion.mjs',
      balance: { previousBalance: null, startingGenerations: null, lastSeenGenerations: null, spent: null },
      assets: {}, files: [],
    };
  }
}
const manifest = loadManifest();
manifest.assets ??= {};
function rebuildFiles() { manifest.files = []; for (const a of Object.values(manifest.assets)) for (const f of a.files ?? []) manifest.files.push(f); }
function saveManifest() { manifest.updatedAt = new Date().toISOString(); writeJson(META_FILE, manifest); }
function writeRuntimeModule() {
  const art = {};
  for (const spec of SPECS) {
    const a = manifest.assets[spec.id];
    if (a?.status === 'completed' && a.output) art[spec.key] = a.output;
  }
  fs.writeFileSync(RUNTIME_FILE, ['// GENERATED by tools/pixellab-expansion.mjs — do not hand-edit.', 'export const EXPANSION_ART = ' + JSON.stringify(art, null, 2) + ';', ''].join('\n'));
  return Object.keys(art).length;
}

async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance.startingGenerations ??= before.subscription?.generations ?? null;
  console.log('expansion art pass balance before', before.subscription?.generations);
  for (const spec of selected) {
    const rec = manifest.assets[spec.id];
    const existingFile = path.join(PIX_ROOT, spec.output);
    if (!force && rec?.status === 'completed' && fs.existsSync(existingFile)) { console.log('skip', spec.id); continue; }
    console.log('pixen start', spec.id);
    const res = await pixellab('POST', '/create-image-pixen', { body: spec.request });
    const buf = decodeBase64Image(res.image);
    const out = path.join(PIX_ROOT, spec.output);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    manifest.assets[spec.id] = {
      title: spec.title, kind: 'pixen', status: 'completed', output: spec.output,
      files: [{ file: spec.output, bytes: buf.length, sha256: sha(buf), ...pngSize(buf) }],
      usageGenerations: usageGens(res) ?? 1, generatedAt: new Date().toISOString(),
      seed: spec.request.seed, prompt: spec.request.description,
    };
    rebuildFiles(); saveManifest();
    console.log('pixen done', spec.id, pngSize(buf));
  }
  await new Promise((r) => setTimeout(r, 1200));
  const after = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = after.subscription?.generations ?? null;
  manifest.balance.spent = Number.isFinite(manifest.balance.startingGenerations) && Number.isFinite(manifest.balance.lastSeenGenerations)
    ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString();
  rebuildFiles(); saveManifest();
  const count = writeRuntimeModule();
  console.log(`Done. runtime expansion art ${count}; balance ${manifest.balance.lastSeenGenerations}; pass spent ${manifest.balance.spent}`);
}
main().catch((error) => { console.error(error?.stack || error); try { saveManifest(); } catch {} process.exit(1); });
