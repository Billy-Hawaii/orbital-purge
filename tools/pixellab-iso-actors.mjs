#!/usr/bin/env node
// Generate 8-direction isometric actor animation frames with POST /animate-with-text-v3.
// Stage 1: player (the verified iso stills come from edit-image-pixen + generate-8-rotations-v3).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'iso', 'actors', 'manifest.json');
const DIRS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
const STATES = [
  { id: 'idle', frames: 4, fps: 6, loop: true }, { id: 'move', frames: 6, fps: 12, loop: true },
  { id: 'attack', frames: 8, fps: 11, loop: false }, { id: 'defend', frames: 4, fps: 14, loop: false },
  { id: 'hit', frames: 4, fps: 22, loop: false }, { id: 'death', frames: 4, fps: 9, loop: false },
];
let slot = 0; for (const s of STATES) { s.slot = slot; slot += s.frames; }
const ACTORS = {
  player: { cell: 64, seed: 9900, prompts: {
    idle: 'standing alert and breathing calmly, shoulders and pulse rifle bobbing gently in a seamless idle loop',
    move: 'sprinting forward in a tactical run cycle with heavy boot strides and swinging pulse rifle',
    attack: 'firing the pulse rifle with a sharp muzzle flash, strong shoulder recoil and rapid recovery',
    defend: 'bracing behind the raised armored shoulder guard and absorbing an incoming hit',
    hit: 'jolting backward from a bullet impact, armor flashing as the body staggers briefly',
    death: 'collapsing heavily onto the ground after taking fatal damage, limbs going still',
  } },
};
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE isometric actor animation', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/animate-with-text-v3', states: STATES, dirs: DIRS, jobs: {}, actors: {} }; }
manifest.jobs ??= {}; manifest.actors ??= {};
const save = () => writeJson(META, manifest);
const frameDir = (actor, state, dir) => `iso/actors/${actor}/frames/${state}/${dir}`;
function framesFor(actor, state, dir) { const dirAbs = path.join(PIX, frameDir(actor, state, dir)); return fs.existsSync(dirAbs) ? fs.readdirSync(dirAbs).filter((n) => /^\d{2}\.png$/.test(n)).sort().map((n) => path.join(dirAbs, n)) : []; }
function pending(only) { const out = []; for (const actor of Object.keys(ACTORS)) { if (only && !only.has(actor)) continue; for (const st of STATES) for (const dir of DIRS) { const key = `${actor}:${st.id}:${dir}`; if (manifest.jobs[key]?.completedAt && framesFor(actor, st.id, dir).length === st.frames) continue; out.push({ actor, state: st, dir, key }); } } return out; }
async function main() {
  getApiKey();
  const onlyArg = process.argv.indexOf('--only'); const only = onlyArg >= 0 ? new Set(process.argv[onlyArg + 1].split(',')) : null;
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= {}; if (manifest.balance.startingGenerations == null) manifest.balance.startingGenerations = before.subscription?.generations ?? null;
  let todo = pending(only); console.log('iso actor jobs pending', todo.length, 'balance', before.subscription?.generations);
  while (todo.length) {
    const active = [];
    for (const item of todo) {
      const { actor, state, dir, key } = item; let rec = manifest.jobs[key];
      if (!rec?.jobId) {
        const stillRel = `iso/actors/${actor}/stills/${dir}.png`;
        const buf = fs.readFileSync(path.join(PIX, stillRel));
        const action = `${ACTORS[actor].prompts[state.id]}; ${state.loop ? 'smooth seamless loop, ' : ''}the sprite faces isometric screen direction ${dir}; keep the exact same 2:1 isometric 3/4 view, ivory-orange armor design, dark ground diamond footprint, pixel scale, palette and transparent background.`;
        const body = { first_frame: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, action, frame_count: state.frames, seed: ACTORS[actor].seed + state.slot * 10 + DIRS.indexOf(dir), no_background: true };
        const r = await pixellab('POST', '/animate-with-text-v3', { body });
        rec = manifest.jobs[key] = { actor, state: state.id, dir, frames: state.frames, jobId: r.background_job_id, seed: body.seed, submittedAt: new Date().toISOString(), request: { action, frame_count: state.frames, seed: body.seed, no_background: true } };
        save(); console.log('submitted', key, rec.jobId);
      }
      if (!manifest.jobs[key].completedAt) active.push(item);
      if (active.length >= 8) break;
    }
    if (!active.length) { await new Promise((r) => setTimeout(r, 4000)); continue; }
    await Promise.all(active.map(async ({ actor, state, dir, key }) => {
      const rec = manifest.jobs[key]; const job = await waitForJob(rec.jobId, { timeoutMs: 720000, intervalMs: 5000 });
      const raw = job.last_response?.images || []; const images = raw.length === state.frames + 1 ? raw.slice(1) : raw;
      if (images.length !== state.frames) throw new Error(`${key}: expected ${state.frames} frames, got ${raw.length}`);
      const dirAbs = path.join(PIX, frameDir(actor, state.id, dir)); fs.mkdirSync(dirAbs, { recursive: true });
      const files = [];
      for (const [i, im] of images.entries()) { const buf = decodeBase64Image(im); const rel = `${frameDir(actor, state.id, dir)}/${String(i).padStart(2, '0')}.png`; fs.writeFileSync(path.join(PIX, rel), buf); files.push({ file: rel, bytes: buf.length, sha256: sha(buf) }); }
      Object.assign(rec, { completedAt: new Date().toISOString(), usage: job.usage ?? null, files }); save(); console.log('frames done', key, images.length, 'usage', JSON.stringify(job.usage));
    }));
    todo = pending(only); console.log('remaining', todo.length);
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8));
  manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
