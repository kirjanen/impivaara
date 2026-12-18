/** Pitch is positive downwards, measured in degrees from the horizon.
 * @param {number} degrees
 */
export function speedFactor(degrees) {
  const tilt = Math.abs(degrees);
  // Babylon clamps pitch just short of pi/2.
  return tilt >= 89.9999 ? 0 : Math.min(1, (90 - tilt) / 70);
}

/** Ignore tiny components left by the camera rotation and its inverse.
 * @param {number} degrees
 * @param {number} sideways
 * @param {number} forward
 */
export function runningFactor(degrees, sideways, forward) {
  const pitch = speedFactor(degrees);
  const tolerance = Math.hypot(sideways, forward) * 0.0001;
  if (forward <= tolerance) return pitch * 0.3;
  return Math.abs(sideways) <= tolerance ? pitch : pitch * 0.7;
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
