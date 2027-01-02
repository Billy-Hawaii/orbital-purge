// ORBITAL PURGE — original-IP twin-stick extraction shooter.
// All names, factions, visuals and rules are original. Helldivers is a
// mechanical reference, not a source of assets or lore.
import { UPGRADE_WEAPON_DEFS, UPGRADE_WEAPON_ORDER, UPGRADE_WEAPON_ACQUISITION } from './weapons.generated.js';

export const GAME_TITLE = 'ORBITAL PURGE';
export const MISSION_NAME = 'HIVE PROTOCOL';
export const SECTOR_NAME = 'SECTOR 7G';

export const WORLD = { width: 3600, height: 2400, margin: 56 };

export const PLAYER_DEF = {
  maxHp: 100,
  speed: 218,
  radius: 12,
  magSize: 24,
  startReserve: 144,
  damage: 24,
  fireDelay: 0.125,
  bulletSpeed: 980,
  bulletLife: 0.86,
  reloadTime: 1.25,
  dashSpeed: 720,
  dashTime: 0.16,
  dashCooldown: 1.25,
  invulnTime: 0.24,
  startStims: 2,
  startGrenades: 3,
  maxStims: 3,
  maxGrenades: 3,
  stimHeal: 48,
  grenadeDamage: 90,
  grenadeRadius: 88,
  grenadeFuse: 0.68,
  grenadeRange: 270,
};

// Three-weapon loadout. Number keys / mouse wheel switch between them; each
// keeps its own magazine and reserve. `gore` biases the dismemberment roll.
export const WEAPON_DEFS = {
  rifle: {
    name: 'VK-7 PULSE RIFLE', short: 'RIFLE', icon: 'ui/ammo.png', hudState: 'AUTO',
    magSize: 24, reserveMax: 144, damage: 24, fireDelay: 0.125, reloadTime: 1.25,
    bulletSpeed: 980, bulletLife: 0.86, bulletRadius: 3, pellets: 1, spread: 0.035,
    gore: 1.0, knockback: 0, muzzle: 0.055, shake: 1.25,
  },
  ripper: {
    name: 'MK-2 RIPPER', short: 'RIPPER', icon: 'carnage/art/weapon-ripper.png', hudState: 'SPREAD',
    magSize: 7, reserveMax: 42, damage: 14, fireDelay: 0.62, reloadTime: 1.7,
    bulletSpeed: 900, bulletLife: 0.34, bulletRadius: 2.5, pellets: 7, spread: 0.19,
    gore: 2.5, knockback: 70, muzzle: 0.085, shake: 4.4,
  },
  grinder: {
    name: 'M-90 GRINDER', short: 'GRINDER', icon: 'carnage/art/weapon-grinder.png', hudState: 'HEAVY',
    magSize: 80, reserveMax: 320, damage: 13, fireDelay: 0.06, reloadTime: 2.6,
    bulletSpeed: 1100, bulletLife: 0.8, bulletRadius: 2.4, pellets: 1, spread: 0.085,
    gore: 1.45, knockback: 0, muzzle: 0.04, shake: 0.85,
  },
  longspur: {
    name: 'L-7 LONGSPUR', short: 'LONGSPUR', icon: 'armory/art/weapon-longspur.png', hudState: 'PRECISION',
    magSize: 8, reserveMax: 48, damage: 66, fireDelay: 0.36, reloadTime: 1.8,
    bulletSpeed: 1280, bulletLife: 1.05, bulletRadius: 3, pellets: 1, spread: 0.012,
    gore: 1.6, knockback: 45, muzzle: 0.075, shake: 2.6, semi: true,
  },
  pyre: {
    name: 'C-12 PYRE CARBINE', short: 'PYRE', loadoutLabel: 'C-12 PYRE', icon: 'armory-expansion/art/weapon-pyre.png', hudState: 'INCENDIARY',
    magSize: 32, reserveMax: 192, damage: 14, fireDelay: 0.075, reloadTime: 1.2,
    bulletSpeed: 1020, bulletLife: 0.72, bulletRadius: 2.7, pellets: 1, spread: 0.06,
    gore: 1.25, knockback: 0, muzzle: 0.055, shake: 0.95,
    burnDamage: 3, burnDuration: 2.4,
  },
  splitfang: {
    name: 'R-5 SPLITFANG', short: 'SPLITFANG', loadoutLabel: 'R-5 SPLITFANG', icon: 'armory-expansion/art/weapon-splitfang.png', hudState: 'PIERCING',
    magSize: 6, reserveMax: 30, damage: 58, fireDelay: 0.52, reloadTime: 1.95,
    bulletSpeed: 1320, bulletLife: 1.1, bulletRadius: 3, pellets: 1, spread: 0.012,
    gore: 1.8, knockback: 40, muzzle: 0.08, shake: 2.5, semi: true, pierce: 2,
  },
  riptide: {
    name: 'T-8 RIPTIDE', short: 'RIPTIDE', loadoutLabel: 'T-8 RIPTIDE', icon: 'armory-expansion/art/weapon-riptide.png', hudState: 'RAPID',
    magSize: 40, reserveMax: 200, damage: 9, fireDelay: 0.045, reloadTime: 1.3,
    bulletSpeed: 980, bulletLife: 0.5, bulletRadius: 2.2, pellets: 1, spread: 0.13,
    gore: 0.85, knockback: 6, muzzle: 0.03, shake: 0.65,
  },
  warden: {
    name: 'X-9 GRAVEWARDEN', short: 'WARDEN', loadoutLabel: 'X-9 WARDEN', icon: 'armory-expansion/art/weapon-warden.png', hudState: 'LAUNCHER',
    magSize: 4, reserveMax: 20, damage: 78, fireDelay: 0.8, reloadTime: 2.35,
    bulletSpeed: 760, bulletLife: 1.15, bulletRadius: 6, pellets: 1, spread: 0.025,
    gore: 2.8, knockback: 75, muzzle: 0.11, shake: 5.6, semi: true,
    splashDamage: 60, splashRadius: 92,
  },
};
const WEAPON_ORDER_BASE = ['rifle', 'ripper', 'grinder', 'longspur', 'pyre', 'splitfang', 'riptide', 'warden'];
// Acquisition routes for the Armory Weapon Rack. Standard-issue guns are always
// owned; expansion arms are bought, unlocked through Merit or awarded by the campaign.
export const WEAPON_ACQUISITION = {
  rifle: { type: 'issue' }, ripper: { type: 'issue' }, grinder: { type: 'issue' }, longspur: { type: 'issue' },
  pyre: { type: 'requisition', costReq: 140 },
  splitfang: { type: 'mixed', costReq: 150, costSamples: 4 },
  riptide: { type: 'service', merit: 16 },
  warden: { type: 'campaign' },
};
Object.assign(WEAPON_DEFS, UPGRADE_WEAPON_DEFS);
export const WEAPON_ORDER = [...WEAPON_ORDER_BASE, ...UPGRADE_WEAPON_ORDER];
Object.assign(WEAPON_ACQUISITION, UPGRADE_WEAPON_ACQUISITION);

export const ENEMY_DEFS = {
  skitter: {
    id: 'skitter', name: 'Skitter', hp: 26, speed: 136, radius: 11, damage: 8,
    attackCooldown: 0.72, aggro: 310, sprite: 'art/skitter.png', spriteSize: 40,
    score: 1, dropChance: 0.08,
  },
  spitter: {
    id: 'spitter', name: 'Spitter', hp: 52, speed: 86, radius: 14, damage: 13,
    attackCooldown: 2.15, aggro: 380, preferredRange: 255, projectileSpeed: 315,
    sprite: 'art/spitter.png', spriteSize: 52, score: 2, dropChance: 0.16,
  },
  brute: {
    id: 'brute', name: 'Brute', hp: 240, speed: 98, radius: 24, damage: 22,
    attackCooldown: 0.95, aggro: 460, chargeRange: 345, chargeSpeed: 545,
    chargeWindup: 0.55, chargeTime: 0.43, chargeCooldown: 3.3,
    sprite: 'art/brute.png', spriteSize: 84, score: 5, dropChance: 1,
  },
  shrieker: {
    id: 'shrieker', name: 'Shrieker', hp: 32, speed: 168, radius: 12, damage: 7,
    attackCooldown: 0.62, aggro: 460, flying: true,
    sprite: 'art/shrieker.png', spriteSize: 46, score: 2, dropChance: 0.14,
  },
  burrower: {
    id: 'burrower', name: 'Burrower', hp: 120, speed: 138, radius: 20, damage: 14,
    attackCooldown: 1.0, aggro: 430, sprite: 'art/burrower.png', spriteSize: 70,
    score: 4, dropChance: 0.5, burrower: true, burrowTime: 3.0, telegraphTime: 1.15,
    surfaceTime: 4.2, eruptRadius: 72,
  },
};

export const ENEMY_LABELS = {
  skitter: 'Skitter', spitter: 'Spitter', brute: 'Brute', shrieker: 'Shrieker', burrower: 'Burrower',
};

export const SPIRES = [
  { id: 'spire-alpha', name: 'Brood Spire Alpha', short: 'ALPHA', x: 1180, y: 390, hp: 420, radius: 42 },
  { id: 'spire-beta', name: 'Brood Spire Beta', short: 'BETA', x: 560, y: 840, hp: 420, radius: 42 },
  { id: 'spire-gamma', name: 'Brood Spire Gamma', short: 'GAMMA', x: 1840, y: 840, hp: 420, radius: 42 },
];

export const LZ = { x: 1800, y: 2140, radius: 108 };
export const DROP_POD = { x: LZ.x, y: LZ.y - 10, spriteSize: 80 };

// Solid natural obstacles. Enemies and the player slide around these.
export const ROCKS = [
  { x: 845, y: 1125, r: 44, size: 84 }, { x: 1510, y: 1150, r: 52, size: 92 },
  { x: 660, y: 600, r: 46, size: 84 }, { x: 1610, y: 565, r: 50, size: 90 },
  { x: 1130, y: 825, r: 36, size: 68 }, { x: 1950, y: 1270, r: 42, size: 80 },
  { x: 390, y: 1245, r: 38, size: 74 }, { x: 2110, y: 500, r: 44, size: 82 },
  { x: 1345, y: 1010, r: 34, size: 64 }, { x: 395, y: 430, r: 42, size: 80 },
  { x: 1960, y: 1410, r: 36, size: 72 }, { x: 570, y: 1345, r: 40, size: 76 },
  { x: 1720, y: 300, r: 36, size: 72 }, { x: 800, y: 300, r: 34, size: 68 },
  { x: 2160, y: 980, r: 37, size: 74 },
];

export const SPORE_DECOR = [
  { x: 930, y: 560, size: 38 }, { x: 1460, y: 500, size: 36 }, { x: 300, y: 1000, size: 40 },
  { x: 735, y: 1020, size: 36 }, { x: 1680, y: 1080, size: 40 }, { x: 2070, y: 760, size: 38 },
  { x: 1045, y: 1285, size: 36 }, { x: 1590, y: 1380, size: 40 }, { x: 2250, y: 1320, size: 36 },
  { x: 470, y: 1530, size: 36 }, { x: 1830, y: 580, size: 34 }, { x: 1010, y: 1520, size: 34 },
  { x: 1370, y: 330, size: 34 }, { x: 260, y: 670, size: 36 },
];

export const ARROW_GLYPH = { up: '↑', right: '→', down: '↓', left: '←' };

// ── Operations ──────────────────────────────────────────────────────────────
// Three original mission templates. `spires` is kept as the generic objective
// array name in the simulation for compatibility with earlier tests/renderers.
export const MISSIONS = [
  {
    id: 'purge', name: 'PURGE PROTOCOL', code: 'OP-01', objectiveUnit: 'SPIRE',
    brief: 'Destroy three Brood Spires, then call Extraction.',
    details: 'The classic operation. Break every Brood Spire in Sector 7G.', xpBase: 100,
    objectives: SPIRES.map((s) => ({ ...s, kind: 'spire', hp: 420, radius: 42 })),
  },
  {
    id: 'hatch', name: 'HATCH CULL', code: 'OP-02', objectiveUnit: 'NEST',
    brief: 'Burn four egg nests before the Brood hatches.',
    details: 'Egg sacks are softer than Spires but each crack releases a hungry pack.', xpBase: 110,
    objectives: [
      { id: 'nest-a', name: 'Egg Cluster A', short: 'NEST A', kind: 'nest', x: 1150, y: 430, hp: 150, radius: 28 },
      { id: 'nest-b', name: 'Egg Cluster B', short: 'NEST B', kind: 'nest', x: 430, y: 760, hp: 150, radius: 28 },
      { id: 'nest-c', name: 'Egg Cluster C', short: 'NEST C', kind: 'nest', x: 1930, y: 720, hp: 150, radius: 28 },
      { id: 'nest-d', name: 'Egg Cluster D', short: 'NEST D', kind: 'nest', x: 1180, y: 1040, hp: 150, radius: 28 },
    ],
  },
  {
    id: 'recovery', name: 'DEAD DROP', code: 'OP-03', objectiveUnit: 'CACHE',
    brief: 'Recover four lost data caches, then call Extraction.',
    details: 'Caches are scattered across the valley. Walk over each one to secure it.', xpBase: 120,
    objectives: [
      { id: 'cache-a', name: 'Data Cache A', short: 'CACHE A', kind: 'cache', x: 360, y: 920, hp: 1, radius: 27 },
      { id: 'cache-b', name: 'Data Cache B', short: 'CACHE B', kind: 'cache', x: 820, y: 530, hp: 1, radius: 27 },
      { id: 'cache-c', name: 'Data Cache C', short: 'CACHE C', kind: 'cache', x: 2040, y: 840, hp: 1, radius: 27 },
      { id: 'cache-d', name: 'Data Cache D', short: 'CACHE D', kind: 'cache', x: 1530, y: 1450, hp: 1, radius: 27 },
    ],
  },
  {
    id: 'uplink', name: 'SILENT UPLINK', code: 'OP-04', objectiveUnit: 'UPLINK',
    brief: 'Hold three relay rings long enough to transmit the purge order.',
    details: 'Stand inside each ring while the uplink climbs. Step out and the signal bleeds away.', xpBase: 130,
    objectives: [
      { id: 'uplink-a', name: 'Uplink Beacon A', short: 'UPLINK A', kind: 'uplink', x: 1180, y: 390, hp: 1, radius: 42, holdTime: 8 },
      { id: 'uplink-b', name: 'Uplink Beacon B', short: 'UPLINK B', kind: 'uplink', x: 560, y: 840, hp: 1, radius: 42, holdTime: 8 },
      { id: 'uplink-c', name: 'Uplink Beacon C', short: 'UPLINK C', kind: 'uplink', x: 1840, y: 840, hp: 1, radius: 42, holdTime: 8 },
    ],
  },
];
export const MISSION_ORDER = ['purge', 'hatch', 'recovery', 'uplink'];

export const DIFFICULTIES = [
  { id: 'recruit', name: 'RECRUIT', tier: 1, brief: 'Lighter shells, slower waves. Learn the valley.', xpMult: 0.75, hpMult: 0.85, damageMult: 0.8, waveMult: 1.15, countBonus: 0 },
  { id: 'standard', name: 'STANDARD', tier: 2, brief: 'The intended fight. Scaled for a solo Vanguard.', xpMult: 1, hpMult: 1, damageMult: 1, waveMult: 1, countBonus: 0 },
  { id: 'veteran', name: 'VETERAN', tier: 3, brief: 'Tougher shells, bigger packs, better salvage.', xpMult: 1.5, hpMult: 1.25, damageMult: 1.2, waveMult: 0.8, countBonus: 1 },
  { id: 'legend', name: 'LEGEND', tier: 4, brief: 'For squads who enjoy the sound of alarms.', xpMult: 2, hpMult: 1.5, damageMult: 1.35, waveMult: 0.68, countBonus: 2 },
];
export const DIFFICULTY_ORDER = ['recruit', 'standard', 'veteran', 'legend'];

export const MODIFIERS = [
  { id: 'frenzy', name: 'FRENZIED BROOD', brief: 'Waves arrive 25% sooner and bring +1 Skitter.' },
  { id: 'ironhide', name: 'IRONHIDE SHELLS', brief: 'All Brood have +25% health.' },
  { id: 'jammer', name: 'ORBITAL STATIC', brief: 'Orbital Lance and Resupply cooldowns +35%.' },
  { id: 'sporeFog', name: 'SPORE FOG', brief: 'A thick haze hides distant valley detail and minimap hostiles.' },
  { id: 'scarcity', name: 'DRY VAULTS', brief: 'Start with 25% less reserve ammo. Resupply still fills you.' },
];
export const MODIFIER_ORDER = ['frenzy', 'ironhide', 'jammer', 'sporeFog', 'scarcity'];

// Profile progression lives in the browser/Electron localStorage, not the sim.
export const RANKS = [
  { level: 1, title: 'CADET', minXp: 0 },
  { level: 2, title: 'VANGUARD', minXp: 120 },
  { level: 3, title: 'SERGEANT', minXp: 320 },
  { level: 4, title: 'SPECTER', minXp: 650 },
  { level: 5, title: 'PURGER', minXp: 1100 },
];
export const PERKS = {
  standard: { id: 'standard', name: 'FIELD STANDARD', desc: 'No active booster. Clean baseline.', minRank: 1 },
  butcher: { id: 'butcher', name: 'BUTCHER', desc: '+35% gib chance. More red for the camera.', minRank: 2 },
  fleetfoot: { id: 'fleetfoot', name: 'FLEETFOOT', desc: 'Dash cooldown −25%, move speed +5%.', minRank: 2 },
  fieldMedic: { id: 'fieldMedic', name: 'FIELD MEDIC', desc: '+1 starting stim and +15 max HP.', minRank: 2 },
  scavenger: { id: 'scavenger', name: 'SCAVENGER', desc: 'Enemy sample drop chance +50%.', minRank: 3 },
};
export const PERK_ORDER = ['standard', 'butcher', 'fleetfoot', 'fieldMedic', 'scavenger'];
export const ARMORS = {
  vanguard: {
    id: 'vanguard', name: 'VANGUARD ISSUE', className: 'MEDIUM', passive: 'STEADY HANDS', cost: 0,
    desc: 'Reload 15% faster. Spread −10%. The balanced all-purpose suit.',
    reloadMult: 0.85, spreadMult: 0.9,
  },
  runner: {
    id: 'runner', name: 'SABLE RUNNER', className: 'LIGHT', passive: 'FLEETWEAVE', cost: 80,
    desc: 'Move speed +8%. Dash cooldown −20%. Thin plates, quick boots.',
    speedMult: 1.08, dashCooldownMult: 0.8,
  },
  bulwark: {
    id: 'bulwark', name: 'IRON BULWARK', className: 'HEAVY', passive: 'BLAST PADDING', cost: 120,
    desc: 'Damage taken −20%. Move speed −8%. Heavy plating for loud exits.',
    speedMult: 0.92, damageTakenMult: 0.8,
  },
  cinderVeil: {
    id: 'cinderVeil', name: 'CINDER VEIL', className: 'LIGHT', passive: 'ASHWALKER', cost: 110,
    desc: 'Move speed +10%. Reload 10% faster. Spread −8%. A soot hood for fast, clean exits.',
    speedMult: 1.1, reloadMult: 0.9, spreadMult: 0.92,
  },
  quarryWarden: {
    id: 'quarryWarden', name: 'QUARRY WARDEN', className: 'HEAVY', passive: 'LAST LEDGER', cost: 160,
    desc: '+25 maximum HP. Damage taken −15%. Move speed −6%. A riveted mining harness built to hold the line.',
    speedMult: 0.94, damageTakenMult: 0.85, maxHpFlat: 25,
  },
};
export const ARMOR_ORDER = ['vanguard', 'runner', 'bulwark', 'cinderVeil', 'quarryWarden'];
export const ATTACHMENTS = {
  none: { id: 'none', name: 'FACTORY SETTING', cost: 0, desc: 'No weapon attachment equipped.', spreadMult: 1, shakeMult: 1, damageMult: 1 },
  optic: { id: 'optic', name: 'RANGE FINDER', cost: 60, desc: 'Weapon spread −20%.', spreadMult: 0.8, shakeMult: 1, damageMult: 1 },
  brake: { id: 'brake', name: 'MUZZLE BRAKE', cost: 70, desc: 'Firing shake/recoil −35%.', spreadMult: 1, shakeMult: 0.65, damageMult: 1 },
  match: { id: 'match', name: 'MATCH ROUNDS', cost: 90, desc: 'Weapon damage +10%.', spreadMult: 1, shakeMult: 1, damageMult: 1.1 },
};
export const ATTACHMENT_ORDER = ['none', 'optic', 'brake', 'match'];
export const MODULES = {
  targeting: { id: 'targeting', name: 'TARGETING LINK', costSamples: 6, costReq: 60, desc: 'Orbital Lance and Sentinel cooldowns −15%.' },
  supply: { id: 'supply', name: 'SUPPLY RIGGING', costSamples: 8, costReq: 70, desc: 'Resupply cooldown −15%.' },
  plating: { id: 'plating', name: 'REACTIVE PLATING', costSamples: 10, costReq: 80, desc: 'Damage taken −8%.' },
};
export const MODULE_ORDER = ['targeting', 'supply', 'plating'];
// Original local campaign layer. No live community backend: progress lives in
// the player's profile and is deliberately labelled as a local Sector Ledger.
export const WORLDS = {
  kestrel: {
    id: 'kestrel', name: 'KESTREL-9', sector: 'INNER RING', threat: 'BROOD FRONT',
    biome: 'canyon', layouts: ['basin', 'corridor'],
    blurb: 'Dust-scoured mining outpost. The first foothold of the Sector Ledger.',
    colorA: '#9fb5a9', colorB: '#475b5b',
  },
  anvil: {
    id: 'anvil', name: "MORROW'S ANVIL", sector: 'INNER RING', threat: 'FORGE BELT',
    biome: 'ash', layouts: ['arena', 'corridor'],
    blurb: 'A foundry moon whose vents are crawling with Brood. Holds the supply lane east.',
    colorA: '#c79668', colorB: '#5c3d31',
  },
  cinder: {
    id: 'cinder', name: 'CINDER REACH', sector: 'ASH VEIL', threat: 'EMBER WORLD',
    biome: 'volcanic', layouts: ['arena', 'terraces'],
    blurb: 'A volcanic shelf. Spores ride the thermals above cooling basalt rivers.',
    colorA: '#e17a4d', colorB: '#5b2420',
  },
  tallow: {
    id: 'tallow', name: 'TALLOW GATE', sector: 'ASH VEIL', threat: 'WAYSTATION',
    biome: 'highlands', layouts: ['terraces', 'outpost'],
    blurb: 'A fortified jump gate between two Brood hives. Nothing passes quietly.',
    colorA: '#c6b382', colorB: '#514b37',
  },
  velvet: {
    id: 'velvet', name: 'VELVET NULL', sector: 'OUTER VEIL', threat: 'DARK SECTOR',
    biome: 'tundra', layouts: ['corridor', 'basin'],
    blurb: 'A lightless ice moon at the edge of the Ledger chart.',
    colorA: '#8ca5dc', colorB: '#333d62',
  },
  thorne: {
    id: 'thorne', name: "THORNE'S WAKE", sector: 'OUTER VEIL', threat: 'LAST LIGHT',
    biome: 'jungle', layouts: ['outpost', 'corridor'],
    blurb: 'The relay graveyard beyond the frontier. Finish the Ledger here.',
    colorA: '#d7b7dd', colorB: '#593c65',
  },
};
export const WORLD_ORDER = ['kestrel', 'anvil', 'cinder', 'tallow', 'velvet', 'thorne'];
// Local, weekly-rotating directives — an offline analogue of community orders.
// They never claim to reflect other players or a live global war.
export const DIRECTIVES = [
  { id: 'clean-sweep', title: 'CLEAN SWEEP', metric: 'missions', target: 3, desc: 'Extract from 3 operations this cycle.', rewardXp: 60, rewardReq: 80 },
  { id: 'sample-drive', title: 'SAMPLE DRIVE', metric: 'samples', target: 12, desc: 'Extract with 12 rare samples harvested this cycle.', rewardXp: 60, rewardReq: 80 },
  { id: 'brood-cull', title: 'BROOD CULL', metric: 'kills', target: 140, desc: 'Neutralize 140 Brood and extract this cycle.', rewardXp: 60, rewardReq: 80 },
  { id: 'front-shift', title: 'SHIFT THE FRONT', metric: 'liberation', target: 60, desc: 'Generate 60% local liberation across Sector Ledger fronts this cycle.', rewardXp: 60, rewardReq: 80 },
  { id: 'veteran-contract', title: 'VETERAN CONTRACT', metric: 'veteranMissions', target: 2, desc: 'Extract from 2 Veteran or higher operations this cycle.', rewardXp: 80, rewardReq: 100 },
];
// Offline, non-expiring reward track — no paid tiers, no real-money currency.
export const SERVICE_TRACK = [
  { id: 'issue-muzzle', threshold: 2, title: 'MUZZLE BRAKE LICENSE', desc: 'Unlocks the Muzzle Brake attachment.', type: 'attachment', value: 'brake' },
  { id: 'issue-req-1', threshold: 4, title: 'REQUISITION DRAFT', desc: '+200 Requisition.', type: 'requisition', value: 200 },
  { id: 'issue-supply', threshold: 6, title: 'SUPPLY RIGGING LICENSE', desc: 'Unlocks the Supply Rigging ship module.', type: 'module', value: 'supply' },
  { id: 'issue-req-2', threshold: 8, title: 'REQUISITION DRAFT II', desc: '+300 Requisition.', type: 'requisition', value: 300 },
  { id: 'issue-targeting', threshold: 10, title: 'TARGETING LINK LICENSE', desc: 'Unlocks the Targeting Link ship module.', type: 'module', value: 'targeting' },
  { id: 'issue-title', threshold: 12, title: 'SERVICE TITLE: LEDGER KEEPER', desc: 'A field title for your profile.', type: 'title', value: 'LEDGER KEEPER' },
  { id: 'issue-riptide', threshold: 16, title: 'T-8 RIPTIDE LICENSE', desc: 'Unlocks the T-8 Riptide rapid submachine gun for the Armory.', type: 'weapon', value: 'riptide' },
];
export const EXCHANGE_OFFERS = [
  { id: 'sample-crate', name: 'SAMPLE CRATE', desc: '+3 banked samples.', costReq: 80, grantSamples: 3 },
  { id: 'requisition-draft', name: 'REQUISITION DRAFT', desc: '+50 Requisition.', costSamples: 3, grantReq: 50 },
  { id: 'field-commission', name: 'FIELD COMMISSION', desc: '+25 Vanguard XP.', costReq: 100, grantXp: 25 },
];
export const HAZARD_DEFS = {
  geyser: { id: 'geyser', name: 'THERMAL VENT', radius: 96, period: 10, warning: 2.2, active: 1.4, damagePerSecond: 15, color: '#ff9b54' },
  cryo: { id: 'cryo', name: 'CRYO SEAM', radius: 104, period: 12, warning: 2.6, active: 1.6, damagePerSecond: 10, color: '#8ee8ff' },
  spores: { id: 'spores', name: 'TOXIC SPORE BANK', radius: 108, continuous: true, damagePerSecond: 4.5, color: '#a7ff7a' },
};
export const WORLD_HAZARDS = {
  kestrel: [],
  anvil: ['geyser'],
  cinder: ['geyser', 'geyser'],
  tallow: ['geyser', 'cryo'],
  velvet: ['cryo', 'cryo'],
  thorne: ['spores', 'spores'],
};
export const BIOMES = {
  canyon: {
    id: 'canyon', name: 'BASALT CANYON',
    desc: 'Toxic rills, warm light and no field modifier. The default Sector 7G terrain.',
    reloadMult: 1, dashCooldownMult: 1,
  },
  ash: {
    id: 'ash', name: 'ASH VERGE',
    desc: 'Falling ash clogs moving parts: reload 15% slower. A warm orange haze drifts across the field.',
    reloadMult: 1.15, dashCooldownMult: 1, tint: '#d9764e', haze: 'ash',
  },
  tundra: {
    id: 'tundra', name: 'COBALT FROST',
    desc: 'Cold seizes joint servos: dash cooldown +20%. Blue snow drift and a pale frost haze.',
    reloadMult: 1, dashCooldownMult: 1.2, tint: '#6eaeff', haze: 'tundra',
  },
  volcanic: {
    id: 'volcanic', name: 'BASALT CALDERA',
    desc: 'Rising heat stresses your dash coils: dash cooldown +10%. Ember glow and heat haze over dark basalt.',
    reloadMult: 1, dashCooldownMult: 1.1, tint: '#ff7a4d', haze: 'ember',
  },
  highlands: {
    id: 'highlands', name: 'STONEWATCH HIGHLANDS',
    desc: 'Thin mountain air: reload 5% slower. Dust drifts over pale stone terraces.',
    reloadMult: 1.05, dashCooldownMult: 1, tint: '#c2b58b', haze: 'dust',
  },
  jungle: {
    id: 'jungle', name: 'VERDANT MIRE',
    desc: 'Thick Brood spores hide nearby hostile dots on the minimap. Green haze, dense cover, no reload penalty.',
    reloadMult: 1, dashCooldownMult: 1, tint: '#5bae78', haze: 'spores', minimapHidden: true,
  },
};
export function rankForXp(xp) {
  let current = RANKS[0];
  for (const rank of RANKS) if (xp >= rank.minXp) current = rank;
  return current;
}

export const STRATAGEMS = [
  {
    id: 'orbital', name: 'ORBITAL LANCE', short: 'LANCE', icon: 'ui/orbital.png',
    code: ['up', 'right', 'down'], cooldown: 18,
    desc: 'Precision beam. Heavy area damage on a marked target. The blast can hurt you.',
    target: true, hotkey: '',
  },
  {
    id: 'resupply', name: 'RESUPPLY', short: 'SUPPLY', icon: 'ui/resupply.png',
    code: ['down', 'down', 'up', 'right'], cooldown: 30,
    desc: 'Orbital canister. Restores rifle ammunition, one stim and one grenade.',
  },
  {
    id: 'sentinel', name: 'SENTINEL TURRET', short: 'SENTINEL', icon: 'combat/art/sentinel-icon.png',
    code: ['down', 'right', 'up', 'down'], cooldown: 24,
    desc: 'Deploys an autonomous twin-cannon sentry for 24 seconds. It acquires nearby Brood on its own.',
  },
  {
    id: 'extraction', name: 'EXTRACTION', short: 'EXTRACT', icon: 'ui/extraction.png',
    code: ['up', 'up', 'down', 'down'], cooldown: 0,
    desc: 'Unlocks after all primary objectives are cleared. Calls the dropship to the original drop zone.',
  },
];
export const LOADOUT_STRATAGEMS = ['orbital', 'resupply', 'sentinel'];
export const STRATAGEM_SLOT_LIMIT = 2;

export const ENEMY_CAP = 96;
export const WAVE_BASE_INTERVAL = 6.6;
export const EXTRACTION_TIME = 22;
export const ORBITAL_DELAY = 1.0;
export const ORBITAL_RADIUS = 108;
export const ORBITAL_UNIT_DAMAGE = 190;
export const ORBITAL_SPIRE_DAMAGE = 125;
export const ORBITAL_SELF_DAMAGE = 42;
export const RESUPPLY_DELAY = 0.85;
export const SUPPLY_COOLDOWN = 30;
export const TURRET_DEF = {
  range: 520, fireDelay: 0.17, damage: 15, bulletSpeed: 850, bulletLife: 0.72,
  lifetime: 24, ammo: 150, radius: 25,
};

// How long the generated one-shot/looping action poses stay active.
// Frame counts and playback rates live in src/directional-assets.js.
export const ACTION_TIMERS = {
  player: { attack: 0.76, defend: 0.34 },
  skitter: { attack: 0.66, defend: 0.34 },
  spitter: { attack: 0.9, defend: 0.44 },
  brute: { attack: 0.9, defend: 0.52 },
  shrieker: { attack: 0.56, defend: 0.3 },
  burrower: { attack: 0.8, defend: 0.4 },
};
