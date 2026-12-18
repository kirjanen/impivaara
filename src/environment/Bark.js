import { randomStream } from "../seeds.js";

// Bake irregular plates and dark crevices once into the shared needle atlas.
/** @param {CanvasRenderingContext2D} ctx @param {boolean} pine */
export function drawBark(ctx, pine) {
  const rng = randomStream("97", pine ? "pine-bark" : "spruce-bark");
  const width = 256,
    height = pine ? 1024 : 736;
  const image = ctx.createImageData(width, height);
  const w = pine ? 22 : 14,
    h = pine ? 68 : 32;
  const cols = Math.ceil(width / w) + 6,
    rows = Math.ceil(height / h) + 6;
  const cells = Array.from({ length: rows * cols }, (_, i) => ({
    x: (i % cols) - 3 + 0.12 + 0.76 * rng(),
    y: Math.floor(i / cols) - 3 + 0.12 + 0.76 * rng(),
    shade: rng() * 57,
  }));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u =
        (x +
          3 * Math.sin(y * 0.058 + x * 0.04) +
          1.2 * Math.sin(y * 0.22 + x * 0.15) +
          rng()) /
        w;
      const v = (y + 4 * Math.sin(x * 0.17 + y * 0.11) + 2 * rng()) / h;
      let nearest = Infinity,
        next = Infinity,
        tone = 0;
      for (let j = Math.floor(v) + 2; j <= Math.floor(v) + 4; j++) {
        for (let i = Math.floor(u) + 2; i <= Math.floor(u) + 4; i++) {
          const cell = cells[j * cols + i];
          const dx = u - cell.x,
            dy = v - cell.y;
          const d = dx * dx + dy * dy;
          if (d < nearest) {
            next = nearest;
            nearest = d;
            tone = cell.shade + dx * 44;
          } else if (d < next) next = d;
        }
      }
      const edge = Math.sqrt(next) - Math.sqrt(nearest);
      const ridge = Math.min(1, edge * (pine ? 7 : 10));
      const grain = 15 * Math.sin(5 * u * w + y * 0.08) + 50 * (rng() - 0.5);
      const value = 68 + ridge * (105 + tone) + grain;
      const index = 4 * (y * width + x);
      image.data[index] = value;
      image.data[index + 1] = value * (pine ? 0.95 : 1);
      image.data[index + 2] = value * (pine ? 0.87 : 0.98);
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, pine ? 256 : 0, pine ? 0 : 288);
}

// Inset the foliage mask to stop bark bleeding into transparent tips in mipmaps.
export const branchUV = [
  0.5, 0, 0, 0.68, 1, 0.68, 0.5, 0.5, 0.5, 1, 0.14, 1, 0.86, 1,
].map((n, i) => (8 + 240 * n) / (i % 2 ? 1024 : 512));
