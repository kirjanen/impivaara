// RGBA stores slope, local relief, spruce coverage and a slowly varying patch pattern.
/** @param {import("./HeightMap.js").default} hm
 * @param {{mesh:{name:string,position:{x:number,z:number},scaling:{x:number}}}[]} trees */
export function groundMask(hm, trees) {
  const w = hm.getXsize(),
    h = hm.getZsize();
  const pixels = new Uint8ClampedArray(w * h * 4);
  const heights = hm.h;
  for (let z = 0; z < h; z++) {
    const row = z * w;
    const below = Math.max(0, z - 1) * w,
      above = Math.min(h - 1, z + 1) * w;
    const south = Math.max(0, z - 14) * w,
      north = Math.min(h - 1, z + 14) * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      const dx =
        heights[row + Math.min(w - 1, x + 1)] - heights[row + Math.max(0, x - 1)];
      const dz = heights[above + x] - heights[below + x];
      const relief =
        heights[i] -
        0.25 *
          (heights[row + Math.max(0, x - 14)] +
            heights[row + Math.min(w - 1, x + 14)] +
            heights[south + x] +
            heights[north + x]);
      pixels[4 * i] = Math.sqrt(dx * dx + dz * dz) * 128;
      pixels[4 * i + 1] = 128 + relief * 65;
      pixels[4 * i + 3] =
        128 +
        47 * Math.sin(x * 0.19 + z * 0.13) +
        43 * Math.sin(z * 0.33 - x * 0.1) +
        29 * Math.cos(x * 0.51 + z * 0.24);
    }
  }
  for (const { mesh } of trees) {
    if (!mesh.name.startsWith("spruce")) continue;
    const { x, z } = mesh.position,
      radius = 2.3 * mesh.scaling.x;
    for (
      let j = Math.max(0, Math.ceil(z - radius));
      j <= Math.min(h - 1, z + radius);
      j++
    ) {
      for (
        let i = Math.max(0, Math.ceil(x - radius));
        i <= Math.min(w - 1, x + radius);
        i++
      ) {
        const falloff = Math.max(
          0,
          1 - ((x - i) ** 2 + (z - j) ** 2) / (radius * radius),
        );
        const k = 4 * (j * w + i) + 2;
        pixels[k] = Math.max(pixels[k], 255 * falloff * falloff * (3 - 2 * falloff));
      }
    }
  }
  return new Uint8Array(pixels.buffer);
}

// One repeating texture packs needles, granite grain, soil and patch noise.
/** @param {number} size Power of two, at least 64. */
export function groundDetails(size) {
  const pixels = new Uint8ClampedArray(size * size * 4);
  let seed = 381;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = new Float32Array(size * size);
  for (const step of [64, 32, 16, 8, 4, 2, 1]) {
    const width = size / step;
    const grid = Float32Array.from({ length: width * width }, () => random() - 0.5);
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / step) * width,
        next = (row + width) % grid.length,
        v = (y % step) / step;
      for (let x = 0; x < size; x++) {
        const a = Math.floor(x / step),
          b = (a + 1) % width,
          u = (x % step) / step;
        const top = grid[row + a] * (1 - u) + grid[row + b] * u;
        const bottom = grid[next + a] * (1 - u) + grid[next + b] * u;
        const n = top * (1 - v) + bottom * v;
        const i = y * size + x;
        noise[i] += n;
        if (step === 8) pixels[i * 4 + 3] = 128 + noise[i] * 94;
        if (step === 1) {
          pixels[i * 4 + 1] = 130 + noise[i] * 29 + n * 110 + (n > 0.36 ? 28 : 0);
          pixels[i * 4 + 2] = 115 + noise[i] * 56 + n * 44;
        }
      }
    }
  }
  // Fallen needles wrap across the tile edges.
  for (let i = 0; i < 6300; i++) {
    const x = random() * size,
      y = random() * size,
      angle = random() * Math.PI * 2;
    const dx = Math.cos(angle),
      dy = Math.sin(angle),
      length = 5 + random() * 14;
    const tone = 65 + random() * 190;
    for (let n = 0; n < length; n += 0.7) {
      const a = Math.floor(x + n * dx + size) % size,
        b = Math.floor(y + n * dy + size) % size;
      pixels[4 * (b * size + a)] = tone;
    }
  }
  return new Uint8Array(pixels.buffer);
}
