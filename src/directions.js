// Cardinal-facing helpers shared by the browser renderer and Node tests.
// Screen coordinates: east = right, south = down/toward the camera, west = left,
// north = up/away. Angles are the same atan2(dy, dx) values used by the sim.

export const CARDINAL_DIRECTIONS = ['east', 'south', 'west', 'north'];

export function directionFromAngle(angle) {
  if (!Number.isFinite(angle)) return 'east';
  const quarter = Math.PI / 2;
  const index = Math.round(angle / quarter);
  return CARDINAL_DIRECTIONS[((index % 4) + 4) % 4];
}

export function directionFromVector(dx, dy, fallback = 'east') {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (Math.abs(dx) + Math.abs(dy) < 0.0001)) return fallback;
  return directionFromAngle(Math.atan2(dy, dx));
}
