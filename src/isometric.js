// 2:1 isometric projection helpers.
//
// The tactical simulation keeps its existing ground-plane world coordinates
// (x = east, y = south) so collision, terrain rectangles, cliff gates and
// pathfinding remain authoritative. Rendering can project those coordinates
// into a 2:1 ground plane with worldToIso / isoToWorld without changing them.
//
// One world-space square of side S projects to a diamond with width 2S and
// height S: (x,y) -> (x-y, (x+y)/2). isoDepth returns the ground-plane draw
// order (the projected screen Y before camera offset).
export const ISO = Object.freeze({ xScale: 1, yScale: 0.5 });

export function worldToIso(x, y) {
  return { x: (x - y) * ISO.xScale, y: (x + y) * ISO.yScale };
}

export function isoToWorld(px, py) {
  const x = py / (2 * ISO.yScale) + px / (2 * ISO.xScale);
  const y = py / (2 * ISO.yScale) - px / (2 * ISO.xScale);
  return { x, y };
}

export function isoDepth(x, y) {
  return (x + y) * ISO.yScale;
}

export function isoDiamond(x, y, size) {
  const w = size * ISO.xScale, h = size * ISO.yScale;
  return [
    { x: x - w, y },
    { x, y: y - h },
    { x: x + w, y },
    { x, y: y + h },
  ];
}

// A world-space circle of radius r maps to a 2:1 ellipse after projection.
// Use these radii for ground auras, shadows, range rings and hitbox overlays.
export function isoFootprint(radius) {
  return { rx: Math.SQRT2 * radius, ry: radius / Math.SQRT2 };
}

export function worldToGrid(x, y, tileSize = 32) {
  return { col: Math.floor(x / tileSize), row: Math.floor(y / tileSize) };
}

export function gridToWorld(col, row, tileSize = 32) {
  return { x: (col + 0.5) * tileSize, y: (row + 0.5) * tileSize };
}

export function gridToIso(col, row, tileSize = 32) {
  return worldToIso((col + 0.5) * tileSize, (row + 0.5) * tileSize);
}

export function isoToGrid(px, py, tileSize = 32) {
  const p = isoToWorld(px, py);
  return worldToGrid(p.x, p.y, tileSize);
}

// Screen-compass facing of a world-space direction vector after projection.
// The returned labels are screen-space octants: east = down-right on the 2:1
// floor, south = down-left, west = up-left, north = up-right. Use these for
// selecting isometric NE/SE/SW/NW sprite banks.
const ISO_FACINGS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
export function isoFacing(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return 'S';
  const p = worldToIso(dx, dy);
  const octant = Math.round(Math.atan2(p.y, p.x) / (Math.PI / 4));
  return ISO_FACINGS[((octant % 8) + 8) % 8];
}

export function isoFacingAngle(facing) {
  const index = ISO_FACINGS.indexOf(facing);
  return index < 0 ? 0 : index * Math.PI / 4;
}

// Lens/visibility and audio distance stay in ground-plane world units; this
// converts a screen delta back to those units for picking and aiming.
export function isoDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
