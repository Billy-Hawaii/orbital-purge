// Lightweight uniform-grid index for broad-phase entity queries.
// Items are stored once by their centre; queries expand by the caller's known
// maximum radius, avoiding duplicate buckets and per-query Set allocations.
export class SpatialHash {
  constructor(cellSize = 128) {
    this.cellSize = Math.max(8, cellSize);
    this.cells = new Map();
    this.count = 0;
  }

  clear() {
    this.cells.clear();
    this.count = 0;
  }

  _key(cx, cy) {
    // Signed-safe integer key; grid coords are small for game worlds.
    return (cx + 32768) * 65536 + (cy + 32768);
  }

  insert(x, y, item) {
    const s = this.cellSize;
    const key = this._key(Math.floor(x / s), Math.floor(y / s));
    let bucket = this.cells.get(key);
    if (!bucket) { bucket = []; this.cells.set(key, bucket); }
    bucket.push(item);
    this.count++;
    return item;
  }

  query(x, y, radius, out = []) {
    out.length = 0;
    const s = this.cellSize;
    const minX = Math.floor((x - radius) / s), maxX = Math.floor((x + radius) / s);
    const minY = Math.floor((y - radius) / s), maxY = Math.floor((y + radius) / s);
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.cells.get(this._key(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) out.push(bucket[i]);
      }
    }
    return out;
  }
}
