import { randomStream } from "../seeds.js";

// Bake irregular plates and dark crevices once into the shared needle atlas.
/** @param {CanvasRenderingContext2D} ctx */
export function drawPineBark(ctx) {
  const rng = randomStream("97", "pine-bark");
  const width = 256,
    height = 1024;
  const image = ctx.createImageData(width, height);
  const w = 11,
    h = 34;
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
          1.5 * Math.sin(y * 0.116 + x * 0.08) +
          0.6 * Math.sin(y * 0.44 + x * 0.3) +
          rng()) /
        w;
      const v = (y + 2 * Math.sin(x * 0.34 + y * 0.22) + rng()) / h;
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
      const ridge = Math.min(1, edge * 7);
      const grain = 15 * Math.sin(5 * u * w + y * 0.08) + 50 * (rng() - 0.5);
      const value = 68 + ridge * (105 + tone) + grain;
      const index = 4 * (y * width + x);
      image.data[index] = value;
      image.data[index + 1] = value * 0.95;
      image.data[index + 2] = value * 0.87;
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 256, 0);
}

// Spruce has small overlapping scales with shaded lower lips and fine vertical grain.
/** @param {CanvasRenderingContext2D} ctx */
export function drawSpruceBark(ctx) {
  const rng = randomStream("97", "spruce-bark");
  const width = 256,
    height = 736;
  const image = ctx.createImageData(width, height);
  const relief = new Float32Array(width * height).fill(79);
  for (let row = -12; row < height + 12; row += 5) {
    for (let col = -8; col < width + 8; col += 6) {
      const cx = col + 6 * rng(),
        cy = row + 4 * rng(),
        rx = 3.5 + 3 * rng(),
        ry = 4 + 5 * rng();
      const shade = 121 + 76 * rng(),
        lean = rng() * 0.5 - 0.25;
      for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(height, cy + ry); y++) {
        const v = (y - cy) / ry;
        const edge = rx * Math.sqrt(Math.max(0, 1 - v * v)) * (0.85 + 0.25 * rng());
        const centre = cx + lean * (y - cy);
        for (
          let x = Math.max(0, Math.ceil(centre - edge));
          x < Math.min(width, centre + edge);
          x++
        ) {
          const u = (x - centre) / rx;
          const lip = 1 - u * u - v * v;
          relief[y * width + x] = shade + 24 * u - 14 * v - (lip < 0.18 ? 54 : 0);
        }
      }
    }
  }
  for (let i = 0; i < relief.length; i++) {
    const x = i % width,
      y = Math.floor(i / width);
    const value = relief[i] + 13 * Math.sin(2.4 * x + 0.12 * y) + 38 * (rng() - 0.5);
    image.data[4 * i] = value;
    image.data[4 * i + 1] = value * 0.99;
    image.data[4 * i + 2] = value * 0.96;
    image.data[4 * i + 3] = 255;
  }
  ctx.putImageData(image, 0, 288);
}

// Inset the foliage mask to stop bark bleeding into transparent tips in mipmaps.
export const branchUV = [
  0.5, 0, 0, 0.68, 1, 0.68, 0.5, 0.5, 0.5, 1, 0.14, 1, 0.86, 1,
].map((n, i) => (8 + 240 * n) / (i % 2 ? 1024 : 512));
