// Interpolate seeded noise continuously across plant tile boundaries.
/** @param {number} w @param {number} h @param {number} step */
function patchField(w, h, step) {
  const stride = Math.ceil(w / step) + 1;
  let seed = 7391 + step * 191;
  const grid = Float32Array.from(
    { length: stride * (Math.ceil(h / step) + 1) },
    () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5,
  );
  /** @param {number} t */
  const smooth = (t) => t * t * (3 - 2 * t);
  /** @param {number} x @param {number} z */
  return (x, z) => {
    const i = Math.floor(z / step) * stride + Math.floor(x / step);
    const u = smooth((x % step) / step),
      v = smooth((z % step) / step);
    const a = grid[i] * (1 - u) + grid[i + 1] * u;
    const b = grid[i + stride] * (1 - u) + grid[i + stride + 1] * u;
    return a * (1 - v) + b * v;
  };
}

// RGBA stores slope, local relief, spruce coverage and a slowly varying patch pattern.
/** @param {import("./HeightMap.js").default} hm */
export function groundMask(hm) {
  const w = hm.getXsize(),
    h = hm.getZsize();
  const pixels = new Uint8ClampedArray(w * h * 4);
  const heights = hm.h;
  const broad = patchField(w, h, 19),
    medium = patchField(w, h, 7),
    fine = patchField(w, h, 3);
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
      pixels[4 * i + 3] = 128 + 162 * broad(x, z) + 108 * medium(x, z) + 65 * fine(x, z);
    }
  }
  return new Uint8Array(pixels.buffer);
}

/** @param {Uint8Array} pixels @param {number} w
 * @param {{mesh:{name:string,position:{x:number,z:number},scaling:{x:number}}}[]} trees */
export function addSpruceShade(pixels, w, trees) {
  const h = pixels.length / (4 * w);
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

// Midpoints of the rock and lichen transitions in TerrainMaterial.
export const rockSlope = 0.51,
  lichenRidge = 0.795;

/** Generalize fine ground detail into two-metre map cells.
 * @param {Uint8Array} cover @param {ArrayLike<number>} heights
 * @param {number} size @param {number} water */
export function outcropCells(cover, heights, size, water) {
  const width = Math.floor(size / 2);
  const cells = new Uint8Array(width * width);
  for (let z = 0; z < width; z++)
    for (let x = 0; x < width; x++) {
      let votes = 0;
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) {
          const p = (2 * z + j) * size + 2 * x + i;
          if (heights[p] <= water + 0.65) continue;
          const variation = (cover[4 * p + 3] / 255 - 0.5) * 0.6;
          if (
            cover[4 * p] / 255 + variation * 0.35 >= rockSlope ||
            cover[4 * p + 1] / 255 + variation * 0.55 >= lichenRidge
          )
            votes++;
        }
      if (votes >= 3) cells[z * width + x] = 1;
    }
  return cells;
}

// Pale branching tips over darker stems, wrapped at every edge of the tile.
export function lichenTexture() {
  const size = 512;
  const pixels = new Uint8ClampedArray(size * size);
  let state = 5167;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  /** @param {number} x @param {number} y @param {number} angle @param {number} depth */
  function fork(x, y, angle, depth) {
    const length = 1.6 + depth * 0.9 + random() * 2;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    const tone = 196 - depth * 42 + random() * 60;
    for (let d = 0; d < length; d += 0.7) {
      const i = Math.floor(x + dx * d + size) % size,
        j = Math.floor(y + dy * d + size) % size;
      const k = j * size + i;
      pixels[k] = Math.max(pixels[k], tone);
      const neighbour = j * size + ((i + 1) % size);
      pixels[neighbour] = Math.max(pixels[neighbour], tone * 0.57);
    }
    if (depth === 0) return;
    for (const side of [-1, 1])
      fork(
        x + dx * length,
        y + dy * length,
        angle + side * (0.3 + random() * 0.85),
        depth - 1,
      );
  }
  for (let n = 0; n < 155; n++) {
    const x = random() * size,
      y = random() * size;
    const shoots = 12 + random() * 26;
    for (let i = 0; i < shoots; i++) {
      const angle = random() * Math.PI * 2;
      const radius = random() * 17;
      fork(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, angle, 2);
    }
  }
  return new Uint8Array(pixels.buffer);
}
