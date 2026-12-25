import { test, expect } from "@playwright/test";
import HeightMapModule from "../src/terrain/HeightMap.js";
import { depressionTicks, isShortRing } from "../src/orienteering/DepressionTicks.js";

test("Only the hollow inside a hill gets two inward slope ticks", () => {
  const HeightMap = HeightMapModule.default ?? HeightMapModule;
  const hm = new HeightMap(80, 80);
  hm.h = hm.h.map((_, i) => {
    const r = Math.hypot((i % 80) - 40, Math.floor(i / 80) - 40);
    return r > 16 && r < 32 ? 20 : 0;
  });
  const paths = hm.getPaths().filter((p) => p.height === 10);
  expect(paths).toHaveLength(2);
  const ticks = paths.flatMap((p) => depressionTicks(p.path));
  expect(ticks).toHaveLength(2);
  const [sw, ne] = ticks;
  expect(sw.x).toBeLessThan(40);
  expect(sw.z).toBeLessThan(40);
  expect(ne.x).toBeGreaterThan(40);
  expect(ne.z).toBeGreaterThan(40);
  for (const { x, z, endX, endZ } of ticks) {
    const radius = Math.hypot(x - 40, z - 40);
    expect(radius).toBeLessThan(20);
    expect(Math.hypot(endX - 40, endZ - 40)).toBeLessThan(radius);
    expect(Math.hypot(endX - x, endZ - z)).toBeCloseTo(6);
  }
});

test("Ticks are perpendicular to sloping edges and stay inside a narrow hollow", () => {
  const ticks = depressionTicks([
    { x: 0, z: 0 },
    { x: 0, z: 12 },
    { x: 40, z: 32 },
    { x: 40, z: 20 },
    { x: 0, z: 0 },
  ]);
  expect(ticks).toHaveLength(2);
  for (const { x, z, endX, endZ } of ticks) {
    const dx = endX - x,
      dz = endZ - z;
    expect(2 * dx + dz).toBeCloseTo(0, 8);
    expect(endZ - endX / 2).toBeGreaterThan(0);
    expect(endZ - endX / 2).toBeLessThan(12);
    expect(Math.hypot(dx, dz)).toBeCloseTo((0.3 * 12) / Math.sqrt(1.25));
  }
});

test("only closed rings strictly shorter than 30 metres are small", () => {
  const rectangle = (width) => [
    { x: 0, z: 0 },
    { x: width, z: 0 },
    { x: width, z: 5 },
    { x: 0, z: 5 },
    { x: 0, z: 0 },
  ];
  expect(isShortRing(rectangle(9.99))).toBe(true);
  expect(isShortRing(rectangle(10))).toBe(false);
  expect(isShortRing(rectangle(11))).toBe(false);
  expect(isShortRing(rectangle(4).slice(0, -1))).toBe(false);
});
