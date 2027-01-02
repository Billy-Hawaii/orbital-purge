import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  validateAll, validateWaves, validateLevel, validateWeapons, readWaves, readWeapons, generatedSource, generatedWeaponsSource, GENERATED_PATH, listLevelFiles,
} from '../tools/content-lib.mjs';
import { WAVE_PLANS } from '../src/content.generated.js';
import { UPGRADE_WEAPON_DEFS, UPGRADE_WEAPON_ORDER, UPGRADE_WEAPON_ACQUISITION } from '../src/weapons.generated.js';
import { WEAPON_DEFS, WEAPON_ORDER, WEAPON_ACQUISITION } from '../src/config.js';
import { Game } from '../src/sim.js';

test('JSON waves are the generated runtime source of truth and drive Game wave plans', () => {
  const data = readWaves();
  assert.deepEqual(WAVE_PLANS, data.layouts);
  assert.equal(fs.readFileSync(GENERATED_PATH, 'utf8'), generatedSource(data), 'generated module is in sync with data/waves.json');
  assert.deepEqual(Object.keys(data.layouts).sort(), ['bellworks', 'bleeding-seam', 'caldera-cistern', 'crown-rootworks']);
  const g = new Game({ seed: 12345 });
  assert.deepEqual(g.world.wavePlan, data.layouts[g.layoutId]);
});

test('content validation accepts all current data and rejects invalid wave values', () => {
  const r = validateAll();
  assert.equal(r.ok, true, JSON.stringify(r));
  const bad = readWaves();
  bad.layouts['bleeding-seam'].countMax = 1;
  bad.layouts['bleeding-seam'].heavyChance = 3;
  bad.layouts['bleeding-seam'].flanker = 'not-an-enemy';
  bad.layouts['bleeding-seam'].minInterval = 99;
  const errors = validateWaves(bad);
  assert.ok(errors.some((e) => e.includes('countMax')));
  assert.ok(errors.some((e) => e.includes('heavyChance')));
  assert.ok(errors.some((e) => e.includes('flanker')));
  assert.ok(errors.some((e) => e.includes('minInterval')));
});

test('level draft schema validates terrain, dynamic objects, waves, triggers, objectives and rewards', () => {
  const files = listLevelFiles();
  assert.ok(files.length >= 1, 'at least one editable level draft exists');
  const draft = JSON.parse(fs.readFileSync(files[0].file, 'utf8'));
  assert.deepEqual(validateLevel(draft), []);
  for (const key of ['terrain', 'dynamicObjects', 'waves', 'triggers', 'objectives', 'rewards']) assert.ok(key in draft);
  const bad = structuredClone(draft);
  bad.terrain[0].x = 5000;
  bad.dynamicObjects.push({ ...bad.dynamicObjects[0] }); // duplicate id
  bad.triggers[0].event = 'unknownEvent';
  bad.objectives[0].type = 'unknownObjective';
  bad.rewards[0].type = 'unknownReward';
  bad.waves.overrides.countMax = 0;
  const errors = validateLevel(bad);
  assert.ok(errors.some((e) => e.includes('terrain[0]')));
  assert.ok(errors.some((e) => /dynamicObjects\[\d+\]\.id/.test(e)));
  assert.ok(errors.some((e) => e.includes('triggers[0].event')));
  assert.ok(errors.some((e) => e.includes('objectives[0].type')));
  assert.ok(errors.some((e) => e.includes('rewards[0].type')));
  assert.ok(errors.some((e) => e.includes('waves.overrides.countMax')));
});

test('data/weapons.json generates and merges the two new armory weapons with validated costs and VFX', () => {
  const data = readWeapons();
  assert.deepEqual(validateWeapons(data), []);
  assert.equal(generatedWeaponsSource(data), fs.readFileSync(new URL('../src/weapons.generated.js', import.meta.url), 'utf8'));
  assert.deepEqual(UPGRADE_WEAPON_ORDER, ['arcloom', 'railspike', 'rimecaster', 'anchor']);
  assert.deepEqual(WEAPON_ORDER.slice(-4), ['arcloom', 'railspike', 'rimecaster', 'anchor']);
  assert.equal(WEAPON_DEFS.arcloom.chainTargets, 3);
  assert.equal(WEAPON_DEFS.railspike.pierce, 4);
  assert.equal(WEAPON_DEFS.rimecaster.frostFactor, 0.52);
  assert.equal(WEAPON_DEFS.anchor.gravityPull, 180);
  assert.deepEqual(WEAPON_ACQUISITION.arcloom, { type: 'requisition', costReq: 180 });
  assert.deepEqual(WEAPON_ACQUISITION.railspike, { type: 'mixed', costReq: 160, costSamples: 5 });
  assert.equal(UPGRADE_WEAPON_DEFS.railspike.vfx, 'shrapnel-spark');
  const bad = structuredClone(data);
  bad.weapons.arcloom.chainTargets = 99;
  bad.weapons.arcloom.chainRadius = 1;
  bad.weapons.arcloom.chainFalloff = 5;
  bad.weapons.railspike.magSize = 0;
  bad.weapons.railspike.vfx = 'missing-vfx';
  bad.weapons.railspike.acquisition.costSamples = -1;
  bad.weapons.rimecaster.frostFactor = 2;
  bad.weapons.anchor.gravityRadius = 9999;
  const errors = validateWeapons(bad);
  assert.ok(errors.some((e) => e.includes('chainTargets')));
  assert.ok(errors.some((e) => e.includes('chainRadius')));
  assert.ok(errors.some((e) => e.includes('chainFalloff')));
  assert.ok(errors.some((e) => e.includes('magSize')));
  assert.ok(errors.some((e) => e.includes('.vfx')));
  assert.ok(errors.some((e) => e.includes('acquisition')));
  assert.ok(errors.some((e) => e.includes('frostFactor')));
  assert.ok(errors.some((e) => e.includes('gravityRadius')));
});
