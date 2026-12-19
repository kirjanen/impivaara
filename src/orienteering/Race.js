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
    this.routeSecond = -1;
    this.unsampledDistance = 0;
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
  /** @param {{x:number,z:number}} point */
  savePoint(point) {
    const last = this.route.at(-1);
    if (!last || last.x !== point.x || last.z !== point.z)
      this.route.push({ x: point.x, z: point.z });
    this.unsampledDistance = 0;
  }
  retire(now = performance.now()) {
    if (this.state === GameState.RUNNING) this.savePoint(this.lastPosition);
    super.retire(now);
  }
  /** @param {{x:number,z:number}} position */
  track(position, now = performance.now()) {
    this.update(now);
    if (this.state === GameState.RUNNING) {
      const step = Math.hypot(
        position.x - this.lastPosition.x,
        position.z - this.lastPosition.z,
      );
      this.distance += step;
      const last = this.route.at(-1);
      const travel = this.unsampledDistance + step;
      // Preserve tight turns before a chord can shorten the route significantly.
      if (last && Math.hypot(position.x - last.x, position.z - last.z) < travel * 0.97)
        this.savePoint(this.lastPosition);
      this.unsampledDistance += step;
      const second = Math.floor(this.elapsed / 1000);
      if (second !== this.routeSecond) {
        this.savePoint(position);
        this.routeSecond = second;
      }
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
    this.savePoint(position);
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
