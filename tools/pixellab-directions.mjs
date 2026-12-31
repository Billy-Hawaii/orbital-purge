#!/usr/bin/env node
// Budget directional character pack for ORBITAL PURGE.
//
// Pipeline:
//   1. /generate-8-rotations-v3 from each original east-facing sprite (1-2 gens).
//      The returned array is [reference east, extra east, NE, N, NW, W, SW, S]
//      for this model/version; only the four cardinal frames are kept.
//   2. /animate-pixminimax at 8 frames, 4 cardinal directions per character.
//      64x64 = 1 generation/direction; the 96px brute = 2/direction.
//   3. Compose a horizontal spritesheet per character/direction and write
//      src/directional-assets.js for the renderer.
//
// Every request is recorded in assets/pixellab/directions/manifest.json.
// In-flight jobs resume from that manifest. Existing completed work is skipped.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { refreshDirectionalRuntime } from './write-directional-runtime.mjs';
import {
  pixellab, waitForJob, decodeBase64Image, getApiKey, logProgress, PixelLabError,
} from '../../tools/pixellab.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PIX_ROOT = path.join(ROOT, 'assets', 'pixellab');
const DIR_ROOT = path.join(PIX_ROOT, 'directions');
const META_FILE = path.join(DIR_ROOT, 'manifest.json');
const RUNTIME_FILE = path.join(ROOT, 'src', 'directional-assets.js');
const ORIGINAL_META = JSON.parse(fs.readFileSync(path.join(PIX_ROOT, 'manifest.json'), 'utf8'));
const ORIGINAL_START = Number(ORIGINAL_META.balance?.startingGenerations ?? 1137.220889337044);
const ART_PASS_LAST_SEEN = Number(ORIGINAL_META.balance?.lastSeenGenerations ?? 1115.220889337044);
const DIRS = ['east', 'south', 'west', 'north'];
const STILL_INDEX = { east: 0, north: 3, west: 5, south: 7 };
const DIR_WORD = { east: 'right', west: 'left', south: 'toward the viewer', north: 'away from the viewer' };

const CHARS = [
  {
    id: 'player', title: 'Vanguard trooper', size: 64, fps: 11, seed: 7101, animSeed: 7301,
    source: 'art/player.png',
    rotationPrompt: 'Vanguard trooper in ivory white and burnt-orange power armor, white helmet with orange visor, holding a compact dark grey pulse rifle. High top-down view, chunky bold silhouette, dark outlines.',
    subject: 'a Vanguard trooper in ivory white and burnt-orange power armor holding a dark grey pulse rifle',
    motion: 'A brisk, seamless eight-frame walking cycle in place, marching forward in its facing direction with alternating boot steps, a subtle up-and-down body bob and the rifle held steady in both hands. Stay centered, no turning, no sliding.',
    pose: 'upright combat-ready stance with the rifle held forward',
  },
  {
    id: 'skitter', title: 'Skitter', size: 48, fps: 15, seed: 7103, animSeed: 7302,
    source: 'art/skitter.png',
    rotationPrompt: 'Small fast alien insectoid bug with toxic lime and chartreuse carapace, low flat cockroach-like body, six spiky splayed legs, two glowing orange eyes and small mandibles. High top-down view, chunky bold silhouette, dark outlines.',
    subject: 'a small toxic lime-green alien skitter bug with six spiky legs, orange eyes and short mandibles',
    motion: 'A fast looping in-place scuttle: six splayed legs alternately stepping and pushing, low lime carapace bobbing forward and mandibles twitching. The insect stays centered and faces the same direction throughout; no turning, no sliding.',
    pose: 'low flat six-legged crawling stance',
  },
  {
    id: 'spitter', title: 'Spitter', size: 64, fps: 8, seed: 7104, animSeed: 7303,
    source: 'art/spitter.png',
    rotationPrompt: 'Hunched acid-spitting alien bug with a bulbous glowing neon-green acid sac on its back, dark violet and teal chitin shell, four bony legs, long tubular snout and orange eyes. High top-down view, chunky bold silhouette, dark outlines.',
    subject: 'a hunched violet alien spitter bug with a glowing neon-green acid sac, long tubular snout and orange eyes',
    motion: 'A heavy looping in-place crawl: four bony legs shuffle alternately, the bulbous glowing acid sac wobbles slightly and the snout bobs forward. The body stays centered and keeps facing the same direction; no turning, no sliding.',
    pose: 'hunched four-legged crouching stance with its tubular snout aimed forward',
  },
  {
    id: 'brute', title: 'Brute', size: 96, fps: 7, seed: 7105, animSeed: 7304,
    source: 'art/brute.png',
    rotationPrompt: 'Massive armored charging alien beetle brute with thick ochre-brown chitin plates, huge curved scythe claws, glowing toxic-green vents on its back, six stocky legs and tiny orange eyes. High top-down view, chunky bold silhouette, dark outlines.',
    subject: 'a massive ochre-brown armored brute beetle with huge curved scythe claws, glowing green vents and six stocky legs',
    motion: 'A slow heavy looping in-place march: six stocky legs stomp alternately, massive ochre shell sways and the huge curved scythe claws flex slightly. The bulky beetle stays centered and faces the same direction throughout; no turning, no sliding.',
    pose: 'wide heavy six-legged standing stance with its huge curved claws lowered forward',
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
const selectedChars = CHARS.filter((c) => !only || only.has(c.id));
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
function sha(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function pngSize(buf) {
  return buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : {};
}
function rel(abs) { return path.relative(PIX_ROOT, abs).split(path.sep).join('/'); }
function abs(relPath) { return path.join(PIX_ROOT, relPath); }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}
function loadManifest() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); }
  catch {
    return {
      name: 'ORBITAL PURGE directional character animation pack',
      pass: 'directional-enhancement',
      startedAt: new Date().toISOString(),
      sourceArtManifest: 'orbital-purge/assets/pixellab/manifest.json',
      budget: {
        originalArtPassStart: ORIGINAL_START,
        originalArtPassLastSeenBeforeThisPass: ART_PASS_LAST_SEEN,
        newPassStart: ART_PASS_LAST_SEEN,
        newPassLastSeen: null,
        newPassSpent: null,
      },
      directionMapping: {
        returnedArrayFromV3ForEastReference: ['east-source', 'east-generated', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south'],
        stillIndex: STILL_INDEX,
        note: 'Verified against named create-character-v3 pilot frames and all four contact sheets. Only cardinal directions are kept; the returned array does not include a separate south-east frame.',
      },
      characters: {},
      runs: [],
    };
  }
}
let manifest = loadManifest();
for (const spec of CHARS) {
  manifest.characters[spec.id] ??= {
    title: spec.title, source: spec.source, size: spec.size, fps: spec.fps,
    stills: {}, walk: {}, frameCounts: {}, animations: {},
  };
}
function cleanJob(job) {
  return JSON.parse(JSON.stringify(job, (key, value) => {
    if (key === 'base64') return '<omitted>';
    return value;
  }));
}
function saveJob(jobId, job) {
  const jobRel = `directions/jobs/${jobId}.json`;
  writeJson(abs(jobRel), cleanJob(job));
  return jobRel;
}
function saveManifest() { manifest.updatedAt = new Date().toISOString(); writeJson(META_FILE, manifest); }
function saveImage(relPath, buf) {
  const out = abs(relPath);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buf);
  const info = pngSize(buf);
  return { file: relPath, bytes: buf.length, sha256: sha(buf), ...info };
}
function fileRecord(relPath) {
  const buf = fs.readFileSync(abs(relPath));
  return { file: relPath, bytes: buf.length, sha256: sha(buf), ...pngSize(buf) };
}
function rebuildUploadFiles(ch) {
  // Runtime ships one compact atlas per character (32 source PNGs -> 4 HTTP
  // requests in the browser). Keep the individual stills/strips as source art.
  if (ch.combatAtlas?.file && fs.existsSync(abs(ch.combatAtlas.file))) {
    ch.files = [fileRecord(ch.combatAtlas.file)];
    return;
  }
  if (ch.atlas?.file && fs.existsSync(abs(ch.atlas.file))) {
    ch.files = [fileRecord(ch.atlas.file)];
    return;
  }
  const files = [];
  for (const dir of DIRS) if (ch.stills[dir] && fs.existsSync(abs(ch.stills[dir]))) files.push(fileRecord(ch.stills[dir]));
  for (const dir of DIRS) if (ch.walk[dir] && fs.existsSync(abs(ch.walk[dir]))) files.push(fileRecord(ch.walk[dir]));
  ch.files = files;
}
function refreshRuntimeModule() {
  return refreshDirectionalRuntime(manifest, RUNTIME_FILE);
}

function buildAtlas(spec, ch) {
  if (!DIRS.every((d) => ch.stills[d] && ch.walk[d])) return false;
  if (!DIRS.every((d) => ch.animations?.[d]?.status === 'completed')) return false;
  const outRel = `directions/${spec.id}/atlas.png`;
  const script = path.join(ROOT, 'tools', 'compose-character-atlas.py');
  const result = spawnSync('python', ['-X', 'utf8', script, '--root', DIR_ROOT, '--char', spec.id, '--out', abs(outRel)], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`compose character atlas failed: ${result.stderr || result.stdout || result.error}`);
  const meta = JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
  ch.atlas = {
    file: outRel, width: meta.width, height: meta.height, cellSize: meta.cellSize,
    columns: meta.columns, rows: meta.rows, frameCount: meta.frameCount,
    stillColumn: meta.stillColumn, walkColumnStart: meta.walkColumnStart,
    dirs: meta.dirs, bytes: fs.statSync(abs(outRel)).size,
    sha256: sha(fs.readFileSync(abs(outRel))),
  };
  rebuildUploadFiles(ch);
  saveManifest();
  console.log('atlas built', spec.id, `${meta.width}x${meta.height}`, 'cell', meta.cellSize, 'columns', meta.columns, 'rows', meta.rows);
  return true;
}

function selectStillsFromRaw(spec, ch) {
  for (const dir of DIRS) {
    const raw = ch.rotation.raw[STILL_INDEX[dir]];
    if (!raw) throw new Error(`${spec.id}: missing raw rotation ${STILL_INDEX[dir]} for ${dir}`);
    const src = abs(raw.file), dest = `directions/${spec.id}/stills/${dir}.png`;
    fs.mkdirSync(path.dirname(abs(dest)), { recursive: true });
    fs.copyFileSync(src, abs(dest));
    ch.stills[dir] = dest;
  }
  ch.rotation.stillIndex = { ...STILL_INDEX };
}

function pipelineRotation(spec, ch, jobId, job, imageDir) {
  const raw = [];
  const names = imageDir ? fs.readdirSync(imageDir).filter((n) => /^\d{2}\.png$/.test(n)).sort()
    : (job.last_response?.images || []).map((_, i) => null);
  for (let i = 0; i < 8; i++) {
    let buf;
    if (imageDir) buf = fs.readFileSync(path.join(imageDir, names[i]));
    else buf = decodeBase64Image(job.last_response.images[i]);
    raw.push({ index: i, ...saveImage(`directions/${spec.id}/rotations/raw-${i}.png`, buf) });
  }
  ch.rotation = {
    providerJobId: jobId, status: 'completed',
    usageGenerations: job.usage?.generations ?? null,
    seed: job.last_response?.seed ?? spec.seed,
    createdAt: job.created_at ?? new Date().toISOString(),
    raw,
  };
  saveJob(jobId, job);
  selectStillsFromRaw(spec, ch);
  manifest.directionMapping.returnedArrayFromV3ForEastReference = ['east-source', 'east-generated', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south'];
  manifest.directionMapping.stillIndex = STILL_INDEX;
  manifest.directionMapping.note = 'Verified against named create-character-v3 pilot frames and all four contact sheets. Only cardinal directions are kept; the returned array does not include a separate south-east frame.';
  saveManifest();
}

async function ensureRotation(spec, ch) {
  if (ch.rotation?.status === 'completed' && DIRS.every((d) => ch.stills[d] && fs.existsSync(abs(ch.stills[d])))) return;
  const apiKey = getApiKey();
  let jobId = ch.rotation?.providerJobId;
  if (!jobId) {
    const src = fs.readFileSync(path.join(PIX_ROOT, spec.source));
    const started = await pixellab('POST', '/generate-8-rotations-v3', { body: {
      first_frame: { type: 'base64', base64: src.toString('base64'), format: 'png' },
      first_frame_direction: 'east', description: spec.rotationPrompt, no_background: true, seed: spec.seed,
    }});
    jobId = started.background_job_id;
    ch.rotation = { providerJobId: jobId, status: 'processing', seed: spec.seed, submittedAt: new Date().toISOString() };
    saveManifest();
    console.log('rotation submitted', spec.id, jobId);
  } else {
    console.log('rotation resume', spec.id, jobId);
  }
  const job = await waitForJob(jobId, { timeoutMs: 600000, intervalMs: 5000 });
  pipelineRotation(spec, ch, jobId, job, null);
  console.log('rotation done', spec.id, 'usage', ch.rotation.usageGenerations);
}

function composeSheet(frames, outRel) {
  const script = path.join(ROOT, 'tools', 'compose-sprites.py');
  const result = spawnSync('python', ['-X', 'utf8', script, '--out', abs(outRel), ...frames], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`compose sprites failed: ${result.stderr || result.stdout || result.error}`);
  const meta = JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
  return { bytes: fs.statSync(abs(outRel)).size, sha256: sha(fs.readFileSync(abs(outRel))), ...meta };
}

function adoptAnimationFrames(spec, ch, dir, jobId, job, framesDir, usage, seed) {
  if (!ch.stills[dir]) throw new Error(`${spec.id}: still missing for ${dir}`);
  const frameNames = fs.readdirSync(framesDir).filter((n) => /^\d{2}\.png$/.test(n)).sort();
  if (frameNames.length < 8) throw new Error(`${spec.id}/${dir}: expected at least 8 frames, got ${frameNames.length}`);
  const frames = frameNames.map((n) => path.join(framesDir, n));
  const walkRel = `directions/${spec.id}/walk/${dir}.png`;
  const sheet = composeSheet(frames, walkRel);
  ch.walk[dir] = walkRel;
  ch.frameCounts[dir] = sheet.frames;
  ch.animations[dir] = {
    providerJobId: jobId, status: 'completed', usageGenerations: usage,
    frames: sheet.frames, frameWidth: sheet.frameWidth, frameHeight: sheet.frameHeight,
    fps: ch.fps, file: walkRel, bytes: sheet.bytes, sha256: sheet.sha256,
    width: sheet.width, height: sheet.height, seed,
    createdAt: job.created_at ?? new Date().toISOString(),
    jobFile: `directions/jobs/${jobId}.json`,
  };
  saveJob(jobId, job);
  rebuildUploadFiles(ch);
  saveManifest();
  console.log('animation done', spec.id, dir, `${sheet.frames} frames`, `${sheet.width}x${sheet.height}`, 'usage', usage);
}

async function ensureAnimation(spec, ch, dir) {
  if (ch.animations?.[dir]?.status === 'completed' && ch.walk[dir] && fs.existsSync(abs(ch.walk[dir]))) return;
  if (!ch.stills[dir]) throw new Error(`${spec.id}: still missing for ${dir}`);
  getApiKey();
  let rec = ch.animations?.[dir];
  let jobId = rec?.providerJobId;
  const seed = rec?.seed ?? (spec.animSeed * 100 + DIRS.indexOf(dir));
  if (!jobId) {
    const still = fs.readFileSync(abs(ch.stills[dir]));
    const started = await pixellab('POST', '/animate-pixminimax', { body: {
      first_frame: { type: 'base64', base64: still.toString('base64'), format: 'png' },
      description: `${spec.motion} The sprite faces ${DIR_WORD[dir]}.`,
      frame_count: 8, seed, no_background: true,
      direction: dir, view: 'high top-down', subject_description: spec.subject,
      initial_pose: `${spec.pose}, facing ${DIR_WORD[dir]}`,
      enhance_prompt: false,
    }});
    jobId = started.background_job_id;
    rec = { providerJobId: jobId, status: 'processing', seed, submittedAt: new Date().toISOString() };
    ch.animations[dir] = rec;
    saveManifest();
    console.log('animation submitted', spec.id, dir, jobId);
  } else {
    console.log('animation resume', spec.id, dir, jobId);
  }
  const job = await waitForJob(jobId, { timeoutMs: 720000, intervalMs: 5000 });
  const images = job.last_response?.images || [];
  if (images.length < 8) throw new PixelLabError(`animation ${spec.id}/${dir}: expected images, got ${images.length}`);
  const tmpDir = path.join(ROOT, '..', '.tmp', 'op-direction-frames', spec.id, dir);
  fs.mkdirSync(tmpDir, { recursive: true });
  for (const [i, im] of images.entries()) fs.writeFileSync(path.join(tmpDir, `${String(i).padStart(2, '0')}.png`), decodeBase64Image(im));
  adoptAnimationFrames(spec, ch, dir, jobId, job, tmpDir, job.usage?.generations ?? null, seed);
}

// The exploratory pilot outputs were verified by contact sheet and then
// promoted here so their paid generations are not wasted or repeated.
function importPilots() {
  const jobsDir = path.join(ROOT, '..', '.tmp');
  const imported = [];
  const folders = { player: 'op-rotation-pilot', skitter: 'op-rot-skitter', spitter: 'op-rot-spitter', brute: 'op-rot-brute' };
  const jobFiles = { player: 'op-rotation-pilot-job.json', skitter: 'op-rot-skitter-job.json', spitter: 'op-rot-spitter-job.json', brute: 'op-rot-brute-job.json' };
  for (const spec of CHARS) {
    const ch = manifest.characters[spec.id];
    if (flags.only && !only.has(spec.id)) continue;
    if (ch.rotation?.status === 'completed' && ch.stills.east) continue;
    const imageDir = path.join(jobsDir, folders[spec.id]);
    const jobFile = path.join(jobsDir, jobFiles[spec.id]);
    if (!fs.existsSync(imageDir) || !fs.existsSync(jobFile)) continue;
    const job = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
    pipelineRotation(spec, ch, job.id, job, imageDir);
    imported.push(`${spec.id}:rotation:${job.id}`);
  }
  const ch = manifest.characters.player;
  if ((!flags.only || only.has('player')) && !ch.animations.east) {
    const framesDir = path.join(jobsDir, 'op-animation-pilot');
    const jobFile = path.join(jobsDir, 'op-animation-pilot-job.json');
    if (fs.existsSync(framesDir) && fs.existsSync(jobFile)) {
      const job = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
      adoptAnimationFrames(CHARS[0], ch, 'east', job.id, job, framesDir, job.usage?.generations ?? null, job.last_response?.seed ?? 7201);
      imported.push(`player:east-animation:${job.id}`);
    }
  }
  // Record the unused classification/pilot costs explicitly; they are still
  // included in the overall balance delta.
  manifest.exploration ??= {
    visionDirectionChecksGenerations: 0.56682,
    unusedCharacterPilot: {
      characterId: 'bbc5b4f6-2357-4330-bc79-c9627ee7a14e',
      jobId: '4f7b1431-ab99-4081-8b22-62e340b847a9',
      usageGenerations: 1,
      note: 'Named-direction quality/order check. The regenerated 4-way set was lower detail than the 8-rotation v3 frames, so it was not shipped.',
    },
  };
  for (const spec of CHARS) {
    const ch2 = manifest.characters[spec.id];
    if (ch2.rotation?.status === 'completed') rebuildUploadFiles(ch2);
  }
  if (imported.length) {
    manifest.runs ??= [];
    manifest.runs.push({ at: new Date().toISOString(), event: 'promoted verified pilot outputs', imported });
  }
  saveManifest();
  return imported;
}

async function main() {
  fs.mkdirSync(DIR_ROOT, { recursive: true });
  const imported = importPilots();
  if (imported.length) console.log('imported pilots:', imported.join(', '));
  if (flags['import-only']) { saveManifest(); console.log('runtime module entries:', refreshRuntimeModule()); return; }
  getApiKey();
  const before = await pixellab('GET', '/balance');
  console.log('balance before', before.subscription?.generations);
  for (const spec of selectedChars) {
    const ch = manifest.characters[spec.id];
    await ensureRotation(spec, ch);
    rebuildUploadFiles(ch);
    saveManifest();
  }
  // Submit/poll each character's four directions in parallel (one wave per
  // character) to stay gentle on the API while still finishing promptly.
  for (const spec of selectedChars) {
    const ch = manifest.characters[spec.id];
    await Promise.all(DIRS.map((dir) => ensureAnimation(spec, ch, dir)));
    rebuildUploadFiles(ch);
    buildAtlas(spec, ch);
    saveManifest();
  }
  const after = await pixellab('GET', '/balance');
  const start = manifest.budget.newPassStart ?? ART_PASS_LAST_SEEN;
  manifest.budget.newPassLastSeen = after.subscription?.generations ?? null;
  manifest.budget.newPassSpent = Number.isFinite(manifest.budget.newPassLastSeen)
    ? Number((start - manifest.budget.newPassLastSeen).toFixed(8)) : null;
  manifest.budget.checkedAt = new Date().toISOString();
  const entries = refreshRuntimeModule();
  rebuildUploadFilesForAll();
  manifest.runs ??= [];
  manifest.runs.push({ at: new Date().toISOString(), event: 'direction pass run', only: only ? [...only] : null, balanceBefore: before.subscription?.generations ?? null, balanceAfter: after.subscription?.generations ?? null, runtimeEntries: entries });
  saveManifest();
  console.log(`Done. runtime entries ${entries}; balance ${after.subscription?.generations}; pass spent ${manifest.budget.newPassSpent}`);
}
function rebuildUploadFilesForAll() {
  for (const spec of CHARS) rebuildUploadFiles(manifest.characters[spec.id]);
}

try {
  await main();
} catch (error) {
  console.error(error?.stack || error);
  try { saveManifest(); } catch {}
  process.exit(1);
}
