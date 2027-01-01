#!/usr/bin/env node
// Rebuild the four directional actor atlases with the current PixelLab v2
// animation endpoint (POST /animate-with-text-v3). Frames are generated from
// each character's existing cardinal still so shape/palette stay continuous.
// Result atlases keep the same filenames and pixel dimensions as before.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pixellab, waitForJob, getApiKey, decodeBase64Image } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX = path.join(ROOT, 'assets', 'pixellab');
const META = path.join(PIX, 'reanimate', 'manifest.json');
const DIRS = ['east', 'south', 'west', 'north'];
const DIRWORD = { east: 'right/east', south: 'toward the bottom/south', west: 'left/west', north: 'up/north' };
// 30 slots per direction = 3 rows of 10 in the existing combat atlases.
const STATES = [
  { id: 'idle', frames: 4, fps: 6, loop: true },
  { id: 'move', frames: 6, fps: 12, loop: true },
  { id: 'attack', frames: 8, fps: 11, loop: false },
  { id: 'defend', frames: 4, fps: 14, loop: false },
  { id: 'hit', frames: 4, fps: 22, loop: false },
  { id: 'death', frames: 4, fps: 9, loop: false },
];
let slot = 0; for (const s of STATES) { s.slot = slot; slot += s.frames; }
if (slot !== 30) throw new Error('frame budget must fill the 30-slot per-direction atlas block');
const ACTIONS = {
  player: { subject: 'Vanguard trooper in ivory and orange power armor with a pulse rifle', seed: 9100, prompts: {
    idle: 'standing alert and breathing calmly, shoulders and pulse rifle bobbing gently in a seamless idle loop',
    move: 'sprinting forward in a tactical run cycle with heavy boot strides and swinging pulse rifle',
    attack: 'firing the pulse rifle with a sharp muzzle flash, strong shoulder recoil and rapid recovery',
    defend: 'bracing behind the raised armored shoulder guard and absorbing an incoming hit',
    hit: 'jolting backward from a bullet impact, armor flashing as the body staggers briefly',
    death: 'collapsing heavily onto the ground after taking fatal damage, limbs going still',
  } },
  skitter: { subject: 'small feral Skitter alien with chitin plates, mandibles and four scuttling claws', seed: 9200, prompts: {
    idle: 'crouched low and twitching mandibles in a seamless menacing idle loop',
    move: 'scuttling rapidly forward on four clawed legs with a twitchy insectoid run cycle',
    attack: 'leaping into a rapid mandible and claw slash with a snap and quick recovery',
    defend: 'hunkering down, tucking its claws in and flaring chitin plates to absorb a hit',
    hit: 'jerking sideways from a bullet impact, chitin flashing and legs flailing briefly',
    death: 'curling onto its back and collapsing leg-over-leg after fatal damage',
  } },
  spitter: { subject: 'bloated Spitter alien with a glowing acid sac, spiny carapace and short legs', seed: 9300, prompts: {
    idle: 'pulsing its glowing acid sac and breathing heavily in a seamless idle loop',
    move: 'waddling forward with labored strides as its heavy acid sac sloshes side to side',
    attack: 'swelling up and spitting a pressurized glob of acid forward with a recoil and recovery',
    defend: 'hunkering behind its spiny carapace and pulling the acid sac in to absorb a hit',
    hit: 'reeling backward from a bullet impact, its acid sac flashing and body wobbling',
    death: 'deflating and slumping onto its side after fatal damage, final sickly twitch',
  } },
  brute: { subject: 'massive armored Brute alien with huge shoulders, heavy fists and a cracked carapace', seed: 9400, prompts: {
    idle: 'standing like a wall, shoulders rising and falling in a heavy seamless idle loop',
    move: 'stomping forward with heavy deliberate strides, shoulders rolling and fists swinging',
    attack: 'slamming a huge overhead fist down with a heavy impact, then recovering its guard',
    defend: 'planting its feet and covering its body with crossed armored forearms',
    hit: 'staggering back from a heavy impact, carapace flashing and head snapping sideways',
    death: 'toppling forward and crashing heavily onto the ground after fatal damage',
  } },
  shrieker: { subject: 'flying alien Shrieker wasp with dark indigo body, amber-orange wings, lime eyes and a sharp stinger', seed: 9500, prompts: {
    idle: 'hovering in place with rapidly fluttering amber wings, twitching stinger and bobbing body in a seamless aerial idle loop',
    move: 'flying forward with fast wing beats, body tilted into the dive and dangling legs trailing behind',
    attack: 'diving forward and driving its glowing stinger into the target, wings folding back and recoiling after the strike',
    defend: 'curling its thorax and folding its wings tightly around itself to absorb a hit',
    hit: 'knocked backward in mid-air, wings sparking and body tumbling briefly from a bullet impact',
    death: 'tumbling out of control with broken wings, curling its legs and dropping limply after fatal damage',
  } },
  burrower: { subject: 'huge burrowing alien worm-beetle with segmented charcoal chitin, a circular lime-toothed maw and heavy digging claws', seed: 9600, prompts: {
    idle: 'surface-risen and breathing heavily, maw flexing open and shut and digging claws twitching in a seamless menacing idle loop',
    move: 'crawling forward heavily with alternating digging claws and a swaying segmented body',
    attack: 'lunging upward and snapping its circular lime-toothed maw open wide with a heavy bite and recovery',
    defend: 'tucking its head down and curling its armored segmented body into a tight protective shell',
    hit: 'recoiling from a bullet impact with chitin plates flashing, body shuddering and claws flailing',
    death: 'convulsing and collapsing sideways, its maw gaping and claws going limp after fatal damage',
  } },
};
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
function load() { try { return JSON.parse(fs.readFileSync(META, 'utf8')); } catch { return { name: 'ORBITAL PURGE reanimated directional atlases', docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/animate-with-text-v3', states: STATES, dirs: DIRS, startedAt: new Date().toISOString(), jobs: {}, actors: {} }; } }
const manifest = load(); manifest.jobs ??= {}; manifest.actors ??= {};
const save = () => writeJson(META, manifest);
const abs = (rel) => path.join(PIX, rel);
const frameDir = (char, state, dir) => `reanimate/frames/${char}/${state}/${dir}`;
function framesFor(char, state, dir) {
  const info = manifest.jobs[`${char}:${state}:${dir}`];
  if (!info?.completedAt) return [];
  const dirAbs = abs(frameDir(char, state, dir));
  if (!fs.existsSync(dirAbs)) return [];
  return fs.readdirSync(dirAbs).filter((n) => /^\d{2}\.png$/.test(n)).sort().map((n) => path.join(dirAbs, n));
}
function pendingKeys(chars) {
  const out = [];
  for (const char of chars) for (const st of STATES) for (const dir of DIRS) {
    const key = `${char}:${st.id}:${dir}`;
    if (manifest.jobs[key]?.completedAt && framesFor(char, st.id, dir).length === st.frames) continue;
    out.push({ char, state: st, dir, key });
  }
  return out;
}
async function main() {
  getApiKey();
  const onlyArg = process.argv.indexOf('--only');
  const chars = onlyArg >= 0 ? process.argv[onlyArg + 1].split(',') : Object.keys(ACTIONS);
  const force = process.argv.includes('--force');
  const before = await pixellab('GET', '/balance');
  manifest.balance ??= { startingGenerations: before.subscription?.generations ?? null };
  manifest.balance.lastSeenGenerations = before.subscription?.generations ?? null;
  let pending = pendingKeys(chars);
  if (force) { for (const p of pending) delete manifest.jobs[p.key]; save(); }
  console.log('pending', pending.length, 'for', chars.join(','), 'balance', before.subscription?.generations);
  while (pending.length) {
    // Submit up to the Tier-1 limit of eight concurrent background jobs.
    const active = [];
    for (const p of pending) {
      let rec = manifest.jobs[p.key];
      if (!rec?.jobId) {
        const stillRel = `directions/${p.char}/stills/${p.dir}.png`;
        const buf = fs.readFileSync(abs(stillRel));
        const action = `${ACTIONS[p.char].prompts[p.state.id]}; ${p.state.loop ? 'smooth seamless loop, ' : ''}the sprite faces ${DIRWORD[p.dir]}; keep the exact same top-down pixel art proportions, palette, outlines and transparent background.`;
        const body = { first_frame: { type: 'base64', base64: buf.toString('base64'), format: 'png' }, action, frame_count: p.state.frames, seed: ACTIONS[p.char].seed + p.state.slot * 10 + DIRS.indexOf(p.dir), no_background: true };
        try {
          const started = await pixellab('POST', '/animate-with-text-v3', { body });
          rec = { char: p.char, state: p.state.id, dir: p.dir, frames: p.state.frames, jobId: started.background_job_id, seed: body.seed, submittedAt: new Date().toISOString(), request: { action, frame_count: p.state.frames, seed: body.seed, no_background: true } };
          manifest.jobs[p.key] = rec; save();
          console.log('submitted', p.key, rec.jobId);
        } catch (e) {
          if (e.status === 429) { console.log('concurrency limit; will retry after polling'); await new Promise((r) => setTimeout(r, 5000)); }
          else throw e;
        }
      }
      if (manifest.jobs[p.key]?.jobId) active.push(p);
      if (active.length >= 8) break;
    }
    if (!active.length) { await new Promise((r) => setTimeout(r, 4000)); continue; }
    await Promise.all(active.map(async (p) => {
      const rec = manifest.jobs[p.key];
      const job = await waitForJob(rec.jobId, { timeoutMs: 720000, intervalMs: 5000 });
      // v3 returns the supplied first frame plus the requested generated frames.
      // The reference frame is already in the stills folder, so keep the new frames.
      const rawImages = job.last_response?.images || [];
      const images = rawImages.length === p.state.frames + 1 ? rawImages.slice(1) : rawImages;
      if (images.length !== p.state.frames) throw new Error(`${p.key}: expected ${p.state.frames} frames, got ${images.length}`);
      const dirRel = frameDir(p.char, p.state.id, p.dir);
      fs.mkdirSync(abs(dirRel), { recursive: true });
      const files = [];
      for (const [i, image] of images.entries()) {
        const buf = decodeBase64Image(image);
        const rel = `${dirRel}/${String(i).padStart(2, '0')}.png`;
        fs.writeFileSync(abs(rel), buf);
        files.push({ file: rel, bytes: buf.length, sha256: sha(buf) });
      }
      rec.completedAt = new Date().toISOString();
      rec.usageGenerations = job.usage?.generations ?? null;
      rec.files = files;
      save();
      console.log('frames done', p.key, images.length, 'usage', rec.usageGenerations);
    }));
    pending = pendingKeys(chars);
    console.log('remaining', pending.length);
  }
  const bal = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = bal.subscription?.generations ?? null;
  manifest.balance.spent = manifest.balance.startingGenerations && manifest.balance.lastSeenGenerations ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString();
  save();
  console.log('done; balance', manifest.balance.lastSeenGenerations, 'new-pass spent', manifest.balance.spent);
}
main().catch((e) => { console.error(e?.stack || e); try { save(); } catch {} process.exit(1); });
