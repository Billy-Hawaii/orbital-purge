#!/usr/bin/env node
// Generate cardinal stills for Shrieker and Burrower using the documented
// /generate-8-rotations-v3 endpoint so they can enter the same six-state
// animate-with-text-v3 pipeline as the four cardinal actors.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'reanimate', 'extra-rotations.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
// Same verified mapping as the original four actors (east-facing reference).
const STILL_INDEX = { east: 0, north: 3, west: 5, south: 7 };
const SPECS = [
  { id: 'shrieker', seed: 9511, prompt: 'Flying alien Shrieker wasp-like insect with a narrow dark indigo thorax, amber-orange translucent wings, glowing lime eyes, a sharp stinger and thin dangling legs. High top-down view, chunky bold silhouette, dark outlines.', subject: 'flying alien Shrieker wasp insect with amber wings and a sharp stinger' },
  { id: 'burrower', seed: 9512, prompt: 'Huge burrowing alien worm-beetle with segmented charcoal-grey chitin plates, a gaping circular maw lined with lime teeth, heavy digging claws, orange glowing vents and a ridged back. High top-down view, chunky bold silhouette, dark outlines.', subject: 'huge burrowing alien worm-beetle with segmented charcoal chitin and a lime-toothed maw' },
];
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE Shrieker/Burrower directional stills', endpoint: '/generate-8-rotations-v3', docs: 'https://api.pixellab.ai/v2/docs', actors: {} }; }
manifest.actors ??= {};
const save = () => writeJson(META, manifest);
async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= { startingGenerations: before.subscription?.generations ?? null };
  for (const spec of SPECS) {
    let rec = manifest.actors[spec.id];
    if (!rec) {
      const abs = path.join(PIX, 'art', spec.id + '.png'); const buf = fs.readFileSync(abs);
      const started = await pixellab('POST', '/generate-8-rotations-v3', { body: { first_frame: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, first_frame_direction: 'east', description: spec.prompt, no_background: true, seed: spec.seed } });
      rec = manifest.actors[spec.id] = { id: spec.id, jobId: started.background_job_id, seed: spec.seed, subject: spec.subject, submittedAt: new Date().toISOString() };
      save(); console.log('submitted', spec.id, rec.jobId);
    }
    if (rec.completedAt && Object.keys(STILL_INDEX).every((d) => fs.existsSync(path.join(PIX, `directions/${spec.id}/stills/${d}.png`)))) continue;
    const job = await waitForJob(rec.jobId, { timeoutMs: 600000, intervalMs: 5000 });
    const images = job.last_response?.images || [];
    if (images.length !== 8) throw new Error(`${spec.id}: expected 8 rotations, got ${images.length}`);
    fs.mkdirSync(path.join(PIX, 'directions', spec.id, 'rotations'), { recursive: true });
    fs.mkdirSync(path.join(PIX, 'directions', spec.id, 'stills'), { recursive: true });
    const raw = [];
    for (let i = 0; i < 8; i++) {
      const buf = decodeBase64Image(images[i]); const p = `directions/${spec.id}/rotations/raw-${i}.png`;
      fs.writeFileSync(path.join(PIX, p), buf); raw.push({ index: i, file: p, bytes: buf.length, sha256: sha(buf) });
    }
    for (const [dir, idx] of Object.entries(STILL_INDEX)) {
      fs.copyFileSync(path.join(PIX, `directions/${spec.id}/rotations/raw-${idx}.png`), path.join(PIX, `directions/${spec.id}/stills/${dir}.png`));
    }
    Object.assign(rec, { completedAt: new Date().toISOString(), usage: job.usage ?? null, raw, stillIndex: STILL_INDEX });
    save(); console.log('rotations done', spec.id, 'usage', JSON.stringify(job.usage));
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = manifest.balance.startingGenerations && manifest.balance.lastSeenGenerations ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
