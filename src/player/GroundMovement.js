import { config } from "../config.js";

/** Follow the two triangles of each terrain ribbon cell.
 * @param {import("../terrain/HeightMap.js").default} hm
 * @param {number} x @param {number} z
 */
export function surfaceHeight(hm, x, z) {
  const i = Math.min(Math.floor(x), hm.getXsize() - 2);
  const j = Math.min(Math.floor(z), hm.getZsize() - 2);
  const u = x - i,
    v = z - j;
  const east = hm.get(i + 1, j),
    north = hm.get(i, j + 1);
  if (u + v <= 1) return (1 - u - v) * hm.get(i, j) + u * east + v * north;
  return (u + v - 1) * hm.get(i + 1, j + 1) + (1 - u) * north + (1 - v) * east;
}

export class GroundMovement {
  /** @param {import("../terrain/HeightMap.js").default} hm
   * @param {{x:number,z:number}} start */
  constructor(hm, start, waterLevel = config.terrain.waterLevel) {
    this.hm = hm;
    this.waterLevel = waterLevel;
    this.x = start.x;
    this.z = start.z;
  }

  /** @param {number} bottom */
  cameraHeight(bottom) {
    const { eyeHeight, swimEyeRatio } = config.player;
    return Math.max(bottom + eyeHeight, this.waterLevel + eyeHeight * swimEyeRatio);
  }

  /** Resolve movement in short steps so a long frame samples changing depth.
   * @param {{x:number,z:number}} position */
  move(position) {
    const maxX = this.hm.getXsize() - 1,
      maxZ = this.hm.getZsize() - 1;
    const dx = position.x - this.x,
      dz = position.z - this.z;
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.25);
    const { eyeHeight, swimEyeRatio, swimSpeedRatio } = config.player;
    const swimDepth = eyeHeight * (1 - swimEyeRatio);
    let bottom = surfaceHeight(this.hm, this.x, this.z);
    for (let i = 0; i < steps; i++) {
      const depth = Math.max(0, this.waterLevel - bottom);
      const factor = 1 - (1 - swimSpeedRatio) * Math.min(1, depth / swimDepth);
      this.x = Math.max(0, Math.min(maxX, this.x + (dx * factor) / steps));
      this.z = Math.max(0, Math.min(maxZ, this.z + (dz * factor) / steps));
      bottom = surfaceHeight(this.hm, this.x, this.z);
    }
    position.x = this.x;
    position.z = this.z;
    return bottom;
  }
}
