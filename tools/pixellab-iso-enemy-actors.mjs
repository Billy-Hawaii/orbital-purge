#!/usr/bin/env node
// Isometric enemy actors: edit-image-pixen iso reference -> generate-8-rotations-v3 ->
// 4 primary isometric screen directions (SE, SW, NW, NE) x 5 states via animate-with-text-v3.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'iso', 'actors', 'manifest.json');
const DIRS = ['SE', 'SW', 'NW', 'NE']; // primary isometric screen compass axes
const ALL_DIRS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
const RAW_MAP = { E: 1, SE: 0, S: 7, SW: 6, W: 5, NW: 4, N: 3, NE: 2 };
const STATES = [
  { id: 'idle', frames: 4, fps: 6, loop: true }, { id: 'move', frames: 6, fps: 12, loop: true },
  { id: 'attack', frames: 8, fps: 11, loop: false }, { id: 'hit', frames: 4, fps: 22, loop: false }, { id: 'death', frames: 4, fps: 9, loop: false },
];
let slot = 0; for (const s of STATES) { s.slot = slot; slot += s.frames; } // 26 slots
const ACTORS = {
  skitter: { cell: 48, seed: 10000, subject: 'small toxic lime-green alien skitter bug with six spiky legs, orange eyes and short mandibles, chitin plates, four scuttling claws', prompts: {
    idle: 'crouched low and twitching mandibles in a seamless menacing idle loop',
    move: 'scuttling rapidly forward on clawed legs with a twitchy insectoid run cycle',
    attack: 'leaping into a rapid mandible and claw slash with a snap and quick recovery',
    hit: 'jerking sideways from a bullet impact, chitin flashing and legs flailing briefly',
    death: 'curling onto its back and collapsing leg-over-leg after fatal damage',
  } },
  spitter: { cell: 64, seed: 10300, subject: 'hunched violet alien spitter bug with a glowing neon-green acid sac, long tubular snout, orange eyes and spiny carapace', prompts: {
    idle: 'pulsing its glowing acid sac and breathing heavily in a seamless idle loop',
    move: 'waddling forward with labored strides as its heavy acid sac sloshes side to side',
    attack: 'swelling up and spitting a pressurized glob of acid forward with a recoil and recovery',
    hit: 'reeling backward from a bullet impact, its acid sac flashing and body wobbling',
    death: 'deflating and slumping onto its side after fatal damage, final sickly twitch',
  } },
  brute: { cell: 96, seed: 10600, subject: 'massive ochre-brown armored brute beetle with huge curved scythe claws, glowing toxic-green vents on its back, six stocky legs and tiny orange eyes', prompts: {
    idle: 'standing like a wall, shoulders rising and falling in a heavy seamless idle loop',
    move: 'stomping forward with heavy deliberate strides, shoulders rolling and claws swinging',
    attack: 'slamming a huge overhead claw down with a heavy impact, then recovering its guard',
    hit: 'staggering back from a heavy impact, carapace flashing and head snapping sideways',
    death: 'toppling forward and crashing heavily onto the ground after fatal damage',
  } },
  shrieker: { cell: 64, seed: 10900, subject: 'flying alien Shrieker wasp-insect with dark indigo thorax, amber-orange translucent wings, lime glowing eyes, sharp stinger and thin dangling legs', prompts: {
    idle: 'hovering in place with rapidly fluttering amber wings, twitching stinger and bobbing body in a seamless aerial idle loop',
    move: 'flying forward with fast wing beats, body tilted into the dive and dangling legs trailing behind',
    attack: 'diving forward and driving its glowing stinger into the target, wings folding back and recoiling after the strike',
    hit: 'knocked backward in mid-air, wings sparking and body tumbling briefly from a bullet impact',
    death: 'tumbling out of control with broken wings, curling its legs and dropping limply after fatal damage',
  } },
  burrower: { cell: 80, seed: 11200, subject: 'huge burrowing alien worm-beetle with segmented charcoal-brown chitin plates, circular lime-toothed maw, heavy digging claws and glowing orange-lime vents along a ridged back', prompts: {
    idle: 'surface-risen and breathing heavily, maw flexing open and shut and digging claws twitching in a seamless menacing idle loop',
    move: 'crawling forward heavily with alternating digging claws and a swaying segmented body',
    attack: 'lunging upward and snapping its circular lime-toothed maw open wide with a heavy bite and recovery',
    hit: 'recoiling from a bullet impact with chitin plates flashing, body shuddering and claws flailing',
    death: 'convulsing and collapsing sideways, its maw gaping and claws going limp after fatal damage',
  } },
};
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
let manifest; try { manifest = JSON.parse(fs.readFileSync(META, 'utf8')); } catch { manifest = { name: 'ORBITAL PURGE isometric actor animation', jobs: {}, actors: {} }; }
manifest.jobs ??= {}; manifest.actors ??= {}; manifest.references ??= {}; manifest.rotations ??= {};
const save = () => writeJson(META, manifest);
const frameDir = (actor, state, dir) => `iso/actors/${actor}/frames/${state}/${dir}`;
const framesFor = (actor, state, dir) => { const d = path.join(PIX, frameDir(actor, state, dir)); return fs.existsSync(d) ? fs.readdirSync(d).filter((n) => /^\d{2}\.png$/.test(n)).sort() : []; };
async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= {}; if (manifest.balance.startingGenerations == null) manifest.balance.startingGenerations = before.subscription?.generations ?? null;
  for (const actor of Object.keys(ACTORS)) {
    const spec = ACTORS[actor]; const refRel = `iso/actors/${actor}/reference-iso.png`; const refAbs = path.join(PIX, refRel);
    // 1. isometric reference still from the original east still
    if (!fs.existsSync(refAbs)) {
      const srcRel = `directions/${actor}/stills/east.png`; const src = fs.readFileSync(path.join(PIX, srcRel));
      const description = `Re-render this ORBITAL PURGE enemy (${spec.subject}) as a polished 2:1 isometric 3/4 angled-view game sprite: camera pitched down about 30 degrees, showing the top/back and visible legs/boots or wings on a clean diamond ground footprint. It faces down-right (south-east) in a ready pose. Keep the exact same color palette, signature features, chunky proportions and crisp dark outline; soft key light from upper-left, richer pixel shading, transparent background, no text.`;
      console.log('reference', actor, src.readUInt32BE(16) + 'x' + src.readUInt32BE(20));
      const r = await pixellab('POST', '/edit-image-pixen', { body: { image: { type: 'base64', base64: src.toString('base64'), format: 'png' }, description, width: spec.cell, height: spec.cell, seed: spec.seed + 1, no_background: true } });
      const j = await waitForJob(r.background_job_id, { timeoutMs: 360000, intervalMs: 5000 });
      const im = decodeBase64Image(j.last_response.image); if (im.readUInt32BE(16) !== spec.cell || im.readUInt32BE(20) !== spec.cell) throw new Error(`${actor} reference dims`);
      fs.mkdirSync(path.dirname(refAbs), { recursive: true }); fs.writeFileSync(refAbs, im);
      manifest.references[actor] = { source: srcRel, image: refRel, jobId: r.background_job_id, usage: j.usage ?? null, description, bytes: im.length, sha256: sha(im), completedAt: new Date().toISOString() }; save(); console.log('  reference ok', actor, im.length);
    }
    // 2. eight generated rotations -> four primary isometric direction stills
    const stillsDir = path.join(PIX, 'iso', 'actors', actor, 'stills');
    if (DIRS.some((d) => !fs.existsSync(path.join(stillsDir, d + '.png')))) {
      const buf = fs.readFileSync(refAbs);
      const description = `${spec.subject}. High 2:1 isometric 3/4 angled view, camera pitched 30 degrees, chunky bold silhouette, dark outlines, soft light from upper-left.`;
      console.log('rotations', actor);
      const r = await pixellab('POST', '/generate-8-rotations-v3', { body: { first_frame: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, first_frame_direction: 'south-east', description, no_background: true, seed: spec.seed + 2 } });
      const j = await waitForJob(r.background_job_id, { timeoutMs: 360000, intervalMs: 5000 });
      const imgs = j.last_response.images || []; if (imgs.length !== 8) throw new Error(`${actor} rotations count ${imgs.length}`);
      const rawDir = path.join(PIX, 'iso', 'actors', actor, 'rotations'); fs.mkdirSync(rawDir, { recursive: true }); fs.mkdirSync(stillsDir, { recursive: true });
      for (const [i, im] of imgs.entries()) fs.writeFileSync(path.join(rawDir, `raw-${i}.png`), decodeBase64Image(im));
      for (const d of DIRS) fs.copyFileSync(path.join(rawDir, `raw-${RAW_MAP[d]}.png`), path.join(stillsDir, d + '.png'));
      manifest.rotations[actor] = { jobId: r.background_job_id, usage: j.usage ?? null, dirs: DIRS, dirToRaw: Object.fromEntries(DIRS.map((d) => [d, RAW_MAP[d]])), description, completedAt: new Date().toISOString() }; save(); console.log('  rotations ok', actor);
    }
  }
  // 3. animation jobs: 20 per actor, concurrency 8
  const todo = []; for (const actor of Object.keys(ACTORS)) for (const st of STATES) for (const dir of DIRS) { const key = `${actor}:${st.id}:${dir}`; if (manifest.jobs[key]?.completedAt && framesFor(actor, st.id, dir).length === st.frames) continue; todo.push({ actor, st, dir, key }); }
  console.log('animation jobs pending', todo.length);
  let queue = todo.slice();
  while (queue.length) {
    const active = [];
    for (const item of queue) {
      const { actor, st, dir, key } = item; let rec = manifest.jobs[key];
      if (!rec?.jobId) {
        const buf = fs.readFileSync(path.join(PIX, `iso/actors/${actor}/stills/${dir}.png`));
        const action = `${ACTORS[actor].prompts[st.id]}; ${st.loop ? 'smooth seamless loop, ' : ''}the sprite faces isometric screen direction ${dir}; keep the exact same 2:1 isometric 3/4 view, signature enemy colors and features, crisp dark outline, pixel scale, palette and transparent background.`;
        const body = { first_frame: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, action, frame_count: st.frames, seed: ACTORS[actor].seed + st.slot * 10 + ALL_DIRS.indexOf(dir), no_background: true };
        const r = await pixellab('POST', '/animate-with-text-v3', { body });
        rec = manifest.jobs[key] = { actor, state: st.id, dir, frames: st.frames, jobId: r.background_job_id, seed: body.seed, submittedAt: new Date().toISOString(), request: { action, frame_count: st.frames, seed: body.seed, no_background: true } };
        save(); console.log('submitted', key);
      }
      if (!rec.completedAt) active.push(item);
      if (active.length >= 8) break;
    }
    if (!active.length) { await new Promise((r) => setTimeout(r, 4000)); queue = queue.filter((it) => !manifest.jobs[it.key]?.completedAt); continue; }
    await Promise.all(active.map(async ({ actor, st, dir, key }) => {
      const rec = manifest.jobs[key]; const job = await waitForJob(rec.jobId, { timeoutMs: 720000, intervalMs: 5000 });
      const raw = job.last_response?.images || []; const images = raw.length === st.frames + 1 ? raw.slice(1) : raw; if (images.length !== st.frames) throw new Error(`${key}: expected ${st.frames}, got ${raw.length}`);
      const dirAbs = path.join(PIX, frameDir(actor, st.id, dir)); fs.mkdirSync(dirAbs, { recursive: true }); const files = [];
      for (const [i, im] of images.entries()) { const buf = decodeBase64Image(im); const rel = `${frameDir(actor, st.id, dir)}/${String(i).padStart(2, '0')}.png`; fs.writeFileSync(path.join(PIX, rel), buf); files.push({ file: rel, bytes: buf.length, sha256: sha(buf) }); }
      Object.assign(rec, { completedAt: new Date().toISOString(), usageGenerations: job.usage?.generations ?? null, files }); save(); console.log('frames done', key, images.length, JSON.stringify(job.usage));
    }));
    queue = queue.filter((it) => !manifest.jobs[it.key]?.completedAt); console.log('remaining', queue.length);
  }
  const bal = await pixellab('GET', '/balance'); manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null; manifest.balance.spent = Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)); manifest.balance.checkedAt = new Date().toISOString(); save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'spent since manifest start', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
