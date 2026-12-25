import { Thickets } from "../src/environment/Thickets.js";
import { randomStream } from "../src/seeds.js";
import { selectCliffs, carveCliffs } from "../src/terrain/Cliffs.js";
import { mossNormals, mossTexture } from "../src/terrain/Moss.js";
import { wetlands } from "../src/terrain/Wetlands.js";
import { addKnolls } from "../src/terrain/Knolls.js";
import { rockExposure } from "../src/terrain/RockExposure.js";
import { outcropRings } from "../src/orienteering/Outcrops.js";
import { forestFloor, surfaceHeight } from "../src/terrain/Surface.js";
import { test, expect } from "@playwright/test";
import {
  outcropCells,
  lichenTexture,
  addSpruceShade,
  groundMask,
  groundDetails,
} from "../src/terrain/GroundCover.js";

test("ground distinguishes ridges, depressions, slopes and spruce shade", () => {
  const w = 64;
  const hm = {
    getXsize: () => w,
    getZsize: () => w,
    h: new Float32Array(w * w).fill(10),
  };
  const at = (x, z) => z * w + x;
  hm.h[at(17, 17)] = 12;
  hm.h[at(43, 43)] = 8;
  hm.h[at(24, 22)] = 11.5;
  const tree = (name, x, z) => ({
    mesh: { name, position: { x, z }, scaling: { x: 2 } },
  });
  const mask = groundMask(hm);
  addSpruceShade(mask, w, [tree("spruce1", 34, 14), tree("pine1", 14, 34)]);
  const channel = (x, z, c) => mask[4 * at(x, z) + c];
  expect(channel(17, 17, 1)).toBeGreaterThan(200);
  expect(channel(43, 43, 1)).toBeLessThan(30);
  expect(channel(23, 22, 0)).toBeGreaterThan(180);
  expect(channel(34, 14, 2)).toBe(255);
  expect(channel(36, 14, 2)).toBeLessThan(255);
  expect(channel(36, 14, 2)).toBeGreaterThan(0);
  expect(channel(40, 14, 2)).toBe(0);
  expect(channel(14, 34, 2)).toBe(0);
});
test("forest floor textures are repeatable", () => {
  const tile = groundDetails(64);
  expect(tile.length).toBe(64 * 64 * 4);
  const copy = groundDetails(64);
  expect(tile.every((v, i) => v === copy[i])).toBe(true);
});

test("small terrain features leave contours and all shoreline cells intact", () => {
  const w = 96;
  const base = { getXsize: () => w, getZsize: () => w, h: Array(w * w).fill(8) };
  for (let i = 0; i < base.h.length; i++) if (i % w < 8) base.h[i] = 2;
  const original = base.h.slice();
  const surface = forestFloor(base, 3);
  expect(base.h).toEqual(original);
  const changes = surface.h.map((value, i) => value - original[i]);
  expect(Math.max(...changes)).toBeGreaterThan(0.2);
  expect(Math.min(...changes)).toBeLessThan(-0.2);
  expect(changes.every((v, i) => (i % w <= 8 ? v === 0 : Math.abs(v) <= 0.300001))).toBe(
    true,
  );
  expect(surfaceHeight(surface, 7.5, 50)).toBe(5);
  expect(surfaceHeight(surface, 41.5, 36)).toBeCloseTo(
    (surface.get(41, 36) + surface.get(42, 36)) / 2,
  );
});

test("lichen pattern is repeatable and contains both stems and pale tips", () => {
  const tile = lichenTexture();
  expect(tile.length).toBe(512 * 512);
  const copy = lichenTexture();
  expect(tile.every((v, i) => copy[i] === v)).toBe(true);
  expect(tile.some((v) => v > 220)).toBe(true);
  expect(tile.some((v) => v < 40)).toBe(true);
});

test("map shows exposed slopes and lichen ridges, skipping water and isolated flecks", () => {
  const cover = new Uint8Array(4 * 4 * 4).fill(128);
  const heights = new Float32Array(16).fill(5);
  for (const i of [0, 1, 4, 5, 8, 9, 12, 13, 15]) cover[4 * i] = 230;
  for (const i of [2, 3, 6]) cover[4 * i + 1] = 240;
  heights[8] = heights[9] = 0;
  expect([...outcropCells(cover, heights, 4, 0)]).toEqual([1, 1, 0, 0]);
});

test("outcrops omit four-metre patches and round larger boundaries", () => {
  expect(outcropRings(new Uint8Array(4).fill(1), 2)).toEqual([]);
  const rings = outcropRings(new Uint8Array(9).fill(1), 3);
  expect(rings).toHaveLength(1);
  expect(rings[0].some((p) => !Number.isInteger(p.x))).toBe(true);
});
test("open ground inside a rock area keeps the opposite winding", () => {
  const cells = new Uint8Array(100).fill(1);
  for (let z = 3; z < 7; z++) cells.fill(0, z * 10 + 3, z * 10 + 7);
  const rings = outcropRings(cells, 10);
  expect(rings).toHaveLength(2);
  const areas = rings.map((ring) =>
    ring.reduce((sum, p, i) => {
      const q = ring[(i + 1) % ring.length];
      return sum + p.x * q.z - p.z * q.x;
    }, 0),
  );
  expect(areas[0] * areas[1]).toBeLessThan(0);
});

test("half the outcrops remain, favouring higher and steeper ground", () => {
  const cover = new Uint8Array(64).fill(128);
  const h = [];
  for (let i = 0; i < 16; i++) {
    h.push(i < 8 ? 5 : 30);
    cover[4 * i] = i % 4 < 2 ? 150 : 230;
  }
  const hm = { h, getMax: () => 30, getXsize: () => 4 };
  expect([...rockExposure(cover, hm, 0)]).toEqual([0, 0, 1, 1]);
  h.fill(30);
  expect([...rockExposure(cover, hm, 0)]).toEqual([0, 1, 0, 1]);
  h.fill(0);
  expect([...rockExposure(cover, hm, 0)]).toEqual([0, 0, 0, 0]);
});

test("mapped knolls raise only the dry walking surface and repeat by seed", () => {
  const make = () => {
    const width = 256;
    const h = Array(width * width).fill(10);
    const hm = {
      getXsize: () => width,
      getZsize: () => width,
      get: (x, z) => (x < 48 ? 0 : 10),
    };
    const surface = { ...hm, h, get: (x, z) => h[z * width + x] };
    const points = addKnolls({
      seed: "test",
      hm,
      surface,
      thickets: { contains: () => false },
      isOutcrop: (x, z) => z < 48,
      wetlandAt: () => 0,
    });
    return { surface, points };
  };
  const { surface, points } = make();
  expect(points.length).toBeGreaterThan(0);
  expect(points).toEqual(make().points);
  for (const { x, z } of points) {
    expect(x >= 54 && z >= 54).toBe(true);
    const rise = surfaceHeight(surface, x, z) - 10;
    expect(rise >= 1.5 && rise <= 2.5).toBe(true);
    expect(surfaceHeight(surface, x + 6, z)).toBe(10);
  }
});

test("moss texture repeats with opaque dark cushions and green tips", () => {
  const tile = mossTexture(),
    copy = mossTexture();
  expect(tile.length).toBe(512 * 512 * 4);
  expect(tile.every((v, i) => copy[i] === v && (i % 4 !== 3 || v === 255))).toBe(true);
  const green = tile.filter((_, i) => i % 4 === 1);
  expect(green.some((v) => v < 60)).toBe(true);
  expect(green.some((v) => v > 175)).toBe(true);
});
test("low flat ground becomes progressively wetter, avoiding water, slopes and rock", () => {
  function sample(y, slope = 0, rock = 0) {
    const hm = { getXsize: () => 64, getMax: () => 50, get: (x) => y + (x - 33) * slope };
    const outcrops = new Uint8Array(32 * 32);
    outcrops[16 * 32 + 16] = rock;
    return wetlands({ hm, outcrops, thickets: { contains: () => false } }, 0)[
      16 * 32 + 16
    ];
  }
  expect([0, 2, 8, 11, 22].map((y) => sample(y))).toEqual([0, 3, 2, 1, 0]);
  expect(sample(6, 0.35)).toBe(0);
  expect(sample(2, 0, 1)).toBe(0);
});

test("reclassify only the inner wetland zones on a gentle slope", () => {
  const hm = {
    getXsize: () => 128,
    getMax: () => 50,
    get: (x, z) => 1 + 0.075 * x + 0.022 * z,
  };
  const cells = wetlands(
    { hm, outcrops: new Uint8Array(64 * 64), thickets: { contains: () => false } },
    0,
  );
  const count = (type) => cells.filter((v) => v === type).length;
  // The original slope had 917 damp, 980 bog and 676 open cells.
  expect(count(0)).toBe(4096 - 917 - 980 - 676);
  expect(count(3)).toBe(676 / 2);
  expect(count(1)).toBe(917 + Math.floor(980 * 0.15));
});

test("cliffs follow steep contour segments, favour steeper grades and avoid water", () => {
  const path = Array.from({ length: 220 }, (_, i) => ({ x: i + 10, z: 32 }));
  function generate(grade, height = 10) {
    const hm = { getXsize: () => 256, get: (x, z) => height + grade * (z - 32) };
    return selectCliffs(hm, [{ height, path }], "rock");
  }
  expect(generate(0.3)).toEqual([]);
  expect(generate(1, 0)).toEqual([]);
  const steep = generate(0.9),
    moderate = generate(0.5);
  // Six original sites on this slope, rounded to 60% after thinning.
  expect(steep).toHaveLength(4);
  expect(moderate.length).toBeGreaterThan(0);
  expect(steep.length).toBeGreaterThan(moderate.length);
  expect(steep[0].length).toBeGreaterThan(moderate[0].length);
  expect(steep[0].drop).toBeGreaterThan(moderate[0].drop);
  expect(steep.every((c) => c.points.every((p) => path.includes(p)))).toBe(true);
  const surface = { getXsize: () => 256, h: Array(256 * 256).fill(10) };
  const mask = carveCliffs(surface, steep);
  const x = steep[0].points[6].x;
  expect(surface.h[33 * 256 + x]).toBeGreaterThan(11);
  expect(surface.h[31 * 256 + x]).toBeLessThan(9);
  expect(surface.h[36 * 256 + x]).toBe(10);
  expect(mask[16 * 128 + (x >> 1)]).toBe(255);
});

test("dry maps add a large thicket and small stands after the original stands", () => {
  const make = () => new Thickets({ getY: () => 10 }, randomStream("dry", "thickets"));
  const t = make();
  expect(t.patches).toHaveLength(41);
  expect(t.patches.slice(0, 16).every((p) => p.radius >= 38 && p.radius < 74)).toBe(true);
  expect(t.patches[16].radius).toBeGreaterThanOrEqual(90);
  expect(t.patches.slice(17).every((p) => p.radius >= 12 && p.radius < 27)).toBe(true);
  expect(t.patches.every((p) => t.contains(p.x, p.z))).toBe(true);
  expect(t.patches.map((p) => p.x)).toEqual(make().patches.map((p) => p.x));
  expect(
    new Thickets({ getY: () => 0 }, randomStream("wet", "thickets")).patches,
  ).toHaveLength(0);
});

test("moss normals follow bright tips across both tile seams", () => {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  pixels[1] = 255;
  const normals = mossNormals(pixels, size);
  const west = 4 * (size - 1),
    north = 4 * size * (size - 1);
  expect(normals[west]).toBeLessThan(128);
  expect(normals[4]).toBeGreaterThan(128);
  expect(normals[north + 1]).toBeLessThan(128);
  expect(normals[4 * size + 1]).toBeGreaterThan(128);
  for (const i of [west, north, 4, 4 * size, 4 * 16]) {
    const [x, y, z] = normals.slice(i, i + 3);
    expect(Math.hypot(x - 127.5, y - 127.5, z - 127.5) / 127.5).toBeCloseTo(1, 1);
  }
});
