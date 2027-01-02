// Shared content validation / save / code-generation helpers for the local editor.
// Zero runtime dependencies: the same checks run in the CLI, server and tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_ROOT = path.join(ROOT, 'data');
export const WAVES_PATH = path.join(DATA_ROOT, 'waves.json');
export const WEAPONS_PATH = path.join(DATA_ROOT, 'weapons.json');
export const LEVELS_DIR = path.join(DATA_ROOT, 'levels');
export const GENERATED_PATH = path.join(ROOT, 'src', 'content.generated.js');

const LAYOUT_IDS = ['bleeding-seam', 'bellworks', 'caldera-cistern', 'crown-rootworks'];
const ENEMY_TYPES = new Set(['skitter', 'spitter', 'brute', 'shrieker', 'burrower']);
const TERRAIN_KINDS = new Set(['highGround', 'channel', 'road', 'bridge', 'rough', 'cover']);
const OBJECT_STATES = new Set(['intact', 'damaged', 'destroyed']);
const REWARD_TYPES = new Set(['samples', 'requisition', 'score', 'xp']);
const OBJECTIVE_TYPES = new Set(['destroy', 'survive', 'hold', 'collect', 'reach', 'escort']);
const TRIGGER_EVENTS = new Set(['waveCleared', 'eliteKilled', 'objectDestroyed', 'objectiveComplete', 'playerEnteredZone', 'extractionCalled']);
const TRIGGER_ACTIONS = new Set(['spawnWave', 'setWaveBudget', 'setObjective', 'grantReward', 'enableObject', 'disableObject', 'message']);
const WORLD_W = 3600, WORLD_H = 2400;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const slug = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{1,63}$/.test(v);
const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const numIn = (v, lo, hi) => finite(v) && v >= lo && v <= hi;
const push = (errors, where, msg) => errors.push(`${where}: ${msg}`);

export function validateWaves(data) {
  const errors = [];
  if (!isObject(data)) return ['$: waves content must be an object'];
  if (data.schemaVersion !== 1) push(errors, '$.schemaVersion', 'must be 1');
  if (!isObject(data.layouts)) { push(errors, '$.layouts', 'must be an object keyed by layout id'); return errors; }
  for (const id of LAYOUT_IDS) if (!isObject(data.layouts[id])) push(errors, `$.layouts.${id}`, 'missing layout plan');
  for (const [id, p] of Object.entries(data.layouts)) {
    const w = `$.layouts.${id}`;
    if (!isObject(p)) { push(errors, w, 'must be an object'); continue; }
    if (!id || !slug(id)) push(errors, w, 'layout id must be a lowercase slug');
    if (typeof p.style !== 'string' || !p.style.trim()) push(errors, `${w}.style`, 'must be a non-empty string');
    if (!finite(p.intervalBase) || p.intervalBase < 0.5) push(errors, `${w}.intervalBase`, 'must be >= 0.5 seconds');
    if (!finite(p.minInterval) || p.minInterval < 0.5) push(errors, `${w}.minInterval`, 'must be >= 0.5 seconds');
    if (finite(p.minInterval) && finite(p.intervalBase) && p.minInterval > p.intervalBase) push(errors, w, 'minInterval must be <= intervalBase');
    if (!finite(p.intervalStep) || p.intervalStep < 0) push(errors, `${w}.intervalStep`, 'must be >= 0');
    if (!intIn(p.countBase, 1, 20)) push(errors, `${w}.countBase`, 'must be an integer 1..20');
    if (!intIn(p.countMax, 1, 30)) push(errors, `${w}.countMax`, 'must be an integer 1..30');
    if (intIn(p.countBase, 1, 20) && intIn(p.countMax, 1, 30) && p.countMax < p.countBase) push(errors, w, 'countMax must be >= countBase');
    for (const k of ['flanker', 'earlySupport', 'lateSupport']) if (!ENEMY_TYPES.has(p[k])) push(errors, `${w}.${k}`, `must be one of ${[...ENEMY_TYPES].join(', ')}`);
    for (const k of ['flankerChance', 'heavyChance', 'burrowerChance']) if (!numIn(p[k], 0, 1)) push(errors, `${w}.${k}`, 'must be a number 0..1');
    for (const k of ['flankerFrom', 'heavyFrom']) if (!intIn(p[k], 0, 99)) push(errors, `${w}.${k}`, 'must be an integer 0..99');
    if (!finite(p.spawnMin) || p.spawnMin < 50) push(errors, `${w}.spawnMin`, 'must be >= 50 world units');
    if (!finite(p.spawnSpan) || p.spawnSpan < 0) push(errors, `${w}.spawnSpan`, 'must be >= 0 world units');
  }
  return errors;
}

export function validateLevel(data) {
  const errors = [];
  if (!isObject(data)) return ['$: level draft must be an object'];
  if (data.schemaVersion !== 1) push(errors, '$.schemaVersion', 'must be 1');
  if (!slug(data.id)) push(errors, '$.id', 'must be a lowercase slug');
  if (typeof data.title !== 'string' || !data.title.trim()) push(errors, '$.title', 'must be a non-empty string');
  if (!LAYOUT_IDS.includes(data.layout)) push(errors, '$.layout', `must be one of ${LAYOUT_IDS.join(', ')}`);
  if (data.status !== undefined && !['draft', 'ready'].includes(data.status)) push(errors, '$.status', 'must be draft or ready');

  if (!Array.isArray(data.terrain)) push(errors, '$.terrain', 'must be an array');
  else data.terrain.forEach((z, i) => {
    const w = `$.terrain[${i}]`;
    if (!isObject(z)) return push(errors, w, 'must be an object');
    if (!TERRAIN_KINDS.has(z.kind)) push(errors, `${w}.kind`, `must be one of ${[...TERRAIN_KINDS].join(', ')}`);
    for (const k of ['x', 'y', 'w', 'h']) if (!finite(z[k])) push(errors, `${w}.${k}`, 'must be a finite number');
    if (finite(z.x) && finite(z.y) && finite(z.w) && finite(z.h) && (z.w <= 0 || z.h <= 0 || z.x < 0 || z.y < 0 || z.x + z.w > WORLD_W || z.y + z.h > WORLD_H)) push(errors, w, `rect must be positive and inside ${WORLD_W}x${WORLD_H}`);
  });

  const zoneIds = new Set();
  if (data.zones !== undefined) {
    if (!Array.isArray(data.zones)) push(errors, '$.zones', 'must be an array');
    else data.zones.forEach((z, i) => {
      const w = `$.zones[${i}]`;
      if (!isObject(z)) return push(errors, w, 'must be an object');
      if (!slug(z.id)) push(errors, `${w}.id`, 'must be a lowercase slug');
      if (zoneIds.has(z.id)) push(errors, `${w}.id`, 'must be unique'); zoneIds.add(z.id);
      if (!['hold', 'survive', 'escort'].includes(z.kind)) push(errors, `${w}.kind`, 'must be hold, survive or escort');
      if (!finite(z.x) || !finite(z.y) || z.x < 0 || z.y < 0 || z.x > WORLD_W || z.y > WORLD_H) push(errors, `${w}.x/y`, 'must be within world bounds');
      if (!numIn(z.radius, 8, 1000)) push(errors, `${w}.radius`, 'must be 8..1000 world units');
      if (typeof z.label !== 'string' || !z.label.trim()) push(errors, `${w}.label`, 'must be a non-empty string');
      if (z.kind === 'escort') {
        if (!Array.isArray(z.path) || z.path.length < 2) push(errors, `${w}.path`, 'escort zone needs a path with at least two points');
        else z.path.forEach((point, pi) => {
          if (!isObject(point) || !finite(point.x) || !finite(point.y) || point.x < 0 || point.y < 0 || point.x > WORLD_W || point.y > WORLD_H) push(errors, `${w}.path[${pi}]`, 'must have x/y inside world bounds');
        });
        if (!finite(z.speed) || z.speed <= 0 || z.speed > 1000) push(errors, `${w}.speed`, 'escort speed must be 1..1000 world units per second');
      }
    });
  }

  if (!Array.isArray(data.dynamicObjects)) push(errors, '$.dynamicObjects', 'must be an array');
  else {
    const ids = new Set();
    data.dynamicObjects.forEach((o, i) => {
      const w = `$.dynamicObjects[${i}]`;
      if (!isObject(o)) return push(errors, w, 'must be an object');
      if (!slug(o.id)) push(errors, `${w}.id`, 'must be a lowercase slug');
      if (ids.has(o.id)) push(errors, `${w}.id`, 'must be unique'); ids.add(o.id);
      if (typeof o.kind !== 'string' || !o.kind.trim()) push(errors, `${w}.kind`, 'must be a non-empty string');
      if (!finite(o.x) || !finite(o.y) || o.x < 0 || o.y < 0 || o.x > WORLD_W || o.y > WORLD_H) push(errors, `${w}.x/y`, 'must be within world bounds');
      if (!OBJECT_STATES.has(o.state)) push(errors, `${w}.state`, `must be one of ${[...OBJECT_STATES].join(', ')}`);
      if (typeof o.interactive !== 'boolean') push(errors, `${w}.interactive`, 'must be boolean');
      if (!finite(o.hitPoints) || o.hitPoints <= 0) push(errors, `${w}.hitPoints`, 'must be > 0');
      if (o.animation !== undefined && typeof o.animation !== 'string') push(errors, `${w}.animation`, 'must be a string');
      if (o.art !== undefined && !['hazardGeyser', 'hazardSpores', 'hazardCryo'].includes(o.art)) push(errors, `${w}.art`, 'must map to an available iso hazard object clip until dedicated PixelLab object art is funded');
      if (o.size !== undefined && !numIn(o.size, 16, 256)) push(errors, `${w}.size`, 'must be 16..256');
    });
  }

  if (!isObject(data.waves)) push(errors, '$.waves', 'must be an object');
  else {
    if (!LAYOUT_IDS.includes(data.waves.layout)) push(errors, '$.waves.layout', `must be one of ${LAYOUT_IDS.join(', ')}`);
    if (data.waves.overrides !== undefined) {
      if (!isObject(data.waves.overrides)) push(errors, '$.waves.overrides', 'must be an object');
      else {
        for (const [k, v] of Object.entries(data.waves.overrides)) {
          if (!['countBase', 'countMax', 'intervalBase', 'minInterval', 'heavyChance'].includes(k)) push(errors, `$.waves.overrides.${k}`, 'unknown wave override');
          else if (['countBase', 'countMax'].includes(k) && !intIn(v, 1, 30)) push(errors, `$.waves.overrides.${k}`, 'must be an integer 1..30');
          else if (['intervalBase', 'minInterval'].includes(k) && (!finite(v) || v < 0.5)) push(errors, `$.waves.overrides.${k}`, 'must be >= 0.5 seconds');
          else if (k === 'heavyChance' && !numIn(v, 0, 1)) push(errors, `$.waves.overrides.${k}`, 'must be 0..1');
        }
      }
    }
    if (data.waves.sequence !== undefined) {
      if (!Array.isArray(data.waves.sequence)) push(errors, '$.waves.sequence', 'must be an array');
      else data.waves.sequence.forEach((s, i) => {
        const w = `$.waves.sequence[${i}]`;
        if (!isObject(s) || !finite(s.at) || s.at < 0) return push(errors, w, 'must be { at>=0, count>=1, types?[] }');
        if (!intIn(s.count, 1, 30)) push(errors, `${w}.count`, 'must be an integer 1..30');
        if (s.types !== undefined && (!Array.isArray(s.types) || s.types.some((t) => !ENEMY_TYPES.has(t)))) push(errors, `${w}.types`, 'must be an array of known enemy types');
      });
    }
  }

  if (!Array.isArray(data.triggers)) push(errors, '$.triggers', 'must be an array');
  else {
    const ids = new Set();
    data.triggers.forEach((t, i) => {
      const w = `$.triggers[${i}]`;
      if (!isObject(t)) return push(errors, w, 'must be an object');
      if (!slug(t.id)) push(errors, `${w}.id`, 'must be a lowercase slug');
      if (ids.has(t.id)) push(errors, `${w}.id`, 'must be unique'); ids.add(t.id);
      if (!TRIGGER_EVENTS.has(t.event)) push(errors, `${w}.event`, `must be one of ${[...TRIGGER_EVENTS].join(', ')}`);
      if (t.conditions !== undefined && !isObject(t.conditions)) push(errors, `${w}.conditions`, 'must be an object');
      if (!Array.isArray(t.actions) || !t.actions.length) push(errors, `${w}.actions`, 'must be a non-empty array');
      else t.actions.forEach((a, ai) => {
        const aw = `${w}.actions[${ai}]`;
        if (!isObject(a) || !TRIGGER_ACTIONS.has(a.type)) return push(errors, aw, `must be an object with type in ${[...TRIGGER_ACTIONS].join(', ')}`);
        if (a.type === 'message' && typeof a.text !== 'string') push(errors, `${aw}.text`, 'required string');
      });
    });
  }

  if (!Array.isArray(data.objectives) || !data.objectives.length) push(errors, '$.objectives', 'must be a non-empty array');
  else {
    const ids = new Set();
    data.objectives.forEach((o, i) => {
      const w = `$.objectives[${i}]`;
      if (!isObject(o)) return push(errors, w, 'must be an object');
      if (!slug(o.id)) push(errors, `${w}.id`, 'must be a lowercase slug');
      if (ids.has(o.id)) push(errors, `${w}.id`, 'must be unique'); ids.add(o.id);
      if (!OBJECTIVE_TYPES.has(o.type)) push(errors, `${w}.type`, `must be one of ${[...OBJECTIVE_TYPES].join(', ')}`);
      if (!intIn(o.count, 1, 99)) push(errors, `${w}.count`, 'must be an integer 1..99');
      if (o.target !== undefined && typeof o.target !== 'string') push(errors, `${w}.target`, 'must be a string');
      if (o.required !== undefined && typeof o.required !== 'boolean') push(errors, `${w}.required`, 'must be boolean');
      if (o.type === 'hold' && !zoneIds.has(o.target)) push(errors, `${w}.target`, 'hold objective must reference an authored zone id');
    });
  }

  if (data.rewards !== undefined) {
    if (!Array.isArray(data.rewards)) push(errors, '$.rewards', 'must be an array');
    else data.rewards.forEach((r, i) => {
      const w = `$.rewards[${i}]`;
      if (!isObject(r) || !slug(r.id)) return push(errors, w, 'must have a slug id');
      if (!REWARD_TYPES.has(r.type)) push(errors, `${w}.type`, `must be one of ${[...REWARD_TYPES].join(', ')}`);
      if (!finite(r.amount) || r.amount < 0) push(errors, `${w}.amount`, 'must be >= 0');
      if (r.trigger !== undefined && typeof r.trigger !== 'string') push(errors, `${w}.trigger`, 'must be a string');
    });
  }
  return errors;
}

export function validateWeapons(data) {
  const errors = [];
  if (!isObject(data)) return ['$: weapons content must be an object'];
  if (data.schemaVersion !== 1) push(errors, '$.schemaVersion', 'must be 1');
  if (!isObject(data.weapons)) return [...errors, '$.weapons: must be an object'];
  if (!Array.isArray(data.order) || !data.order.length) push(errors, '$.order', 'must be a non-empty array');
  else for (const id of data.order) if (!isObject(data.weapons[id])) push(errors, '$.order', `unknown weapon id ${id}`);
  const numeric = { magSize: [1, 999], reserveMax: [1, 9999], damage: [1, 9999], fireDelay: [0.01, 20], reloadTime: [0.1, 30], bulletSpeed: [50, 10000], bulletLife: [0.05, 10], bulletRadius: [0.5, 64], pellets: [1, 60], spread: [0, 3], gore: [0, 20], knockback: [0, 1000], muzzle: [0, 5], shake: [0, 50] };
  for (const [id, w] of Object.entries(data.weapons)) {
    const at = `$.weapons.${id}`;
    if (!slug(id)) push(errors, at, 'weapon id must be a lowercase slug');
    if (!isObject(w)) { push(errors, at, 'must be an object'); continue; }
    for (const k of ['name', 'short', 'loadoutLabel', 'icon', 'hudState', 'role']) if (typeof w[k] !== 'string' || !w[k].trim()) push(errors, `${at}.${k}`, 'must be a non-empty string');
    for (const [k, [lo, hi]] of Object.entries(numeric)) {
      if (k === 'pellets') { if (!intIn(w[k], lo, hi)) push(errors, `${at}.${k}`, `must be an integer ${lo}..${hi}`); }
      else if (!numIn(w[k], lo, hi)) push(errors, `${at}.${k}`, `must be a number ${lo}..${hi}`);
    }
    if (w.pierce !== undefined && !intIn(w.pierce, 0, 30)) push(errors, `${at}.pierce`, 'must be an integer 0..30');
    if (w.chainTargets !== undefined) {
      if (!intIn(w.chainTargets, 0, 12)) push(errors, `${at}.chainTargets`, 'must be an integer 0..12');
      if (!numIn(w.chainRadius, 10, 800)) push(errors, `${at}.chainRadius`, 'must be 10..800 world units');
      if (!numIn(w.chainFalloff, 0.1, 1)) push(errors, `${at}.chainFalloff`, 'must be 0.1..1');
    }
    if (w.frostDuration !== undefined && !numIn(w.frostDuration, 0.05, 20)) push(errors, `${at}.frostDuration`, 'must be 0.05..20 seconds');
    if (w.frostFactor !== undefined && !numIn(w.frostFactor, 0.05, 1)) push(errors, `${at}.frostFactor`, 'must be 0.05..1');
    if ((w.frostDuration === undefined) !== (w.frostFactor === undefined)) push(errors, at, 'frostDuration and frostFactor must be supplied together');
    if (w.gravityPull !== undefined) {
      if (!numIn(w.gravityPull, 1, 2000)) push(errors, `${at}.gravityPull`, 'must be 1..2000');
      if (!numIn(w.gravityRadius, 10, 800)) push(errors, `${at}.gravityRadius`, 'must be 10..800');
    }
    if (w.vfx !== undefined && !['arc-slash', 'shrapnel-spark', 'pickup-chime', 'ember-burst', 'smoke-puff'].includes(w.vfx)) push(errors, `${at}.vfx`, 'must reference a generated upgrade VFX id');
    if (!isObject(w.acquisition)) push(errors, `${at}.acquisition`, 'must be an object');
    else if (!['issue', 'requisition', 'mixed', 'service', 'campaign'].includes(w.acquisition.type)) push(errors, `${at}.acquisition.type`, 'unknown acquisition route');
    else if (w.acquisition.type === 'requisition' && (!intIn(w.acquisition.costReq, 0, 99999))) push(errors, `${at}.acquisition.costReq`, 'must be a non-negative integer');
    else if (w.acquisition.type === 'mixed' && (!intIn(w.acquisition.costReq, 0, 99999) || !intIn(w.acquisition.costSamples, 0, 99999))) push(errors, `${at}.acquisition`, 'mixed costs require integer costReq/costSamples');
  }
  return errors;
}

export function readWaves() {
  return JSON.parse(fs.readFileSync(WAVES_PATH, 'utf8'));
}
export function readWeapons() {
  return JSON.parse(fs.readFileSync(WEAPONS_PATH, 'utf8'));
}

export function listLevelFiles() {
  if (!fs.existsSync(LEVELS_DIR)) return [];
  return fs.readdirSync(LEVELS_DIR).filter((f) => f.endsWith('.json')).sort().map((f) => ({ id: `level:${f.slice(0, -5)}`, file: path.join(LEVELS_DIR, f), name: f }));
}

export function resolveContentFile(id) {
  if (id === 'waves') return WAVES_PATH;
  if (id === 'weapons') return WEAPONS_PATH;
  if (typeof id === 'string' && id.startsWith('level:')) {
    const name = id.slice(6);
    if (!slug(name)) return null;
    const found = listLevelFiles().find((f) => f.id === id);
    return found?.file || null;
  }
  return null;
}

export function validateContentId(id, data) {
  if (id === 'waves') return validateWaves(data);
  if (id === 'weapons') return validateWeapons(data);
  if (typeof id === 'string' && id.startsWith('level:')) return validateLevel(data);
  return [`unknown content id: ${id}`];
}

export function generatedSource(waves) {
  return [
    '// AUTO-GENERATED from data/waves.json by tools/build-content.mjs.',
    '// Edit the JSON (or use the local editor); do not edit this generated file by hand.',
    `export const WAVE_PLANS = Object.freeze(${JSON.stringify(waves.layouts, null, 2)});`,
    '',
  ].join('\n');
}
export function generatedWeaponsSource(data) {
  const defs = {};
  const acquisition = {};
  for (const [id, w] of Object.entries(data.weapons)) {
    const { acquisition: acq, ...def } = w;
    defs[id] = def;
    acquisition[id] = acq;
  }
  return [
    '// AUTO-GENERATED from data/weapons.json by tools/build-content.mjs.',
    '// Edit the JSON (or use the local editor); do not edit this generated file by hand.',
    `export const UPGRADE_WEAPON_DEFS = Object.freeze(${JSON.stringify(defs, null, 2)});`,
    `export const UPGRADE_WEAPON_ORDER = Object.freeze(${JSON.stringify(data.order)});`,
    `export const UPGRADE_WEAPON_ACQUISITION = Object.freeze(${JSON.stringify(acquisition, null, 2)});`,
    '',
  ].join('\n');
}
export function generatedLevelsSource() {
  const drafts = {};
  for (const f of listLevelFiles()) drafts[f.id.slice(6)] = JSON.parse(fs.readFileSync(f.file, 'utf8'));
  return [
    '// AUTO-GENERATED from data/levels/*.json by tools/build-content.mjs.',
    '// Edit the JSON (or use the local editor); do not edit this generated file by hand.',
    `export const LEVEL_DRAFTS = Object.freeze(${JSON.stringify(drafts, null, 2)});`,
    '',
  ].join('\n');
}

export function validateAll() {
  const result = { ok: true, waves: { errors: [] }, weapons: { errors: [] }, levels: [] };
  try { result.waves.errors = validateWaves(readWaves()); } catch (e) { result.waves.errors = [`data/waves.json: ${e.message}`]; }
  if (result.waves.errors.length) result.ok = false;
  try { result.weapons.errors = validateWeapons(readWeapons()); } catch (e) { result.weapons.errors = [`data/weapons.json: ${e.message}`]; }
  if (result.weapons.errors.length) result.ok = false;
  for (const f of listLevelFiles()) {
    let errors;
    try { errors = validateLevel(JSON.parse(fs.readFileSync(f.file, 'utf8'))); } catch (e) { errors = [`cannot parse: ${e.message}`]; }
    result.levels.push({ id: f.id, errors });
    if (errors.length) result.ok = false;
  }
  return result;
}

export function buildContent({ silent = false } = {}) {
  const result = validateAll();
  if (!result.ok) {
    const lines = [`waves: ${result.waves.errors.join('; ')}`, `weapons: ${result.weapons.errors.join('; ')}`, ...result.levels.filter((l) => l.errors.length).map((l) => `${l.id}: ${l.errors.join('; ')}`)];
    throw new Error('Content validation failed:\n' + lines.join('\n'));
  }
  const waves = readWaves();
  const src = generatedSource(waves);
  let changed = true;
  try { changed = fs.readFileSync(GENERATED_PATH, 'utf8') !== src; } catch {}
  if (changed) fs.writeFileSync(GENERATED_PATH, src);
  const weapons = readWeapons();
  const weaponsPath = path.join(ROOT, 'src', 'weapons.generated.js');
  const weaponsSrc = generatedWeaponsSource(weapons);
  let weaponsChanged = true;
  try { weaponsChanged = fs.readFileSync(weaponsPath, 'utf8') !== weaponsSrc; } catch {}
  if (weaponsChanged) fs.writeFileSync(weaponsPath, weaponsSrc);
  const levelsPath = path.join(ROOT, 'src', 'levels.generated.js');
  const levelsSrc = generatedLevelsSource();
  let levelsChanged = true;
  try { levelsChanged = fs.readFileSync(levelsPath, 'utf8') !== levelsSrc; } catch {}
  if (levelsChanged) fs.writeFileSync(levelsPath, levelsSrc);
  if (!silent) console.log(`content OK: waves (${Object.keys(waves.layouts).length} layouts), weapons (${dataKeyCount(weapons)} defs), ${result.levels.length} level draft(s); generated ${changed || weaponsChanged || levelsChanged ? 'updated' : 'already current'}`);
  return { ...result, changed: changed || weaponsChanged || levelsChanged };
}

export function writeContent(id, data) {
  const errors = validateContentId(id, data);
  if (errors.length) return { ok: false, errors };
  const file = resolveContentFile(id);
  if (!file) return { ok: false, errors: ['unknown content id'] };
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(tmp, file);
  if (id === 'waves') fs.writeFileSync(GENERATED_PATH, generatedSource(data));
  else if (id === 'weapons') fs.writeFileSync(path.join(ROOT, 'src', 'weapons.generated.js'), generatedWeaponsSource(data));
  else { fs.writeFileSync(path.join(ROOT, 'src', 'levels.generated.js'), generatedLevelsSource()); buildContent({ silent: true }); }
  return { ok: true, errors: [], file };
}

export function loadAllContent() {
  const files = [];
  files.push({ id: 'waves', label: 'Enemy Waves', file: 'data/waves.json', data: readWaves() });
  files.push({ id: 'weapons', label: 'New Weapons', file: 'data/weapons.json', data: readWeapons() });
  for (const f of listLevelFiles()) {
    try { files.push({ id: f.id, label: `Level draft · ${f.name}`, file: `data/levels/${f.name}`, data: JSON.parse(fs.readFileSync(f.file, 'utf8')) }); }
    catch (e) { files.push({ id: f.id, label: f.name, file: `data/levels/${f.name}`, error: e.message }); }
  }
  return files;
}

function dataKeyCount(weapons) { return Object.keys(weapons.weapons || {}).length; }
