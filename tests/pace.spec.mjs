import { Stride } from "../src/player/Stride.js";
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

test("backward, sideways and diagonal movement multiply the pitch factor", () => {
  expect(runningFactor(35, 1e-8, 1)).toBeCloseTo(1);
  expect(runningFactor(35, 1e-8, -1)).toBeCloseTo(0.3);
  expect(runningFactor(70, 0, -1)).toBeCloseTo(0.15);
  for (const sign of [-1, 1]) {
    expect(runningFactor(35, sign, 1e-8)).toBeCloseTo(0.3);
    expect(runningFactor(70, sign, 0)).toBeCloseTo(0.15);
    expect(runningFactor(35, sign, 1)).toBeCloseTo(0.7);
    expect(runningFactor(70, sign, 1)).toBeCloseTo(0.35);
    expect(runningFactor(35, sign, -1)).toBeCloseTo(0.3);
    expect(runningFactor(70, sign, -1)).toBeCloseTo(0.15);
  }
});

test("faster travel increases stride frequency and amplitude, stopping clears motion", () => {
  function sample(speed) {
    const stride = new Stride();
    let peaks = 0,
      bounce = 0,
      roll = 0,
      side = 0;
    for (let i = 0; i < 240; i++) {
      const previous = stride.bounce;
      stride.update(speed / 60, 1000 / 60);
      if (previous < 0 && stride.bounce >= 0) peaks++;
      bounce = Math.max(bounce, stride.bounce);
      roll = Math.max(roll, stride.roll);
      side = Math.max(side, stride.mapSide);
    }
    stride.update(0, 16);
    for (const offset of [
      stride.bounce,
      stride.roll,
      stride.mapSide,
      stride.mapLift,
      stride.mapTilt,
    ])
      expect(Math.abs(offset)).toBe(0);
    return [peaks, bounce, roll, side];
  }
  const slow = sample(1.25),
    fast = sample(4.75);
  slow.forEach((value, i) => {
    expect(value).toBeGreaterThan(0);
    expect(fast[i]).toBeGreaterThan(value);
  });
});

test("Map drifts both ways beyond step sway and realigns at rest", () => {
  const stride = new Stride();
  const angles = [];
  for (let i = 0; i < 600; i++) {
    stride.update(4.75 / 60, 1000 / 60);
    angles.push((stride.mapTilt * 180) / Math.PI);
  }
  expect(Math.min(...angles)).toBeLessThan(-3);
  expect(Math.max(...angles)).toBeGreaterThan(3);
  expect(Math.max(...angles.map(Math.abs))).toBeLessThan(7.1);
  stride.update(0, 16);
  expect(stride.mapTilt).toBe(0);
});
