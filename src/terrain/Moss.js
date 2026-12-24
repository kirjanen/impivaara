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
