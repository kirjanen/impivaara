// Marching squares on two-metre cells. Directed edges give holes the
// opposite winding, so canvas can fill all rings in one path.
const edges = [
  [],
  [0, 3],
  [1, 0],
  [1, 3],
  [2, 1],
  [0, 3, 2, 1],
  [2, 0],
  [2, 3],
  [3, 2],
  [0, 2],
  [1, 0, 3, 2],
  [1, 2],
  [3, 1],
  [0, 1],
  [3, 0],
  [],
];

/** @param {Uint8Array} cells @param {number} width */
export function outcropRings(cells, width) {
  const stride = 2 * width + 1;
  /** @type {Map<number,number>} */
  const next = new Map();
  for (let z = 0; z <= width; z++) {
    for (let x = 0; x <= width; x++) {
      const i = z * width + x;
      const code =
        (x && z ? cells[i - width - 1] : 0) |
        ((x < width && z ? cells[i - width] : 0) << 1) |
        ((x < width && z < width ? cells[i] : 0) << 2) |
        ((x && z < width ? cells[i - 1] : 0) << 3);
      if (!code || code === 15) continue;
      const center = 2 * z * stride + 2 * x;
      const mid = [center - stride, center + 1, center + stride, center - 1];
      const pairs = edges[code];
      for (let k = 0; k < pairs.length; k += 2)
        next.set(mid[pairs[k]], mid[pairs[k + 1]]);
    }
  }
  const rings = [];
  for (const start of next.keys()) {
    let id = start,
      twiceArea = 0;
    /** @type {{x:number,z:number}[]} */
    const ring = [];
    do {
      const x = id % stride,
        z = Math.floor(id / stride);
      ring.push({ x, z });
      const end = /** @type {number} */ (next.get(id));
      next.delete(id);
      twiceArea += x * Math.floor(end / stride) - z * (end % stride);
      id = end;
    } while (id !== start);
    // Ignore patches and holes smaller than a circle five metres across.
    if (Math.abs(twiceArea) < 2 * Math.PI * 2.5 ** 2) continue;
    // Smooth over several samples to soften steps without joining adjacent patches.
    const n = ring.length;
    let points = ring;
    for (let pass = 0; pass < (n < 16 ? 1 : 4); pass++) {
      points = points.map((p, i) => {
        const a = points[(i + n - 2) % n],
          b = points[(i + n - 1) % n],
          c = points[(i + 1) % n],
          d = points[(i + 2) % n];
        return {
          x: (a.x + 4 * b.x + 6 * p.x + 4 * c.x + d.x) / 16,
          z: (a.z + 4 * b.z + 6 * p.z + 4 * c.z + d.z) / 16,
        };
      });
    }
    rings.push(points);
  }
  return rings;
}
