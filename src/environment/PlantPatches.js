import { bog, openBog } from "../terrain/Wetlands.js";
import { config } from "../config.js";

export const tileSize = 8;
export const groundRange = 40,
  woodyRange = 80;
export const species = [
  { name: "bilberry", min: 0.225, max: 0.6 },
  { name: "lingonberry", min: 0.15, max: 0.375 },
  { name: "grass", min: 0.15, max: 0.6 },
  { name: "shrub", min: 0.65, max: 1.25 },
  { name: "spruceSapling", min: 0.55, max: 3.3 },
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
 * @param {import("../orienteering/Course.js").default} course
 * @param {"all"|"low"|"woody"} [group] */
export function growTile(tx, tz, mask, terrain, course, group = "all") {
  const size = terrain.hm.getXsize();
  const plants = [];
  // Independent thinning preserves surviving plants when the draw range changes.
  const seed = Math.imul(tx + 11, 73856093) ^ Math.imul(tz + 13, 19349663);
  const keepLow = generator(seed),
    keepWoody = generator(seed ^ 0x7f4a7c15);
  for (let layer = 0; layer < 3; layer++) {
    const salt = Math.imul(layer, 0x9e3779b9);
    const random = generator(
      Math.imul(tx + 1, 73856093) ^ Math.imul(tz + 1, 19349663) ^ salt,
    );
    const maxRange = layer === 0 ? groundRange : layer === 1 ? 24 : 18;
    if (group !== "woody")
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
          if (keepLow() < 0.5) continue;
          plants.push({
            x,
            y,
            z,
            kind,
            height,
            range: Math.min(range, maxRange),
            cos: Math.cos(yaw),
            sin: Math.sin(yaw),
          });
        }
      }

    // Separate seed keeps the low ground cover unchanged.
    if (group === "low") continue;
    const woody = generator(
      Math.imul(tx + 17, 83492791) ^ Math.imul(tz + 3, 2654435761) ^ salt,
    );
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
        preference < 0.24 + (0.52 * mask[k + 2]) / 255 + (0.24 * mask[k + 1]) / 255
          ? 4
          : 3;
      const { min, max } = species[kind];
      const yaw = woody() * Math.PI * 2;
      const height = min + woody() * (max - min);
      if (keepWoody() < (kind === 4 ? 0.75 : 0.5)) continue;
      plants.push({
        x,
        y,
        z,
        kind,
        height,
        range: (maxRange * woodyRange) / groundRange,
        cos: Math.cos(yaw),
        sin: Math.sin(yaw),
      });
    }
  }
  return plants;
}

/** @param {number} distance @param {number} range */
export function visibility(distance, range) {
  const t = Math.min(1, Math.max(0, (range - distance) / 6));
  return t * t * (3 - 2 * t);
}
