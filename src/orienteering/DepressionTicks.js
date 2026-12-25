/** Measure the smoothed ring in world metres before applying the map scale.
 * @param {{x:number,z:number}[]} path */
export function isShortRing(path) {
  const first = path[0],
    last = path[path.length - 1];
  if (first.x !== last.x || first.z !== last.z) return false;
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    length += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    if (length >= 30) return false;
  }
  return true;
}

/** HeightMap traces high ground on the left in world (x,z) coordinates.
 * Clockwise loops therefore enclose low ground.
 * @param {{x:number,z:number}[]} path */
export function depressionTicks(path) {
  const first = path[0],
    last = path[path.length - 1];
  if (first.x !== last.x || first.z !== last.z) return [];
  let area = 0,
    min = Infinity,
    max = -Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    area += a.x * b.z - b.x * a.z;
    min = Math.min(min, b.x - b.z);
    max = Math.max(max, b.x - b.z);
  }
  if (area >= 0) return [];

  // Intersect the contour with a SW-NE line. Use the outermost crossings
  // and limit each tick to its own interior span on concave contours.
  const offset = (min + max) / 2;
  /** @type {{x:number,i:number}[]} */
  const crossings = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    const u = a.x - a.z,
      v = b.x - b.z;
    if (u > offset === v > offset) continue;
    crossings.push({ i, x: a.x + ((b.x - a.x) * (offset - u)) / (v - u) });
  }
  crossings.sort((a, b) => a.x - b.x);
  if (crossings.length < 2) return [];
  return [crossings[0], crossings[crossings.length - 1]].map(({ x, i }) => {
    const z = x - offset;
    // The right-hand normal of the crossed segment points downhill.
    const dx = path[i].x - path[i - 1].x,
      dz = path[i].z - path[i - 1].z;
    const size = Math.hypot(dx, dz);
    const nx = dz / size,
      nz = -dx / size;
    let length = 6;
    // Limit the tick to 30% of the space along its actual normal.
    for (let j = 1; j < path.length; j++) {
      if (j === i) continue;
      const a = path[j - 1],
        b = path[j];
      const u = (a.x - x) * dx + (a.z - z) * dz;
      const v = (b.x - x) * dx + (b.z - z) * dz;
      if (u > 0 === v > 0) continue;
      const t = u / (u - v);
      const distance =
        (a.x - x + t * (b.x - a.x)) * nx + (a.z - z + t * (b.z - a.z)) * nz;
      if (distance > 1e-8) length = Math.min(length, 0.3 * distance);
    }
    return { x, z, endX: x + nx * length, endZ: z + nz * length };
  });
}
