#!/usr/bin/env node
// Bundle ORBITAL PURGE into a single Ember script document, upload PixelLab
// assets + VFX, validate and publish to the supplied Ember host.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '..');
const STATE_FILE = path.join(REPO, '.ember-orbital-build.json');
const TOKEN_FILE = path.join(REPO, '.ember-orbital-token.json');
const ORIGIN = (process.env.EMBER_BASE ?? 'https://47.79.253.61.nip.io').replace(/\/$/, '');
const SLUG = process.env.ORBITAL_SLUG ?? 'orbital-purge';
const PROJECT_NAME = 'Orbital Purge';
const DESCRIPTION = 'ORBITAL PURGE — an original-IP top-down pixel extraction shooter. Purge three Brood Spires and call the dropship.';
const COVER = 'linear-gradient(135deg,#2d1a3f 0%,#0b1220 48%,#ff7b42 100%)';

process.env.EMBER_BASE = ORIGIN;
process.env.EMBER_TOKEN_FILE = TOKEN_FILE;
const { api } = await import('../../tools/ember-api.mjs');

function absoluteUrl(url) {
  if (/^https?:\/\//i.test(url)) return url;
  return new URL(url, ORIGIN + '/').href;
}
function mimeFor(file) {
  if (file.endsWith('.png')) return 'image/png';
  if (file.endsWith('.json')) return 'application/json';
  if (file.endsWith('.gif')) return 'image/gif';
  return 'application/octet-stream';
}
// Ember keeps existing asset URLs when an asset name matches. Regenerated
// runtime files get a short content-hash suffix so a changed PNG/GIF is
// uploaded and the URL map points at the new bytes; local filenames stay fixed.
const REFRESH_PATHS = new Set([
  'directions/player/combat-atlas.png', 'directions/skitter/combat-atlas.png', 'directions/spitter/combat-atlas.png', 'directions/brute/combat-atlas.png',
  'vfx/ichor-burst/ichor-burst.png', 'vfx/ichor-burst/ichor-burst.gif', 'vfx/orbital-impact/orbital-impact.png', 'vfx/orbital-impact/orbital-impact.gif',
  'carnage/vfx/gore-burst/alien-gore-burst.png', 'carnage/vfx/gore-burst/alien-gore-burst.gif',
  'carnage/vfx/blood-spurt/arterial-blood-spurt.png', 'carnage/vfx/blood-spurt/arterial-blood-spurt.gif',
  'art/title-art.png', 'campaign/art/fallow-crown-key.png', 'campaign/art/fallow-crown-ending.png',
  'maps/structure-mineworks.png', 'maps/structure-pump.png', 'maps/structure-bunker.png', 'maps/structure-foundry-hall.png',
  'maps/structure-boiler.png', 'maps/structure-annex.png', 'maps/structure-gatehouse.png', 'maps/structure-cargo.png',
  'maps/structure-crown-core.png', 'maps/structure-root-bastion.png', 'maps/structure-root-wall.png',
  'maps/structure-cistern.png', 'maps/structure-survey.png',
]);
function uploadName(rel) {
  let name = 'orbitalpurge-' + rel.replaceAll('/', '-');
  if (REFRESH_PATHS.has(rel) || STATIC_REFRESHED.has(rel)) {
    const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
    const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 8);
    name = name.replace(/\.(png|gif)$/i, `-${hash}.$1`);
  }
  return name;
}
let STATIC_REFRESHED = new Set();
try {
  const refresh = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', 'static-refresh', 'manifest.json'), 'utf8'));
  STATIC_REFRESHED = new Set(Object.entries(refresh.jobs ?? {}).filter(([, job]) => job.completedAt).map(([rel]) => rel));
} catch {}
try {
  const isoProps = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', 'iso', 'props', 'manifest.json'), 'utf8'));
  for (const asset of Object.values(isoProps.assets ?? {})) if (asset.status === 'completed') STATIC_REFRESHED.add(asset.originalFile);
} catch {}
for (const [rel, pick] of [
  ['iso/actors/manifest.json', (m) => Object.values(m.actors ?? {}).map((a) => a.atlas)],
  ['iso/objects/manifest.json', (m) => Object.values(m.objects ?? {}).map((a) => a.image)],
  ['iso/vfx/manifest.json', (m) => Object.values(m.assets ?? {}).map((a) => a.runtimeImage)],
]) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel), 'utf8'));
    for (const r of pick(m)) if (r) STATIC_REFRESHED.add(r);
  } catch {}
}
function extractTemplate(html) {
  const start = html.indexOf('<div id="app"');
  const end = html.indexOf('<noscript>', start);
  if (start < 0 || end < 0) throw new Error('Could not find #app template in index.html');
  return html.slice(start, end).trimEnd();
}
async function bundleApp() {
  const result = await build({
    entryPoints: [path.join(ROOT, 'src', 'main.js')], bundle: true, format: 'iife',
    platform: 'browser', target: 'es2020', minify: true, legalComments: 'none',
    write: false, logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}
async function ensureAccount() {
  if (fs.existsSync(TOKEN_FILE)) return;
  console.log('No token found — creating a new guest session for Orbital Purge.');
  const res = await api.guest('Orbital Purge Team');
  fs.writeFileSync(TOKEN_FILE, JSON.stringify({ token: res.token, user: res.user }, null, 2));
}
async function ensureProject() {
  let state = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : { slug: SLUG };
  if (state.projectId) {
    try { return { state, project: await api.getProject(state.projectId) }; } catch {}
  }
  const stub = {
    schemaVersion: 1, kind: '3d', settings: {}, startSceneId: 'scene_orbitalpurge',
    scenes: [{ id: 'scene_orbitalpurge', name: 'ORBITAL PURGE', mode: '3d', backgroundColor: '#090c15', entities: [] }], scripts: [],
  };
  const project = await api.createProject({ name: PROJECT_NAME, description: DESCRIPTION, coverGradient: COVER, document: stub });
  state = { projectId: project.id, slug: SLUG };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  console.log('created Ember project', project.id);
  return { state, project };
}

async function main() {
  await ensureAccount();
  let { state, project } = await ensureProject();
  console.log('project', project.id, 'revision', project.revision);
  const pack = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', 'manifest.json'), 'utf8'));
  const existing = new Map((project.assets ?? []).map((a) => [a.name, a]));
  const urls = {};
  const assetIds = [];
  const vfxMeta = {};
  let uploadedCount = 0;
  for (const asset of Object.values(pack.assets)) {
    for (const file of asset.files ?? []) {
      const rel = file.file;
      if (rel.endsWith('.json')) {
        // Ember asset storage does not accept JSON uploads. VFX frame metadata
        // is inlined into the bundle instead (the PNG/GIF files still upload).
        if (asset.kind === 'vfx') vfxMeta[rel.split('/')[1]] = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel), 'utf8'));
        continue;
      }
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Directional character pack: cardinal stills + generated walk strips.
  const dirMetaFile = path.join(ROOT, 'assets', 'pixellab', 'directions', 'manifest.json');
  if (fs.existsSync(dirMetaFile)) {
    const dirMeta = JSON.parse(fs.readFileSync(dirMetaFile, 'utf8'));
    const records = Object.values(dirMeta.characters ?? {}).flatMap((ch) => ch.files ?? []);
    for (const file of records) {
      const rel = file.file;
      if (!rel.endsWith('.png')) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Carnage pass: new weapon icons, blood decal and gore/blood VFX sheets.
  const carnageMetaFile = path.join(ROOT, 'assets', 'pixellab', 'carnage', 'manifest.json');
  if (fs.existsSync(carnageMetaFile)) {
    const carnageMeta = JSON.parse(fs.readFileSync(carnageMetaFile, 'utf8'));
    for (const file of carnageMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Combat Systems pass: Sentinel turret icon and deployed-sentry sprite.
  const supportMetaFile = path.join(ROOT, 'assets', 'pixellab', 'combat', 'manifest.json');
  if (fs.existsSync(supportMetaFile)) {
    const supportMeta = JSON.parse(fs.readFileSync(supportMetaFile, 'utf8'));
    for (const file of supportMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Brood Ecology pass: Shrieker source sprite.
  const enemiesMetaFile = path.join(ROOT, 'assets', 'pixellab', 'enemies', 'manifest.json');
  if (fs.existsSync(enemiesMetaFile)) {
    const enemiesMeta = JSON.parse(fs.readFileSync(enemiesMetaFile, 'utf8'));
    for (const file of enemiesMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Armory pass: L-7 Longspur precision rifle icon.
  const armoryMetaFile = path.join(ROOT, 'assets', 'pixellab', 'armory', 'manifest.json');
  if (fs.existsSync(armoryMetaFile)) {
    const armoryMeta = JSON.parse(fs.readFileSync(armoryMetaFile, 'utf8'));
    for (const file of armoryMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Armory expansion pass: four new weapon icons and five armor suit icons.
  const armoryExpansionMetaFile = path.join(ROOT, 'assets', 'pixellab', 'armory-expansion', 'manifest.json');
  if (fs.existsSync(armoryExpansionMetaFile)) {
    const armoryExpansionMeta = JSON.parse(fs.readFileSync(armoryExpansionMetaFile, 'utf8'));
    for (const file of armoryExpansionMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Expansion art pass: biome tiles/props, hazards, POIs and Armory icons.
  const expansionMetaFile = path.join(ROOT, 'assets', 'pixellab', 'expansion', 'manifest.json');
  if (fs.existsSync(expansionMetaFile)) {
    const expansionMeta = JSON.parse(fs.readFileSync(expansionMetaFile, 'utf8'));
    for (const file of expansionMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // FALLOW CROWN campaign art pass: key/ending art, Crown root-nest and mission icons.
  const campaignMetaFile = path.join(ROOT, 'assets', 'pixellab', 'campaign', 'manifest.json');
  if (fs.existsSync(campaignMetaFile)) {
    const campaignMeta = JSON.parse(fs.readFileSync(campaignMetaFile, 'utf8'));
    for (const file of campaignMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Mission map art pass: top-down terrain tiles, routes, bridge deck and building sprites.
  const mapsMetaFile = path.join(ROOT, 'assets', 'pixellab', 'maps', 'manifest.json');
  if (fs.existsSync(mapsMetaFile)) {
    const mapsMeta = JSON.parse(fs.readFileSync(mapsMetaFile, 'utf8'));
    for (const file of mapsMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Advanced map-detail pass: building kits, cliff tilesets, roads, landmarks and props.
  const mapDetailMetaFile = path.join(ROOT, 'assets', 'pixellab', 'map-detail', 'manifest.json');
  if (fs.existsSync(mapDetailMetaFile)) {
    const mapDetailMeta = JSON.parse(fs.readFileSync(mapDetailMetaFile, 'utf8'));
    for (const file of mapDetailMeta.files ?? []) {
      const rel = file.file;
      if (!/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Interactive-object / ambient animation clip atlases.
  const objectAnimMetaFile = path.join(ROOT, 'assets', 'pixellab', 'object-animations', 'manifest.json');
  if (fs.existsSync(objectAnimMetaFile)) {
    const objectAnimMeta = JSON.parse(fs.readFileSync(objectAnimMetaFile, 'utf8'));
    for (const objectMeta of Object.values(objectAnimMeta.objects ?? {})) {
      const rel = objectMeta.image;
      if (!rel || !/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Flat 2:1 isometric ground tile sets.
  const isoFloorMetaFile = path.join(ROOT, 'assets', 'pixellab', 'iso', 'floor', 'manifest.json');
  if (fs.existsSync(isoFloorMetaFile)) {
    const isoFloorMeta = JSON.parse(fs.readFileSync(isoFloorMetaFile, 'utf8'));
    for (const theme of Object.values(isoFloorMeta.themes ?? {})) {
      for (const file of theme.files ?? []) {
        const rel = file.file;
        if (!rel || !/\.(png|gif)$/i.test(rel)) continue;
        const name = uploadName(rel);
        let up = existing.get(name);
        if (!up) {
          const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
          up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
          uploadedCount++;
        }
        urls[rel] = absoluteUrl(up.url);
        assetIds.push(up.id);
      }
    }
  }
  // Isometric 8-direction actor atlases.
  const isoActorMetaFile = path.join(ROOT, 'assets', 'pixellab', 'iso', 'actors', 'manifest.json');
  if (fs.existsSync(isoActorMetaFile)) {
    const isoActorMeta = JSON.parse(fs.readFileSync(isoActorMetaFile, 'utf8'));
    for (const actor of Object.values(isoActorMeta.actors ?? {})) {
      const rel = actor.atlas;
      if (!rel || !/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Isometric object/ambient clip atlases.
  const isoObjectMetaFile = path.join(ROOT, 'assets', 'pixellab', 'iso', 'objects', 'manifest.json');
  if (fs.existsSync(isoObjectMetaFile)) {
    const isoObjectMeta = JSON.parse(fs.readFileSync(isoObjectMetaFile, 'utf8'));
    for (const obj of Object.values(isoObjectMeta.objects ?? {})) {
      const rel = obj.image;
      if (!rel || !/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Isometric combat VFX sheets (frame metadata is inlined in ISO_VFX JS).
  const isoVfxMetaFile = path.join(ROOT, 'assets', 'pixellab', 'iso', 'vfx', 'manifest.json');
  if (fs.existsSync(isoVfxMetaFile)) {
    const isoVfxMeta = JSON.parse(fs.readFileSync(isoVfxMetaFile, 'utf8'));
    for (const vfx of Object.values(isoVfxMeta.assets ?? {})) {
      const rel = vfx.runtimeImage;
      if (!rel || !/\.(png|gif)$/i.test(rel)) continue;
      const name = uploadName(rel);
      let up = existing.get(name);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, name, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Round5 upgrade VFX game packs (layer PNGs extracted next to each effect).
  const upgradeVfxMetaFile = path.join(ROOT, 'assets', 'pixellab', 'upgrade', 'vfx-manifest.json');
  if (fs.existsSync(upgradeVfxMetaFile)) {
    const upgradeVfxMeta = JSON.parse(fs.readFileSync(upgradeVfxMetaFile, 'utf8'));
    for (const [id, rec] of Object.entries(upgradeVfxMeta.assets ?? {})) {
      if (rec.status !== 'completed') continue;
      const layerDir = path.join(ROOT, 'assets', 'pixellab', 'upgrade', 'vfx', id, 'layers');
      if (!fs.existsSync(layerDir)) continue;
      for (const name of fs.readdirSync(layerDir).filter((f) => /\.(png|gif)$/i.test(f)).sort()) {
        const rel = `upgrade/vfx/${id}/layers/${name}`;
        const nameOnEmber = uploadName(rel);
        let up = existing.get(nameOnEmber);
        if (!up) {
          const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
          up = await api.uploadAsset(project.id, bytes, nameOnEmber, mimeFor(rel));
          uploadedCount++;
        }
        urls[rel] = absoluteUrl(up.url);
        assetIds.push(up.id);
      }
    }
  }
  // Round5/6 OpenGL normal maps (albedo stays on the Canvas2D base pass).
  const upgradeNormalsDir = path.join(ROOT, 'assets', 'pixellab', 'upgrade', 'normals');
  if (fs.existsSync(upgradeNormalsDir)) {
    for (const name of fs.readdirSync(upgradeNormalsDir).filter((f) => /^(floor|player-idle).*\.png$/i.test(f)).sort()) {
      const rel = `upgrade/normals/${name}`;
      const nameOnEmber = uploadName(rel);
      let up = existing.get(nameOnEmber);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, nameOnEmber, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  // Round7 data-driven new-weapon armory icons.
  const upgradeWeaponsDir = path.join(ROOT, 'assets', 'pixellab', 'upgrade', 'weapons');
  if (fs.existsSync(upgradeWeaponsDir)) {
    for (const name of fs.readdirSync(upgradeWeaponsDir).filter((f) => /\.png$/i.test(f)).sort()) {
      const rel = `upgrade/weapons/${name}`;
      const nameOnEmber = uploadName(rel);
      let up = existing.get(nameOnEmber);
      if (!up) {
        const bytes = fs.readFileSync(path.join(ROOT, 'assets', 'pixellab', rel));
        up = await api.uploadAsset(project.id, bytes, nameOnEmber, mimeFor(rel));
        uploadedCount++;
      }
      urls[rel] = absoluteUrl(up.url);
      assetIds.push(up.id);
    }
  }
  const bundle = await bundleApp();
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const template = extractTemplate(html);
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  const prelude = [
    '(function () {',
    "  var oldStyle=document.getElementById('orbital-purge-embedded-style'); if(oldStyle) oldStyle.remove();",
    "  var oldApp=document.getElementById('app'); if(oldApp) oldApp.remove();",
    "  document.title='ORBITAL PURGE — Hive Protocol';",
    '  window.__ORBITAL_PURGE_ASSETS__ = ' + JSON.stringify(urls) + ';',
    '  window.__ORBITAL_PURGE_VFX_META__ = ' + JSON.stringify(vfxMeta) + ';',
    "  var style=document.createElement('style'); style.id='orbital-purge-embedded-style'; style.textContent=" + JSON.stringify(css) + '; document.head.appendChild(style);',
    '  document.body.insertAdjacentHTML("beforeend", ' + JSON.stringify(template) + ');',
    '})();',
  ].join('\n');
  const source = prelude + '\n' + bundle;
  console.log('uploaded', uploadedCount, 'new files | asset URLs', Object.keys(urls).length, '| bundle', Math.round(bundle.length / 1024), 'KB | script', Math.round(source.length / 1024), 'KB');
  const doc = {
    schemaVersion: 1, kind: '3d', startSceneId: 'scene_orbitalpurge',
    settings: { gravity3d: 0, fixedTimestep: 1 / 60, coverGradient: COVER, pixelRatio: 1, showFps: false, locale: 'en' },
    scenes: [{
      id: 'scene_orbitalpurge', name: 'ORBITAL PURGE // HIVE PROTOCOL', mode: '3d', backgroundColor: '#090c15',
      ambientColor: '#ffffff', ambientIntensity: 0.6, gravity: 0,
      entities: [{
        id: 'ent_orbitalpurge_runtime', name: 'ORBITAL PURGE Runtime', parentId: null, enabled: true, tags: ['runtime', 'pixel-shooter'],
        transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
        components: [{ type: 'script', scriptId: 'script_orbitalpurge', enabled: true }],
      }],
    }],
    scripts: [{ id: 'script_orbitalpurge', name: 'ORBITAL PURGE Runtime', language: 'javascript', source, updatedAt: new Date().toISOString() }],
  };
  project = await api.getProject(project.id);
  project = await api.updateProject(project.id, { revision: project.revision, name: PROJECT_NAME, description: DESCRIPTION, coverGradient: COVER, document: doc });
  console.log('saved revision', project.revision);
  const report = await api.validateProject(project.id);
  console.log('validate', JSON.stringify({ valid: report.valid, errors: report.errors?.length ?? 0, warnings: report.warnings?.length ?? 0, stats: report.stats }));
  if (!report.valid) throw new Error('Ember validation failed: ' + JSON.stringify(report.errors));
  const published = await api.publish(project.id, state.slug ?? SLUG);
  const slug = published.publishedSlug ?? state.slug ?? SLUG;
  const playUrl = `${ORIGIN}/play/${slug}`;
  fs.writeFileSync(STATE_FILE, JSON.stringify({
    projectId: project.id, slug, revision: project.revision, published: true, playUrl,
    assetIds: [...new Set(assetIds)], builtAt: new Date().toISOString(),
    bundleBytes: Buffer.byteLength(source), bundleSha256: crypto.createHash('sha256').update(source).digest('hex'),
  }, null, 2) + '\n');
  console.log('published', playUrl);
}
main().catch((error) => { console.error(error?.stack || error); process.exit(1); });
