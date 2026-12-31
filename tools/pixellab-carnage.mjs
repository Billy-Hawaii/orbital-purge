#!/usr/bin/env node
// ORBITAL PURGE — Carnage pass: two new weapon icons, a reusable blood decal
// and two low-cost lite VFX sheets for gore and arterial blood spray.
// Outputs: assets/pixellab/carnage/*, manifest + src/carnage-assets.js.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  pixellab, waitForJob, decodeBase64Image, downloadFile, getApiKey, logProgress,
} from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX_ROOT = path.join(ROOT, 'assets', 'pixellab');
const CARNAGE_ROOT = path.join(PIX_ROOT, 'carnage');
const META_FILE = path.join(CARNAGE_ROOT, 'manifest.json');
const RUNTIME_FILE = path.join(ROOT, 'src', 'carnage-assets.js');
const ORIGINAL_META = JSON.parse(fs.readFileSync(path.join(PIX_ROOT, 'directions', 'manifest.json'), 'utf8'));
const PREVIOUS_BALANCE = Number(ORIGINAL_META.actionBudget?.lastSeenGenerations ?? 1060.654069337044);

const SPECS = [
  {
    id: 'weapon-ripper', title: 'MK-2 Ripper weapon icon', kind: 'pixen', output: 'carnage/art/weapon-ripper.png',
    request: {
      description: 'Side-view pixel art weapon icon of the MK-2 Ripper, a brutal compact pump-action sci-fi shotgun. Chunky dark gunmetal twin barrel with a hazard-orange stripe, brown stock and an under-barrel ripping blade, heavy readable silhouette, bold dark outline, flat shading, transparent background, centered, no hands, no text, no scenery.',
      image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 93001,
    },
  },
  {
    id: 'weapon-grinder', title: 'M-90 Grinder weapon icon', kind: 'pixen', output: 'carnage/art/weapon-grinder.png',
    request: {
      description: 'Side-view pixel art weapon icon of the M-90 Grinder, a heavy triple-barrel rotary chaingun. Chunky dark gunmetal body with bright hazard-orange warning stripes, exposed barrels and a small glowing ammo drum, heavy readable silhouette, bold dark outline, flat shading, transparent background, centered, no hands, no text, no scenery.',
      image_size: { width: 64, height: 64 }, detail: 'low detail', view: 'side', no_background: true, seed: 93002,
    },
  },
  {
    id: 'blood-pool', title: 'Fresh crimson blood pool decal', kind: 'pixen', output: 'carnage/art/blood-pool.png',
    request: {
      description: 'Top-down pixel art game decal of an irregular fresh crimson blood pool and arterial splatter. Bright red wet center, darker red edges, a few satellite droplets, ragged organic puddle shape, transparent background, no scenery, no shadow, no text.',
      image_size: { width: 96, height: 96 }, detail: 'low detail', view: 'high top-down', no_background: true, seed: 93003,
    },
  },
  {
    id: 'gore-burst', title: 'VFX — Alien gore burst', kind: 'vfx', outputDir: 'carnage/vfx/gore-burst',
    request: {
      description: 'A violent one-shot alien gore explosion seen from above: bright crimson arterial blood and neon lime ichor blast outward together with torn lime-green and dark violet chitin shards, ragged purple viscera, wet chunks and fine red droplets. Dense hot center, fast expansion, fades into splatter. Transparent background, crisp pixel art, no ground, no text.',
      artist: 'lite', name: 'Alien Gore Burst',
    },
  },
  {
    id: 'blood-spurt', title: 'VFX — Arterial blood spurt', kind: 'vfx', outputDir: 'carnage/vfx/blood-spurt',
    request: {
      description: 'A fast violent crimson blood spurt seen from above: a sharp jet of bright red arterial blood with dark droplets and fine red mist bursting outward, splattering and dissipating. One-shot, transparent background, crisp pixel art, no character, no ground, no text.',
      artist: 'lite', name: 'Arterial Blood Spurt',
    },
  },
];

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
const flags = args();
const only = typeof flags.only === 'string' ? new Set(flags.only.split(',')) : null;
const selected = SPECS.filter((s) => !only || only.has(s.id));
function sha(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); }
function pngSize(buf) { return buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : {}; }
function usageGens(...objs) {
  for (const o of objs) for (const u of [o?.usage, o?.billing_usage, o?.last_response?.billing_usage]) {
    if (u?.type === 'generations' && typeof u.generations === 'number') return u.generations;
  }
  return null;
}
function loadManifest() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); }
  catch {
    return {
      name: 'ORBITAL PURGE Carnage pass', startedAt: new Date().toISOString(),
      spec: 'orbital-purge/tools/pixellab-carnage.mjs',
      balance: { previousBalance: PREVIOUS_BALANCE, startingGenerations: null, lastSeenGenerations: null, spent: null },
      assets: {}, files: [],
    };
  }
}
function saveManifest() { manifest.updatedAt = new Date().toISOString(); writeJson(META_FILE, manifest); }
function flattenFiles(files) {
  const out = [];
  const visit = (v, hint = '') => {
    if (!v) return;
    if (Array.isArray(v)) { for (const x of v) visit(x, hint); return; }
    if (typeof v === 'string') { if (/^https?:\/\//i.test(v)) out.push({ name: hint || path.basename(new URL(v).pathname), url: v }); return; }
    if (typeof v === 'object') {
      const url = v.url || v.download_url || v.href || v.link;
      const name = v.name || v.filename || v.file_name || hint;
      if (url && typeof url === 'string') out.push({ name, url });
      else for (const [k, c] of Object.entries(v)) visit(c, k);
    }
  };
  visit(files);
  return out;
}
function cleanJob(job) { return JSON.parse(JSON.stringify(job, (key, value) => key === 'base64' ? '<omitted>' : value)); }

const manifest = loadManifest();
manifest.assets ??= {};
manifest.files ??= [];
function rebuildFiles() {
  manifest.files = [];
  for (const asset of Object.values(manifest.assets)) {
    for (const f of asset.files ?? []) if (/\.(png|gif)$/i.test(f.file)) manifest.files.push(f);
  }
}

function writeRuntimeModule() {
  const vfx = {};
  const map = { 'gore-burst': 'gore', 'blood-spurt': 'blood' };
  for (const [id, key] of Object.entries(map)) {
    const a = manifest.assets[id];
    if (!a || a.status !== 'completed') continue;
    const files = a.files ?? [];
    const jsonRel = files.find((f) => /\.json$/i.test(f.file))?.file;
    const pngRel = files.find((f) => /\.png$/i.test(f.file))?.file;
    if (!jsonRel || !pngRel) continue;
    const p = path.join(PIX_ROOT, jsonRel);
    if (!fs.existsSync(p)) continue;
    vfx[key] = { image: pngRel, meta: JSON.parse(fs.readFileSync(p, 'utf8')) };
  }
  const art = {
    bloodPool: 'carnage/art/blood-pool.png',
    weaponRipper: 'carnage/art/weapon-ripper.png',
    weaponGrinder: 'carnage/art/weapon-grinder.png',
  };
  const lines = [
    '// GENERATED by tools/pixellab-carnage.mjs — do not hand-edit.',
    '// VFX metadata is inlined so both the standalone build and Ember bundle use',
    '// the same Aseprite-style frame data without a runtime JSON fetch.',
    'export const CARNAGE_VFX = ' + JSON.stringify(vfx) + ';',
    'export const CARNAGE_ART = ' + JSON.stringify(art) + ';',
    '',
  ];
  fs.writeFileSync(RUNTIME_FILE, lines.join('\n'));
  return Object.keys(vfx).length;
}

async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance.startingGenerations ??= before.subscription?.generations ?? PREVIOUS_BALANCE;
  console.log('carnage pass balance before', before.subscription?.generations);
  for (const spec of selected) {
    let rec = manifest.assets[spec.id];
    if (spec.kind === 'pixen') {
      if (rec?.status === 'completed' && fs.existsSync(path.join(PIX_ROOT, spec.output))) { console.log('skip', spec.id); continue; }
      console.log('pixen start', spec.id);
      const res = await pixellab('POST', '/create-image-pixen', { body: spec.request });
      const buf = decodeBase64Image(res.image);
      const out = path.join(PIX_ROOT, spec.output);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, buf);
      manifest.assets[spec.id] = {
        title: spec.title, kind: 'pixen', status: 'completed', output: spec.output,
        files: [{ file: spec.output, bytes: buf.length, sha256: sha(buf), ...pngSize(buf) }],
        usageGenerations: usageGens(res) ?? 1, generatedAt: new Date().toISOString(), seed: spec.request.seed,
        prompt: spec.request.description,
      };
      rebuildFiles(); saveManifest();
      console.log('pixen done', spec.id, pngSize(buf), usageGens(res) ?? 1);
    } else {
      if (rec?.status === 'completed' && rec.files?.length && rec.files.every((f) => fs.existsSync(path.join(PIX_ROOT, f.file)))) {
        console.log('skip', spec.id);
        continue;
      }
      let started;
      let resumable = rec?.status === 'processing' && rec?.providerJobId;
      if (resumable) {
        started = { background_job_id: rec.providerJobId };
        console.log('vfx resume', spec.id, started.background_job_id);
      } else {
        started = await pixellab('POST', '/vfx', { body: { ...spec.request, artist: 'lite' } });
        console.log('vfx submit', spec.id, started.background_job_id, 'quoted', started.quoted_generations);
        manifest.assets[spec.id] = {
          title: spec.title, kind: 'vfx', status: 'processing', providerJobId: started.background_job_id,
          quotedGenerations: started.quoted_generations, submittedAt: new Date().toISOString(), prompt: spec.request.description,
        };
        saveManifest();
      }
      const job = await waitForJob(started.background_job_id, { timeoutMs: 600000, intervalMs: 5000 });
      const lr = job.last_response || {};
      const links = flattenFiles(lr.files);
      const saved = [];
      for (const f of links) {
        const safeName = path.basename(f.name || new URL(f.url).pathname);
        if (!/\.(png|gif|json)$/i.test(safeName)) continue;
        const rel = `carnage/vfx/${spec.id}/${safeName}`;
        const out = path.join(PIX_ROOT, rel);
        const data = await downloadFile(f.url, out);
        saved.push({ file: rel, bytes: data.length, sha256: sha(data), ...(/\.(png|gif)$/i.test(safeName) ? pngSize(data) : {}) });
      }
      const jobRel = `carnage/jobs/${started.background_job_id}.json`;
      writeJson(path.join(PIX_ROOT, jobRel), cleanJob(job));
      manifest.assets[spec.id] = {
        title: spec.title, kind: 'vfx', status: 'completed', providerJobId: started.background_job_id,
        usageGenerations: usageGens(job, lr) ?? (lr.billing_charged ? lr.quoted_generations : null),
        generatedAt: new Date().toISOString(), files: saved, jobFile: jobRel,
        effectId: lr.effect_id ?? null, frames: lr.frames ?? null, fps: lr.fps ?? null, loop: lr.loop ?? null,
        canvas: lr.canvas ?? null, anchor: lr.anchor ?? null, prompt: spec.request.description,
      };
      rebuildFiles(); saveManifest();
      console.log('vfx done', spec.id, saved.map((f) => path.basename(f.file)).join(', '));
    }
  }
  await new Promise((r) => setTimeout(r, 1500));
  const after = await pixellab('GET', '/balance');
  const start = manifest.balance.startingGenerations;
  manifest.balance.lastSeenGenerations = after.subscription?.generations ?? null;
  manifest.balance.spent = Number.isFinite(start) && Number.isFinite(after.subscription?.generations)
    ? Number((start - after.subscription.generations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString();
  rebuildFiles(); saveManifest();
  const count = writeRuntimeModule();
  console.log(`Done. runtime vfx ${count}; balance ${after.subscription?.generations}; pass spent ${manifest.balance.spent}`);
}
main().catch((error) => { console.error(error?.stack || error); try { saveManifest(); } catch {} process.exit(1); });
