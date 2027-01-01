#!/usr/bin/env node
// Refresh transparent static runtime art with POST /edit-image-pixen (1 gen
// each). The current image is the input; the result is saved at the same size
// under static-refresh/results before a separate promote step replaces it.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'static-refresh', 'manifest.json');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const dims = (buf) => ({ width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) });
function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const a = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(a)); else if (e.name.endsWith('.png')) out.push(a);
  }
  return out;
}
const SKIP_PREFIX = ['directions/', 'map-detail/', 'maps/', 'vfx/', 'map-regen/', 'reanimate/', 'vfx-regen/', 'static-refresh/'];
const SKIP_FILES = new Set(['art/title-art.png', 'campaign/art/fallow-crown-key.png', 'campaign/art/fallow-crown-ending.png']);
function targets() {
  return walk(PIX).map((a) => path.relative(PIX, a).split(path.sep).join('/')).filter((rel) => {
    if (!/^(art|ui|expansion|armory|armory-expansion|campaign|combat|carnage)\//.test(rel)) return false;
    if (SKIP_FILES.has(rel)) return false;
    if (rel.includes('/vfx/')) return false;
    return true;
  }).sort();
}
function descriptionFor(rel) {
  let kind = 'pixel-art game asset';
  if (rel.startsWith('expansion/tiles/')) return 'Refresh this seamless ORBITAL PURGE pixel-art ground material swatch. Keep the exact same tiling material, seamless repeat, color family, pixel scale and 64x64 canvas. Clean up noise, add clearer repeating texture clusters and crisp highlights in the same dark wasteland palette. No text, no watermark, no extra objects.';
  if (rel.startsWith('ui/')) kind = 'HUD icon';
  else if (rel.includes('/icons/')) kind = 'equipment or mission icon';
  else if (rel.startsWith('armory-expansion/art/armor-')) kind = 'armor suit icon';
  else if (rel.startsWith('armory/art/') || rel.startsWith('armory-expansion/art/weapon-')) kind = 'weapon icon';
  else if (rel.startsWith('expansion/props/')) kind = 'environment prop sprite';
  else if (rel.startsWith('expansion/hazards/')) kind = 'environmental hazard sprite';
  else if (rel.startsWith('expansion/pois/')) kind = 'interactive objective sprite';
  else if (rel === 'campaign/art/crown-root-nest.png') kind = 'alien Crown root-nest objective sprite';
  else if (rel.startsWith('campaign/icons/')) kind = 'campaign mission emblem';
  else if (rel.startsWith('art/')) kind = 'character or environment sprite';
  else if (rel.startsWith('combat/art/')) kind = 'Sentinel support sprite';
  else if (rel.startsWith('carnage/art/')) kind = 'weapon or gore sprite';
  return `Refresh this ORBITAL PURGE ${kind}. Keep the exact same subject, silhouette, pose, orientation, pixel scale and canvas size. Re-render it with crisp clean pixel clusters, a bolder dark outline, richer cluster shading, sharper ivory highlights and a restrained amber-orange and teal accent light. Do not add text, symbols, watermark or extra objects.`;
}
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE static art refresh (edit-image-pixen)', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/edit-image-pixen', startedAt: new Date().toISOString(), jobs: {} }; }
manifest.jobs ??= {};
const save = () => writeJson(META, manifest);
const resultRel = (rel) => `static-refresh/results/${rel}`;
const pending = () => targets().filter((rel) => !manifest.jobs[rel]?.completedAt);
async function main() {
  getApiKey();
  const onlyArg = process.argv.indexOf('--only');
  let todo = pending();
  if (onlyArg >= 0) { const set = new Set(process.argv[onlyArg + 1].split(',')); todo = todo.filter((r) => set.has(r)); }
  console.log('static refresh targets', targets().length, 'pending', todo.length);
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= { startingGenerations: before.subscription?.generations ?? null };
  manifest.balance.startBefore = before.subscription?.generations ?? null;
  while (todo.length) {
    const active = [];
    for (const rel of todo) {
      let rec = manifest.jobs[rel];
      if (!rec?.jobId) {
        const abs = path.join(PIX, rel), buf = fs.readFileSync(abs), d = dims(buf);
        const noBg = !rel.startsWith('expansion/tiles/');
        const body = { image: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, description: descriptionFor(rel), width: d.width, height: d.height, no_background: noBg, seed: 98650 + Object.keys(manifest.jobs).length };
        try {
          const r = await pixellab('POST', '/edit-image-pixen', { body });
          rec = manifest.jobs[rel] = { rel, jobId: r.background_job_id, width: d.width, height: d.height, submittedAt: new Date().toISOString(), request: { description: body.description, width: d.width, height: d.height, no_background: noBg, seed: body.seed } };
          save(); console.log('submitted', rel, rec.jobId);
        } catch (e) {
          if (e.status === 429) { console.log('concurrency limit; retry after polling'); await new Promise((r) => setTimeout(r, 4000)); }
          else throw e;
        }
      }
      if (manifest.jobs[rel]?.jobId && !manifest.jobs[rel]?.completedAt) active.push(rel);
      if (active.length >= 8) break;
    }
    if (!active.length) { await new Promise((r) => setTimeout(r, 3500)); continue; }
    await Promise.all(active.map(async (rel) => {
      const rec = manifest.jobs[rel];
      const job = await waitForJob(rec.jobId, { timeoutMs: 360000, intervalMs: 4000 });
      const img = job.last_response?.image;
      if (!img) throw new Error(`${rel}: edit response has no image`);
      const buf = decodeBase64Image(img), d = dims(buf);
      if (d.width !== rec.width || d.height !== rec.height) throw new Error(`${rel}: output ${d.width}x${d.height} != ${rec.width}x${rec.height}`);
      const out = path.join(PIX, resultRel(rel)); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, buf);
      rec.completedAt = new Date().toISOString(); rec.usageGenerations = job.usage?.generations ?? 1; rec.bytes = buf.length; rec.sha256 = sha(buf); rec.result = resultRel(rel);
      save(); console.log('refreshed', rel, `${d.width}x${d.height}`, 'usage', rec.usageGenerations);
    }));
    todo = todo.filter((r) => !manifest.jobs[r]?.completedAt);
    console.log('remaining', todo.length);
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = manifest.balance.startBefore != null && manifest.balance.lastSeenGenerations != null ? Number((manifest.balance.startBefore - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'this-run spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
