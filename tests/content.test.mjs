import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  validateAll, validateWaves, validateLevel, readWaves, generatedSource, GENERATED_PATH, listLevelFiles,
} from '../tools/content-lib.mjs';
import { WAVE_PLANS } from '../src/content.generated.js';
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
  assert.ok(errors.some((e) => e.includes('dynamicObjects[2].id')));
  assert.ok(errors.some((e) => e.includes('triggers[0].event')));
  assert.ok(errors.some((e) => e.includes('objectives[0].type')));
  assert.ok(errors.some((e) => e.includes('rewards[0].type')));
  assert.ok(errors.some((e) => e.includes('waves.overrides.countMax')));
});
