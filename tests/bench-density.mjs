#!/usr/bin/env node
// Microbenchmark for the simulation under increasing active-enemy density.
// Usage: npm run bench:density
import { Game } from '../src/sim.js';

const targets = [12, 40, 68, 96];
const results = [];
for (const target of targets) {
  const g = new Game({ seed: 12345 });
  g.waveTimer = 99999; g.player.hp = 1e9; g.player.invuln = 1e9;
  let tries = 0;
  while (g.enemies.length < target && tries < 6000) {
    tries++;
    const a = tries * 2.399, r = 160 + ((tries * 37) % 500);
    g.spawnEnemy(tries % 9 === 0 ? 'spitter' : 'skitter', g.player.x + Math.cos(a) * r, g.player.y + Math.sin(a) * r, { alerted: true });
  }
  for (let i = 0; i < 80; i++) g.step(1 / 60);
  const start = process.hrtime.bigint();
  const steps = 600;
  for (let i = 0; i < steps; i++) g.step(1 / 60);
  const ms = Number(process.hrtime.bigint() - start) / 1e6 / steps;
  results.push({ target, active: g.enemies.length, msPerStep: +ms.toFixed(3), sparkPool: g._sparkPool.length });
}
console.log(JSON.stringify({ seed: 12345, stepsPerSample: 600, results }, null, 2));
