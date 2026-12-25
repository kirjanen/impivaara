import { test, expect } from "@playwright/test";
import { courseLink, courseSeeds, randomStream } from "../src/seeds.js";

test("Practice links preserve both seeds, version and deployment path", () => {
  const seeds = courseSeeds(new URLSearchParams("mapSeed=00042&courseSeed=0"));
  const link = new URL(
    courseLink(new URL("https://example.org/impivaara/?other=x#old"), seeds),
  );
  expect(link.href).toBe(
    "https://example.org/impivaara/?mapSeed=00042&courseSeed=0&generatorVersion=2",
  );
  expect(courseSeeds(link.searchParams)).toEqual(seeds);
  const partial = courseSeeds(new URLSearchParams("mapSeed=00042"));
  expect(partial.mapSeed).toBe("00042");
  expect(partial.courseSeed).toMatch(/^\d+$/);
  for (const invalid of [
    "mapSeed=",
    "courseSeed=-1",
    "mapSeed=123456789012345678901",
    "generatorVersion=1",
    "generatorVersion=3",
  ]) {
    expect(() => courseSeeds(new URLSearchParams(invalid))).toThrow();
  }
});

test("Random streams repeat independently of other layers", () => {
  const a = randomStream("12", "elevation");
  const b = randomStream("12", "controls");
  const values = [a(), a()];
  b();
  b();
  expect(Array.from({ length: 2 }, randomStream("12", "elevation"))).toEqual(values);
  expect(randomStream("13", "elevation")()).not.toBe(values[0]);
  expect(randomStream("12", "controls")()).not.toBe(values[0]);
});
