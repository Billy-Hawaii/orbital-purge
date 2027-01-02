import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { Game } from '../src/sim.js';
import { CARDINAL_DIRECTIONS, directionFromAngle, directionFromVector } from '../src/directions.js';
import {
  PLAYER_DEF, ENEMY_DEFS, ENEMY_CAP, LZ, WORLD, EXTRACTION_TIME, RESUPPLY_DELAY,
  STRATAGEMS, ROCKS, ORBITAL_DELAY, ORBITAL_UNIT_DAMAGE,
  ACTION_TIMERS, WEAPON_DEFS, WEAPON_ORDER, WEAPON_ACQUISITION, SERVICE_TRACK, MISSIONS, DIFFICULTIES, MODIFIERS, PERKS, ARMORS, ARMOR_ORDER, RANKS, rankForXp,
  WORLDS, WORLD_ORDER,
} from '../src/config.js';
import { generateWorld, LAYOUTS } from '../src/worldgen.js';
import { MAP_DETAIL } from '../src/map-detail-assets.js';
import { DIRECTIONAL_ASSETS } from '../src/directional-assets.js';
import { OBJECT_ANIMATIONS } from '../src/object-animation-assets.js';
import { ISO_FLOORS } from '../src/iso-floor-assets.js';
import { ISO_ACTORS } from '../src/iso-actor-assets.js';
import { ISO_OBJECT_ANIMATIONS } from '../src/iso-object-animation-assets.js';
import { ISO_VFX } from '../src/iso-vfx-assets.js';
import { worldToIso, isoToWorld, isoDepth, isoDiamond, isoFootprint, worldToGrid, gridToWorld, gridToIso, isoToGrid, isoFacing, isoFacingAngle } from '../src/isometric.js';
import { CAMPAIGN, CAMPAIGN_ENDING, getCampaignMission, isCampaignMissionUnlocked, isCampaignComplete, nextCampaignMission } from '../src/story.js';
import { SpatialHash } from '../src/spatial-hash.js';
import { UPGRADE_VFX } from '../src/upgrade-vfx-assets.js';

function quietGame(seed = 12345) {
  const g = new Game({ seed });
  g.waveTimer = 9999;
  return g;
}
function run(g, seconds) {
  const ticks = Math.ceil(seconds * 60);
  for (let i = 0; i < ticks && g.status === 'playing'; i++) g.step(1 / 60);
}
function input(g, code) {
  let result;
  for (const dir of code) result = g.inputArrow(dir);
  return result;
}

test('starts with one trooper, 12 idle Brood guards, three Spires and locked extraction', () => {
  const g = new Game({ seed: 9 });
  assert.equal(g.status, 'playing');
  assert.equal(g.player.hp, PLAYER_DEF.maxHp);
  assert.equal(g.player.ammo, PLAYER_DEF.magSize);
  assert.equal(g.player.reserve, PLAYER_DEF.startReserve);
  assert.equal(g.player.stims, PLAYER_DEF.startStims);
  assert.equal(g.player.grenades, PLAYER_DEF.startGrenades);
  assert.equal(g.spires.length, 3);
  assert.ok(g.spires.every((s) => s.alive && s.hp === 420));
  assert.equal(g.enemies.length, 12);
  assert.equal(g.enemies.filter((e) => e.type === 'skitter').length, 9);
  assert.equal(g.enemies.filter((e) => e.type === 'spitter').length, 3);
  assert.ok(g.enemies.every((e) => !e.alerted));
  assert.equal(g.extraction.available, false);
  assert.equal(g.extraction.called, false);
  assert.equal(g.targeting, null);
  for (const s of STRATAGEMS) assert.equal(g.stratagemCd[s.id], 0);
});

test('WASD movement, dash windup, dash cooldown and rock collision behave', () => {
  const g = quietGame();
  g.enemies = [];
  g.setAim(g.player.x + 200, g.player.y);
  const x0 = g.player.x;
  g.setMove(1, 0);
  run(g, 0.5);
  assert.ok(g.player.x - x0 > 95, 'moving right should cover about 109 px in half a second');
  assert.equal(g.player.y, LZ.y - 66);
  g.setMove(0, 0);
  const x1 = g.player.x;
  assert.equal(g.dash(1, 0), true);
  run(g, 0.16);
  assert.ok(g.player.x - x1 > 90, 'dash should burst forward');
  assert.equal(g.dash(1, 0), false, 'dash is on cooldown');
  assert.ok(g.player.dashCooldown > 0);
  run(g, PLAYER_DEF.dashCooldown + 0.05);
  assert.equal(g.player.dashCooldown, 0);
  // Walk directly into a rock - the trooper must not end up inside it.
  const rock = g.rocks[0];
  g.player.x = rock.x - rock.r - g.player.radius - 40;
  g.player.y = rock.y;
  g.setMove(1, 0);
  run(g, 0.5);
  assert.ok(Math.hypot(g.player.x - rock.x, g.player.y - rock.y) >= rock.r + g.player.radius - 0.2);
});

test('rifle shots spend ammo, reload from reserve, and a dry magazine triggers reload', () => {
  const g = quietGame();
  g.enemies = [];
  g.setAim(g.player.x + 200, g.player.y);
  g.setFiring(true);
  run(g, 0.3);
  assert.ok(g.player.ammo < PLAYER_DEF.magSize);
  assert.ok(g.stats.shotsFired >= 2);
  g.setFiring(false);
  const before = g.player.ammo, reserve = g.player.reserve;
  assert.equal(g.startReload(), true);
  assert.equal(g.startReload(), false);
  run(g, PLAYER_DEF.reloadTime + 0.03);
  assert.equal(g.player.ammo, PLAYER_DEF.magSize);
  assert.equal(g.player.reserve, reserve - (PLAYER_DEF.magSize - before));
  g.player.ammo = 0; g.player.reserve = 20; g.player.reloadTimer = 0; g.player.fireCooldown = 0;
  g.setFiring(true);
  run(g, 0.03);
  assert.ok(g.player.reloadTimer > 0, 'firing on an empty magazine starts reload automatically');
  g.player.ammo = 0; g.player.reserve = 0; g.player.reloadTimer = 0;
  g.setFiring(true); run(g, 0.04);
  assert.ok(g.events.some((e) => e.type === 'dryFire'));
});

test('bullets damage and kill bugs, leave ichor VFX, and Brutes always drop a sample', () => {
  const g = quietGame();
  g.enemies = [];
  const p = g.player;
  const e = g.spawnEnemy('skitter', p.x + 90, p.y, { alerted: false });
  e.hp = 20; // this test isolates projectile collision, not the two-hit Skitter math
  g.setAim(e.x, e.y);
  p.angle = Math.atan2(e.y - p.y, e.x - p.x);
  g._firePlayer();
  assert.equal(g.player.ammo, PLAYER_DEF.magSize - 1);
  assert.equal(g.projectiles.length, 1);
  run(g, 0.28);
  assert.equal(e.alive, false, 'the travelling bullet should hit and finish a weakened Skitter');
});

test('a Skitter requires two rifle hits; a Brute takes several and drops a collectible sample', () => {
  const g = quietGame();
  g.enemies = [];
  const p = g.player;
  const sk = g.spawnEnemy('skitter', p.x + 70, p.y);
  g._damageEnemy(sk, 24, 'test');
  assert.equal(sk.alive, true);
  assert.equal(sk.hp, 2);
  g._damageEnemy(sk, 24, 'test');
  assert.equal(sk.alive, false);
  assert.ok(g.vfx.some((v) => v.kind === 'ichor'));
  const brute = g.spawnEnemy('brute', p.x + 140, p.y);
  g._damageEnemy(brute, 999, 'test');
  assert.equal(g.stats.bruteKills, 1);
  assert.equal(g.pickups.length, 1);
  assert.equal(g.pickups[0].kind, 'sample');
  const sample = g.pickups[0];
  p.x = sample.x; p.y = sample.y;
  run(g, 0.05);
  assert.equal(g.stats.samples, 1);
  assert.equal(g.pickups.length, 0);
});

test('Skitters chase and bite; Spitters fire acid; Brutes telegraph and charge', () => {
  const bite = quietGame(5);
  bite.enemies = [];
  bite.spawnEnemy('skitter', bite.player.x + 130, bite.player.y, { alerted: true });
  run(bite, 2.2);
  assert.ok(bite.player.hp < bite.player.maxHp, 'a nearby alerted Skitter should land bites');
  assert.ok(bite.events.some((e) => e.type === 'playerHurt' && e.source === 'skitter'));

  const spit = quietGame(5);
  spit.enemies = [];
  const s = spit.spawnEnemy('spitter', spit.player.x + 300, spit.player.y, { alerted: true });
  s.attackTimer = 0;
  spit.step(1 / 60);
  assert.ok(spit.acidShots.length >= 1);
  assert.ok(spit.events.some((e) => e.type === 'acidSpit'));

  const brute = quietGame(5);
  brute.enemies = [];
  const bruteEnemy = brute.spawnEnemy('brute', brute.player.x + 300, brute.player.y, { alerted: true });
  bruteEnemy.chargeCooldown = 0;
  run(brute, 0.1);
  assert.ok(brute.events.some((e) => e.type === 'bruteWindup'), 'Brute should telegraph before charging');
});

test('a completed Orbital Lance code arms target selection; blast damages units and yourself', () => {
  const g = quietGame();
  g.enemies = [];
  const p = g.player;
  const e = g.spawnEnemy('brute', p.x + 260, p.y, { alerted: false });
  e.attackTimer = 99;
  assert.equal(g.inputArrow('up').pending, true);
  assert.equal(g.inputArrow('down').ok, false);
  const armed = input(g, ['up', 'right', 'down']);
  assert.equal(armed.ok, true);
  assert.equal(g.targeting.type, 'orbital');
  assert.equal(g.stratagemCd.orbital, 0, 'cooldown starts on target confirmation');
  assert.equal(g.callOrbital(e.x, e.y), true);
  assert.equal(g.targeting, null);
  assert.ok(g.stratagemCd.orbital > 17);
  assert.equal(g.strikes.length, 1);
  run(g, ORBITAL_DELAY - 0.12);
  assert.equal(e.hp, ENEMY_DEFS.brute.hp, 'no damage before the telegraph finishes');
  run(g, 0.2);
  assert.equal(e.alive, true, 'a 190-damage Lance leaves a 240 HP Brute alive');
  assert.equal(Math.round(e.hp), 50);
});

test('Orbital Lance is friendly fire and cooldown prevents a repeated code', () => {
  const g = quietGame();
  g.enemies = [];
  g.setAim(g.player.x + 260, g.player.y);
  const target = { x: g.player.x, y: g.player.y };
  input(g, ['up', 'right', 'down']);
  assert.equal(g.callOrbital(target.x, target.y), true);
  run(g, ORBITAL_DELAY + 0.08);
  assert.ok(g.player.hp < g.player.maxHp, 'standing in your own orbital strike hurts');
  g.inputBuffer = [];
  const denied = input(g, ['up', 'right', 'down']);
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'cooldown');
  assert.equal(g.targeting, null);
});

test('Resupply arrow code restores the loadout after its landing delay', () => {
  const g = quietGame();
  g.enemies = [];
  const p = g.player;
  p.ammo = 0; p.reserve = 0; p.stims = 0; p.grenades = 0;
  const res = input(g, ['down', 'down', 'up', 'right']);
  assert.equal(res.ok, true);
  assert.ok(g.pendingResupply);
  assert.ok(g.stratagemCd.resupply > 29);
  run(g, RESUPPLY_DELAY + 0.06);
  assert.equal(p.ammo, PLAYER_DEF.magSize);
  assert.equal(p.reserve, PLAYER_DEF.startReserve);
  assert.equal(p.stims, 1);
  assert.equal(p.grenades, 1);
  assert.equal(g.supplyPods.length, 1);
  assert.ok(g.events.some((e) => e.type === 'resupplyLanded'));
  g.inputArrow('down');
  assert.equal(g.inputBuffer.length, 1, 'cooldown does not stop buffering a new code');
});

test('stim heals, grenades arc and explode with self-damage, dash grants a dodge window', () => {
  const g = quietGame();
  g.enemies = [];
  const p = g.player;
  p.hp = 30;
  assert.equal(g.useStim(), true);
  assert.equal(p.hp, 30 + PLAYER_DEF.stimHeal);
  assert.equal(g.useStim(), true);
  assert.equal(p.hp, p.maxHp);
  assert.equal(g.useStim(), false, 'already at full health');
  p.hp = 40;
  g.setAim(p.x + 180, p.y);
  assert.equal(g.throwGrenade(g.aim.x, g.aim.y), true);
  assert.equal(p.grenades, PLAYER_DEF.startGrenades - 1);
  assert.equal(g.grenades.length, 1);
  const e = g.spawnEnemy('skitter', p.x + 180, p.y, { alerted: false });
  run(g, PLAYER_DEF.grenadeFuse + 0.05);
  assert.equal(e.alive, false);
  assert.ok(g.events.some((ev) => ev.type === 'grenadeExploded'));
  // Dash protects from a hit during the dodge window.
  const g2 = quietGame(); g2.enemies = [];
  g2.dash(1, 0);
  const hp = g2.player.hp;
  assert.equal(g2.damagePlayer(20, g2.player.x, g2.player.y, 'test'), false);
  assert.equal(g2.player.hp, hp);
});

test('destroying all three Spires unlocks Extraction; the code starts a 22 s countdown', () => {
  const g = quietGame();
  g.enemies = [];
  for (const dir of ['up', 'up', 'down', 'down']) g.inputArrow(dir);
  assert.equal(g.extraction.available, false);
  assert.equal(g.extraction.called, false);
  assert.ok(g.events.some((e) => e.type === 'stratagemDenied' && e.reason === 'objectives'));
  for (const s of g.spires) g._damageSpire(s, 999, 'test');
  assert.equal(g.getRemainingSpires().length, 0);
  assert.equal(g.stats.spiresDestroyed, 3);
  assert.equal(g.extraction.available, true);
  assert.ok(g.events.some((e) => e.type === 'extractionAvailable'));
  g.enemies = []; // discrete test of the countdown, not a combat simulation
  g.waveTimer = 9999;
  const res = input(g, ['up', 'up', 'down', 'down']);
  assert.equal(res.ok, true);
  assert.equal(g.extraction.called, true);
  assert.equal(g.extraction.timer, EXTRACTION_TIME);
  g._spawnAmbientWave = () => { g.waveTimer = 9999; };
  run(g, EXTRACTION_TIME - 0.1);
  assert.equal(g.status, 'playing');
  g.player.x = LZ.x - 500; g.player.y = LZ.y;
  run(g, 0.2);
  assert.equal(g.extraction.dropshipArrived, true);
  assert.equal(g.status, 'playing', 'arrival alone is not a win if you are away from the ring');
  g.player.x = LZ.x; g.player.y = LZ.y;
  run(g, 0.05);
  assert.equal(g.status, 'ended');
  assert.equal(g.result, 'victory');
  assert.equal(g.endReason, 'extraction');
});

test('passive player is overwhelmed; ambient waves spawn and threat escalates', () => {
  const g = new Game({ seed: 123 });
  let waves = 0;
  const start = g.enemies.length;
  for (let i = 0; i < 60 * 35 && g.status === 'playing'; i++) {
    g.step(1 / 60);
    for (const e of g.drainEvents()) if (e.type === 'waveSpawned') waves++;
  }
  assert.ok(g.enemies.length + g.stats.kills >= start, 'enemies should exist and be killed or spawned');
  assert.ok(waves >= 1, 'ambient waves should spawn');
  assert.equal(g.status, 'ended');
  assert.equal(g.result, 'defeat');
});

test('same seed and same inputs are deterministic', () => {
  const a = quietGame(777), b = quietGame(777);
  for (const g of [a, b]) {
    g.setMove(1, -0.2); g.setAim(g.player.x + 160, g.player.y - 80); g.setFiring(true);
  }
  run(a, 2.4); run(b, 2.4);
  assert.ok(Math.abs(a.player.x - b.player.x) < 1e-9);
  assert.ok(Math.abs(a.player.y - b.player.y) < 1e-9);
  assert.equal(a.stats.shotsFired, b.stats.shotsFired);
  assert.equal(a.enemies.length, b.enemies.length);
  assert.ok(Math.abs(a.player.hp - b.player.hp) < 1e-9);
});

test('cardinal facing maps aim and movement angles to matching up/down/left/right art', () => {
  assert.deepEqual(CARDINAL_DIRECTIONS, ['east', 'south', 'west', 'north']);
  assert.equal(directionFromAngle(0), 'east');
  assert.equal(directionFromAngle(Math.PI / 2), 'south');
  assert.equal(directionFromAngle(Math.PI), 'west');
  assert.equal(directionFromAngle(-Math.PI / 2), 'north');
  assert.equal(directionFromVector(1, 0), 'east');
  assert.equal(directionFromVector(0, 1), 'south');
  assert.equal(directionFromVector(-1, 0), 'west');
  assert.equal(directionFromVector(0, -1), 'north');
  assert.equal(directionFromVector(0, 0, 'west'), 'west');
  assert.equal(directionFromAngle(Number.NaN), 'east');
});

test('walk-animation intent is set only while the player or Brood actually moves', () => {
  const g = quietGame();
  g.enemies = [];
  g.setAim(g.player.x + 200, g.player.y);
  g.setMove(1, 0);
  g.step(1 / 60);
  assert.equal(g.player.moving, true);
  g.setMove(0, 0);
  g.step(1 / 60);
  assert.equal(g.player.moving, false);

  const chase = quietGame();
  chase.enemies = [];
  const bug = chase.spawnEnemy('skitter', chase.player.x + 200, chase.player.y, { alerted: true });
  chase.step(1 / 60);
  assert.equal(bug.moving, true, 'a chasing Skitter plays its scuttle cycle');

  const windup = quietGame();
  windup.enemies = [];
  const brute = windup.spawnEnemy('brute', windup.player.x + 300, windup.player.y, { alerted: true });
  brute.chargeCooldown = 0; brute.attackTimer = 99;
  windup.step(1 / 60);
  assert.equal(brute.chargeState, 'windup');
  assert.equal(brute.moving, false, 'a windup Brute holds its stance until the charge');
  for (let i = 0; i < 40; i++) windup.step(1 / 60);
  assert.equal(brute.chargeState, 'charging');
  assert.equal(brute.moving, true, 'the charging Brute switches to its stomp cycle');
});

test('attack and defend action states are triggered by real gameplay beats', () => {
  // Player: firing -> attack; dash -> defend. Timers decay with simulation time.
  const g = quietGame();
  g.enemies = [];
  g.setAim(g.player.x + 200, g.player.y);
  g._firePlayer();
  assert.equal(g.player.attackAnimTimer, ACTION_TIMERS.player.attack);
  assert.equal(g.player.attackAnimStart, g.time);
  run(g, 0.12);
  assert.ok(g.player.attackAnimTimer < ACTION_TIMERS.player.attack);
  assert.equal(g.dash(1, 0), true);
  assert.equal(g.player.defendAnimTimer, ACTION_TIMERS.player.defend);
  assert.equal(g.player.defendAnimStart, g.time);
  run(g, 0.7);
  assert.equal(g.player.defendAnimTimer, 0);
  assert.equal(g.player.attackAnimTimer, 0);

  // Skitter: a bite triggers attack; a survived hit triggers a defensive hunker.
  const bite = quietGame();
  bite.enemies = [];
  const sk = bite.spawnEnemy('skitter', bite.player.x + 28, bite.player.y, { alerted: true });
  sk.attackTimer = 0;
  bite.step(1 / 60);
  assert.ok(sk.attackAnimTimer > 0, 'Skitter bite starts its attack frames');
  const hit = quietGame();
  hit.enemies = [];
  const sk2 = hit.spawnEnemy('skitter', hit.player.x + 160, hit.player.y);
  hit._damageEnemy(sk2, 5, 'test');
  assert.equal(sk2.hp, 21);
  assert.equal(sk2.defendAnimTimer, ACTION_TIMERS.skitter.defend, 'surviving Skitter braces');

  // Spitter: firing acid triggers attack; a survived hit triggers its tuck.
  const spit = quietGame();
  spit.enemies = [];
  const sp = spit.spawnEnemy('spitter', spit.player.x + 280, spit.player.y, { alerted: true });
  sp.attackTimer = 0;
  spit.step(1 / 60);
  assert.ok(spit.acidShots.length >= 1);
  assert.ok(sp.attackAnimTimer > 0, 'Spitter acid shot starts its attack frames');
  const sp2 = spit.spawnEnemy('spitter', spit.player.x + 180, spit.player.y + 40);
  spit._damageEnemy(sp2, 5, 'test');
  assert.ok(sp2.defendAnimTimer > 0, 'surviving Spitter tucks into defend');

  // Brute: windup braces (defend), then charging plays its attack frames.
  const brute = quietGame();
  brute.enemies = [];
  const br = brute.spawnEnemy('brute', brute.player.x + 300, brute.player.y, { alerted: true });
  br.chargeCooldown = 0; br.attackTimer = 99;
  brute.step(1 / 60);
  assert.equal(br.chargeState, 'windup');
  assert.ok(br.defendAnimTimer > 0, 'Brute windup uses the defensive brace');
  for (let i = 0; i < 40; i++) brute.step(1 / 60);
  assert.equal(br.chargeState, 'charging');
  assert.ok(br.attackAnimTimer > 0, 'Brute charge uses the attack animation');
  assert.equal(br.defendAnimTimer, 0);
});

test('four-weapon arsenal: switching, separate ammo pools, shotgun pellets, grinder fire rate and Longspur cycling', () => {
  const g = quietGame();
  g.enemies = [];
  const p = g.player;
  assert.equal(p.weapon, 'rifle');
  assert.equal(p.arsenal.ripper.ammo, WEAPON_DEFS.ripper.magSize);
  assert.equal(p.arsenal.grinder.reserve, WEAPON_DEFS.grinder.reserveMax);
  assert.equal(p.arsenal.longspur.ammo, WEAPON_DEFS.longspur.magSize);
  g.setAim(p.x + 200, p.y);
  g.setFiring(true); run(g, 0.08); g.setFiring(false);
  assert.ok(p.ammo < 24);
  const rifleAmmo = p.ammo;
  assert.equal(g.switchWeapon('ripper'), true);
  assert.equal(p.weapon, 'ripper');
  assert.equal(p.ammo, WEAPON_DEFS.ripper.magSize);
  assert.equal(p.arsenal.rifle.ammo, rifleAmmo, 'rifle magazine is preserved');
  assert.equal(g.switchWeapon('ripper'), false, 'switching to the current weapon is a no-op');
  assert.equal(g.switchWeapon('nope'), false);

  // Shotgun: one trigger pulls = 7 pellets, one round, all gore-tagged.
  g.projectiles = [];
  g._firePlayer();
  assert.equal(g.projectiles.length, 7);
  assert.equal(p.ammo, WEAPON_DEFS.ripper.magSize - 1);
  assert.ok(g.projectiles.every((b) => b.source === 'ripper' && b.damage === WEAPON_DEFS.ripper.damage && b.gore > 2));
  assert.equal(g.switchWeapon('grinder'), true);
  assert.equal(p.weapon, 'grinder');
  assert.equal(p.ammo, WEAPON_DEFS.grinder.magSize);
  g.projectiles = [];
  g._firePlayer();
  assert.equal(g.projectiles.length, 1);
  assert.equal(g.projectiles[0].source, 'grinder');
  assert.ok(WEAPON_DEFS.grinder.fireDelay < WEAPON_DEFS.rifle.fireDelay);
  g.projectiles = [];
  const shotsBeforeGrinder = g.stats.shotsFired;
  g.setFiring(true); run(g, 0.5); g.setFiring(false);
  assert.ok(g.stats.shotsFired - shotsBeforeGrinder >= 4, 'the grinder fires much faster than a rifle');
  assert.equal(g.cycleWeapon(1), true);
  assert.equal(p.weapon, 'longspur', 'wheel/Q cycles grinder → longspur');
  assert.equal(g.cycleWeapon(1), true);
  assert.equal(p.weapon, 'rifle', 'wheel/Q cycles longspur → rifle');
  // Switching away from a reload cancels it without losing the stored magazine.
  g.switchWeapon('ripper'); p.ammo = 1; g.startReload();
  assert.ok(p.reloadTimer > 0);
  g.switchWeapon('grinder');
  assert.equal(p.reloadTimer, 0);
  g.switchWeapon('ripper');
  assert.equal(p.ammo, 1, 'unspent Ripper ammo survives weapon switching');
});

test('gore system: heavy kills gib into generated VFX, leave blood decals, and player hits bleed', () => {
  const g = quietGame();
  g.enemies = [];
  const p = g.player;
  const bug = g.spawnEnemy('skitter', p.x + 120, p.y);
  g._damageEnemy(bug, 999, 'orbital');
  assert.equal(bug.alive, false);
  assert.equal(bug.gibbed, true, 'orbital overkill guarantees a gib');
  assert.equal(g.stats.gibs, 1);
  assert.ok(g.vfx.some((v) => v.kind === 'gore'), 'gore-burst VFX queued');
  assert.ok(g.vfx.some((v) => v.kind === 'blood'), 'blood-spurt VFX queued');
  assert.ok(g.vfx.some((v) => v.kind === 'ichor'), 'alien ichor still plays');
  assert.ok(g.decals.some((d) => d.kind === 'blood'), 'persistent crimson decal added');
  assert.ok(g.sparks.some((s) => s.color === '#ff4938'), 'crimson gore particles');

  const g2 = quietGame();
  g2.enemies = [];
  const before = g2.player.hp;
  assert.equal(g2.damagePlayer(12, g2.player.x, g2.player.y, 'spitter'), true);
  assert.ok(g2.player.hp < before);
  assert.ok(g2.vfx.some((v) => v.kind === 'blood'));
  assert.ok(g2.decals.some((d) => d.kind === 'blood'));
  assert.ok(g2.sparks.some((s) => s.color === '#ff3b2f'));
  // A normal kill still gets a blood decal, but the gib roll controls gore.
  const g3 = quietGame();
  g3.enemies = [];
  const bug3 = g3.spawnEnemy('spitter', g3.player.x + 120, g3.player.y);
  g3._damageEnemy(bug3, 999, 'test');
  assert.ok(g3.decals.some((d) => d.kind === 'blood'));
});

test('four operations: Purge Spires, Hatch nests, Dead Drop caches and Silent Uplink rings each unlock extraction', () => {
  assert.deepEqual(MISSIONS.map((m) => m.id), ['purge', 'hatch', 'recovery', 'uplink']);
  const purge = quietGame();
  assert.equal(purge.mission.id, 'purge');
  assert.equal(purge.spires.length, 3);
  assert.ok(purge.spires.every((s) => s.kind === 'spire' && s.hp === 420 && s.maxHp === 420 && s.alive));

  const hatch = new Game({ seed: 9, missionId: 'hatch' });
  hatch.enemies = []; hatch.waveTimer = 9999;
  assert.equal(hatch.spires.length, 4);
  assert.ok(hatch.spires.every((s) => s.kind === 'nest' && s.hp === 150));
  assert.equal(hatch.extraction.available, false);
  for (const nest of hatch.spires) hatch._damageSpire(nest, 999, 'test');
  assert.ok(hatch.spires.every((s) => !s.alive));
  assert.equal(hatch.extraction.available, true, 'last nest should unlock extraction');
  const nestEvents = hatch.drainEvents();
  assert.ok(nestEvents.some((e) => e.type === 'spireDestroyed' && e.objectiveKind === 'nest'));
  assert.ok(nestEvents.some((e) => e.type === 'extractionAvailable'));

  const recovery = new Game({ seed: 9, missionId: 'recovery' });
  recovery.enemies = []; recovery.waveTimer = 9999;
  assert.equal(recovery.spires.length, 4);
  assert.ok(recovery.spires.every((s) => s.kind === 'cache' && s.hp === 1));
  assert.equal(recovery.extraction.available, false);
  const cache = recovery.spires[0];
  assert.equal(recovery._blocked(cache.x, cache.y, 12), false, 'cache is a walk-over pickup, not a wall');
  for (const c of recovery.spires) {
    recovery.player.x = c.x; recovery.player.y = c.y;
    recovery.step(1 / 60);
    assert.equal(c.alive, false, `${c.name} should be collected on contact`);
  }
  assert.equal(recovery.stats.samples, 4, 'each cache counts as a recovered sample');
  assert.equal(recovery.extraction.available, true, 'last cache should unlock extraction');
  assert.ok(recovery.drainEvents().some((e) => e.type === 'cacheCollected'));

  const uplink = new Game({ seed: 9, missionId: 'uplink' });
  uplink.enemies = []; uplink.waveTimer = 9999;
  assert.equal(uplink.spires.length, 3);
  assert.ok(uplink.spires.every((s) => s.kind === 'uplink' && s.progress === 0 && s.holdTime === 8));
  assert.equal(uplink._blocked(uplink.spires[0].x, uplink.spires[0].y, 12), false, 'relay ring is a hold zone, not a wall');
  for (const beacon of uplink.spires) {
    uplink.player.x = beacon.x; uplink.player.y = beacon.y;
    for (let i = 0; i < Math.ceil((beacon.holdTime + 0.15) * 60) && beacon.alive; i++) uplink.step(1 / 60);
    assert.equal(beacon.alive, false, `${beacon.name} should come online while the trooper holds the ring`);
    assert.equal(beacon.progress, 1);
  }
  assert.equal(uplink.stats.spiresDestroyed, 3);
  assert.equal(uplink.extraction.available, true, 'last relay should unlock extraction');
  const uplinkEvents = uplink.drainEvents();
  assert.equal(uplinkEvents.filter((e) => e.type === 'uplinkActivated').length, 3);
  assert.ok(uplinkEvents.some((e) => e.type === 'extractionAvailable'));

  const interrupted = new Game({ seed: 9, missionId: 'uplink' });
  interrupted.enemies = []; interrupted.waveTimer = 9999;
  const relay = interrupted.spires[0];
  interrupted.player.x = relay.x; interrupted.player.y = relay.y;
  run(interrupted, 1.5);
  const partial = relay.progress;
  assert.ok(partial > 0 && relay.alive, 'holding the ring starts a partial upload');
  interrupted.player.x = relay.x + 200; interrupted.player.y = relay.y;
  run(interrupted, 1);
  assert.ok(relay.progress < partial, 'leaving the ring bleeds uplink progress');
  assert.equal(relay.alive, true);
});

test('mission conditions alter the fight: ironhide health, jammer cooldowns, dry-vault reserves and frenzy tempo', () => {
  const base = new Game({ seed: 1 });
  base.enemies = []; base.waveTimer = 9999;
  const ironhide = new Game({ seed: 1, modifiers: ['ironhide'] });
  ironhide.enemies = []; ironhide.waveTimer = 9999;
  const baseBug = base.spawnEnemy('skitter', 900, 900);
  const ironBug = ironhide.spawnEnemy('skitter', 900, 900);
  assert.equal(baseBug.maxHp, 26);
  assert.ok(ironBug.maxHp > baseBug.maxHp, 'Ironhide Shells raises Brood health');

  input(base, ['up', 'right', 'down']);
  assert.equal(base.targeting.type, 'orbital');
  base.callOrbital(800, 900);
  const jammer = new Game({ seed: 1, modifiers: ['jammer'] });
  jammer.enemies = []; jammer.waveTimer = 9999;
  input(jammer, ['up', 'right', 'down']);
  jammer.callOrbital(800, 900);
  assert.ok(jammer.stratagemCd.orbital > base.stratagemCd.orbital * 1.3, 'Orbital Static stretches cooldowns');

  const dry = new Game({ seed: 1, modifiers: ['scarcity'] });
  assert.equal(dry.player.reserve, Math.floor(WEAPON_DEFS.rifle.reserveMax * 0.75));
  const freshStandard = new Game({ seed: 1 });
  const frenzy = new Game({ seed: 1, modifiers: ['frenzy'] });
  assert.ok(frenzy.waveTimer < freshStandard.waveTimer, 'Frenzied Brood brings the first wave sooner');
  const fog = new Game({ seed: 1, modifiers: ['sporeFog'] });
  assert.equal(fog.hasModifier('sporeFog'), true);
});

test('difficulty tiers, starting weapon, boosters and Vanguard rank thresholds work', () => {
  assert.deepEqual(DIFFICULTIES.map((d) => d.id), ['recruit', 'standard', 'veteran', 'legend']);
  const standard = new Game({ seed: 3, difficultyId: 'standard' });
  const veteran = new Game({ seed: 3, difficultyId: 'veteran' });
  assert.ok(veteran.enemies[0].maxHp > standard.enemies[0].maxHp);
  assert.ok(veteran.difficulty.xpMult > standard.difficulty.xpMult);
  assert.ok(standard.waveTimer > veteran.waveTimer);

  const medic = new Game({ seed: 3, perkId: 'fieldMedic', weaponId: 'grinder' });
  assert.equal(medic.player.maxHp, PLAYER_DEF.maxHp + 15);
  assert.equal(medic.player.hp, medic.player.maxHp);
  assert.equal(medic.player.stims, PLAYER_DEF.startStims + 1);
  assert.equal(medic.player.weapon, 'grinder');
  assert.equal(medic.player.ammo, WEAPON_DEFS.grinder.magSize);
  assert.equal(medic.player.reserve, WEAPON_DEFS.grinder.reserveMax);
  assert.ok(PERKS.butcher && PERKS.fleetfoot && PERKS.scavenger);
  const fleet = new Game({ seed: 3, perkId: 'fleetfoot' });
  assert.ok(fleet.player.speedMult > 1);
  fleet.dash(1, 0);
  assert.ok(fleet.player.dashCooldown < PLAYER_DEF.dashCooldown, 'Fleetfoot shortens dash recharge');

  assert.equal(rankForXp(0).title, RANKS[0].title);
  assert.equal(rankForXp(119).level, 1);
  assert.equal(rankForXp(120).level, 2);
  assert.equal(rankForXp(320).level, 3);
  assert.equal(rankForXp(1100).level, 5);
  assert.equal(new Game({ seed: 3, worldId: 'anvil' }).worldId, 'anvil');
  assert.equal(new Game({ seed: 3, worldId: 'not-a-world' }).worldId, 'kestrel');
});

test('Sentinel Turret stratagem deploys an autonomous sentry with limited lifetime and ammo', () => {
  const g = new Game({ seed: 77, stratagemIds: ['orbital', 'sentinel'] });
  g.waveTimer = 9999;
  g.enemies = [];
  g.waveTimer = 99999;
  const p = g.player;
  const bug = g.spawnEnemy('skitter', p.x + 150, p.y);
  const hpBefore = bug.hp;
  input(g, ['down', 'right', 'up', 'down']);
  assert.equal(g.turrets.length, 1, 'the arrow code should deploy one sentinel');
  assert.ok(g.stratagemCd.sentinel > 23, 'Sentinel should start its 24 s cooldown');
  assert.equal(g.turrets[0].ammo, 150);
  run(g, 0.8);
  assert.ok(!bug.alive || bug.hp < hpBefore, 'Sentinel should acquire and damage a target inside 520 px');
  assert.equal(g.stats.shotsHit, 0, 'sentry rounds do not inflate the player accuracy figure');
  // A second code while cooling down must not deploy another sentinel.
  input(g, ['down', 'right', 'up', 'down']);
  assert.equal(g.turrets.length, 1);
  g.enemies = [];
  run(g, 24.2);
  assert.equal(g.turrets.length, 0, 'sentinel expires after its lifetime');
  assert.ok(g.drainEvents().some((e) => e.type === 'turretExpired'));
});

test('Stratagem loadout limits active codes to the selected two supports plus extraction', () => {
  const unselected = quietGame(5);
  input(unselected, ['down', 'right', 'up', 'down']);
  assert.equal(unselected.turrets.length, 0, 'Sentinel code is inert when Sentinel is not equipped');
  const selected = new Game({ seed: 5, stratagemIds: ['sentinel', 'bogus', 'extraction', 'orbital', 'resupply'] });
  assert.deepEqual(selected.stratagemLoadout, ['sentinel', 'orbital']);
  input(selected, ['down', 'right', 'up', 'down']);
  assert.equal(selected.turrets.length, 1, 'equipped Sentinel code activates');
  const empty = new Game({ seed: 5, stratagemIds: [] });
  assert.deepEqual(empty.stratagemLoadout, ['orbital', 'resupply'], 'empty selection falls back to balanced default');
});

test('Weapon attachments and ship modules modify spread, recoil, damage and stratagem cooldowns', () => {
  const base = new Game({ seed: 19 });
  const optic = new Game({ seed: 19, attachmentId: 'optic' });
  assert.ok(Math.abs(optic.player.spreadMult - base.player.spreadMult * 0.8) < 1e-9);
  const brake = new Game({ seed: 19, attachmentId: 'brake' });
  assert.equal(brake.player.shakeMult, 0.65);
  const match = new Game({ seed: 19, attachmentId: 'match' });
  match.enemies = []; match.waveTimer = 99999; match.setAim(match.player.x + 200, match.player.y);
  match.setFiring(true); match.step(1 / 60);
  assert.ok(Math.abs(match.projectiles[0].damage - WEAPON_DEFS.rifle.damage * 1.1) < 1e-9);

  const targeting = new Game({ seed: 19, moduleIds: ['targeting'] });
  targeting.enemies = []; targeting.waveTimer = 99999;
  input(targeting, ['up', 'right', 'down']); targeting.callOrbital(800, 900);
  assert.ok(Math.abs(targeting.stratagemCd.orbital - 18 * 0.85) < 1e-9);
  const supply = new Game({ seed: 19, moduleIds: ['supply'] });
  supply.enemies = []; supply.waveTimer = 99999;
  input(supply, ['down', 'down', 'up', 'right']);
  assert.ok(Math.abs(supply.stratagemCd.resupply - 30 * 0.85) < 1e-9);
  const plating = new Game({ seed: 19, moduleIds: ['plating'] });
  const hp = plating.player.hp;
  plating.damagePlayer(20, plating.player.x, plating.player.y, 'test');
  assert.equal(hp - plating.player.hp, Math.round(20 * 0.92));
});

test('Shrieker flies over rocks to dive at the trooper and appears in nest defenders', () => {
  const g = quietGame(88);
  g.enemies = [];
  g.waveTimer = 99999;
  const rock = g.rocks[0];
  g.player.x = rock.x + rock.r + 70; g.player.y = rock.y;
  const shrieker = g.spawnEnemy('shrieker', rock.x - rock.r - 36, rock.y);
  assert.equal(shrieker.maxHp, ENEMY_DEFS.shrieker.hp);
  assert.equal(shrieker.def.flying, true);
  g.step(1 / 60);
  assert.equal(shrieker.moving, true, 'Shrieker hovers and closes directly');
  run(g, 0.35);
  assert.ok(shrieker.x > rock.x - rock.r, 'flying path ignores solid boulders');

  // A destroyed nest releases the new species in its defender pack.
  const hatch = new Game({ seed: 9, missionId: 'hatch' });
  hatch.enemies = []; hatch.waveTimer = 99999;
  hatch._damageSpire(hatch.spires[0], 999, 'test');
  assert.ok(hatch.enemies.some((e) => e.type === 'shrieker'), 'Hatch Cull nest defenders include a Shrieker');
});

test('L-7 Longspur is a semi-automatic high-damage marksman rifle', () => {
  const g = new Game({ seed: 321, weaponId: 'longspur' });
  g.enemies = []; g.waveTimer = 99999;
  const p = g.player;
  assert.equal(p.weapon, 'longspur');
  assert.equal(p.ammo, 8);
  assert.equal(p.reserve, 48);
  assert.equal(WEAPON_DEFS.longspur.damage, 66);
  assert.equal(WEAPON_DEFS.longspur.semi, true);
  g.setAim(p.x + 200, p.y);
  g.setFiring(true); run(g, 0.55);
  assert.equal(p.ammo, 7, 'holding the trigger fires only one precision shot');
  g.setFiring(false); g.step(1 / 60); g.setFiring(true); g.step(1 / 60);
  assert.equal(p.ammo, 6, 'releasing and pulling again fires the next shot');
  g.setFiring(false);
});

test('armory expansion data: twelve weapon order, acquisition routes, Merit licence and owned-weapon cycling', () => {
  assert.equal(WEAPON_ORDER.length, 12);
  assert.deepEqual(WEAPON_ORDER.slice(4, 8), ['pyre', 'splitfang', 'riptide', 'warden']);
  assert.deepEqual(WEAPON_ORDER.slice(8), ['arcloom', 'railspike', 'rimecaster', 'anchor']);
  assert.equal(WEAPON_DEFS.pyre.burnDamage, 3);
  assert.equal(WEAPON_DEFS.splitfang.pierce, 2);
  assert.equal(WEAPON_DEFS.warden.splashRadius, 92);
  assert.equal(WEAPON_ACQUISITION.pyre.type, 'requisition');
  assert.equal(WEAPON_ACQUISITION.pyre.costReq, 140);
  assert.equal(WEAPON_ACQUISITION.splitfang.type, 'mixed');
  assert.equal(WEAPON_ACQUISITION.splitfang.costSamples, 4);
  assert.equal(WEAPON_ACQUISITION.riptide.type, 'service');
  assert.equal(WEAPON_ACQUISITION.warden.type, 'campaign');
  assert.equal(SERVICE_TRACK.find((tier) => tier.id === 'issue-riptide')?.type, 'weapon');
  assert.equal(SERVICE_TRACK.find((tier) => tier.id === 'issue-riptide')?.threshold, 16);
  const owned = new Game({ seed: 41, weaponId: 'pyre', weaponIds: ['pyre', 'rifle'] });
  assert.deepEqual(owned.weaponOrder, ['rifle', 'pyre']);
  assert.deepEqual(Object.keys(owned.player.arsenal).sort(), ['pyre', 'rifle']);
  assert.equal(owned.switchWeapon('ripper'), false, 'unowned standard guns are not in this drop');
  assert.equal(owned.cycleWeapon(1), true);
  assert.equal(owned.player.weapon, 'rifle');
});

test('C-12 Pyre Carbine ignites targets for burn damage over time', () => {
  const g = new Game({ seed: 42, weaponId: 'pyre', weaponIds: ['pyre'] });
  g.waveTimer = 99999; g.enemies = []; g.projectiles = [];
  const p = g.player;
  const brute = g.spawnEnemy('brute', p.x + 100, p.y, { alerted: true });
  g.setAim(brute.x, brute.y);
  p.angle = Math.atan2(brute.y - p.y, brute.x - p.x);
  g._firePlayer();
  run(g, 0.2);
  assert.ok(brute.hp < brute.maxHp, 'Pyre bullet hits the target');
  assert.ok(brute.burnTimer > 0, 'hit starts a burn timer');
  assert.equal(brute.burnDps, 3);
  const hpAfterHit = brute.hp;
  run(g, 1.2);
  assert.ok(brute.hp < hpAfterHit, 'burn damage continues after the bullet');
});

test('R-5 Splitfang rounds pierce up to two extra enemies', () => {
  const g = new Game({ seed: 43, weaponId: 'splitfang', weaponIds: ['splitfang'] });
  g.waveTimer = 99999; g.enemies = []; g.projectiles = [];
  const p = g.player;
  const targets = [0, 48, 96].map((dx) => g.spawnEnemy('skitter', p.x + 110 + dx, p.y, { alerted: true }));
  g.setAim(p.x + 110, p.y);
  p.angle = Math.atan2(0, 110);
  g._firePlayer();
  run(g, 0.35);
  assert.equal(targets.filter((e) => !e.alive).length, 3, 'one Splitfang projectile skewers three lined-up Skitters');
});

test('X-9 Gravewarden direct hit detonates a splash blast on nearby enemies', () => {
  const g = new Game({ seed: 44, weaponId: 'warden', weaponIds: ['warden'] });
  g.waveTimer = 99999; g.enemies = []; g.projectiles = []; g.vfx = [];
  const p = g.player;
  const direct = g.spawnEnemy('skitter', p.x + 100, p.y, { alerted: true });
  const nearby = g.spawnEnemy('skitter', p.x + 138, p.y + 22, { alerted: true });
  g.setAim(direct.x, direct.y);
  p.angle = Math.atan2(direct.y - p.y, direct.x - p.x);
  g._firePlayer();
  run(g, 0.3);
  assert.equal(direct.alive, false, 'direct Gravewarden hit kills the target');
  assert.equal(nearby.alive, false, 'splash kills the nearby Skitter');
  assert.ok(g.vfx.some((v) => v.kind === 'grenadeExplosion'), 'splash explosion VFX is queued');
});

test('Tester Mode super player: god mode, infinite ammo, triple damage and zero stratagem cooldowns', () => {
  const g = new Game({ seed: 45, weaponId: 'rifle', testerMode: true });
  g.waveTimer = 99999; g.enemies = []; g.projectiles = [];
  const p = g.player;
  p.hp = 100;
  assert.equal(g.damagePlayer(80, p.x, p.y, 'tester-test'), false);
  assert.equal(p.hp, 100, 'god mode ignores damage');
  assert.equal(g.stats.damageTaken, 0);
  g.stratagemCd.orbital = 20; g.stratagemCd.resupply = 15;
  g._updateCooldowns(0.016);
  assert.equal(g.stratagemCd.orbital, 0);
  assert.equal(g.stratagemCd.resupply, 0);
  p.angle = 0; g.aim.x = p.x + 200; g.aim.y = p.y;
  g._firePlayer();
  assert.equal(g.projectiles.length, 1);
  assert.ok(Math.abs(g.projectiles[0].damage - WEAPON_DEFS.rifle.damage * 3) < 1e-9, 'tester rounds do triple damage');
  assert.equal(p.ammo, WEAPON_DEFS.rifle.magSize, 'test firing leaves a full magazine');
  assert.equal(p.reserve, WEAPON_DEFS.rifle.reserveMax);
  g._firePlayer();
  assert.equal(p.ammo, WEAPON_DEFS.rifle.magSize);
  assert.equal(g.projectiles.length, 2);
});

test('Armory armor passives: Vanguard reload/spread, Sable Runner speed/dash, Iron Bulwark reduction, Cinder Veil mobility, Quarry Warden HP', () => {
  const base = new Game({ seed: 11, armorId: 'vanguard' });
  base.enemies = []; base.waveTimer = 99999;
  const p = base.player;
  assert.equal(p.armorDef.id, 'vanguard');
  assert.equal(p.speedMult, 1);
  assert.equal(p.reloadMult, 0.85);
  assert.equal(p.spreadMult, 0.9);
  p.ammo = 0; p.reserve = 100;
  base.startReload();
  assert.ok(Math.abs(p.reloadTimer - WEAPON_DEFS.rifle.reloadTime * 0.85) < 1e-9, 'Vanguard Issue reloads faster');
  const runner = new Game({ seed: 11, armorId: 'runner' });
  assert.equal(runner.player.speedMult, 1.08);
  assert.equal(runner.player.dashCooldownMult, 0.8);
  const bulwark = new Game({ seed: 11, armorId: 'bulwark' });
  assert.equal(bulwark.player.damageTakenMult, 0.8);
  assert.equal(bulwark.player.speedMult, 0.92);
  const hpBefore = bulwark.player.hp;
  bulwark.damagePlayer(20, bulwark.player.x, bulwark.player.y, 'test');
  assert.equal(hpBefore - bulwark.player.hp, 16, 'Iron Bulwark reduces incoming damage by 20%');
  const veil = new Game({ seed: 11, armorId: 'cinderVeil' });
  assert.equal(veil.player.speedMult, 1.1);
  assert.equal(veil.player.reloadMult, 0.9);
  assert.equal(veil.player.spreadMult, 0.92);
  assert.equal(ARMORS.cinderVeil.cost, 110);
  assert.equal(ARMORS.cinderVeil.passive, 'ASHWALKER');
  const quarry = new Game({ seed: 11, armorId: 'quarryWarden' });
  assert.equal(quarry.player.maxHp, 125);
  assert.equal(quarry.player.hp, 125);
  assert.equal(quarry.player.damageTakenMult, 0.85);
  assert.equal(quarry.player.speedMult, 0.94);
  quarry.damagePlayer(20, quarry.player.x, quarry.player.y, 'test');
  assert.equal(quarry.player.hp, 108, 'Quarry Warden reduces incoming damage by 15%');
  assert.equal(ARMORS.quarryWarden.cost, 160);
  assert.equal(ARMORS.quarryWarden.passive, 'LAST LEDGER');
  assert.ok(ARMOR_ORDER.length === 5 && ARMORS.vanguard.cost === 0 && ARMORS.runner.cost > 0);
});

test('Burrower burrows untargetable, telegraphs a ring, erupts and is vulnerable while surfaced', () => {
  const g = quietGame(42);
  g.enemies = []; g.waveTimer = 99999;
  const p = g.player;
  const burrower = g.spawnEnemy('burrower', p.x + 160, p.y, { alerted: true });
  assert.equal(burrower.burrowState, 'burrowed');
  assert.equal(burrower.targetable, false);
  const hpBefore = burrower.hp;
  g._damageEnemy(burrower, 999, 'test');
  assert.equal(burrower.hp, hpBefore, 'buried Burrower cannot be damaged');
  let guard = 0;
  while (burrower.burrowState !== 'telegraph' && guard++ < 600) g.step(1 / 60);
  assert.equal(burrower.burrowState, 'telegraph');
  assert.equal(burrower.targetable, false);
  p.x = burrower.telegraphX; p.y = burrower.telegraphY;
  const playerHp = p.hp;
  guard = 0;
  while (burrower.burrowState === 'telegraph' && burrower.alive && guard++ < 120) g.step(1 / 60);
  assert.equal(burrower.burrowState, 'surfaced');
  assert.equal(burrower.targetable, true);
  assert.ok(p.hp < playerHp, 'standing in the ring at eruption hurts');
  g._damageEnemy(burrower, 999, 'test');
  assert.equal(burrower.alive, false, 'exposed Burrower can be killed');
  // Recovery and Uplink seed one Burrower into their initial guards.
  const recovery = new Game({ seed: 9, missionId: 'recovery' });
  assert.ok(recovery.enemies.some((e) => e.type === 'burrower'));
});

test('Sector biomes apply their field rules: Ash slows reload, Cobalt slows dash recharge', () => {
  const canyon = new Game({ seed: 5, worldId: 'kestrel' });
  const ash = new Game({ seed: 5, worldId: 'anvil' });
  const tundra = new Game({ seed: 5, worldId: 'velvet' });
  assert.equal(canyon.biomeDef.id, 'canyon');
  assert.equal(ash.biomeDef.id, 'ash');
  assert.equal(tundra.biomeDef.id, 'tundra');
  assert.ok(ash.player.reloadMult > canyon.player.reloadMult, 'Ash clogging slows reload');
  assert.ok(tundra.player.dashCooldownMult > canyon.player.dashCooldownMult, 'cold slows dash recharge');
  assert.equal(canyon.player.dashCooldownMult, 1);
  tundra.dash(1, 0);
  assert.ok(tundra.player.dashCooldown > PLAYER_DEF.dashCooldown, 'tundra dash cooldown is longer');
});

test('Expanded mission maps: 3600×2400, distinct terrain/structure grammar and reachable objectives', () => {
  assert.deepEqual([WORLD.width, WORLD.height, WORLD.margin], [3600, 2400, 56]);
  assert.deepEqual([LZ.x, LZ.y], [1800, 2140]);
  const specs = [
    { missionId: 'purge', worldId: 'kestrel', layoutId: 'bleeding-seam', mapName: 'BLEEDING SEAM', count: 3, structures: ['mineworks', 'pump-house', 'bunker'], terrain: ['highGround', 'road'], enemies: 12 },
    { missionId: 'uplink', worldId: 'anvil', layoutId: 'bellworks', mapName: 'BELLWORKS', count: 3, structures: ['foundry-hall', 'boiler-house', 'annex', 'gatehouse', 'cargo-cover'], terrain: ['road', 'highGround'], enemies: 13 },
    { missionId: 'recovery', worldId: 'cinder', layoutId: 'caldera-cistern', mapName: 'CALDERA CISTERN', count: 4, structures: ['pump-house', 'cistern', 'survey-post'], terrain: ['channel', 'bridge', 'highGround'], enemies: 12 },
    { missionId: 'hatch', worldId: 'cinder', layoutId: 'crown-rootworks', mapName: 'CROWN ROOTWORKS', count: 4, structures: ['root-wall', 'crown-core', 'root-bastion'], terrain: ['highGround', 'channel', 'bridge'], enemies: 13 },
  ];
  const signatures = new Set();
  for (const spec of specs) {
    const w = generateWorld({ seed: 12345, worldId: spec.worldId, missionId: spec.missionId, objectiveCount: spec.count, difficultyId: 'standard' });
    assert.equal(w.width, 3600); assert.equal(w.height, 2400);
    assert.equal(w.layoutId, spec.layoutId); assert.equal(w.mapName, spec.mapName);
    assert.equal(w.objectiveAnchors.length, spec.count);
    assert.ok(w.rocks.length >= 28, `${spec.missionId} has ample cover rocks`);
    const types = new Set(w.structures.map((s) => s.type));
    for (const type of spec.structures) assert.ok(types.has(type), `${spec.missionId} includes ${type}`);
    const terrainTypes = new Set(w.terrain.map((z) => z.kind));
    for (const kind of spec.terrain) assert.ok(terrainTypes.has(kind), `${spec.missionId} includes ${kind} terrain`);
    for (const a of w.objectiveAnchors) {
      assert.ok(a.x > 100 && a.x < w.width - 100 && a.y > 100 && a.y < w.height - 100);
      for (const s of w.structures) {
        const nx = Math.max(s.x, Math.min(a.x, s.x + s.w)), ny = Math.max(s.y, Math.min(a.y, s.y + s.h));
        assert.ok(Math.hypot(a.x - nx, a.y - ny) >= 60, `${spec.missionId} anchor clear of ${s.type}`);
      }
      for (const r of w.rocks) assert.ok(Math.hypot(a.x - r.x, a.y - r.y) >= r.r + 70, `${spec.missionId} anchor clear of rock`);
    }
    for (const s of w.structures) {
      assert.ok(Math.hypot(s.x + s.w / 2 - w.lz.x, s.y + s.h / 2 - w.lz.y) > 150, 'structures stay out of the landing zone');
    }
    assert.ok(w.enemyPlan.wave.style && w.wavePlan.style === w.enemyPlan.wave.style);
    assert.ok(w.enemyPlan.patrols.length >= 2);
    assert.ok(w.enemyPlan.patrols.every((p) => p.route.length >= 3));
    // Reachability check on a 45px grid with player-radius clearance: every
    // primary objective must be reachable from the landing zone around rocks and buildings.
    const cell = 45, cols = Math.ceil(w.width / cell), rows = Math.ceil(w.height / cell);
    const blockedAt = (x, y) => {
      if (x < 18 || y < 18 || x > w.width - 18 || y > w.height - 18) return true;
      if (w.rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + 18)) return true;
      return w.structures.some((s) => {
        const nx = Math.max(s.x, Math.min(x, s.x + s.w)), ny = Math.max(s.y, Math.min(y, s.y + s.h));
        return Math.hypot(x - nx, y - ny) < 18;
      });
    };
    const elevAt = (x, y) => w.terrain.some((z) => z.kind === 'highGround' && x >= z.x && y >= z.y && x <= z.x + z.w && y <= z.y + z.h) ? 1 : 0;
    const gateAt = (x, y) => w.cliffGates.some((g) => x >= g.x && y >= g.y && x <= g.x + g.w && y <= g.y + g.h);
    const canCross = (x0, y0, x1, y1) => elevAt(x0, y0) === elevAt(x1, y1) || gateAt(x0, y0) || gateAt(x1, y1) || gateAt((x0 + x1) / 2, (y0 + y1) / 2);
    assert.ok(w.cliffGates.length >= 1, spec.missionId + ' has at least one cliff gate');
    const start = [Math.round(w.lz.x / cell), Math.round(w.lz.y / cell)];
    const queue = [start], seen = new Set([start.join(',')]), reached = [];
    while (queue.length) {
      const [cx, cy] = queue.shift(); reached.push([cx * cell + cell / 2, cy * cell + cell / 2]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy, key = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(key)) continue;
        const px = nx * cell + cell / 2, py = ny * cell + cell / 2;
        if (blockedAt(px, py) || !canCross(cx * cell + cell / 2, cy * cell + cell / 2, px, py)) continue;
        seen.add(key); queue.push([nx, ny]);
      }
    }
    for (const a of w.objectiveAnchors) assert.ok(reached.some(([x, y]) => Math.hypot(x - a.x, y - a.y) < 150), `${spec.missionId} objective reachable from LZ`);
    signatures.add(JSON.stringify({ layout: w.layoutId, terrain: w.terrain.map((z) => [z.kind, z.x, z.y, z.w, z.h]), structures: w.structures.map((s) => [s.type, s.x, s.y, s.w, s.h]), rocks: w.rocks.map((r) => [r.x, r.y, r.r]) }));
    const again = generateWorld({ seed: 12345, worldId: spec.worldId, missionId: spec.missionId, objectiveCount: spec.count, difficultyId: 'standard' });
    assert.deepEqual(w, again, `${spec.missionId} map is deterministic`);
    const changedSeed = generateWorld({ seed: 12346, worldId: spec.worldId, missionId: spec.missionId, objectiveCount: spec.count, difficultyId: 'standard' });
    assert.notDeepEqual(w.rocks, changedSeed.rocks, `${spec.missionId} seed changes natural cover`);
  }
  assert.equal(signatures.size, 4, 'all four campaign missions use distinct structural envelopes');
});

test('Mission terrain affects movement and structures block both walking and bullets', () => {
  const g = new Game({ seed: 123, worldId: 'cinder', missionId: 'recovery' });
  g.enemies = []; g.waveTimer = 99999; g.hazards = [];
  g.player.x = 1320; g.player.y = 600; g.setMove(0, 1);
  const landStart = g.player.y; run(g, 0.5); const landDy = g.player.y - landStart;
  g.player.x = 1575; g.player.y = 600; g.setMove(0, 1);
  const channelStart = g.player.y; run(g, 0.5); const channelDy = g.player.y - channelStart;
  assert.ok(landDy > 40, 'open ground movement measured');
  assert.ok(channelDy < landDy * 0.75, 'channel slows movement versus open ground');
  const bridge = g.terrain.find((z) => z.kind === 'bridge');
  g.player.x = bridge.x + bridge.w / 2; g.player.y = bridge.y + bridge.h / 2; g.setMove(0, 1);
  const bridgeStart = g.player.y; run(g, 0.2); const bridgeDy = g.player.y - bridgeStart;
  assert.ok(bridgeDy > channelDy * 0.5, 'bridge restores normal speed over the channel');
  const solid = g.structures[0];
  assert.equal(g._blocked(solid.x + solid.w / 2, solid.y + solid.h / 2, 14), true, 'solid structures block movement');
  const b = { x: solid.x - 40, y: solid.y + solid.h / 2, px: solid.x - 40, py: solid.y + solid.h / 2, vx: 900, vy: 0, life: 1, damage: 10, radius: 3, source: 'rifle', gore: 1, knockback: 0 };
  g.projectiles = [b];
  for (let i = 0; i < 20; i++) g._updateProjectiles(1 / 60);
  assert.equal(g.projectiles.length, 0, 'a bullet is stopped by a structure');
});

test('Advanced PixelLab map kits: building pieces, 18-way roads and extended cliff tilesets are complete', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../assets/pixellab/map-detail/manifest.json', import.meta.url), 'utf8'));
  const expectedWallHeight = { seam: 2, bellworks: 3, cistern: 1, rootworks: 2 };
  for (const [name, height] of Object.entries(expectedWallHeight)) {
    const kit = MAP_DETAIL.buildings[name];
    assert.ok(kit && Object.keys(kit.tiles).length >= 58, name + ' building kit tile count');
    assert.equal(kit.rules.wall_tiles, height, name + ' wall storeys');
    for (const id of ['floor', 'pillar']) assert.equal(typeof kit.rules.parts[id], 'number', name + ' ' + id + ' part');
    for (const side of ['N', 'E', 'S', 'W']) assert.equal(typeof kit.rules.parts.sides[side], 'number', name + ' side ' + side);
    for (const corner of ['NW', 'NE', 'SW', 'SE']) assert.equal(typeof kit.rules.parts.corners[corner], 'number', name + ' corner ' + corner);
    assert.ok(Object.keys(kit.rules.parts.doors).length >= 8 && kit.rules.parts.stairs.length >= 2, name + ' doors and stairs');
    const asset = manifest.assets[{ seam: 'building-seam', bellworks: 'building-foundry', cistern: 'building-cistern', rootworks: 'building-rootworks' }[name]];
    assert.ok(asset.request.building_wall_description && asset.request.building_floor_description, name + ' building descriptions');
    assert.equal(asset.request.building_wall_tiles, height, name + ' requested wall height');
    assert.equal(asset.request.tile_feature, 'building');
  }
  assert.equal(Object.keys(MAP_DETAIL.roads.tiles).length, 18, '18 road autotile images');
  const masks = new Set(Object.values(MAP_DETAIL.roads.rules.tiles).map((rule) => rule.mask));
  for (let mask = 1; mask < 16; mask++) assert.ok(masks.has(mask), 'road mask ' + mask + ' exists');
  for (const [layout, tileset] of Object.entries(MAP_DETAIL.tilesets)) {
    assert.equal(tileset.tileSize.width, 32, layout + ' cliff tile size');
    assert.equal(tileset.tileSize.height, 32, layout + ' cliff tile size');
    assert.equal(tileset.totalTiles, 30, layout + ' has 25 transitions plus 5... extended tiles');
    assert.ok(tileset.tiles.every((tile) => tile.pattern_4x4 && tile.corners && tile.file), layout + ' tile patterns');
    const assetId = { 'bleeding-seam': 'tileset-seam', bellworks: 'tileset-foundry', 'caldera-cistern': 'tileset-caldera', 'crown-rootworks': 'tileset-rootworks' }[layout];
    const asset = manifest.assets[assetId];
    assert.equal(asset.request.mode, 'pro'); assert.equal(asset.request.extended, true); assert.equal(asset.request.lower_walkable, true); assert.equal(asset.request.upper_walkable, true); assert.ok([0.5, 1].includes(asset.request.transition_size));
    assert.equal(asset.kind, 'tileset');
  }
  assert.equal(Object.keys(MAP_DETAIL.props).length, 8, 'eight map-object props');
  assert.equal(Object.keys(MAP_DETAIL.landmarks).length, 2, 'two one-direction landmarks');
  assert.equal(manifest.balance.spent, 178, 'advanced map pass generation total');
});

test('Cliff gates control elevation movement while enemies avoid cliffs and all objectives stay reachable', () => {
  for (const [missionId, worldId] of [['purge', 'kestrel'], ['uplink', 'anvil'], ['recovery', 'cinder'], ['hatch', 'cinder']]) {
    const g = new Game({ seed: 12345, worldId, missionId });
    g.enemies = []; g.hazards = []; g.waveTimer = 99999;
    const zone = g.world.terrain.find((z) => z.kind === 'highGround');
    const gate = g.world.cliffGates[0];
    assert.ok(zone && gate, missionId + ' has a high-ground plateau and cliff gate');
    const middleX = zone.x + zone.w / 2, lowerY = zone.y + zone.h + 45, upperY = zone.y + zone.h - 45;
    assert.equal(g._elevationAt(middleX, upperY), 1, missionId + ' plateau is upper');
    assert.equal(g._elevationAt(middleX, lowerY), 0, missionId + ' outside is lower');
    let farX = zone.x + 20;
    if (g._inCliffGate(farX, lowerY) || g._inCliffGate(farX, upperY)) farX = zone.x + zone.w - 20;
    assert.equal(g._inCliffGate(farX, lowerY) || g._inCliffGate(farX, upperY), false, missionId + ' test point is away from gates');
    assert.equal(g._cliffCrossingAllowed(farX, lowerY, farX, upperY), false, missionId + ' cliff blocks crossing away from gate');
    const gateX = gate.x + gate.w / 2;
    assert.equal(g._cliffCrossingAllowed(gateX, lowerY, gateX, upperY), true, missionId + ' gate permits crossing');
    const probe = { x: farX, y: lowerY };
    g._blocked = () => false;
    const probeBefore = probe.y; g._tryMove(probe, 0, -70, 12);
    assert.equal(probe.y, probeBefore, missionId + ' movement cannot pass a cliff');
    const gateProbe = { x: gateX, y: lowerY };
    g._tryMove(gateProbe, 0, -70, 12);
    assert.ok(gateProbe.y < lowerY - 30, missionId + ' gate movement succeeds');
    const enemy = { x: middleX, y: lowerY };
    const target = g._nearestCliffGate(enemy.x, enemy.y);
    assert.ok(Math.hypot(target.x - gateX, target.y - (gate.y + gate.h / 2)) < 1, missionId + ' enemy paths via nearest gate');
  }
});

test('Reanimated directional atlases expose six gameplay states in the original 120-cell grids', () => {
  assert.deepEqual(Object.keys(DIRECTIONAL_ASSETS).sort(), ['brute', 'burrower', 'player', 'shrieker', 'skitter', 'spitter']);
  for (const [id, pack] of Object.entries(DIRECTIONAL_ASSETS)) {
    assert.equal(pack.layout, 'direction-major', id + ' layout');
    assert.equal(pack.slotsPerDirection, 30, id + ' slots');
    assert.deepEqual(Object.keys(pack.states), ['idle', 'move', 'attack', 'defend', 'hit', 'death']);
    let cursor = 0;
    for (const st of Object.keys(pack.states)) {
      assert.equal(pack.states[st].slot, cursor, id + '/' + st + ' contiguous slot');
      assert.equal(typeof pack.states[st].fps, 'number'); assert.ok(pack.states[st].fps > 0);
      cursor += pack.states[st].frameCount;
    }
    assert.equal(cursor, 30, id + ' fills all 30 slots');
    assert.equal(pack.columns * pack.rows, 120, id + ' atlas covers four directions');
    assert.ok(pack.states.death.frameCount >= 4 && !pack.states.death.loop, id + ' death one-shot');
  }
});

test('Hit reaction timers and non-gibbed death corpses feed the new animation states', () => {
  const g = new Game({ seed: 2468 });
  g.enemies = []; g.hazards = []; g.waveTimer = 99999;
  g.damagePlayer(4, g.player.x + 20, g.player.y, 'test');
  assert.ok(g.player.hitAnimTimer > 0, 'player hit animation starts');
  const before = g.player.hp;
  run(g, 0.25);
  assert.equal(g.player.hitAnimTimer, 0, 'hit reaction timer expires');
  assert.ok(g.player.hp <= before, 'hit reaction does not heal');
  const e = g.spawnEnemy('skitter', 1000, 1000);
  e.hp = e.maxHp = 100;
  g._damageEnemy(e, 5, 'rifle');
  assert.ok(e.alive && e.hitAnimTimer > 0, 'enemy hit animation starts');
  g._shouldGib = () => false;
  g._damageEnemy(e, 999, 'rifle');
  assert.equal(e.alive, false);
  assert.equal(g.corpses.length, 1, 'non-gibbed enemy leaves an animated corpse');
  assert.equal(g.corpses[0].type, 'skitter');
  g.step(1 / 60);
  assert.ok(g.corpses[0].age > 0, 'corpse animation advances');
  run(g, 0.7);
  assert.equal(g.corpses.length, 0, 'corpse expires after death animation');
});

test('Interactive objects and ambient hazards have looping clip atlases plus Sentinel attack frames', () => {
  const expected = ['dropPod', 'dropship', 'hazardCryo', 'hazardGeyser', 'hazardSpores', 'poiCache', 'poiClutch', 'poiSurvey', 'sentinel', 'spire', 'supplyPod'];
  assert.deepEqual(Object.keys(OBJECT_ANIMATIONS).sort(), expected);
  for (const [id, clip] of Object.entries(OBJECT_ANIMATIONS)) {
    assert.ok(clip.frameWidth > 0 && clip.frameHeight > 0, id + ' frame size');
    assert.equal(clip.columns, 8, id + ' atlas columns');
    assert.ok(fs.existsSync(new URL('../assets/pixellab/' + clip.image, import.meta.url)), id + ' atlas exists');
    let slot = 0;
    for (const [state, anim] of Object.entries(clip.states)) {
      assert.equal(anim.slot, slot, id + '/' + state + ' slot'); slot += anim.frameCount;
      assert.ok(anim.fps > 0 && anim.frameCount > 0, id + '/' + state + ' timing');
    }
    assert.ok(slot <= clip.columns * clip.rows, id + ' frames fit the atlas');
    assert.equal(clip.states.idle.loop, true, id + ' ambient loop');
  }
  assert.equal(OBJECT_ANIMATIONS.sentinel.states.attack.loop, false, 'Sentinel attack is one-shot');
  assert.equal(OBJECT_ANIMATIONS.sentinel.states.idle.frameCount, 8);
  assert.equal(OBJECT_ANIMATIONS.sentinel.states.attack.frameCount, 4);
});

test('Mission-specific garrisons, patrol routes and reinforcement plans differ', () => {
  const plans = [];
  for (const [missionId, worldId, expected] of [
    ['purge', 'kestrel', { enemies: 12, patrols: 3 }],
    ['uplink', 'anvil', { enemies: 13, patrols: 2 }],
    ['recovery', 'cinder', { enemies: 12, patrols: 4 }],
    ['hatch', 'cinder', { enemies: 13, patrols: 2 }],
  ]) {
    const g = new Game({ seed: 12345, worldId, missionId });
    g.waveTimer = 99999;
    assert.equal(g.enemies.length, expected.enemies, `${missionId} initial garrison count`);
    assert.equal(g.enemies.filter((e) => e.patrol).length, expected.patrols, `${missionId} patrol count`);
    assert.ok(g.enemies.some((e) => e.type === 'spitter'));
    assert.ok(g.world.enemyPlan.patrols.every((p) => p.route.length >= 3 && p.route.every((pt) => pt.x > 0 && pt.x < 3600 && pt.y > 0 && pt.y < 2400)));
    const burrowerCount = g.enemies.filter((e) => e.type === 'burrower').length;
    const patroller = g.enemies.find((e) => e.patrol);
    const before = { x: patroller.x, y: patroller.y };
    g.enemies = [patroller];
    run(g, 0.8);
    assert.ok(Math.hypot(patroller.x - before.x, patroller.y - before.y) > 4, `${missionId} patrol moves on its route`);
    plans.push(g.world.wavePlan.style);
    if (missionId === 'recovery') {
      assert.ok(burrowerCount >= 1, 'recovery has burrower ambushers');
    }
  }
  assert.equal(new Set(plans).size, 4, 'each mission has its own reinforcement rhythm');
});

test('Seeded worldgen varies rock layouts and keeps objective anchors, landing zone and rocks clear of each other', () => {
  const first = generateWorld({ seed: 4242, worldId: 'kestrel', missionId: 'purge', objectiveCount: 3 });
  const second = generateWorld({ seed: 4242, worldId: 'kestrel', missionId: 'purge', objectiveCount: 3 });
  assert.deepEqual(first, second, 'same inputs produce an identical world');
  assert.deepEqual(first.pois.map((p) => p.kind), ['survey', 'cache', 'clutch']);
  assert.deepEqual(WORLD_ORDER.map((id) => WORLDS[id].biome), ['canyon', 'ash', 'volcanic', 'highlands', 'tundra', 'jungle']);
  const signatures = new Set();
  for (const layoutId of LAYOUTS) {
    const w = generateWorld({ seed: 7, worldId: 'velvet', missionId: 'hatch', objectiveCount: 4, layoutId });
    assert.equal(w.layoutId, layoutId);
    assert.equal(w.objectiveAnchors.length, 4);
    assert.ok(w.rocks.length >= 5, `${layoutId} should provide cover`);
    for (const a of w.objectiveAnchors) {
      assert.ok(a.x > 100 && a.x < w.width - 100 && a.y > 100 && a.y < w.height - 300, `${layoutId} anchor in bounds`);
      for (const rock of w.rocks) assert.ok(Math.hypot(a.x - rock.x, a.y - rock.y) >= rock.r + 100, `${layoutId} anchor should not overlap rock`);
    }
    for (const rock of w.rocks) assert.ok(Math.hypot(rock.x - w.lz.x, rock.y - w.lz.y) >= rock.r + w.lz.radius + 40, 'LZ stays clear');
    signatures.add(JSON.stringify(w.rocks.map((r) => [r.x, r.y, r.r])));
  }
  assert.ok(signatures.size >= 4, 'structural layouts produce distinct rock fields');
  const differentSeed = generateWorld({ seed: 4243, worldId: 'kestrel', missionId: 'purge', objectiveCount: 3 });
  assert.notDeepEqual(first.rocks, differentSeed.rocks, 'seed changes the map');
});

test('World POIs: survey relay hold, field cache reward and destructible brood clutch', () => {
  const g = quietGame(42);
  g.enemies = []; g.waveTimer = 99999;
  const survey = g.pois.find((p) => p.kind === 'survey');
  const cache = g.pois.find((p) => p.kind === 'cache');
  const clutch = g.pois.find((p) => p.kind === 'clutch');
  assert.ok(survey && cache && clutch && clutch.maxHp === 90);
  g.player.x = survey.x; g.player.y = survey.y;
  run(g, survey.holdTime + 0.1);
  assert.equal(survey.done, true, 'holding the survey ring completes the POI');
  assert.equal(g.stats.poisFound, 1);
  assert.ok(g.drainEvents().some((e) => e.type === 'poiFound' && e.kind === 'survey'));

  g.player.x = cache.x; g.player.y = cache.y;
  g.player.stims = 0;
  g.player.arsenal.rifle.reserve = 0; g.player.reserve = 0;
  g.step(1 / 60);
  assert.equal(cache.done, true, 'walk-over cache is collected');
  assert.equal(g.player.stims, 1);
  assert.ok(g.player.reserve > 0, 'field cache tops up reserves');
  assert.equal(g.stats.poisFound, 2);

  g._damagePoi(clutch, 999, 'test');
  assert.equal(clutch.done, true);
  assert.equal(g.stats.poisFound, 3);
  assert.ok(g.pickups.length >= 2, 'brood clutch drops two samples');
  assert.ok(g.drainEvents().some((e) => e.type === 'poiFound' && e.kind === 'clutch'));
});

test('Seeded biome hazards stay clear of objectives and damage the trooper when active', () => {
  const cinder = generateWorld({ seed: 404, worldId: 'cinder', missionId: 'purge', objectiveCount: 3 });
  const thorne = generateWorld({ seed: 404, worldId: 'thorne', missionId: 'purge', objectiveCount: 3 });
  assert.ok(cinder.hazards.length >= 1 && cinder.hazards.every((h) => h.kind === 'geyser'));
  assert.ok(thorne.hazards.length >= 1 && thorne.hazards.every((h) => h.kind === 'spores'));
  for (const h of cinder.hazards) {
    assert.ok(h.x > 100 && h.x < cinder.width - 100 && h.y > 100 && h.y < cinder.height - 300);
    for (const r of cinder.rocks) assert.ok(Math.hypot(h.x - r.x, h.y - r.y) >= r.r + h.radius, 'hazard should not be buried in a rock');
    for (const p of cinder.pois) assert.ok(Math.hypot(h.x - p.x, h.y - p.y) >= p.radius + h.radius, 'hazard should not cover a POI');
  }
  const g = new Game({ seed: 405, worldId: 'cinder' });
  g.enemies = []; g.waveTimer = 99999;
  const h = g.hazards[0];
  assert.ok(h, 'Cinder run has a vent');
  h.phase = 0;
  g.time = h.def.period - h.def.active + 0.02;
  g.player.x = h.x; g.player.y = h.y;
  const hp = g.player.hp;
  run(g, 1.1);
  assert.ok(g.player.hp < hp, 'active vent should hurt the trooper');
  assert.ok(g.stats.damageTaken > 0);
  assert.equal(h.active || !h.active, true);
});

test('Isometric 2:1 projection: forward/inverse, diamond ratio, depth, footprints, grid and eight facings', () => {
  for (const [x, y] of [[0, 0], [1800, 2140], [3600, 2400], [123.5, 987.25], [-50, 300]]) {
    const p = worldToIso(x, y), back = isoToWorld(p.x, p.y);
    assert.ok(Math.abs(back.x - x) < 1e-9 && Math.abs(back.y - y) < 1e-9, 'round trip ' + x + ',' + y);
  }
  const tile = isoDiamond(100, 100, 32);
  assert.deepEqual(tile, [{ x: 68, y: 100 }, { x: 100, y: 84 }, { x: 132, y: 100 }, { x: 100, y: 116 }]);
  const tileWidth = tile[2].x - tile[0].x, tileHeight = tile[3].y - tile[1].y;
  assert.equal(tileWidth / tileHeight, 2, '2:1 isometric tile ratio');
  assert.equal(isoDepth(40, 60), 50);
  assert.ok(isoDepth(120, 90) > isoDepth(100, 100), 'higher x+y draws in front');
  const fp = isoFootprint(20);
  assert.ok(Math.abs(fp.rx / fp.ry - 2) < 1e-12, 'ground circle becomes a 2:1 ellipse');
  const g = worldToGrid(105, 77, 32);
  assert.deepEqual(g, { col: 3, row: 2 });
  const w = gridToWorld(g.col, g.row, 32); assert.deepEqual(w, { x: 112, y: 80 });
  const gi = gridToIso(g.col, g.row, 32); assert.deepEqual(isoToGrid(gi.x, gi.y, 32), g);
  assert.deepEqual(isoFacing(1, 0), 'SE');
  assert.deepEqual(isoFacing(0, 1), 'SW');
  assert.deepEqual(isoFacing(-1, 0), 'NW');
  assert.deepEqual(isoFacing(0, -1), 'NE');
  const dirs = new Set([[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([dx, dy]) => isoFacing(dx, dy)));
  assert.equal(dirs.size, 8, 'eight distinct isometric facings');
  for (const f of dirs) { const p = worldToIso(Math.cos(isoFacingAngle(f)), Math.sin(isoFacingAngle(f))); assert.ok(Number.isFinite(p.x)); }
});

test('Isometric ground sets: four themes, four flat 32×32 tiles each, 2:1 diamonds', () => {
  assert.deepEqual(Object.keys(ISO_FLOORS).sort(), ['bellworks', 'bleeding-seam', 'caldera-cistern', 'crown-rootworks']);
  for (const [layout, set] of Object.entries(ISO_FLOORS)) {
    assert.equal(set.tileSize, 32, layout + ' world tile pitch');
    assert.equal(set.files.length, 4, layout + ' tile variants');
    for (const file of set.files) {
      const buf = fs.readFileSync(new URL('../assets/pixellab/' + file, import.meta.url));
      assert.equal(buf.readUInt32BE(16), 32, file + ' width');
      assert.equal(buf.readUInt32BE(20), 32, file + ' height');
    }
  }
});

test('Isometric structure sprites: 13 completed 2:1 3/4-view assets at their original map dimensions', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../assets/pixellab/iso/structures/manifest.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(m.assets).length, 13);
  for (const [id, a] of Object.entries(m.assets)) {
    assert.equal(a.status, 'completed', id + ' generated');
    assert.match(a.prompt, /2:1 isometric 3\/4 angled view/, id + ' iso prompt');
    const out = fs.readFileSync(new URL('../assets/pixellab/' + a.result, import.meta.url));
    const live = fs.readFileSync(new URL('../assets/pixellab/' + a.originalFile, import.meta.url));
    assert.equal(out.readUInt32BE(16), a.width, id + ' width');
    assert.equal(out.readUInt32BE(20), a.height, id + ' height');
    assert.ok(out.equals(live), id + ' promoted in place');
  }
});

test('Isometric props: 10 generated 3/4-view terrain props and boulders promoted in place', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../assets/pixellab/iso/props/manifest.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(m.assets).length, 10);
  for (const [rel, a] of Object.entries(m.assets)) {
    assert.equal(a.status, 'completed', rel + ' complete');
    assert.match(a.prompt, /2:1 isometric 3\/4 angled view/, rel + ' iso prompt');
    const out = fs.readFileSync(new URL('../assets/pixellab/' + a.result, import.meta.url));
    const live = fs.readFileSync(new URL('../assets/pixellab/' + a.originalFile, import.meta.url));
    assert.equal(out.readUInt32BE(16), a.width, rel + ' width');
    assert.equal(out.readUInt32BE(20), a.height, rel + ' height');
    assert.ok(out.equals(live), rel + ' promoted in place');
  }
});

test('Isometric player actor: eight screen-compass directions × six states in a 1024×960 atlas', () => {
  const p = ISO_ACTORS.player;
  assert.ok(p, 'player iso actor exists');
  assert.deepEqual(p.dirs, ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']);
  assert.equal(p.cell, 64); assert.equal(p.columns, 16); assert.equal(p.rows, 15);
  assert.equal(p.slotsPerDirection, 30);
  assert.ok(p.groundAnchor.y > 0.75 && p.groundAnchor.y < 0.93, 'player ground-footprint anchor measured');
  assert.deepEqual(Object.keys(p.states), ['idle', 'move', 'attack', 'defend', 'hit', 'death']);
  let cursor = 0; for (const st of Object.values(p.states)) { assert.equal(st.slot, cursor); cursor += st.frameCount; }
  assert.equal(cursor, 30);
  const img = fs.readFileSync(new URL('../assets/pixellab/' + p.image, import.meta.url));
  assert.equal(img.readUInt32BE(16), 1024); assert.equal(img.readUInt32BE(20), 960);
  const manifest = JSON.parse(fs.readFileSync(new URL('../assets/pixellab/iso/actors/manifest.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(manifest.jobs).length, 148, '48 player + 100 enemy animate-with-text-v3 jobs');
});

test('Isometric enemies: five actors × four primary iso directions × five states (26 slots) atlases', () => {
  const expected = { skitter: [48,768,336], spitter: [64,1024,448], brute: [96,1536,672], shrieker: [64,1024,448], burrower: [80,1280,560] };
  for (const [name, [cell, w, h]] of Object.entries(expected)) {
    const p = ISO_ACTORS[name]; assert.ok(p, name + ' iso actor exists');
    assert.deepEqual(p.dirs, ['SE','SW','NW','NE']); assert.equal(p.slotsPerDirection, 26);
    assert.deepEqual(Object.keys(p.states), ['idle','move','attack','hit','death']);
    assert.equal(p.cell, cell); assert.equal(p.columns, 16); assert.equal(p.rows, 7);
    assert.ok(p.groundAnchor.y > 0.6 && p.groundAnchor.y < 0.97, name + ' ground-footprint anchor measured');
    let cursor = 0; for (const st of Object.values(p.states)) { assert.equal(st.slot, cursor); cursor += st.frameCount; }
    assert.equal(cursor, 26);
    const img = fs.readFileSync(new URL('../assets/pixellab/' + p.image, import.meta.url));
    assert.equal(img.readUInt32BE(16), w); assert.equal(img.readUInt32BE(20), h);
  }
  const manifest = JSON.parse(fs.readFileSync(new URL('../assets/pixellab/iso/actors/manifest.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(manifest.jobs).length, 148);
  assert.equal(Object.keys(manifest.references).length, 5); assert.equal(Object.keys(manifest.rotations).length, 5);
});

test('Isometric object/ambient clips: 11 objects, 12 states, 76 frames, custom iso atlas paths', () => {
  assert.equal(Object.keys(ISO_OBJECT_ANIMATIONS).length, 11);
  let total = 0;
  for (const [id, c] of Object.entries(ISO_OBJECT_ANIMATIONS)) {
    assert.match(c.image, /^iso\/objects\//, id + ' iso atlas path');
    assert.equal(c.columns, 8);
    for (const st of Object.values(c.states)) total += st.frameCount;
  }
  assert.equal(total, 76);
  assert.deepEqual(Object.keys(ISO_OBJECT_ANIMATIONS.sentinel.states), ['idle','attack']);
  assert.equal(ISO_OBJECT_ANIMATIONS.sentinel.rows, 2);
  const manifest = JSON.parse(fs.readFileSync(new URL('../assets/pixellab/iso/objects/manifest.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(manifest.references).length, 11); assert.equal(Object.keys(manifest.jobs).length, 12);
  assert.equal(Object.keys(manifest.objects).length, 11);
});

test('Isometric combat VFX: four iso sheets with 109 frames and inlined metadata', () => {
  assert.deepEqual(Object.keys(ISO_VFX).sort(), ['blood-spurt','gore-burst','ichor-burst','orbital-impact']);
  const expected = { 'orbital-impact': 29, 'ichor-burst': 24, 'gore-burst': 32, 'blood-spurt': 24 };
  let total = 0;
  for (const [id, n] of Object.entries(expected)) {
    const v = ISO_VFX[id]; assert.equal(v.meta.frames.length, n, id + ' frames'); total += n;
    assert.match(v.image, /^iso\/vfx\//, id + ' iso image path');
    const im = fs.readFileSync(new URL('../assets/pixellab/' + v.image, import.meta.url));
    assert.equal(im.readUInt32BE(16), v.meta.meta.size.w, id + ' atlas width');
    assert.equal(im.readUInt32BE(20), v.meta.meta.size.h, id + ' atlas height');
    assert.ok(v.meta.meta.anchor && v.meta.frames[0].pivot, id + ' anchor/pivot');
  }
  assert.equal(total, 109);
});

test('SpatialHash broad-phase queries are a superset of brute-force bounding-box candidates', () => {
  const hash = new SpatialHash(128);
  const pts = [];
  let s = 1234567;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 240; i++) {
    const p = { id: i, x: rnd() * 3600, y: rnd() * 2400, r: 8 + rnd() * 24 };
    pts.push(p); hash.insert(p.x, p.y, p);
  }
  for (let q = 0; q < 120; q++) {
    const x = rnd() * 3600, y = rnd() * 2400, r = rnd() * 280;
    const got = new Set(hash.query(x, y, r).map((p) => p.id));
    const want = pts.filter((p) => p.x >= x - r && p.x <= x + r && p.y >= y - r && p.y <= y + r);
    for (const p of want) assert.ok(got.has(p.id), 'every in-range point is returned by the broad phase');
    assert.ok(got.size <= pts.length);
  }
});

test('Density upgrade: raised enemy cap, larger wave envelopes, spatial projectile target parity, spark pool reuse', () => {
  assert.ok(ENEMY_CAP >= 96, 'active enemy cap raised for denser encounters');
  const g = new Game({ seed: 12345 });
  g.waveTimer = 99999; g.player.hp = 1e9; g.player.invuln = 1e9;
  let tries = 0;
  while (g.enemies.length < 88 && tries < 3000) {
    tries++;
    const a = tries * 2.399, r = 80 + (tries * 37) % 420;
    g.spawnEnemy(tries % 7 === 0 ? 'spitter' : 'skitter', g.player.x + Math.cos(a) * r, g.player.y + Math.sin(a) * r, { alerted: true });
  }
  assert.equal(g.enemies.length, 88);
  g._rebuildEnemyGrid();
  // Query several points and compare grid candidates with brute force for the same expanded radius.
  for (const p of [g.player, g.enemies[0], g.enemies[30], g.enemies[70]]) {
    const r = 100 + g._enemyMaxRadius;
    const got = new Set(g._enemyGrid.query(p.x, p.y, r).map((e) => e.id));
    const want = g.enemies.filter((e) => e.alive && Math.abs(e.x - p.x) <= r && Math.abs(e.y - p.y) <= r);
    for (const e of want) assert.ok(got.has(e.id), 'grid candidate includes in-box enemy');
    assert.ok(got.size <= g.enemies.length);
  }
  g._sparks(10, 10, '#ffffff', 40, 120);
  const poolBefore = g._sparkPool.length;
  assert.ok(g.sparks.length >= 40);
  g._updateVfx(1);
  assert.equal(g.sparks.length, 0, 'expired sparks are removed deterministically');
  assert.ok(g._sparkPool.length >= poolBefore + 40, 'expired spark objects return to the pool');
  g._sparks(20, 20, '#ff0000', 1, 100);
  assert.equal(g.sparks.length, 1);
  assert.equal(g._sparkPool.length, poolBefore + 39, 'new spark reuses a pooled object');
});

test('Static rock broad phase matches brute force and projectile buffers alternate without allocation', () => {
  const g = new Game({ seed: 12345 });
  let s = 7654321;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 300; i++) {
    const x = rnd() * g.worldWidth, y = rnd() * g.worldHeight, radius = 4 + rnd() * 60;
    const brute = g.rocks.some((r) => Math.hypot(x - r.x, y - r.y) < radius + r.r);
    const indexed = g._rockGrid.query(x, y, radius + g._rockMaxRadius, []).some((r) => Math.hypot(x - r.x, y - r.y) < radius + r.r);
    assert.equal(indexed, brute, 'rock collision result is identical to linear scan');
  }
  const first = g.projectiles, spare = g._projectileNext;
  g._updateProjectiles(1 / 60);
  assert.equal(g.projectiles, spare, 'projectile update writes into the spare buffer');
  assert.equal(g._projectileNext, first, 'previous buffer becomes the next spare');
  g._updateProjectiles(1 / 60);
  assert.equal(g.projectiles, first, 'buffers alternate every tick');
});

test('Upgrade game-pack VFX assets are complete and wired into combat events', () => {
  const ids = Object.keys(UPGRADE_VFX).sort();
  assert.deepEqual(ids, ['arc-slash', 'ember-burst', 'pickup-chime', 'shrapnel-spark', 'smoke-puff']);
  for (const id of ids) {
    const v = UPGRADE_VFX[id];
    assert.ok(v.frames >= 7 && v.frames <= 16, `${id} has expected frame count`);
    assert.ok(v.fps >= 10 && v.fps <= 16, `${id} has expected fps`);
    assert.ok(v.columns > 0 && v.rows > 0);
    assert.ok(v.layers.behind, `${id} keeps its game_pack behind layer`);
    if (id !== 'smoke-puff') assert.ok(v.layers.front, `${id} keeps its game_pack front layer`);
    assert.ok(Array.isArray(v.parts), `${id} keeps game_pack part metadata (some simple effects have only behind/front)`);
    assert.ok(fs.existsSync(new URL('../assets/pixellab/' + v.image, import.meta.url)), `${id} whole sheet exists`);
    assert.ok(fs.existsSync(new URL('../assets/pixellab/' + v.layers.behind, import.meta.url)), `${id} behind layer exists`);
    if (v.layers.front) assert.ok(fs.existsSync(new URL('../assets/pixellab/' + v.layers.front, import.meta.url)), `${id} front layer exists`);
  }
  const g = new Game({ seed: 909, weaponId: 'arcloom', weaponIds: ['arcloom'] });
  g.waveTimer = 99999;
  g._firePlayer();
  assert.ok(g.vfx.some((v) => v.kind === 'upgradeSlash'), 'Arc Loom fire spawns its arc-slash game_pack event');
});

test('Z-4 Arc Loom chains lightning to nearby enemies with damage falloff', () => {
  const g = new Game({ seed: 914, weaponId: 'arcloom', weaponIds: ['arcloom'] });
  g.waveTimer = 99999; g.enemies = []; g.projectiles = [];
  const p = g.player;
  const a = g.spawnEnemy('spitter', p.x + 100, p.y, { alerted: true });
  const b = g.spawnEnemy('spitter', p.x + 155, p.y + 25, { alerted: true });
  const c = g.spawnEnemy('spitter', p.x + 20, p.y + 115, { alerted: true });
  const far = g.spawnEnemy('spitter', p.x + 600, p.y + 300, { alerted: true });
  g.setAim(a.x, a.y);
  p.angle = Math.atan2(a.y - p.y, a.x - p.x);
  g._firePlayer();
  const projectile = g.projectiles[0];
  assert.equal(projectile.chainTargets, 3);
  assert.equal(projectile.chainRadius, 170);
  assert.equal(projectile.damage, 22);
  run(g, 0.25);
  for (const t of [a, b, c]) assert.ok(t.hp < t.maxHp, 'primary or chained enemy was damaged');
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp && c.hp < c.maxHp, 'arc jumps across all three nearby targets');
  assert.equal(a.maxHp - a.hp, 22, 'primary hit uses full weapon damage');
  assert.equal(b.maxHp - b.hp, 15, 'second arc applies 0.68 falloff');
  assert.equal(c.maxHp - c.hp, 10, 'third arc applies second falloff step');
  assert.equal(far.hp, far.maxHp, 'distant enemy is outside chain radius');
  assert.ok(g.vfx.filter((v) => v.kind === 'upgradeSlash').length >= 3, 'Arc Loom emits game_pack arc-slash events at jumps');
});

test('KV-9 Railspike is a long-range semi-auto railgun with deep pierce and heavy knockback', () => {
  const g = new Game({ seed: 915, weaponId: 'railspike', weaponIds: ['railspike'] });
  g.waveTimer = 99999; g.enemies = []; g.projectiles = [];
  const p = g.player;
  const targets = [110, 170, 230, 290, 350].map((dx) => g.spawnEnemy('skitter', p.x + dx, p.y, { alerted: true, patrol: null }));
  g.setAim(targets[0].x, targets[0].y);
  p.angle = 0;
  g._firePlayer();
  const projectile = g.projectiles[0];
  assert.equal(projectile.pierce, 4);
  assert.equal(projectile.damage, 125);
  assert.equal(projectile.knockback, 160);
  assert.equal(WEAPON_DEFS.railspike.semi, true);
  assert.ok(WEAPON_DEFS.railspike.bulletSpeed > WEAPON_DEFS.longspur.bulletSpeed, 'faster rail slug than Longspur');
  run(g, 0.3);
  assert.ok(g.vfx.some((v) => v.kind === 'upgradeSpark' && v.scale === 1.5), 'rail impact uses enlarged shrapnel-spark game_pack signature');
  // Skitters die from the first hit; the next four targets are hit by piercing the same shot.
  assert.equal(targets.filter((t) => !t.alive).length, 5, 'a single rail slug penetrates and kills the five lined targets');
});

test('JSON level draft activates terrain, wave overrides/sequence, dynamic objects, triggers, rewards and objectives', () => {
  const g = new Game({ seed: 12345, draftId: 'example-drill', missionId: 'purge', weaponId: 'rifle', weaponIds: ['rifle'], testerMode: true });
  assert.equal(g.draftId, 'example-drill');
  assert.deepEqual(g.world.terrain.map((z) => z.kind), ['highGround', 'channel'], 'draft terrain replaces the generated terrain zones');
  assert.equal(g.world.wavePlan.countMax, 12, 'draft wave override applies to the runtime wave plan');
  assert.deepEqual(g.dynamicObjects.map((o) => o.id), ['brazier-west', 'spore-vent-north']);
  assert.equal(g.dynamicObjects[0].hp, 35);
  assert.equal(g.draftObjectives.length, 2);
  assert.equal(g.draftRewards.get('brazier-bonus').amount, 2);
  run(g, 0.05);
  assert.ok(g.events.some((e) => e.type === 'draftWave' && e.index === 0), 'time-zero draft wave sequence fired');
  assert.ok(g.enemies.length >= 4, 'draft wave sequence spawned its authored enemies');
  const samplesBefore = g.stats.samples;
  const brazier = g.dynamicObjects[0];
  g._damageDynamicObject(brazier, 20, 'unit-test');
  assert.equal(brazier.state, 'damaged', 'half-damaged object switches to damaged state');
  assert.equal(brazier.alive, true);
  g._damageDynamicObject(brazier, 20, 'unit-test');
  assert.equal(brazier.state, 'destroyed'); assert.equal(brazier.alive, false);
  assert.equal(g.stats.samples, samplesBefore + 2, 'objectDestroyed trigger grants the authored sample reward');
  assert.ok(g.events.some((e) => e.type === 'objectDestroyed' && e.objectId === 'brazier-west'));
  assert.ok(g.events.some((e) => e.type === 'rewardGranted' && e.rewardId === 'brazier-bonus'));
  assert.ok(g.events.some((e) => e.type === 'draftMessage' && /Brazier ruptured/.test(e.text)), 'objectDestroyed trigger emits authored message');
  assert.ok(g.vfx.some((v) => v.kind === 'upgradeSpark'), 'destroyed object emits upgrade game-pack spark VFX');
  const normal = new Game({ seed: 12345, testerMode: true });
  assert.equal(normal.draftId, null); assert.equal(normal.dynamicObjects.length, 0); assert.equal(normal.draftTriggers.length, 0);
});

test('Level draft supports all trigger action types and gates extraction on required objectives', () => {
  const g = new Game({ seed: 12345, draftId: 'example-drill', missionId: 'purge', weaponId: 'rifle', weaponIds: ['rifle'], testerMode: true });
  g.waveTimer = 99999; g._spawnAmbientWave = () => { g.waveTimer = 99999; };
  const enemiesBefore = g.enemies.length;
  g.draftTriggers.push({
    id: 'qa-all-actions', event: 'qaEvent', conditions: { code: 7 }, actions: [
      { type: 'message', text: 'QA trigger message' },
      { type: 'spawnWave', count: 2, types: ['skitter'] },
      { type: 'setWaveBudget', countMax: 18, countBase: 4 },
      { type: 'setObjective', objectiveId: 'burn-nests', progress: 1 },
      { type: 'disableObject', objectId: 'brazier-west' },
      { type: 'enableObject', objectId: 'spore-vent-north' },
    ],
  });
  g._push('qaEvent', { code: 7, x: g.player.x + 80, y: g.player.y });
  assert.equal(g.world.wavePlan.countMax, 18); assert.equal(g.world.wavePlan.countBase, 4);
  assert.ok(g.enemies.length >= enemiesBefore + 1, 'spawnWave action added enemies');
  assert.equal(g.draftObjectives.find((o) => o.id === 'burn-nests').progress, 1, 'setObjective updates progress');
  assert.equal(g.dynamicObjects[0].enabled, false, 'disableObject worked');
  assert.equal(g.dynamicObjects[1].enabled, true, 'enableObject worked');
  for (const type of ['draftMessage', 'draftWave', 'waveBudgetChanged', 'objectiveChanged', 'objectEnabledChanged']) assert.ok(g.events.some((e) => e.type === type), type + ' event emitted');
  const actionEventTypes = new Set(['draftMessage', 'draftWave', 'waveBudgetChanged', 'objectiveChanged', 'objectEnabledChanged']);
  const actionEventsAfterFirst = g.events.filter((e) => actionEventTypes.has(e.type)).length;
  let hp = g.dynamicObjects[0].hp;
  g._damageDynamicObject(g.dynamicObjects[0], 99, 'qa');
  assert.equal(g.dynamicObjects[0].hp, hp, 'disabled object ignores damage');
  g._push('qaEvent', { code: 7, x: g.player.x, y: g.player.y });
  assert.equal(g.events.filter((e) => actionEventTypes.has(e.type)).length, actionEventsAfterFirst, 'non-repeatable trigger actions fire only once');

  const gated = new Game({ seed: 12345, draftId: 'example-drill', missionId: 'purge', testerMode: true });
  gated._completeObjectiveCheck();
  assert.equal(gated.extraction.available, false, 'extraction locked until required draft objectives done');
  gated.draftObjectives.find((o) => o.id === 'burn-nests').done = true;
  gated._completeObjectiveCheck();
  assert.equal(gated.extraction.available, true, 'extraction unlocks when only reach/extraction objective remains');
  gated.extraction.called = true; gated.extraction.timer = 0; gated.extraction.dropshipArrived = true;
  gated.player.x = gated.lz.x; gated.player.y = gated.lz.y;
  gated._updateDraft(0);
  assert.equal(gated.draftObjectives.find((o) => o.id === 'extract').done, true, 'reach extraction objective completes on dropship arrival');
  gated._updateExtraction(0);
  assert.equal(gated.result, 'victory'); assert.equal(gated.status, 'ended');
});

test('Signal Siege draft adds hold and survive objectives with staged sample/requisition/xp rewards', () => {
  const g = new Game({ seed: 12345, draftId: 'signal-siege', missionId: 'purge', testerMode: true });
  g.waveTimer = 99999;
  assert.equal(g.world.wavePlan.countMax, 13);
  assert.equal(g.draftZones.length, 1);
  assert.equal(g.draftZones[0].id, 'relay-overwatch');
  assert.deepEqual(g.draftObjectives.map((o) => `${o.id}:${o.type}`), ['hold-relay:hold', 'survive-static:survive', 'extract:reach']);
  const hold = g.draftObjectives[0], survive = g.draftObjectives[1];
  g.player.x += 500; g.player.y += 0;
  g._updateDraft(1);
  assert.equal(hold.progress, 0, 'hold does not advance outside its authored zone');
  assert.ok(survive.progress >= 1, 'survive timer advances regardless of position');
  assert.equal(g.extraction.available, false);
  g.player.x = g.draftZones[0].x; g.player.y = g.draftZones[0].y;
  const samples0 = g.stats.samples;
  for (let i = 0; i < 6; i++) g._updateDraft(1);
  assert.equal(hold.done, true); assert.equal(hold.progress, 6);
  assert.equal(g.stats.samples, samples0 + 3, 'hold-complete trigger grants 3-sample reward');
  assert.ok(g.events.some((e) => e.type === 'draftMessage' && /Relay overwatch locked/.test(e.text)));
  assert.equal(survive.done, false, 'extraction still gated until survive finishes');
  assert.equal(g.extraction.available, false);
  g._updateDraft(1);
  assert.equal(survive.done, true); assert.equal(survive.progress, 8);
  assert.equal(g.stats.requisitionBonus, 25, 'survive-complete grants 25 requisition');
  assert.equal(g.stats.xpBonus, 15, 'survive-complete grants 15 xp');
  assert.equal(g.extraction.available, true, 'extraction opens after hold + survive complete');
  assert.ok(g.events.some((e) => e.type === 'draftMessage' && /Orbital static passed/.test(e.text)));
});

test('Remote-enemy LOD throttles only far enemies when high-density threshold (>48) is active', () => {
  const g = new Game({ seed: 12345 });
  g.waveTimer = 99999; g._spawnAmbientWave = () => {}; g.enemies = [];
  g.player.hp = 1e9; g.player.invuln = 1e9;
  for (let i = 0; i < 47; i++) g.spawnEnemy('skitter', 3000 + (i % 5) * 18, 1000 + (i % 7) * 18, { alerted: true });
  const near = g.spawnEnemy('skitter', g.player.x + 100, g.player.y, { alerted: false });
  const far = g.spawnEnemy('skitter', g.player.x + 1400, g.player.y, { alerted: true });
  assert.equal(g.enemies.length, 49);
  g._updateEnemies(1 / 60);
  assert.ok(g._lodStats.skipped > 0, 'distant enemies skipped on some frames');
  assert.ok(g._lodStats.updated > 0, 'nearby enemies still update every frame');
  assert.ok((far._lodAccum || 0) > 0, 'skipped far enemy accumulates time for a later full-dt update');
  assert.equal(near._lodAccum, 0, 'nearby enemy has no LOD accumulator');
  // A second 60Hz tick reaches the 1/30s budget and updates the far enemy.
  g._updateEnemies(1 / 60);
  assert.equal(far._lodAccum || 0, 0, 'far enemy was updated after accumulating 1/30s');
  const low = new Game({ seed: 12345 }); low.waveTimer = 99999; low._updateEnemies(1 / 60);
  assert.equal(low._lodStats.skipped, 0, 'low-density baseline keeps every enemy updated every tick');
});

test('Convoy Run escort zone follows its authored path only while the player stays in range', () => {
  const g = new Game({ seed: 12345, draftId: 'convoy-run', missionId: 'purge', testerMode: true });
  g.waveTimer = 99999; g._spawnAmbientWave = () => {};
  const zone = g.draftZones[0], objective = g.draftObjectives.find((o) => o.id === 'escort-beacon');
  assert.equal(zone.kind, 'escort'); assert.equal(zone.path.length, 4); assert.equal(zone.x, 1800); assert.equal(zone.y, 2060);
  assert.equal(objective.type, 'escort'); assert.equal(objective.count, 6);
  g.player.x = 600; g.player.y = 600;
  g._updateDraft(1);
  assert.equal(zone.x, 1800, 'escort does not move when the player is outside its radius');
  assert.equal(objective.progress, 0, 'escort objective does not advance outside its radius');
  for (let i = 0; i < 6; i++) { g.player.x = zone.x; g.player.y = zone.y; g._updateDraft(1); }
  assert.equal(objective.done, true); assert.equal(objective.progress, 6);
  assert.equal(zone.x, 1470); assert.equal(zone.y, 1620, 'zone reaches final authored waypoint');
  assert.equal(g.stats.samples, 4, 'escort trigger grants +4 samples');
  assert.equal(g.stats.requisitionBonus, 30, 'escort trigger grants +30 requisition');
  assert.ok(g.events.some((e) => e.type === 'draftMessage' && /Vanguard beacon reached/.test(e.text)));
  assert.equal(g.extraction.available, true, 'extraction unlocks after escort objective completes');
});

test('C-6 Rimecaster frost slows enemy movement and applies from real projectiles', () => {
  const scenario = (frosted) => {
    const g = new Game({ seed: 991 });
    g.waveTimer = 99999; g._spawnAmbientWave = () => {}; g.enemies = []; g.projectiles = [];
    g.player.hp = 1e9; g.player.invuln = 1e9;
    const e = g.spawnEnemy('skitter', g.player.x + 700, g.player.y, { alerted: true });
    e.attackTimer = 99;
    if (frosted) g._applyFrost(e, 5, 0.52);
    const x0 = e.x, y0 = e.y;
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    return { moved: Math.hypot(e.x - x0, e.y - y0), e };
  };
  const normal = scenario(false), frosted = scenario(true);
  assert.ok(normal.moved > 10, 'baseline skitter moved');
  assert.ok(frosted.moved < normal.moved * 0.75, 'frosted skitter moves materially slower');
  assert.ok(frosted.e.frostTimer > 0, 'frost timer remains active');
  const g = new Game({ seed: 992, weaponId: 'rimecaster', weaponIds: ['rimecaster'] });
  g.waveTimer = 99999; g.enemies = []; g.projectiles = [];
  const p = g.player;
  const target = g.spawnEnemy('brute', p.x + 90, p.y, { alerted: true });
  g.setAim(target.x, target.y); p.angle = 0; g._firePlayer();
  const shot = g.projectiles[0];
  assert.equal(shot.frostDuration, 1.1); assert.equal(shot.frostFactor, 0.52);
  run(g, 0.25);
  assert.ok(target.frostTimer > 0, 'cryo shard hit applies frost status');
  assert.equal(target.frostFactor, 0.52);
  assert.ok(g.vfx.some((v) => v.kind === 'upgradeSmoke'), 'cryo vapor uses upgrade game-pack smoke');
});

test('M-0 Anchor gravity orb pulls nearby enemies inward and carries splash payload', () => {
  const g = new Game({ seed: 993, weaponId: 'anchor', weaponIds: ['anchor'] });
  g.waveTimer = 99999; g.enemies = []; g.projectiles = [];
  const p = g.player;
  const side = g.spawnEnemy('spitter', p.x + 200, p.y + 80, { alerted: true });
  g._rebuildEnemyGrid();
  const probe = { x: p.x + 160, y: p.y, gravityPull: 180, gravityRadius: 150 };
  const before = Math.hypot(side.x - probe.x, side.y - probe.y);
  const moved = g._applyGravityPull(probe, 0.1);
  const after = Math.hypot(side.x - probe.x, side.y - probe.y);
  assert.ok(moved >= 1, 'nearby enemy was pulled by gravity helper'); assert.ok(after < before, 'gravity reduces distance to orb');
  g.setAim(side.x, side.y); p.angle = Math.atan2(side.y - p.y, side.x - p.x); g._firePlayer();
  const shot = g.projectiles[g.projectiles.length - 1];
  assert.equal(shot.gravityPull, 180); assert.equal(shot.gravityRadius, 150);
  assert.equal(shot.splashDamage, 45); assert.equal(shot.splashRadius, 115); assert.equal(shot.source, 'anchor');
});

test('FALLOW CROWN is a four-mission linked campaign with valid world, mission and unlock data', () => {
  assert.equal(CAMPAIGN.title, 'FALLOW CROWN');
  assert.equal(CAMPAIGN.missions.length, 4);
  assert.deepEqual(CAMPAIGN.missions.map((mission) => mission.id), ['quiet-seed', 'foundry-choir', 'ripe-chimney', 'fallow-crown']);
  for (const mission of CAMPAIGN.missions) {
    assert.ok(WORLDS[mission.worldId], `${mission.id} uses a known world`);
    assert.ok(MISSIONS.some((item) => item.id === mission.missionId), `${mission.id} uses a known mission loop`);
    assert.ok(DIFFICULTIES.some((item) => item.id === mission.difficultyId), `${mission.id} uses a known difficulty`);
    for (const modifier of mission.modifiers) assert.ok(MODIFIERS.some((item) => item.id === modifier));
    assert.ok(mission.briefing.length > 20, `${mission.id} has a briefing`);
    assert.ok(mission.victoryMemo.length > 20, `${mission.id} has a victory memorandum`);
    assert.ok(mission.objectives.length >= 2, `${mission.id} has explicit objectives`);
  }
  assert.ok(CAMPAIGN_ENDING.paragraphs.length >= 3);
  assert.equal(isCampaignMissionUnlocked('quiet-seed', []), true);
  assert.equal(isCampaignMissionUnlocked('foundry-choir', []), false);
  assert.equal(isCampaignMissionUnlocked('foundry-choir', ['quiet-seed']), true);
  assert.equal(nextCampaignMission([]).id, 'quiet-seed');
  const complete = CAMPAIGN.missions.map((mission) => mission.id);
  assert.equal(isCampaignComplete(complete), true);
  assert.equal(nextCampaignMission(complete), null);
  assert.equal(getCampaignMission('missing'), null);
});
