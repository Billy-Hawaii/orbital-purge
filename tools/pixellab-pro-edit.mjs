#!/usr/bin/env node
// Refresh the three 512x288 illustrations with POST /edit-images-v2 (Pro,
// edit_with_text). Output dimensions stay exactly 512x288; raw results live in
// assets/pixellab/pro-edit/results until promoted over the original paths.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const TMP = path.join(ROOT, '..', '.tmp');
const META = path.join(PIX, 'pro-edit', 'manifest.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const dims = (b) => ({ width: b.readUInt32BE(16), height: b.readUInt32BE(20) });
const STYLE = 'Keep the same wide cinematic side-on composition, subjects, placements, camera angle and 512x288 dimensions. Clean up stray pixels, strengthen silhouettes and rim lights, enrich atmospheric depth with crisp embers, ash and smoke, and keep the dark charcoal/purple, ivory, amber-orange, lime and teal palette. Thick dark outlines, readable pixel clusters, no text, no logo, no watermark.';
const SPECS = [
  { rel: 'art/title-art.png', seed: 98701, description: 'Refresh and enrich this ORBITAL PURGE pixel-art key illustration: an ivory-and-amber Vanguard trooper in the foreground faces a lime-green alien swarm while an orbital amber energy beam strikes a dark canyon in the background. ' + STYLE },
  { rel: 'campaign/art/fallow-crown-key.png', seed: 98702, description: 'Refresh and enrich this FALLOW CROWN campaign key illustration: a lone ivory-and-orange Vanguard trooper stands on black volcanic rock looking toward a colossal hill-sized Brood Crown rising from a Cinder Reach caldera, jagged purple-black chitin forming a broken crown, glowing lime-green spore bulbs, a central throat of molten orange thermal vents breathing a towering pale-green spore plume into a dark smoky sky; drifting ash, broken survey relay mast and hazard-orange cables in the foreground. ' + STYLE },
  { rel: 'campaign/art/fallow-crown-ending.png', seed: 98703, description: 'Refresh and enrich this FALLOW CROWN ending epilogue illustration: quiet dawn over a dark volcanic caldera where the colossal Brood Crown lies broken into smoking purple-black arches and scattered dull lime-green bulbs, one thin pale-green spore plume rises toward a distant cyan relay light on the horizon; a tiny ivory-and-orange Vanguard trooper walks away in the lower left toward a landing ring, a broken survey mast beside the path; ash on the wind, lonely melancholy, warm dawn palette. ' + STYLE },
];
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE 512px illustration refresh (edit-images-v2 Pro)', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/edit-images-v2', startedAt: new Date().toISOString(), assets: {} }; }
manifest.assets ??= {};
const save = () => writeJson(META, manifest);
function hydrateTitle() {
  const rel = 'art/title-art.png';
  if (manifest.assets[rel]?.status === 'completed') return;
  const req = path.join(TMP, 'pro-edit-title.json'), res = path.join(TMP, 'pro-edit-title-result.json'), img = path.join(TMP, 'pro-edit-title.png');
  if (!fs.existsSync(req) || !fs.existsSync(res) || !fs.existsSync(img)) return;
  const p = JSON.parse(fs.readFileSync(req, 'utf8')), j = JSON.parse(fs.readFileSync(res, 'utf8')), buf = fs.readFileSync(img);
  const out = 'pro-edit/results/' + rel; fs.mkdirSync(path.dirname(path.join(PIX, out)), { recursive: true }); fs.writeFileSync(path.join(PIX, out), buf);
  manifest.assets[rel] = { status: 'completed', jobId: p.response.background_job_id, usage: j.usage, width: 512, height: 288, result: out, bytes: buf.length, sha256: sha(buf), seed: 98701, submittedAt: new Date().toISOString() };
}
async function main() {
  getApiKey();
  hydrateTitle(); save();
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= {}; if (manifest.balance.startingGenerations == null) manifest.balance.startingGenerations = before.subscription?.generations ?? null;
  for (const spec of SPECS) {
    let rec = manifest.assets[spec.rel];
    if (!rec) {
      const abs = path.join(PIX, spec.rel), buf = fs.readFileSync(abs), d = dims(buf);
      if (d.width !== 512 || d.height !== 288) throw new Error(`${spec.rel}: expected 512x288 input, got ${d.width}x${d.height}`);
      console.log('submit /edit-images-v2', spec.rel);
      const body = { method: 'edit_with_text', edit_images: [{ image: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, width: d.width, height: d.height }], image_size: { width: d.width, height: d.height }, description: spec.description, seed: spec.seed, no_background: false };
      const r = await pixellab('POST', '/edit-images-v2', { body });
      rec = manifest.assets[spec.rel] = { status: 'processing', jobId: r.background_job_id, width: d.width, height: d.height, seed: spec.seed, submittedAt: new Date().toISOString(), description: spec.description };
      save(); console.log(' queued', rec.jobId);
    }
    if (rec.status === 'completed') continue;
    const job = await waitForJob(rec.jobId, { timeoutMs: 600000, intervalMs: 5000 });
    const image = job.last_response?.images?.[0] || job.last_response?.image;
    if (!image) throw new Error(`${spec.rel}: no image in response`);
    const buf = decodeBase64Image(image), d = dims(buf);
    if (d.width !== rec.width || d.height !== rec.height) throw new Error(`${spec.rel}: output dimensions ${d.width}x${d.height}`);
    const out = 'pro-edit/results/' + spec.rel; fs.mkdirSync(path.dirname(path.join(PIX, out)), { recursive: true }); fs.writeFileSync(path.join(PIX, out), buf);
    Object.assign(rec, { status: 'completed', result: out, bytes: buf.length, sha256: sha(buf), usage: job.usage ?? null, completedAt: new Date().toISOString() });
    save(); console.log('completed', spec.rel, `${d.width}x${d.height}`, JSON.stringify(job.usage));
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8));
  manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
