#!/usr/bin/env node
// Generate isometric 3/4-view combat VFX with PixelLab POST /vfx (pro).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'iso', 'vfx', 'manifest.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const SPECS = [
  { id: 'orbital-impact', title: 'Isometric Orbital Lance impact', name: 'orbital-impact-iso', description: 'Pixel art orbital lance strike in a strict 2:1 isometric 3/4 angled view, camera pitched down 30 degrees: a blazing amber-white energy beam descends from above and slams into the ground at the centre, erupting into a bright flattened elliptical shockwave aligned to the isometric diamond ground plane, concentric dust and smoke rings, flying sparks, embers and shattered stone. Ivory and orange palette, strong readable silhouette, transparent background, clean pixel art, no text.' },
  { id: 'ichor-burst', title: 'Isometric Ichor burst', name: 'ichor-burst-iso', description: 'Pixel art alien ichor burst in a strict 2:1 isometric 3/4 angled view, camera pitched down 30 degrees: glowing lime-green alien blood, dark violet chitin fragments and suspended droplets spraying outward from a ground impact point in a crown-shaped splash slightly flattened to the isometric ground plane, fading droplets and drifting spores. Bright rim light, transparent background, clean readable pixel art, no text.' },
  { id: 'gore-burst', title: 'Isometric Alien gore burst', name: 'gore-burst-iso', description: 'Pixel art alien gore explosion in a strict 2:1 isometric 3/4 angled view, camera pitched down 30 degrees: a violent burst of dark red meat chunks, luminous lime ichor, bone shards and torn purple chitin flying outward from one impact point, ragged splatter settling on the isometric ground plane, bouncing debris, dense center fading into scattered droplets. Transparent background, strong silhouette, clean readable pixel art, no text.' },
  { id: 'blood-spurt', title: 'Isometric arterial blood spurt', name: 'blood-spurt-iso', description: 'Pixel art arterial blood spurt in a strict 2:1 isometric 3/4 angled view, camera pitched down 30 degrees: a sharp pressurized splash of dark red and crimson blood jets up and outward from a wound, arcs of droplets and fine mist aligned to the angled camera, ragged splash crown, fading splatter. Transparent background, clean readable pixel art, no text.' },
];
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE isometric combat VFX (PixelLab /vfx)', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/vfx', assets: {} }; }
manifest.assets ??= {}; const save = () => writeJson(META, manifest);
async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= { startingGenerations: before.subscription?.generations ?? null };
  for (const spec of SPECS) {
    let rec = manifest.assets[spec.id];
    if (!rec) {
      console.log('submit /vfx', spec.id);
      const body = { description: spec.description, artist: 'pro', name: spec.name };
      const r = await pixellab('POST', '/vfx', { body });
      rec = manifest.assets[spec.id] = { status: 'processing', title: spec.title, artist: 'pro', request: body, jobId: r.background_job_id, quotedGenerations: r.quoted_generations ?? null, submittedAt: new Date().toISOString() }; save();
      console.log(' queued', rec.jobId, rec.quotedGenerations);
    }
    if (rec.status !== 'completed') {
      const job = await waitForJob(rec.jobId, { timeoutMs: 720000, intervalMs: 5000 });
      const lr = job.last_response || {}; const dir = `iso/vfx/${spec.id}`; fs.mkdirSync(path.join(PIX, dir), { recursive: true }); const files = [];
      for (const [name, url] of Object.entries(lr.files || {})) {
        const resp = await fetch(url); if (!resp.ok) throw new Error(`${spec.id} ${name}: ${resp.status}`);
        const buf = Buffer.from(await resp.arrayBuffer()); fs.writeFileSync(path.join(PIX, dir, name), buf); files.push({ name, file: `${dir}/${name}`, bytes: buf.length, sha256: sha(buf) });
      }
      Object.assign(rec, { status: 'completed', effectId: lr.effect_id, usage: job.usage ?? null, completedAt: new Date().toISOString(), files, result: { name: lr.name, canvas: lr.canvas, frames: lr.frames, fps: lr.fps, anchor: lr.anchor, message: lr.message, editUrl: lr.edit_url, conversation: lr.conversation } }); save();
      console.log(' completed', spec.id, JSON.stringify(lr.canvas), lr.frames + ' frames', JSON.stringify(job.usage));
    }
  }
  const bal = await pixellab('GET', '/balance'); manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null; manifest.balance.spent = Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)); manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
