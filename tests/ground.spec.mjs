import { HeartRate } from "../src/player/HeartRate.js";
import { damp, bog, openBog } from "../src/terrain/Wetlands.js";
import { test, expect } from "@playwright/test";
import { GroundMovement } from "../src/player/GroundMovement.js";
import { mainland } from "../src/terrain/Mainland.js";

function strip(row) {
  return {
    h: [...row, ...row],
    getXsize: () => row.length,
    getZsize: () => 2,
    get: (x) => row[x],
  };
}
test("map edges stop outward movement and allow sliding", () => {
  const ground = new GroundMovement(strip([3, 3, 3]), { x: 1, z: 0.5 });
  for (const [x, z, expectedX, expectedZ] of [
    [4, 3, 2, 1],
    [4, 0.3, 2, 0.3],
    [-1, -1, 0, 0],
  ]) {
    const p = { x, z };
    ground.move(p);
    expect(p.x).toBeCloseTo(expectedX);
    expect(p.z).toBeCloseTo(expectedZ);
  }
});

test("wading and swimming scale speed and eye height with depth", () => {
  for (const [depth, speed, eyes] of [
    [-1, 1, 2.6],
    [0, 1, 1.6],
    [0.56, 0.55, 1.04],
    [1.12, 0.1, 0.48],
    [5, 0.1, 0.48],
  ]) {
    const hm = strip(Array(5).fill(4 - depth));
    const ground = new GroundMovement(hm, { x: 2, z: 0.5 }, 4);
    const p = { x: 3, z: 0.5 };
    const bottom = ground.move(p);
    expect(p.x).toBeCloseTo(2 + speed);
    expect(ground.cameraHeight(bottom) - 4).toBeCloseTo(eyes);
    p.x -= 1;
    ground.move(p);
    expect(p.x).toBeCloseTo(2);
  }
});
test("crossing a lake slows the player and restores full speed on land", () => {
  const ground = new GroundMovement(strip([0, -2, -2, 0, 0, 0]), { x: 0, z: 0.5 });
  const p = { x: 4, z: 0.5 };
  ground.move(p);
  expect(p.x).toBeGreaterThan(0);
  expect(p.x).toBeLessThan(2);
  for (let i = 0; i < 40 && p.x < 3; i++) {
    p.x += 0.5;
    ground.move(p);
  }
  expect(p.x).toBeGreaterThanOrEqual(3);
  const x = p.x;
  p.x += 1;
  ground.move(p);
  expect(p.x).toBeCloseTo(x + 1);
});
test("course excludes islands separated by water", () => {
  const dry = mainland(strip([8, 0, 6, 6, 6]), 0);
  expect(dry(0, 0)).toBe(false);
  expect(dry(1, 1)).toBe(false);
  expect(dry(4, 1)).toBe(true);
});

test("Only uphill movement slows, capped at 40% and multiplied by fatigue", () => {
  for (const [grade, factor] of [
    [-0.5, 1],
    [0, 1],
    [0.1, 0.9],
    [0.2, 0.8],
    [0.4, 0.6],
    [1, 0.6],
  ]) {
    const hm = strip([2, 2 + grade, 2 + grade * 2]);
    const ground = new GroundMovement(hm, { x: 0, z: 0 });
    const p = { x: 1, z: 0 };
    ground.move(p, 0.85);
    expect(p.x).toBeCloseTo(0.85 * factor);
    expect(ground.ascent).toBeCloseTo(Math.max(0, p.x * grade));
    p.z = 1;
    ground.move(p);
    expect(p.z).toBeCloseTo(1);
  }
});

test("thickets override outcrops and neither modifies swimming", () => {
  for (const [green, rock, level, expected] of [
    [true, false, 0, 0.7],
    [false, true, 0, 1.2],
    [true, true, 0, 0.7],
    [false, false, 0, 1],
    [true, true, 5, 0.1],
    [false, true, 5, 0.1],
  ]) {
    const hm = strip([2, 2, 2]);
    const ground = new GroundMovement(hm, { x: 0, z: 0 }, level, hm, {
      thickets: { contains: () => green },
      wetlandAt: () => 0,
      isOutcrop: () => rock,
    });
    const p = { x: 1, z: 0 };
    ground.move(p);
    expect(p.x).toBeCloseTo(expected);
  }
});
test("surface speed changes within a single movement and combines with uphill and fatigue", () => {
  const hm = strip([2, 2.2, 2.4]);
  const ground = new GroundMovement(hm, { x: 0, z: 0 }, 0, hm, {
    thickets: { contains: (x) => x < 0.25 },
    wetlandAt: () => 0,
    isOutcrop: () => true,
  });
  const p = { x: 2, z: 0 };
  ground.move(p, 0.5);
  expect(p.x).toBeCloseTo((0.8 * (0.7 + 1.2)) / 2);
});

test("wetlands adjust speed and heart rate independently of actual ascent", () => {
  const hm = strip([2, 2, 2]);
  for (const [type, expected, grade] of [
    [damp, 1, 0],
    [bog, 1, 0.04],
    [openBog, 0.8, 0.08],
  ]) {
    const ground = new GroundMovement(hm, { x: 0, z: 0 }, 0, hm, {
      wetlandAt: () => type,
      thickets: { contains: () => false },
      isOutcrop: () => false,
    });
    const p = { x: 1, z: 0 };
    ground.move(p);
    expect(p.x).toBeCloseTo(expected);
    expect(ground.ascent).toBe(0);
    const heart = new HeartRate();
    heart.bpm = 170;
    heart.update(1, 1, ground.ascent + ground.wetlandLoad);
    expect(heart.bpm).toBeCloseTo(170 + 1.5 * expected * grade, 6);
    ground.move(p);
    expect(ground.wetlandLoad).toBe(0);
  }
});
test("crossing into open bog slows the remaining steps", () => {
  const hm = strip([2, 2, 2]);
  const ground = new GroundMovement(hm, { x: 0, z: 0 }, 0, hm, {
    wetlandAt: (x) => (x < 0.5 ? damp : openBog),
    thickets: { contains: () => false },
    isOutcrop: () => false,
  });
  const p = { x: 1, z: 0 };
  ground.move(p);
  expect(p.x).toBeCloseTo(0.9);
  expect(ground.wetlandLoad).toBeCloseTo(0.4 * 0.08);
});
