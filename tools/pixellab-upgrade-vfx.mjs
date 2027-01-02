// Round5 visual upgrade pilot: five compact game-ready VFX with layered game packs.
// Uses artist "lite" + game_pack:true (quoted per effect), polls background jobs,
// downloads files, and records usage/balance in a resumable manifest.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pixellab, waitForJob, getApiKey } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets', 'pixellab', 'upgrade', 'vfx');
const META = path.join(ROOT, 'assets', 'pixellab', 'upgrade', 'vfx-manifest.json');
const sha = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');
const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
const writeJson = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };

const SPECS = [
  {
    id: 'arc-slash', name: 'upgrade-arc-slash', title: 'Arc slash', artist: 'lite',
    description: 'Top-down 3/4 view pixel-art close-combat slash effect: a razor-sharp crescent arc of pale cyan-white plasma with a hot orange-gold leading rim, sweeping left to right across a target point, trailing thin sparks and a short transparent afterglow. Strong clean silhouette, crisp pixels, transparent background. Tuned for the ORBITAL PURGE palette.',
  },
  {
    id: 'shrapnel-spark', name: 'upgrade-shrapnel-spark', title: 'Shrapnel sparks', artist: 'lite',
    description: 'Top-down 3/4 view pixel-art impact sparks: a compact burst of tiny hot ivory and yellow-orange sparks and a few flaming ember shards shooting radially outward from a hit point with short fading trails, brief bright flash at the center, transparent background. Crisp readable pixel art for a top-down shooter.',
  },
  {
    id: 'smoke-puff', name: 'upgrade-smoke-puff', title: 'Toxic smoke puff', artist: 'lite',
    description: 'Top-down 3/4 view pixel-art drifting smoke puff: a small rising cluster of thick charcoal-grey and muted olive-green toxic smoke billows with a faint sickly lime underlight, curling outward, translucent soft ragged edges and a few floating specks; transparent background, no fire, clean pixel art.',
  },
  {
    id: 'pickup-chime', name: 'upgrade-pickup-chime', title: 'Pickup chime', artist: 'lite',
    description: 'Top-down 3/4 view pixel-art pickup effect: a friendly upward burst of cyan and warm gold motes, three tiny orbiting diamond-shaped sparkles and a thin expanding ring rising from a collected item, clean luminous pixel art, transparent background, short duration, readable at 64px.',
  },
  {
    id: 'ember-burst', name: 'upgrade-ember-burst', title: 'Ember burst explosion', artist: 'lite',
    description: 'Top-down 3/4 view pixel-art compact explosion: a bright white-yellow core blasting into an orange and red fireball with a thin smoke ring, jagged flying embers and dark charcoal smoke fragments, strong circular silhouette, bright center fading to dark orange edges, transparent background, crisp chunky pixels for a top-down shooter.',
  },
];

const manifest = readJson(META, {
  name: 'ORBITAL PURGE upgrade VFX (PixelLab /vfx artist lite, game_pack:true)',
  docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/vfx', startedAt: new Date().toISOString(), assets: {},
});
manifest.assets ??= {};
const save = () => writeJson(META, manifest);

async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= {};
  manifest.balance.startingGenerations = before.subscription?.generations ?? null;
  manifest.balance.startingCreditsUsd = before.credits?.usd ?? null;
  save();
  for (const spec of SPECS) {
    let rec = manifest.assets[spec.id];
    if (!rec) {
      console.log('submit /vfx', spec.id, 'artist=lite game_pack=true');
      const body = { description: spec.description, artist: spec.artist, name: spec.name, game_pack: true };
      const r = await pixellab('POST', '/vfx', { body });
      rec = manifest.assets[spec.id] = {
        status: 'processing', title: spec.title, artist: spec.artist, gamePack: true,
        request: { name: spec.name, artist: spec.artist, game_pack: true, description: spec.description },
        jobId: r.background_job_id, effectId: r.effect_id ?? null,
        quotedGenerations: r.quoted_generations ?? null, submittedAt: new Date().toISOString(),
      };
      save();
      console.log(' queued', rec.jobId, 'quote', rec.quotedGenerations);
    }
    if (rec.status === 'completed') continue;
    const job = await waitForJob(rec.jobId, { timeoutMs: 900000, intervalMs: 5000 });
    const lr = job.last_response || {};
    const dir = path.join(OUT, spec.id);
    fs.mkdirSync(dir, { recursive: true });
    const files = [];
    for (const [name, url] of Object.entries(lr.files || {})) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${spec.id} ${name} download failed ${response.status}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      const relative = path.posix.join('assets/pixellab/upgrade/vfx', spec.id, name);
      const dest = path.join(ROOT, relative);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buffer);
      files.push({ name, file: relative, bytes: buffer.length, sha256: sha(buffer) });
    }
    Object.assign(rec, {
      status: 'completed', effectId: lr.effect_id ?? rec.effectId, usage: job.usage ?? null, files,
      result: { name: lr.name, canvas: lr.canvas, frames: lr.frames, fps: lr.fps, anchor: lr.anchor, message: lr.message, editUrl: lr.edit_url, conversation: lr.conversation },
    });
    save();
    console.log('completed', spec.id, lr.name, JSON.stringify(lr.canvas), lr.frames + ' frames', 'files', files.map((f) => f.name).join(', '), 'usage', JSON.stringify(job.usage));
  }
  const after = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = after.subscription?.generations ?? null;
  manifest.balance.lastSeenCreditsUsd = after.credits?.usd ?? null;
  manifest.balance.spent = manifest.balance.startingGenerations != null && manifest.balance.lastSeenGenerations != null
    ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString();
  save();
  console.log('done; remaining generations', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}

main().catch((error) => { console.error(error?.stack || error); try { save(); } catch {} process.exit(1); });
