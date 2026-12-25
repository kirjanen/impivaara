// Draw overlapping moss cushions with shadowed rims and tiny star-shaped shoots.
// Every stamp wraps at the tile edges so the texture can repeat without mirroring.
export function mossTexture() {
  const size = 512;
  const pixels = new Uint8ClampedArray(size * size * 4);
  let seed = 3917;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 46;
    pixels[i + 1] = 52;
    pixels[i + 2] = 23;
    pixels[i + 3] = 255;
  }
  for (let n = 0; n < 490; n++) {
    const x = random() * size,
      z = random() * size,
      r = 9 + random() * 21;
    const gold = random(),
      tone = 0.65 + 0.35 * random();
    for (let j = 0; j < r * r * 0.16; j++) {
      const a = random() * 2 * Math.PI,
        t = Math.sqrt(random());
      const cx = x + r * t * Math.cos(a),
        cz = z + r * t * Math.sin(a);
      const light = tone * (1 - 0.56 * t * t) * (0.65 + 0.35 * random());
      const phase = random() * Math.PI;
      for (let leaf = 0; leaf < 6; leaf++) {
        const angle = phase + (leaf * Math.PI) / 3 + random() * 0.32;
        const dx = Math.cos(angle),
          dz = Math.sin(angle);
        const length = 2 + random() * 3;
        for (let d = 0; d < length; d += 0.8) {
          const px = Math.floor(cx + dx * d + size) % size,
            pz = Math.floor(cz + dz * d + size) % size;
          const i = 4 * (pz * size + px);
          const value = light * (0.6 + (0.65 * d) / length);
          if (value * 184 <= pixels[i + 1]) continue;
          pixels[i] = value * (98 + gold * 78);
          pixels[i + 1] = value * 184;
          pixels[i + 2] = value * (45 + gold * 24);
        }
      }
    }
  }
  return new Uint8Array(pixels.buffer);
}

// Green tracks the rise from shaded cushion rims to bright shoot tips.
// Blur across tile boundaries before differentiating to avoid sparkling pixels.
/** @param {Uint8Array} pixels @param {number} size */
export function mossNormals(pixels, size) {
  const normals = new Uint8ClampedArray(pixels.length);
  const horizontal = new Float32Array(size * size),
    height = new Float32Array(size * size);
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const i = z * size + x;
      const west = z * size + ((x + size - 1) % size),
        east = z * size + ((x + 1) % size);
      horizontal[i] =
        (pixels[4 * west + 1] + 2 * pixels[4 * i + 1] + pixels[4 * east + 1]) / (4 * 255);
    }
  for (let i = 0; i < height.length; i++) {
    height[i] =
      (horizontal[(i + height.length - size) % height.length] +
        2 * horizontal[i] +
        horizontal[(i + size) % height.length]) /
      4;
  }
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const i = z * size + x;
      let dx = 0,
        dy = 0;
      // Short baseline for individual leaves, wider baseline for the cushions.
      for (const step of [1, 5]) {
        const weight = step === 1 ? 1.25 : 0.65;
        dx +=
          weight *
          (height[z * size + ((x + size - step) % size)] -
            height[z * size + ((x + step) % size)]);
        dy +=
          weight *
          (height[((z + size - step) % size) * size + x] -
            height[((z + step) % size) * size + x]);
      }
      const scale = 127.5 / Math.sqrt(1 + dx * dx + dy * dy);
      normals[4 * i] = 127.5 + scale * dx;
      normals[4 * i + 1] = 127.5 + scale * dy;
      normals[4 * i + 2] = 127.5 + scale;
      normals[4 * i + 3] = 255;
    }
  return new Uint8Array(normals.buffer);
}
