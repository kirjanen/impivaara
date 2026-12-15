import { test, expect } from "@playwright/test";
import { speedFactor, runningFactor, Pace } from "../src/player/Pace.js";

test("Pitch scales horizontal speed linearly outside the optimal range", () => {
  for (const [angle, factor] of [
    [-90, 0.5],
    [-35, 0.75],
    [0, 10 / 11],
    [20, 1],
    [35, 1],
    [50, 1],
    [60, 0.75],
    [70, 0.5],
    [90, 0.5],
  ]) {
    expect(speedFactor(angle)).toBeCloseTo(factor);
  }
});
test("Pace uses distance along the route, ignoring height and showing idle", () => {
  const meter = new Pace({ x: 0, z: 0 }, 0);
  meter.update({ x: 1, z: 0, y: 8 }, 250);
  meter.update({ x: 1, z: 1, y: 3 }, 500);
  expect(meter.seconds).toBe(250);
  meter.update({ x: 1, z: 2 }, 1000);
  expect(meter.seconds).toBe(500);
  meter.update({ x: 1, z: 2 }, 1500);
  expect(meter.seconds).toBeNull();
});

test("sideways and diagonal movement multiply the pitch factor", () => {
  for (const sign of [-1, 1]) {
    expect(runningFactor(35, 1e-8, sign)).toBeCloseTo(1);
    expect(runningFactor(35, sign, 1e-8)).toBeCloseTo(0.3);
    expect(runningFactor(70, sign, 0)).toBeCloseTo(0.15);
    for (const forward of [-1, 1]) {
      expect(runningFactor(35, sign, forward)).toBeCloseTo(0.7);
      expect(runningFactor(70, sign, forward)).toBeCloseTo(0.35);
    }
  }
});
