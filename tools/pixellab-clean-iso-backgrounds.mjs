#!/usr/bin/env node
// Use POST /edit-image-pixen to remove baked ground tiles / diorama bases from
// generated iso static sprites and object reference stills (true transparent alpha).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'iso', 'background-cleanup', 'manifest.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const COMMON = 'Remove the entire ground tile, grass strip, moss platform, dirt, surrounding stones, pedestal, diorama base and every other background pixel around this pixel-art sprite. Return ONLY the subject described below, isolated and floating on a 100% transparent background. Do not draw any floor, grass, tile, base, border, halo, shadow or extra object. Preserve the exact original pixel-art design, colors, 3/4 isometric view, proportions and crisp outline; no text.';
const SPECS = {
  props: {
    'iso/props/results/map-detail/props/bone-totem.png': { subject: 'the horned purple-red alien bone totem itself, with its skull, glowing green eye, wrapped cloth and hanging ribbon' },
    'iso/props/results/map-detail/props/rock-outcrop.png': { subject: 'the cluster of blue-grey slate boulders, its rust seams and loose rubble pieces, not the tan floor tile around it' },
    'iso/props/results/map-detail/props/basalt-spires.png': { subject: 'the cluster of dark basalt columns and their molten orange cracks/glow, not the flat lava slab floor' },
    'iso/props/results/map-detail/props/dead-tree.png': { subject: 'the twisted charcoal dead tree with its orange branches and exposed roots, not the grey/brown floor slab' },
    'iso/props/results/map-detail/props/fern-clump.png': { subject: 'the clump of teal and lime-green alien fern leaves, not the grass-covered square tile under it' },
    'iso/props/results/map-detail/props/vanguard-banner.png': { subject: 'the ivory tattered banner with orange emblem on its steel pole and its small anchor rock, not the surrounding moss/grass tile' },
    'iso/props/results/map-detail/props/barricade.png': { subject: 'the fortified Vanguard barricade shelter with dark roof, orange lights, crates and armor panels, not the grass/moss tile base' },
    'iso/props/results/map-detail/props/rubble-pile.png': { subject: 'the heap of broken metal panels, pipes, glass and concrete rubble, not the surrounding green teal ground tile' },
    'iso/props/results/art/boulder.png': { subject: 'the single blue-grey slate boulder with its green-magenta moss patches, not the surrounding bright green moss ground tile and soil' },
    'iso/props/results/art/spore-pod.png': { subject: 'the cluster of lime-green spore balls, not the purple diamond pedestal beneath them' },
  },
  objects: {
    dropPod: { subject: 'the white-and-orange Vanguard drop pod capsule with blue windows and vents, not the dark round landing pad beneath it' },
    dropship: { subject: 'the orange-and-white Vanguard dropship aircraft with wings, rotors and thrusters, not the grey tarmac slab and yellow markings beneath it' },
    hazardCryo: { subject: 'the round icy cyan/blue cryo seam hazard itself, not the dark square stone slab outside the round hazard' },
    hazardSpores: { subject: 'the round dark fungal spore mound with pale egg-like caps and glowing green spores, not the dark square slab beneath the round mound' },
    poiCache: { subject: 'the orange-and-slate field cache supply crate with cyan light ring and glowing green contents, not the pale green-grey floor tiles around it' },
    poiClutch: { subject: 'the cluster of lime-green egg sacs in the dark organic nest with tendrils, not the grey square tile under the nest' },
    spire: { subject: 'the purple-black organic hive spire with lime bulbs and its own root tendrils, not the purple square floor tile, cyan corner crystals or gold trim around the tile' },
    supplyPod: { subject: 'the orange-and-cream Vanguard supply pod container with open lid and green contents, not the pale grey stone tile beneath it' },
  },
  'objects-final': {
    spire: { subject: 'the purple-black organic hive spire with its own curled root tendrils and pale glowing bulbs, NOT the brown/green/gold floor tile fragments, cyan corner crystals or surrounding platform beneath it' },
    hazardGeyser: { subject: 'ONLY the circular volcanic thermal-vent brazier: round dark stone ring with glowing orange lava cracks and embers, with transparent background around the circular rim; NOT the square grey stone slab or floating foundation under the round ring' },
    hazardSpores: { subject: 'ONLY the round dark fungal hazard mound with three pale cream spore caps, green glowing spores and tiny orange particles; NOT the bright green triangular grass patch, grey stone bits or any ground tile beneath the round mound' },
    sentinel: { subject: 'ONLY the Sentinel automatic turret itself: dark gunmetal twin cannon barrels, cyan sensor, orange armored ring and its own tripod feet; NOT the broad grey hexagonal foundation plate or floor slab under the feet' },
    poiSurvey: { subject: 'ONLY the survey relay tower itself: three dark tripod legs supporting the round orange beacon platform and antenna; NOT the brown square ground platform, cyan glowing base strips or floor trim around the legs' },
  },
  structures: {
    'iso/structures/results/boiler.png': { subject: 'the Bellworks boiler house with rounded tanks, chimneys, orange glowing vents and attached pipes, not the dark flat asphalt apron beneath it' },
    'iso/structures/results/bunker.png': { subject: 'the grey concrete-and-steel bunker with vent, roof dome, wooden door and armored trim, not the green lawn, dirt and grassy platform around it' },
    'iso/structures/results/crown-core.png': { subject: 'the towering Crown Brood core: organic purple-black spire with glowing green heart, crimson roots and bone spurs, not the purple rectangular floor tile under the roots' },
    'iso/structures/results/root-bastion.png': { subject: 'the armored purple-root Crown bastion bunker with glowing lime nodes and crimson root ribs, not the bright green moss/grass platform around it' },
    'iso/structures/results/survey.png': { subject: 'the dark metal survey relay station with mast, antennas, orange console and green lights, not the grey rounded foundation platform with orange rim beneath it' },
  },
};
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE baked-background cleanup', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/edit-image-pixen', jobs: {} }; }
manifest.jobs ??= {};
const save = () => writeJson(META, manifest);
function hydrateBone() {
  const key = 'props:iso/props/results/map-detail/props/bone-totem.png';
  if (manifest.jobs[key]?.status === 'completed') return;
  const src = path.join(PROOT_FIX(), '..', '.tmp', 'clean-bone-test.png');
  function PROOT_FIX() { return ROOT; }
  if (!fs.existsSync(src)) return;
  const out = path.join(ROOT, 'assets', 'pixellab', 'iso', 'background-cleanup', 'props', 'bone-totem.png'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.copyFileSync(src, out);
  manifest.jobs[key] = { status: 'completed', kind: 'props', rel: 'iso/props/results/map-detail/props/bone-totem.png', result: 'iso/background-cleanup/props/bone-totem.png', jobId: '1e568dc0-0cff-44e9-87cc-07542e246824', usageGenerations: 1, bytes: fs.statSync(out).size, completedAt: new Date().toISOString(), note: 'hydrated from probe .tmp/clean-bone-test.png' }; save();
}
async function main() {
  getApiKey();
  const onlyArg = process.argv.indexOf('--only'); const only = onlyArg >= 0 ? new Set(process.argv[onlyArg + 1].split(',')) : null;
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= {}; if (manifest.balance.startingGenerations == null) manifest.balance.startingGenerations = before.subscription?.generations ?? null;
  hydrateBone();
  for (const [kind, specs] of Object.entries(SPECS)) {
    if (only && !only.has(kind)) continue;
    for (const [specKey, spec] of Object.entries(specs)) {
      const objectKinds = kind === 'objects' || kind === 'objects-final';
      const rel = kind === 'objects' ? `iso/objects/${specKey}/reference-iso.png` : kind === 'objects-final' ? `iso/objects/${specKey}/frames/idle/00.png` : specKey;
      const key = `${kind}:${specKey}`; let rec = manifest.jobs[key];
      if (rec?.status === 'completed' && fs.existsSync(path.join(PIX, rec.result))) continue;
      const srcAbs = path.join(PIX, rel), buf = fs.readFileSync(srcAbs), width = buf.readUInt32BE(16), height = buf.readUInt32BE(20);
      const description = `${COMMON} The subject to keep is ${spec.subject}.`;
      console.log('clean edit', kind, rel, width + 'x' + height);
      const r = await pixellab('POST', '/edit-image-pixen', { body: { image: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, description, width, height, seed: 99400 + Object.keys(manifest.jobs).length, no_background: true } });
      const j = await waitForJob(r.background_job_id, { timeoutMs: 360000, intervalMs: 5000 });
      const im = decodeBase64Image(j.last_response.image); if (im.readUInt32BE(16) !== width || im.readUInt32BE(20) !== height) throw new Error('dimension change ' + rel);
      const result = `iso/background-cleanup/${kind}/${objectKinds ? specKey : path.basename(rel)}.png`; fs.mkdirSync(path.dirname(path.join(PIX, result)), { recursive: true }); fs.writeFileSync(path.join(PIX, result), im);
      manifest.jobs[key] = { status: 'completed', kind, rel, result, jobId: r.background_job_id, usageGenerations: j.usage?.generations ?? 0, description, bytes: im.length, sha256Before: sha(buf), sha256After: sha(im), completedAt: new Date().toISOString() }; save(); console.log('  ok', result, 'usage', JSON.stringify(j.usage));
    }
  }
  const bal = await pixellab('GET', '/balance'); manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null; manifest.balance.spent = Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)); manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
