// ORBITAL PURGE — seeded mission-map generator.
// The campaign's four missions each own a distinct battlefield grammar:
// canyon chokepoints, a foundry block plan, a braided caldera channel network
// and a concentric root fortress. Maps are deterministic for a seed but no
// longer reuse one set of five hard-coded layout templates.
import { WORLD, WORLDS, WORLD_ORDER, HAZARD_DEFS, WORLD_HAZARDS } from './config.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const LAYOUTS = ['bleeding-seam', 'bellworks', 'caldera-cistern', 'crown-rootworks'];
export const MISSION_LAYOUTS = {
  purge: 'bleeding-seam', uplink: 'bellworks', recovery: 'caldera-cistern', hatch: 'crown-rootworks',
};
export const MAP_META = {
  'bleeding-seam': { name: 'BLEEDING SEAM', subtitle: 'MINING CANYON CHOKEPOINTS' },
  bellworks: { name: 'BELLWORKS', subtitle: 'FOUNDRY BLOCK PLAN' },
  'caldera-cistern': { name: 'CALDERA CISTERN', subtitle: 'BRAIDED CHANNEL ROUTES' },
  'crown-rootworks': { name: 'CROWN ROOTWORKS', subtitle: 'CONCENTRIC ROOT FORTRESS' },
};

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function layoutFor(worldId, missionId, seed) {
  return MISSION_LAYOUTS[missionId] || 'bleeding-seam';
}

function distPointToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / len2, 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

function distanceToPath(points, x, y) {
  if (!points) return Infinity;
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) best = Math.min(best, distPointToSegment(x, y, ...points[i], ...points[i + 1]));
  return best;
}

function pointInRect(x, y, s, pad = 0) {
  return x >= s.x - pad && y >= s.y - pad && x <= s.x + s.w + pad && y <= s.y + s.h + pad;
}

function circleHitsRect(x, y, r, s, pad = 0) {
  const nx = clamp(x, s.x - pad, s.x + s.w + pad);
  const ny = clamp(y, s.y - pad, s.y + s.h + pad);
  return Math.hypot(x - nx, y - ny) < r;
}

function rectsOverlap(a, b, gap = 0) {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

function pointAlongPath(points, t) {
  const seg = clamp(t, 0, 0.999999) * (points.length - 1);
  const i = Math.floor(seg), f = seg - i;
  const a = points[i], b = points[Math.min(points.length - 1, i + 1)];
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f };
}

function makeStructureFactory(structures, anchors, lz, path) {
  return (x, y, w, h, type, { gap = 2, clearance = 88, pathClear = 0 } = {}) => {
    const s = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), type };
    if (s.x < 90 || s.y < 90 || s.x + s.w > WORLD.width - 90 || s.y + s.h > WORLD.height - 130) return null;
    if (circleHitsRect(lz.x, lz.y, lz.radius + 64, s)) return null;
    if (anchors.some((a) => circleHitsRect(a.x, a.y, clearance, s))) return null;
    if (structures.some((p) => rectsOverlap(s, p, gap))) return null;
    if (pathClear > 0 && path && distanceToPath(path, s.x + s.w / 2, s.y + s.h / 2) < Math.hypot(s.w / 2, s.h / 2) + pathClear) return null;
    s.id = `s-${type}-${structures.length + 1}`;
    structures.push(s);
    return s;
  };
}

function makeRockFactory(rocks, anchors, lz, structures, zones, path) {
  return (x, y, r, rng, { clearance = 100, sizeBias = 0 } = {}) => {
    if (x < 88 + r || y < 88 + r || x > WORLD.width - 88 - r || y > WORLD.height - 160 - r) return false;
    if (Math.hypot(x - lz.x, y - lz.y) < r + lz.radius + 100) return false;
    for (const a of anchors) if (Math.hypot(x - a.x, y - a.y) < r + clearance) return false;
    for (const s of structures) if (circleHitsRect(x, y, r + 22, s)) return false;
    for (const z of zones) if (z.kind === 'bridge' && pointInRect(x, y, z, r + 22)) return false;
    if (path && distanceToPath(path, x, y) < r + 72) return false;
    for (const p of rocks) if (Math.hypot(x - p.x, y - p.y) < r + p.r + 26) return false;
    const rock = { id: `r${rocks.length}`, x: Math.round(x), y: Math.round(y), r: Math.round(r), size: Math.round(r * 1.75 + rng() * 10 + sizeBias) };
    rocks.push(rock);
    return true;
  };
}

function reserveAnchors(anchors, count) {
  const out = anchors.slice(0, count);
  while (out.length < count) {
    const i = out.length;
    out.push({ x: 1800 + Math.cos(i * 1.7) * 760, y: 960 + Math.sin(i * 1.7) * 460 });
  }
  return out;
}

function buildBleedingSeam(rng, structures, terrain, placeStructure) {
  const lz = { x: 1800, y: 2140, radius: 108 };
  // The route is a deliberate zig-zag through three narrow mineral seams.
  const route = [[1800, 2140], [1580, 1930], [1310, 1730], [1040, 1430], [1420, 1360], [1860, 1280], [2260, 1220], [2500, 1120], [2280, 880], [1990, 720], [1760, 500]];
  terrain.push({ kind: 'highGround', x: 910, y: 1320, w: 230, h: 210, speedMult: 1.04 });
  terrain.push({ kind: 'highGround', x: 1640, y: 400, w: 240, h: 210, speedMult: 1.04 });
  terrain.push({ kind: 'road', x: 990, y: 1400, w: 120, h: 420, speedMult: 1.06 });
  // Mining works, pump houses and bunkers sit off the seam, leaving the route open.
  placeStructure(1010, 1910, 270, 150, 'mineworks', { clearance: 100 });
  placeStructure(2350, 1770, 250, 150, 'mineworks', { clearance: 100 });
  placeStructure(550, 1290, 230, 190, 'pump-house', { clearance: 100 });
  placeStructure(2800, 900, 230, 190, 'pump-house', { clearance: 100 });
  placeStructure(1330, 310, 220, 150, 'bunker', { clearance: 100 });
  placeStructure(2040, 1590, 140, 100, 'mineworks', { clearance: 100 });
  return {
    lz, path: route,
    anchors: [{ x: 1040, y: 1430 }, { x: 2500, y: 1120 }, { x: 1760, y: 500 }],
    patrolCenters: [{ x: 1560, y: 1870 }, { x: 1830, y: 1320 }, { x: 2240, y: 880 }],
    patrolHints: [route],
    cliffGates: [{ x: 990, y: 1500, w: 110, h: 60 }, { x: 1780, y: 585, w: 100, h: 60 }],
  };
}

function buildBellworks(rng, structures, terrain, placeStructure) {
  const lz = { x: 1800, y: 2140, radius: 108 };
  terrain.push({ kind: 'road', x: 1380, y: 780, w: 840, h: 600, speedMult: 1.05 });
  terrain.push({ kind: 'road', x: 850, y: 860, w: 420, h: 350, speedMult: 1.04 });
  terrain.push({ kind: 'road', x: 2350, y: 860, w: 500, h: 350, speedMult: 1.04 });
  terrain.push({ kind: 'road', x: 1250, y: 995, w: 150, h: 64, speedMult: 1.04 });
  terrain.push({ kind: 'road', x: 2210, y: 995, w: 150, h: 64, speedMult: 1.04 });
  terrain.push({ kind: 'road', x: 1778, y: 1365, w: 64, h: 765, speedMult: 1.04 });
  terrain.push({ kind: 'road', x: 1400, y: 600, w: 80, h: 190, speedMult: 1.04 });
  terrain.push({ kind: 'highGround', x: 1400, y: 250, w: 800, h: 340, speedMult: 1.04 });
  // A real block plan: big foundry halls, boiler house, annexes and cargo covers.
  placeStructure(380, 500, 480, 340, 'foundry-hall', { clearance: 120 });
  placeStructure(2740, 500, 480, 340, 'foundry-hall', { clearance: 120 });
  placeStructure(1500, 300, 600, 260, 'boiler-house', { clearance: 130 });
  placeStructure(280, 1240, 420, 280, 'annex', { clearance: 115 });
  placeStructure(2900, 1220, 420, 280, 'annex', { clearance: 115 });
  placeStructure(1150, 1510, 300, 160, 'gatehouse', { clearance: 95 });
  placeStructure(2150, 1510, 300, 160, 'gatehouse', { clearance: 95 });
  for (const [x, y] of [[1550, 870], [1980, 870], [1510, 1170], [1990, 1170], [880, 1260], [2580, 1270]]) {
    placeStructure(x, y, 92, 92, 'cargo-cover', { clearance: 85, gap: 0 });
  }
  return {
    lz, path: null,
    anchors: [{ x: 1800, y: 1020 }, { x: 1010, y: 1040 }, { x: 2590, y: 1040 }],
    patrolCenters: [{ x: 1720, y: 1360 }, { x: 2460, y: 1420 }],
    patrolHints: [],
    cliffGates: [{ x: 1400, y: 535, w: 90, h: 80 }],
  };
}

function buildCalderaCistern(rng, structures, terrain, placeStructure) {
  const lz = { x: 1800, y: 2140, radius: 108 };
  // Two broad braided channels split the caldera into west, central and east banks.
  terrain.push({ kind: 'channel', x: 1450, y: 230, w: 250, h: 1690, speedMult: 0.6 });
  terrain.push({ kind: 'channel', x: 2370, y: 230, w: 260, h: 1700, speedMult: 0.6 });
  for (const y of [1020, 1680]) terrain.push({ kind: 'bridge', x: 1430, y, w: 290, h: 110, speedMult: 1 });
  for (const y of [830, 1500]) terrain.push({ kind: 'bridge', x: 2350, y, w: 300, h: 110, speedMult: 1 });
  terrain.push({ kind: 'highGround', x: 1940, y: 360, w: 360, h: 300, speedMult: 1.04 });
  // Sparse cover: pump houses and survey posts, not a dense fortress.
  placeStructure(900, 1240, 230, 150, 'pump-house', { clearance: 105 });
  placeStructure(1890, 1270, 210, 150, 'pump-house', { clearance: 105 });
  placeStructure(2820, 900, 230, 160, 'pump-house', { clearance: 105 });
  placeStructure(1900, 300, 240, 100, 'cistern', { clearance: 110 });
  placeStructure(470, 880, 210, 120, 'survey-post', { clearance: 105 });
  return {
    lz, path: null,
    anchors: [{ x: 760, y: 1550 }, { x: 1160, y: 800 }, { x: 2070, y: 620 }, { x: 3000, y: 1480 }],
    patrolCenters: [{ x: 1830, y: 1560 }, { x: 2180, y: 1120 }],
    patrolHints: [],
    cliffGates: [{ x: 2025, y: 635, w: 90, h: 60 }],
  };
}

function buildCrownRootworks(rng, structures, terrain, placeStructure) {
  const lz = { x: 1800, y: 2140, radius: 108 };
  terrain.push({ kind: 'highGround', x: 620, y: 280, w: 2360, h: 1540, speedMult: 1.04 });
  terrain.push({ kind: 'channel', x: 520, y: 1850, w: 1260, h: 150, speedMult: 0.62 });
  terrain.push({ kind: 'channel', x: 2120, y: 1850, w: 1260, h: 150, speedMult: 0.62 });
  terrain.push({ kind: 'bridge', x: 1710, y: 1750, w: 180, h: 340, speedMult: 1 });
  // Outer gate wall with a central breach.
  placeStructure(620, 1750, 800, 74, 'root-wall', { clearance: 94, gap: 0 });
  placeStructure(2140, 1750, 800, 74, 'root-wall', { clearance: 94, gap: 0 });
  // Four root-nest bunkers: three walls each, always open toward the drop zone.
  const bunkers = [
    { x: 1800, y: 560, parts: [[1560, 350, 70, 270, 'root-wall'], [1970, 350, 70, 270, 'root-wall'], [1630, 350, 340, 70, 'root-wall']] },
    { x: 1050, y: 1080, parts: [[790, 900, 70, 380, 'root-wall'], [860, 900, 320, 70, 'root-wall'], [860, 1210, 320, 70, 'root-wall']] },
    { x: 2550, y: 1080, parts: [[2740, 900, 70, 380, 'root-wall'], [2410, 900, 330, 70, 'root-wall'], [2410, 1210, 330, 70, 'root-wall']] },
    { x: 1800, y: 1550, parts: [[1570, 1370, 70, 250, 'root-wall'], [1980, 1370, 70, 250, 'root-wall'], [1640, 1370, 340, 70, 'root-wall']] },
  ];
  for (const b of bunkers) for (const [x, y, w, h, type] of b.parts) placeStructure(x, y, w, h, type, { clearance: 82, gap: 0 });
  placeStructure(1650, 820, 300, 330, 'crown-core', { clearance: 115 });
  placeStructure(680, 1480, 180, 120, 'root-bastion', { clearance: 100 });
  placeStructure(2740, 1480, 180, 120, 'root-bastion', { clearance: 100 });
  return {
    lz, path: null,
    anchors: [{ x: 1800, y: 560 }, { x: 1050, y: 1080 }, { x: 2550, y: 1080 }, { x: 1800, y: 1550 }],
    patrolCenters: [{ x: 1680, y: 1280 }, { x: 2180, y: 1420 }, { x: 1380, y: 1640 }],
    patrolHints: [],
    cliffGates: [{ x: 1710, y: 1790, w: 180, h: 100 }],
  };
}

const THEME_BUILDERS = {
  'bleeding-seam': buildBleedingSeam, bellworks: buildBellworks,
  'caldera-cistern': buildCalderaCistern, 'crown-rootworks': buildCrownRootworks,
};

const WAVE_PLANS = {
  'bleeding-seam': { style: 'canyon-swarm', intervalBase: 5.6, intervalStep: 0.62, minInterval: 2.1, countBase: 2, countMax: 11, flanker: 'shrieker', flankerChance: 0.2, flankerFrom: 1, earlySupport: 'spitter', lateSupport: 'brute', heavyFrom: 2, heavyChance: 0.32, burrowerChance: 0.05, spawnMin: 610, spawnSpan: 240 },
  bellworks: { style: 'foundry-choir', intervalBase: 6.4, intervalStep: 0.72, minInterval: 2.4, countBase: 2, countMax: 10, flanker: 'shrieker', flankerChance: 0.24, flankerFrom: 1, earlySupport: 'spitter', lateSupport: 'brute', heavyFrom: 1, heavyChance: 0.4, burrowerChance: 0.12, spawnMin: 650, spawnSpan: 220 },
  'caldera-cistern': { style: 'open-skirmish', intervalBase: 5.9, intervalStep: 0.68, minInterval: 2.3, countBase: 2, countMax: 10, flanker: 'shrieker', flankerChance: 0.42, flankerFrom: 0, earlySupport: 'spitter', lateSupport: 'brute', heavyFrom: 2, heavyChance: 0.3, burrowerChance: 0.22, spawnMin: 630, spawnSpan: 270 },
  'crown-rootworks': { style: 'root-siege', intervalBase: 5.3, intervalStep: 0.65, minInterval: 2.0, countBase: 3, countMax: 12, flanker: 'shrieker', flankerChance: 0.34, flankerFrom: 1, earlySupport: 'spitter', lateSupport: 'brute', heavyFrom: 1, heavyChance: 0.36, burrowerChance: 0.18, spawnMin: 650, spawnSpan: 250 },
};

function openNear(rng, x, y, structures, rocks, anchors, lz, radius = 18, spread = 80, tries = 70) {
  for (let i = 0; i < tries; i++) {
    const a = rng() * TAU, r = spread * (0.35 + rng() * 0.65);
    const px = clamp(x + Math.cos(a) * r, WORLD.margin + radius, WORLD.width - WORLD.margin - radius);
    const py = clamp(y + Math.sin(a) * r, WORLD.margin + radius, WORLD.height - WORLD.margin - radius);
    if (Math.hypot(px - lz.x, py - lz.y) < lz.radius + radius + 80) continue;
    if (anchors.some((a2) => Math.hypot(px - a2.x, py - a2.y) < radius + 72)) continue;
    if (rocks.some((r2) => Math.hypot(px - r2.x, py - r2.y) < r2.r + radius + 12)) continue;
    if (structures.some((s) => circleHitsRect(px, py, radius + 12, s))) continue;
    return { x: Math.round(px), y: Math.round(py) };
  }
  return { x: Math.round(x), y: Math.round(y) };
}

function makePatrol(rng, center, structures, rocks, anchors, lz, count = 3, spread = 240) {
  const route = [];
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (i * TAU) / count + 0.25;
    const p = openNear(rng, center.x + Math.cos(a) * spread, center.y + Math.sin(a) * spread, structures, rocks, anchors, lz, 18, 140);
    route.push(p);
  }
  return route;
}

function buildEnemyPlan(layout, anchors, structures, rocks, rng, lz, patrolCenters) {
  const plan = { garrisons: [], patrols: [], wave: { ...WAVE_PLANS[layout] } };
  const addGarrison = (type, anchor, distance, angleBase = 0, index = 0) => {
    const a = angleBase + index * 2.17;
    const p = openNear(rng, anchor.x + Math.cos(a) * distance, anchor.y + Math.sin(a) * distance, structures, rocks, anchors, lz, 18, 85);
    plan.garrisons.push({ type, x: p.x, y: p.y });
  };
  if (layout === 'bleeding-seam') {
    // 3 spires × (2 skitter + 1 spitter) + 3 patrol skitters = 12 initial.
    for (let i = 0; i < anchors.length; i++) {
      addGarrison('skitter', anchors[i], 132, 0.4, i * 2);
      addGarrison('skitter', anchors[i], 150, 0.4, i * 2 + 1);
      addGarrison('spitter', anchors[i], 230, 1.15, i);
    }
    for (let i = 0; i < 3 && i < patrolCenters.length; i++) plan.patrols.push({ type: 'skitter', route: makePatrol(rng, patrolCenters[i], structures, rocks, anchors, lz, 3, 180) });
  } else if (layout === 'bellworks') {
    // Foundry halls: 3 relays × (2 skitter + 1 spitter), two brute guards, two patrols.
    for (let i = 0; i < anchors.length; i++) {
      addGarrison('skitter', anchors[i], 145, 0.7, i * 2);
      addGarrison('skitter', anchors[i], 165, 0.7, i * 2 + 1);
      addGarrison('spitter', anchors[i], 238, 1.8, i);
    }
    addGarrison('brute', anchors[0], 255, 2.5, 0);
    addGarrison('brute', anchors[2], 250, 0.4, 1);
    for (let i = 0; i < 2 && i < patrolCenters.length; i++) plan.patrols.push({ type: 'skitter', route: makePatrol(rng, patrolCenters[i], structures, rocks, anchors, lz, 3, 170) });
  } else if (layout === 'caldera-cistern') {
    // Open-bank skirmishers: 4 skitters, 2 spitters, 2 shrieker patrols, 2 burrowers, 2 skitter patrols.
    for (let i = 0; i < anchors.length; i++) addGarrison('skitter', anchors[i], 142, 0.2, i);
    addGarrison('spitter', anchors[0], 255, 1.4, 0);
    addGarrison('spitter', anchors[3], 255, 4.4, 0);
    addGarrison('burrower', anchors[1], 195, 0.5, 0);
    addGarrison('burrower', anchors[2], 195, 3.2, 1);
    for (let i = 0; i < 2 && i < patrolCenters.length; i++) {
      plan.patrols.push({ type: 'shrieker', route: makePatrol(rng, patrolCenters[i], structures, rocks, anchors, lz, 4, 260) });
      plan.patrols.push({ type: 'skitter', route: makePatrol(rng, patrolCenters[i], structures, rocks, anchors, lz, 3, 150) });
    }
  } else {
    // Rootworks garrison: 4 nests × (1 skitter + 1 spitter), 2 brute gatekeepers, 2 shrieker patrols, 1 burrower.
    for (let i = 0; i < anchors.length; i++) {
      addGarrison('skitter', anchors[i], 142, 0.4, i);
      addGarrison('spitter', anchors[i], 236, 1.1, i);
    }
    addGarrison('brute', anchors[0], 250, 4.2, 0);
    addGarrison('brute', anchors[3], 250, 0.5, 1);
    addGarrison('burrower', anchors[1], 220, 2.4, 0);
    for (let i = 0; i < 2 && i < patrolCenters.length; i++) plan.patrols.push({ type: 'shrieker', route: makePatrol(rng, patrolCenters[i], structures, rocks, anchors, lz, 4, 260) });
  }
  return plan;
}

export function generateWorld({
  seed = 0x071b17, worldId = 'kestrel', missionId = 'purge', objectiveCount = 3, layoutId = null, difficultyId = 'standard',
} = {}) {
  const world = WORLDS[worldId] || WORLDS[WORLD_ORDER[0]];
  const id = world.id;
  const layout = LAYOUTS.includes(layoutId) ? layoutId : (MISSION_LAYOUTS[missionId] || 'bleeding-seam');
  const rng = mulberry32((seed ^ hashString(`${id}|${missionId}|${layout}`) ^ 0x9e3779b9) >>> 0);
  const structures = [];
  const terrain = [];
  const rocks = [];
  const meta = MAP_META[layout] || MAP_META['bleeding-seam'];
  const build = THEME_BUILDERS[layout] || buildBleedingSeam;
  // The LZ is needed before placing structures; themes also return their own copy.
  const lz = { x: 1800, y: 2140, radius: 108 };
  const placeStructure = makeStructureFactory(structures, [], lz, null);
  // The theme anchors are needed by structure placement, so collect them in two passes.
  const scratchAnchors = [];
  // Themes declare anchors at the end; temporarily allow placement then validate anchors afterwards.
  // We use a small adapter below to keep the per-theme coordinate tables readable.
  const themeStructures = [];
  const themePlace = (x, y, w, h, type, opts = {}) => {
    const s = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), type };
    if (s.x < 90 || s.y < 90 || s.x + s.w > WORLD.width - 90 || s.y + s.h > WORLD.height - 130) return null;
    if (circleHitsRect(lz.x, lz.y, lz.radius + 64, s)) return null;
    if (themeStructures.some((p) => rectsOverlap(s, p, opts.gap ?? 2))) return null;
    s.id = `s-${type}-${themeStructures.length + 1}`;
    themeStructures.push(s);
    return s;
  };
  const theme = build(rng, themeStructures, terrain, themePlace);
  const anchors = reserveAnchors(theme.anchors, objectiveCount);
  // Validate structures against the final anchor list; drop only ones that crowd an objective.
  for (const s of themeStructures) {
    if (anchors.some((a) => circleHitsRect(a.x, a.y, 86, s))) continue;
    if (circleHitsRect(lz.x, lz.y, lz.radius + 64, s)) continue;
    structures.push({ ...s, id: `structure-${structures.length + 1}` });
  }
  const path = theme.path || null;
  const rockAt = makeRockFactory(rocks, anchors, lz, structures, terrain, path);
  if (path) {
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, ay] = path[i], [bx, by] = path[i + 1];
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const steps = Math.max(1, Math.round(len / 115));
      for (const side of [-1, 1]) {
        for (let k = 0; k <= steps; k++) {
          const f = k / steps, off = 190 + rng() * 58 + Math.sin(i * 1.7 + k * 0.8) * 22;
          rockAt(ax + dx * f + nx * side * off, ay + dy * f + ny * side * off, 40 + rng() * 15, rng, { clearance: 105 });
        }
      }
    }
  }
  // Scatter additional natural cover and rock fields outside routes and built structures.
  const targetRocks = { 'bleeding-seam': 56, bellworks: 30, 'caldera-cistern': 34, 'crown-rootworks': 38 }[layout] || 32;
  for (let i = 0; i < 240 && rocks.length < targetRocks; i++) {
    const x = 120 + rng() * (WORLD.width - 240);
    const y = 120 + rng() * (WORLD.height - 360);
    const r = 32 + rng() * 18;
    if (pointInRect(x, y, lz, lz.radius + 180)) continue;
    if (terrain.some((z) => (z.kind === 'bridge' || z.kind === 'channel') && pointInRect(x, y, z, r + 24))) continue;
    rockAt(x, y, r, rng, { clearance: 108 });
  }

  // Biome-flavoured floor decoration, kept off structures/objectives/routes.
  const decor = [];
  for (let attempt = 0; attempt < 80 && decor.length < 34; attempt++) {
    const x = 150 + rng() * (WORLD.width - 300), y = 150 + rng() * (WORLD.height - 340);
    if (pointInRect(x, y, lz, lz.radius + 100)) continue;
    if (anchors.some((a) => Math.hypot(x - a.x, y - a.y) < 110)) continue;
    if (rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + 48)) continue;
    if (structures.some((s) => circleHitsRect(x, y, 32, s))) continue;
    if (terrain.some((z) => (z.kind === 'channel' || z.kind === 'bridge') && pointInRect(x, y, z))) continue;
    if (path && distanceToPath(path, x, y) < 70) continue;
    decor.push({ x: Math.round(x), y: Math.round(y), size: 34 + Math.round(rng() * 9) });
  }

  const terrainAt = (x, y) => {
    let bridge = false, mult = 1, kind = null;
    for (const z of terrain) {
      if (!pointInRect(x, y, z)) continue;
      kind = z.kind;
      if (z.kind === 'bridge') bridge = true;
      else mult *= z.speedMult ?? 1;
    }
    return { kind, speedMult: bridge ? 1 : mult };
  };
  const isOpen = (x, y, radius) => {
    if (x < WORLD.margin + radius || y < WORLD.margin + radius || x > WORLD.width - WORLD.margin - radius || y > WORLD.height - WORLD.margin - radius) return false;
    if (Math.hypot(x - lz.x, y - lz.y) < lz.radius + radius + 30) return false;
    if (rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + radius + 10)) return false;
    if (structures.some((s) => circleHitsRect(x, y, radius + 10, s))) return false;
    if (anchors.some((a) => Math.hypot(x - a.x, y - a.y) < radius + 78)) return false;
    const t = terrainAt(x, y);
    return t.kind !== 'channel';
  };
  const poiSpot = () => {
    for (let attempt = 0; attempt < 500; attempt++) {
      const x = 170 + rng() * (WORLD.width - 340), y = 170 + rng() * (WORLD.height - 420);
      if (!isOpen(x, y, 28)) continue;
      if (decor.some((d) => Math.hypot(x - d.x, y - d.y) < 58)) continue;
      if (pois.some((p) => Math.hypot(x - p.x, y - p.y) < 180)) continue;
      return { x: Math.round(x), y: Math.round(y) };
    }
    return { x: 520, y: 1900 };
  };
  const pois = [];
  const clutchHp = { recruit: 70, standard: 90, veteran: 110, legend: 130 }[difficultyId] || 90;
  for (const def of [
    { kind: 'survey', name: 'Survey Relay', radius: 46, holdTime: 2.2 },
    { kind: 'cache', name: 'Field Cache', radius: 26 },
    { kind: 'clutch', name: 'Brood Clutch', radius: 28, hp: clutchHp },
  ]) {
    const spot = poiSpot();
    pois.push({ id: `poi-${pois.length + 1}`, ...def, ...spot, done: false, hitFlash: 0 });
  }

  const hazards = [];
  for (const kind of (WORLD_HAZARDS[id] || [])) {
    const def = HAZARD_DEFS[kind];
    if (!def) continue;
    for (let attempt = 0; attempt < 420; attempt++) {
      const x = 190 + rng() * (WORLD.width - 380), y = 180 + rng() * (WORLD.height - 450);
      if (Math.hypot(x - lz.x, y - lz.y) < lz.radius + def.radius + 90) continue;
      if (anchors.some((a) => Math.hypot(x - a.x, y - a.y) < def.radius + 140)) continue;
      if (rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + def.radius + 22)) continue;
      if (structures.some((s) => circleHitsRect(x, y, def.radius + 16, s))) continue;
      if (pois.some((p) => Math.hypot(x - p.x, y - p.y) < p.radius + def.radius + 65)) continue;
      if (hazards.some((h) => Math.hypot(x - h.x, y - h.y) < h.radius + def.radius + 80)) continue;
      const t = terrainAt(x, y);
      if (t.kind === 'channel' || t.kind === 'bridge') continue;
      hazards.push({ id: `hazard-${hazards.length + 1}`, kind, name: def.name, radius: def.radius, x: Math.round(x), y: Math.round(y), phase: Math.round(rng() * (def.period || 60) * 100) / 100 });
      break;
    }
  }

  const enemyPlan = buildEnemyPlan(layout, anchors, structures, rocks, rng, lz, theme.patrolCenters || []);
  const mapProps = buildMapProps(layout, anchors, structures, rocks, terrain, lz, path, hazards, rng);
  return {
    seed, worldId: id, biomeId: world.biome || 'canyon', layoutId: layout,
    mapName: meta.name, mapSubtitle: meta.subtitle,
    width: WORLD.width, height: WORLD.height, margin: WORLD.margin,
    lz, rocks, structures, terrain, decor, objectiveAnchors: anchors, pois, hazards, enemyPlan, wavePlan: enemyPlan.wave,
    path, cliffGates: theme.cliffGates || [], mapProps,
  };
}

function buildMapProps(layout, anchors, structures, rocks, terrain, lz, path, hazards, rng) {
  const pools = {
    'bleeding-seam': ['rock-outcrop', 'dead-tree', 'fern-clump', 'vanguard-banner', 'rubble-pile', 'bone-totem', 'basalt-spires'],
    bellworks: ['barricade', 'rubble-pile', 'vanguard-banner', 'rock-outcrop', 'fern-clump', 'dead-tree'],
    'caldera-cistern': ['basalt-spires', 'rock-outcrop', 'rubble-pile', 'vanguard-banner', 'dead-tree', 'bone-totem'],
    'crown-rootworks': ['bone-totem', 'rock-outcrop', 'dead-tree', 'fern-clump', 'vanguard-banner', 'rubble-pile', 'basalt-spires'],
  };
  const pool = pools[layout] || pools['bleeding-seam'];
  const props = [];
  const fits = (x, y, margin = 0) => {
    if (x < 110 || y < 130 || x > WORLD.width - 110 || y > WORLD.height - 140) return false;
    if (Math.hypot(x - lz.x, y - lz.y) < lz.radius + 90 + margin) return false;
    if (anchors.some((a) => Math.hypot(x - a.x, y - a.y) < 125 + margin)) return false;
    if (rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + 52 + margin)) return false;
    if (structures.some((s) => circleHitsRect(x, y, 38 + margin, s))) return false;
    if (hazards.some((h) => Math.hypot(x - h.x, y - h.y) < h.radius + 70)) return false;
    if (terrain.some((z) => (z.kind === 'channel' || z.kind === 'bridge') && circleHitsRect(x, y, 42, z))) return false;
    if (path && path.length > 1 && distanceToPath(path, x, y) < 78 + margin) return false;
    if (props.some((p) => Math.hypot(x - p.x, y - p.y) < 105 + margin)) return false;
    return true;
  };
  for (let attempt = 0; attempt < 2200 && props.length < 30; attempt++) {
    const x = 150 + rng() * (WORLD.width - 300), y = 180 + rng() * (WORLD.height - 360);
    if (!fits(x, y)) continue;
    const kind = pool[Math.floor(rng() * pool.length)];
    props.push({ kind, x: Math.round(x), y: Math.round(y), flip: rng() > 0.5 });
  }
  // Two deliberate banners flanking the route out of the landing zone.
  for (const side of [-1, 1]) {
    let x = lz.x + side * 175, y = lz.y - 140;
    if (!fits(x, y, -35)) { x = lz.x + side * 230; y = lz.y - 60; }
    if (fits(x, y, -35)) props.push({ kind: 'vanguard-banner', x: Math.round(x), y: Math.round(y), flip: side < 0 });
  }
  return props;
}
