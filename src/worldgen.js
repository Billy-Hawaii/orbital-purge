// ORBITAL PURGE — seeded modular world generator.
// A mission gets a deterministic biome + structural layout + rock/decor grammar.
// The simulation owns the returned world object; rendering and collision read it
// instead of the legacy fixed canyon constants.
import { WORLD, WORLDS, WORLD_ORDER, HAZARD_DEFS, WORLD_HAZARDS } from './config.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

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

export const LAYOUTS = ['basin', 'corridor', 'terraces', 'outpost', 'arena'];

export function layoutFor(worldId, missionId, seed) {
  const world = WORLDS[worldId] || WORLDS[WORLD_ORDER[0]];
  const pool = world.layouts || ['basin'];
  return pool[hashString(`${worldId}|${missionId}|${seed}`) % pool.length];
}

function ringAnchors(count, cx, cy, rx, ry) {
  return Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / count;
    return { x: clamp(cx + Math.cos(a) * rx, 200, WORLD.width - 200), y: clamp(cy + Math.sin(a) * ry, 220, WORLD.height - 380) };
  });
}

function corridorPath() {
  return [[1200, 1260], [1030, 1000], [1240, 760], [1070, 500], [1170, 270]];
}

function pointAlongPath(points, t) {
  const seg = clamp(t, 0, 0.999999) * (points.length - 1);
  const i = Math.floor(seg), f = seg - i;
  const a = points[i], b = points[Math.min(points.length - 1, i + 1)];
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f };
}

function distPointToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / len2, 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

function distanceToPath(points, x, y) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) best = Math.min(best, distPointToSegment(x, y, ...points[i], ...points[i + 1]));
  return best;
}

function canPlaceRock(rock, rocks, anchors, lz, path, layout) {
  if (rock.x < 110 || rock.y < 110 || rock.x > WORLD.width - 110 || rock.y > WORLD.height - 110) return false;
  for (const a of anchors) if (Math.hypot(rock.x - a.x, rock.y - a.y) < rock.r + 122) return false;
  if (Math.hypot(rock.x - lz.x, rock.y - lz.y) < rock.r + lz.radius + 50) return false;
  if (path && distanceToPath(path, rock.x, rock.y) < rock.r + 92) return false;
  for (const r of rocks) if (Math.hypot(rock.x - r.x, rock.y - r.y) < rock.r + r.r + 24) return false;
  return true;
}

function addRock(rocks, x, y, r, rng, anchors, lz, path) {
  const rock = { id: `r${rocks.length}`, x: Math.round(x), y: Math.round(y), r: Math.round(r), size: Math.round(r * 1.75 + rng() * 10) };
  if (canPlaceRock(rock, rocks, anchors, lz, path)) { rocks.push(rock); return true; }
  return false;
}

/**
 * Build a deterministic world definition for one drop.
 * @returns {{seed:number,worldId:string,biomeId:string,layoutId:string,width:number,height:number,margin:number,lz:{x:number,y:number,radius:number},rocks:Array,decor:Array,objectiveAnchors:Array}}
 */
export function generateWorld({
  seed = 0x071b17, worldId = 'kestrel', missionId = 'purge', objectiveCount = 3, layoutId = null, difficultyId = 'standard',
} = {}) {
  const world = WORLDS[worldId] || WORLDS[WORLD_ORDER[0]];
  const id = world.id;
  const layout = LAYOUTS.includes(layoutId) ? layoutId : layoutFor(id, missionId, seed);
  const rng = mulberry32((seed ^ hashString(`${id}|${missionId}|${layout}`) ^ 0x9e3779b9) >>> 0);
  const lz = { x: 1200, y: 1465, radius: 96 };
  const anchors = [];
  const rocks = [];
  let path = null;

  if (layout === 'basin') {
    anchors.push(...ringAnchors(objectiveCount, 1200, 815, 440, 300));
    for (let i = 0; i < 15; i++) addRock(rocks, 180 + rng() * 2040, 150 + rng() * 1150, 34 + rng() * 13, rng, anchors, lz, null);
  } else if (layout === 'corridor') {
    path = corridorPath();
    for (let i = 0; i < objectiveCount; i++) anchors.push(pointAlongPath(path, (i + 0.35) / (objectiveCount + 0.2)));
    // Two walls follow the canyon spine; rocks outside the spine add visual depth.
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, ay] = path[i], [bx, by] = path[i + 1];
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      for (const side of [-1, 1]) {
        const steps = Math.max(1, Math.round(len / 95));
        for (let k = 0; k <= steps; k++) {
          const f = k / steps, off = 170 + rng() * 50;
          addRock(rocks, ax + dx * f + nx * side * off, ay + dy * f + ny * side * off, 39 + rng() * 11, rng, anchors, lz, path);
        }
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = rng() * TAU, radial = 520 + rng() * 480;
      const x = clamp(1200 + Math.cos(a) * radial, 160, WORLD.width - 160), y = clamp(820 + Math.sin(a) * radial, 160, WORLD.height - 360);
      addRock(rocks, x, y, 36 + rng() * 12, rng, anchors, lz, path);
    }
  } else if (layout === 'terraces') {
    const candidates = [{ x: 720, y: 430 }, { x: 1660, y: 520 }, { x: 760, y: 900 }, { x: 1640, y: 990 }];
    anchors.push(...candidates.slice(0, objectiveCount));
    // Two broken terrace walls with a single winding gate per line.
    for (const wall of [{ y: 640, gap: 880 + rng() * 440 }, { y: 1130, gap: 720 + rng() * 640 }]) {
      for (let x = 140; x <= WORLD.width - 140; x += 90) {
        if (Math.abs(x - wall.gap) < 135) continue;
        addRock(rocks, x + (rng() - 0.5) * 24, wall.y + (rng() - 0.5) * 18, 42 + rng() * 10, rng, anchors, lz, null);
      }
    }
    for (let i = 0; i < 10; i++) addRock(rocks, 160 + rng() * 2080, 160 + rng() * 300, 34 + rng() * 11, rng, anchors, lz, null);
  } else if (layout === 'outpost') {
    const center = { x: 1200, y: 780 };
    const outer = objectiveCount >= 4
      ? [{ x: 550, y: 510 }, { x: 1850, y: 510 }, { x: 1200, y: 1220 }]
      : [{ x: 560, y: 540 }, { x: 1840, y: 540 }];
    anchors.push(center, ...outer.slice(0, objectiveCount - 1));
    // Fortified rock ring around the central objective with a south gate.
    const ringR = 310;
    for (let a = 0; a < TAU; a += 0.13) {
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.42) continue;
      addRock(rocks, center.x + Math.cos(a) * ringR, center.y + Math.sin(a) * ringR, 37 + rng() * 10, rng, anchors, lz, null);
    }
    for (let i = 0; i < 12; i++) {
      const a = rng() * TAU, radial = 450 + rng() * 520;
      addRock(rocks, clamp(1200 + Math.cos(a) * radial, 160, WORLD.width - 160), clamp(800 + Math.sin(a) * radial * 0.72, 150, WORLD.height - 360), 34 + rng() * 12, rng, anchors, lz, null);
    }
  } else {
    // Compact defensive arena: a few cover blocks around a central objective ring.
    anchors.push(...ringAnchors(objectiveCount, 1200, 820, 235, 220));
    const covers = [[980, 620], [1430, 620], [920, 1020], [1480, 1020], [1200, 470], [1200, 1170]];
    for (const [x, y] of covers) addRock(rocks, x + (rng() - 0.5) * 30, y + (rng() - 0.5) * 26, 37 + rng() * 13, rng, anchors, lz, null);
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU + rng() * 0.25, radial = 600 + rng() * 220;
      addRock(rocks, clamp(1200 + Math.cos(a) * radial, 130, WORLD.width - 130), clamp(820 + Math.sin(a) * radial * 0.73, 130, WORLD.height - 330), 38 + rng() * 15, rng, anchors, lz, null);
    }
  }

  // Biome-flavoured landmarks (still the PixelLab spore-pod bitmap for now; later passes
  // replace these with dedicated PixelLab props for each biome/layout).
  const decor = [];
  for (let i = 0; i < 24; i++) {
    const x = 160 + rng() * (WORLD.width - 320), y = 150 + rng() * (WORLD.height - 320);
    if (Math.hypot(x - lz.x, y - lz.y) < lz.radius + 80) continue;
    if (anchors.some((a) => Math.hypot(x - a.x, y - a.y) < 105)) continue;
    if (rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + 42)) continue;
    if (path && distanceToPath(path, x, y) < 55) continue;
    decor.push({ x: Math.round(x), y: Math.round(y), size: 34 + Math.round(rng() * 9) });
  }

  // Three optional POIs per map: survey relay (hold), field cache (walk over)
  // and brood clutch (destructible). They stay off objective anchors and LZ.
  const pois = [];
  const poiSpot = () => {
    for (let attempt = 0; attempt < 240; attempt++) {
      let x, y;
      if (path) {
        const base = pointAlongPath(path, 0.06 + rng() * 0.88);
        x = base.x + (rng() - 0.5) * 110; y = base.y + (rng() - 0.5) * 110;
      } else {
        x = 200 + rng() * (WORLD.width - 400); y = 180 + rng() * (WORLD.height - 580);
      }
      if (x < 140 || x > WORLD.width - 140 || y < 140 || y > WORLD.height - 340) continue;
      if (Math.hypot(x - lz.x, y - lz.y) < lz.radius + 95) continue;
      if (anchors.some((a) => Math.hypot(x - a.x, y - a.y) < 125)) continue;
      if (rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + 62)) continue;
      if (decor.some((d) => Math.hypot(x - d.x, y - d.y) < 58)) continue;
      if (pois.some((p) => Math.hypot(x - p.x, y - p.y) < 170)) continue;
      return { x: Math.round(x), y: Math.round(y) };
    }
    return { x: 560, y: 1120 };
  };
  const clutchHp = { recruit: 70, standard: 90, veteran: 110, legend: 130 }[difficultyId] || 90;
  const poiDefs = [
    { kind: 'survey', name: 'Survey Relay', radius: 46, holdTime: 2.2 },
    { kind: 'cache', name: 'Field Cache', radius: 26 },
    { kind: 'clutch', name: 'Brood Clutch', radius: 28, hp: clutchHp },
  ];
  for (const def of poiDefs) {
    const spot = poiSpot();
    pois.push({ id: `poi-${pois.length + 1}`, ...def, ...spot, done: false, hitFlash: 0 });
  }

  // Seeded environmental hazards. Planet/biome-specific kinds come from
  // WORLD_HAZARDS; each gets a phase so zones don't cycle in lockstep.
  const hazards = [];
  for (const kind of (WORLD_HAZARDS[id] || [])) {
    const def = HAZARD_DEFS[kind];
    if (!def) continue;
    for (let attempt = 0; attempt < 260; attempt++) {
      let x, y;
      if (path) {
        const base = pointAlongPath(path, 0.08 + rng() * 0.84);
        x = base.x + (rng() - 0.5) * 100; y = base.y + (rng() - 0.5) * 100;
      } else {
        x = 230 + rng() * (WORLD.width - 460); y = 200 + rng() * (WORLD.height - 620);
      }
      if (x < 160 || x > WORLD.width - 160 || y < 160 || y > WORLD.height - 360) continue;
      if (Math.hypot(x - lz.x, y - lz.y) < lz.radius + def.radius + 70) continue;
      if (anchors.some((a) => Math.hypot(x - a.x, y - a.y) < def.radius + 130)) continue;
      if (rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + def.radius + 18)) continue;
      if (pois.some((p) => Math.hypot(x - p.x, y - p.y) < p.radius + def.radius + 55)) continue;
      if (hazards.some((h) => Math.hypot(x - h.x, y - h.y) < h.radius + def.radius + 70)) continue;
      hazards.push({
        id: `hazard-${hazards.length + 1}`, kind, name: def.name, radius: def.radius,
        x: Math.round(x), y: Math.round(y), phase: Math.round(rng() * (def.period || 60) * 100) / 100,
      });
      break;
    }
  }

  return {
    seed, worldId: id, biomeId: world.biome || 'canyon', layoutId: layout,
    width: WORLD.width, height: WORLD.height, margin: WORLD.margin,
    lz, rocks, decor, objectiveAnchors: anchors, pois, hazards,
  };
}
