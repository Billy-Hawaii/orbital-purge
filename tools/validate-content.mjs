#!/usr/bin/env node
import { validateAll, readWaves, readWeapons } from './content-lib.mjs';

const result = validateAll();
if (!result.ok) {
  console.error('Content validation FAILED');
  if (result.waves.errors.length) for (const e of result.waves.errors) console.error(`data/waves.json ${e}`);
  if (result.weapons.errors.length) for (const e of result.weapons.errors) console.error(`data/weapons.json ${e}`);
  for (const l of result.levels) for (const e of l.errors) console.error(`${l.id} ${e}`);
  process.exit(1);
}
console.log(`Content validation PASS: waves (${Object.keys(readWaves().layouts).length} layouts), weapons (${Object.keys(readWeapons().weapons).length} new defs), ${result.levels.length} level draft(s)`);
