/** Pitch is positive downwards, measured in degrees from the horizon.
 * @param {number} degrees
 */
export function speedFactor(degrees) {
  if (degrees < 20) return 0.5 + (0.5 * Math.max(0, degrees + 90)) / 110;
  if (degrees <= 50) return 1;
  return Math.max(0.5, 1 - (degrees - 50) / 40);
}

/** Ignore tiny components left by the camera rotation and its inverse.
 * @param {number} degrees
 * @param {number} sideways
 * @param {number} forward
 */
export function runningFactor(degrees, sideways, forward) {
  const pitch = speedFactor(degrees);
  const tolerance = Math.hypot(sideways, forward) * 0.0001;
  if (Math.abs(sideways) <= tolerance) return pitch;
  return pitch * (Math.abs(forward) <= tolerance ? 0.3 : 0.7);
}

// Measure horizontal travel in metres, averaging over half a second.
export class Pace {
  /** @type {number|null} Seconds per kilometre, or null when stationary. */
  seconds = null;
  distance = 0;
  /** @param {{x:number,z:number}} position */
  constructor({ x, z }, now = performance.now()) {
    this.x = x;
    this.z = z;
    this.since = now;
  }
  /** @param {{x:number,z:number}} position */
  update({ x, z }, now = performance.now()) {
    this.distance += Math.hypot(x - this.x, z - this.z);
    this.x = x;
    this.z = z;
    const ms = now - this.since;
    if (ms < 500) return;
    this.seconds = this.distance > 0.0005 * ms ? Math.round(ms / this.distance) : null;
    this.distance = 0;
    this.since = now;
  }
}
