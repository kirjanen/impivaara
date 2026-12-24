import { isShortRing } from "../orienteering/DepressionTicks.js";
import { randomStream } from "../seeds.js";
import { config } from "../config.js";

/** @typedef {{x:number,z:number}} Point
 * @typedef {{points:Point[],length:number,drop:number}} Cliff */

/** Select continuous steep stretches of the actual printed contours.
 * @param {import("./HeightMap.js").default} hm
 * @param {{path:Point[],height:number}[]} contours
 * @param {string} seed */
export function selectCliffs(hm, contours, seed) {
  const random = randomStream(seed, "cliffs");
  const size = hm.getXsize();
  /** @type {Cliff[]} */
  const cliffs = [];
  /** @param {Point} p */
  function grade(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z);
    if (x < 6 || z < 6 || x >= size - 6 || z >= size - 6) return 0;
    return (
      Math.hypot(
        hm.get(x + 3, z) - hm.get(x - 3, z),
        hm.get(x, z + 3) - hm.get(x, z - 3),
      ) / 6
    );
  }
  for (const { height, path } of contours) {
    if (height < config.terrain.waterLevel + 5 || isShortRing(path)) continue;
    for (let i = 0; i < path.length - 1; i++) {
      const slope = grade(path[i]);
      if (slope < 0.5) continue;
      const strength = Math.min(1, (slope - 0.5) / 0.34);
      if (random() > 0.09 + 0.86 * strength) continue;
      const target = 11 + 17 * strength;
      let length = 0,
        end = i;
      while (end + 1 < path.length && length < target) {
        const a = path[end],
          b = path[end + 1];
        if (grade(b) < 0.44) break;
        length += Math.hypot(b.x - a.x, b.z - a.z);
        end++;
      }
      if (length < 8) continue;
      cliffs.push({ points: path.slice(i, end + 1), length, drop: 1.6 + 2.6 * strength });
      // Shorter gaps on steep slopes allow more faces as well as longer ones.
      let gap = 42 - 34 * strength;
      i = end;
      while (i + 1 < path.length && gap > 0) {
        const a = path[i],
          b = path[++i];
        gap -= Math.hypot(b.x - a.x, b.z - a.z);
      }
    }
  }
  // Thin the existing selection without moving the retained cliff faces.
  const keep = randomStream(seed, "cliff-density");
  let remaining = Math.round(cliffs.length * 0.6);
  return cliffs.filter((_, i) => {
    if (keep() >= remaining / (cliffs.length - i)) return false;
    remaining--;
    return true;
  });
}

/** Compress the slope into a rock step. Blend back into the hillside
 * at either end and use the nearest segment to avoid stacking displacements.
 * @param {import("./HeightMap.js").default} surface @param {Cliff[]} cliffs */
export function carveCliffs(surface, cliffs) {
  const size = surface.getXsize();
  const mask = new Uint8Array((size * size) / 4);
  /** @type {Map<number,{distance:number,offset:number}>} */
  const nearest = new Map();
  for (const { points, length, drop } of cliffs) {
    let along = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      const span = Math.hypot(dx, dz);
      if (!span) continue;
      for (let z = Math.ceil(Math.min(a.z, b.z) - 4); z <= Math.max(a.z, b.z) + 4; z++) {
        for (
          let x = Math.ceil(Math.min(a.x, b.x) - 4);
          x <= Math.max(a.x, b.x) + 4;
          x++
        ) {
          const t = Math.max(
            0,
            Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (span * span)),
          );
          const distance = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
          const index = z * size + x;
          if (surface.h[index] <= config.terrain.waterLevel + 0.5) continue;
          if (distance >= 4 || distance >= (nearest.get(index)?.distance ?? Infinity))
            continue;
          const side = ((z - a.z) * dx - (x - a.x) * dz) / span;
          const at = along + t * span;
          const fade = Math.min(1, at / 3, (length - at) / 3, (4 - distance) / 3);
          const offset = 0.5 * drop * Math.tanh(side * 2.7) * fade;
          nearest.set(index, { distance, offset });
          if (distance < 1.6 && fade > 0.25) mask[(z >> 1) * (size / 2) + (x >> 1)] = 255;
        }
      }
      along += span;
    }
  }
  for (const [i, { offset }] of nearest)
    surface.h[i] = Math.max(config.terrain.waterLevel + 0.5, surface.h[i] + offset);
  return mask;
}
