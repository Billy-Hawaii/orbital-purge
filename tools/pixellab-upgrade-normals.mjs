// Round5 visual pilot: OpenGL normal maps for the four flat iso floor tile strips
// and the complete player idle strip (8 directions x 4 frames = 32 frames).
// All calls are lite (0.1 generation/call quoted); jobs are polled to completion.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pixellab, waitForJob, decodeBase64Image, getApiKey } from '../../tools/pixellab.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets', 'pixellab', 'upgrade', 'normals');
const META = path.join(OUT, 'manifest.json');
const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
const writeJson = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
const THEMES = ['bleeding-seam', 'bellworks', 'caldera-cistern', 'crown-rootworks'];
const SPECS = [
  ...THEMES.map((theme) => ({ id: `floor-${theme}`, source: path.join(OUT, 'sources', `floor-${theme}.png`), frames: 4, kind: 'iso', mode: 'lite', output: `floor-${theme}.png`, usage: 'iso floor tile strip' })),
  { id: 'player-idle', source: path.join(OUT, 'sources', 'player-idle.png'), frames: 32, kind: 'character', mode: 'lite', output: 'player-idle.png', usage: 'player idle 8 directions x 4 frames strip' },
];
const manifest = readJson(META, {
  name: 'ORBITAL PURGE upgrade normal maps (PixelLab /normal-map, OpenGL, lite)',
  docs: 'https://api.pixellab.ai/v2/docs', endpoint: '/normal-map', convention: 'opengl', assets: {},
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
      const buffer = fs.readFileSync(spec.source);
      const body = { image: { type: 'base64', base64: buffer.toString('base64'), format: 'png' }, frames: spec.frames, convention: 'opengl', mode: spec.mode, kind: spec.kind };
      console.log('submit /normal-map', spec.id, spec.mode, spec.kind, 'frames', spec.frames);
      const r = await pixellab('POST', '/normal-map', { body });
      rec = manifest.assets[spec.id] = {
        status: 'processing', usage: spec.usage, kind: spec.kind, mode: spec.mode, frames: spec.frames,
        convention: 'opengl', request: { frames: spec.frames, convention: 'opengl', mode: spec.mode, kind: spec.kind },
        source: path.relative(ROOT, spec.source).replaceAll('\\', '/'), jobId: r.background_job_id,
        quotedGenerations: r.quoted_generations ?? null, submittedAt: new Date().toISOString(),
      };
      save();
      console.log(' queued', rec.jobId, 'quote', rec.quotedGenerations);
    }
    if (rec.status === 'completed') continue;
    const job = await waitForJob(rec.jobId, { timeoutMs: 900000, intervalMs: 5000 });
    const lr = job.last_response || {};
    if (!lr.image) throw new Error(`${spec.id}: completed response has no image`);
    const outBytes = decodeBase64Image(lr.image);
    const relative = `assets/pixellab/upgrade/normals/${spec.output}`;
    fs.writeFileSync(path.join(ROOT, relative), outBytes);
    Object.assign(rec, {
      status: 'completed', usage: job.usage ?? rec.usage, output: relative, bytes: outBytes.length,
      look: lr.look ?? null, resultKeys: Object.keys(lr), width: lr.width ?? null, height: lr.height ?? null,
    });
    save();
    console.log('completed', spec.id, 'bytes', outBytes.length, 'usage', JSON.stringify(job.usage), 'look', JSON.stringify(lr.look));
  }
  const after = await pixellab('GET', '/balance');
  manifest.balance.lastSeenGenerations = after.subscription?.generations ?? null;
  manifest.balance.lastSeenCreditsUsd = after.credits?.usd ?? null;
  manifest.balance.spent = manifest.balance.startingGenerations != null ? Number((manifest.balance.startingGenerations - manifest.balance.lastSeenGenerations).toFixed(8)) : null;
  manifest.balance.checkedAt = new Date().toISOString();
  save();
  console.log('done; remaining', manifest.balance.lastSeenGenerations, 'spent', manifest.balance.spent);
}
main().catch((error) => { console.error(error?.stack || error); try { save(); } catch {} process.exit(1); });
