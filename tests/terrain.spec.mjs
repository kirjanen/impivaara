import { test, expect } from "@playwright/test";
import { groundMask, groundDetails } from "../src/terrain/GroundCover.js";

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
  const mask = groundMask(hm, [tree("spruce1", 34, 14), tree("pine1", 14, 34)]);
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
