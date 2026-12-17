import { test, expect } from "@playwright/test";
import { HeartRate } from "../src/player/HeartRate.js";

test("Heart rate follows effort independently of frame rate and recovers at rest", () => {
  const heart = new HeartRate();
  expect(heart.bpm).toBe(100);
  for (let i = 0; i < 1200; i++) heart.update(1 / 60, 1, 0);
  expect(heart.bpm).toBeCloseTo(170 - 70 / Math.E);
  heart.update(300, 1, 0);
  expect(heart.bpm).toBeCloseTo(170);
  heart.update(300, 0.5, 0);
  expect(heart.bpm).toBeCloseTo(125);
  heart.update(25, 0, 0);
  expect(heart.bpm).toBeCloseTo(80 + 45 / Math.E);
  heart.update(300, 0, 0);
  expect(heart.bpm).toBeCloseTo(80);
});

test("Ascent adds 1.5 bpm per metre and fatigue steepens above 170", () => {
  const heart = new HeartRate();
  heart.bpm = 120;
  expect(heart.speedFactor).toBe(1);
  heart.update(1, 4 / 9, 10);
  expect(heart.bpm).toBe(135);
  expect(heart.speedFactor).toBeCloseTo(0.955);
  heart.bpm = 170;
  expect(heart.speedFactor).toBeCloseTo(0.85);
  heart.update(1, 1, 10);
  expect(heart.speedFactor).toBeCloseTo(0.55);
  heart.update(1, 1, 30);
  expect(heart.bpm).toBe(200);
  expect(heart.speedFactor).toBeCloseTo(0.25);
});
