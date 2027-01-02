// ORBITAL PURGE — deterministic simulation core.
// No DOM/browser code lives here; Node tests drive the same rules as the game.

import { generateWorld } from './worldgen.js';
import { SpatialHash } from './spatial-hash.js';
import { LEVEL_DRAFTS } from './levels.generated.js';
import {
  PLAYER_DEF, ENEMY_DEFS,
  STRATAGEMS, ENEMY_CAP, WAVE_BASE_INTERVAL, EXTRACTION_TIME, ORBITAL_DELAY,
  ORBITAL_RADIUS, ORBITAL_UNIT_DAMAGE, ORBITAL_SPIRE_DAMAGE, ORBITAL_SELF_DAMAGE,
  RESUPPLY_DELAY,
  ACTION_TIMERS,
  WEAPON_DEFS, WEAPON_ORDER,
  MISSIONS, DIFFICULTIES, MODIFIERS, PERKS, ARMORS, WORLD_ORDER, WORLDS, BIOMES,
  TURRET_DEF, LOADOUT_STRATAGEMS, STRATAGEM_SLOT_LIMIT, ATTACHMENTS, MODULES, HAZARD_DEFS,
} from './config.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
function segmentDistance(ax, ay, bx, by, cx, cy) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((cx - ax) * dx + (cy - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(cx - (ax + dx * t), cy - (ay + dy * t));
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export class Game {
  constructor({
    seed = 0x071b17, missionId = 'purge', difficultyId = 'standard',
    modifiers = [], perkId = 'standard', weaponId = 'rifle', armorId = 'vanguard', worldId = 'kestrel', layoutId = null,
    stratagemIds = ['orbital', 'resupply'], attachmentId = 'none', moduleIds = [], weaponIds = null, testerMode = false,
    draftId = null,
  } = {}) {
    this.draftId = draftId && LEVEL_DRAFTS[draftId] ? draftId : null;
    this.draft = this.draftId ? LEVEL_DRAFTS[this.draftId] : null;
    this.seed = seed;
    this.worldId = WORLD_ORDER.includes(worldId) ? worldId : WORLD_ORDER[0];
    this.biomeDef = BIOMES[WORLDS[this.worldId]?.biome] ?? BIOMES.canyon;
    this.mission = MISSIONS.find((m) => m.id === missionId) ?? MISSIONS[0];
    this.difficulty = DIFFICULTIES.find((d) => d.id === difficultyId) ?? DIFFICULTIES[1];
    this.modifierIds = Array.isArray(modifiers) ? modifiers.filter((id) => MODIFIERS.some((m) => m.id === id)).slice(0, 2) : [];
    this.perkDef = PERKS[perkId] ?? PERKS.standard;
    this.armorDef = ARMORS[armorId] ?? ARMORS.vanguard;
    this.testerMode = Boolean(testerMode);
    this.requestedWeapon = WEAPON_DEFS[weaponId] ? weaponId : 'rifle';
    const ownedWeaponIds = new Set(Array.isArray(weaponIds) ? weaponIds.filter((id) => WEAPON_DEFS[id]) : ['rifle', 'ripper', 'grinder', 'longspur']);
    this.weaponOrder = WEAPON_ORDER.filter((id) => ownedWeaponIds.has(id));
    if (!this.weaponOrder.length) this.weaponOrder = ['rifle', 'ripper', 'grinder', 'longspur'];
    if (!this.weaponOrder.includes(this.requestedWeapon)) this.weaponOrder.unshift(this.requestedWeapon);
    const pickedStrategems = Array.isArray(stratagemIds)
      ? [...new Set(stratagemIds.filter((id) => LOADOUT_STRATAGEMS.includes(id)))].slice(0, STRATAGEM_SLOT_LIMIT)
      : [];
    this.stratagemLoadout = pickedStrategems.length ? pickedStrategems : ['orbital', 'resupply'];
    this.attachmentDef = ATTACHMENTS[attachmentId] ?? ATTACHMENTS.none;
    this.moduleIds = Array.isArray(moduleIds) ? [...new Set(moduleIds.filter((id) => MODULES[id]))] : [];
    this.world = generateWorld({
      seed, worldId: this.worldId, missionId: this.mission.id,
      objectiveCount: this.mission.objectives.length, layoutId: this.draft?.layout || layoutId,
      difficultyId: this.difficulty.id,
    });
    if (this.draft) {
      if (Array.isArray(this.draft.terrain) && this.draft.terrain.length) this.world.terrain = this.draft.terrain.map((z) => ({ ...z }));
      Object.assign(this.world.wavePlan, this.draft.waves?.overrides || {});
    }
    this.layoutId = this.world.layoutId;
    this.biomeDef = BIOMES[this.world.biomeId] ?? BIOMES.canyon;
    this.lz = this.world.lz;
    this.rocks = this.world.rocks;
    this.structures = this.world.structures || [];
    this.terrain = this.world.terrain || [];
    this.elevationZones = this.terrain.filter((zone) => zone.kind === 'highGround');
    this.cliffGates = this.world.cliffGates || [];
    this.decor = this.world.decor;
    this.worldWidth = this.world.width;
    this.worldHeight = this.world.height;
    this.worldMargin = this.world.margin;
    this.rand = mulberry32(seed);
    this.time = 0;
    this.status = 'playing'; // playing | ended
    this.result = null; // victory | defeat
    this.endReason = null;
    this.nextId = 1;
    this.events = [];
    this.vfx = [];
    this.sparks = [];
    this._sparkPool = [];
    this._enemyGrid = new SpatialHash(128);
    this._enemyQuery = [];
    this._enemySepScratch = [];
    this._enemyMaxRadius = 0;
    this._rockScratch = [];
    this._rockAvoidScratch = [];
    this._rockProjectileScratch = [];
    this._projectileNext = [];
    this.shake = 0;
    this.moveInput = { x: 0, y: 0 };
    this.aim = { x: this.lz.x + 200, y: this.lz.y - 100 };
    this.firing = false;
    this.inputBuffer = [];
    this.targeting = null;
    this.stratagemCd = Object.fromEntries(STRATAGEMS.map((s) => [s.id, 0]));
    this.waveTimer = 4.2 * this.difficulty.waveMult * (this.modifierIds.includes('frenzy') ? 0.75 : 1);
    this.pendingResupply = null;
    this.supplyPods = [];
    this.turrets = [];
    this.pickups = [];
    this.enemies = [];
    this.projectiles = [];
    this.acidShots = [];
    this.grenades = [];
    this.strikes = [];
    this.decals = [];
    this.corpses = [];
    this.dynamicObjects = this.draft ? (this.draft.dynamicObjects || []).map((o) => ({
      ...o, hp: o.hitPoints, maxHp: o.hitPoints, alive: o.state !== 'destroyed',
      state: o.state || 'intact', hitFlash: 0, radius: o.radius || 20, destroyedAt: null, enabled: o.enabled !== false,
    })) : [];
    this.draftObjectives = this.draft ? (this.draft.objectives || []).map((o) => ({ ...o, progress: 0, done: false })) : [];
    this.draftRewards = new Map(this.draft ? (this.draft.rewards || []).map((r) => [r.id, { ...r }]) : []);
    this.draftTriggers = this.draft ? (this.draft.triggers || []).map((t) => ({ ...t })) : [];
    this.draftZones = this.draft ? (this.draft.zones || []).map((z) => ({ ...z })) : [];
    this._draftSequenceFired = new Set();
    this._draftTriggered = new Set();
    this._draftEventDepth = 0;
    this.spires = this.mission.objectives.map((s, i) => ({
      ...s, x: this.world.objectiveAnchors[i]?.x ?? s.x, y: this.world.objectiveAnchors[i]?.y ?? s.y,
      maxHp: s.hp, alive: true, hitFlash: 0, pulse: this.rand() * TAU,
      progress: s.kind === 'uplink' ? 0 : undefined, engaged: false, lastAlert: -99,
    }));
    this.pois = this.world.pois.map((p) => ({ ...p, maxHp: p.hp ?? 0, done: false, progress: 0, active: false, hitFlash: 0 }));
    this.hazards = this.world.hazards.map((h) => ({ ...h, def: HAZARD_DEFS[h.kind], active: false, warning: false, tick: 0 }));
    this.player = {
      id: 'player', kind: 'player', x: this.lz.x, y: this.lz.y - 66, radius: PLAYER_DEF.radius,
      hp: PLAYER_DEF.maxHp, maxHp: PLAYER_DEF.maxHp, angle: -Math.PI / 2,
      ammo: PLAYER_DEF.magSize, reserve: PLAYER_DEF.startReserve,
      weapon: 'rifle',
      arsenal: Object.fromEntries(this.weaponOrder.map((id) => [id, { ammo: WEAPON_DEFS[id].magSize, reserve: WEAPON_DEFS[id].reserveMax }])),
      reloadTimer: 0, fireCooldown: 0, dashCooldown: 0, dashTimer: 0,
      dashDir: { x: 1, y: 0 }, invuln: 0, hitFlash: 0, muzzle: 0,
      stims: PLAYER_DEF.startStims, grenades: PLAYER_DEF.startGrenades, alive: true,
      walkPhase: 0, moving: false,
      attackAnimTimer: 0, attackAnimStart: 0, defendAnimTimer: 0, defendAnimStart: 0,
      hitAnimTimer: 0, hitAnimStart: 0,
    };
    this._applyLoadout();
    this.extraction = {
      available: false, called: false, timer: 0, maxTimer: EXTRACTION_TIME,
      dropshipArrived: false,
    };
    this.stats = {
      shotsFired: 0, shotsHit: 0, kills: 0, skitterKills: 0, spitterKills: 0,
      bruteKills: 0, spiresDestroyed: 0, samples: 0, damageTaken: 0,
      grenadesThrown: 0, orbitalsCalled: 0, score: 0,
      gibs: 0, poisFound: 0,
    };
    this._rebuildRockGrid();
    this._spawnInitialPatrols();
    this._rebuildEnemyGrid();
  }

  _applyLoadout() {
    const p = this.player;
    const armor = this.armorDef;
    p.armorDef = armor;
    p.attachmentDef = this.attachmentDef;
    p.speedMult = (p.speedMult || 1) * (armor.speedMult || 1);
    p.dashCooldownMult = (p.dashCooldownMult || 1) * (armor.dashCooldownMult || 1);
    p.reloadMult = armor.reloadMult || 1;
    p.spreadMult = armor.spreadMult || 1;
    p.damageTakenMult = armor.damageTakenMult || 1;
    if (armor.maxHpFlat) { p.maxHp += armor.maxHpFlat; p.hp = p.maxHp; }
    p.spreadMult = (p.spreadMult || 1) * (this.attachmentDef.spreadMult || 1);
    p.shakeMult = this.attachmentDef.shakeMult || 1;
    p.damageMult = this.attachmentDef.damageMult || 1;
    p.orbitalCooldownMult = this.moduleIds.includes('targeting') ? 0.85 : 1;
    p.resupplyCooldownMult = this.moduleIds.includes('supply') ? 0.85 : 1;
    if (this.moduleIds.includes('plating')) p.damageTakenMult *= 0.92;
    p.reloadMult *= this.biomeDef.reloadMult || 1;
    p.dashCooldownMult *= this.biomeDef.dashCooldownMult || 1;
    p.semiLatch = false;
    if (this.perkDef.id === 'fieldMedic') {
      p.maxHp += 15;
      p.hp = p.maxHp;
      p.stims += 1;
    } else if (this.perkDef.id === 'fleetfoot') {
      p.speedMult *= 1.05;
      p.dashCooldownMult *= 0.75;
    }
    // Keep the active weapon snapshot consistent with the chosen start gun.
    p.weapon = this.requestedWeapon;
    p.ammo = p.arsenal[p.weapon].ammo;
    p.reserve = p.arsenal[p.weapon].reserve;
    if (this.hasModifier('scarcity')) {
      for (const id of this.weaponOrder) {
        const reserve = Math.floor(WEAPON_DEFS[id].reserveMax * 0.75);
        p.arsenal[id].reserve = reserve;
      }
      p.reserve = p.arsenal[p.weapon].reserve;
    }
  }

  hasModifier(id) {
    return this.modifierIds.includes(id);
  }

  _push(type, data = {}) {
    this.events.push({ type, time: this.time, ...data });
    this._processDraftTriggers(type, data);
  }

  _processDraftTriggers(type, data) {
    if (!this.draft || !this.draftTriggers.length || this._draftEventDepth > 3) return;
    this._draftEventDepth++;
    try {
      for (const trigger of this.draftTriggers) {
        if (trigger.event !== type) continue;
        if (this._draftTriggered.has(trigger.id) && !trigger.repeat) continue;
        const conditions = trigger.conditions || {};
        if (Object.entries(conditions).some(([key, value]) => data[key] !== value)) continue;
        this._draftTriggered.add(trigger.id);
        for (const action of trigger.actions || []) {
          if (action.type === 'message') this._push('draftMessage', { text: action.text, triggerId: trigger.id });
          else if (action.type === 'grantReward') {
            const reward = this.draftRewards.get(action.rewardId);
            if (!reward) continue;
            if (reward.type === 'samples') this.stats.samples += Math.round(reward.amount);
            else if (reward.type === 'score') this.stats.score += Math.round(reward.amount);
            else if (reward.type === 'requisition') this.stats.requisitionBonus = (this.stats.requisitionBonus || 0) + Math.round(reward.amount);
            else if (reward.type === 'xp') this.stats.xpBonus = (this.stats.xpBonus || 0) + Math.round(reward.amount);
            this._push('rewardGranted', { rewardId: reward.id, rewardType: reward.type, amount: reward.amount, triggerId: trigger.id });
          } else if (action.type === 'spawnWave') {
            const added = this._spawnDraftGroup(Math.max(1, Math.min(20, action.count || 3)), action.types || ['skitter'], data.x ?? this.player.x, data.y ?? this.player.y);
            this._push('draftWave', { triggerId: trigger.id, count: added });
          } else if (action.type === 'setWaveBudget') {
            for (const key of ['countBase', 'countMax', 'intervalBase', 'minInterval', 'heavyChance']) {
              if (Number.isFinite(action[key])) this.world.wavePlan[key] = action[key];
            }
            this._push('waveBudgetChanged', { triggerId: trigger.id, countMax: this.world.wavePlan.countMax });
          } else if (action.type === 'setObjective') {
            const objective = this.draftObjectives.find((o) => o.id === action.objectiveId);
            if (!objective) continue;
            if (action.done === true || action.progress >= objective.count) objective.done = true;
            if (Number.isFinite(action.progress)) objective.progress = Math.max(0, Math.min(objective.count, action.progress));
            if (objective.done) objective.progress = objective.count;
            this._push('objectiveChanged', { objectiveId: objective.id, progress: objective.progress, done: objective.done, triggerId: trigger.id });
          } else if (action.type === 'enableObject' || action.type === 'disableObject') {
            const object = this.dynamicObjects.find((o) => o.id === action.objectId);
            if (!object) continue;
            object.enabled = action.type === 'enableObject';
            this._push('objectEnabledChanged', { objectId: object.id, enabled: object.enabled, triggerId: trigger.id });
          }
        }
      }
    } finally { this._draftEventDepth--; }
  }

  _triggerAttack(entity, key) {
    if (!(entity.attackAnimTimer > 0)) entity.attackAnimStart = this.time;
    entity.attackAnimTimer = ACTION_TIMERS[key].attack;
  }

  _triggerDefend(entity, key) {
    if (!(entity.defendAnimTimer > 0)) entity.defendAnimStart = this.time;
    entity.defendAnimTimer = ACTION_TIMERS[key].defend;
  }

  drainEvents() {
    return this.events.splice(0, this.events.length);
  }

  _aliveSpires() {
    return this.spires.filter((s) => s.alive);
  }

  _spawnInitialPatrols() {
    const plan = this.world.enemyPlan;
    if (plan) {
      for (const g of plan.garrisons || []) {
        const p = this._openPointNear(g.x, g.y, ENEMY_DEFS[g.type]?.radius || 16, 70);
        this.spawnEnemy(g.type, p.x, p.y, { alerted: Boolean(g.alerted), homeX: p.x, homeY: p.y });
      }
      for (const patrol of plan.patrols || []) {
        if (!patrol.route?.length) continue;
        const start = this._openPointNear(patrol.route[0].x, patrol.route[0].y, ENEMY_DEFS[patrol.type]?.radius || 16, 60);
        this.spawnEnemy(patrol.type, start.x, start.y, { alerted: false, homeX: start.x, homeY: start.y, patrol: patrol.route });
      }
      return;
    }
    // Compatibility fallback for callers constructing a world without an enemy plan.
    for (let i = 0; i < this.spires.length; i++) {
      const s = this.spires[i];
      for (let j = 0; j < 3; j++) {
        const a = j * (TAU / 3) + i * 0.93;
        const r = 142 + this.rand() * 26;
        const p = this._openPointNear(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 16, 60);
        this.spawnEnemy('skitter', p.x, p.y, { alerted: false, homeX: p.x, homeY: p.y });
      }
      const a = 1.3 + i * 1.47;
      const p = this._openPointNear(s.x + Math.cos(a) * 235, s.y + Math.sin(a) * 235, 18, 80);
      this.spawnEnemy('spitter', p.x, p.y, { alerted: false, homeX: p.x, homeY: p.y });
      if ((this.mission.id === 'recovery' || this.mission.id === 'uplink') && i === 1) {
        const q = this._openPointNear(s.x - 190, s.y + 170, 26, 80);
        this.spawnEnemy('burrower', q.x, q.y, { alerted: false, homeX: q.x, homeY: q.y });
      }
    }
  }

  _isSoftObjective(s) {
    return s.kind === 'cache' || s.kind === 'uplink';
  }

  _blocked(x, y, radius) {
    if (x < this.worldMargin + radius || y < this.worldMargin + radius || x > this.worldWidth - this.worldMargin - radius || y > this.worldHeight - this.worldMargin - radius) return true;
    for (const r of this._rockGrid.query(x, y, radius + this._rockMaxRadius, this._rockScratch)) if (dist(x, y, r.x, r.y) < radius + r.r) return true;
    for (const s of this.structures) {
      const nx = clamp(x, s.x, s.x + s.w), ny = clamp(y, s.y, s.y + s.h);
      if (Math.hypot(x - nx, y - ny) < radius) return true;
    }
    for (const s of this.spires) if (s.alive && !this._isSoftObjective(s) && dist(x, y, s.x, s.y) < radius + s.radius) return true;
    return false;
  }

  _terrainSpeedMultAt(x, y) {
    let mult = 1, onBridge = false;
    for (const z of this.terrain) {
      if (x < z.x || y < z.y || x > z.x + z.w || y > z.y + z.h) continue;
      if (z.kind === 'bridge') onBridge = true;
      else mult *= z.speedMult ?? 1;
    }
    return onBridge ? 1 : mult;
  }

  _elevationAt(x, y) {
    return this.elevationZones.some((zone) => x >= zone.x && y >= zone.y && x <= zone.x + zone.w && y <= zone.y + zone.h) ? 1 : 0;
  }

  _inCliffGate(x, y) {
    return this.cliffGates.some((gate) => x >= gate.x && y >= gate.y && x <= gate.x + gate.w && y <= gate.y + gate.h);
  }

  _cliffCrossingAllowed(x0, y0, x1, y1) {
    if (this._elevationAt(x0, y0) === this._elevationAt(x1, y1)) return true;
    return this._inCliffGate(x0, y0) || this._inCliffGate(x1, y1) || this._inCliffGate((x0 + x1) / 2, (y0 + y1) / 2);
  }

  _nearestCliffGate(x, y) {
    let best = null, dist = Infinity;
    for (const gate of this.cliffGates) {
      const cx = gate.x + gate.w / 2, cy = gate.y + gate.h / 2;
      const d = Math.hypot(x - cx, y - cy);
      if (d < dist) { dist = d; best = { x: cx, y: cy }; }
    }
    return best;
  }

  _openPointNear(x, y, radius = 16, spread = 90) {
    x = clamp(x, this.worldMargin + radius, this.worldWidth - this.worldMargin - radius);
    y = clamp(y, this.worldMargin + radius, this.worldHeight - this.worldMargin - radius);
    if (!this._blocked(x, y, radius)) return { x, y };
    for (let i = 0; i < 30; i++) {
      const a = this.rand() * TAU;
      const r = spread * (0.3 + this.rand() * 0.7);
      const nx = clamp(x + Math.cos(a) * r, this.worldMargin + radius, this.worldWidth - this.worldMargin - radius);
      const ny = clamp(y + Math.sin(a) * r, this.worldMargin + radius, this.worldHeight - this.worldMargin - radius);
      if (!this._blocked(nx, ny, radius)) return { x: nx, y: ny };
    }
    return { x, y };
  }

  _tryMove(entity, dx, dy, radius) {
    const ox = entity.x, oy = entity.y;
    const nx = clamp(ox + dx, this.worldMargin + radius, this.worldWidth - this.worldMargin - radius);
    const ny = clamp(oy + dy, this.worldMargin + radius, this.worldHeight - this.worldMargin - radius);
    if (!this._blocked(nx, ny, radius) && this._cliffCrossingAllowed(ox, oy, nx, ny)) { entity.x = nx; entity.y = ny; return true; }
    if (!this._blocked(nx, oy, radius) && this._cliffCrossingAllowed(ox, oy, nx, oy)) { entity.x = nx; return true; }
    if (!this._blocked(ox, ny, radius) && this._cliffCrossingAllowed(ox, oy, ox, ny)) { entity.y = ny; return true; }
    return false;
  }

  spawnEnemy(type, x, y, { alerted = false, homeX = x, homeY = y, patrol = null } = {}) {
    if (this.enemies.length >= ENEMY_CAP) return null;
    const def = ENEMY_DEFS[type];
    if (!def) throw new Error(`Unknown enemy type: ${type}`);
    const hp = Math.round(def.hp * this.difficulty.hpMult * (this.hasModifier('ironhide') ? 1.25 : 1));
    const e = {
      id: `e${this.nextId++}`, kind: 'enemy', type, def,
      x, y, homeX, homeY, radius: def.radius, hp, maxHp: hp,
      alive: true, angle: this.rand() * TAU, alerted, hitFlash: 0,
      patrol: Array.isArray(patrol) && patrol.length > 1 ? patrol.map((p) => ({ x: p.x, y: p.y })) : null,
      patrolIndex: 0,
      attackTimer: 0.35 + this.rand() * def.attackCooldown,
      wanderPhase: this.rand() * TAU,
      chargeState: null, chargeTimer: 0, chargeCooldown: 0.8 + this.rand() * 1.8,
      chargeDir: { x: 1, y: 0 }, chargeHit: false,
      moving: false,
      attackAnimTimer: 0, attackAnimStart: 0, defendAnimTimer: 0, defendAnimStart: 0,
      hitAnimTimer: 0, hitAnimStart: 0,
      targetable: !def.burrower,
      burrowState: def.burrower ? 'burrowed' : null,
      burrowTimer: def.burrower ? 2.4 + this.rand() * 1.4 : 0,
      telegraphX: x, telegraphY: y,
    };
    this.enemies.push(e);
    return e;
  }

  _alertNear(x, y, radius) {
    let count = 0;
    for (const e of this.enemies) {
      if (!e.alive || e.alerted) continue;
      if (dist(e.x, e.y, x, y) <= radius) { e.alerted = true; count++; }
    }
    if (count) this._push('enemyAlerted', { count });
    return count;
  }

  setMove(x, y) {
    const len = Math.hypot(x, y);
    this.moveInput = len > 0.001 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  setAim(x, y) {
    this.aim.x = x;
    this.aim.y = y;
  }

  setFiring(firing) {
    const next = Boolean(firing);
    if (!next) this.player.semiLatch = false;
    this.firing = next;
  }

  _storeWeaponAmmo() {
    const p = this.player;
    p.arsenal[p.weapon] = { ammo: p.ammo, reserve: p.reserve };
  }

  switchWeapon(id) {
    const p = this.player;
    if (this.status !== 'playing' || !WEAPON_DEFS[id] || !this.weaponOrder.includes(id) || p.weapon === id) return false;
    this._storeWeaponAmmo();
    p.weapon = id;
    p.ammo = p.arsenal[id].ammo;
    p.reserve = p.arsenal[id].reserve;
    p.reloadTimer = 0;
    p.fireCooldown = Math.max(p.fireCooldown, 0.18);
    p.semiLatch = false;
    this._push('weaponSwitched', { weapon: id });
    return true;
  }

  cycleWeapon(direction = 1) {
    const p = this.player;
    const index = this.weaponOrder.indexOf(p.weapon);
    const next = this.weaponOrder[(index + direction + this.weaponOrder.length) % this.weaponOrder.length];
    return this.switchWeapon(next);
  }

  startReload() {
    const p = this.player;
    const def = WEAPON_DEFS[p.weapon];
    if (this.status !== 'playing' || p.reloadTimer > 0 || p.ammo >= def.magSize || p.reserve <= 0) return false;
    p.reloadTimer = def.reloadTime * (p.reloadMult || 1);
    this._push('reloadStarted');
    return true;
  }

  dash(dx, dy) {
    const p = this.player;
    if (this.status !== 'playing' || p.dashCooldown > 0 || p.dashTimer > 0) return false;
    let len = Math.hypot(dx, dy);
    if (len < 0.001) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); len = 1; }
    p.dashDir = { x: dx / len, y: dy / len };
    p.dashTimer = PLAYER_DEF.dashTime;
    p.dashCooldown = PLAYER_DEF.dashCooldown * (p.dashCooldownMult || 1);
    p.invuln = Math.max(p.invuln, PLAYER_DEF.dashTime + 0.08);
    this._triggerDefend(p, 'player');
    this._push('dash', { x: p.x, y: p.y });
    return true;
  }

  useStim() {
    const p = this.player;
    if (this.status !== 'playing' || p.stims <= 0 || p.hp >= p.maxHp) return false;
    p.hp = Math.min(p.maxHp, p.hp + PLAYER_DEF.stimHeal);
    p.stims--;
    this._push('stimUsed', { hp: p.hp, x: p.x, y: p.y });
    return true;
  }

  throwGrenade(targetX, targetY) {
    const p = this.player;
    if (this.status !== 'playing' || p.grenades <= 0) return false;
    let dx = targetX - p.x, dy = targetY - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.001) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); }
    else { dx /= d; dy /= d; }
    const range = Math.min(d || 160, PLAYER_DEF.grenadeRange);
    const target = { x: p.x + dx * range, y: p.y + dy * range };
    this.grenades.push({
      id: `g${this.nextId++}`, startX: p.x, startY: p.y,
      targetX: target.x, targetY: target.y, x: p.x, y: p.y,
      t: 0, flight: Math.max(0.2, Math.min(0.56, range / 680)), fuse: PLAYER_DEF.grenadeFuse,
    });
    p.grenades--;
    this.stats.grenadesThrown++;
    this._push('grenadeThrown');
    return true;
  }

  getRemainingSpires() {
    return this.spires.filter((s) => s.alive);
  }

  inputArrow(dir) {
    if (this.status !== 'playing' || this.targeting) return { ok: false, reason: 'busy' };
    if (!['up', 'right', 'down', 'left'].includes(dir)) return { ok: false, reason: 'bad-direction' };
    this.inputBuffer.push(dir);
    if (this.inputBuffer.length > 4) this.inputBuffer.shift();
    for (const strat of STRATAGEMS) {
      if (strat.id !== 'extraction' && !this.stratagemLoadout.includes(strat.id)) continue;
      if (this.inputBuffer.length < strat.code.length) continue;
      if (!strat.code.every((v, i) => this.inputBuffer[this.inputBuffer.length - strat.code.length + i] === v)) continue;
      this.inputBuffer = [];
      return this._activateStratagem(strat);
    }
    return { ok: false, pending: true };
  }

  _activateStratagem(strat) {
    const cd = this.stratagemCd[strat.id] ?? 0;
    if (cd > 0) {
      this._push('stratagemDenied', { id: strat.id, reason: 'cooldown', remaining: cd });
      return { ok: false, id: strat.id, reason: 'cooldown' };
    }
    if (strat.id === 'orbital') {
      this.targeting = { type: 'orbital' };
      this.firing = false;
      this._push('orbitalArmed');
      return { ok: true, id: 'orbital', armed: true };
    }
    if (strat.id === 'resupply') {
      this.stratagemCd.resupply = strat.cooldown * (this.hasModifier('jammer') ? 1.35 : 1) * (this.player.resupplyCooldownMult || 1);
      this.pendingResupply = { timer: RESUPPLY_DELAY, x: this.player.x, y: this.player.y };
      this._push('resupplyCalled', { x: this.player.x, y: this.player.y });
      return { ok: true, id: 'resupply' };
    }
    if (strat.id === 'sentinel') {
      this.stratagemCd.sentinel = strat.cooldown * (this.hasModifier('jammer') ? 1.35 : 1) * (this.player.orbitalCooldownMult || 1);
      const p = this.player;
      const q = this._openPointNear(p.x + Math.cos(p.angle) * 42, p.y + Math.sin(p.angle) * 42, TURRET_DEF.radius, 120);
      const turret = {
        id: `t${this.nextId++}`, x: q.x, y: q.y, radius: TURRET_DEF.radius,
        age: 0, life: TURRET_DEF.lifetime, fireCd: 0.35, angle: p.angle,
        muzzle: 0, ammo: TURRET_DEF.ammo, targetId: null, source: 'sentinel',
        attackAnimTimer: 0, attackAnimStart: 0,
      };
      this.turrets.push(turret);
      this._push('turretDeployed', { id: turret.id, x: turret.x, y: turret.y });
      return { ok: true, id: 'sentinel' };
    }
    if (strat.id === 'extraction') {
      if (!this.extraction.available) {
        this._push('stratagemDenied', { id: 'extraction', reason: 'objectives' });
        return { ok: false, id: 'extraction', reason: 'objectives' };
      }
      if (this.extraction.called) {
        this._push('stratagemDenied', { id: 'extraction', reason: 'already-called' });
        return { ok: false, id: 'extraction', reason: 'already-called' };
      }
      this.extraction.called = true;
      this.extraction.timer = EXTRACTION_TIME;
      this.waveTimer = Math.min(this.waveTimer, 1.2);
      for (const e of this.enemies) if (e.alive) e.alerted = true;
      this._push('extractionCalled', { x: this.lz.x, y: this.lz.y, timer: EXTRACTION_TIME });
      return { ok: true, id: 'extraction' };
    }
    return { ok: false, reason: 'unknown' };
  }

  cancelTargeting() {
    if (this.targeting) {
      this.targeting = null;
      this._push('targetingCancelled');
      return true;
    }
    return false;
  }

  callOrbital(x, y) {
    if (this.status !== 'playing' || this.targeting?.type !== 'orbital') return false;
    if (this.stratagemCd.orbital > 0) return false;
    const tx = clamp(x, this.worldMargin, this.worldWidth - this.worldMargin);
    const ty = clamp(y, this.worldMargin, this.worldHeight - this.worldMargin);
    this.targeting = null;
    this.stratagemCd.orbital = STRATAGEMS.find((s) => s.id === 'orbital').cooldown * (this.hasModifier('jammer') ? 1.35 : 1) * (this.player.orbitalCooldownMult || 1);
    this.strikes.push({ x: tx, y: ty, timer: ORBITAL_DELAY, radius: ORBITAL_RADIUS });
    this.stats.orbitalsCalled++;
    this._push('orbitalCalled', { x: tx, y: ty });
    return true;
  }

  _firePlayer() {
    const p = this.player;
    const def = WEAPON_DEFS[p.weapon];
    const pellets = def.pellets || 1;
    const spread = def.spread * (p.spreadMult || 1);
    const testerMult = this.testerMode ? 3 : 1;
    const mx = p.x + Math.cos(p.angle) * 24, my = p.y + Math.sin(p.angle) * 24;
    for (let i = 0; i < pellets; i++) {
      const a = p.angle + (this.rand() - 0.5) * 2 * spread;
      this.projectiles.push({
        x: mx, y: my, px: mx, py: my,
        vx: Math.cos(a) * def.bulletSpeed, vy: Math.sin(a) * def.bulletSpeed,
        life: def.bulletLife, damage: def.damage * (p.damageMult || 1) * testerMult, radius: def.bulletRadius,
        source: p.weapon, gore: def.gore, knockback: def.knockback,
        burnDamage: (def.burnDamage || 0) * testerMult, burnDuration: def.burnDuration || 0,
        pierce: def.pierce || 0, hitIds: def.pierce ? new Set() : null,
        splashDamage: (def.splashDamage || 0) * testerMult, splashRadius: def.splashRadius || 0,
        chainTargets: def.chainTargets || 0, chainRadius: def.chainRadius || 0, chainFalloff: def.chainFalloff || 1,
        frostDuration: def.frostDuration || 0, frostFactor: def.frostFactor || 1,
        gravityPull: def.gravityPull || 0, gravityRadius: def.gravityRadius || 0,
      });
    }
    if (this.testerMode) { p.ammo = def.magSize; p.reserve = def.reserveMax; } else p.ammo--;
    this._storeWeaponAmmo();
    p.fireCooldown = def.fireDelay;
    p.muzzle = def.muzzle;
    this._triggerAttack(p, 'player');
    this.stats.shotsFired += pellets;
    this.shake = Math.max(this.shake, def.shake * (p.shakeMult || 1));
    if (p.weapon === 'arcloom') this.vfx.push({ kind: 'upgradeSlash', x: mx, y: my, age: 0, duration: 0.44, angle: p.angle, scale: 1.15 });
    if (p.weapon === 'railspike') this.vfx.push({ kind: 'upgradeSpark', x: mx, y: my, age: 0, duration: 0.58, scale: 1.35 });
    if (p.weapon === 'rimecaster') this.vfx.push({ kind: 'upgradeSmoke', x: mx, y: my, age: 0, duration: 0.7, scale: 0.55 });
    this._alertNear(p.x, p.y, 560);
    this._push('shot', { x: mx, y: my, angle: p.angle, weapon: p.weapon, pellets });
  }

  _updatePlayer(dt) {
    const p = this.player;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.muzzle = Math.max(0, p.muzzle - dt);
    p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
    p.defendAnimTimer = Math.max(0, p.defendAnimTimer - dt);
    p.hitAnimTimer = Math.max(0, p.hitAnimTimer - dt);
    const aimAngle = Math.atan2(this.aim.y - p.y, this.aim.x - p.x);
    if (Number.isFinite(aimAngle)) p.angle = aimAngle;
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloadTimer = 0;
        const need = WEAPON_DEFS[p.weapon].magSize - p.ammo;
        const take = Math.min(need, p.reserve);
        p.ammo += take;
        p.reserve -= take;
        this._storeWeaponAmmo();
        this._push('reloaded');
      }
    }
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      this._tryMove(p, p.dashDir.x * PLAYER_DEF.dashSpeed * dt, p.dashDir.y * PLAYER_DEF.dashSpeed * dt, p.radius);
      p.moving = true;
      if (p.dashTimer <= 0) p.dashTimer = 0;
    } else {
      const ix = this.moveInput.x, iy = this.moveInput.y;
      p.moving = Math.abs(ix) + Math.abs(iy) > 0.01;
      if (p.moving) {
        const speed = PLAYER_DEF.speed * (p.speedMult || 1) * this._terrainSpeedMultAt(p.x, p.y);
        this._tryMove(p, ix * speed * dt, iy * speed * dt, p.radius);
        p.walkPhase += dt * 12;
      }
    }
    if (this.firing && p.fireCooldown <= 0 && p.reloadTimer <= 0 && p.dashTimer <= 0) {
      const semiWaiting = WEAPON_DEFS[p.weapon].semi && p.semiLatch;
      if (semiWaiting) { /* wait for trigger release */ }
      else if (p.ammo > 0) {
        this._firePlayer();
        if (WEAPON_DEFS[p.weapon].semi) p.semiLatch = true;
      }
      else if (p.reserve > 0) this.startReload();
      else if (!this._dryFireWarned || this.time - this._dryFireWarned > 0.35) {
        this._dryFireWarned = this.time;
        this._push('dryFire');
      }
    }
  }

  _updateCooldowns(dt) {
    if (this.testerMode) { for (const id of Object.keys(this.stratagemCd)) this.stratagemCd[id] = 0; return; }
    for (const id of Object.keys(this.stratagemCd)) this.stratagemCd[id] = Math.max(0, this.stratagemCd[id] - dt);
  }

  _rebuildEnemyGrid() {
    this._enemyGrid.clear();
    let maxRadius = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      this._enemyGrid.insert(e.x, e.y, e);
      if (e.radius > maxRadius) maxRadius = e.radius;
    }
    this._enemyMaxRadius = maxRadius;
  }

  _rebuildRockGrid() {
    this._rockGrid = new SpatialHash(128);
    this._rockMaxRadius = 0;
    for (const r of this.rocks) {
      this._rockGrid.insert(r.x, r.y, r);
      if (r.r > this._rockMaxRadius) this._rockMaxRadius = r.r;
    }
  }

  _updateTurrets(dt) {
    if (!this.turrets.length) return;
    const keep = [];
    for (const t of this.turrets) {
      t.age += dt;
      t.life -= dt;
      t.fireCd -= dt;
      t.muzzle = Math.max(0, t.muzzle - dt);
      t.attackAnimTimer = Math.max(0, t.attackAnimTimer - dt);
      if (t.life <= 0 || t.ammo <= 0) {
        this._push('turretExpired', { id: t.id, x: t.x, y: t.y });
        continue;
      }
      let target = null, best = TURRET_DEF.range;
      for (const e of this.enemies) {
        if (!e.alive || e.targetable === false) continue;
        const d = dist(t.x, t.y, e.x, e.y);
        if (d <= TURRET_DEF.range && d < best) { target = e; best = d; }
      }
      if (target) {
        t.targetId = target.id;
        t.angle = Math.atan2(target.y - t.y, target.x - t.x);
        if (t.fireCd <= 0 && t.ammo > 0) {
          const a = t.angle + (this.rand() - 0.5) * 0.035;
          const mx = t.x + Math.cos(a) * 30, my = t.y + Math.sin(a) * 30;
          this.projectiles.push({
            x: mx, y: my, px: mx, py: my,
            vx: Math.cos(a) * TURRET_DEF.bulletSpeed, vy: Math.sin(a) * TURRET_DEF.bulletSpeed,
            life: TURRET_DEF.bulletLife, damage: TURRET_DEF.damage, radius: 4,
            source: 'sentinel', gore: 1, fromTurret: true,
          });
          t.ammo--;
          t.fireCd = TURRET_DEF.fireDelay;
          t.muzzle = 0.055;
          t.attackAnimStart = this.time;
          t.attackAnimTimer = 0.27;
          this._push('turretShot', { x: mx, y: my, angle: a });
        }
      } else {
        t.targetId = null;
        if (t.fireCd < 0) t.fireCd = 0;
      }
      keep.push(t);
    }
    this.turrets = keep;
  }

  _updateProjectiles(dt) {
    const current = this.projectiles;
    const keep = this._projectileNext;
    keep.length = 0;
    for (const b of current) {
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > this.worldWidth || b.y > this.worldHeight) continue;
      let hit = false;
      if (!this._cliffCrossingAllowed(b.px, b.py, b.x, b.y)) {
        this._sparks(b.x, b.y, '#ffd27a', 5, 150);
        if (b.splashDamage) this._weaponSplash(b);
        hit = true;
      }
      if (hit) continue;
      const travel = Math.hypot(b.x - b.px, b.y - b.py);
      const midX = (b.x + b.px) / 2, midY = (b.y + b.py) / 2;
      if (b.gravityPull > 0) this._applyGravityPull(b, dt);
      for (const rock of this._rockGrid.query(midX, midY, travel / 2 + b.radius + this._rockMaxRadius, this._rockProjectileScratch)) {
        if (segmentDistance(b.px, b.py, b.x, b.y, rock.x, rock.y) < rock.r + b.radius) {
          this._sparks(b.x, b.y, '#ffd27a', 5, 150);
          if (b.splashDamage) this._weaponSplash(b);
          hit = true; break;
        }
      }
      if (!hit) {
        for (const s of this.structures) {
          const nx = clamp(b.x, s.x, s.x + s.w), ny = clamp(b.y, s.y, s.y + s.h);
          if (Math.hypot(b.x - nx, b.y - ny) < b.radius) {
            this._sparks(b.x, b.y, '#ffd27a', 5, 150);
            if (b.splashDamage) this._weaponSplash(b);
            hit = true; break;
          }
        }
      }
      if (hit) continue;
      for (const poi of this.pois) {
        if (poi.kind !== 'clutch' || poi.done) continue;
        if (segmentDistance(b.px, b.py, b.x, b.y, poi.x, poi.y) < poi.radius + b.radius) {
          this._damagePoi(poi, b.damage, b.source || 'rifle');
          this._sparks(b.x, b.y, '#b8ff59', 6, 160);
          if (b.splashDamage) this._weaponSplash(b);
          hit = true; break;
        }
      }
      if (hit) continue;
      for (const s of this.spires) {
        if (!s.alive || this._isSoftObjective(s)) continue;
        if (segmentDistance(b.px, b.py, b.x, b.y, s.x, s.y) < s.radius + b.radius) {
          if (!b.fromTurret) this.stats.shotsHit++;
          this._damageSpire(s, b.damage, b.source || 'rifle');
          this._sparks(b.x, b.y, '#b8ff59', 6, 170);
          if (b.splashDamage) this._weaponSplash(b);
          hit = true; break;
        }
      }
      if (hit) continue;
      for (const obj of this.dynamicObjects) {
        if (!obj.alive || obj.enabled === false) continue;
        if (segmentDistance(b.px, b.py, b.x, b.y, obj.x, obj.y) < obj.radius + b.radius) {
          if (!b.fromTurret) this.stats.shotsHit++;
          this._damageDynamicObject(obj, b.damage, b.source || 'rifle');
          this._sparks(b.x, b.y, '#ffcf86', 7, 170);
          if (b.splashDamage) this._weaponSplash(b);
          hit = true; break;
        }
      }
      if (hit) continue;
      let target = null, best = Infinity;
      const candidates = this._enemyGrid.query(midX, midY, travel / 2 + b.radius + this._enemyMaxRadius, this._enemyQuery);
      for (const e of candidates) {
        if (!e.alive || e.targetable === false) continue;
        if (b.hitIds?.has(e.id)) continue;
        const d = segmentDistance(b.px, b.py, b.x, b.y, e.x, e.y);
        if (d < e.radius + b.radius && d < best) { target = e; best = d; }
      }
      if (target) {
        if (!b.fromTurret) this.stats.shotsHit++;
        this._damageEnemy(target, b.damage, b.source || 'rifle');
        if (b.burnDamage && target.alive) this._igniteEnemy(target, b.burnDamage, b.burnDuration);
        if (b.frostDuration > 0 && target.alive) this._applyFrost(target, b.frostDuration, b.frostFactor);
        if (b.knockback && target.alive) {
          const len = Math.hypot(b.vx, b.vy) || 1;
          this._tryMove(target, (b.vx / len) * b.knockback * 0.04, (b.vy / len) * b.knockback * 0.04, target.radius);
        }
        this._sparks(b.x, b.y, target.type === 'brute' ? '#ffbd70' : '#b8ff59', target.type === 'brute' ? 8 : 5, 170);
        this._sparks(b.x, b.y, '#ff4938', target.type === 'brute' ? 5 : 4, 190);
        if (b.chainTargets > 0) this._chainLightning(target, b);
        if (!b.fromTurret && this.vfx.length < 120) this.vfx.push({ kind: 'upgradeSpark', x: b.x, y: b.y, age: 0, duration: 0.75, scale: b.source === 'railspike' ? 1.5 : 0.85 });
        if (b.splashDamage) this._weaponSplash(b, target);
        if (b.pierce > 0) {
          b.pierce--;
          b.hitIds?.add(target.id);
          keep.push(b);
        }
        continue;
      }
      keep.push(b);
    }
    this.projectiles = keep;
    this._projectileNext = current;
  }

  _chainLightning(primary, projectile) {
    const hit = new Set(projectile.hitIds || []);
    hit.add(primary.id);
    const candidates = this._enemyGrid.query(primary.x, primary.y, projectile.chainRadius, []);
    let origin = primary;
    for (let jump = 0; jump < projectile.chainTargets; jump++) {
      let best = null, bestD = Infinity;
      for (const e of candidates) {
        if (!e.alive || e.targetable === false || hit.has(e.id)) continue;
        const d = dist(origin.x, origin.y, e.x, e.y);
        if (d <= projectile.chainRadius && d < bestD) { best = e; bestD = d; }
      }
      if (!best) break;
      hit.add(best.id);
      const damage = Math.max(1, Math.round(projectile.damage * Math.pow(projectile.chainFalloff || 0.68, jump + 1)));
      this._damageEnemy(best, damage, projectile.source || 'arcloom');
      this._sparks(best.x, best.y, '#91f3ff', 5 + jump, 220);
      this.vfx.push({ kind: 'upgradeSlash', x: best.x, y: best.y, age: 0, duration: 0.4, angle: Math.atan2(best.y - origin.y, best.x - origin.x), scale: 1.05 - jump * 0.12 });
      origin = best;
    }
  }

  _damageDynamicObject(obj, amount, source = 'rifle') {
    if (!obj.alive || obj.state === 'destroyed' || obj.enabled === false) return;
    obj.hp = Math.max(0, obj.hp - amount);
    obj.hitFlash = 0.14;
    if (obj.hp <= obj.maxHp * 0.5 && obj.state === 'intact') obj.state = 'damaged';
    if (obj.hp > 0) return;
    obj.alive = false; obj.state = 'destroyed'; obj.destroyedAt = this.time;
    this.vfx.push({ kind: 'upgradeSpark', x: obj.x, y: obj.y, age: 0, duration: 0.75, scale: 1.25 });
    this.vfx.push({ kind: obj.kind === 'burning-brazier' ? 'grenadeExplosion' : 'upgradeSmoke', x: obj.x, y: obj.y, age: 0, duration: obj.kind === 'burning-brazier' ? 0.5 : 1.6, scale: obj.kind === 'burning-brazier' ? 0.85 : 1.1 });
    this._push('objectDestroyed', { objectId: obj.id, kind: obj.kind, x: obj.x, y: obj.y, source });
  }

  _updateDraft(dt) {
    if (!this.draft) return;
    for (const obj of this.dynamicObjects) obj.hitFlash = Math.max(0, obj.hitFlash - dt);
    for (const zone of this.draftZones) {
      if (zone.kind !== 'escort' || !Array.isArray(zone.path) || zone.path.length < 2) continue;
      const inside = dist(this.player.x, this.player.y, zone.x, zone.y) <= zone.radius + this.player.radius;
      if (!inside || zone._escortDone) continue;
      let remaining = (zone.speed || 100) * dt, index = zone._pathIndex || 1;
      while (remaining > 0 && index < zone.path.length) {
        const target = zone.path[index], dx = target.x - zone.x, dy = target.y - zone.y, d = Math.hypot(dx, dy);
        if (d <= remaining) { zone.x = target.x; zone.y = target.y; remaining -= d; index++; }
        else { zone.x += dx / d * remaining; zone.y += dy / d * remaining; remaining = 0; }
      }
      zone._pathIndex = index;
      if (index >= zone.path.length) zone._escortDone = true;
    }
    for (const [index, step] of (this.draft.waves?.sequence || []).entries()) {
      if (this._draftSequenceFired.has(index) || this.time < step.at) continue;
      this._draftSequenceFired.add(index);
      const added = this._spawnDraftGroup(step.count, step.types, this.player.x, this.player.y, 520);
      this._push('draftWave', { index, count: added });
    }
    for (const objective of this.draftObjectives) {
      if (objective.done) continue;
      let progress = objective.progress || 0;
      if (objective.type === 'destroy' && objective.target === 'spire') progress = this.stats.spiresDestroyed;
      else if (objective.type === 'destroy' && objective.target === 'object') progress = this.dynamicObjects.filter((o) => o.state === 'destroyed').length;
      else if (objective.type === 'reach' && objective.target === 'extraction') progress = this.extraction.dropshipArrived ? 1 : 0;
      else if (objective.type === 'collect' && objective.target === 'samples') progress = this.stats.samples;
      else if (objective.type === 'survive') progress = Math.min(objective.count, progress + dt);
      else if (objective.type === 'hold') {
        const zone = this.draftZones.find((z) => z.id === objective.target);
        const inside = zone && dist(this.player.x, this.player.y, zone.x, zone.y) <= zone.radius + this.player.radius;
        progress = inside ? Math.min(objective.count, progress + dt) : Math.max(0, progress - dt * 0.35);
      } else if (objective.type === 'escort') {
        const zone = this.draftZones.find((z) => z.id === objective.target);
        const inside = zone && dist(this.player.x, this.player.y, zone.x, zone.y) <= zone.radius + this.player.radius;
        progress = inside ? Math.min(objective.count, progress + dt) : progress;
      }
      objective.progress = Math.min(progress, objective.count);
      if (progress >= objective.count) {
        objective.done = true;
        this._push('objectiveComplete', { objectiveId: objective.id });
      }
    }
    this._completeObjectiveCheck();
  }

  _spawnDraftGroup(count, types, originX, originY, radius = 180) {
    let added = 0;
    const list = Array.isArray(types) && types.length ? types : ['skitter'];
    for (let k = 0; k < count; k++) {
      const type = list[k % list.length];
      if (!ENEMY_DEFS[type]) continue;
      const a = this.rand() * TAU, r = radius * (0.55 + this.rand() * 0.45) + 80;
      const pt = this._openPointNear(originX + Math.cos(a) * r, originY + Math.sin(a) * r, 22 + (ENEMY_DEFS[type].radius || 12), 90);
      if (this.spawnEnemy(type, pt.x, pt.y, { alerted: true })) added++;
    }
    return added;
  }

  _igniteEnemy(e, dps, duration) {
    if (!e.alive) return;
    e.burnDps = Math.max(e.burnDps || 0, dps);
    e.burnDuration = Math.max(e.burnDuration || 0, duration);
    e.burnTimer = Math.max(e.burnTimer || 0, duration);
  }

  _applyFrost(e, duration, factor) {
    if (!e.alive) return;
    const wasFrozen = (e.frostTimer || 0) > 0;
    e.frostTimer = Math.max(e.frostTimer || 0, duration);
    e.frostFactor = Math.min(e.frostFactor ?? factor, factor);
    if (!wasFrozen) this.vfx.push({ kind: 'upgradeSmoke', x: e.x, y: e.y, age: 0, duration: 0.75, scale: 0.72 });
  }

  _applyGravityPull(projectile, dt) {
    if (!(projectile.gravityPull > 0) || !(projectile.gravityRadius > 0)) return 0;
    let movedCount = 0;
    const candidates = this._enemyGrid.query(projectile.x, projectile.y, projectile.gravityRadius + this._enemyMaxRadius, this._enemyQuery);
    for (const e of candidates) {
      if (!e.alive || e.targetable === false) continue;
      const dx = projectile.x - e.x, dy = projectile.y - e.y, d = Math.hypot(dx, dy);
      if (d <= 10 || d > projectile.gravityRadius + e.radius) continue;
      const pull = Math.min(d - 8, projectile.gravityPull * dt * (0.45 + 0.55 * (1 - d / projectile.gravityRadius)));
      if (this._tryMove(e, dx / d * pull, dy / d * pull, e.radius)) movedCount++;
    }
    return movedCount;
  }

  _weaponSplash(b, directTarget = null) {
    const radius = b.splashRadius;
    if (!radius || !b.splashDamage) return;
    const source = b.source || 'warden';
    for (const e of this.enemies) {
      if (!e.alive || e === directTarget) continue;
      if (dist(b.x, b.y, e.x, e.y) <= radius + e.radius) this._damageEnemy(e, b.splashDamage, source);
    }
    for (const s of this.spires) {
      if (!s.alive || this._isSoftObjective(s)) continue;
      if (dist(b.x, b.y, s.x, s.y) <= radius + s.radius) this._damageSpire(s, b.splashDamage, source);
    }
    for (const obj of this.dynamicObjects || []) {
      if (obj.alive && obj.enabled !== false && dist(b.x, b.y, obj.x, obj.y) <= radius + obj.radius) this._damageDynamicObject(obj, b.splashDamage, source);
    }
    for (const poi of this.pois) {
      if (poi.kind !== 'clutch' || poi.done) continue;
      if (dist(b.x, b.y, poi.x, poi.y) <= radius + poi.radius) this._damagePoi(poi, b.splashDamage, source);
    }
    this.vfx.push({ kind: 'grenadeExplosion', x: b.x, y: b.y, age: 0, duration: 0.45 });
    this.shake = Math.max(this.shake, 7);
    this._sparks(b.x, b.y, '#ffbd64', 14, 270);
  }

  _damageEnemy(e, amount, source = 'rifle') {
    if (!e.alive || e.targetable === false) return;
    e.hp -= amount;
    e.hitFlash = 0.12;
    if (e.hp > 0) {
      if (!(e.hitAnimTimer > 0)) e.hitAnimStart = this.time;
      e.hitAnimTimer = 0.2;
    }
    e.alerted = true;
    if (e.hp <= 0) this._killEnemy(e, source);
    else {
      if (e.type !== 'brute') this._triggerDefend(e, e.type);
      this._push('enemyHit', { x: e.x, y: e.y, enemyType: e.type, source });
    }
  }

  _shouldGib(e, source) {
    let chance = e.type === 'brute' ? 0.28 : e.type === 'spitter' ? 0.16 : 0.10;
    if (source === 'ripper' || source === 'shotgun') chance += e.type === 'brute' ? 0.25 : 0.58;
    else if (source === 'grinder') chance += e.type === 'brute' ? 0.12 : 0.26;
    else if (source === 'orbital' || source === 'grenade') chance = 1;
    if (this.perkDef.id === 'butcher') chance *= 1.35;
    return this.rand() < Math.min(1, chance);
  }

  _addBloodDecal(x, y, kind = 'blood', scale = 1) {
    if (this.decals.length >= 220) this.decals.shift();
    this.decals.push({
      id: `d${this.nextId++}`, kind, scale,
      x: x + (this.rand() - 0.5) * 22 * scale,
      y: y + (this.rand() - 0.5) * 22 * scale,
      angle: this.rand() * TAU,
    });
  }

  _killEnemy(e, source) {
    if (!e.alive) return;
    e.alive = false;
    const gibbed = this._shouldGib(e, source);
    e.gibbed = gibbed;
    this.stats.kills++;
    if (gibbed) this.stats.gibs++;
    this.stats.score += e.def.score;
    if (e.type === 'skitter') this.stats.skitterKills++;
    else if (e.type === 'spitter') this.stats.spitterKills++;
    else if (e.type === 'brute') this.stats.bruteKills++;
    const scale = e.type === 'brute' ? 1.65 : e.type === 'spitter' ? 1.1 : 0.8;
    this.vfx.push({ kind: 'ichor', x: e.x, y: e.y, age: 0, duration: 0.62, scale });
    this.vfx.push({ kind: 'blood', x: e.x, y: e.y, age: 0, duration: 0.46, scale: gibbed ? 1.15 : 0.8, angle: this.rand() * TAU });
    if (e.type === 'brute' || e.type === 'spitter') this.vfx.push({ kind: 'upgradeSmoke', x: e.x + (this.rand() - 0.5) * 12, y: e.y - 6, age: 0, duration: 1.6, scale: e.type === 'brute' ? 1.2 : 0.9 });
    if (gibbed) this.vfx.push({ kind: 'gore', x: e.x, y: e.y, age: 0, duration: 0.82, scale: e.type === 'brute' ? 1.55 : e.type === 'spitter' ? 1.15 : 1.0, angle: this.rand() * TAU });
    this._sparks(e.x, e.y, '#b8ff59', gibbed ? 15 : 9, 230);
    this._sparks(e.x, e.y, '#ff4938', gibbed ? 22 : 9, gibbed ? 320 : 240);
    this._addBloodDecal(e.x, e.y, 'blood', gibbed ? 1.45 : 0.9);
    if (gibbed) this._addBloodDecal(e.x + (this.rand() - 0.5) * 30, e.y + (this.rand() - 0.5) * 30, 'ichor', 1.05);
    if (gibbed) this.shake = Math.max(this.shake, e.type === 'brute' ? 11 : 6.5);
    if (!gibbed) {
      this.corpses.push({ type: e.type, x: e.x, y: e.y, angle: e.angle, age: 0, duration: 0.62, size: e.def.spriteSize });
      if (this.corpses.length > 32) this.corpses.shift();
    }
    if (this.rand() < e.def.dropChance * (this.perkDef.id === 'scavenger' ? 1.5 : 1)) this._dropSample(e.x, e.y);
    this._push('enemyKilled', { enemyType: e.type, x: e.x, y: e.y, source, gibbed });
  }

  _dropSample(x, y) {
    const p = this._openPointNear(x, y, 10, 45);
    this.pickups.push({ id: `p${this.nextId++}`, kind: 'sample', x: p.x, y: p.y, radius: 10, age: this.rand() * TAU });
  }

  _damageSpire(s, amount, source) {
    if (!s.alive || this._isSoftObjective(s)) return;
    s.hp -= amount;
    s.hitFlash = 0.14;
    this._alertNear(s.x, s.y, 560);
    if (s.hp <= 0) this._destroySpire(s, source);
  }

  _destroySpire(s, source) {
    if (!s.alive) return;
    s.alive = false;
    s.hp = 0;
    this.stats.spiresDestroyed++;
    this.stats.score += 25;
    const nest = s.kind === 'nest';
    if (nest) {
      this.vfx.push({ kind: 'ichor', x: s.x, y: s.y, age: 0, duration: 0.65, scale: 1.35 });
      this.vfx.push({ kind: 'gore', x: s.x, y: s.y, age: 0, duration: 0.7, scale: 0.85, angle: this.rand() * TAU });
      this._sparks(s.x, s.y, '#b8ff59', 14, 250);
      this._addBloodDecal(s.x, s.y, 'ichor', 1.2);
      this.shake = Math.max(this.shake, 7);
    } else {
      this.vfx.push({ kind: 'ichor', x: s.x, y: s.y, age: 0, duration: 0.8, scale: 2.1 });
      this.vfx.push({ kind: 'spireExplosion', x: s.x, y: s.y, age: 0, duration: 0.8 });
      this._sparks(s.x, s.y, '#b8ff59', 22, 360);
      this._addBloodDecal(s.x, s.y, 'ichor', 2.2);
      this._addBloodDecal(s.x + 34, s.y + 24, 'blood', 1.15);
      this.shake = Math.max(this.shake, 9);
    }
    this._dropSample(s.x, s.y);
    this._spawnDefenders(s);
    this._push('spireDestroyed', { id: s.id, name: s.name, objectiveKind: s.kind, remaining: this.getRemainingSpires().length, x: s.x, y: s.y, source });
    this._completeObjectiveCheck();
  }

  _spawnDefenders(s) {
    const kinds = s.kind === 'nest'
      ? ['skitter', 'shrieker', 'spitter']
      : ['skitter', 'skitter', 'skitter', 'skitter', 'brute'];
    const slots = Math.min(kinds.length, ENEMY_CAP - this.enemies.length);
    for (let i = 0; i < slots; i++) {
      const type = kinds[i];
      const a = i * 1.23 + 0.4;
      const p = this._openPointNear(s.x + Math.cos(a) * 96, s.y + Math.sin(a) * 96, ENEMY_DEFS[type].radius + 2, 70);
      this.spawnEnemy(type, p.x, p.y, { alerted: true, homeX: p.x, homeY: p.y });
    }
  }

  _collectCache(s) {
    if (!s.alive) return;
    s.alive = false;
    s.hp = 0;
    this.stats.spiresDestroyed++;
    this.stats.samples++;
    this.stats.score += 15;
    this.vfx.push({ kind: 'samplePickup', x: s.x, y: s.y, age: 0, duration: 0.7 });
    this._sparks(s.x, s.y, '#6ce9ff', 14, 220);
    this._push('cacheCollected', { id: s.id, name: s.name, remaining: this.getRemainingSpires().length, x: s.x, y: s.y });
    this._completeObjectiveCheck();
  }

  _completeObjectiveCheck() {
    if (this.draft) {
      const ready = this.draftObjectives.every((o) => o.done || (o.type === 'reach' && o.target === 'extraction'));
      if (ready && !this.extraction.available) {
        this.extraction.available = true;
        this._push('extractionAvailable');
      }
      return;
    }
    if (this.getRemainingSpires().length === 0 && !this.extraction.available) {
      this.extraction.available = true;
      this._push('extractionAvailable');
    }
  }

  _completeUplink(s) {
    if (!s.alive) return;
    s.alive = false;
    s.engaged = false;
    s.progress = 1;
    this.stats.spiresDestroyed++;
    this.stats.score += 30;
    this.vfx.push({ kind: 'samplePickup', x: s.x, y: s.y, age: 0, duration: 0.8 });
    this._sparks(s.x, s.y, '#6ce9ff', 20, 260);
    this.shake = Math.max(this.shake, 4.5);
    this._dropSample(s.x, s.y);
    this._push('uplinkActivated', { id: s.id, name: s.name, remaining: this.getRemainingSpires().length, x: s.x, y: s.y });
    this._completeObjectiveCheck();
  }

  _updateCaches() {
    if (this.mission.id !== 'recovery') return;
    const p = this.player;
    for (const s of this.spires) {
      if (s.alive && s.kind === 'cache' && dist(s.x, s.y, p.x, p.y) <= p.radius + s.radius + 9) this._collectCache(s);
    }
  }

  _updateUplinks(dt) {
    if (this.mission.id !== 'uplink') return;
    const p = this.player;
    for (const s of this.spires) {
      if (s.kind !== 'uplink' || !s.alive) continue;
      const inside = dist(s.x, s.y, p.x, p.y) <= s.radius + p.radius + 12;
      if (!inside) {
        s.engaged = false;
        s.progress = Math.max(0, (s.progress || 0) - dt * 0.035);
        continue;
      }
      s.engaged = true;
      if (this.time - s.lastAlert > 2.4) {
        this._alertNear(s.x, s.y, 600);
        s.lastAlert = this.time;
      }
      s.progress = Math.min(1, (s.progress || 0) + dt / s.holdTime);
      if (s.progress >= 1) this._completeUplink(s);
    }
  }

  _completePoi(poi) {
    if (!poi || poi.done) return;
    poi.done = true;
    poi.active = false;
    this.stats.poisFound++;
    if (poi.kind === 'survey') {
      this.stats.score += 25;
      this.vfx.push({ kind: 'samplePickup', x: poi.x, y: poi.y, age: 0, duration: 0.7 });
      this._sparks(poi.x, poi.y, '#6ce9ff', 14, 200);
    } else if (poi.kind === 'cache') {
      this.stats.score += 20;
      const p = this.player;
      p.stims = Math.min(PLAYER_DEF.maxStims, p.stims + 1);
      for (const id of this.weaponOrder) {
        const rec = p.arsenal[id];
        rec.reserve = Math.min(WEAPON_DEFS[id].reserveMax, rec.reserve + Math.ceil(WEAPON_DEFS[id].reserveMax * 0.2));
      }
      p.reserve = p.arsenal[p.weapon].reserve;
      this.vfx.push({ kind: 'resupplyFlash', x: poi.x, y: poi.y, age: 0, duration: 0.5 });
      this._sparks(poi.x, poi.y, '#b8ff59', 12, 190);
    } else if (poi.kind === 'clutch') {
      this.stats.score += 35;
      this.vfx.push({ kind: 'ichor', x: poi.x, y: poi.y, age: 0, duration: 0.7, scale: 1.2 });
      this._sparks(poi.x, poi.y, '#b8ff59', 18, 260);
      this.shake = Math.max(this.shake, 4);
      this._dropSample(poi.x - 18, poi.y);
      this._dropSample(poi.x + 18, poi.y);
      for (let i = 0; i < 2; i++) {
        const q = this._openPointNear(poi.x + (i ? 65 : -65), poi.y + 30, 16, 60);
        this.spawnEnemy('skitter', q.x, q.y, { alerted: true, homeX: q.x, homeY: q.y });
      }
    }
    this._push('poiFound', { id: poi.id, kind: poi.kind, name: poi.name, x: poi.x, y: poi.y });
  }

  _damagePoi(poi, amount, source = 'rifle') {
    if (!poi || poi.kind !== 'clutch' || poi.done) return;
    poi.hp -= amount;
    poi.hitFlash = 0.14;
    if (poi.hp <= 0) { poi.hp = 0; this._completePoi(poi); }
  }

  _updatePois(dt) {
    const p = this.player;
    for (const poi of this.pois) {
      poi.hitFlash = Math.max(0, poi.hitFlash - dt);
      if (poi.done) continue;
      if (poi.kind === 'survey') {
        const inside = dist(poi.x, poi.y, p.x, p.y) <= poi.radius + p.radius + 8;
        poi.active = inside;
        if (inside) {
          poi.progress = Math.min(1, (poi.progress || 0) + dt / poi.holdTime);
          if (poi.progress >= 1) this._completePoi(poi);
        } else {
          poi.progress = Math.max(0, (poi.progress || 0) - dt * 0.07);
        }
      } else if (poi.kind === 'cache') {
        if (dist(poi.x, poi.y, p.x, p.y) <= poi.radius + p.radius + 8) this._completePoi(poi);
      }
    }
  }

  _updateHazards(dt) {
    const p = this.player;
    for (const h of this.hazards) {
      const def = h.def;
      if (!def) continue;
      if (def.continuous) {
        h.active = true;
        h.warning = false;
      } else {
        const cycle = ((h.phase || 0) + this.time) % def.period;
        const activeStart = def.period - def.active;
        h.active = cycle >= activeStart;
        h.warning = cycle >= activeStart - def.warning && cycle < activeStart;
      }
      if (h.active && dist(h.x, h.y, p.x, p.y) <= h.radius + p.radius) {
        h.tick = (h.tick || 0) + dt;
        if (h.tick >= 0.4) {
          h.tick -= 0.4;
          this.damagePlayer(def.damagePerSecond * 0.4, h.x, h.y, 'hazard');
        }
      } else {
        h.tick = 0;
      }
    }
  }

  damagePlayer(amount, sourceX = this.player.x, sourceY = this.player.y, source = 'enemy') {
    const p = this.player;
    if (this.status !== 'playing' || p.invuln > 0 || amount <= 0) return false;
    if (this.testerMode) return false;
    amount = Math.max(1, Math.round(amount * (p.damageTakenMult || 1)));
    p.hp -= amount;
    p.invuln = Math.max(p.invuln, 0.1);
    p.hitFlash = 0.18;
    if (p.hp > 0) {
      if (!(p.hitAnimTimer > 0)) p.hitAnimStart = this.time;
      p.hitAnimTimer = 0.2;
    }
    this.stats.damageTaken += amount;
    this.shake = Math.max(this.shake, 5.2);
    this.vfx.push({ kind: 'blood', x: p.x, y: p.y, age: 0, duration: 0.42, scale: 0.82, angle: this.rand() * TAU });
    this._sparks(p.x, p.y, '#ff3b2f', 12, 230);
    this._addBloodDecal(p.x, p.y, 'blood', p.hp <= 0 ? 1.7 : 0.68);
    this._push('playerHurt', { amount, x: p.x, y: p.y, hp: p.hp, source });
    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      this.vfx.push({ kind: 'gore', x: p.x, y: p.y, age: 0, duration: 0.85, scale: 1.15, angle: this.rand() * TAU });
      this._addBloodDecal(p.x, p.y, 'blood', 2);
      this.finish(false, source);
    }
    return true;
  }

  _updateAcid(dt) {
    const keep = [];
    const p = this.player;
    for (const a of this.acidShots) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt;
      if (a.life <= 0 || a.x < 0 || a.y < 0 || a.x > this.worldWidth || a.y > this.worldHeight) continue;
      let blocked = false;
      if (!this._cliffCrossingAllowed(a.x - a.vx * dt, a.y - a.vy * dt, a.x, a.y)) blocked = true;
      for (const r of this.rocks) if (dist(a.x, a.y, r.x, r.y) < r.r + a.radius) { blocked = true; break; }
      if (!blocked) for (const s of this.structures) {
        const nx = clamp(a.x, s.x, s.x + s.w), ny = clamp(a.y, s.y, s.y + s.h);
        if (Math.hypot(a.x - nx, a.y - ny) < a.radius) { blocked = true; break; }
      }
      if (!blocked) for (const s of this.spires) if (s.alive && !this._isSoftObjective(s) && dist(a.x, a.y, s.x, s.y) < s.radius + a.radius) { blocked = true; break; }
      if (blocked) { this._sparks(a.x, a.y, '#b8ff59', 5, 130); continue; }
      if (dist(a.x, a.y, p.x, p.y) < p.radius + a.radius) {
        const hurt = this.damagePlayer(a.damage, a.x, a.y, 'spitter');
        this._sparks(a.x, a.y, '#c8ff55', 8, 180);
        if (hurt) this._push('acidHit', { x: a.x, y: a.y });
        continue;
      }
      keep.push(a);
    }
    this.acidShots = keep;
  }

  _enemyMoveToward(e, tx, ty, speed, dt, strafe = 0) {
    let dx = tx - e.x, dy = ty - e.y;
    let d = Math.hypot(dx, dy);
    if (d > 0.001 && this._elevationAt(e.x, e.y) !== this._elevationAt(tx, ty) && !this._inCliffGate(e.x, e.y) && !this._inCliffGate(tx, ty)) {
      const gate = this._nearestCliffGate(e.x, e.y);
      if (gate) { tx = gate.x; ty = gate.y; dx = tx - e.x; dy = ty - e.y; d = Math.hypot(dx, dy); }
    }
    if (d < 0.001) return;
    e.moving = true;
    speed *= this._terrainSpeedMultAt(e.x, e.y);
    let angle = Math.atan2(dy, dx) + strafe;
    // Steer around a solid rock/spire that sits ahead of us.
    let avoid = 0;
    for (const r of this._rockGrid.query(e.x, e.y, e.radius + this._rockMaxRadius + 76, this._rockAvoidScratch)) {
      const ox = r.x - e.x, oy = r.y - e.y;
      const od = Math.hypot(ox, oy);
      const reach = e.radius + r.r + 76;
      if (od > 0 && od < reach) {
        const diff = wrapAngle(Math.atan2(oy, ox) - angle);
        if (Math.abs(diff) < 1.0) {
          const urgency = (1 - od / reach) * (1 - Math.abs(diff));
          avoid -= Math.sign(diff || 1) * urgency * 1.45;
        }
      }
    }
    for (const s of this.structures) {
      const nx = clamp(e.x, s.x, s.x + s.w), ny = clamp(e.y, s.y, s.y + s.h);
      let ox = nx - e.x, oy = ny - e.y;
      let od = Math.hypot(ox, oy);
      if (od < e.radius + 76) {
        if (od < 1) { ox = s.x + s.w / 2 - e.x; oy = s.y + s.h / 2 - e.y; od = Math.hypot(ox, oy) || 1; }
        const diff = wrapAngle(Math.atan2(oy, ox) - angle);
        if (Math.abs(diff) < 1.0) {
          const urgency = (1 - od / (e.radius + 76)) * (1 - Math.abs(diff));
          avoid -= Math.sign(diff || 1) * urgency * 1.75;
        }
      }
    }
    for (const s of this.spires) {
      if (!s.alive || this._isSoftObjective(s)) continue;
      const ox = s.x - e.x, oy = s.y - e.y;
      const od = Math.hypot(ox, oy);
      const reach = e.radius + s.radius + 64;
      if (od > 0 && od < reach) {
        const diff = wrapAngle(Math.atan2(oy, ox) - angle);
        if (Math.abs(diff) < 1.0) {
          avoid -= Math.sign(diff || 1) * (1 - od / reach) * (1 - Math.abs(diff)) * 1.3;
        }
      }
    }
    angle += avoid;
    let mx = Math.cos(angle) * speed * dt, my = Math.sin(angle) * speed * dt;
    // Light separation keeps hordes readable and prevents perfect stacking.
    let sepX = 0, sepY = 0;
    const neighbors = this._enemyGrid.query(e.x, e.y, e.radius + this._enemyMaxRadius + 2, this._enemySepScratch);
    for (const o of neighbors) {
      if (o === e || !o.alive) continue;
      const ox = e.x - o.x, oy = e.y - o.y;
      const od = Math.hypot(ox, oy);
      const min = e.radius + o.radius + 2;
      if (od > 0.01 && od < min) {
        const k = (min - od) / min;
        sepX += (ox / od) * k * speed * 0.9 * dt;
        sepY += (oy / od) * k * speed * 0.9 * dt;
      }
    }
    e.angle = Math.atan2(my, mx);
    const moved = this._tryMove(e, mx + sepX, my + sepY, e.radius);
    if (!moved) {
      // Slide sideways around a blocking shape.
      const tangent = e.wanderPhase > Math.PI ? 1 : -1;
      this._tryMove(e, Math.cos(angle + tangent * 1.1) * speed * dt, Math.sin(angle + tangent * 1.1) * speed * dt, e.radius);
    }
  }

  _updateBurrower(e, dt) {
    const p = this.player;
    if (e.burrowState === 'surfaced') {
      e.targetable = true;
      e.burrowTimer -= dt;
      this._enemyMoveToward(e, p.x, p.y, e.def.speed * 0.5, dt);
      if (dist(e.x, e.y, p.x, p.y) <= e.radius + p.radius + 8 && e.attackTimer <= 0) {
        this.damagePlayer(Math.round(e.def.damage * this.difficulty.damageMult), e.x, e.y, 'burrower');
        this._triggerAttack(e, e.type);
        e.attackTimer = e.def.attackCooldown;
      }
      if (e.burrowTimer <= 0) {
        e.burrowState = 'burrowed';
        e.targetable = false;
        e.moving = false;
        e.burrowTimer = e.def.burrowTime;
        this._push('burrowerBurrowed', { id: e.id, x: e.x, y: e.y });
      }
      return;
    }
    if (e.burrowState === 'telegraph') {
      e.targetable = false;
      e.moving = false;
      e.burrowTimer -= dt;
      if (e.burrowTimer <= 0) {
        e.x = e.telegraphX; e.y = e.telegraphY;
        e.burrowState = 'surfaced';
        e.targetable = true;
        e.burrowTimer = e.def.surfaceTime;
        const hit = dist(e.x, e.y, p.x, p.y) <= e.def.eruptRadius + p.radius;
        this._sparks(e.x, e.y, '#d6b27a', 18, 260);
        this.vfx.push({ kind: 'ichor', x: e.x, y: e.y, age: 0, duration: 0.5, scale: 0.9 });
        this.shake = Math.max(this.shake, 6);
        if (hit) this.damagePlayer(Math.round(e.def.damage * 1.5 * this.difficulty.damageMult), e.x, e.y, 'burrower');
        this._push('burrowerErupt', { id: e.id, x: e.x, y: e.y, hit });
        this._triggerAttack(e, e.type);
      }
      return;
    }
    // Burrowed: move under the ground toward the trooper, untargetable.
    e.burrowState = 'burrowed';
    e.targetable = false;
    e.burrowTimer -= dt;
    e.moving = true;
    const angle = Math.atan2(p.y - e.y, p.x - e.x);
    e.angle = angle;
    const step = e.def.speed * 0.72 * dt;
    e.x = clamp(e.x + Math.cos(angle) * step, this.worldMargin + e.radius, this.worldWidth - this.worldMargin - e.radius);
    e.y = clamp(e.y + Math.sin(angle) * step, this.worldMargin + e.radius, this.worldHeight - this.worldMargin - e.radius);
    if (e.burrowTimer <= 0) {
      e.telegraphX = clamp(p.x + (this.rand() - 0.5) * 70, this.worldMargin + 50, this.worldWidth - this.worldMargin - 50);
      e.telegraphY = clamp(p.y + (this.rand() - 0.5) * 70, this.worldMargin + 50, this.worldHeight - this.worldMargin - 50);
      e.burrowState = 'telegraph';
      e.burrowTimer = e.def.telegraphTime;
      this._push('burrowerTelegraph', { id: e.id, x: e.telegraphX, y: e.telegraphY, radius: e.def.eruptRadius });
    }
  }

  _updateEnemies(frameDt) {
    const p = this.player;
    this._lodStats = { skipped: 0, updated: 0 };
    for (const e of this.enemies) {
      if (!e.alive) continue;
      let dt = frameDt;
      if (this.enemies.length > 48) {
        const far = dist(e.x, e.y, p.x, p.y) > 820;
        if (far) {
          e._lodAccum = (e._lodAccum || 0) + frameDt;
          if (e._lodAccum < 1 / 30) { this._lodStats.skipped++; continue; }
          dt = e._lodAccum; e._lodAccum = 0;
        } else e._lodAccum = 0;
      } else e._lodAccum = 0;
      this._lodStats.updated++;
      if (e.frostTimer > 0) {
        e.frostTimer = Math.max(0, e.frostTimer - dt);
        dt *= e.frostFactor || 0.6;
      }
      e.moving = false;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.burnTimer > 0) {
        const burnDt = Math.min(dt, e.burnTimer);
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnAccum = (e.burnAccum || 0) + burnDt * (e.burnDps || 0);
        if (e.burnAccum >= 1) {
          const burnDamage = e.burnAccum;
          e.burnAccum = 0;
          this._damageEnemy(e, burnDamage, 'burn');
          if (!e.alive) continue;
        }
      }
      e.attackTimer = Math.max(0, e.attackTimer - dt);
      e.chargeCooldown = Math.max(0, e.chargeCooldown - dt);
      e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      e.defendAnimTimer = Math.max(0, e.defendAnimTimer - dt);
      e.hitAnimTimer = Math.max(0, e.hitAnimTimer - dt);
      const d = dist(e.x, e.y, p.x, p.y);
      if (!e.alerted) {
        const awake = d < e.def.aggro;
        if (awake) {
          e.alerted = true;
          this._push('enemyAlerted', { count: 1, enemyType: e.type });
        } else {
          if (e.patrol && e.patrol.length > 1) {
            const goal = e.patrol[e.patrolIndex % e.patrol.length];
            if (dist(e.x, e.y, goal.x, goal.y) < 32) {
              e.patrolIndex = ((e.patrolIndex || 0) + 1) % e.patrol.length;
            }
            const next = e.patrol[e.patrolIndex % e.patrol.length];
            this._enemyMoveToward(e, next.x, next.y, e.def.speed * 0.42, dt);
            continue;
          }
          // Lazy idle patrol around its birth point.
          const wig = Math.sin(this.time * 0.45 + e.wanderPhase) * 0.75;
          const ang = e.wanderPhase + wig;
          const home = dist(e.x, e.y, e.homeX, e.homeY);
          if (home > 58) this._enemyMoveToward(e, e.homeX, e.homeY, 28, dt);
          else {
            e.angle = ang;
            this._enemyMoveToward(e, e.x + Math.cos(ang) * 20, e.y + Math.sin(ang) * 20, 24, dt);
          }
          continue;
        }
      }
      if (e.type === 'burrower') {
        this._updateBurrower(e, dt);
        continue;
      }
      if (e.type === 'skitter') {
        this._enemyMoveToward(e, p.x, p.y, e.def.speed, dt);
        if (dist(e.x, e.y, p.x, p.y) <= e.radius + p.radius + 9 && e.attackTimer <= 0) {
          this.damagePlayer(Math.round(e.def.damage * this.difficulty.damageMult), e.x, e.y, 'skitter');
          this._triggerAttack(e, e.type);
          e.attackTimer = e.def.attackCooldown * (0.86 + this.rand() * 0.28);
        }
      } else if (e.type === 'shrieker') {
        const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
        e.angle = toPlayer;
        const sway = Math.sin(this.time * 6.2 + e.wanderPhase) * 0.24;
        const step = e.def.speed * dt;
        e.x = clamp(e.x + Math.cos(toPlayer + sway) * step, this.worldMargin + e.radius, this.worldWidth - this.worldMargin - e.radius);
        e.y = clamp(e.y + Math.sin(toPlayer + sway) * step, this.worldMargin + e.radius, this.worldHeight - this.worldMargin - e.radius);
        e.moving = true;
        if (dist(e.x, e.y, p.x, p.y) <= e.radius + p.radius + 10 && e.attackTimer <= 0) {
          this.damagePlayer(Math.round(e.def.damage * this.difficulty.damageMult), e.x, e.y, 'shrieker');
          this._triggerAttack(e, e.type);
          e.attackTimer = e.def.attackCooldown * (0.86 + this.rand() * 0.28);
        }
      } else if (e.type === 'spitter') {
        const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
        if (d > e.def.preferredRange + 28) this._enemyMoveToward(e, p.x, p.y, e.def.speed, dt);
        else if (d < e.def.preferredRange - 35) this._enemyMoveToward(e, p.x, p.y, e.def.speed * 0.9, dt, Math.PI);
        else {
          const side = e.id.charCodeAt(e.id.length - 1) % 2 ? 1 : -1;
          e.angle = toPlayer;
          this._enemyMoveToward(e, p.x, p.y, e.def.speed * 0.55, dt, side * Math.PI / 2);
        }
        e.angle = toPlayer;
        if (e.attackTimer <= 0 && d < 560) {
          e.attackTimer = e.def.attackCooldown * (0.86 + this.rand() * 0.3);
          const sx = e.x + Math.cos(toPlayer) * 18, sy = e.y + Math.sin(toPlayer) * 18;
          this.acidShots.push({
            x: sx, y: sy, vx: Math.cos(toPlayer) * e.def.projectileSpeed,
            vy: Math.sin(toPlayer) * e.def.projectileSpeed, life: 2.5, damage: Math.round(e.def.damage * this.difficulty.damageMult), radius: 5,
          });
          this._triggerAttack(e, e.type);
          this._push('acidSpit', { x: sx, y: sy });
        }
      } else if (e.type === 'brute') {
        if (e.chargeState === 'windup') {
          e.chargeTimer -= dt;
          if (e.chargeTimer <= 0) {
            e.chargeState = 'charging';
            e.chargeTimer = e.def.chargeTime;
            e.chargeHit = false;
            e.chargeCooldown = e.def.chargeCooldown;
            this._triggerAttack(e, e.type);
            this._push('bruteCharge', { x: e.x, y: e.y });
          }
          continue;
        }
        if (e.chargeState === 'charging') {
          e.chargeTimer -= dt;
          e.moving = true;
          const moved = this._tryMove(e, e.chargeDir.x * e.def.chargeSpeed * dt, e.chargeDir.y * e.def.chargeSpeed * dt, e.radius);
          if (!e.chargeHit && dist(e.x, e.y, p.x, p.y) <= e.radius + p.radius + 10) {
            e.chargeHit = true;
            this.damagePlayer(Math.round((e.def.damage + 4) * this.difficulty.damageMult), e.x, e.y, 'brute');
          }
          if (e.chargeTimer <= 0 || !moved) {
            e.chargeState = 'recover';
            e.chargeTimer = 0.7;
          }
          continue;
        }
        if (e.chargeState === 'recover') {
          e.chargeTimer -= dt;
          if (e.chargeTimer <= 0) e.chargeState = null;
          continue;
        }
        if (d <= e.radius + p.radius + 10 && e.attackTimer <= 0) {
          this.damagePlayer(Math.round(e.def.damage * this.difficulty.damageMult), e.x, e.y, 'brute');
          this._triggerAttack(e, e.type);
          e.attackTimer = e.def.attackCooldown;
        } else if (e.chargeCooldown <= 0 && d < e.def.chargeRange && d > 70) {
          e.chargeState = 'windup';
          e.chargeTimer = e.def.chargeWindup;
          e.chargeDir = { x: (p.x - e.x) / Math.max(d, 0.01), y: (p.y - e.y) / Math.max(d, 0.01) };
          this._triggerDefend(e, e.type);
          this._push('bruteWindup', { x: e.x, y: e.y, tx: p.x, ty: p.y });
        } else {
          this._enemyMoveToward(e, p.x, p.y, e.def.speed, dt);
        }
      }
    }
    let ew = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.alive) this.enemies[ew++] = e;
    }
    this.enemies.length = ew;
  }

  _updateGrenades(dt) {
    const live = [];
    for (const g of this.grenades) {
      g.t += dt;
      const f = clamp(g.t / g.flight, 0, 1);
      g.x = g.startX + (g.targetX - g.startX) * f;
      g.y = g.startY + (g.targetY - g.startY) * f;
      if (g.t >= g.fuse) {
        const radius = PLAYER_DEF.grenadeRadius;
        for (const e of this.enemies) if (e.alive && dist(g.x, g.y, e.x, e.y) <= radius + e.radius) this._damageEnemy(e, PLAYER_DEF.grenadeDamage, 'grenade');
        for (const s of this.spires) if (s.alive && !this._isSoftObjective(s) && dist(g.x, g.y, s.x, s.y) <= radius + s.radius) this._damageSpire(s, 72, 'grenade');
        for (const poi of this.pois) if (poi.kind === 'clutch' && !poi.done && dist(g.x, g.y, poi.x, poi.y) <= radius + poi.radius) this._damagePoi(poi, PLAYER_DEF.grenadeDamage, 'grenade');
        if (dist(g.x, g.y, this.player.x, this.player.y) <= radius + this.player.radius) this.damagePlayer(26, g.x, g.y, 'grenade');
        this.vfx.push({ kind: 'grenadeExplosion', x: g.x, y: g.y, age: 0, duration: 0.5 });
        this.shake = Math.max(this.shake, 10);
        this._sparks(g.x, g.y, '#ffbd64', 18, 320);
        this._push('grenadeExploded', { x: g.x, y: g.y });
      } else live.push(g);
    }
    this.grenades = live;
  }

  _updateStrikes(dt) {
    const ready = [];
    for (const s of this.strikes) {
      s.timer -= dt;
      if (s.timer <= 0) ready.push(s);
    }
    if (ready.length) this.strikes = this.strikes.filter((s) => !ready.includes(s));
    for (const s of ready) {
      let kills = 0;
      const killBefore = this.stats.kills;
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (dist(s.x, s.y, e.x, e.y) <= s.radius + e.radius) this._damageEnemy(e, ORBITAL_UNIT_DAMAGE, 'orbital');
      }
      for (const spire of this.spires) if (spire.alive && !this._isSoftObjective(spire) && dist(s.x, s.y, spire.x, spire.y) <= s.radius + spire.radius) this._damageSpire(spire, ORBITAL_SPIRE_DAMAGE, 'orbital');
      for (const poi of this.pois) if (poi.kind === 'clutch' && !poi.done && dist(s.x, s.y, poi.x, poi.y) <= s.radius + poi.radius) this._damagePoi(poi, ORBITAL_UNIT_DAMAGE, 'orbital');
      if (dist(s.x, s.y, this.player.x, this.player.y) <= s.radius + this.player.radius) this.damagePlayer(ORBITAL_SELF_DAMAGE, s.x, s.y, 'orbital');
      kills = this.stats.kills - killBefore;
      this.vfx.push({ kind: 'orbital', x: s.x, y: s.y, age: 0, duration: 1.05 });
      this.shake = Math.max(this.shake, 20);
      this._sparks(s.x, s.y, '#ffd27a', 32, 420);
      this._push('orbitalImpact', { x: s.x, y: s.y, kills });
    }
  }

  _updateResupply(dt) {
    for (const pod of this.supplyPods) pod.age += dt;
    if (!this.pendingResupply) return;
    this.pendingResupply.timer -= dt;
    if (this.pendingResupply.timer > 0) return;
    const { x, y } = this.pendingResupply;
    const p = this.player;
    for (const id of this.weaponOrder) p.arsenal[id] = { ammo: WEAPON_DEFS[id].magSize, reserve: WEAPON_DEFS[id].reserveMax };
    p.ammo = p.arsenal[p.weapon].ammo;
    p.reserve = p.arsenal[p.weapon].reserve;
    p.stims = Math.min(PLAYER_DEF.maxStims, p.stims + 1);
    p.grenades = Math.min(PLAYER_DEF.maxGrenades, p.grenades + 1);
    p.reloadTimer = 0;
    this.supplyPods.push({ x, y, age: 0 });
    this.pendingResupply = null;
    this.vfx.push({ kind: 'resupplyFlash', x, y, age: 0, duration: 0.7 });
    this._push('resupplyLanded', { x, y });
  }

  _updatePickups(dt) {
    const p = this.player;
    const keep = [];
    for (const it of this.pickups) {
      it.age += dt;
      if (dist(it.x, it.y, p.x, p.y) <= p.radius + it.radius + 13) {
        this.stats.samples++;
        this.stats.score += 5;
        this.vfx.push({ kind: 'samplePickup', x: it.x, y: it.y, age: 0, duration: 0.65 });
        this._push('sampleCollected', { x: it.x, y: it.y, count: this.stats.samples });
      } else keep.push(it);
    }
    this.pickups = keep;
  }

  _sparks(x, y, color, count = 5, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = this.rand() * TAU;
      const v = speed * (0.35 + this.rand() * 0.75);
      const s = this._sparkPool.pop() || {};
      s.x = x; s.y = y; s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v;
      s.life = 0.25 + this.rand() * 0.3; s.maxLife = 0.55; s.color = color; s.size = 1.4 + this.rand() * 1.8;
      this.sparks.push(s);
    }
    if (this.sparks.length > 350) {
      const overflow = this.sparks.length - 350;
      for (let i = 0; i < overflow; i++) this._sparkPool.push(this.sparks[i]);
      this.sparks.splice(0, overflow);
    }
  }

  _updateVfx(dt) {
    for (const v of this.vfx) v.age += dt;
    let w = 0;
    for (let i = 0; i < this.vfx.length; i++) {
      const v = this.vfx[i];
      if (v.age < v.duration) this.vfx[w++] = v;
    }
    this.vfx.length = w;
    w = 0;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vx *= Math.pow(0.06, dt); s.vy *= Math.pow(0.06, dt);
      s.life -= dt;
      if (s.life > 0) this.sparks[w++] = s;
      else this._sparkPool.push(s);
    }
    this.sparks.length = w;
    this.shake = Math.max(0, this.shake - dt * 38);
  }

  _spawnAmbientWave() {
    const destroyed = this.stats.spiresDestroyed;
    const extractionBoost = this.extraction.called ? 2 : 0;
    const waveScale = this.difficulty.waveMult * (this.hasModifier('frenzy') ? 0.75 : 1);
    const plan = this.world.wavePlan || {};
    if (this.enemies.length >= ENEMY_CAP) {
      this.waveTimer = Math.max(plan.minInterval ?? 1.2, (plan.intervalBase ?? WAVE_BASE_INTERVAL) - destroyed * (plan.intervalStep ?? 0.8)) * waveScale;
      return;
    }
    const p = this.player;
    let cx = p.x, cy = p.y;
    const spawnMin = plan.spawnMin ?? 540, spawnSpan = plan.spawnSpan ?? 170;
    for (let i = 0; i < 28; i++) {
      const a = this.rand() * TAU;
      const r = spawnMin + this.rand() * spawnSpan;
      const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (x < this.worldMargin + 90 || y < this.worldMargin + 90 || x > this.worldWidth - this.worldMargin - 90 || y > this.worldHeight - this.worldMargin - 90) continue;
      if (this._blocked(x, y, 34)) continue;
      cx = x; cy = y; break;
    }
    const count = Math.min(plan.countMax ?? 9, (plan.countBase ?? 2) + destroyed + extractionBoost + this.difficulty.countBonus + (this.hasModifier('frenzy') ? 1 : 0));
    let added = 0;
    for (let i = 0; i < count; i++) {
      const a = this.rand() * TAU, r = this.rand() * 36;
      const x = clamp(cx + Math.cos(a) * r, this.worldMargin + 16, this.worldWidth - this.worldMargin - 16);
      const y = clamp(cy + Math.sin(a) * r, this.worldMargin + 16, this.worldHeight - this.worldMargin - 16);
      const type = plan.flanker && destroyed >= (plan.flankerFrom ?? 1) && this.rand() < (plan.flankerChance ?? 0.2) ? plan.flanker : 'skitter';
      if (this.spawnEnemy(type, x, y, { alerted: true })) added++;
    }
    if (this.enemies.length < ENEMY_CAP && (destroyed >= 1 || this.time > 30 || extractionBoost)) {
      const a = this.rand() * TAU, r = 58;
      let type = (destroyed >= 2 || this.extraction.called) ? (plan.lateSupport ?? 'brute') : (plan.earlySupport ?? 'spitter');
      if (this.rand() < (plan.burrowerChance ?? 0.22)) type = 'burrower';
      const sp = this._openPointNear(cx + Math.cos(a) * r, cy + Math.sin(a) * r, ENEMY_DEFS[type].radius + 2, 65);
      if (this.spawnEnemy(type, sp.x, sp.y, { alerted: true })) added++;
    }
    const heavyFrom = plan.heavyFrom ?? 2;
    if (this.enemies.length < ENEMY_CAP && destroyed >= heavyFrom && this.rand() < (plan.heavyChance ?? 0.55)) {
      const a = this.rand() * TAU, r = 78;
      const sp = this._openPointNear(cx + Math.cos(a) * r, cy + Math.sin(a) * r, ENEMY_DEFS.brute.radius + 2, 65);
      const heavy = plan.lateSupport ?? 'brute';
      if (this.spawnEnemy(heavy, sp.x, sp.y, { alerted: true })) added++;
    }
    this.waveTimer = Math.max(plan.minInterval ?? 1.8, (plan.intervalBase ?? WAVE_BASE_INTERVAL) - destroyed * (plan.intervalStep ?? 0.8) - (this.extraction.called ? 1.4 : 0)) * (0.82 + this.rand() * 0.36) * waveScale;
    if (added) this._push('waveSpawned', { count: added, x: cx, y: cy });
  }

  _updateSpawner(dt) {
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) this._spawnAmbientWave();
  }

  _updateExtraction(dt) {
    if (!this.extraction.called) return;
    if (this.extraction.timer > 0) {
      this.extraction.timer -= dt;
      if (this.extraction.timer <= 0) {
        this.extraction.timer = 0;
        this.extraction.dropshipArrived = true;
        this._push('dropshipArrived', { x: this.lz.x, y: this.lz.y });
      }
    }
    if (this.extraction.dropshipArrived && dist(this.player.x, this.player.y, this.lz.x, this.lz.y) <= this.lz.radius) {
      if (this.draft && !this.draftObjectives.every((o) => o.done || (o.type === 'reach' && o.target === 'extraction'))) return;
      this.finish(true, 'extraction');
    }
  }

  finish(victory, reason = 'extraction') {
    if (this.status !== 'playing') return;
    this.status = 'ended';
    this.result = victory ? 'victory' : 'defeat';
    this.endReason = reason;
    this.firing = false;
    this.targeting = null;
    this._push('gameOver', { result: this.result, reason });
  }

  step(dt) {
    if (this.status !== 'playing') return;
    dt = Math.min(Math.max(dt, 0), 0.1);
    if (dt <= 0) return;
    this.time += dt;
    this._rebuildEnemyGrid();
    this._updatePlayer(dt);
    this._updateTurrets(dt);
    this._updateCooldowns(dt);
    this._updateProjectiles(dt);
    this._updateEnemies(dt);
    this._updateAcid(dt);
    this._updateGrenades(dt);
    this._updateStrikes(dt);
    this._updateResupply(dt);
    this._updateCaches();
    this._updateUplinks(dt);
    this._updatePois(dt);
    this._updateHazards(dt);
    this._updatePickups(dt);
    this._updateVfx(dt);
    this._updateSpawner(dt);
    this._updateExtraction(dt);
    this._updateDraft(dt);
    for (const c of this.corpses) c.age += dt;
    if (this.corpses.length) this.corpses = this.corpses.filter((c) => c.age < c.duration);
    for (const s of this.spires) { s.hitFlash = Math.max(0, s.hitFlash - dt); s.pulse += dt; }
  }
}
