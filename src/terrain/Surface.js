import HeightMap from "./HeightMap.js";
/** Follow the two triangles of each terrain ribbon cell.
 * @param {import("./HeightMap.js").default} hm
 * @param {number} x @param {number} z
 */
export function surfaceHeight(hm, x, z) {
  const i = Math.min(Math.floor(x), hm.getXsize() - 2);
  const j = Math.min(Math.floor(z), hm.getZsize() - 2);
  const u = x - i,
    v = z - j;
  const east = hm.get(i + 1, j),
    north = hm.get(i, j + 1);
  if (u + v <= 1) return (1 - u - v) * hm.get(i, j) + u * east + v * north;
  return (u + v - 1) * hm.get(i + 1, j + 1) + (1 - u) * north + (1 - v) * east;
}

/** Add overlapping, rounded hummocks and hollows to the rendering grid.
 * Keep the original height map for contours, course placement and ground cover.
 * @param {import("./HeightMap.js").default} base
 * @param {number} waterLevel
 */
export function forestFloor(base, waterLevel) {
  const width = base.getXsize(),
    depth = base.getZsize();
  const result = new HeightMap(width, depth);
  const h = result.h;
  const original = base.h;
  // Local random stream so detailing a course never changes its controls or trees.
  let seed = 8147;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < (width * depth) / 12; n++) {
    const cx = random() * (width - 1),
      cz = random() * (depth - 1);
    const rx = 1.6 + random() * 1.9,
      rz = 1.6 + random() * 1.9;
    const height = (random() < 0.5 ? -1 : 1) * (0.05 + 0.25 * random());
    for (
      let z = Math.max(0, Math.ceil(cz - rz));
      z <= Math.min(depth - 1, cz + rz);
      z++
    ) {
      const dz = (z - cz) / rz;
      for (
        let x = Math.max(0, Math.ceil(cx - rx));
        x <= Math.min(width - 1, cx + rx);
        x++
      ) {
        const dx = (x - cx) / rx;
        const weight = 1 - dx * dx - dz * dz;
        if (weight > 0) h[z * width + x] += height * weight * weight;
      }
    }
  }
  for (let z = 0; z < depth; z++) {
    for (let x = 0; x < width; x++) {
      const i = z * width + x;
      const y = original[i];
      // Leave every cell touching water intact, then ease in over one vertical metre.
      let fade = Math.min(1, Math.max(0, y - waterLevel));
      if (fade > 0) {
        for (let j = Math.max(0, z - 1); j <= Math.min(depth - 1, z + 1); j++) {
          const row = j * width;
          if (
            original[row + Math.max(0, x - 1)] <= waterLevel ||
            original[row + x] <= waterLevel ||
            original[row + Math.min(width - 1, x + 1)] <= waterLevel
          )
            fade = 0;
        }
      }
      h[i] = y + fade * Math.max(-0.3, Math.min(0.3, h[i]));
    }
  }
  return result;
}
