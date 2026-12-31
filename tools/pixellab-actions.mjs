#!/usr/bin/env node
// Second animation pass for ORBITAL PURGE: one attack and one defensive
// animation per actor, in all four cardinal directions, using PixMiniMax.
// 32 jobs (8 frames attack / 4 frames defend), then one combat atlas per actor.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pixellab, waitForJob, decodeBase64Image, getApiKey, logProgress } from '../../tools/pixellab.mjs';
import { refreshDirectionalRuntime } from './write-directional-runtime.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX_ROOT = path.join(ROOT, 'assets', 'pixellab');
const DIR_ROOT = path.join(PIX_ROOT, 'directions');
const META_FILE = path.join(DIR_ROOT, 'manifest.json');
const RUNTIME_FILE = path.join(ROOT, 'src', 'directional-assets.js');
const DIRS = ['east', 'south', 'west', 'north'];
const DIR_WORD = { east: 'right', west: 'left', south: 'toward the viewer', north: 'away from the viewer' };

const CHARS = [
  {
    id: 'player', subject: 'a Vanguard trooper in ivory white and burnt-orange power armor holding a dark grey pulse rifle',
    attackFps: 12, defendFps: 16, attackPose: 'braced upright firing stance with the rifle shouldered',
    defendPose: 'upright defensive guard stance ready to dodge',
    attack: 'A punchy aimed rifle burst in place: the trooper braces, the pulse rifle shoulders and fires a short burst with visible muzzle flash and recoil, then settles back into a ready stance. Loopable firing cycle; stay centered, keep facing the same direction, no turning.',
    defend: 'A quick evasive defensive brace in place: the trooper drops low, twists the armored shoulder and rifle up to guard the visor, pushes off one boot, then returns to ready. Fast punchy evasive motion; centered, no turning.',
  },
  {
    id: 'skitter', subject: 'a small toxic lime-green alien skitter bug with six spiky legs, orange eyes and short mandibles',
    attackFps: 14, defendFps: 16, attackPose: 'low crawling stance ready to bite',
    defendPose: 'low alert crawling stance with legs splayed',
    attack: 'A vicious short bite lunge: mandibles snap open and shut, front legs lift and the lime body rocks forward toward its target, then pulls back to ready. Fast looping attack; stay centered, keep facing the same direction, no turning.',
    defend: 'A defensive hunker: the six legs curl inward, the low lime shell flattens toward the ground, the head tucks under the carapace for a guarded beat, then reopens. Centered, no turning.',
  },
  {
    id: 'spitter', subject: 'a hunched violet alien spitter bug with a glowing neon-green acid sac, long tubular snout and orange eyes',
    attackFps: 10, defendFps: 12, attackPose: 'hunched acid-ready stance with its tubular snout aimed forward',
    defendPose: 'upright hunched defensive stance',
    attack: 'An acid spit: the body rears back, the glowing green acid sac swells and pulses brighter, the tubular snout rears and snaps forward as it expels acid, then settles. Loopable attack; stay centered, keep facing the same direction, no turning.',
    defend: 'A defensive tuck: the four legs fold closer, the body hunkers under the glowing green sac, the snout lowers and the violet shell braces for impact, then returns. Centered, no turning.',
  },
  {
    id: 'brute', subject: 'a massive ochre-brown armored brute beetle with huge curved scythe claws, glowing green vents and six stocky legs',
    attackFps: 10, defendFps: 10, attackPose: 'heavy wide stance with huge curved claws raised',
    defendPose: 'wide planted guard stance',
    attack: 'A heavy charging claw attack: the head and huge curved scythe claws lower, the claws sweep forward, the massive ochre shell lunges with a stomping rush then recovers. Powerful looping attack; stay centered, keep facing the same direction, no turning.',
    defend: 'A heavy defensive brace: the six legs plant wide, huge curved claws pull in across the face, the head lowers behind thick ochre armor while green vents flare, then it rises back. Braced hold; centered, no turning.',
  },
];
const ACTIONS = [
  { id: 'attack', frameCount: 8, seedBase: 81000 },
  { id: 'defend', frameCount: 4, seedBase: 82000 },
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
const selected = CHARS.filter((c) => !only || only.has(c.id));
function sha(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function pngSize(buf) { return buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : {}; }
function abs(rel) { return path.join(PIX_ROOT, rel); }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); }
function cleanJob(job) { return JSON.parse(JSON.stringify(job, (key, value) => key === 'base64' ? '<omitted>' : value)); }
function saveJob(jobId, job) { const rel = `directions/jobs/${jobId}.json`; writeJson(abs(rel), cleanJob(job)); return rel; }
function fileRecord(rel) { const buf = fs.readFileSync(abs(rel)); return { file: rel, bytes: buf.length, sha256: sha(buf), ...pngSize(buf) }; }
function saveManifest() { manifest.updatedAt = new Date().toISOString(); writeJson(META_FILE, manifest); }
function compose(frames, outRel) {
  const script = path.join(ROOT, 'tools', 'compose-sprites.py');
  const r = spawnSync('python', ['-X', 'utf8', script, '--out', abs(outRel), ...frames], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`compose action strip failed: ${r.stderr || r.stdout || r.error}`);
  return JSON.parse(r.stdout.trim().split(/\r?\n/).at(-1));
}

const manifest = JSON.parse(fs.readFileSync(META_FILE, 'utf8'));

async function ensureAction(spec, ch, action, dir) {
  const charIndex = CHARS.findIndex((c) => c.id === spec.id);
  const dirIndex = DIRS.indexOf(dir);
  ch.actions ??= {};
  ch.actions[action.id] ??= { frameCount: action.frameCount, fps: spec[`${action.id}Fps`], dirs: {} };
  const rec = ch.actions[action.id].dirs[dir];
  if (rec?.status === 'completed' && rec.file && fs.existsSync(abs(rec.file))) return;
  const stillPath = ch.stills?.[dir];
  if (!stillPath) throw new Error(`${spec.id}: missing ${dir} still — run pixellab-directions first`);
  let jobId = rec?.providerJobId;
  const seed = rec?.seed ?? action.seedBase + charIndex * 100 + dirIndex;
  if (!jobId) {
    const src = fs.readFileSync(abs(stillPath));
    const started = await pixellab('POST', '/animate-pixminimax', { body: {
      first_frame: { type: 'base64', base64: src.toString('base64'), format: 'png' },
      description: `${spec[action.id]} The sprite faces ${DIR_WORD[dir]}.`,
      frame_count: action.frameCount, seed, no_background: true,
      direction: dir, view: 'high top-down', subject_description: spec.subject,
      initial_pose: `${spec[`${action.id}Pose`]}, facing ${DIR_WORD[dir]}`,
      enhance_prompt: false,
    }});
    jobId = started.background_job_id;
    ch.actions[action.id].dirs[dir] = { providerJobId: jobId, status: 'processing', seed, submittedAt: new Date().toISOString() };
    saveManifest();
    console.log('action submitted', spec.id, action.id, dir, jobId);
  } else {
    console.log('action resume', spec.id, action.id, dir, jobId);
  }
  const job = await waitForJob(jobId, { timeoutMs: 720000, intervalMs: 5000 });
  const images = job.last_response?.images || [];
  if (images.length < 4) throw new Error(`action ${spec.id}/${action.id}/${dir}: expected images, got ${images.length}`);
  const tmpDir = path.join(ROOT, '..', '.tmp', 'op-action-frames', spec.id, action.id, dir);
  fs.mkdirSync(tmpDir, { recursive: true });
  const frames = [];
  for (const [i, im] of images.entries()) {
    const p = path.join(tmpDir, `${String(i).padStart(2, '0')}.png`);
    fs.writeFileSync(p, decodeBase64Image(im)); frames.push(p);
  }
  const outRel = `directions/${spec.id}/actions/${action.id}/${dir}.png`;
  const sheet = compose(frames, outRel);
  saveJob(jobId, job);
  ch.actions[action.id].dirs[dir] = {
    providerJobId: jobId, status: 'completed', seed, usageGenerations: job.usage?.generations ?? null,
    frames: images.length, frameWidth: sheet.frameWidth, frameHeight: sheet.frameHeight,
    width: sheet.width, height: sheet.height, file: outRel,
    bytes: fs.statSync(abs(outRel)).size, sha256: sha(fs.readFileSync(abs(outRel))),
    fps: ch.actions[action.id].fps, createdAt: job.created_at ?? new Date().toISOString(),
    jobFile: `directions/jobs/${jobId}.json`,
  };
  saveManifest();
  console.log('action done', spec.id, action.id, dir, `${images.length} frames`, 'usage', job.usage?.generations);
}

function buildCombatAtlas(spec, ch) {
  const allDone = ACTIONS.every((a) => DIRS.every((d) => ch.actions?.[a.id]?.dirs?.[d]?.status === 'completed'));
  if (!allDone) return;
  const outRel = `directions/${spec.id}/combat-atlas.png`;
  const script = path.join(ROOT, 'tools', 'compose-combat-atlas.py');
  const r = spawnSync('python', ['-X', 'utf8', script, '--root', DIR_ROOT, '--char', spec.id, '--out', abs(outRel)], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`compose combat atlas failed: ${r.stderr || r.stdout || r.error}`);
  const meta = JSON.parse(r.stdout.trim().split(/\r?\n/).at(-1));
  ch.combatAtlas = {
    file: outRel, width: meta.width, height: meta.height, cellSize: meta.cellSize,
    columns: meta.columns, rows: meta.rows, dirs: meta.dirs, states: meta.states,
    bytes: fs.statSync(abs(outRel)).size, sha256: sha(fs.readFileSync(abs(outRel))),
  };
  ch.files = [fileRecord(outRel)];
  saveManifest();
  console.log('combat atlas built', spec.id, `${meta.width}x${meta.height}`, 'columns', meta.columns, 'rows', meta.rows);
}

async function main() {
  getApiKey();
  const before = await pixellab('GET', '/balance');
  manifest.actionBudget ??= { startingGenerations: before.subscription?.generations ?? null, startedAt: new Date().toISOString() };
  console.log('action pass balance before', before.subscription?.generations);
  for (const spec of selected) {
    const ch = manifest.characters[spec.id];
    if (!ch) throw new Error(`No directional manifest entry for ${spec.id}`);
    for (const action of ACTIONS) {
      // Four directional jobs per action, generous spacing between waves.
      await Promise.all(DIRS.map((dir) => ensureAction(spec, ch, action, dir)));
    }
    buildCombatAtlas(spec, ch);
  }
  await new Promise((r) => setTimeout(r, 1500));
  const after = await pixellab('GET', '/balance');
  const start = manifest.actionBudget.startingGenerations ?? before.subscription?.generations;
  manifest.actionBudget.lastSeenGenerations = after.subscription?.generations ?? null;
  manifest.actionBudget.spent = Number.isFinite(start) && Number.isFinite(after.subscription?.generations)
    ? Number((start - after.subscription.generations).toFixed(8)) : null;
  manifest.actionBudget.checkedAt = new Date().toISOString();
  const entries = refreshDirectionalRuntime(manifest, RUNTIME_FILE);
  manifest.runs ??= [];
  manifest.runs.push({ at: new Date().toISOString(), event: 'attack + defend pass', only: only ? [...only] : null, balanceBefore: before.subscription?.generations ?? null, balanceAfter: after.subscription?.generations ?? null, runtimeEntries: entries });
  saveManifest();
  console.log(`Done. runtime entries ${entries}; balance ${after.subscription?.generations}; action pass spent ${manifest.actionBudget.spent}`);
}
main().catch((error) => { console.error(error?.stack || error); try { saveManifest(); } catch {} process.exit(1); });
