// One cycle spans two steps. The hands lag slightly behind the head.
export class Stride {
  phase = 0;
  intensity = 0;
  bounce = 0;
  roll = 0;
  mapSide = 0;
  mapLift = 0;
  mapTilt = 0;

  /** @param {number} distance Horizontal metres travelled this frame.
   * @param {number} milliseconds */
  update(distance, milliseconds) {
    const speed = milliseconds > 0 ? (distance * 1000) / milliseconds : 0;
    if (speed < 0.03) {
      this.intensity = 0;
      this.phase = 0;
    } else {
      const dt = Math.min(milliseconds / 1000, 0.1);
      const target = Math.min(speed / 19, 1);
      this.intensity += (target - this.intensity) * (1 - Math.exp(-dt / 0.09));
      const stepsPerSecond = 1 + 2.4 * this.intensity;
      this.phase = (this.phase + Math.PI * stepsPerSecond * dt) % (2 * Math.PI);
    }
    const a = this.intensity,
      p = this.phase;
    this.bounce = 0.065 * a * Math.sin(2 * p);
    this.roll = 0.022 * a * Math.sin(p);
    this.mapSide = 0.035 * a * Math.sin(p - 0.65);
    this.mapLift = 0.023 * a * Math.sin(2 * p - 1.1);
    this.mapTilt = 0.035 * a * Math.cos(p - 0.65);
  }
}
