// Non-asserting balance probe: an autopilot plays complete missions with the
// public simulation API. It is not part of the game bundle or the fast unit suite.
import { Game } from '../src/sim.js';
import { LZ, ORBITAL_RADIUS } from '../src/config.js';

export function runBot(seed = 123, { verbose = false, maxTime = 750 } = {}) {
  const g = new Game({ seed });
  const p = g.player;
  let engageTime = 0, orbitCd = 0, resupplyTriedAt = -99;
  const dt = 1 / 60;
  let lastLog = -1;
  while (g.status === 'playing' && g.time < maxTime) {
    g.drainEvents();
    let tx = 0, ty = 0, fire = false, aimX = p.x + Math.cos(p.angle) * 100, aimY = p.y + Math.sin(p.angle) * 100;
    const aliveEnemies = g.enemies.filter((e) => e.alive && e.alerted);
    const near = aliveEnemies.map((e) => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) })).sort((a, b) => a.d - b.d);
    const nearest = near[0] || null;
    const spires = g.getRemainingSpires().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    const dest = spires.length ? spires[0] : LZ;
    const dDest = Math.hypot(dest.x - p.x, dest.y - p.y);
    if (nearest && nearest.d < 520) {
      aimX = nearest.e.x; aimY = nearest.e.y; fire = true;
    } else if (spires.length && dDest < 600) {
      aimX = dest.x; aimY = dest.y; fire = dDest < 480;
    }
    g.setAim(aimX, aimY); g.setFiring(fire);
    if (g.targeting) {
      // Aim target already set; bot calls immediately below when cluster qualifies.
    }
    // Heal.
    if (p.hp < 46 && p.stims > 0) g.useStim();
    // Reload proactively or finish a started reload.
    if (p.ammo === 0 && p.reloadTimer <= 0 && p.reserve > 0) g.startReload();
    else if (p.ammo <= 4 && p.reloadTimer <= 0 && p.reserve > 0 && nearest?.d > 200) g.startReload();
    // Dash away from imminent contact or acid.
    if (p.dashCooldown <= 0) {
      let danger = null;
      for (const a of g.acidShots) { const d = Math.hypot(a.x - p.x, a.y - p.y); if (d < 48) danger = { x: a.x, y: a.y }; }
      if (nearest && nearest.d < 52) danger = { x: nearest.e.x, y: nearest.e.y };
      if (danger) {
        let dx = p.x - danger.x, dy = p.y - danger.y;
        const dl = Math.hypot(dx, dy) || 1;
        g.dash(dx / dl + 0.2, dy / dl);
      }
    }
    // Frag a cluster.
    if (p.grenades > 0) {
      let best = null, bestN = 0;
      for (const c of aliveEnemies) {
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < 80 || d > 255) continue;
        let n = 0;
        for (const o of aliveEnemies) if (Math.hypot(c.x - o.x, c.y - o.y) < 95) n++;
        if (n > bestN) { bestN = n; best = c; }
      }
      if (best && bestN >= 3) g.throwGrenade(best.x, best.y);
    }
    // Orbital when a cluster is worth it and it cannot splash us much.
    if (!g.targeting && g.stratagemCd.orbital <= 0) {
      let best = null, bestN = 0;
      for (const c of aliveEnemies) {
        if (Math.hypot(c.x - p.x, c.y - p.y) < 130) continue;
        let n = 0;
        for (const o of aliveEnemies) if (Math.hypot(c.x - o.x, c.y - o.y) < ORBITAL_RADIUS) n++;
        if (n > bestN) { bestN = n; best = c; }
      }
      if (best && (bestN >= 3 || (bestN >= 2 && g.time > 25))) {
        for (const d of ['up', 'right', 'down']) g.inputArrow(d);
        if (g.targeting) g.callOrbital(best.x, best.y);
      }
    }
    // Resupply when running low.
    if (g.stratagemCd.resupply <= 0 && !g.pendingResupply && (p.reserve + p.ammo < 48 || p.stims === 0 || p.grenades === 0)) {
      for (const d of ['down', 'down', 'up', 'right']) g.inputArrow(d);
    }
    // Call extraction when at the pad after all spires are dead.
    if (!spires.length && !g.extraction.called && dDest < 70) {
      for (const d of ['up', 'up', 'down', 'down']) g.inputArrow(d);
    }
    // Movement.
    let mx = 0, my = 0;
    const towardX = dDest > 1 ? (dest.x - p.x) / dDest : 0;
    const towardY = dDest > 1 ? (dest.y - p.y) / dDest : 0;
    const dangerList = near.filter((n) => n.d < 320);
    if (dangerList.length) {
      let ax = 0, ay = 0, wsum = 0;
      for (const { e, d } of dangerList) {
        if (d < 0.01) continue;
        const w = (320 - d) / 320 * (e.type === 'brute' ? 1.6 : 1);
        ax += (p.x - e.x) / d * w; ay += (p.y - e.y) / d * w; wsum += w;
      }
      const al = Math.hypot(ax, ay) || 1;
      // Kite away, plus an orbit tangent so we do not back straight into a wall.
      mx = ax / al * 1.25 - ay / al * 0.45;
      my = ay / al * 1.25 + ax / al * 0.45;
      if (g.extraction.called) {
        const dL = Math.hypot(LZ.x - p.x, LZ.y - p.y);
        // Stay on the pad side of the fight once extraction is running.
        mx += towardX * (dL > 55 ? 1.15 : 0.25) - (LZ.y - p.y) / Math.max(dL, 1) * 0.4;
        my += towardY * (dL > 55 ? 1.15 : 0.25) + (LZ.x - p.x) / Math.max(dL, 1) * 0.4;
      } else {
        mx += towardX * 0.38; my += towardY * 0.38;
      }
    } else if (dDest > 28) {
      mx = towardX; my = towardY;
    } else if (g.extraction.called) {
      // Small circular movement on the pad while waiting for the dropship.
      mx = -(dest.y - p.y) / 100; my = (dest.x - p.x) / 100;
    }
    // If the immediate desired line runs into a solid, rotate our heading.
    if (mx || my) {
      const len = Math.hypot(mx, my) || 1;
      let ang = Math.atan2(my / len, mx / len);
      for (let k = 0; k < 8; k++) {
        const test = ang + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.65;
        const nx = p.x + Math.cos(test) * (p.radius + 34), ny = p.y + Math.sin(test) * (p.radius + 34);
        if (!g._blocked(nx, ny, p.radius)) { ang = test; break; }
      }
      g.setMove(Math.cos(ang), Math.sin(ang));
    } else g.setMove(0, 0);
    g.step(dt);
    if (verbose && Math.floor(g.time / 10) !== lastLog) {
      lastLog = Math.floor(g.time / 10);
      if (lastLog % 3 === 0) {
        console.log(`t ${g.time.toFixed(0)} hp ${p.hp.toFixed(0)} ammo ${p.ammo}/${p.reserve} kill ${g.stats.kills} enemies ${g.enemies.length} alive ${aliveEnemies.length} spires ${g.getRemainingSpires().length} pos ${p.x.toFixed(0)},${p.y.toFixed(0)} ex ${g.extraction.called}/${g.extraction.dropshipArrived}`);
      }
    }
  }
  return { result: g.result, status: g.status, time: g.time, reason: g.endReason, stats: g.stats, player: g.player, extraction: g.extraction };
}

if (process.argv[1]?.endsWith('balance-probe.mjs')) {
  for (const seed of [1, 2, 3, 11, 42]) {
    const r = runBot(seed, { verbose: seed === 1 });
    console.log('RESULT', seed, r.result || r.status, r.time.toFixed(1), r.reason || '', 'kills', r.stats.kills, 'spires', r.stats.spiresDestroyed, 'samples', r.stats.samples, 'shots', r.stats.shotsFired, 'hp', Math.round(r.player.hp), 'dmg', Math.round(r.stats.damageTaken));
  }
}
