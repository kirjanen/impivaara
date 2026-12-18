import { randomStream } from "../seeds.js";
import { mainland } from "../terrain/Mainland.js";
import { config } from "../config.js";
export default class Course {
  /**
   * @param {import("../terrain/HeightMap.js").default} heightMap
   * @param {string} seed
   * @param {number} waterLevel
   */
  constructor(heightMap, waterLevel, seed) {
    this.random = randomStream(seed, "controls");
    const hm = heightMap;
    const onLand = mainland(hm, waterLevel);
    const xs = hm.getXsize();
    const zs = hm.getZsize();
    const x1 = 0.1 * xs;
    const x2 = 0.4 * xs;
    const x3 = 0.6 * xs;
    const x4 = 0.9 * xs;
    const z1 = 0.1 * zs;
    const z2 = 0.3 * zs;
    const z3 = 0.4 * zs;
    const z4 = 0.6 * zs;
    const z5 = 0.7 * zs;
    const z6 = 0.9 * zs;
    /** @type {{x:number,z:number}[]} */
    const controls = [];

    controls[0] = this.findControlPoint(hm, waterLevel, onLand, x1, z1, x2, z2);
    controls[1] = this.findControlPoint(hm, waterLevel, onLand, x1, z3, x2, z4);
    controls[2] = this.findControlPoint(hm, waterLevel, onLand, x1, z5, x2, z6);
    controls[3] = this.findControlPoint(hm, waterLevel, onLand, x3, z5, x4, z6);
    controls[4] = this.findControlPoint(hm, waterLevel, onLand, x3, z3, x4, z4);
    controls[5] = this.findControlPoint(hm, waterLevel, onLand, x3, z1, x4, z2);

    this.controls = controls;
    // The map circles mark boulders. Only the finish flag faces the incoming runner.
    this.flags = controls.map((point, i) => {
      if (i === 0) return point;
      const previous = controls[i - 1];
      const dx = point.x - previous.x;
      const dz = point.z - previous.z;
      const side = i === controls.length - 1 ? -1 : 1;
      const scale = (side * config.game.flagOffset) / Math.hypot(dx, dz);
      return { x: point.x + dx * scale, z: point.z + dz * scale };
    });
    // Place the runner behind K on the first leg's centre line.
    const [k, first] = controls;
    const dx = first.x - k.x,
      dz = first.z - k.z;
    const scale = 5 / Math.hypot(dx, dz);
    this.start = { x: k.x - dx * scale, z: k.z - dz * scale };
    this.clearings = [this.start, ...controls, ...this.flags.slice(1)];
  }

  /** @param {number} x @param {number} z @param {number} radius */
  isClear(x, z, radius) {
    const limit = (config.game.flagClearance + radius) ** 2;
    return this.clearings.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 > limit);
  }

  /**
   * @param {import("../terrain/HeightMap.js").default} hm
   * @param {number} waterLevel
   * @param {(x:number,z:number)=>boolean} onLand
   * @param {number} x1
   * @param {number} z1
   * @param {number} x2
   * @param {number} z2
   */
  findControlPoint(hm, waterLevel, onLand, x1, z1, x2, z2) {
    const minHeight = waterLevel + config.terrain.minLandHeight;
    for (let attempt = 0; attempt < 100; attempt++) {
      const x = Math.floor((x2 - x1) * this.random() + x1);
      const z = Math.floor((z2 - z1) * this.random() + z1);
      if (hm.get(x, z) > minHeight && onLand(x, z)) return { x, z };
    }
    // Expand the search if this part of the course contains only islands.
    let bestDistance = Infinity;
    let best;
    for (let z = 1; z < hm.getZsize() - 1; z++) {
      for (let x = 1; x < hm.getXsize() - 1; x++) {
        if (hm.get(x, z) <= minHeight || !onLand(x, z)) continue;
        const distance = (x - (x1 + x2) / 2) ** 2 + (z - (z1 + z2) / 2) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = { x, z };
        }
      }
    }
    if (best) return best;
    throw new Error("Rastille ei löytynyt kuivaa paikkaa.");
  }
}

export { Course };
