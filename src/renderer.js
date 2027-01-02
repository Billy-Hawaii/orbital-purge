// ORBITAL PURGE — Canvas 2D pixel renderer.
// Every bitmap sprite comes from the budget PixelLab pack. Terrain, lighting,
// particles, shadows, reticles and the procedural fallback VFX are drawn here.

import {
  PLAYER_DEF, ENEMY_DEFS,
  ARROW_GLYPH, ORBITAL_RADIUS, EXTRACTION_TIME, WEAPON_DEFS, TURRET_DEF,
} from './config.js';
import { mulberry32 } from './sim.js';
import { directionFromAngle } from './directions.js';
import { t as tr } from './i18n.js';
import { MAP_DETAIL } from './map-detail-assets.js';
import { OBJECT_ANIMATIONS } from './object-animation-assets.js';
import { worldToIso, isoToWorld, isoDepth, isoFacing, isoFootprint } from './isometric.js';
import { ISO_FLOORS } from './iso-floor-assets.js';
import { ISO_OBJECT_ANIMATIONS } from './iso-object-animation-assets.js';

const ISO_SCREEN_DIR_ANGLE = { E: 0, SE: Math.PI / 4, S: Math.PI / 2, SW: Math.PI * 3 / 4, W: Math.PI, NW: -Math.PI * 3 / 4, N: -Math.PI / 2, NE: -Math.PI / 4 };
function isoActorDirIndex(pack, worldAngle) {
  // Project the world-space facing through the 2:1 ground plane, then pick the nearest stored bank.
  const p = worldToIso(Math.cos(worldAngle), Math.sin(worldAngle));
  const a = Math.atan2(p.y, p.x);
  let best = 0, bestDiff = Infinity;
  for (let i = 0; i < pack.dirs.length; i++) {
    const target = ISO_SCREEN_DIR_ANGLE[pack.dirs[i]] ?? 0;
    const diff = Math.abs(Math.atan2(Math.sin(a - target), Math.cos(a - target)));
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  }
  return best;
}

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ZOOM = 0.82;

export class Renderer {
  constructor(canvas, minimap, game, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimap;
    this.mctx = minimap.getContext('2d');
    this.game = game;
    this.assets = assets.sprites;
    this.vfxAssets = assets.vfx || {};
    this.isoActors = assets.isoActors || {};
    this.normalAssets = assets.normals || { floor: {}, playerIdle: null };
    this._floorNormalLit = new Map();
    this._playerNormalOverlays = null;
    this.directional = assets.directional || null;
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.quality = 'high';
    this.particleStride = 1;
    this.screenShakeEnabled = true;
    this.zoom = ZOOM;
    this.worldW = game.world.width;
    this.worldH = game.world.height;
    this.lz = game.world.lz;
    const query = new URLSearchParams(window.location.search);
    const legacyTopdown = query.get('topdown') === '1' || query.get('iso') === '0' || window.__ORBITAL_PURGE_TOPDOWN__ === true;
    this.isoMode = window.__ORBITAL_PURGE_ISO__ === true || !legacyTopdown;
    this.debugFootprints = this.isoMode && (query.get('footprints') === '1' || query.get('isoDebug') === '1');
    this._isoBounds = { minX: -this.worldH, maxX: this.worldW, minY: 0, maxY: (this.worldW + this.worldH) / 2 };
    this._screenShake = { x: 0, y: 0 };
    this.camera = this.isoMode ? worldToIso(game.player.x, game.player.y - 40) : { x: game.player.x, y: game.player.y - 40 };
    this.mouse = { sx: 0, sy: 0, inside: false };
    this._rebuildProjectionCaches();
    this.resize();
    this._clampCamera();
  }

  setGame(game) {
    this.game = game;
    this.worldW = game.world.width;
    this.worldH = game.world.height;
    this.lz = game.world.lz;
    this._rebuildProjectionCaches();
    this.camera = this.isoMode ? worldToIso(game.player.x, game.player.y - 40) : { x: game.player.x, y: game.player.y - 40 };
    this.mouse.inside = false;
    this._clampCamera();
  }

  setMouse(sx, sy, inside) {
    this.mouse.sx = sx;
    this.mouse.sy = sy;
    this.mouse.inside = inside;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    // Keep a useful tactical view on the larger 3600 × 2400 battlefields.
    this.zoom = this.isoMode
      ? clamp(Math.min(this.width / 2400, this.height / 1600), 0.42, 0.68)
      : clamp(Math.min(this.width / 1760, this.height / 1100), 0.72, 0.86);
    // Pixel-art ui stays sharp at 1.5× while 2× Retina backing stores are needlessly
    // expensive for the large isometric map. Quality presets trade fill-rate for speed.
    const cap = this.quality === 'performance' ? 1 : this.quality === 'balanced' ? 1.25 : (this.isoMode ? 1.5 : 2);
    this.dpr = Math.min(cap, window.devicePixelRatio || 1);
    const pw = Math.round(this.width * this.dpr), ph = Math.round(this.height * this.dpr);
    if (this.canvas.width !== pw) this.canvas.width = pw;
    if (this.canvas.height !== ph) this.canvas.height = ph;
    this._clampCamera();
  }

  setQuality(quality) {
    this.quality = ['high', 'balanced', 'performance'].includes(quality) ? quality : 'high';
    this.particleStride = this.quality === 'performance' ? 3 : this.quality === 'balanced' ? 2 : 1;
    this.resize();
  }

  _clampCamera() {
    const hw = this.width / (2 * this.zoom), hh = this.height / (2 * this.zoom);
    if (this.isoMode) {
      const b = this._isoBounds;
      const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
      this.camera.x = hw * 2 >= b.maxX - b.minX ? cx : clamp(this.camera.x, b.minX + hw, b.maxX - hw);
      this.camera.y = hh * 2 >= b.maxY - b.minY ? cy : clamp(this.camera.y, b.minY + hh, b.maxY - hh);
    } else {
      this.camera.x = hw * 2 >= this.worldW ? this.worldW / 2 : clamp(this.camera.x, hw, this.worldW - hw);
      this.camera.y = hh * 2 >= this.worldH ? this.worldH / 2 : clamp(this.camera.y, hh, this.worldH - hh);
    }
  }

  screenToWorld(sx, sy) {
    if (this.isoMode) {
      const p = { x: (sx - this.width / 2) / this.zoom + this.camera.x, y: (sy - this.height / 2) / this.zoom + this.camera.y };
      return isoToWorld(p.x, p.y);
    }
    return {
      x: (sx - this.width / 2) / this.zoom + this.camera.x,
      y: (sy - this.height / 2) / this.zoom + this.camera.y,
    };
  }

  worldToScreen(wx, wy) {
    if (this.isoMode) {
      const p = worldToIso(wx, wy);
      return { x: (p.x - this.camera.x) * this.zoom + this.width / 2, y: (p.y - this.camera.y) * this.zoom + this.height / 2 };
    }
    return {
      x: (wx - this.camera.x) * this.zoom + this.width / 2,
      y: (wy - this.camera.y) * this.zoom + this.height / 2,
    };
  }

  _inViewport(wx, wy, margin = 180) {
    const p = this.worldToScreen(wx, wy);
    return p.x >= -margin && p.x <= this.width + margin && p.y >= -margin && p.y <= this.height + margin;
  }

  _rebuildProjectionCaches() {
    if (this.isoMode) {
      // Isometric mode never needs the old top-down 3600×2400 map. Precompose
      // the generated floor and terrain overlay into ONE projected-space canvas
      // so the frame loop only blits a single large bitmap.
      this.map = null;
      this.isoFloor = this._buildIsoFloor();
      const overlay = this.isoFloor ? this._buildIsoTerrain() : null;
      if (this.isoFloor && overlay) this.isoFloor.getContext('2d').drawImage(overlay, 0, 0);
      this.isoMap = this.isoFloor;
      this.isoOverlay = null;
      if (this.isoMap) {
        const mini = document.createElement('canvas'); mini.width = 240; mini.height = 120;
        const mc = mini.getContext('2d'); mc.imageSmoothingEnabled = false; mc.drawImage(this.isoMap, 0, 0, 240, 120);
        this.isoMini = mini;
      } else this.isoMini = null;
    } else {
      this.isoFloor = null; this.isoMap = null; this.isoOverlay = null;
      this.map = this._buildMap();
    }
  }

  _buildIsoFloor() {
    const floorSet = ISO_FLOORS?.[this.game.world.layoutId];
    const imgs = floorSet?.files?.map((f) => this.assets[f]).filter(Boolean) || [];
    if (!imgs.length) return null;
    const normalSpec = this.normalAssets.floor?.[this.game.world.layoutId];
    const litStrip = normalSpec ? this._floorNormalLightStrip(normalSpec) : null;
    const b = this._isoBounds, W = b.maxX - b.minX, H = b.maxY - b.minY;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#090d15'; x.fillRect(0, 0, W, H); x.imageSmoothingEnabled = false;
    const salt = Array.from(this.game.world.layoutId).reduce((n, ch) => n + ch.charCodeAt(0), 0);
    const tile = 32;
    for (let row = 0; row * tile < this.worldH; row++) {
      for (let col = 0; col * tile < this.worldW; col++) {
        const p = worldToIso((col + 0.5) * tile, (row + 0.5) * tile);
        const h = (((col * 73856093) ^ (row * 19349663) ^ salt) >>> 0);
        const tileIndex = h % imgs.length;
        const img = imgs[tileIndex];
        x.drawImage(img, p.x - b.minX - 32, p.y - b.minY - 32, 64, 64);
        if (litStrip && normalSpec) {
          x.save();
          x.globalCompositeOperation = 'lighter';
          x.globalAlpha = 0.24;
          x.drawImage(litStrip, tileIndex * normalSpec.frame, 0, normalSpec.frame, normalSpec.frame, p.x - b.minX - 32, p.y - b.minY - 32, 64, 64);
          x.restore();
        }
      }
    }
    return c;
  }

  _floorNormalLightStrip(spec) {
    const cached = this._floorNormalLit.get(spec.image);
    if (cached) return cached;
    try {
      const w = spec.image.naturalWidth, h = spec.image.naturalHeight;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(spec.image, 0, 0);
      const image = x.getImageData(0, 0, w, h);
      const d = image.data;
      // OpenGL normal convention: red = right, green = up, blue = toward viewer.
      // A fixed upper-left ambient key light proves the relief on iso ground tiles.
      let lx = -0.48, ly = 0.62, lz = 0.62;
      const ll = Math.hypot(lx, ly, lz); lx /= ll; ly /= ll; lz /= ll;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (!a) continue;
        const nx = d[i] / 127.5 - 1, ny = d[i + 1] / 127.5 - 1, nz = d[i + 2] / 127.5 - 1;
        const diff = Math.max(0, Math.min(1, nx * lx + ny * ly + nz * lz));
        d[i] = 255; d[i + 1] = 197; d[i + 2] = 126; d[i + 3] = Math.round(a * Math.pow(diff, 1.15));
      }
      x.putImageData(image, 0, 0);
      this._floorNormalLit.set(spec.image, c);
      return c;
    } catch {
      this._floorNormalLit.set(spec.image, null);
      return null;
    }
  }

  _ensurePlayerNormalOverlays() {
    if (this._playerNormalOverlays !== null) return this._playerNormalOverlays;
    const spec = this.normalAssets.playerIdle;
    if (!spec?.image?.naturalWidth) { this._playerNormalOverlays = false; return false; }
    try {
      const w = spec.image.naturalWidth, h = spec.image.naturalHeight, frame = spec.frame;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(spec.image, 0, 0);
      const src = x.getImageData(0, 0, w, h).data;
      const overlays = [];
      for (let f = 0; f < spec.frames; f++) {
        const dirs = [];
        for (let k = 0; k < 8; k++) {
          const angle = k * Math.PI / 4;
          let lx = Math.cos(angle), ly = Math.sin(angle), lz = 0.62;
          const ll = Math.hypot(lx, ly, lz); lx /= ll; ly /= ll; lz /= ll;
          const cv = document.createElement('canvas'); cv.width = frame; cv.height = frame;
          const cx = cv.getContext('2d'); const img = cx.createImageData(frame, frame); const out = img.data;
          for (let yy = 0; yy < frame; yy++) {
            for (let xx = 0; xx < frame; xx++) {
              const si = ((yy * w + f * frame + xx) * 4), di = (yy * frame + xx) * 4;
              const a = src[si + 3];
              if (!a) continue;
              const nx = src[si] / 127.5 - 1, ny = src[si + 1] / 127.5 - 1, nz = src[si + 2] / 127.5 - 1;
              const diff = Math.max(0, Math.min(1, nx * lx + ny * ly + nz * lz));
              out[di] = 255; out[di + 1] = 226; out[di + 2] = 164; out[di + 3] = Math.round(a * Math.pow(diff, 1.35));
            }
          }
          cx.putImageData(img, 0, 0); dirs.push(cv);
        }
        overlays.push(dirs);
      }
      this._playerNormalOverlays = overlays;
      return overlays;
    } catch { this._playerNormalOverlays = false; return false; }
  }

  _playerLightDirection(entity) {
    // Vector points from the surface toward the light in normal-map space (y up).
    let vx = -0.48, vy = 0.55;
    const add = (dx, dyUp, weight) => { const d = Math.hypot(dx, dyUp) || 1; vx += dx / d * weight; vy += dyUp / d * weight; };
    if (entity.muzzle > 0 || entity.attackAnimTimer > 0) add(Math.cos(entity.angle), -Math.sin(entity.angle), entity.muzzle > 0 ? 2.0 : 0.7);
    for (const v of this.game.vfx) {
      let weight = 0;
      if (v.kind === 'ember-burst' || v.kind === 'grenadeExplosion' || v.kind === 'spireExplosion' || v.kind === 'orbital') weight = 2.6;
      else if (v.kind === 'upgradeSpark' || v.kind === 'upgradeSlash') weight = 1.2;
      else if (v.kind === 'samplePickup') weight = 0.6;
      else if (v.kind === 'resupplyFlash') weight = 1.0;
      if (!weight) continue;
      const dx = v.x - entity.x, dyUp = -(v.y - entity.y), d = Math.hypot(dx, dyUp);
      if (d > 560) continue;
      const fade = Math.min(1, Math.max(0, 1 - v.age / v.duration));
      add(dx, dyUp, weight * fade / (1 + d / 180));
    }
    const len = Math.hypot(vx, vy);
    if (len < 0.001) return null;
    let idx = Math.round(Math.atan2(vy, vx) / (Math.PI / 4)); idx = ((idx % 8) + 8) % 8;
    return { idx, strength: clamp(len / 1.55, 0.35, 1.35) };
  }

  _drawPlayerNormalLight(ctx, dirIndex, frame, entity, dx, dy, dw, dh) {
    const overlays = this._ensurePlayerNormalOverlays();
    if (!overlays) return;
    const spec = this.normalAssets.playerIdle;
    const normalFrame = dirIndex * spec.framesPerDirection + Math.max(0, Math.min(spec.framesPerDirection - 1, frame));
    const dirs = overlays[normalFrame]; if (!dirs) return;
    const light = this._playerLightDirection(entity); if (!light) return;
    const overlay = dirs[light.idx]; if (!overlay) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 * light.strength;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(overlay, dx, dy, dw, dh);
    ctx.restore();
  }

  _buildIsoTerrain() {
    // Projected-space isometric terrain overlay: roads, lava/water channels, bridges and
    // raised slabs drawn from the authoritative world.terrain rectangles. No top-down
    // map pixels are reused, so the result rotates cleanly with the 2:1 ground plane.
    const b = this._isoBounds, W = b.maxX - b.minX, H = b.maxY - b.minY;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const world = this.game.world, layout = world.layoutId;
    const pal = ({
      'bleeding-seam': { road: 'rgba(119,101,84,0.74)', roadEdge: 'rgba(21,17,22,0.9)', roadLine: 'rgba(255,205,137,0.55)', roadTex: 'rgba(255,228,190,0.08)', plateau: 'rgba(92,85,121,0.78)', plateauEdge: 'rgba(18,14,28,0.95)', plateauHi: 'rgba(216,194,224,0.62)', channel: 'rgba(28,32,51,0.9)', channelGlow: 'rgba(255,154,93,0.85)', bridge: 'rgba(117,97,78,0.96)' },
      bellworks: { road: 'rgba(143,82,52,0.7)', roadEdge: 'rgba(28,17,16,0.92)', roadLine: 'rgba(255,190,112,0.58)', roadTex: 'rgba(255,218,172,0.09)', plateau: 'rgba(127,79,58,0.8)', plateauEdge: 'rgba(26,15,15,0.95)', plateauHi: 'rgba(255,188,128,0.58)', channel: 'rgba(34,24,25,0.92)', channelGlow: 'rgba(255,143,75,0.85)', bridge: 'rgba(121,105,87,0.96)' },
      'caldera-cistern': { road: 'rgba(91,76,77,0.7)', roadEdge: 'rgba(19,13,16,0.92)', roadLine: 'rgba(255,197,130,0.55)', roadTex: 'rgba(255,224,190,0.08)', plateau: 'rgba(100,72,67,0.8)', plateauEdge: 'rgba(22,14,17,0.95)', plateauHi: 'rgba(255,195,142,0.55)', channel: 'rgba(24,34,48,0.95)', channelGlow: 'rgba(255,164,79,0.9)', bridge: 'rgba(123,104,86,0.96)' },
      'crown-rootworks': { road: 'rgba(99,67,82,0.72)', roadEdge: 'rgba(20,11,21,0.92)', roadLine: 'rgba(255,168,196,0.55)', roadTex: 'rgba(255,218,235,0.08)', plateau: 'rgba(83,55,83,0.8)', plateauEdge: 'rgba(19,10,22,0.95)', plateauHi: 'rgba(222,168,238,0.55)', channel: 'rgba(57,27,59,0.94)', channelGlow: 'rgba(225,128,255,0.86)', bridge: 'rgba(107,82,103,0.96)' },
    })[layout] || {};
    const toCanvas = (wx, wy, dy = 0) => { const p = worldToIso(wx, wy); return [p.x - b.minX, p.y - b.minY + dy]; };
    const rectPts = (z, pad = 0, dy = 0) => [[z.x + pad, z.y + pad], [z.x + z.w - pad, z.y + pad], [z.x + z.w - pad, z.y + z.h - pad], [z.x + pad, z.y + z.h - pad]].map(([px, py]) => toCanvas(px, py, dy));
    const path = (pts) => { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.closePath(); };
    const fill = (pts, style) => { path(pts); x.fillStyle = style; x.fill(); };
    const stroke = (pts, style, width = 1, dash = []) => { x.save(); path(pts); x.strokeStyle = style; x.lineWidth = width; x.lineJoin = 'round'; x.setLineDash(dash); x.stroke(); x.restore(); };
    const line = (a, b, style, width = 1, dash = []) => { x.save(); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.strokeStyle = style; x.lineWidth = width; x.lineCap = 'round'; x.setLineDash(dash); x.stroke(); x.restore(); };
    if (Array.isArray(world.path) && world.path.length > 1) {
      const pts = world.path.map(([px, py]) => toCanvas(px, py));
      const trail = (style, width, dash = []) => { x.save(); x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.strokeStyle = style; x.lineWidth = width; x.lineJoin = 'round'; x.lineCap = 'round'; x.setLineDash(dash); x.stroke(); x.restore(); };
      trail('rgba(15,12,20,0.46)', 15); trail('rgba(214,157,112,0.25)', 7); trail('rgba(255,207,145,0.55)', 1.5, [8, 13]);
    }
    const order = { highGround: 0, road: 1, channel: 2, bridge: 3 };
    for (const z of (world.terrain || []).slice().sort((a, b2) => (order[a.kind] ?? 0) - (order[b2.kind] ?? 0))) {
      const top = rectPts(z), horizontal = z.w >= z.h;
      if (z.kind === 'highGround') {
        // Extrude downward in screen space; the top face stays exactly on the world footprint.
        fill(rectPts(z, 0, 12), 'rgba(8,6,14,0.6)');
        fill(top, pal.plateau);
        stroke(top, pal.plateauEdge, 3.5);
        x.save(); path(rectPts(z, 6)); x.clip(); x.globalAlpha = 0.5;
        for (let d = 0; d < z.w + z.h; d += 26) {
          line(toCanvas(z.x + d, z.y), toCanvas(z.x + d - Math.min(z.h, 120), z.y + Math.min(z.h, 120)), pal.roadTex, 1.5);
        }
        x.restore(); stroke(rectPts(z, 7), pal.plateauHi, 1.6);
      } else if (z.kind === 'road') {
        fill(top, pal.road); stroke(top, pal.roadEdge, 3.2);
        x.save(); path(top); x.clip();
        if (horizontal) for (let yy = z.y + 7; yy < z.y + z.h - 3; yy += 13) line(toCanvas(z.x, yy), toCanvas(z.x + z.w, yy), pal.roadTex, 1);
        else for (let xx = z.x + 7; xx < z.x + z.w - 3; xx += 13) line(toCanvas(xx, z.y), toCanvas(xx, z.y + z.h), pal.roadTex, 1);
        x.restore();
        stroke(rectPts(z, 6), pal.roadLine, 1.4, [8, 10]);
        if (horizontal) line(toCanvas(z.x + 9, z.y + z.h / 2), toCanvas(z.x + z.w - 9, z.y + z.h / 2), pal.roadLine, 1.7, [9, 12]);
        else line(toCanvas(z.x + z.w / 2, z.y + 9), toCanvas(z.x + z.w / 2, z.y + z.h - 9), pal.roadLine, 1.7, [9, 12]);
      } else if (z.kind === 'channel') {
        fill(top, pal.channel); stroke(top, 'rgba(18,11,18,0.96)', 5); stroke(rectPts(z, 5), pal.channelGlow, 2.2);
        x.save(); path(top); x.clip();
        if (horizontal) for (let yy = z.y + 13; yy < z.y + z.h - 5; yy += 18) line(toCanvas(z.x + 4, yy), toCanvas(z.x + z.w - 4, yy), 'rgba(255,225,175,0.14)', 1.2, [12, 17]);
        else for (let xx = z.x + 13; xx < z.x + z.w - 5; xx += 18) line(toCanvas(xx, z.y + 4), toCanvas(xx, z.y + z.h - 4), 'rgba(255,225,175,0.14)', 1.2, [12, 17]);
        x.restore();
        if (horizontal) line(toCanvas(z.x + 14, z.y + z.h / 2), toCanvas(z.x + z.w - 14, z.y + z.h / 2), pal.channelGlow, 1.5, [12, 16]);
        else line(toCanvas(z.x + z.w / 2, z.y + 14), toCanvas(z.x + z.w / 2, z.y + z.h - 14), pal.channelGlow, 1.5, [12, 16]);
      } else if (z.kind === 'bridge') {
        fill(rectPts(z, 0, 5), 'rgba(5,5,10,0.55)');
        fill(top, pal.bridge); stroke(top, 'rgba(18,14,18,0.94)', 3); stroke(rectPts(z, 5), 'rgba(255,220,167,0.62)', 1.5);
        x.save(); path(top); x.clip();
        if (horizontal) for (let xx = z.x + 9; xx < z.x + z.w - 3; xx += 17) line(toCanvas(xx, z.y + 4), toCanvas(xx, z.y + z.h - 4), 'rgba(35,25,26,0.45)', 1.6);
        else for (let yy = z.y + 9; yy < z.y + z.h - 3; yy += 17) line(toCanvas(z.x + 4, yy), toCanvas(z.x + z.w - 4, yy), 'rgba(35,25,26,0.45)', 1.6);
        x.restore();
      }
    }
    // Mark cliff-gate thresholds as bright passable strips on the slab edge.
    for (const gate of world.cliffGates || []) {
      const gp = rectPts(gate, 5);
      fill(gp, 'rgba(190,255,112,0.13)'); stroke(gp, 'rgba(214,255,154,0.55)', 1.4, [7, 7]);
    }
    return c;
  }

  // ── Procedural alien-canyon terrain ─────────────────────────────────────
  _buildMap() {
    const W = this.worldW, H = this.worldH;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const rnd = mulberry32(0x51c7e);
    const world = this.game.world;
    const layout = world.layoutId;
    const base = x.createLinearGradient(0, 0, W * 0.2, H);
    base.addColorStop(0, layout === 'caldera-cistern' ? '#1a141b' : '#151226');
    base.addColorStop(0.4, layout === 'bellworks' ? '#231d1b' : '#1b1830');
    base.addColorStop(0.72, layout === 'crown-rootworks' ? '#211a1c' : '#161b29');
    base.addColorStop(1, '#101923');
    x.fillStyle = base;
    x.fillRect(0, 0, W, H);
    const baseArt = { 'bleeding-seam': 'mapTerrainSeam', bellworks: 'mapTerrainFoundry', 'caldera-cistern': 'mapTerrainCaldera', 'crown-rootworks': 'mapTerrainRoot' }[layout];
    const cliffSet = MAP_DETAIL.tilesets?.[layout] || null;
    const cliffTiles = cliffSet?.tiles || [];
    const pureTerrainTile = (terrainName) => cliffTiles.find((tile) => Object.values(tile.corners || {}).every((c) => c === terrainName)
      && Object.values(tile.pattern_4x4 || {}).every((row) => row.every((v) => v === 255 || v === (terrainName === 'upper' ? 1 : 0))));
    const detailLower = pureTerrainTile('lower'), detailUpper = pureTerrainTile('upper');
    const baseTile = detailLower ? this.assets[detailLower.file] : this.assets[baseArt];
    if (baseTile) {
      const basePattern = x.createPattern(baseTile, 'repeat');
      if (basePattern) { x.save(); x.globalAlpha = 0.92; x.fillStyle = basePattern; x.fillRect(0, 0, W, H); x.restore(); }
    }
    const patches = ['rgba(70,49,85,0.16)', 'rgba(45,69,76,0.16)', 'rgba(77,58,52,0.12)', 'rgba(24,54,45,0.15)', 'rgba(5,10,18,0.2)'];
    for (let i = 0; i < (baseTile ? 140 : 460); i++) {
      x.beginPath();
      x.ellipse(rnd() * W, rnd() * H, 40 + rnd() * 250, 20 + rnd() * 150, rnd() * TAU, 0, TAU);
      x.fillStyle = patches[Math.floor(rnd() * patches.length)];
      x.fill();
    }
    for (let i = 0; i < (baseTile ? 3600 : 12500); i++) {
      const px = rnd() * W, py = rnd() * H;
      x.fillStyle = rnd() > 0.52 ? 'rgba(217,168,137,0.055)' : 'rgba(3,7,14,0.18)';
      x.fillRect(px, py, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // The Bleeding Seam has an explicit winding service trail; other themes
    // derive their routes from the road/channel/bridge terrain below.
    if (Array.isArray(world.path) && world.path.length > 1) {
      const stroke = (w, color, dash = []) => {
        x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
        x.strokeStyle = color; x.lineWidth = w; x.setLineDash(dash);
        x.beginPath(); x.moveTo(world.path[0][0], world.path[0][1]);
        for (let i = 1; i < world.path.length; i++) x.lineTo(world.path[i][0], world.path[i][1]);
        x.stroke(); x.restore();
      };
      stroke(58, 'rgba(75,52,60,0.34)');
      stroke(34, 'rgba(138,97,77,0.16)');
      stroke(2, 'rgba(255,177,107,0.24)', [10, 16]);
    }
    const terrain = world.terrain || [];
    const order = { highGround: 0, road: 1, channel: 2, bridge: 3 };
    const inCliffHighGround = (px, py) => terrain.some((zone) => zone.kind === 'highGround' && px >= zone.x && px <= zone.x + zone.w && py >= zone.y && py <= zone.y + zone.h);
    const chooseCliffTile = (desired) => {
      let best = null, penaltyBest = 99;
      for (const tile of cliffTiles) {
        let penalty = 0, ok = true;
        for (const dir of ['NW', 'NE', 'SW', 'SE']) {
          const actual = tile.corners?.[dir];
          if (actual === desired[dir]) continue;
          if (actual === 'transition') { penalty++; continue; }
          ok = false; break;
        }
        if (ok && penalty < penaltyBest) { best = tile; penaltyBest = penalty; }
      }
      return best || (Object.values(desired).every((v) => v === 'upper') ? detailUpper : detailLower);
    };
    const paintTile = (img, z) => {
      if (!img) return false;
      const pattern = x.createPattern(img, 'repeat');
      if (!pattern) return false;
      x.save(); x.beginPath(); x.rect(z.x, z.y, z.w, z.h); x.clip();
      x.fillStyle = pattern; x.fillRect(z.x, z.y, z.w, z.h); x.restore();
      return true;
    };
    const roadTile = this.assets.mapRouteRoad, lavaTile = this.assets.mapTerrainLava, bridgeTile = this.assets.mapRouteBridge;
    const inRoadZone = (px, py) => terrain.some((zone) => zone.kind === 'road' && px >= zone.x && px <= zone.x + zone.w && py >= zone.y && py <= zone.y + zone.h);
    const roadAutotile = new Map();
    if (MAP_DETAIL.roads) {
      for (const [key, rule] of Object.entries(MAP_DETAIL.roads.rules?.tiles || {})) {
        const file = MAP_DETAIL.roads.tiles[key];
        if (file && !roadAutotile.has(rule.mask)) roadAutotile.set(rule.mask, file);
      }
    }
    for (const z of terrain.slice().sort((a, b) => (order[a.kind] ?? 0) - (order[b.kind] ?? 0))) {
      if (z.kind === 'highGround') {
        if (cliffTiles.length) {
          const cell = 32;
          const x0 = Math.floor(z.x / cell) * cell, x1 = Math.ceil((z.x + z.w) / cell) * cell;
          const y0 = Math.floor(z.y / cell) * cell, y1 = Math.ceil((z.y + z.h) / cell) * cell;
          for (let gy = y0; gy < y1; gy += cell) {
            for (let gx = x0; gx < x1; gx += cell) {
              const desired = {
                NW: inCliffHighGround(gx, gy) ? 'upper' : 'lower', NE: inCliffHighGround(gx + cell, gy) ? 'upper' : 'lower',
                SW: inCliffHighGround(gx, gy + cell) ? 'upper' : 'lower', SE: inCliffHighGround(gx + cell, gy + cell) ? 'upper' : 'lower',
              };
              if (Object.values(desired).every((v) => v === 'lower')) continue;
              const tile = chooseCliffTile(desired);
              const img = tile && this.assets[tile.file];
              if (img) x.drawImage(img, gx, gy, cell, cell);
            }
          }
          x.strokeStyle = 'rgba(12,9,14,0.42)'; x.lineWidth = 3; x.strokeRect(z.x + 1.5, z.y + 1.5, z.w - 3, z.h - 3);
        } else {
          if (baseTile) { x.save(); x.globalAlpha = 0.46; x.fillStyle = x.createPattern(baseTile, 'repeat'); x.fillRect(z.x, z.y, z.w, z.h); x.restore(); }
          x.fillStyle = 'rgba(255,221,170,0.08)'; x.fillRect(z.x, z.y, z.w, z.h);
          x.strokeStyle = 'rgba(20,13,16,0.75)'; x.lineWidth = 7; x.strokeRect(z.x, z.y, z.w, z.h);
          x.strokeStyle = 'rgba(255,204,144,0.42)'; x.lineWidth = 3; x.strokeRect(z.x + 4, z.y + 4, z.w - 8, z.h - 8);
        }
      } else if (z.kind === 'road') {
        if (roadAutotile && inRoadZone(z.x + 8, z.y + 8)) {
          const cell = 32;
          const x0 = Math.floor(z.x / cell) * cell, x1 = Math.ceil((z.x + z.w) / cell) * cell;
          const y0 = Math.floor(z.y / cell) * cell, y1 = Math.ceil((z.y + z.h) / cell) * cell;
          for (let gy = y0; gy < y1; gy += cell) {
            for (let gx = x0; gx < x1; gx += cell) {
              if (!inRoadZone(gx + cell / 2, gy + cell / 2)) continue;
              const mask = (inRoadZone(gx + cell / 2, gy - cell / 2) ? 1 : 0) | (inRoadZone(gx + cell + cell / 2, gy + cell / 2) ? 2 : 0)
                | (inRoadZone(gx + cell / 2, gy + cell + cell / 2) ? 4 : 0) | (inRoadZone(gx - cell / 2, gy + cell / 2) ? 8 : 0);
              const file = mask === 0 ? null : roadAutotile.get(mask);
              const img = file && this.assets[file];
              if (img) x.drawImage(img, gx, gy, cell, cell);
            }
          }
        } else {
          if (!paintTile(roadTile, z)) { x.fillStyle = 'rgba(230,195,140,0.075)'; x.fillRect(z.x, z.y, z.w, z.h); }
          x.strokeStyle = 'rgba(18,13,16,0.7)'; x.lineWidth = 7; x.strokeRect(z.x + 2, z.y + 2, z.w - 4, z.h - 4);
          x.strokeStyle = 'rgba(255,192,125,0.5)'; x.lineWidth = 2; x.setLineDash([11, 13]); x.strokeRect(z.x + 7, z.y + 7, z.w - 14, z.h - 14); x.setLineDash([]);
        }
      } else if (z.kind === 'channel') {
        if (!paintTile(lavaTile, z)) { x.fillStyle = 'rgba(20,14,17,0.9)'; x.fillRect(z.x, z.y, z.w, z.h); }
        x.strokeStyle = 'rgba(17,10,13,0.85)'; x.lineWidth = 14; x.strokeRect(z.x + 5, z.y + 5, z.w - 10, z.h - 10);
        x.strokeStyle = 'rgba(255,139,67,0.75)'; x.lineWidth = 4; x.strokeRect(z.x + 11, z.y + 11, z.w - 22, z.h - 22);
        x.strokeStyle = 'rgba(255,220,145,0.25)'; x.lineWidth = 2; x.setLineDash([15, 16]);
        x.strokeRect(z.x + 17, z.y + 17, z.w - 34, z.h - 34); x.setLineDash([]);
      } else if (z.kind === 'bridge') {
        x.save(); x.beginPath(); x.rect(z.x, z.y, z.w, z.h); x.clip();
        if (bridgeTile) {
          x.translate(z.x + z.w / 2, z.y + z.h / 2);
          if (z.h > z.w * 1.15) { x.rotate(Math.PI / 2); x.drawImage(bridgeTile, -z.h / 2, -z.w / 2, z.h, z.w); }
          else x.drawImage(bridgeTile, -z.w / 2, -z.h / 2, z.w, z.h);
        } else { x.fillStyle = 'rgba(164,131,91,0.9)'; x.fillRect(z.x, z.y, z.w, z.h); }
        x.restore();
        x.strokeStyle = 'rgba(22,16,16,0.86)'; x.lineWidth = 7; x.strokeRect(z.x + 2, z.y + 2, z.w - 4, z.h - 4);
        x.strokeStyle = 'rgba(255,219,160,0.72)'; x.lineWidth = 2; x.strokeRect(z.x + 6, z.y + 6, z.w - 12, z.h - 12);
      }
    }
    // Glowing spawn pools near objectives.
    for (const s of world.objectiveAnchors) {
      const g = x.createRadialGradient(s.x + 28, s.y + 64, 4, s.x + 28, s.y + 64, 90);
      g.addColorStop(0, 'rgba(122,255,78,0.21)');
      g.addColorStop(0.55, 'rgba(62,150,113,0.13)');
      g.addColorStop(1, 'rgba(8,16,20,0)');
      x.fillStyle = g;
      x.beginPath(); x.ellipse(s.x + 28, s.y + 64, 88, 42, -0.15, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(7,13,17,0.7)'; x.lineWidth = 3;
      x.beginPath(); x.ellipse(s.x + 28, s.y + 66, 55, 21, -0.12, 0, TAU); x.stroke();
      x.fillStyle = 'rgba(188,255,83,0.28)'; x.fillRect(s.x + 40, s.y + 64, 3, 6);
      x.fillRect(s.x + 66, s.y + 58, 2, 4);
    }
    // Sector boundary wall.
    x.strokeStyle = 'rgba(255,171,97,0.26)'; x.lineWidth = 3; x.strokeRect(24, 24, W - 48, H - 48);
    x.setLineDash([16, 20]); x.strokeStyle = 'rgba(255,171,97,0.12)'; x.lineWidth = 1.5; x.strokeRect(38, 38, W - 76, H - 76); x.setLineDash([]);
    const rim = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, W * 0.68);
    rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(1,4,10,0.56)');
    x.fillStyle = rim; x.fillRect(0, 0, W, H);
    return c;
  }

  _shadow(ctx, x, y, rx, ry = rx * 0.42) {
    if (this.isoMode) {
      // Runtime contact shadow in screen space (baked pads were removed from the
      // sprites). Two soft ellipses keep actors/props grounded on the 2:1 plane.
      const p = this.worldToScreen(x, y), z = this.zoom;
      ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      if (this.quality !== 'performance') {
        ctx.fillStyle = 'rgba(0,0,0,0.20)';
        ctx.beginPath(); ctx.ellipse(0, 0, Math.max(3, rx * 1.55 * z), Math.max(2, ry * 1.35 * z), 0, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath(); ctx.ellipse(0, 0, Math.max(2, rx * 1.12 * z), Math.max(1.5, ry * 1.02 * z), 0, 0, TAU); ctx.fill();
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 5, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _sprite(ctx, img, x, y, size, alpha = 1, angle = 0, width = null) {
    if (!img) return false;
    const w = width ?? size;
    const h = width ? size * (img.height / img.width) : size;
    if (this.isoMode) {
      const p = this.worldToScreen(x, y);
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      if (angle) ctx.rotate(angle);
      ctx.imageSmoothingEnabled = false;
      const z = this.zoom;
      ctx.drawImage(img, -w * z / 2, -h * z / 2, w * z, h * z);
      ctx.restore();
      return true;
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    return true;
  }

  _billboard(ctx, wx, wy, draw, angle = 0) {
    const p = this.worldToScreen(wx, wy);
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
    if (angle) ctx.rotate(angle);
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    ctx.restore();
  }

  // Directional character art from one compact atlas per character. Each
  // state block has four direction rows (east/south/west/north). Idle holds
  // the generated still plus walk loop; attack and defend hold their own
  // generated frames. Action timers are owned by the deterministic sim.
  _resolveActorState(pack, charKey, entity, walking) {
    const isPlayer = charKey === 'player';
    if (entity.hitAnimTimer > 0 && pack.states.hit) return { state: 'hit', start: entity.hitAnimStart || 0 };
    if (entity.defendAnimTimer > 0 && pack.states.defend) return { state: 'defend', start: entity.defendAnimStart || 0 };
    // Sustained fire keeps attackAnimTimer refreshed. For the player, moving must
    // keep the stride animation instead of freezing into the standing attack pose;
    // the muzzle flash/upper-body telegraph are drawn independently.
    if (walking && isPlayer && pack.states.move) return { state: 'move', start: 0 };
    if (entity.attackAnimTimer > 0 && pack.states.attack) return { state: 'attack', start: entity.attackAnimStart || 0 };
    if (walking && pack.states.move) return { state: 'move', start: 0 };
    return { state: 'idle', start: 0 };
  }

  _drawCharacter(ctx, charKey, entity, x, y, size, alpha = 1) {
    const isoPack = this.isoMode ? this.isoActors?.[charKey] : null;
    const pack = isoPack || this.directional?.[charKey];
    const atlas = pack?.atlas || pack?.image;
    if (!atlas || !pack.states?.idle) return false;
    const dirIndex = isoPack ? isoActorDirIndex(pack, entity.angle) : pack.dirs.indexOf(directionFromAngle(entity.angle));
    if (dirIndex < 0) return false;
    const now = this.game.time;
    const isPlayer = charKey === 'player';
    const walking = isPlayer ? Boolean(entity.moving || entity.dashTimer > 0) : Boolean(entity.moving);
    const phase = isPlayer ? 0 : (entity.wanderPhase || 0);
    let row, column;
    let characterState = '', characterFrame = -1;
    if (pack.slotsPerDirection > 0) {
      // Reanimated atlases pack 30 cells per direction: idle(4), move(6),
      // attack(8), defend(4), hit(4), death(4). Rows are only a storage grid.
      const chosen = this._resolveActorState(pack, charKey, entity, walking);
      const state = chosen.state, start = chosen.start;
      const anim = pack.states[state] || pack.states.idle;
      const fps = anim.fps || pack.fps || 10;
      let frame;
      if (anim.loop) frame = ((Math.floor(now * fps + phase) % anim.frameCount) + anim.frameCount) % anim.frameCount;
      else { const age = Math.max(0, now - (start || 0)); frame = Math.min(anim.frameCount - 1, Math.max(0, Math.floor(age * fps))); }
      characterState = state; characterFrame = frame;
      const slot = dirIndex * pack.slotsPerDirection + anim.slot + frame;
      row = Math.floor(slot / pack.columns);
      column = slot % pack.columns;
    } else {
      const idle = pack.states.idle;
      row = idle.rowStart + dirIndex;
      column = idle.stillColumn;
      let state = 'idle';
      if (entity.defendAnimTimer > 0 && pack.states.defend) state = 'defend';
      else if (entity.attackAnimTimer > 0 && pack.states.attack) state = 'attack';
      if (state === 'idle') {
        if (walking && idle.walkFrameCount > 0) {
          const frame = ((Math.floor(now * idle.fps + phase) % idle.walkFrameCount) + idle.walkFrameCount) % idle.walkFrameCount;
          column = idle.columnStart + frame;
        }
      } else {
        const action = pack.states[state];
        const start = state === 'attack' ? entity.attackAnimStart : entity.defendAnimStart;
        const age = Math.max(0, now - (start || 0));
        const frame = ((Math.floor(age * action.fps) % action.frameCount) + action.frameCount) % action.frameCount;
        row = action.rowStart + dirIndex;
        column = action.columnStart + frame;
      }
    }
    const cell = pack.cell;
    if (this.isoMode) {
      const p = this.worldToScreen(x, y), z = this.zoom;
      const ay = pack.groundAnchor?.y ?? 0.5;
      ctx.save(); ctx.globalAlpha *= alpha; ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      ctx.imageSmoothingEnabled = false;
      const dx = -size * z / 2, dy = -ay * size * z, dw = size * z, dh = size * z;
      ctx.drawImage(atlas, column * cell, row * cell, cell, cell, dx, dy, dw, dh);
      if (isPlayer && characterState === 'idle' && characterFrame >= 0) this._drawPlayerNormalLight(ctx, dirIndex, characterFrame, entity, dx, dy, dw, dh);
      ctx.restore();
      return true;
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(atlas, column * cell, row * cell, cell, cell, x - size / 2, y - size / 2, size, size);
    ctx.restore();
    return true;
  }

  _drawCorpse(ctx, corpse) {
    const isoPack = this.isoMode ? this.isoActors?.[corpse.type] : null;
    const pack = isoPack || this.directional?.[corpse.type];
    const anim = pack?.states?.death;
    const atlas = pack?.atlas || pack?.image;
    if (!atlas || !anim || !pack.slotsPerDirection) return false;
    const dirIndex = isoPack ? isoActorDirIndex(pack, corpse.angle) : pack.dirs.indexOf(directionFromAngle(corpse.angle));
    if (dirIndex < 0) return false;
    const frame = Math.min(anim.frameCount - 1, Math.max(0, Math.floor(corpse.age * (anim.fps || 9))));
    const slot = dirIndex * pack.slotsPerDirection + anim.slot + frame;
    const row = Math.floor(slot / pack.columns), column = slot % pack.columns, cell = pack.cell;
    const size = corpse.size || cell;
    if (this.isoMode) {
      const p = this.worldToScreen(corpse.x, corpse.y), z = this.zoom;
      const ay = pack.groundAnchor?.y ?? 0.5;
      ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - Math.max(0, corpse.age - (corpse.duration - 0.22)) / 0.22);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(atlas, column * cell, row * cell, cell, cell, -size * z / 2, -ay * size * z, size * z, size * z);
      ctx.restore();
      return true;
    }
    ctx.save();
    ctx.globalAlpha *= Math.max(0, 1 - Math.max(0, corpse.age - (corpse.duration - 0.22)) / 0.22);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(atlas, column * cell, row * cell, cell, cell, corpse.x - size / 2, corpse.y - size / 2, size, size);
    ctx.restore();
    return true;
  }

  _drawObjectClip(ctx, key, x, y, size, state = 'idle', alpha = 1, angle = 0, phase = 0, age = null) {
    const clip = (this.isoMode ? ISO_OBJECT_ANIMATIONS?.[key] : null) || OBJECT_ANIMATIONS[key];
    const img = clip && this.assets[clip.image];
    if (!img) return false;
    const anim = clip.states[state] || clip.states.idle;
    if (!anim) return false;
    const fps = anim.fps || 8;
    let frame;
    if (anim.loop) frame = ((Math.floor((this.game.time + phase) * fps) % anim.frameCount) + anim.frameCount) % anim.frameCount;
    else frame = Math.min(anim.frameCount - 1, Math.max(0, Math.floor(Math.max(0, age || 0) * fps)));
    const slot = anim.slot + frame;
    const sx = (slot % clip.columns) * clip.frameWidth, sy = Math.floor(slot / clip.columns) * clip.frameHeight;
    if (this.isoMode) {
      const p = this.worldToScreen(x, y), z = this.zoom, ay = clip.groundAnchor?.y ?? 0.5;
      ctx.save(); ctx.globalAlpha *= alpha; ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      if (angle) ctx.rotate(angle);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, sx, sy, clip.frameWidth, clip.frameHeight, -size * z / 2, -ay * size * z, size * z, size * z);
      ctx.restore();
      return true;
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, sx, sy, clip.frameWidth, clip.frameHeight, -size / 2, -size / 2, size, size);
    ctx.restore();
    return true;
  }

  _bar(ctx, x, y, w, h, frac, color) {
    if (this.isoMode) {
      const p = this.worldToScreen(x, y), z = this.zoom;
      ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y); ctx.scale(z, z);
      ctx.fillStyle = 'rgba(3,7,12,0.9)'; ctx.fillRect(-w / 2 - 1, -1, w + 2, h + 2);
      ctx.fillStyle = color; ctx.fillRect(-w / 2, 0, w * clamp(frac, 0, 1), h);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(-w / 2, 0, w * clamp(frac, 0, 1), 1);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.fillStyle = 'rgba(3,7,12,0.9)';
    ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x - w / 2, y, w * clamp(frac, 0, 1), 1);
    ctx.restore();
  }

  _worldLabel(ctx, text, wx, wy) {
    if (!this.isoMode) { ctx.fillText(text, wx, wy); return; }
    const p = this.worldToScreen(wx, wy);
    ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  _followCamera(dt) {
    const g = this.game, p = g.player;
    const offX = clamp((g.aim.x - p.x) * 0.13, -72, 72);
    const offY = clamp((g.aim.y - p.y) * 0.13, -54, 54);
    const tx = p.x + offX, ty = p.y + offY;
    const target = this.isoMode ? worldToIso(tx, ty) : { x: tx, y: ty };
    const k = 1 - Math.exp(-dt * 5.5);
    this.camera.x += (target.x - this.camera.x) * k;
    this.camera.y += (target.y - this.camera.y) * k;
    this._clampCamera();
  }

  render(dt = 1 / 60) {
    const g = this.game, ctx = this.ctx;
    this._followCamera(dt);
    const w = this.width, h = this.height;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#080b12';
    ctx.fillRect(0, 0, w, h);
    const shake = this.screenShakeEnabled ? g.shake : 0;
    const sx = Math.sin(g.time * 83.1) * shake, sy = Math.cos(g.time * 67.7) * shake * 0.7;
    ctx.save();
    ctx.translate(w / 2 + sx, h / 2 + sy);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);
    ctx.imageSmoothingEnabled = false;
    if (this.isoMode && this.isoMap) {
      // Blit only the visible sub-rectangle of the 6000×3000 projected map instead
      // of asking the browser to sample the whole canvas every frame.
      const b = this._isoBounds, vw = this.width / this.zoom, vh = this.height / this.zoom;
      const vx = Math.max(0, Math.floor(this.camera.x - vw / 2 - 2 - b.minX));
      const vy = Math.max(0, Math.floor(this.camera.y - vh / 2 - 2 - b.minY));
      const ve = Math.min(this.isoMap.width, Math.ceil(this.camera.x + vw / 2 + 2 - b.minX));
      const vf = Math.min(this.isoMap.height, Math.ceil(this.camera.y + vh / 2 + 2 - b.minY));
      if (ve > vx && vf > vy) ctx.drawImage(this.isoMap, vx, vy, ve - vx, vf - vy, b.minX + vx, b.minY + vy, ve - vx, vf - vy);
    }
    if (this.isoMode) ctx.transform(1, 0.5, -1, 0.5, 0, 0);
    this._screenShake = { x: sx, y: sy };
    if (!this.isoMode) ctx.drawImage(this.map, 0, 0);
    this._drawBiomeGround(ctx);
    this._drawBiomeTint(ctx);
    this._drawGround(ctx);
    this._drawDecals(ctx);
    this._drawWorld(ctx);
    this._drawVfx(ctx);
    this._drawStrikes(ctx);
    this._drawSparks(ctx);
    if (this.isoMode && this.debugFootprints) this._drawIsoFootprints(ctx);
    if (g.extraction.called && g.extraction.dropshipArrived) this._drawDropship(ctx);
    ctx.restore();
    this._screenShake = { x: 0, y: 0 };
    this._drawBiomeAtmosphere(ctx);
    this._drawEdgeMarkers(ctx);
    this._drawCrosshair(ctx);
    this._drawHurtFlash(ctx);
    this._drawSporeFog(ctx);
    this._renderMinimap();
  }

  _drawGround(ctx) {
    const g = this.game;
    ctx.save();
    // Landing pad ring: the original drop zone is also the extraction point.
    const ready = g.extraction.available;
    const called = g.extraction.called;
    const arrived = g.extraction.dropshipArrived;
    const color = arrived ? '#b8ff59' : called ? '#ffb057' : ready ? '#ffb057' : '#6e8894';
    ctx.strokeStyle = color;
    ctx.globalAlpha = ready ? 0.72 : 0.38;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(this.lz.x, this.lz.y, this.lz.radius, g.time * 0.22, g.time * 0.22 + TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = ready ? 0.4 : 0.17;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(this.lz.x, this.lz.y, this.lz.radius - 12, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(this.lz.x, this.lz.y, this.lz.radius + 16, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
    if (ready) {
      const glow = ctx.createRadialGradient(this.lz.x, this.lz.y, 10, this.lz.x, this.lz.y, this.lz.radius + 54);
      glow.addColorStop(0, 'rgba(255,166,82,0.08)');
      glow.addColorStop(1, 'rgba(255,166,82,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(this.lz.x, this.lz.y, this.lz.radius + 54, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  _drawBiomeGround(ctx) {
    const g = this.game;
    const key = {
      canyon: 'groundCanyon', ash: 'groundAsh', volcanic: 'groundVolcanic',
      highlands: 'groundHighlands', tundra: 'groundTundra', jungle: 'groundJungle',
    }[g.biomeDef.id] || 'groundCanyon';
    const img = this.assets[key];
    if (!img) return;
    const pattern = ctx.createPattern(img, 'repeat');
    if (!pattern) return;
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, this.worldW, this.worldH);
    ctx.restore();
  }

  _drawDecals(ctx) {
    const g = this.game;
    for (const d of g.decals || []) {
      if (d.kind === 'blood' && this.assets.bloodPool) {
        this._sprite(ctx, this.assets.bloodPool, d.x, d.y, 70 * d.scale, 0.86, d.angle);
      } else if (d.kind === 'ichor') {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#4f7d38';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, 24 * d.scale, 13 * d.scale, d.angle, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(170,255,92,0.45)';
        for (let i = 0; i < 5; i++) {
          const a = d.angle + i * 1.7;
          ctx.beginPath();
          ctx.arc(d.x + Math.cos(a) * 16 * d.scale, d.y + Math.sin(a) * 8 * d.scale, 2.4 * d.scale, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  _drawWorld(ctx) {
    const g = this.game, a = this.assets;
    // Low ground cover first — biome-specific PixelLab props replace the old generic pod.
    const propKey = { canyon: 'propCanyon', ash: 'propAsh', volcanic: 'propVolcanic', highlands: 'propHighlands', tundra: 'propTundra', jungle: 'propJungle' }[g.biomeDef.id];
    for (const d of this.game.world.decor) {
      if (this._inViewport(d.x, d.y, 190)) this._sprite(ctx, this.assets[propKey] || a.sporePod, d.x, d.y, d.size * 1.52, 0.9);
    }

    // Charge telegraph under everything else so the brute itself stays readable.
    for (const e of g.enemies) {
      if (!e.alive || e.chargeState !== 'windup') continue;
      const pulse = 0.5 + 0.5 * Math.sin(g.time * 25);
      ctx.save();
      ctx.strokeStyle = `rgba(255,116,71,${0.35 + pulse * 0.42})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + e.chargeDir.x * 220, e.y + e.chargeDir.y * 220);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.32 + pulse * 0.25;
      ctx.fillStyle = 'rgba(255,114,64,0.14)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    this._drawBurrowerWarnings(ctx);
    this._drawHazards(ctx);
    this._drawDraftZones(ctx);
    if (!this.isoMode) this._drawStructures(ctx);
    const items = [];
    let culled = 0;
    const add = (x, y, kind, o, margin = 180) => {
      if (!this._inViewport(x, y, margin)) { culled++; return; }
      items.push({ y, kind, o });
    };
    if (this.isoMode) for (const s of this.game.world.structures || []) items.push({ y: isoDepth(s.x + s.w / 2, s.y + s.h), kind: 'structure', o: s, isoStructure: true });
    for (const r of this.game.world.rocks) add(r.x, r.y, 'rock', r, 120);
    for (const p of this.game.world.mapProps || []) add(p.x, p.y, 'prop', p, 170);
    for (const c of g.corpses || []) add(c.x, c.y, 'corpse', c, 170);
    for (const s of g.spires) add(s.x, s.y, 'spire', s, 260);
    items.push({ y: this.lz.y + 8, kind: 'dropPod', o: { x: this.lz.x, y: this.lz.y + 5 } });
    for (const pod of g.supplyPods) add(pod.x, pod.y, 'supplyPod', pod, 170);
    for (const t of g.turrets) add(t.x, t.y, 'turret', t, 170);
    for (const p of g.pickups) add(p.x, p.y, 'pickup', p, 170);
    for (const poi of g.pois) if (!poi.done) add(poi.x, poi.y, 'poi', poi, 240);
    for (const obj of g.dynamicObjects || []) if (obj.alive && obj.enabled !== false) add(obj.x, obj.y, 'dynamicObject', obj, 190);
    for (const e of g.enemies) if (e.alive) add(e.x, e.y, 'enemy', e, 200);
    items.push({ y: g.player.y, kind: 'player', o: g.player });
    const depthOf = (it) => it.isoStructure ? it.y : this.isoMode ? isoDepth(it.o.x, it.o.y) : it.y;
    items.sort((x, y) => depthOf(x) - depthOf(y));
    for (const item of items) {
      if (item.kind === 'rock') this._drawRock(ctx, item.o);
      else if (item.kind === 'prop') this._drawMapProp(ctx, item.o);
      else if (item.kind === 'corpse') this._drawCorpse(ctx, item.o);
      else if (item.kind === 'structure') this._drawStructures(ctx, item.o);
      else if (item.kind === 'spire') this._drawSpire(ctx, item.o);
      else if (item.kind === 'dropPod') this._sprite(ctx, a.dropPod, item.o.x, item.o.y, 82);
      else if (item.kind === 'supplyPod') this._drawSupplyPod(ctx, item.o);
      else if (item.kind === 'turret') this._drawTurret(ctx, item.o);
      else if (item.kind === 'pickup') this._drawPickup(ctx, item.o);
      else if (item.kind === 'poi') this._drawPoi(ctx, item.o);
      else if (item.kind === 'dynamicObject') this._drawDynamicObject(ctx, item.o);
      else if (item.kind === 'enemy') this._drawEnemy(ctx, item.o);
      else this._drawPlayer(ctx, item.o);
    }
    this.lastWorldStats = { drawn: items.length, culled };
  }

  _drawRock(ctx, r) {
    this._shadow(ctx, r.x, r.y + r.r * 0.36, r.r * 0.98, r.r * 0.42);
    const img = this.assets.boulder;
    if (!this._sprite(ctx, img, r.x, r.y, r.size || r.r * 1.8)) {
      ctx.fillStyle = '#3a3448'; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.fill();
    }
  }

  _drawDynamicObject(ctx, obj) {
    const art = obj.art || 'hazardGeyser';
    const size = obj.size || 72;
    const drawn = this._drawObjectClip(ctx, art, obj.x, obj.y, size, obj.state === 'damaged' ? 'damaged' : 'idle', obj.hitFlash > 0 ? 0.82 : 1, 0, obj.x * 0.013);
    if (!drawn) this._sprite(ctx, this.assets.sporePod, obj.x, obj.y, size);
    if (obj.hp < obj.maxHp) this._bar(ctx, obj.x, obj.y - 52, 38, 4, obj.hp / obj.maxHp, obj.kind === 'burning-brazier' ? '#ffd27a' : '#a6f06b');
  }

  _drawDraftZones(ctx) {
    const zones = this.game.draftZones || [];
    if (!zones.length) return;
    const z = this.zoom;
    for (const zone of zones) {
      if (zone.kind !== 'hold' && zone.kind !== 'escort') continue;
      const p = this.worldToScreen(zone.x, zone.y);
      const escort = zone.kind === 'escort';
      ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      ctx.fillStyle = escort ? 'rgba(255,203,120,0.11)' : 'rgba(111,216,223,0.10)';
      ctx.strokeStyle = escort ? 'rgba(255,208,133,0.86)' : 'rgba(126,235,243,0.82)';
      ctx.lineWidth = 2; ctx.setLineDash([9, 7]);
      ctx.beginPath(); ctx.ellipse(0, 0, zone.radius * z, zone.radius * 0.5 * z, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.6; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, 0, zone.radius * 0.55 * z, zone.radius * 0.275 * z, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }

  _drawMapProp(ctx, p) {
    const file = MAP_DETAIL.props?.[p.kind]?.file;
    const img = file && this.assets[file];
    if (!img) return;
    const size = { 'rock-outcrop': 94, 'basalt-spires': 102, 'dead-tree': 80, 'fern-clump': 66, 'vanguard-banner': 54, 'barricade': 94, 'rubble-pile': 78, 'bone-totem': 64 }[p.kind] || 76;
    const h = size * img.naturalHeight / img.naturalWidth;
    this._shadow(ctx, p.x, p.y + h * 0.18, size * 0.36, h * 0.15);
    if (this.isoMode) {
      const z = this.zoom, sp = this.worldToScreen(p.x, p.y);
      ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(sp.x + this._screenShake.x, sp.y + this._screenShake.y);
      if (p.flip) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, -size * z / 2, -h * 0.8 * z, size * z, h * z);
      ctx.restore();
      return;
    }
    ctx.save();
    if (p.flip) { ctx.translate(p.x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -size / 2, p.y - h * 0.8, size, h); }
    else ctx.drawImage(img, p.x - size / 2, p.y - h * 0.8, size, h);
    ctx.restore();
  }

  _drawStructures(ctx, only = null) {
    const structures = this.game.world.structures || [];
    if (!structures.length) return;
    const layout = this.game.world.layoutId;
    const kitKey = { 'bleeding-seam': 'seam', bellworks: 'bellworks', 'caldera-cistern': 'cistern', 'crown-rootworks': 'rootworks' }[layout];
    const kit = MAP_DETAIL.buildings?.[kitKey] || null;
    const useKit = (s) => !this.isoMode && kit && ((layout === 'bellworks' && s.type !== 'cargo-cover') || layout === 'bleeding-seam' || layout === 'caldera-cistern' || (layout === 'crown-rootworks' && s.type === 'root-bastion'));
    const landmarkCore = MAP_DETAIL.landmarks?.['crown-core']?.files?.[0]?.file;
    const landmarkFurnace = MAP_DETAIL.landmarks?.['anvil-furnace']?.files?.[0]?.file;
    const spriteByType = {
      mineworks: 'mapStructureMineworks', 'pump-house': 'mapStructurePump', bunker: 'mapStructureBunker',
      'foundry-hall': 'mapStructureFoundryHall', 'boiler-house': 'mapStructureBoiler', annex: 'mapStructureAnnex',
      gatehouse: 'mapStructureGatehouse', 'cargo-cover': 'mapStructureCargoCover',
      'crown-core': 'mapStructureCrownCore', 'root-bastion': 'mapStructureRootBastion', 'root-wall': 'mapStructureRootWall',
      cistern: 'mapStructureCistern', 'survey-post': 'mapStructureSurvey',
    };
    const styleFor = (type) => {
      if (type === 'foundry-hall' || type === 'boiler-house' || type === 'annex' || type === 'gatehouse') return { body: '#312a2d', edge: '#c5885a', light: 'rgba(255,159,85,0.78)', pattern: 'foundry' };
      if (type === 'cargo-cover') return { body: '#40372d', edge: '#d2a262', light: 'rgba(255,201,115,0.72)', pattern: 'cargo' };
      if (type === 'crown-core' || type === 'root-wall' || type === 'root-bastion') return { body: '#271d2f', edge: '#9c5e7a', light: 'rgba(188,255,113,0.7)', pattern: 'root' };
      if (type === 'cistern') return { body: '#1a2e35', edge: '#6bbdca', light: 'rgba(120,230,255,0.68)', pattern: 'cistern' };
      if (type === 'mineworks') return { body: '#292832', edge: '#b38a62', light: 'rgba(255,179,90,0.78)', pattern: 'mine' };
      if (type === 'survey-post' || type === 'pump-house') return { body: '#1e3035', edge: '#6fb4bb', light: 'rgba(108,233,255,0.66)', pattern: 'pump' };
      return { body: '#232d28', edge: '#89a56d', light: 'rgba(184,255,89,0.65)', pattern: 'bunker' };
    };
    for (const s of only ? [only] : structures.slice().sort((a, b) => (a.y + a.h) - (b.y + b.h))) {
      const st = styleFor(s.type);
      if (useKit(s) && this._drawKitStructure(ctx, s, kit)) {
        if (layout === 'bellworks' && s.type === 'boiler-house' && landmarkFurnace) {
          const img = this.assets[landmarkFurnace];
          if (img) { const size = Math.min(s.w * 0.42, 176); ctx.drawImage(img, s.x + s.w / 2 - size / 2, s.y + 34 - size * 0.32, size, size); }
        }
        continue;
      }
      const sprite = this.assets[s.type === 'crown-core' && landmarkCore ? landmarkCore : spriteByType[s.type]];
      if (sprite) {
        if (this.isoMode) {
          const z = this.zoom, verticalWall = s.type === 'root-wall' && s.h > s.w * 1.15;
          const p = this.worldToScreen(s.x + s.w / 2, verticalWall ? s.y + s.h / 2 : s.y + s.h);
          ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
          ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
          ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, verticalWall ? 0 : -2, s.w * z * 0.4, Math.max(4, s.h * z * 0.12), 0, 0, TAU); ctx.fill();
          ctx.imageSmoothingEnabled = false;
          if (verticalWall) {
            ctx.rotate(Math.PI / 2);
            ctx.drawImage(sprite, -s.h * z / 2, -s.w * z / 2, s.h * z, s.w * z);
          } else ctx.drawImage(sprite, -s.w * z / 2, -s.h * z, s.w * z, s.h * z);
          ctx.restore();
          continue;
        }
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(s.x + 6, s.y + 9, s.w, s.h);
        if (s.type === 'root-wall' && s.h > s.w * 1.15) {
          ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(sprite, -s.h / 2, -s.w / 2, s.h, s.w);
        } else {
          ctx.drawImage(sprite, s.x, s.y, s.w, s.h);
        }
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(s.x + 7, s.y + 10, s.w, s.h);
      ctx.fillStyle = st.body; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = st.edge; ctx.lineWidth = 3; ctx.strokeRect(s.x + 1.5, s.y + 1.5, s.w - 3, s.h - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fillRect(s.x + 6, s.y + 6, s.w - 12, Math.min(9, s.h - 12));
      if (st.pattern === 'foundry') {
        const cols = Math.max(1, Math.floor((s.w - 26) / 32)), rows = Math.max(1, Math.floor((s.h - 28) / 30));
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 4 === 0 ? st.light : 'rgba(255,167,95,0.22)';
          ctx.fillRect(s.x + 16 + c * 32, s.y + 20 + r * 30, 16, 8);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(s.x + 6, s.y + s.h - 12, s.w - 12, 6);
      } else if (st.pattern === 'cargo') {
        ctx.strokeStyle = 'rgba(255,202,126,0.34)'; ctx.lineWidth = 2;
        const step = 18;
        ctx.save(); ctx.beginPath(); ctx.rect(s.x + 5, s.y + 5, s.w - 10, s.h - 10); ctx.clip();
        for (let z = s.x - s.h; z < s.x + s.w; z += step) { ctx.beginPath(); ctx.moveTo(z, s.y); ctx.lineTo(z + s.h, s.y + s.h); ctx.stroke(); }
        ctx.restore();
      } else if (st.pattern === 'root') {
        ctx.strokeStyle = 'rgba(185,108,144,0.34)'; ctx.lineWidth = 2;
        for (let xx = s.x + 16; xx < s.x + s.w - 8; xx += 30) { ctx.beginPath(); ctx.moveTo(xx, s.y + 4); ctx.lineTo(xx + ((xx / 30) % 2 ? 12 : -12), s.y + s.h - 4); ctx.stroke(); }
        ctx.fillStyle = st.light; ctx.globalAlpha = 0.5 + 0.2 * Math.sin(this.game.time * 2 + s.x);
        for (let xx = s.x + 18; xx < s.x + s.w - 8; xx += 46) ctx.fillRect(xx, s.y + s.h / 2 - 2, 5, 5);
        ctx.globalAlpha = 1;
      } else if (st.pattern === 'cistern') {
        ctx.strokeStyle = 'rgba(120,224,241,0.42)'; ctx.lineWidth = 2;
        for (let yy = s.y + 15; yy < s.y + s.h - 6; yy += 16) { ctx.beginPath(); for (let xx = s.x + 8; xx <= s.x + s.w - 8; xx += 14) ctx.lineTo(xx, yy + Math.sin(xx * 0.1 + yy) * 3); ctx.stroke(); }
      } else if (st.pattern === 'mine') {
        ctx.fillStyle = st.light; ctx.globalAlpha = 0.48;
        for (let xx = s.x + 10; xx < s.x + s.w - 10; xx += 28) ctx.fillRect(xx, s.y + s.h - 15, 16, 5);
        ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,190,110,0.25)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(s.x + 10, s.y + 18); ctx.lineTo(s.x + s.w - 10, s.y + 18); ctx.stroke();
      } else if (st.pattern === 'pump') {
        ctx.strokeStyle = 'rgba(113,220,239,0.52)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(s.x + 10, s.y + s.h / 2); ctx.lineTo(s.x + s.w - 10, s.y + s.h / 2); ctx.stroke();
        ctx.fillStyle = st.light;
        for (let xx = s.x + 20; xx < s.x + s.w - 8; xx += 36) { ctx.beginPath(); ctx.arc(xx, s.y + s.h / 2, 3, 0, TAU); ctx.fill(); }
      } else {
        ctx.fillStyle = st.light; ctx.globalAlpha = 0.65;
        for (let xx = s.x + 12; xx < s.x + s.w - 8; xx += 26) ctx.fillRect(xx, s.y + 18, 10, 4);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }

  _drawKitStructure(ctx, s, kit) {
    const parts = kit?.rules?.parts;
    const tiles = kit?.tiles;
    if (!parts || !tiles) return false;
    const fileFor = (id) => (id === null || id === undefined ? null : tiles['tile_' + id]);
    const floorFile = fileFor(parts.floor);
    if (!floorFile || !this.assets[floorFile]) return false;
    const CW = 32, CH = 24;
    const cols = Math.max(2, Math.round(s.w / CW)), rows = Math.max(2, Math.round(s.h / CH));
    const ox = Math.round(s.x + (s.w - cols * CW) / 2), oy = Math.round(s.y + s.h - rows * CH);
    const drawTile = (id, cx, cy) => {
      const file = fileFor(id), img = file && this.assets[file];
      if (!img) return;
      const baseBottom = oy + (cy + 1) * CH;
      ctx.drawImage(img, ox + cx * CW - 10, baseBottom - (img.naturalHeight - 8), img.naturalWidth, img.naturalHeight);
    };
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.26)'; ctx.fillRect(s.x + 7, s.y + 9, s.w, s.h);
    // Floor field.
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) drawTile(parts.floor, i, j);
    const side = parts.sides || {}, corner = parts.corners || {}, doors = parts.doors || {};
    // Boundary walls with a south-facing doorway and a stair outside it.
    const doorCol = Math.floor((cols - 1) / 2);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        if (i !== 0 && i !== cols - 1 && j !== 0 && j !== rows - 1) continue;
        let id;
        if (i === 0 && j === 0) id = corner.NW;
        else if (i === cols - 1 && j === 0) id = corner.NE;
        else if (i === 0 && j === rows - 1) id = corner.SW;
        else if (i === cols - 1 && j === rows - 1) id = corner.SE;
        else if (j === 0) id = side.N;
        else if (j === rows - 1) id = side.S;
        else if (i === 0) id = side.W;
        else id = side.E;
        if (j === rows - 1 && i === doorCol && doors.Sa !== undefined) id = doors.Sa;
        drawTile(id, i, j);
      }
    }
    if (parts.stairs && parts.stairs.length) drawTile(parts.stairs[0], doorCol, rows);
    if (parts.pillar !== undefined && cols >= 5 && rows >= 4) {
      drawTile(parts.pillar, 1, 1);
      drawTile(parts.pillar, cols - 2, 1);
      if (rows >= 6) drawTile(parts.pillar, 1, rows - 2);
    }
    ctx.strokeStyle = 'rgba(14,10,14,0.32)'; ctx.lineWidth = 2; ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
    ctx.restore();
    return true;
  }

  _drawSpire(ctx, s) {
    const kind = s.kind || 'spire';
    if (kind === 'cache') {
      if (!s.alive) return;
      const bob = Math.sin(this.game.time * 3.1 + s.pulse) * 3;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, 42);
      glow.addColorStop(0, 'rgba(108,233,255,0.28)');
      glow.addColorStop(1, 'rgba(108,233,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(s.x, s.y + bob, 42, 0, TAU); ctx.fill();
      ctx.restore();
      this._shadow(ctx, s.x, s.y + 12, 16, 6);
      this._sprite(ctx, this.assets.sample, s.x, s.y - 4 + bob, 48);
      ctx.save();
      ctx.font = '700 9px "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(173,240,255,0.9)';
      this._worldLabel(ctx, `${s.short} // ${tr('SECURE')}`, s.x, s.y - 40);
      ctx.restore();
      return;
    }
    if (kind === 'uplink') {
      const progress = s.alive ? Math.max(0, Math.min(1, s.progress || 0)) : 1;
      const color = s.alive ? '#6ce9ff' : '#b8ff59';
      ctx.save();
      if (s.alive) {
        ctx.globalCompositeOperation = 'lighter';
        const glow = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, s.radius + 46);
        glow.addColorStop(0, 'rgba(108,233,255,0.26)');
        glow.addColorStop(1, 'rgba(108,233,255,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.radius + 46, 0, TAU); ctx.fill();
      }
      ctx.restore();
      this._shadow(ctx, s.x, s.y + 17, 24, 10);
      ctx.save();
      ctx.globalAlpha = s.alive ? 1 : 0.62;
      if (!this._drawObjectClip(ctx, 'dropPod', s.x, s.y, 76, 'idle', 1, 0, s.x * 0.013)) this._sprite(ctx, this.assets.dropPod, s.x, s.y, 76);
      ctx.restore();
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = s.alive ? 'rgba(108,233,255,0.2)' : 'rgba(184,255,89,0.34)';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.radius + 10, 0, TAU); ctx.stroke();
      if (progress > 0) {
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.radius + 10, -Math.PI / 2, -Math.PI / 2 + TAU * progress); ctx.stroke();
        ctx.lineCap = 'butt';
      }
      ctx.font = '700 9px "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      this._worldLabel(ctx, s.alive ? `${s.short}  ${Math.round(progress * 100)}%` : `${s.short} // ${tr('ONLINE')}`, s.x, s.y - 53);
      if (s.alive && progress === 0) {
        ctx.fillStyle = 'rgba(184,233,255,0.62)';
        ctx.font = '700 8px "Cascadia Mono", Consolas, monospace';
        this._worldLabel(ctx, tr('HOLD THE RING'), s.x, s.y + 56);
      }
      ctx.restore();
      return;
    }
    const nest = kind === 'nest';
    const pulse = 0.5 + 0.5 * Math.sin(s.pulse * 2.4);
    const crownNest = Boolean(nest && this.game.campaignMissionId === 'fallow-crown' && this.assets.crownRootNest);
    const size = crownNest ? 108 : nest ? 78 : 102;
    const img = crownNest ? this.assets.crownRootNest : nest ? this.assets.sporePod : this.assets.spire;
    const barY = s.y - (nest ? 54 : 64);
    const barW = nest ? 62 : 78;
    // Ground glow while the organ is alive.
    if (s.alive) {
      ctx.save();
      const glow = ctx.createRadialGradient(s.x, s.y + 12, 8, s.x, s.y + 12, s.radius + (nest ? 34 : 46));
      glow.addColorStop(0, `rgba(156,255,78,${0.13 + pulse * 0.06})`);
      glow.addColorStop(1, 'rgba(156,255,78,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(s.x, s.y + 12, s.radius + (nest ? 34 : 46), 0, TAU); ctx.fill();
      ctx.restore();
    }
    this._shadow(ctx, s.x, s.y + (nest ? 16 : 22), s.radius * (nest ? 0.95 : 1.08), s.radius * (nest ? 0.4 : 0.46));
    if (s.alive) {
      const clipDrawn = kind === 'spire' && this._drawObjectClip(ctx, 'spire', s.x, s.y, size, 'idle', 1, 0, s.x * 0.011);
      if (!clipDrawn) this._sprite(ctx, img, s.x, s.y, size);
      if (s.hitFlash > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.75, s.hitFlash * 5);
        if (!(kind === 'spire' && this._drawObjectClip(ctx, 'spire', s.x, s.y, size, 'idle', 1, 0, s.x * 0.011))) this._sprite(ctx, img, s.x, s.y, size);
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 0.45 + pulse * 0.25;
      ctx.strokeStyle = '#b8ff59';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y + 5, s.radius + 13 + pulse * 4, 0, TAU); ctx.stroke();
      ctx.restore();
      // Core bar and short label.
      this._bar(ctx, s.x, barY, barW, 6, s.hp / s.maxHp, '#b8ff59');
      ctx.save();
      ctx.font = '700 9px "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(224,255,185,0.86)';
      this._worldLabel(ctx, `${s.short}  ${Math.ceil(s.hp)}`, s.x, barY - 7);
      ctx.restore();
    } else {
      // Ruined stump remains in the world as a dark organic crater.
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#21152d';
      ctx.beginPath(); ctx.ellipse(s.x, s.y + 12, nest ? 30 : 46, nest ? 14 : 22, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#472a4c';
      ctx.beginPath(); ctx.ellipse(s.x - 8, s.y + 8, nest ? 16 : 25, nest ? 7 : 11, -0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#82a34e';
      ctx.fillRect(s.x + 10, s.y + 7, nest ? 8 : 12, nest ? 3 : 4);
      ctx.restore();
    }
  }

  _drawSupplyPod(ctx, pod) {
    this._shadow(ctx, pod.x, pod.y + 18, 24, 10);
    const img = this.assets.supplyPod;
    if (!this._drawObjectClip(ctx, 'supplyPod', pod.x, pod.y, 64, 'idle', 1, 0, pod.x * 0.017)) this._sprite(ctx, img, pod.x, pod.y, 64);
    ctx.save();
    ctx.fillStyle = 'rgba(255,189,89,0.85)';
    ctx.fillRect(pod.x - 2, pod.y - 39 - Math.abs(Math.sin(pod.age * 2.8)) * 2, 4, 4);
    ctx.restore();
  }

  _drawPoi(ctx, poi) {
    const pulse = 0.5 + 0.5 * Math.sin(this.game.time * 3 + poi.x * 0.01);
    if (poi.kind === 'survey') {
      ctx.save();
      ctx.fillStyle = `rgba(108,233,255,${0.06 + pulse * 0.05})`;
      ctx.beginPath(); ctx.arc(poi.x, poi.y, poi.radius, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(108,233,255,0.55)';
      ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(poi.x, poi.y, poi.radius, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      if (!this._drawObjectClip(ctx, 'poiSurvey', poi.x, poi.y, 62, 'idle', 0.96, 0, poi.x * 0.013)) this._sprite(ctx, this.assets.poiSurvey || this.assets.supplyPod, poi.x, poi.y, 62, 0.96);
      if (poi.progress > 0) {
        ctx.strokeStyle = '#b8ff59'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(poi.x, poi.y, poi.radius + 7, -Math.PI / 2, -Math.PI / 2 + TAU * poi.progress); ctx.stroke();
      }
      ctx.font = '700 9px "Cascadia Mono", Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = '#baf0ff';
      this._worldLabel(ctx, `${tr(poi.name).toUpperCase()}${poi.active ? ` // ${tr('HOLD')}` : ''}`, poi.x, poi.y - 49);
      ctx.restore();
    } else if (poi.kind === 'cache') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(poi.x, poi.y, 1, poi.x, poi.y, 38);
      glow.addColorStop(0, 'rgba(184,255,89,0.25)'); glow.addColorStop(1, 'rgba(184,255,89,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(poi.x, poi.y, 38, 0, TAU); ctx.fill();
      ctx.restore();
      if (!this._drawObjectClip(ctx, 'poiCache', poi.x, poi.y, 60, 'idle', 0.96, 0, poi.x * 0.013)) this._sprite(ctx, this.assets.poiCache || this.assets.supplyPod, poi.x, poi.y, 60, 0.96);
      ctx.save();
      ctx.font = '700 9px "Cascadia Mono", Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = '#d7ffad'; this._worldLabel(ctx, tr('FIELD CACHE'), poi.x, poi.y - 40);
      ctx.restore();
    } else if (poi.kind === 'clutch') {
      ctx.save();
      ctx.globalAlpha = 0.36 + pulse * 0.15;
      const glow = ctx.createRadialGradient(poi.x, poi.y, 4, poi.x, poi.y, poi.radius + 24);
      glow.addColorStop(0, 'rgba(184,255,89,0.3)'); glow.addColorStop(1, 'rgba(184,255,89,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(poi.x, poi.y, poi.radius + 24, 0, TAU); ctx.fill();
      ctx.restore();
      this._shadow(ctx, poi.x, poi.y + 13, poi.radius * 0.9, poi.radius * 0.4);
      if (!this._drawObjectClip(ctx, 'poiClutch', poi.x, poi.y, 64, 'idle', 1, 0, poi.x * 0.013)) this._sprite(ctx, this.assets.poiClutch || this.assets.sporePod, poi.x, poi.y, 64);
      if (poi.hitFlash > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.75, poi.hitFlash * 5);
        if (!this._drawObjectClip(ctx, 'poiClutch', poi.x, poi.y, 64, 'idle', 1, 0, poi.x * 0.013)) this._sprite(ctx, this.assets.poiClutch || this.assets.sporePod, poi.x, poi.y, 64);
        ctx.restore();
      }
      this._bar(ctx, poi.x, poi.y - 47, 56, 5, Math.max(0, poi.hp / poi.maxHp), '#b8ff59');
      ctx.save();
      ctx.font = '700 9px "Cascadia Mono", Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = '#d7ffad'; this._worldLabel(ctx, tr('BROOD CLUTCH {hp}', { hp: Math.ceil(poi.hp) }), poi.x, poi.y - 54);
      ctx.restore();
    }
  }

  _drawHazards(ctx) {
    const g = this.game;
    for (const h of (g.hazards || [])) {
      const def = h.def;
      if (!def) continue;
      ctx.save();
      const artKey = { geyser: 'hazardGeyser', cryo: 'hazardCryo', spores: 'hazardSpores' }[h.kind];
      if (artKey) {
        if (!this._drawObjectClip(ctx, artKey, h.x, h.y, h.radius * 1.7, 'idle', h.active ? 1 : 0.72, 0, h.x * 0.013) && this.assets[artKey]) this._sprite(ctx, this.assets[artKey], h.x, h.y, h.radius * 1.7, h.active ? 1 : 0.72);
      }
      ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, TAU); ctx.fillStyle = def.color;
      ctx.globalAlpha = h.active ? 0.22 : h.warning ? 0.09 : 0.035; ctx.fill();
      ctx.globalAlpha = h.active ? 0.9 : h.warning ? 0.65 : 0.28;
      ctx.strokeStyle = def.color; ctx.lineWidth = h.active ? 3 : h.warning ? 2 : 1;
      if (!h.active) ctx.setLineDash([8, 9]);
      ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (h.active) {
        ctx.globalAlpha = 0.2 + 0.1 * Math.sin(g.time * 8 + h.x);
        ctx.fillStyle = def.color; ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * 0.65, 0, TAU); ctx.fill();
      } else if (h.warning) {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = def.color; ctx.lineWidth = 2; ctx.setLineDash([3, 7]);
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * 0.8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.globalAlpha = 0.9; ctx.font = '700 9px "Cascadia Mono", Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = def.color;
      this._worldLabel(ctx, `${tr(h.name)}${h.active ? ` // ${tr('ACTIVE')}` : h.warning ? ` // ${tr('WARNING')}` : ''}`, h.x, h.y - h.radius - 8);
      ctx.restore();
    }
  }

  _drawTurret(ctx, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t.age * 5.2);
    this._shadow(ctx, t.x, t.y + 15, 23, 10);
    ctx.save();
    ctx.globalAlpha = 0.42 + pulse * 0.25;
    ctx.strokeStyle = '#6ce9ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(t.x, t.y, 28 + pulse * 2, 0, TAU); ctx.stroke();
    ctx.restore();
    const firing = t.attackAnimTimer > 0;
    if (!this._drawObjectClip(ctx, 'sentinel', t.x, t.y, 80, firing ? 'attack' : 'idle', 1, t.angle, 0, firing ? this.game.time - (t.attackAnimStart || 0) : 0)) this._sprite(ctx, this.assets.sentinel, t.x, t.y, 80, 1, t.angle);
    if (t.muzzle > 0) {
      const mx = t.x + Math.cos(t.angle) * 34, my = t.y + Math.sin(t.angle) * 34;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.9, t.muzzle * 16);
      ctx.fillStyle = '#ffe3a1';
      ctx.beginPath(); ctx.arc(mx, my, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(108,233,255,0.8)';
      ctx.beginPath(); ctx.arc(mx, my, 2, 0, TAU); ctx.fill();
      ctx.restore();
    }
    this._bar(ctx, t.x, t.y - 45, 58, 4, t.life / TURRET_DEF.lifetime, '#6ce9ff');
    ctx.save();
    ctx.font = '700 8px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(184,233,255,0.86)';
    this._worldLabel(ctx, tr('SENTINEL {s}s', { s: Math.ceil(t.life) }), t.x, t.y - 51);
    ctx.restore();
  }

  _drawPickup(ctx, p) {
    const bob = Math.sin(this.game.time * 3.4 + p.age) * 3;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(p.x, p.y + bob, 1, p.x, p.y + bob, 26);
    glow.addColorStop(0, 'rgba(112,236,255,0.25)');
    glow.addColorStop(1, 'rgba(112,236,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y + bob, 26, 0, TAU); ctx.fill();
    ctx.restore();
    this._shadow(ctx, p.x, p.y + 12, 12, 4);
    this._sprite(ctx, this.assets.sample, p.x, p.y - 3 + bob, 38);
  }

  _drawPlayer(ctx, p) {
    const g = this.game;
    const blink = p.invuln > 0 ? 0.58 + 0.34 * Math.sin(g.time * 42) : 1;
    this._shadow(ctx, p.x, p.y + 9, 17, 7);
    if (p.dashTimer > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.33;
      ctx.strokeStyle = '#ffb057'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(p.x - p.dashDir.x * (12 + i * 8), p.y - p.dashDir.y * (12 + i * 8)); ctx.lineTo(p.x - p.dashDir.x * (28 + i * 12), p.y - p.dashDir.y * (28 + i * 12)); ctx.stroke(); }
      ctx.restore();
    }
    const size = 60;
    this._drawCharacter(ctx, 'player', p, p.x, p.y, size, blink);
    if (p.hitFlash > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.7, p.hitFlash * 4);
      this._drawCharacter(ctx, 'player', p, p.x, p.y, size, 1); ctx.restore();
    }
    // Muzzle flash is kept as a crisp pixel star rather than a blur.
    if (p.muzzle > 0) {
      const mx = p.x + Math.cos(p.angle) * 29, my = p.y + Math.sin(p.angle) * 29;
      const flashLength = p.weapon === 'ripper' ? 23 : p.weapon === 'grinder' ? 18 : 15;
      const flashWidth = p.weapon === 'ripper' ? 7 : p.weapon === 'grinder' ? 2.8 : 4;
      ctx.save();
      ctx.translate(mx, my); ctx.rotate(p.angle); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.weapon === 'grinder' ? '#ffbd63' : '#ffe3a1';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(flashLength, -flashWidth); ctx.lineTo(flashLength * 0.58, 0); ctx.lineTo(flashLength, flashWidth); ctx.closePath(); ctx.fill();
      if (p.weapon === 'ripper') {
        ctx.fillStyle = '#ff7b42';
        for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(flashLength * 0.35, side * 8, 1.8, 0, TAU); ctx.fill(); }
      }
      ctx.restore();
    }
    if (p.reloadTimer > 0) {
      const f = 1 - p.reloadTimer / WEAPON_DEFS[p.weapon].reloadTime;
      ctx.save();
      ctx.strokeStyle = 'rgba(5,10,15,0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, 25, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#ffbe62'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 25, -Math.PI / 2, -Math.PI / 2 + f * TAU); ctx.stroke();
      ctx.restore();
    }
  }

  _drawBurrowerWarnings(ctx) {
    const g = this.game;
    for (const e of g.enemies) {
      if (!e.alive || e.type !== 'burrower') continue;
      if (e.burrowState === 'burrowed') {
        const pulse = 0.5 + 0.5 * Math.sin(g.time * 8 + e.wanderPhase);
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#3d2a25';
        ctx.beginPath(); ctx.ellipse(e.x, e.y + 3, e.radius + 5 + pulse * 3, e.radius * 0.56 + pulse * 2, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#6a4b3f';
        ctx.beginPath(); ctx.ellipse(e.x - 5, e.y, e.radius * 0.6, e.radius * 0.22, -0.25, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(214,178,122,0.5)';
        for (let i = 0; i < 3; i++) ctx.fillRect(e.x - 10 + i * 9 + Math.sin(g.time * 5 + i) * 4, e.y - 12 - i * 3, 2, 2);
        ctx.restore();
      } else if (e.burrowState === 'telegraph') {
        const radius = e.def.eruptRadius;
        const t = Math.max(0, Math.min(1, 1 - e.burrowTimer / e.def.telegraphTime));
        const cx = e.telegraphX, cy = e.telegraphY;
        ctx.save();
        ctx.fillStyle = `rgba(255,120,69,${0.06 + t * 0.13})`;
        ctx.beginPath(); ctx.arc(cx, cy, radius * (0.25 + 0.75 * t), 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(255,176,87,${0.55 + 0.35 * Math.sin(g.time * 18)})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 7]);
        ctx.beginPath(); ctx.arc(cx, cy, radius, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(214,178,122,0.75)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 9; i++) {
          const a = i * 0.7 + e.wanderPhase;
          const r0 = radius * (0.15 + t * 0.25);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
          ctx.lineTo(cx + Math.cos(a) * radius * (0.6 + t * 0.34), cy + Math.sin(a) * radius * (0.6 + t * 0.34));
          ctx.stroke();
        }
        ctx.font = '700 10px "Cascadia Mono", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffcb76';
      this._worldLabel(ctx, tr('BURROWER — CLEAR THE RING'), cx, cy - radius - 10);
        ctx.restore();
      }
    }
  }

  _drawEnemy(ctx, e) {
    if (e.type === 'burrower' && e.burrowState !== 'surfaced') return;
    const size = e.def.spriteSize;
    const flying = Boolean(e.def.flying);
    const drawY = e.y + (flying ? Math.sin(this.game.time * 9 + e.wanderPhase) * 3.5 : 0);
    const img = this.assets[e.type];
    this._shadow(ctx, e.x + (flying ? 10 : 0), e.y + (flying ? e.radius * 1.2 : e.radius * 0.4),
      e.radius * (flying ? 0.78 : 1.08), e.radius * (flying ? 0.34 : 0.48));
    const drewDirectional = this._drawCharacter(ctx, e.type, e, e.x, drawY, size, e.alerted ? 1 : 0.93);
    if (!drewDirectional) {
      if (!this._sprite(ctx, img, e.x, drawY, size, e.alerted ? 1 : 0.93, e.angle)) {
        ctx.fillStyle = '#b8ff59'; ctx.beginPath(); ctx.arc(e.x, drawY, e.radius, 0, TAU); ctx.fill();
      }
    }
    if (e.hitFlash > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.72, e.hitFlash * 5);
      if (drewDirectional) this._drawCharacter(ctx, e.type, e, e.x, drawY, size, 1);
      else this._sprite(ctx, img, e.x, drawY, size, 1, e.angle);
      ctx.restore();
    }
    if (e.hp < e.maxHp || e.type === 'brute' || e.hitFlash > 0) {
      this._bar(ctx, e.x, drawY - size * 0.54 - 6, e.type === 'brute' ? 54 : 32, 4, e.hp / e.maxHp, e.type === 'brute' ? '#ffb056' : '#b8ff59');
    }
  }

  _drawDropship(ctx) {
    const g = this.game;
    const t = g.time;
    const bob = Math.sin(t * 3.1) * 2.2;
    const x = this.lz.x, y = this.lz.y - 26 + bob;
    // Rescue glow on the pad.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(x, this.lz.y + 6, 4, x, this.lz.y + 6, 128);
    glow.addColorStop(0, 'rgba(184,255,89,0.25)');
    glow.addColorStop(1, 'rgba(184,255,89,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, this.lz.y + 6, 128, 0, TAU); ctx.fill();
    ctx.restore();
    this._shadow(ctx, x + 10, this.lz.y + 18, 70, 25);
    // Twin engine wash.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const dx of [-42, 42]) {
      const fl = ctx.createLinearGradient(x + dx, y + 8, x + dx, y + 54);
      fl.addColorStop(0, 'rgba(255,193,103,0.65)');
      fl.addColorStop(0.5, 'rgba(255,120,65,0.32)');
      fl.addColorStop(1, 'rgba(255,120,65,0)');
      ctx.fillStyle = fl; ctx.beginPath(); ctx.moveTo(x + dx - 8, y + 18); ctx.lineTo(x + dx + 8, y + 18); ctx.lineTo(x + dx + 13, y + 50 + Math.sin(t * 18 + dx) * 3); ctx.lineTo(x + dx - 13, y + 50 + Math.sin(t * 18 + dx) * 3); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (!this._drawObjectClip(ctx, 'dropship', x, y, 152, 'idle', 1)) this._sprite(ctx, this.assets.dropship, x, y, 152);
  }

  // ── FX ────────────────────────────────────────────────────────────────────
  _drawStrikes(ctx) {
    const g = this.game;
    for (const s of g.strikes) {
      const p = clamp(1 - s.timer / 1.0, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.radius);
      glow.addColorStop(0, `rgba(255,183,89,${0.09 + p * 0.07})`);
      glow.addColorStop(1, 'rgba(255,183,89,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(s.x, s.y, s.radius, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = '#ffb457';
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 2;
      ctx.setLineDash([11, 8]);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.radius * p, g.time * 1.6, g.time * 1.6 + TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.radius, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x - s.radius - 9, s.y); ctx.lineTo(s.x - s.radius + 8, s.y); ctx.moveTo(s.x + s.radius - 8, s.y); ctx.lineTo(s.x + s.radius + 9, s.y); ctx.moveTo(s.x, s.y - s.radius - 9); ctx.lineTo(s.x, s.y - s.radius + 8); ctx.moveTo(s.x, s.y + s.radius - 8); ctx.lineTo(s.x, s.y + s.radius + 9); ctx.stroke();
      ctx.restore();
    }
  }

  _drawSparks(ctx) {
    const g = this.game;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let sparkIndex = 0;
    for (const s of g.sparks) {
      if (sparkIndex++ % this.particleStride !== 0) continue;
      ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.restore();
  }

  _vfxFrame(asset, age, duration) {
    if (!asset || !asset.frames?.length) return null;
    const frames = asset.frames;
    const total = frames.reduce((sum, f) => sum + (f.duration || 63), 0);
    let t = clamp(age / duration, 0, 1) * total;
    let index = 0;
    while (index < frames.length - 1 && t > (frames[index].duration || 63)) {
      t -= frames[index].duration || 63;
      index++;
    }
    return { frame: frames[index], index };
  }

  _drawVfx(ctx) {
    const g = this.game;
    for (const v of g.vfx) {
      const age = v.age, ratio = clamp(age / v.duration, 0, 1);
      if (v.kind === 'upgradeSpark') {
        this._drawUpgradeVfx(ctx, 'shrapnel-spark', v.x, v.y, age, v.scale || 1);
        continue;
      } else if (v.kind === 'upgradeSmoke') {
        this._drawUpgradeVfx(ctx, 'smoke-puff', v.x, v.y, age, v.scale || 1);
        continue;
      } else if (v.kind === 'upgradeSlash') {
        this._drawUpgradeVfx(ctx, 'arc-slash', v.x, v.y, age, v.scale || 1.5, v.angle || 0);
        continue;
      } else if (v.kind === 'samplePickup') {
        if (this._drawUpgradeVfx(ctx, 'pickup-chime', v.x, v.y, age, v.scale || 1)) continue;
      } else if (v.kind === 'grenadeExplosion' || v.kind === 'spireExplosion') {
        if (this._drawUpgradeVfx(ctx, 'ember-burst', v.x, v.y, age, v.scale || 1.15)) continue;
      }
      if (v.kind === 'ichor') {
        const sheet = this.isoMode ? (this.vfxAssets.ichorIso || this.vfxAssets.ichor) : this.vfxAssets.ichor;
        const frame = this._vfxFrame(sheet, age, v.duration);
        if (sheet && frame) this._drawVfxFrame(ctx, sheet, frame, v.x, v.y, v.scale || 1);
        else this._drawIchorFallback(ctx, v, ratio);
      } else if (v.kind === 'gore') {
        const sheet = this.isoMode ? (this.vfxAssets.goreIso || this.vfxAssets.gore) : this.vfxAssets.gore;
        const frame = this._vfxFrame(sheet, age, v.duration);
        if (sheet && frame) this._drawVfxFrame(ctx, sheet, frame, v.x, v.y, v.scale || 1);
        else this._drawBurst(ctx, v.x, v.y, 66 * (v.scale || 1), ratio, '#ffd6ae', '#ff4d3d');
      } else if (v.kind === 'blood') {
        const sheet = this.isoMode ? (this.vfxAssets.bloodIso || this.vfxAssets.blood) : this.vfxAssets.blood;
        const frame = this._vfxFrame(sheet, age, v.duration);
        if (sheet && frame) this._drawVfxFrame(ctx, sheet, frame, v.x, v.y, v.scale || 1);
        else this._drawBurst(ctx, v.x, v.y, 38 * (v.scale || 1), ratio, '#ffd0b0', '#ff3b2f');
      } else if (v.kind === 'orbital') {
        const sheet = this.isoMode ? (this.vfxAssets.orbitalIso || this.vfxAssets.orbital) : this.vfxAssets.orbital;
        const frame = this._vfxFrame(sheet, age, v.duration);
        if (sheet && frame) this._drawVfxFrame(ctx, sheet, frame, v.x, v.y, 1.45);
        this._drawOrbitalFallback(ctx, v, ratio);
      } else if (v.kind === 'grenadeExplosion') {
        this._drawBurst(ctx, v.x, v.y, 92, ratio, '#ffd078', '#ff7d4a');
      } else if (v.kind === 'spireExplosion') {
        this._drawBurst(ctx, v.x, v.y, 120, ratio, '#ffd48a', '#b8ff59');
      } else if (v.kind === 'resupplyFlash') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#ffbd66'; ctx.globalAlpha = 1 - ratio; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(v.x, v.y, 20 + ratio * 95, 0, TAU); ctx.stroke();
        ctx.restore();
      } else if (v.kind === 'samplePickup') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#6ce9ff'; ctx.globalAlpha = 1 - ratio; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(v.x, v.y, 8 + ratio * 36, 0, TAU); ctx.stroke(); ctx.restore();
      }
    }
  }

  _drawVfxFrame(ctx, sheet, frameResult, x, y, scale = 1) {
    const { frame } = frameResult;
    const rect = frame.frame || frame;
    const meta = sheet.meta || {};
    const fw = rect.w || rect.width || sheet.frameWidth;
    const fh = rect.h || rect.height || sheet.frameHeight;
    const fx = rect.x ?? rect.left ?? frame.col * fw;
    const fy = rect.y ?? rect.top ?? frame.row * fh;
    if (!fw || !fh) return;
    const anchor = meta.anchor || { x: fw / 2, y: fh / 2 };
    const dw = fw * scale, dh = fh * scale;
    const anchorX = frame.pivot ? frame.pivot.x * fw : anchor.x;
    const anchorY = frame.pivot ? frame.pivot.y * fh : anchor.y;
    if (this.isoMode) {
      const p = this.worldToScreen(x, y), z = this.zoom;
      ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      ctx.scale(z, z); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sheet.image, fx, fy, fw, fh, -anchorX * scale, -anchorY * scale, dw, dh);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet.image, fx, fy, fw, fh, x - anchorX * scale, y - anchorY * scale, dw, dh);
    ctx.restore();
  }

  _drawUpgradeVfx(ctx, id, x, y, age, scale = 1, angle = 0) {
    const sheet = this.vfxAssets.upgradeVfx?.[id];
    if (!sheet?.image) return false;
    const rel = Math.max(0, Math.min(sheet.frames - 1, Math.floor(age * sheet.fps)));
    const index = sheet.firstSheetFrame + rel;
    const col = index % sheet.columns, row = Math.floor(index / sheet.columns);
    const fw = sheet.frame.w, fh = sheet.frame.h;
    if (!fw || !fh) return false;
    const left = sheet.anchor.x + sheet.offset.x, top = sheet.anchor.y + sheet.offset.y;
    if (this.isoMode) {
      const p = this.worldToScreen(x, y), z = this.zoom * scale;
      ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      ctx.scale(z, z);
      if (angle) ctx.rotate(angle);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sheet.image, col * fw, row * fh, fw, fh, left, top, fw, fh);
      ctx.restore();
      return true;
    }
    ctx.save();
    ctx.translate(x, y); if (scale !== 1) ctx.scale(scale, scale);
    if (angle) ctx.rotate(angle);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet.image, col * fw, row * fh, fw, fh, left, top, fw, fh);
    ctx.restore();
    return true;
  }

  _drawBurst(ctx, x, y, radius, ratio, bright, color) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const age = ratio, fade = (1 - age) * (1 - age);
    const r = radius * (0.32 + 0.68 * Math.sqrt(age));
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,248,220,${0.86 * fade})`);
    g.addColorStop(0.3, `rgba(255,185,96,${0.66 * fade})`);
    g.addColorStop(0.65, `rgba(255,109,68,${0.38 * fade})`);
    g.addColorStop(1, 'rgba(255,90,50,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = bright; ctx.globalAlpha = fade; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, radius * (0.22 + age * 0.8), 0, TAU); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = i * 2.399 + x * 0.02;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke();
    }
    ctx.restore();
  }

  _drawIchorFallback(ctx, v, ratio) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fade = (1 - ratio) * (1 - ratio);
    const r = 22 * (v.scale || 1) * (0.5 + ratio * 1.4);
    ctx.fillStyle = `rgba(138,255,76,${0.5 * fade})`;
    for (let i = 0; i < 8; i++) {
      const a = i * 2.399 + v.x * 0.01;
      const rr = r * (0.5 + (i % 3) * 0.25);
      ctx.beginPath(); ctx.arc(v.x + Math.cos(a) * rr, v.y + Math.sin(a) * rr + ratio * 8, 3.5 * (v.scale || 1) * (1 - ratio * 0.5), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = fade; ctx.strokeStyle = '#c8ff66'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(v.x, v.y, r, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  _drawOrbitalFallback(ctx, v, ratio) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fade = ratio < 0.15 ? ratio / 0.15 : Math.max(0, 1 - (ratio - 0.15) / 0.85);
    const g = ctx.createRadialGradient(v.x, v.y, 0, v.x, v.y, 165 * (0.4 + ratio * 0.75));
    g.addColorStop(0, `rgba(255,253,235,${0.95 * fade})`);
    g.addColorStop(0.22, `rgba(255,221,128,${0.82 * fade})`);
    g.addColorStop(0.55, `rgba(255,135,66,${0.44 * fade})`);
    g.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(v.x, v.y, 165 * (0.4 + ratio * 0.75), 0, TAU); ctx.fill();
    const beam = ctx.createLinearGradient(v.x - 190, v.y - 380, v.x, v.y);
    beam.addColorStop(0, 'rgba(255,214,140,0)');
    beam.addColorStop(0.5, `rgba(255,230,170,${0.32 * fade})`);
    beam.addColorStop(1, `rgba(255,250,230,${0.94 * fade})`);
    ctx.strokeStyle = beam; ctx.lineWidth = 20 * (1 - ratio) + 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(v.x - 180, v.y - 370); ctx.lineTo(v.x, v.y); ctx.stroke();
    ctx.strokeStyle = '#ffe7aa'; ctx.globalAlpha = 0.9 * fade; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(v.x, v.y, 44 + ratio * 150, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  _drawHurtFlash(ctx) {
    const p = this.game.player;
    const low = p.alive && p.hp <= 35 ? (0.13 + 0.055 * Math.sin(this.game.time * 7.5)) * (1 - p.hp / 35) : 0;
    const intensity = Math.max(p.hitFlash > 0 ? Math.min(0.55, p.hitFlash * 2.8) : 0, low);
    if (intensity <= 0.004) return;
    const g = ctx.createRadialGradient(this.width / 2, this.height / 2, Math.min(this.width, this.height) * 0.2, this.width / 2, this.height / 2, Math.max(this.width, this.height) * 0.64);
    g.addColorStop(0, 'rgba(255,50,35,0)');
    g.addColorStop(1, `rgba(196,10,12,${intensity})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawBiomeTint(ctx) {
    const biome = this.game.biomeDef;
    if (!biome?.tint) return;
    ctx.save();
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = biome.tint;
    ctx.fillRect(0, 0, this.worldW, this.worldH);
    ctx.restore();
  }

  _drawBiomeAtmosphere(ctx) {
    const biome = this.game.biomeDef;
    if (!biome?.haze) return;
    const w = this.width, h = this.height, t = this.game.time;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.7);
    if (biome.haze === 'tundra') {
      g.addColorStop(0, 'rgba(148,197,255,0)');
      g.addColorStop(0.68, 'rgba(148,197,255,0.07)');
      g.addColorStop(1, 'rgba(87,124,196,0.34)');
      ctx.save();
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(224,244,255,0.72)';
      for (let i = 0; i < 46; i++) {
        const x = ((i * 137.3 + t * (16 + (i % 5) * 6)) % (w + 60)) - 30;
        const y = ((i * 83.9 + t * (42 + (i % 7) * 7)) % (h + 40)) - 20;
        ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 4) * 0.55, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else if (biome.haze === 'ash') {
      g.addColorStop(0, 'rgba(255,153,94,0)');
      g.addColorStop(0.62, 'rgba(214,102,60,0.08)');
      g.addColorStop(1, 'rgba(80,30,25,0.4)');
      ctx.save();
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,194,130,0.55)';
      for (let i = 0; i < 34; i++) {
        const x = ((i * 173.1 + Math.sin(t * 0.5 + i) * 32 + t * (9 + (i % 4) * 4)) % (w + 60)) - 30;
        const y = ((i * 101.7 + t * (15 + (i % 6) * 5)) % (h + 40)) - 20;
        ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.5, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else if (biome.haze === 'ember') {
      g.addColorStop(0, 'rgba(255,122,77,0)');
      g.addColorStop(0.64, 'rgba(255,112,64,0.07)');
      g.addColorStop(1, 'rgba(84,24,18,0.44)');
      ctx.save();
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,170,90,0.75)';
      for (let i = 0; i < 28; i++) {
        const x = ((i * 149.3 + Math.sin(t * 0.7 + i) * 26) % (w + 30)) - 15;
        const y = ((i * 113.7 - t * (28 + (i % 5) * 9) + h * 3) % (h + 30)) - 15;
        ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.45, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else if (biome.haze === 'dust') {
      g.addColorStop(0, 'rgba(205,183,131,0)');
      g.addColorStop(0.66, 'rgba(195,170,115,0.09)');
      g.addColorStop(1, 'rgba(85,70,49,0.36)');
      ctx.save();
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(232,214,170,0.32)';
      for (let i = 0; i < 36; i++) {
        const x = ((i * 127.1 + t * (22 + (i % 4) * 7)) % (w + 80)) - 40;
        const y = ((i * 91.7 + Math.sin(t * 0.9 + i) * 18 + h) % h);
        ctx.fillRect(x, y, 2 + (i % 3), 1);
      }
      ctx.restore();
    } else if (biome.haze === 'spores') {
      g.addColorStop(0, 'rgba(91,174,120,0)');
      g.addColorStop(0.62, 'rgba(68,147,104,0.08)');
      g.addColorStop(1, 'rgba(15,48,40,0.46)');
      ctx.save();
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(180,255,170,0.32)';
      for (let i = 0; i < 40; i++) {
        const x = ((i * 193.7 + Math.sin(t * 0.4 + i) * 24 + t * (6 + (i % 4) * 3)) % (w + 40)) - 20;
        const y = ((i * 87.9 + t * (12 + (i % 5) * 4)) % (h + 40)) - 20;
        ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.5, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawSporeFog(ctx) {
    if (!this.game.hasModifier('sporeFog')) return;
    const w = this.width, h = this.height;
    const breathe = 0.03 * Math.sin(this.game.time * 0.8);
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.23, w / 2, h / 2, Math.max(w, h) * 0.68);
    g.addColorStop(0, 'rgba(25,11,40,0)');
    g.addColorStop(0.58, `rgba(25,11,40,${0.2 + breathe})`);
    g.addColorStop(1, `rgba(8,4,18,${0.7 + breathe})`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Drifting motes make the haze feel like a tactical condition, not a filter.
    ctx.fillStyle = 'rgba(185,255,130,0.22)';
    for (let i = 0; i < 18; i++) {
      const x = ((i * 193.7 + this.game.time * (8 + i % 5 * 2)) % (w + 80)) - 40;
      const y = ((i * 97.3 + Math.sin(this.game.time * 0.4 + i) * 30 + h) % h);
      ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  _drawEdgeMarkers(ctx) {
    const g = this.game;
    const w = this.width, h = this.height;
    const rightSafe = w > 1000 ? w - 366 : w - 26;
    const left = 52, top = 86, right = rightSafe, bottom = h - 132;
    const markers = [];
    for (const s of g.spires) if (s.alive) markers.push({ x: s.x, y: s.y, label: `${s.short} ${Math.round(Math.hypot(s.x - g.player.x, s.y - g.player.y) / 10)}m`, color: '#ffb057', hot: true });
    if (g.extraction.available) {
      const label = g.extraction.dropshipArrived ? 'BOARD DROPSHIP' : g.extraction.called ? `this.lz ${Math.ceil(g.extraction.timer)}s` : 'EXTRACTION READY → CALL CODE';
      markers.push({ x: this.lz.x, y: this.lz.y, label, color: g.extraction.dropshipArrived ? '#b8ff59' : '#ffb057', hot: true });
    }
    for (const m of markers) {
      const markerScreen = this.worldToScreen(m.x, m.y);
      let sx = markerScreen.x;
      let sy = markerScreen.y;
      const onscreen = sx > left && sx < right && sy > top && sy < bottom;
      if (onscreen && g.extraction.called && m.x === this.lz.x) continue;
      if (!onscreen) {
        const cx = w / 2, cy = h / 2;
        const dx = sx - cx, dy = sy - cy;
        const k = Math.min(
          dx > 0 ? (right - cx) / dx : dx < 0 ? (left - cx) / dx : Infinity,
          dy > 0 ? (bottom - cy) / dy : dy < 0 ? (top - cy) / dy : Infinity,
        );
        sx = clamp(cx + dx * k, left, right);
        sy = clamp(cy + dy * k, top, bottom);
      } else if (!g.extraction.called || m.x !== this.lz.x) {
        // Nearby spires are obvious in-world; keep a subtle tag only.
        continue;
      }
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(7,12,18,0.84)';
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeStyle = m.color; ctx.lineWidth = 2; ctx.strokeRect(-9, -9, 18, 18);
      ctx.fillStyle = m.color; ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
      ctx.save();
      ctx.font = '700 10px "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(m.label).width;
      ctx.fillStyle = 'rgba(5,10,17,0.82)';
      ctx.fillRect(sx - tw / 2 - 6, sy + 15, tw + 12, 18);
      ctx.fillStyle = m.color;
      ctx.fillText(m.label, sx, sy + 28);
      ctx.restore();
    }
  }

  _drawCrosshair(ctx) {
    if (!this.mouse.inside) return;
    const g = this.game;
    const x = this.mouse.sx, y = this.mouse.sy;
    if (g.targeting?.type === 'orbital') {
      const w = this.screenToWorld(x, y);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,180,87,0.94)'; ctx.lineWidth = 2;
      ctx.setLineDash([9, 8]); ctx.beginPath(); ctx.arc(x, y, ORBITAL_RADIUS * this.zoom, g.time, g.time + TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x - 19, y); ctx.lineTo(x + 19, y); ctx.moveTo(x, y - 19); ctx.lineTo(x, y + 19); ctx.stroke();
      ctx.font = '700 10px "Cascadia Mono", Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcb76'; ctx.fillText(tr('ORBITAL LANCE // CLICK TO MARK'), x, y + ORBITAL_RADIUS * this.zoom + 22);
      ctx.fillStyle = 'rgba(5,10,17,0.8)'; ctx.fillRect(x - 54, y + 29, 108, 18); ctx.fillStyle = '#ffcb76'; ctx.fillText(tr('RMB / ESC TO CANCEL'), x, y + 42);
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,240,220,0.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.stroke();
      ctx.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + dx * 10, y + dy * 10); ctx.lineTo(x + dx * 15, y + dy * 15); }
      ctx.stroke();
      ctx.fillStyle = '#ffb057'; ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.restore();
    }
  }

  // ── Minimap ───────────────────────────────────────────────────────────────
  _drawIsoFootprints(ctx) {
    // ?iso=1&footprints=1 — debug overlay proving ground circles become 2:1 projected ellipses
    // and that sprites are anchored at those same logical world points.
    const g = this.game, z = this.zoom;
    const ellipse = (x, y, r, color, width = 1.6) => {
      const p = this.worldToScreen(x, y), fp = isoFootprint(r);
      ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.translate(p.x + this._screenShake.x, p.y + this._screenShake.y);
      ctx.globalAlpha = 0.16; ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, fp.rx * z, fp.ry * z, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.95; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.ellipse(0, 0, fp.rx * z, fp.ry * z, 0, 0, TAU); ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill(); ctx.restore();
    };
    for (const s of g.world.structures || []) {
      const pts = [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]].map(([x, y]) => this.worldToScreen(x, y));
      ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffb057'; ctx.fillStyle = 'rgba(255,176,87,0.07)';
      ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(pts[0].x + this._screenShake.x, pts[0].y + this._screenShake.y);
      for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x + this._screenShake.x, pts[i].y + this._screenShake.y);
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (g.player) ellipse(g.player.x, g.player.y, g.player.radius || 14, '#6cf2ff', 2);
    for (const e of g.enemies || []) if (e.alive) ellipse(e.x, e.y, e.radius || 12, e.type === 'brute' ? '#ffcf7a' : '#ff7a69');
    for (const t of g.turrets || []) if (t.hp > 0) ellipse(t.x, t.y, t.radius || 14, '#b8ffbd', 1.3);
  }

  _renderMinimap() {
    const g = this.game, m = this.mctx;
    const W = 240, H = 160;
    const iso = this.isoMode;
    const mapH = iso ? 120 : H, mapY = iso ? 20 : 0;
    m.setTransform(this.minimap.width / W, 0, 0, this.minimap.height / H, 0, 0);
    m.clearRect(0, 0, W, H);
    m.fillStyle = '#0a0e17'; m.fillRect(0, 0, W, H);
    m.globalAlpha = 0.86;
    if (iso && this.isoMini) m.drawImage(this.isoMini, 0, mapY, W, mapH);
    else if (iso && this.isoMap) m.drawImage(this.isoMap, 0, 0, this.isoMap.width, this.isoMap.height, 0, mapY, W, mapH);
    else m.drawImage(this.map, 0, 0, W, H);
    m.globalAlpha = 1;
    m.fillStyle = 'rgba(4,7,13,0.32)'; m.fillRect(0, mapY, W, mapH);
    const sx = W / this.worldW, sy = H / this.worldH;
    const ib = this._isoBounds;
    const mp = (wx, wy) => {
      if (iso) { const p = worldToIso(wx, wy); return { x: (p.x - ib.minX) / (ib.maxX - ib.minX) * W, y: mapY + (p.y - ib.minY) / (ib.maxY - ib.minY) * mapH }; }
      return { x: wx * sx, y: wy * sy };
    };
    // Solid buildings and walls as dark ground footprints.
    m.fillStyle = 'rgba(218,180,133,0.42)';
    for (const s of g.world.structures || []) {
      if (iso) {
        const pts = [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]].map(([x, y]) => mp(x, y));
        m.beginPath(); m.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < 4; i++) m.lineTo(pts[i].x, pts[i].y); m.closePath(); m.fill();
      } else m.fillRect(s.x * sx, s.y * sy, Math.max(1.5, s.w * sx), Math.max(1.5, s.h * sy));
    }
    // Extraction point.
    const lz = mp(this.lz.x, this.lz.y);
    m.strokeStyle = g.extraction.available ? '#b8ff59' : 'rgba(150,174,183,0.6)';
    m.lineWidth = 1.4;
    m.beginPath();
    if (iso) m.ellipse(lz.x, lz.y, 5, 2.6, 0, 0, TAU); else m.arc(lz.x, lz.y, 5, 0, TAU);
    m.stroke();
    if (g.extraction.called) { m.fillStyle = '#b8ff59'; m.globalAlpha = 0.5 + 0.3 * Math.sin(g.time * 6); m.beginPath(); m.arc(lz.x, lz.y, 3, 0, TAU); m.fill(); m.globalAlpha = 1; }
    // Spires: orange diamonds, destroyed ones as grey crosses.
    for (const s of g.spires) {
      const { x, y } = mp(s.x, s.y);
      if (s.alive) {
        m.save(); m.translate(x, y); m.rotate(Math.PI / 4); m.fillStyle = '#ffb057'; m.fillRect(-3, -3, 6, 6); m.restore();
        m.strokeStyle = 'rgba(255,176,87,0.45)'; m.lineWidth = 1; m.beginPath(); m.arc(x, y, 7, 0, TAU); m.stroke();
      } else {
        m.strokeStyle = 'rgba(128,143,150,0.5)'; m.lineWidth = 1; m.beginPath(); m.moveTo(x - 3, y - 3); m.lineTo(x + 3, y + 3); m.moveTo(x + 3, y - 3); m.lineTo(x - 3, y + 3); m.stroke();
      }
    }
    // Samples, turrets, POIs and nearby hostiles.
    for (const p of g.pickups) { const q = mp(p.x, p.y); m.fillStyle = '#6ce9ff'; m.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); }
    for (const t of g.turrets) { const q = mp(t.x, t.y); m.strokeStyle = '#6ce9ff'; m.lineWidth = 1; m.beginPath(); m.arc(q.x, q.y, 3, 0, TAU); m.stroke(); }
    for (const poi of g.pois) { if (poi.done) continue; const q = mp(poi.x, poi.y); m.strokeStyle = poi.kind === 'clutch' ? '#b8ff59' : '#6ce9ff'; m.lineWidth = 1; m.beginPath(); m.arc(q.x, q.y, 2.5, 0, TAU); m.stroke(); }
    if (!g.hasModifier('sporeFog') && !g.biomeDef.minimapHidden) {
      for (const e of g.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - g.player.x, e.y - g.player.y) > 1040) continue;
        const q = mp(e.x, e.y); m.fillStyle = e.type === 'brute' ? '#ffca70' : '#ff6d59';
        m.beginPath(); m.arc(q.x, q.y, e.type === 'brute' ? 2.2 : 1.35, 0, TAU); m.fill();
      }
    }
    // Player arrow (screen-facing angle in isometric mode).
    const pp = mp(g.player.x, g.player.y);
    let ang = g.player.angle;
    if (iso) { const d = worldToIso(Math.cos(g.player.angle), Math.sin(g.player.angle)); ang = Math.atan2(d.y, d.x); }
    m.save(); m.translate(pp.x, pp.y); m.rotate(ang);
    m.fillStyle = '#f6f0df'; m.beginPath(); m.moveTo(5, 0); m.lineTo(-3.5, -3.5); m.lineTo(-1.5, 0); m.lineTo(-3.5, 3.5); m.closePath(); m.fill();
    m.restore();
    m.strokeStyle = 'rgba(255,176,87,0.35)'; m.lineWidth = 1; m.strokeRect(0.5, 0.5, W - 1, H - 1);
    const bl = 10;
    m.strokeStyle = '#ffb057'; m.lineWidth = 1.5;
    m.beginPath(); m.moveTo(1, bl); m.lineTo(1, 1); m.lineTo(bl, 1);
    m.moveTo(W - 1, H - bl); m.lineTo(W - 1, H - 1); m.lineTo(W - bl, H - 1); m.stroke();
    m.font = '700 7px "Cascadia Mono", Consolas, monospace'; m.fillStyle = 'rgba(255,220,170,0.66)'; m.fillText(tr('SECTOR 7G'), 7, H - 7);
  }

}
