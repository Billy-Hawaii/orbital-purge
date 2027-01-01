#!/usr/bin/env node
// Isometric object/ambient clips: edit-image-pixen iso reference -> animate-with-text-v3
// for the same 12 states as the top-down clips (11 object ids).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'iso', 'objects', 'manifest.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const SPECS = [
  { id: 'spire', seed: 9801, subject: 'alien hive spire of purple-black organic chitin ribs, lime-green glowing spore glands and tendrils', states: [{ id: 'idle', frames: 8, fps: 7, loop: true, action: 'organic chitin ribs pulsing, lime-green spore glands glowing brighter and dimmer, thin tendrils twitching and tiny spore particles venting upward; seamless ambient idle loop' }] },
  { id: 'dropship', seed: 9802, subject: 'Vanguard dropship with armored grey hull, orange engine exhausts, cyan lights and angular wings', states: [{ id: 'idle', frames: 8, fps: 10, loop: true, action: 'hovering in place, twin engine exhausts flickering orange and cyan, hull gently bobbing, wing lights blinking and heat shimmer trailing down; seamless idle loop' }] },
  { id: 'dropPod', seed: 9803, subject: 'Vanguard drop pod, upright armored cylindrical capsule with orange descent thrusters and cyan beacon', states: [{ id: 'idle', frames: 6, fps: 6, loop: true, action: 'resting upright on the ground, small orange descent thrusters venting smoke and embers, cyan beacon pulsing and hull shuddering slightly; seamless idle loop' }] },
  { id: 'supplyPod', seed: 9804, subject: 'Vanguard supply pod, compact armored container with amber beacon and vent lights', states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'resting on the ground, amber beacon pulsing and rotating, small steam vents hissing and lid lights blinking; seamless idle loop' }] },
  { id: 'sentinel', seed: 9805, subject: 'autonomous Sentinel turret, armored hex base with twin cyan cannon barrels and light ring', states: [{ id: 'idle', frames: 8, fps: 8, loop: true, action: 'standing in place, twin cannons slowly scanning left and right, cyan light ring pulsing and antenna blinking; seamless idle loop' }, { id: 'attack', frames: 4, fps: 14, loop: false, action: 'firing its twin cannons with a bright cyan muzzle flash, barrels recoiling and settling back to ready; short attack burst' }] },
  { id: 'poiSurvey', seed: 9806, subject: 'survey relay beacon platform with a cyan dish, antenna mast, cables and crates', states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'survey relay beacon dish rotating slowly, cyan signal rings pulsing and small lights blinking; seamless looping idle' }] },
  { id: 'poiCache', seed: 9807, subject: 'field cache supply container with glowing lime-green panels and lid lights', states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'supply container glowing lime green, energy wisps circling, lid lights pulsing; seamless idle loop' }] },
  { id: 'poiClutch', seed: 9808, subject: 'alien brood clutch of green egg sacs in a fleshy orange-brown husk', states: [{ id: 'idle', frames: 6, fps: 6, loop: true, action: 'green egg sacs pulsing and swelling gently, fleshy orange-brown husk breathing and spore particles venting upward; seamless ambient loop' }] },
  { id: 'hazardGeyser', seed: 9809, subject: 'alien thermal vent hazard with scorched rocks and glowing orange magma cracks', states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'orange magma vents glowing and burping small heat bubbles, narrow heat shimmer rising; seamless ambient loop' }] },
  { id: 'hazardCryo', seed: 9810, subject: 'cryo seam hazard with pale cyan frost crystals growing from dark stone', states: [{ id: 'idle', frames: 6, fps: 6, loop: true, action: 'pale cyan frost crystals growing, melting and glowing in a slow shimmering pulse; seamless ambient loop' }] },
  { id: 'hazardSpores', seed: 9811, subject: 'spore bank hazard with dark green fungal pods and bright green spore puffs', states: [{ id: 'idle', frames: 6, fps: 7, loop: true, action: 'dark green fungal pods pulsing and releasing tiny bright green spore puffs upward; seamless ambient loop' }] },
];
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE isometric object/ambient clips', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/animate-with-text-v3', references: {}, jobs: {}, objects: {} }; }
manifest.references ??= {}; manifest.jobs ??= {}; manifest.objects ??= {};
const save = () => writeJson(META, manifest);
const frameDir = (id, state) => `iso/objects/${id}/frames/${state}`;
const framesFor = (id, state) => { const d = path.join(PIX, frameDir(id, state)); return fs.existsSync(d) ? fs.readdirSync(d).filter((n) => /^\d{2}\.png$/.test(n)).sort() : []; };
async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= {}; if (manifest.balance.startingGenerations == null) manifest.balance.startingGenerations = before.subscription?.generations ?? null;
  for (const spec of SPECS) {
    const refRel = `iso/objects/${spec.id}/reference-iso.png`, refAbs = path.join(PIX, refRel);
    if (!fs.existsSync(refAbs)) {
      const srcRel = `object-animations/frames/${spec.id}/idle/00.png`; const src = fs.readFileSync(path.join(PIX, srcRel));
      const description = `Re-render this ORBITAL PURGE object (${spec.subject}) as a 2:1 isometric 3/4 angled-view pixel-art game asset: camera pitched down about 30 degrees, showing the top and two visible sides, sitting on a clean diamond ground footprint at bottom center. Keep the exact same palette, signature details, chunky readable silhouette and crisp dark outline; soft key light from upper-left, richer pixel shading, transparent background, no text.`;
      console.log('reference', spec.id, src.readUInt32BE(16) + 'x' + src.readUInt32BE(20));
      const r = await pixellab('POST', '/edit-image-pixen', { body: { image: { type: 'base64', base64: src.toString('base64'), format: 'png' }, description, width: src.readUInt32BE(16), height: src.readUInt32BE(20), seed: spec.seed, no_background: true } });
      const j = await waitForJob(r.background_job_id, { timeoutMs: 300000, intervalMs: 5000 });
      const im = decodeBase64Image(j.last_response.image);
      if (im.readUInt32BE(16) !== src.readUInt32BE(16) || im.readUInt32BE(20) !== src.readUInt32BE(20)) throw new Error(spec.id + ' reference dims');
      fs.mkdirSync(path.dirname(refAbs), { recursive: true }); fs.writeFileSync(refAbs, im);
      manifest.references[spec.id] = { source: srcRel, image: refRel, jobId: r.background_job_id, usage: j.usage ?? null, description, bytes: im.length, sha256: sha(im), completedAt: new Date().toISOString() }; save(); console.log('  ref ok', spec.id);
    }
  }
  const todo = []; for (const spec of SPECS) for (const st of spec.states) { const key = `${spec.id}:${st.id}`; if (manifest.jobs[key]?.completedAt && framesFor(spec.id, st.id).length === st.frames) continue; todo.push({ spec, st, key }); }
  console.log('animation jobs pending', todo.length);
  let queue = todo.slice();
  while (queue.length) {
    const active = [];
    for (const item of queue) {
      const { spec, st, key } = item; let rec = manifest.jobs[key];
      if (!rec?.jobId) {
        const buf = fs.readFileSync(path.join(PIX, `iso/objects/${spec.id}/reference-iso.png`));
        const action = `${st.action}; preserve the exact same 2:1 isometric 3/4 angled view, camera pitch, screen-facing orientation, palette, ground footprint, crisp dark outline and transparent background. ${st.loop ? 'Smooth seamless loop.' : ''}`;
        const r = await pixellab('POST', '/animate-with-text-v3', { body: { first_frame: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, action, frame_count: st.frames, seed: spec.seed + st.frames, no_background: true } });
        rec = manifest.jobs[key] = { id: spec.id, state: st.id, frames: st.frames, jobId: r.background_job_id, submittedAt: new Date().toISOString(), request: { action, frame_count: st.frames, seed: spec.seed + st.frames, no_background: true } }; save(); console.log('submitted', key);
      }
      if (!rec.completedAt) active.push(item);
      if (active.length >= 8) break;
    }
    if (!active.length) { await new Promise((r) => setTimeout(r, 4000)); queue = queue.filter((it) => !manifest.jobs[it.key]?.completedAt); continue; }
    await Promise.all(active.map(async ({ spec, st, key }) => {
      const rec = manifest.jobs[key]; const job = await waitForJob(rec.jobId, { timeoutMs: 720000, intervalMs: 5000 });
      const raw = job.last_response?.images || []; const images = raw.length === st.frames + 1 ? raw.slice(1) : raw; if (images.length !== st.frames) throw new Error(`${key}: expected ${st.frames}, got ${raw.length}`);
      const abs = path.join(PIX, frameDir(spec.id, st.id)); fs.mkdirSync(abs, { recursive: true }); const files = [];
      for (const [i, im] of images.entries()) { const b = decodeBase64Image(im); const rel = `${frameDir(spec.id, st.id)}/${String(i).padStart(2, '0')}.png`; fs.writeFileSync(path.join(PIX, rel), b); files.push({ file: rel, bytes: b.length, sha256: sha(b) }); }
      Object.assign(rec, { completedAt: new Date().toISOString(), usageGenerations: job.usage?.generations ?? 0, files }); save(); console.log('frames done', key, images.length, JSON.stringify(job.usage));
    }));
    queue = queue.filter((it) => !manifest.jobs[it.key]?.completedAt); console.log('remaining', queue.length);
  }
  const bal = await pixellab('GET', '/balance'); manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null; manifest.balance.spent = Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)); manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'spent since start', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
