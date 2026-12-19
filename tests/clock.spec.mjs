import { test, expect } from "@playwright/test";
import { RaceClock, GameState } from "../src/orienteering/RaceClock.js";
test("A delayed frame cannot skip the start; pauses and finish freeze elapsed time", () => {
  const clock = new RaceClock();
  clock.countdown(0);
  const start = clock.startTime;
  clock.update(start + 2000);
  expect(clock.state).toBe(GameState.RUNNING);
  expect(clock.elapsed).toBe(2000);
  clock.pause(start + 3000);
  clock.update(start + 8000);
  expect(clock.elapsed).toBe(3000);
  clock.resume(start + 8000);
  clock.finish(start + 9000);
  clock.update(start + 12000);
  expect(clock.state).toBe(GameState.FINISHED);
  expect(clock.elapsed).toBe(4000);
});

import { Race } from "../src/orienteering/Race.js";
import { config } from "../src/config.js";
test("Only the expected control counts, with precise leg and total times", () => {
  const start = { x: 0, z: 0 },
    first = { x: 100, z: 0 },
    second = { x: 100, z: 100 },
    finish = { x: 0, z: 100 };
  const race = new Race([start, first, second, finish]);
  race.countdown(0);
  const t = race.startTime;
  race.track(first, t - 1);
  race.track(start, t);
  race.track(second, t + 100);
  race.track(finish, t + 200);
  race.track({ x: first.x + config.game.punchRadius + 0.1, z: 0 }, t + 500);
  expect(race.splits).toHaveLength(0);
  race.track({ x: first.x + config.game.punchRadius, z: 0 }, t + 1234);
  expect(race.currentTime).toBe(0);
  race.track(first, t + 2000);
  expect(race.currentTime).toBe(766);
  race.pause(t + 2200);
  race.track(second, t + 3000);
  expect(race.splits).toHaveLength(1);
  race.resume(t + 3200);
  race.track(second, t + 5500);
  race.track(finish, t + 9000);
  race.track(finish, t + 10000);
  expect(race.state).toBe(GameState.FINISHED);
  expect(race.elapsed).toBe(8000);
  expect(race.currentTime).toBeNull();
  expect(
    race.splits.map(({ control, elapsed, legTime }) => ({ control, elapsed, legTime })),
  ).toEqual([
    { control: 1, elapsed: 1234, legTime: 1234 },
    { control: 2, elapsed: 4500, legTime: 3266 },
    { control: 3, elapsed: 8000, legTime: 3500 },
  ]);
});

test("leg distances follow the route while lines use map centres", () => {
  const start = { x: 0, z: 0 },
    finish = { x: 60, z: 80 };
  const race = new Race(
    [start, { x: 62, z: 0 }, finish],
    [start, { x: 60, z: 0 }, finish],
  );
  race.countdown(0);
  const t = race.startTime;
  race.track({ x: 0, z: 40 }, t + 1000);
  race.track({ x: 60, z: 40 }, t + 2000);
  race.track({ x: 60, z: 0 }, t + 3000);
  race.track(finish, t + 4000);
  expect(race.splits.map((s) => [s.distance, s.line])).toEqual([
    [140, 60],
    [80, 80],
  ]);
});

test("retiring before the first punch freezes the partial leg without a finish", () => {
  const race = new Race([
    { x: 0, z: 0 },
    { x: 50, z: 0 },
    { x: 100, z: 0 },
  ]);
  race.countdown(0);
  race.track({ x: 3, z: 4 }, race.startTime + 1000);
  race.retire(race.startTime + 1500);
  race.track({ x: 50, z: 0 }, race.startTime + 2000);
  expect(race.state).toBe(GameState.RETIRED);
  expect(race.currentTime).toBe(1500);
  expect(race.distance).toBe(5);
  expect(race.splits).toHaveLength(0);
});

test("Five second countdown and start signal follow the race clock", () => {
  const clock = new RaceClock();
  clock.countdown(0);
  for (let n = 5; n >= 1; n--) {
    expect(clock.message).toBe("Lähtöön " + n + " s");
    expect(clock.elapsed).toBe(0);
    clock.update((6 - n) * 1000);
  }
  expect(clock.message).toBe("Lähde!");
  expect(clock.state).toBe(GameState.RUNNING);
  clock.update(6000);
  expect(clock.message).toBe("");
});

test("Speed switches scale only future race time including splits", () => {
  const race = new Race([
    { x: 0, z: 0 },
    { x: 20, z: 0 },
    { x: 40, z: 0 },
  ]);
  race.setSpeed(2);
  race.countdown(0);
  race.track({ x: 0, z: 0 }, 4999);
  expect(race.elapsed).toBe(0);
  race.track({ x: 20, z: 0 }, 6000);
  expect(race.elapsed).toBe(2000);
  race.setSpeed(1, 6500);
  expect(race.elapsed).toBe(3000);
  race.pause(7500);
  race.resume(9500);
  race.setSpeed(2, 10000);
  race.track({ x: 40, z: 0 }, 10500);
  expect(race.elapsed).toBe(5500);
  expect(race.previous.legTime).toBe(3500);
});

test("Route sampling follows race seconds and keeps punches and the finish", () => {
  for (const speed of [1, 2]) {
    const race = new Race([
      { x: 0, z: 0 },
      { x: 9, z: 0 },
      { x: 17, z: 0 },
    ]);
    race.setSpeed(speed);
    race.countdown(0);
    for (let i = 0; i <= 35; i++)
      race.track({ x: i * 0.4, z: 0 }, race.startTime + (100 * i) / speed);
    expect(race.route.map((p) => p.x)).toEqual([0, 4, 6, 8, 12, 14]);
    expect(race.splits.map((s) => s.elapsed)).toEqual([1500, 3500]);
    expect(race.splits.reduce((sum, s) => sum + s.distance, 0)).toBeCloseTo(14);
  }
});
test("Route sampling skips idle duplicates and keeps sharp turns and retirement", () => {
  const race = new Race([
    { x: 0, z: 0 },
    { x: 50, z: 0 },
  ]);
  race.countdown(0);
  const t = race.startTime;
  race.track({ x: 0, z: 0 }, t);
  race.track({ x: 0, z: 0 }, t + 2000);
  race.track({ x: 2, z: 0 }, t + 2400);
  race.track({ x: 2, z: 2 }, t + 2800);
  race.retire(t + 2900);
  expect(race.route).toEqual([
    { x: 0, z: 0 },
    { x: 2, z: 0 },
    { x: 2, z: 2 },
  ]);
  expect(race.distance).toBe(4);
});
