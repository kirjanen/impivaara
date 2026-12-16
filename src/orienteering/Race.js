import { GameState, RaceClock } from "./RaceClock.js";
import { config } from "../config.js";

export class Race extends RaceClock {
  /** @param {{x:number,z:number}[]} controls Start, ordered flags, finish.
   * @param {{x:number,z:number}[]} centres Map circle centres. */
  constructor(controls, centres = controls) {
    super();
    this.controls = controls;
    this.centres = centres;
    this.lastPosition = { ...controls[0] };
    /** @type {{x:number,z:number}[]} */
    this.route = [];
    this.distance = 0;
    /** @type {{control:number, elapsed:number, legTime:number,distance:number,line:number}[]} */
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
    if (this.state === GameState.RUNNING) {
      const last = this.route.at(-1);
      if (!last || last.x !== position.x || last.z !== position.z)
        this.route.push({ x: position.x, z: position.z });
      this.distance += Math.hypot(
        position.x - this.lastPosition.x,
        position.z - this.lastPosition.z,
      );
    }
    this.lastPosition.x = position.x;
    this.lastPosition.z = position.z;
    if (this.state !== GameState.RUNNING) return;
    const control = this.splits.length + 1;
    const target = this.controls[control];
    if (
      Math.hypot(position.x - target.x, position.z - target.z) > config.game.punchRadius
    )
      return;
    const legTime = this.elapsed - (this.previous?.elapsed ?? 0);
    const from = this.centres[control - 1],
      to = this.centres[control];
    const line = Math.hypot(to.x - from.x, to.z - from.z);
    this.splits.push({
      control,
      elapsed: this.elapsed,
      legTime,
      distance: this.distance,
      line,
    });
    this.distance = 0;
    if (control === this.controls.length - 1) {
      this.finish(now);
      this.message = "Maalissa!";
    }
  }
}
