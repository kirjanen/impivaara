// One value per two-metre cell, shared by the paper map, plants and ground shader.
export const damp = 1,
  bog = 2,
  openBog = 3;

/** @param {import("./Terrain.js").default} terrain @param {number} water */
export function wetlands(terrain, water) {
  const { hm, outcrops, thickets } = terrain;
  const size = hm.getXsize(),
    width = size / 2;
  const low = Math.max(1, (hm.getMax() - water) * 0.32);
  const scores = new Float32Array(width * width);
  const cells = new Uint8Array(scores.length);
  // Compare the centre to its surroundings over a wider span than the small hummocks.
  for (let z = 9; z < size - 9; z += 2)
    for (let x = 9; x < size - 9; x += 2) {
      const y = hm.get(x, z),
        h = y - water;
      if (h <= 0.4 || h >= low) continue;
      const i = (z >> 1) * width + (x >> 1);
      if (outcrops[i]) continue;
      const east = hm.get(x + 8, z),
        west = hm.get(x - 8, z),
        north = hm.get(x, z + 8),
        south = hm.get(x, z - 8);
      const slope = Math.hypot(east - west, north - south) / 16;
      const basin = (east + west + north + south) * 0.25 - y;
      if (slope > 0.27 || basin < -0.75) continue;
      scores[i] = Math.max(0, 1 - h / low - 1.6 * slope + Math.min(0.18, basin * 0.18));
    }
  const bogCells = [],
    openCells = [];
  const scoresForRanking = new Float32Array(scores.length);
  // Average over 10 m to group nearby wet spots and leave steep banks dry.
  for (let z = 4; z < width - 4; z++)
    for (let x = 4; x < width - 4; x++) {
      const i = z * width + x;
      if (!scores[i]) continue;
      let total = 0;
      for (let row = i - 2 * width; row <= i + 2 * width; row += width)
        total +=
          scores[row - 2] +
          scores[row - 1] +
          scores[row] +
          scores[row + 1] +
          scores[row + 2];
      const wet = total / 25;
      if (wet < 0.24 || thickets.contains(2 * x + 1, 2 * z + 1)) continue;
      cells[i] = damp;
      if (wet >= 0.55) openCells.push(i);
      else if (wet >= 0.39) bogCells.push(i);
      scoresForRanking[i] = wet;
    }
  // Keep equal moisture levels together, including on perfectly flat ground.
  /** @param {number[]} group @param {number} fraction @param {number} lower @param {number} upper */
  function split(group, fraction, lower, upper) {
    if (!group.length) return;
    group.sort((a, b) => scoresForRanking[a] - scoresForRanking[b]);
    const boundary = scoresForRanking[group[Math.floor(group.length * fraction)]];
    for (const i of group) cells[i] = scoresForRanking[i] < boundary ? lower : upper;
  }
  split(bogCells, 0.15, damp, bog);
  split(openCells, 0.5, bog, openBog);
  return cells;
}
