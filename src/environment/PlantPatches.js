import { bog, openBog } from "../terrain/Wetlands.js";
import { config } from "../config.js";

export const tileSize = 8;
export const species = [
  { name: "bilberry", min: 0.225, max: 0.6 },
  { name: "lingonberry", min: 0.15, max: 0.375 },
  { name: "grass", min: 0.15, max: 0.6 },
  { name: "shrub", min: 0.65, max: 1.25 },
  { name: "spruceSapling", min: 0.55, max: 1.65 },
  { name: "sedge", min: 0.22, max: 0.68 },
];

/** @param {number} seed */
export function generator(seed) {
  let state = seed >>> 0;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** @param {number} tx @param {number} tz
 * @param {Uint8Array} mask
 * @param {import("../terrain/Terrain.js").default} terrain
 * @param {import("../orienteering/Course.js").default} course */
export function growTile(tx, tz, mask, terrain, course) {
  const random = generator(Math.imul(tx + 1, 73856093) ^ Math.imul(tz + 1, 19349663));
  const size = terrain.hm.getXsize();
  const plants = [];
  for (let n = 0; n < 6; n++) {
    const cx = (tx + random()) * tileSize,
      cz = (tz + random()) * tileSize;
    const index = 4 * (Math.floor(cz) * size + Math.floor(cx));
    const shade = mask[index + 2] / 255,
      patch = mask[index + 3] / 255;
    const moisture = 1 - mask[index + 1] / 255 + 0.35 * (0.5 - patch);
    if (random() < 0.1 + 0.45 * patch || mask[index] > 146) continue;
    const shore = terrain.getY(cx, cz) - config.terrain.waterLevel;
    const marsh = terrain.wetlandAt(cx, cz);
    const kind =
      marsh >= bog || (marsh && random() < 0.5)
        ? 5
        : shore > 0 && shore < 0.85 && shade < 0.35
          ? 2
          : random() < 0.32 * (1 - shade)
            ? 2
            : moisture + 0.3 * shade + 0.25 * (random() - 0.5) > 0.52
              ? 0
              : 1;
    const { min, max } = species[kind];
    const radius = 0.65 + random() * 1.7;
    // Stretch each patch along its own axis and taper growth at the edges.
    const axis = random() * Math.PI,
      ux = Math.cos(axis),
      uz = Math.sin(axis);
    const width = 0.45 + random() * 0.45;
    const count = Math.floor(9 + radius * (kind === 2 || kind === 5 ? 5 : 12));
    for (let j = 0; j < count; j++) {
      const angle = random() * Math.PI * 2;
      const edge = Math.sqrt(random());
      const along = radius * edge * Math.cos(angle);
      const across =
        radius * edge * width * Math.sin(angle) + 0.22 * along * Math.sin(3 * along);
      const x = cx + ux * along - uz * across,
        z = cz + uz * along + ux * across;
      if (x < 0 || z < 0 || x > size - 1 || z > size - 1) continue;
      const k = 4 * (Math.floor(z) * size + Math.floor(x));
      const y = terrain.getY(x, z);
      if (
        y <= config.terrain.waterLevel + 0.12 ||
        mask[k] > 155 ||
        (kind === 2 && mask[k + 2] > 90) ||
        !course.isClear(x, z, 0.3)
      )
        continue;
      const vigour = 0.7 * random() + 0.3 * (1 - edge * edge);
      const height = min + vigour * (max - min);
      const yaw = random() * Math.PI * 2;
      const range =
        height >= (kind === 2 || kind === 5 ? 0.33 : 0.495) && random() < 0.42
          ? 40
          : 16 + 9 * random();
      plants.push({
        x,
        y,
        z,
        kind,
        height,
        range,
        cos: Math.cos(yaw),
        sin: Math.sin(yaw),
      });
    }
  }

  // Separate seed keeps the low ground cover unchanged.
  const woody = generator(Math.imul(tx + 17, 83492791) ^ Math.imul(tz + 3, 2654435761));
  const ax = (tx + woody()) * tileSize,
    az = (tz + woody()) * tileSize;
  const count = 1 + Math.floor(woody() * 4);
  const preference = woody();
  for (let i = 0; i < count; i++) {
    const angle = woody() * 2 * Math.PI,
      radius = i === 0 ? 0 : 0.85 + woody() * 2.2;
    const x = ax + radius * Math.cos(angle),
      z = az + radius * Math.sin(angle);
    if (x < 0 || z < 0 || x > size - 1 || z > size - 1) continue;
    const k = 4 * (Math.floor(z) * size + Math.floor(x));
    const y = terrain.getY(x, z);
    if (
      y <= config.terrain.waterLevel + 0.55 ||
      terrain.wetlandAt(x, z) === openBog ||
      mask[k] > 110 ||
      mask[k + 2] > 210 ||
      !course.isClear(x, z, 1.35)
    )
      continue;
    if (woody() < 0.12 + (0.55 * mask[k + 3]) / 255) continue;
    const kind =
      preference < 0.24 + (0.52 * mask[k + 2]) / 255 + (0.24 * mask[k + 1]) / 255 ? 4 : 3;
    const { min, max } = species[kind];
    const yaw = woody() * Math.PI * 2;
    plants.push({
      x,
      y,
      z,
      kind,
      height: min + woody() * (max - min),
      range: 40,
      cos: Math.cos(yaw),
      sin: Math.sin(yaw),
    });
  }
  return plants;
}

/** @param {number} distance @param {number} range */
export function visibility(distance, range) {
  const t = Math.min(1, Math.max(0, (range - distance) / 6));
  return t * t * (3 - 2 * t);
}
