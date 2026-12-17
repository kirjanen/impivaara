import { config } from "../config.js";
export const GameState = Object.freeze({
  LOADING: "loading",
  COUNTDOWN: "countdown",
  RUNNING: "running",
  PAUSED: "paused",
  RETIRED: "retired",
  FINISHED: "finished",
  ERROR: "error",
});
export class RaceClock {
  /** @type {typeof GameState[keyof typeof GameState]} */
  state = GameState.LOADING;
  startTime = 0;
  elapsed = 0;
  message = "Loading...";
  countdown(now = performance.now()) {
    this.startTime = now + config.game.countdownSeconds * 1000;
    this.state = GameState.COUNTDOWN;
    this.update(now);
  }
  /** @param {string} message */
  fail(message) {
    this.state = GameState.ERROR;
    this.message = message;
  }
  update(now = performance.now()) {
    if (this.state === GameState.COUNTDOWN) {
      const seconds = Math.ceil((this.startTime - now) / 1000);
      if (seconds > 0) {
        this.message = "Lähtöön " + seconds + " s";
        return;
      }
      this.state = GameState.RUNNING;
    }
    if (this.state !== GameState.RUNNING) return;
    this.elapsed = now - this.startTime;
    this.message = this.elapsed < config.game.goSeconds * 1000 ? "Lähde!" : "";
  }
  pause(now = performance.now()) {
    if (this.state !== GameState.RUNNING) return;
    this.update(now);
    this.state = GameState.PAUSED;
    this.message = "Paused";
  }
  resume(now = performance.now()) {
    if (this.state !== GameState.PAUSED) return;
    this.startTime = now - this.elapsed;
    this.state = GameState.RUNNING;
    this.update(now);
  }
  retire(now = performance.now()) {
    if (this.state !== GameState.RUNNING) return;
    this.update(now);
    this.state = GameState.RETIRED;
    this.message = "Keskeytetty";
  }
  finish(now = performance.now()) {
    if (this.state !== GameState.RUNNING) return;
    this.update(now);
    this.state = GameState.FINISHED;
    this.message = "Finished";
  }
}
