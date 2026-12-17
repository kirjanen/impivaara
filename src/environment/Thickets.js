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
    for (let attempt = 0; attempt < 400 && this.patches.length < 16; attempt++) {
      const radius = 38 + random() * 36;
      const x = radius + random() * (size - 2 * radius);
      const z = radius + random() * (size - 2 * radius);
      if (
        terrain.getY(x, z) <= dry ||
        this.patches.some((p) => Math.hypot(x - p.x, z - p.z) < radius + p.radius)
      )
        continue;
      const points = outline(x, z, radius, random);
      if (points.some((p) => terrain.getY(p.x, p.z) <= dry)) continue;
      this.patches.push({ x, z, radius, points });
    }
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
