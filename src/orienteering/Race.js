import { GameState, RaceClock } from "./RaceClock.js";
import { config } from "../config.js";

export class Race extends RaceClock {
  /** @param {{x:number,z:number}[]} controls Start, ordered controls, finish. */
  constructor(controls) {
    super();
    this.controls = controls;
    /** @type {{control:number, elapsed:number, legTime:number}[]} */
    this.splits = [];
  }
  get legIndex() {
    return Math.min(this.splits.length, this.controls.length - 2);
  }
  get previous() {
    return this.splits.at(-1);
  }
  get currentTime() {
    return this.state === GameState.FINISHED
      ? null
      : this.elapsed - (this.previous?.elapsed ?? 0);
  }
  /** @param {{x:number,z:number}} position */
  track(position, now = performance.now()) {
    this.update(now);
    if (this.state !== GameState.RUNNING) return;
    const control = this.splits.length + 1;
    const target = this.controls[control];
    if (
      Math.hypot(position.x - target.x, position.z - target.z) > config.game.punchRadius
    )
      return;
    const legTime = this.elapsed - (this.previous?.elapsed ?? 0);
    this.splits.push({ control, elapsed: this.elapsed, legTime });
    if (control === this.controls.length - 1) {
      this.finish(now);
      this.message = "Maalissa!";
    }
  }
}
