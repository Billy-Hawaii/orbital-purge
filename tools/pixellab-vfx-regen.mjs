#!/usr/bin/env node
// Regenerate the four runtime VFX with the current PixelLab v2 /vfx artist.
// Raw results are saved under assets/pixellab/vfx-regen/ and then repacked into
// the original sheet dimensions by the companion promote script.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'vfx-regen', 'manifest.json');
const TMP = path.join(ROOT, '..', '.tmp');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const SPECS = [
  { id: 'orbital-impact', title: 'Orbital Lance impact', artist: 'pro', name: 'orbital-impact-v2', description: 'Top-down pixel art orbital lance strike: a blazing amber-white energy beam slams down from above into the ground, erupting into a bright circular shockwave, concentric rings of dust and smoke, flying glowing sparks, embers and shattered stone. Strong readable silhouette, ivory and orange palette, transparent background.' },
  { id: 'ichor-burst', title: 'Ichor burst', artist: 'pro', name: 'ichor-burst-v2', description: 'Top-down pixel art ichor burst: glowing lime-green alien blood and dark violet chitin fragments spraying outward from an impact point in a wild crown-shaped splash, suspended droplets, fading droplets and drifting spores. Bright rim light, transparent background, clean readable pixel art.' },
  { id: 'gore-burst', title: 'Alien gore burst', artist: 'pro', name: 'gore-burst-v2', description: 'Top-down pixel art alien gore burst: a violent explosion of dark red meat chunks, luminous lime ichor, bone shards and torn purple chitin flying outward from one impact point, ragged splatter, bouncing debris, dense center fading into scattered droplets. Transparent background, strong silhouette, readable pixel art.' },
  { id: 'blood-spurt', title: 'Arterial blood spurt', artist: 'pro', name: 'blood-spurt-v2', description: 'Top-down pixel art arterial blood spurt: a sharp pressurized splash of dark red and crimson blood jets upward and outward from a wound, arcs of droplets and fine mist, ragged splash crown, fading splatter. Transparent background, clean readable pixel art.' },
];
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE VFX regeneration (PixelLab /vfx)', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/vfx', startedAt: new Date().toISOString(), assets: {} }; }
manifest.assets ??= {};
const save = () => writeJson(META, manifest);
function hydrateOrbital() {
  if (manifest.assets['orbital-impact']?.status === 'completed') return;
  const reqFile = path.join(TMP, 'vfx-regen-orbital.json'), resFile = path.join(TMP, 'vfx-regen-orbital-result.json');
  if (!fs.existsSync(reqFile) || !fs.existsSync(resFile)) return;
  const probe = JSON.parse(fs.readFileSync(reqFile, 'utf8')), result = JSON.parse(fs.readFileSync(resFile, 'utf8'));
  const spec = SPECS.find((s) => s.id === 'orbital-impact');
  const dir = 'vfx-regen/orbital-impact';
  fs.mkdirSync(path.join(PIX, dir), { recursive: true });
  const files = [];
  for (const name of Object.keys(result.last_response?.files || {})) {
    const src = path.join(TMP, 'vfx-preview', 'orbital', name);
    if (!fs.existsSync(src)) continue;
    const buf = fs.readFileSync(src); fs.writeFileSync(path.join(PIX, dir, name), buf);
    files.push({ name, file: `${dir}/${name}`, bytes: buf.length, sha256: sha(buf) });
  }
  manifest.assets[spec.id] = { status: 'completed', title: spec.title, artist: spec.artist, request: probe.request, jobId: probe.response.background_job_id, effectId: result.last_response.effect_id, usage: result.usage ?? null, result: { name: result.last_response.name, canvas: result.last_response.canvas, frames: result.last_response.frames, fps: result.last_response.fps, anchor: result.last_response.anchor, message: result.last_response.message, editUrl: result.last_response.edit_url, conversation: result.last_response.conversation }, files };
}
async function main() {
  getApiKey();
  hydrateOrbital();
  save();
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= { startingGenerations: before.subscription?.generations ?? null };
  manifest.balance.lastSeenGenerations = before.subscription?.generations ?? null;
  for (const spec of SPECS) {
    let rec = manifest.assets[spec.id];
    if (!rec) {
      console.log('submit /vfx', spec.id);
      const body = { description: spec.description, artist: spec.artist, name: spec.name };
      const r = await pixellab('POST', '/vfx', { body });
      rec = manifest.assets[spec.id] = { status: 'processing', title: spec.title, artist: spec.artist, request: body, jobId: r.background_job_id, quotedGenerations: r.quoted_generations ?? null, submittedAt: new Date().toISOString() };
      save(); console.log(' queued', rec.jobId, 'quote', rec.quotedGenerations);
    }
    if (rec.status === 'completed') continue;
    const job = await waitForJob(rec.jobId, { timeoutMs: 600000, intervalMs: 5000 });
    const lr = job.last_response || {};
    const dir = `vfx-regen/${spec.id}`;
    fs.mkdirSync(path.join(PIX, dir), { recursive: true });
    const files = [];
    for (const [name, url] of Object.entries(lr.files || {})) {
      const resp = await fetch(url); if (!resp.ok) throw new Error(`${spec.id} ${name} download ${resp.status}`);
      const buf = Buffer.from(await resp.arrayBuffer()); fs.writeFileSync(path.join(PIX, dir, name), buf);
      files.push({ name, file: `${dir}/${name}`, bytes: buf.length, sha256: sha(buf) });
    }
    Object.assign(rec, { status: 'completed', effectId: lr.effect_id, usage: job.usage ?? null, files, result: { name: lr.name, canvas: lr.canvas, frames: lr.frames, fps: lr.fps, anchor: lr.anchor, message: lr.message, editUrl: lr.edit_url, conversation: lr.conversation } });
    save(); console.log('completed', spec.id, lr.name, JSON.stringify(lr.canvas), lr.frames + ' frames', 'usage', JSON.stringify(job.usage));
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = manifest.balance.startingGenerations && manifest.balance.lastSeenGenerations ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'VFX pass spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
