import { test, expect } from "@playwright/test";
import { growTile, species, visibility } from "../src/environment/PlantPatches.js";
const terrain = {
  wetlandAt: () => 0,
  hm: { getXsize: () => 64 },
  getY: (x, z) => (x < 20 ? 0 : 1 + z / 20),
};
const course = { isClear: (x, z) => Math.hypot(x - 22, z - 20) > 2 };
const mask = new Uint8Array(64 * 64 * 4);

test("ground cover avoids water and controls, and grows back identically on return", () => {
  const tile = growTile(2, 2, mask, terrain, course);
  expect(tile.length).toBeGreaterThan(0);
  expect(
    tile.every(
      (p) => p.x >= 20 && course.isClear(p.x, p.z) && p.y === terrain.getY(p.x, p.z),
    ),
  ).toBe(true);
  expect(growTile(2, 2, mask, terrain, course)).toEqual(tile);
});
test("shade favours bilberries, dry ground favours lingonberries, grass needs open ground", () => {
  function plants(relief, shade) {
    const cover = mask.slice();
    for (let i = 0; i < cover.length; i += 4) {
      cover[i + 1] = relief;
      cover[i + 2] = shade;
    }
    return Array.from({ length: 6 }, (_, i) =>
      growTile(4, i, cover, terrain, course),
    ).flat();
  }
  const damp = plants(0, 255),
    dry = plants(255, 0).filter((p) => p.kind < 3);
  expect(new Set(damp.map((p) => p.kind))).toEqual(new Set([0]));
  expect(new Set(dry.map((p) => p.kind))).toEqual(new Set([1, 2]));
  const all = [...dry, ...damp];
  expect(
    all.every((p) => p.height >= species[p.kind].min && p.height <= species[p.kind].max),
  ).toBe(true);
  expect(all.every((p) => visibility(10, p.range) === 1)).toBe(true);
  expect(all.every((p) => visibility(p.range - 3, p.range) === 0.5)).toBe(true);
  expect(all.every((p) => visibility(40, p.range) === 0)).toBe(true);
  expect(all.every((p) => p.height >= 0.33 || visibility(25, p.range) === 0)).toBe(true);
});

test("open wet banks support grass above the waterline", () => {
  const bank = { ...terrain, getY: () => 0.45 };
  const plants = growTile(4, 4, mask, bank, course);
  expect(plants.length).toBeGreaterThan(0);
  expect(plants.every((p) => p.kind === 2)).toBe(true);
  expect(growTile(4, 4, mask, { ...bank, getY: () => 0.08 }, course)).toEqual([]);
});

test("shrubs and spruce saplings respect clearings, steep slopes and height limits", () => {
  const cover = mask.slice();
  const forest = () =>
    Array.from({ length: 6 }, (_, i) =>
      growTile(4, i, cover, terrain, { isClear: (x, z, r) => r >= 1.35 && z > 8 }),
    ).flat();
  const trees = forest();
  expect(new Set(trees.map((p) => species[p.kind].name))).toEqual(
    new Set(["shrub", "spruceSapling"]),
  );
  expect(
    trees.every(
      (p) =>
        p.z > 8 && p.height >= species[p.kind].min && p.height <= species[p.kind].max,
    ),
  ).toBe(true);
  expect(forest()).toEqual(trees);
  for (let i = 0; i < cover.length; i += 4) cover[i] = 120;
  expect(forest()).toEqual([]);
});

test("open bogs contain sedge without saplings", () => {
  const plants = growTile(4, 4, mask, { ...terrain, wetlandAt: () => 3 }, course);
  expect(plants.length).toBeGreaterThan(0);
  expect(plants.every((p) => species[p.kind].name === "sedge")).toBe(true);
});

test("independent undergrowth layers add nearby plants without duplicating positions", () => {
  const plants = Array.from({ length: 6 }, (_, i) =>
    growTile(4, i, mask, terrain, course),
  ).flat();
  const woody = plants.filter((p) => p.kind === 3 || p.kind === 4);
  expect(new Set(woody.map((p) => p.range))).toEqual(new Set([36, 48, 80]));
  expect(new Set(plants.map((p) => p.x + "," + p.z)).size).toBe(plants.length);
});

test("longer woody range preserves nearby plants without loading distant grass", () => {
  for (let z = 0; z < 6; z++) {
    const all = growTile(4, z, mask, terrain, course);
    const low = growTile(4, z, mask, terrain, course, "low");
    const woody = growTile(4, z, mask, terrain, course, "woody");
    expect(low).toEqual(all.filter((p) => p.kind !== 3 && p.kind !== 4));
    expect(woody).toEqual(all.filter((p) => p.kind === 3 || p.kind === 4));
    expect(low.every((p) => p.range <= 40)).toBe(true);
  }
});

test("spruce saplings are thinned independently of shrubs and reach 3.3 metres", () => {
  const cover = new Uint8Array(256 * 256 * 4).fill(90);
  const site = {
    hm: { getXsize: () => 256 },
    getY: () => 10,
    wetlandAt: (x) => (x < 48 ? 2 : 0),
  };
  const plants = [];
  for (let x = 1; x < 31; x++)
    for (let z = 1; z < 31; z++)
      plants.push(...growTile(x, z, cover, site, { isClear: () => true }, "woody"));
  const saplings = plants.filter((p) => p.kind === 4);
  expect(plants.length - saplings.length).toBe(1150);
  expect(saplings.length / 1196).toBeCloseTo(0.5, 1);
  expect(saplings.every((p) => p.height >= 0.55 && p.height <= 3.3)).toBe(true);
  expect(saplings.some((p) => p.height > 3.2)).toBe(true);
});
