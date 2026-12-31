#!/usr/bin/env node
// Budget asset runner for ORBITAL PURGE.
// Pixen images use low-detail, one-generation calls. VFX use artist=lite.
// Existing files are skipped, and pending VFX jobs are resumed from manifest.json.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  decodeBase64Image, downloadFile, getApiKey, logProgress, pixellab, waitForJob,
} from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SPEC_FILE = path.join(ROOT, 'tools', 'pixellab-assets.json');
const spec = JSON.parse(fs.readFileSync(SPEC_FILE, 'utf8'));
const OUT = path.resolve(ROOT, '..', spec.outputDir);
const MANIFEST_FILE = path.join(OUT, 'manifest.json');

function args() {
  const flags = {};
  for (let i = 2; i < process.argv.length; i++) {
    const a = process.argv[i];
    if (!a.startsWith('--')) continue;
    if (i + 1 < process.argv.length && !process.argv[i + 1].startsWith('--')) flags[a.slice(2)] = process.argv[++i];
    else flags[a.slice(2)] = true;
  }
  return flags;
}
function sha(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function pngSize(buf) {
  return buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : {};
}
function usageGens(...objs) {
  for (const o of objs) for (const u of [o?.usage, o?.billing_usage, o?.last_response?.billing_usage]) {
    if (u?.type === 'generations' && typeof u.generations === 'number') return u.generations;
  }
  return null;
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}
function loadManifest() {
  try { return JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8')); }
  catch { return { name: spec.name, spec: 'orbital-purge/tools/pixellab-assets.json', assets: {}, runs: [] }; }
}
function saveAsset(asset, manifest, details) {
  manifest.assets[asset.id] = {
    title: asset.title, kind: asset.kind, status: 'completed',
    ...details,
  };
  writeJson(MANIFEST_FILE, manifest);
}

function flattenVfxFiles(files) {
  // Accept the common shapes used by the API: [{name,url}], {name:url}, or nested groups.
  const out = [];
  const visit = (v, keyHint = '') => {
    if (!v) return;
    if (Array.isArray(v)) { for (const x of v) visit(x, keyHint); return; }
    if (typeof v === 'string') {
      if (/^https?:\/\//i.test(v)) out.push({ name: keyHint || path.basename(new URL(v).pathname), url: v });
      return;
    }
    if (typeof v === 'object') {
      const url = v.url || v.download_url || v.href || v.link;
      const name = v.name || v.filename || v.file_name || keyHint;
      if (url && typeof url === 'string') out.push({ name, url });
      else for (const [k, child] of Object.entries(v)) visit(child, k);
    }
  };
  visit(files);
  return out;
}

const flags = args();
if (flags.help) {
  console.log('Usage: node orbital-purge/tools/pixellab-assets.mjs [--kind pixen|vfx] [--only id,id] [--force] [--dry-run]');
  process.exit(0);
}
const only = typeof flags.only === 'string' ? new Set(flags.only.split(',')) : null;
const selected = spec.assets.filter((a) => (!flags.kind || a.kind === flags.kind) && (!only || only.has(a.id)));
if (!selected.length) throw new Error('No assets selected');
if (flags['dry-run']) {
  for (const a of selected) console.log(`${a.id.padEnd(22)} ${a.kind.padEnd(6)} ${fs.existsSync(path.join(OUT, a.output || a.outputDir || '')) && !flags.force ? 'skip' : 'generate'}`);
  process.exit(0);
}
getApiKey();
const manifest = loadManifest();
manifest.assets ??= {};
manifest.runs ??= [];
const before = await pixellab('GET', '/balance');
const starting = Number(flags['starting-generations'] ?? manifest.balance?.startingGenerations ?? before.subscription?.generations);
manifest.balance = { ...(manifest.balance ?? {}), startingGenerations: Number.isFinite(starting) ? starting : null, lastSeenGenerations: before.subscription?.generations ?? null, lastCheckedAt: new Date().toISOString() };
let generated = 0;
let skipped = 0;

for (const asset of selected) {
  const existing = manifest.assets[asset.id];
  const firstOutput = asset.kind === 'pixen' ? path.join(OUT, asset.output) : null;
  const resumable = asset.kind === 'vfx' && existing?.status === 'processing' && existing.providerJobId;
  if (!flags.force && !resumable && firstOutput && fs.existsSync(firstOutput) && existing?.status === 'completed') {
    console.log('skip  ', asset.id);
    skipped++;
    continue;
  }
  if (asset.kind === 'pixen') {
    console.log('start ', asset.id, '(Pixen low detail)');
    const res = await pixellab('POST', '/create-image-pixen', { body: asset.request });
    const buf = decodeBase64Image(res.image);
    const out = path.join(OUT, asset.output);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    const size = pngSize(buf);
    saveAsset(asset, manifest, {
      files: [{ file: asset.output, bytes: buf.length, sha256: sha(buf), ...size }],
      usageGenerations: usageGens(res),
      generatedAt: new Date().toISOString(),
    });
    generated++;
    console.log('done  ', asset.id, `${size.width}x${size.height}`, `${buf.length} B`, `${usageGens(res) ?? '?'} gen`);
  } else if (asset.kind === 'vfx') {
    let started;
    if (resumable) {
      started = { background_job_id: existing.providerJobId };
      logProgress(`resuming VFX job ${started.background_job_id}`);
    } else {
      started = await pixellab('POST', '/vfx', { body: { ...asset.request, artist: 'lite' } });
      console.log('submit', asset.id, 'quoted', started.quoted_generations, 'gen', 'job', started.background_job_id);
      manifest.assets[asset.id] = { title: asset.title, kind: 'vfx', status: 'processing', providerJobId: started.background_job_id, quotedGenerations: started.quoted_generations, submittedAt: new Date().toISOString() };
      writeJson(MANIFEST_FILE, manifest);
    }
    const job = await waitForJob(started.background_job_id, { timeoutMs: 600000 });
    const lr = job.last_response || {};
    const jobRelative = path.join('jobs', `${started.background_job_id}.json`);
    const sanitized = structuredClone(job);
    const strip = (v) => { if (!v || typeof v !== 'object') return; for (const [k, c] of Object.entries(v)) { if (k === 'base64') v[k] = '<omitted>'; else strip(c); } };
    strip(sanitized);
    writeJson(path.join(OUT, jobRelative), sanitized);
    console.log('vfx last_response keys:', Object.keys(lr).join(', '));
    console.log('vfx files shape:', JSON.stringify(lr.files).slice(0, 1200));
    const files = flattenVfxFiles(lr.files);
    console.log('vfx download links:', files.map((f) => f.name + ' <- ' + f.url.slice(0, 100)).join('\n '));
    const saved = [];
    if (files.length) {
      for (const f of files) {
        const safeName = path.basename(f.name || new URL(f.url).pathname);
        const rel = path.join(asset.outputDir, safeName);
        try {
          const data = await downloadFile(f.url, path.join(OUT, rel));
          const size = /\.png$/i.test(safeName) ? pngSize(data) : {};
          saved.push({ file: rel.split(path.sep).join('/'), bytes: data.length, sha256: sha(data), ...size });
        } catch (e) { console.log('download failed', safeName, e.message); }
      }
    }
    const meta = { effectId: lr.effect_id ?? null, frames: lr.frames ?? null, fps: lr.fps ?? null, loop: lr.loop ?? null, canvas: lr.canvas ?? null, anchor: lr.anchor ?? null, message: lr.message ?? null };
    saveAsset(asset, manifest, {
      files: saved,
      usageGenerations: usageGens(job, lr) ?? (lr.billing_charged ? lr.quoted_generations : null),
      generatedAt: new Date().toISOString(),
      providerJobId: started.background_job_id,
      jobFile: jobRelative.split(path.sep).join('/'),
      ...meta,
    });
    generated++;
    console.log('done  ', asset.id, saved.map((f) => f.file).join(', '));
  }
}

const after = await pixellab('GET', '/balance');
manifest.balance.lastSeenGenerations = after.subscription?.generations ?? null;
manifest.balance.lastCheckedAt = new Date().toISOString();
manifest.balance.spentSinceStart = Number.isFinite(manifest.balance.startingGenerations) && Number.isFinite(manifest.balance.lastSeenGenerations)
  ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
manifest.updatedAt = new Date().toISOString();
if (generated) manifest.runs.push({ at: manifest.updatedAt, generated, skipped, balanceBefore: before.subscription?.generations ?? null, balanceAfter: after.subscription?.generations ?? null });
writeJson(MANIFEST_FILE, manifest);
console.log(`\nDone: ${generated} generated, ${skipped} skipped. Generations remaining: ${after.subscription?.generations}`);
