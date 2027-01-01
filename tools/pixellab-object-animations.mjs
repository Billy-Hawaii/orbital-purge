#!/usr/bin/env node
// Animate interactive world objects and ambient environment sprites with
// POST /animate-with-text-v3. Keeps the original static sprites untouched and
// builds new compact clip atlases under assets/pixellab/objects/<id>/.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'object-animations', 'manifest.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const pngDims = (b) => ({ width: b.readUInt32BE(16), height: b.readUInt32BE(20) });
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const SPECS = [
  { id: 'spire', source: 'art/hive-spire.png', seed: 9701, states: [{ id: 'idle', frames: 8, fps: 7, loop: true, action: 'alien hive spire standing upright, organic purple-black chitin ribs pulsing, lime-green spore glands glowing brighter and dimmer, thin tendrils twitching and tiny spore particles venting upward; seamless ambient idle loop' }] },
  { id: 'dropship', source: 'art/dropship.png', seed: 9702, states: [{ id: 'idle', frames: 8, fps: 10, loop: true, action: 'Vanguard dropship hovering in place, twin engine exhausts flickering orange and cyan, hull gently bobbing, wing lights blinking and heat shimmer trailing down; seamless idle loop' }] },
  { id: 'dropPod', source: 'art/drop-pod.png', seed: 9703, states: [{ id: 'idle', frames: 6, fps: 6, loop: true, action: 'Vanguard drop pod resting upright on the ground, small orange descent thrusters venting smoke and embers, cyan beacon pulsing and hull shuddering slightly; seamless idle loop' }] },
  { id: 'supplyPod', source: 'art/supply-pod.png', seed: 9704, states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'Vanguard supply pod resting on the ground, amber beacon pulsing and rotating, small steam vents hissing and lid lights blinking; seamless idle loop' }] },
  { id: 'sentinel', source: 'combat/art/sentinel-turret.png', seed: 9705, states: [
    { id: 'idle', frames: 8, fps: 8, loop: true, action: 'autonomous Sentinel turret standing in place, twin cannons slowly scanning left and right, cyan light ring pulsing and antenna blinking; seamless idle loop' },
    { id: 'attack', frames: 4, fps: 14, loop: false, action: 'autonomous Sentinel turret firing its twin cannons with a bright cyan muzzle flash, barrels recoiling and settling back to ready; short attack burst' },
  ] },
  { id: 'poiSurvey', source: 'expansion/pois/survey-relay.png', seed: 9706, states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'survey relay beacon dish rotating slowly, cyan signal rings pulsing and small lights blinking; seamless looping idle' }] },
  { id: 'poiCache', source: 'expansion/pois/field-cache.png', seed: 9707, states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'field cache supply container glowing lime green, energy wisps circling, lid lights pulsing; seamless idle loop' }] },
  { id: 'poiClutch', source: 'expansion/pois/brood-clutch.png', seed: 9708, states: [{ id: 'idle', frames: 6, fps: 6, loop: true, action: 'alien brood clutch: green egg sacs pulsing and swelling gently, fleshy orange-brown husk breathing and spore particles venting upward; seamless ambient loop' }] },
  { id: 'hazardGeyser', source: 'expansion/hazards/thermal-vent.png', seed: 9709, states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'alien thermal vent hazard: orange magma vents glowing and burping small heat bubbles, narrow heat shimmer rising; seamless ambient loop' }] },
  { id: 'hazardCryo', source: 'expansion/hazards/cryo-seam.png', seed: 9710, states: [{ id: 'idle', frames: 6, fps: 6, loop: true, action: 'cryo seam hazard: pale cyan frost crystals growing, melting and glowing in a slow shimmering pulse; seamless ambient loop' }] },
  { id: 'hazardSpores', source: 'expansion/hazards/spore-bank.png', seed: 9711, states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'spore bank hazard: dark green fungal pods pulsing and releasing tiny bright green spore puffs upward; seamless ambient loop' }] },
];
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE interactive-object / ambient animation clips', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/animate-with-text-v3', startedAt: new Date().toISOString(), jobs: {}, objects: {} }; }
manifest.jobs ??= {};
const save = () => writeJson(META, manifest);
const keyOf = (id, state) => `${id}:${state}`;
const frameDir = (id, state) => `object-animations/frames/${id}/${state}`;
function framesFor(id, state) {
  const rec = manifest.jobs[keyOf(id, state)];
  if (!rec?.completedAt) return [];
  const dir = path.join(PIX, frameDir(id, state));
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /^\d{2}\.png$/.test(n)).sort().map((n) => path.join(dir, n)) : [];
}
function pending(only) {
  const out = [];
  for (const spec of SPECS) for (const state of spec.states) {
    if (only && !only.has(spec.id)) continue;
    if (manifest.jobs[keyOf(spec.id, state.id)]?.completedAt && framesFor(spec.id, state.id).length === state.frames) continue;
    out.push({ spec, state, key: keyOf(spec.id, state.id) });
  }
  return out;
}
async function main() {
  getApiKey();
  const onlyArg = process.argv.indexOf('--only');
  const only = onlyArg >= 0 ? new Set(process.argv[onlyArg + 1].split(',')) : null;
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= {}; if (manifest.balance.startingGenerations == null) manifest.balance.startingGenerations = before.subscription?.generations ?? null;
  let todo = pending(only);
  console.log('object clip jobs pending', todo.length, 'balance', before.subscription?.generations);
  while (todo.length) {
    const active = [];
    for (const item of todo) {
      const { spec, state, key } = item;
      let rec = manifest.jobs[key];
      if (!rec?.jobId) {
        const buf = fs.readFileSync(path.join(PIX, spec.source));
        const action = `${state.action}; keep the exact same object, silhouette, position, camera angle, pixel scale and palette; the object stays centered; transparent background.`;
        const body = { first_frame: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, action, frame_count: state.frames, seed: spec.seed + state.frames, no_background: true };
        const r = await pixellab('POST', '/animate-with-text-v3', { body });
        rec = manifest.jobs[key] = { object: spec.id, state: state.id, jobId: r.background_job_id, frames: state.frames, seed: body.seed, submittedAt: new Date().toISOString() };
        save(); console.log('submitted', key, rec.jobId);
      }
      if (!manifest.jobs[key].completedAt) active.push(item);
      if (active.length >= 8) break;
    }
    if (!active.length) { await new Promise((r) => setTimeout(r, 4000)); continue; }
    await Promise.all(active.map(async ({ spec, state, key }) => {
      const rec = manifest.jobs[key];
      const job = await waitForJob(rec.jobId, { timeoutMs: 600000, intervalMs: 5000 });
      const raw = job.last_response?.images || [];
      const images = raw.length === state.frames + 1 ? raw.slice(1) : raw;
      if (images.length !== state.frames) throw new Error(`${key}: expected ${state.frames} frames, got ${raw.length}`);
      const dir = path.join(PIX, frameDir(spec.id, state.id)); fs.mkdirSync(dir, { recursive: true });
      const files = [];
      for (const [i, image] of images.entries()) {
        const buf = decodeBase64Image(image); const rel = `${frameDir(spec.id, state.id)}/${String(i).padStart(2, '0')}.png`;
        fs.writeFileSync(path.join(PIX, rel), buf); files.push({ file: rel, bytes: buf.length, sha256: sha(buf) });
      }
      Object.assign(rec, { completedAt: new Date().toISOString(), usage: job.usage ?? null, files });
      save(); console.log('frames done', key, images.length, 'usage', JSON.stringify(job.usage));
    }));
    todo = pending(only);
    console.log('remaining', todo.length);
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = manifest.balance.startingGenerations != null && manifest.balance.lastSeenGenerations != null ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
