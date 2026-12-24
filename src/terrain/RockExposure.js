import { outcropCells } from "./GroundCover.js";

// Rank the original two-metre cells within this terrain, so maps with
// different relief keep the same fraction of their original rock area.
/** @param {Uint8Array} cover @param {import("./HeightMap.js").default} hm @param {number} water */
export function rockExposure(cover, hm, water) {
  const size = hm.getXsize(),
    width = Math.floor(size / 2);
  const cells = outcropCells(cover, hm.h, size, water);
  const range = Math.max(1, hm.getMax() - water);
  const scores = new Float32Array(cells.length);
  const candidates = [];
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i]) continue;
    const p = Math.floor(i / width) * 2 * size + 2 * (i % width);
    const height = (hm.h[p] + hm.h[p + 1] + hm.h[p + size] + hm.h[p + size + 1]) / 4;
    const slope =
      (cover[p * 4] +
        cover[(p + 1) * 4] +
        cover[(p + size) * 4] +
        cover[(p + size + 1) * 4]) /
      (4 * 255);
    scores[i] = slope * (0.2 + (height - water) / range);
    candidates.push(i);
  }
  candidates.sort((a, b) => scores[b] - scores[a]);
  cells.fill(0);
  for (let i = 0; i < Math.round(candidates.length / 2); i++) cells[candidates[i]] = 1;
  return cells;
}
