#!/usr/bin/env node
import { validateAll, readWaves } from './content-lib.mjs';

const result = validateAll();
if (!result.ok) {
  console.error('Content validation FAILED');
  if (result.waves.errors.length) for (const e of result.waves.errors) console.error(`data/waves.json ${e}`);
  for (const l of result.levels) for (const e of l.errors) console.error(`${l.id} ${e}`);
  process.exit(1);
}
console.log(`Content validation PASS: waves (${Object.keys(readWaves().layouts).length} layouts), ${result.levels.length} level draft(s)`);
