export class HeartRate {
  bpm = 100;

  get speedFactor() {
    if (this.bpm <= 120) return 1;
    if (this.bpm <= 170) return 1 - (this.bpm - 120) * 0.003;
    return 0.85 - (this.bpm - 170) * 0.02;
  }

  /** @param {number} seconds
   * @param {number} effort Fraction of full effort before fatigue.
   * @param {number} ascent Positive elevation gain in metres. */
  update(seconds, effort, ascent) {
    const target = 80 + 90 * effort;
    const rate = effort > 0 ? 0.05 : 0.04;
    const change = (target - this.bpm) * (1 - Math.exp(-rate * seconds));
    this.bpm = Math.min(200, this.bpm + change + 1.5 * ascent);
  }
}
