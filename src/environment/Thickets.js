import { config } from "../config.js";

/** Generate a closed, irregular stand on dry ground.
 * @param {number} x @param {number} z @param {number} radius @param {()=>number} random */
function outline(x, z, radius, random) {
  const angle = random() * Math.PI;
  const phase = random() * Math.PI * 2;
  const ratio = 0.5 + 0.4 * random();
  return Array.from({ length: 48 }, (_, i) => {
    const a = (i * Math.PI) / 24;
    const r =
      radius * (0.84 + 0.1 * Math.sin(3 * a + phase) + 0.06 * Math.sin(5 * a - phase));
    const u = r * Math.cos(a),
      v = r * ratio * Math.sin(a);
    return {
      x: x + u * Math.cos(angle) - v * Math.sin(angle),
      z: z + u * Math.sin(angle) + v * Math.cos(angle),
    };
  });
}

/** @param {ReturnType<typeof outline>} points @param {number} x @param {number} z */
function contains(points, x, z) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i],
      b = points[j];
    if (a.z > z !== b.z > z && x < a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z))
      inside = !inside;
  }
  return inside;
}

export class Thickets {
  /** @type {{x:number,z:number,radius:number,points:ReturnType<typeof outline>}[]} */
  patches = [];
  /** @param {{getY:(x:number,z:number)=>number}} terrain @param {()=>number} random */
  constructor(terrain, random) {
    const { size, waterLevel, minLandHeight } = config.terrain;
    const dry = waterLevel + minLandHeight;
    // Place the original stands first to preserve their seeded outlines.
    /** @param {number} count @param {number} minRadius @param {number} maxRadius @param {number} attempts */
    const place = (count, minRadius, maxRadius, attempts, fitOutline = false) => {
      const target = this.patches.length + count;
      for (
        let attempt = 0;
        attempt < attempts && this.patches.length < target;
        attempt++
      ) {
        const radius = minRadius + random() * (maxRadius - minRadius);
        const x = radius + random() * (size - 2 * radius);
        const z = radius + random() * (size - 2 * radius);
        if (
          terrain.getY(x, z) <= dry ||
          this.patches.some(
            (p) => Math.hypot(x - p.x, z - p.z) < (fitOutline ? 0 : radius) + p.radius,
          )
        )
          continue;
        const points = outline(x, z, radius, random);
        if (points.some((p) => terrain.getY(p.x, p.z) <= dry)) continue;
        // A large elongated stand may fit between existing stands even
        // when their bounding circles intersect. Keep its rim clear of each.
        if (
          fitOutline &&
          this.patches.some((p) =>
            points.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < p.radius + 3),
          )
        )
          continue;
        this.patches.push({ x, z, radius, points });
      }
    };
    place(16, 38, 74, 400);
    place(1, 90, 110, 1800, true);
    place(24, 12, 27, 600);
    // Estimate the proportion of plantable land using the same boundaries as the map.
    let land = 0,
      dense = 0;
    for (let z = 2; z < size; z += 4)
      for (let x = 2; x < size; x += 4) {
        if (terrain.getY(x, z) <= dry) continue;
        land++;
        if (this.contains(x, z)) dense++;
      }
    this.fraction = land ? dense / land : 0;
  }
  /** @param {number} x @param {number} z */
  contains(x, z) {
    return this.patches.some(
      (p) =>
        Math.abs(p.x - x) <= p.radius &&
        Math.abs(p.z - z) <= p.radius &&
        contains(p.points, x, z),
    );
  }
  /** @param {number} count @param {number} density */
  counts(count, density) {
    const replaced = Math.round(count * this.fraction);
    return { normal: count - replaced, small: density * replaced };
  }
}
