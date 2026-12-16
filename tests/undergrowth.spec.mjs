import { test, expect } from "@playwright/test";
import { growTile, species, visibility } from "../src/environment/PlantPatches.js";
const terrain = { hm: { getXsize: () => 64 }, getY: (x, z) => (x < 20 ? 0 : 1 + z / 20) };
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
    dry = plants(255, 0);
  expect(new Set(damp.map((p) => p.kind))).toEqual(new Set([0]));
  expect(new Set(dry.map((p) => p.kind))).toEqual(new Set([1, 2]));
  for (const p of [...dry, ...damp]) {
    const spec = species[p.kind];
    expect(p.height >= spec.min && p.height <= spec.max).toBe(true);
    expect(visibility(10, p.range)).toBe(1);
    expect(visibility(p.range - 3, p.range)).toBe(0.5);
    expect(visibility(40, p.range)).toBe(0);
    if (p.height < 0.33) expect(visibility(25, p.range)).toBe(0);
  }
});
