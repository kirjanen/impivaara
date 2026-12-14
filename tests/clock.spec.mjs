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
