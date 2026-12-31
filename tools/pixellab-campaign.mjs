#!/usr/bin/env node
// ORBITAL PURGE — FALLOW CROWN campaign art pass.
// Generates campaign key art, ending art, the Crown root-nest and four mission icons.
// Run from repo root with PIXELLAB_API_KEY in the environment:
//   node orbital-purge/tools/pixellab-campaign.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, decodeBase64Image, getApiKey } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX_ROOT = path.join(ROOT, 'assets', 'pixellab');
const DIR = path.join(PIX_ROOT, 'campaign');
const META_FILE = path.join(DIR, 'manifest.json');
const RUNTIME_FILE = path.join(ROOT, 'src', 'campaign-assets.js');
const SPECS = [
  {
    id: 'key-art', key: 'fallowCrownKeyArt', title: 'FALLOW CROWN campaign key art',
    output: 'campaign/art/fallow-crown-key.png',
    request: {
      description: 'Wide cinematic pixel art campaign illustration, side-on view, 512x288. A lone ivory-and-orange Vanguard trooper in pale armor stands on black volcanic rock in the lower left, seen from behind, looking toward a colossal hill-sized Brood Crown rising from a Cinder Reach caldera: jagged purple-black chitin forming a broken crown, glowing lime-green spore bulbs, a central throat of molten orange thermal vents breathing a towering pale-green spore plume into a dark smoky sky. Drifting ash and embers, dark red basalt, a broken survey relay mast and tiny hazard-orange cables in the foreground. Thick dark outlines, flat shading, limited palette, dramatic composition, no text, no logo, no watermark.',
      image_size: { width: 512, height: 288 }, detail: 'low detail', view: 'side', no_background: false, seed: 69001,
    },
  },
  {
    id: 'ending-art', key: 'fallowCrownEndingArt', title: 'FALLOW CROWN ending epilogue art',
    output: 'campaign/art/fallow-crown-ending.png',
    request: {
      description: 'Wide cinematic pixel art epilogue illustration, side-on view, 512x288. Quiet dawn over a dark volcanic caldera: the colossal Brood Crown lies broken into smoking purple-black arches and scattered dull lime-green bulbs, one thin pale-green spore plume rises into a dim orange ash sky toward a distant cyan relay light on the horizon. A tiny ivory-and-orange Vanguard trooper walks away in the lower left toward a landing ring, a broken survey mast beside the path. Ash on the wind, lonely melancholy, thick dark outlines, flat shading, limited warm palette, no text, no logo, no watermark.',
      image_size: { width: 512, height: 288 }, detail: 'low detail', view: 'side', no_background: false, seed: 69002,
    },
  },
  {
    id: 'crown-root-nest', key: 'crownRootNest', title: 'Crown root-nest battle sprite',
    output: 'campaign/art/crown-root-nest.png',
    request: {
      description: 'Top-down pixel art boss structure prop, a Brood Crown root-nest: thick tangled black-purple roots wrapped around a glowing lime-green organic heart, four hooked dark chitin plates like a broken crown around it, glowing orange molten cracks between the roots, a few lime spore bulbs. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no text, no scenery.',
      image_size: { width: 128, height: 128 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 69003,
    },
  },
  {
    id: 'icon-quiet-seed', key: 'iconQuietSeed', title: 'Quiet Seed mission icon',
    output: 'campaign/icons/quiet-seed.png',
    request: {
      description: 'Bold pixel art mission icon, transparent background, centered, no text: a dark purple-black Brood spire rising out of a black basalt seam, a single pale lime-green seed glowing at its base, a thin orange hazard stripe, ring of cold violet shadow.',
      image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 69011,
    },
  },
  {
    id: 'icon-foundry-choir', key: 'iconFoundryChoir', title: 'The Foundry Choir mission icon',
    output: 'campaign/icons/foundry-choir.png',
    request: {
      description: 'Bold pixel art mission icon, transparent background, centered, no text: a dark industrial foundry bell hanging from a black steel frame, glowing orange molten rim, three small lime-green spore-pulse arcs to its right, scattered sparks.',
      image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 69012,
    },
  },
  {
    id: 'icon-ripe-chimney', key: 'iconRipeChimney', title: 'Ripe Chimney mission icon',
    output: 'campaign/icons/ripe-chimney.png',
    request: {
      description: 'Bold pixel art mission icon, transparent background, centered, no text: a dark volcanic caldera vent with a jagged chimney breathing a curling pale lime-green spore smoke plume, four small orange valve dials around the rim, glowing embers.',
      image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 69013,
    },
  },
  {
    id: 'icon-fallow-crown', key: 'iconFallowCrown', title: 'Fallow Crown mission icon',
    output: 'campaign/icons/fallow-crown.png',
    request: {
      description: 'Bold pixel art mission icon, transparent background, centered, no text: a jagged purple-black Brood crown with four hooked points wrapped around a bright lime-green glowing core, cracked orange lava seams, tiny floating pale-green spores.',
      image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 69014,
    },
  },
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
const selected = SPECS.filter((spec) => !only || only.has(spec.id));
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
      name: 'ORBITAL PURGE FALLOW CROWN campaign art pass', startedAt: new Date().toISOString(),
      spec: 'orbital-purge/tools/pixellab-campaign.mjs',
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
  fs.writeFileSync(RUNTIME_FILE, ['// GENERATED by tools/pixellab-campaign.mjs — do not hand-edit.', 'export const CAMPAIGN_ART = ' + JSON.stringify(art, null, 2) + ';', ''].join('\n'));
  return Object.keys(art).length;
}

async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance.startingGenerations ??= before.subscription?.generations ?? null;
  console.log('campaign art pass balance before', before.subscription?.generations);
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
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const after = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = after.subscription?.generations ?? null;
  manifest.balance.spent = Number.isFinite(manifest.balance.startingGenerations) && Number.isFinite(manifest.balance.lastSeenGenerations)
    ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString();
  rebuildFiles(); saveManifest();
  const count = writeRuntimeModule();
  console.log(`Done. runtime campaign art ${count}; balance ${manifest.balance.lastSeenGenerations}; pass spent ${manifest.balance.spent}`);
}
main().catch((error) => { console.error(error?.stack || error); try { saveManifest(); } catch {} process.exit(1); });
