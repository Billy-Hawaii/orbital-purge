#!/usr/bin/env node
// ORBITAL PURGE — Armory expansion art pass (Batch I + II weapon icons, five armor icons).
// Run from repo root with PIXELLAB_API_KEY in the environment:
//   node orbital-purge/tools/pixellab-armory-expansion.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, decodeBase64Image, getApiKey } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX_ROOT = path.join(ROOT, 'assets', 'pixellab');
const DIR = path.join(PIX_ROOT, 'armory-expansion');
const META_FILE = path.join(DIR, 'manifest.json');
const SPECS = [
  { id: 'weapon-pyre', title: 'C-12 Pyre Carbine icon', output: 'armory-expansion/art/weapon-pyre.png', seed: 97001,
    description: 'Side-view pixel art weapon icon of the C-12 Pyre Carbine, a compact automatic incendiary carbine: short brutalist dark-gunmetal barrel, glowing hot orange heat-sink vents, ash-grey receiver with hazard-orange stripe and olive grip. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no hands, no text, no scenery.' },
  { id: 'weapon-splitfang', title: 'R-5 Splitfang icon', output: 'armory-expansion/art/weapon-splitfang.png', seed: 97002,
    description: 'Side-view pixel art weapon icon of the R-5 Splitfang, a long piercing rail-marksman rifle: twin-pronged dark steel muzzle, teal energy coil along the barrel, bone-white skeletal stock, thin brass scope and orange hazard stripe. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no hands, no text, no scenery.' },
  { id: 'weapon-riptide', title: 'T-8 Riptide icon', output: 'armory-expansion/art/weapon-riptide.png', seed: 97003,
    description: 'Side-view pixel art weapon icon of the T-8 Riptide, a stubby high-rate submachine gun: short dark navy receiver with cyan vent slits, boxy grey magazine, compact barrel, orange grip and tiny lime indicator light. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no hands, no text, no scenery.' },
  { id: 'weapon-warden', title: 'X-9 Gravewarden icon', output: 'armory-expansion/art/weapon-warden.png', seed: 97004,
    description: 'Side-view pixel art weapon icon of the X-9 Gravewarden, a bulky shoulder-fired grenade launcher: wide brass barrel with dark muzzle, large drum cylinder, heavy gunmetal receiver, bone-white frame and broad orange hazard band. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no hands, no text, no scenery.' },
  { id: 'armor-vanguard', title: 'Vanguard Issue armor icon', output: 'armory-expansion/art/armor-vanguard.png', seed: 97011,
    description: 'Full-body side-view pixel art armor icon, a medium Vanguard trooper suit with ivory ceramic plates, charcoal under-suit, orange shoulder pads and a narrow orange helmet visor, compact boots and belt pouches. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no person, no text, no scenery.' },
  { id: 'armor-runner', title: 'Sable Runner armor icon', output: 'armory-expansion/art/armor-runner.png', seed: 97012,
    description: 'Full-body side-view pixel art armor icon, a light recon armor suit with slim olive-grey plates, pale khaki bodysuit, yellow-orange visor and feather-light dark boots, small running fins on the back. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no person, no text, no scenery.' },
  { id: 'armor-bulwark', title: 'Iron Bulwark armor icon', output: 'armory-expansion/art/armor-bulwark.png', seed: 97013,
    description: 'Full-body side-view pixel art armor icon, a heavy siege armor suit with huge layered dark steel chest and shoulder plates, warm orange trim, thick greaves and a bulky rounded helmet with narrow visor. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no person, no text, no scenery.' },
  { id: 'armor-cinder-veil', title: 'Cinder Veil armor icon', output: 'armory-expansion/art/armor-cinder-veil.png', seed: 97014,
    description: 'Full-body side-view pixel art armor icon, a light ashwalker suit with a tattered charcoal hood and short split cloak, soot-grey light plates, ember-orange visor and orange ember fringe on the sleeves, narrow quick boots. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no person, no text, no scenery.' },
  { id: 'armor-quarry-warden', title: 'Quarry Warden armor icon', output: 'armory-expansion/art/armor-quarry-warden.png', seed: 97015,
    description: 'Full-body side-view pixel art armor icon, a heavy mining-harness armor suit with rust-brown and bone-white plating, riveted shoulder guards, a glowing teal core on the chest, thick work boots and a lamp helmet with orange visor. Chunky bold silhouette, thick dark outline, flat shading, transparent background, centered, no person, no text, no scenery.' },
].map((s) => ({ ...s, request: { description: s.description, image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: s.seed } }));

function loadManifest() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); } catch {
    return {
      name: 'ORBITAL PURGE Armory expansion art pass (Batch I + II)', startedAt: new Date().toISOString(),
      spec: 'orbital-purge/tools/pixellab-armory-expansion.mjs',
      balance: { previousBalance: null, startingGenerations: null, lastSeenGenerations: null, spent: null },
      assets: {}, files: [],
    };
  }
}
const manifest = loadManifest();
manifest.assets ??= {};
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const pngSize = (buf) => buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : {};
const writeJson = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
function rebuildFiles() { manifest.files = []; for (const a of Object.values(manifest.assets)) for (const f of a.files ?? []) manifest.files.push(f); }
function saveManifest() { manifest.updatedAt = new Date().toISOString(); writeJson(META_FILE, manifest); }

async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance.startingGenerations ??= before.subscription?.generations ?? null;
  console.log('armory expansion art balance before', before.subscription?.generations);
  for (const spec of SPECS) {
    if (manifest.assets[spec.id]?.status === 'completed' && fs.existsSync(path.join(PIX_ROOT, spec.output)) && !process.argv.includes('--force')) { console.log('skip', spec.id); continue; }
    console.log('pixen start', spec.id);
    const res = await pixellab('POST', '/create-image-pixen', { body: spec.request });
    const buf = decodeBase64Image(res.image);
    const out = path.join(PIX_ROOT, spec.output);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    manifest.assets[spec.id] = {
      title: spec.title, kind: 'pixen', status: 'completed', output: spec.output,
      files: [{ file: spec.output, bytes: buf.length, sha256: sha(buf), ...pngSize(buf) }],
      usageGenerations: 1, generatedAt: new Date().toISOString(), seed: spec.seed, prompt: spec.request.description,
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
  console.log(`Done. balance ${manifest.balance.lastSeenGenerations}; pass spent ${manifest.balance.spent}`);
}
main().catch((error) => { console.error(error?.stack || error); try { saveManifest(); } catch {} process.exit(1); });
