import { config } from "../config.js";
import { randomStream } from "../seeds.js";

/** Raise the walking and rendering surface only. Contours use the original heights.
 * @param {import("./Terrain.js").default} terrain */
export function addKnolls(terrain) {
  const { surface, hm, thickets } = terrain;
  const random = randomStream(terrain.seed, "knolls");
  const width = hm.getXsize(),
    depth = hm.getZsize();
  const { knolls, waterLevel } = config.terrain;
  /** @type {{x:number,z:number}[]} */
  const points = [];
  for (let n = 0; n < knolls * 100 && points.length < knolls; n++) {
    const x = 8 + Math.floor(random() * (width - 16)),
      z = 8 + Math.floor(random() * (depth - 16));
    const y = hm.get(x, z);
    if (
      y < waterLevel + 2 ||
      thickets.contains(x, z) ||
      points.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 24 ** 2)
    )
      continue;
    // A distinct summit needs a gentle base and a clear, dry footprint.
    let suitable = true;
    for (let j = -6; j <= 6 && suitable; j++)
      for (let i = -6; i <= 6; i++) {
        if (i * i + j * j > 36) continue;
        if (
          terrain.wetlandAt(x + i, z + j) ||
          terrain.isOutcrop(x + i, z + j) ||
          Math.abs(hm.get(x + i, z + j) - y) > 1.2
        ) {
          suitable = false;
          break;
        }
      }
    if (!suitable) continue;
    const rx = 4 + 2 * random(),
      rz = 4 + 2 * random(),
      rise = 1.5 + random();
    for (let j = -6; j <= 6; j++)
      for (let i = -6; i <= 6; i++) {
        const weight = 1 - (i / rx) ** 2 - (j / rz) ** 2;
        if (weight > 0) surface.h[(z + j) * width + x + i] += rise * weight * weight;
      }
    points.push({ x, z });
  }
  return points;
}
