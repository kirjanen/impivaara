import { config } from "../config.js";

import { bog, openBog } from "../terrain/Wetlands.js";
import { surfaceHeight } from "../terrain/Surface.js";

export class GroundMovement {
  ascent = 0;
  wetlandLoad = 0;
  immersion = 0;
  /** @param {import("../terrain/HeightMap.js").default} hm
   * @param {{x:number,z:number}} start
   * @param {import("../terrain/HeightMap.js").default} slopes Terrain without small hummocks.
   * @param {Pick<import("../terrain/Terrain.js").default,"thickets"|"isOutcrop"|"wetlandAt">} [terrain] */
  constructor(hm, start, waterLevel = config.terrain.waterLevel, slopes = hm, terrain) {
    this.terrain = terrain;
    this.slopes = slopes;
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
  move(position, speedFactor = 1) {
    this.ascent = 0;
    this.wetlandLoad = 0;
    const maxX = this.hm.getXsize() - 1,
      maxZ = this.hm.getZsize() - 1;
    const dx = (position.x - this.x) * speedFactor,
      dz = (position.z - this.z) * speedFactor;
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.25);
    const { eyeHeight, swimEyeRatio, swimSpeedRatio } = config.player;
    const swimDepth = eyeHeight * (1 - swimEyeRatio);
    let bottom = surfaceHeight(this.hm, this.x, this.z);
    for (let i = 0; i < steps; i++) {
      const depth = Math.max(0, this.waterLevel - bottom);
      let factor = 1 - (1 - swimSpeedRatio) * Math.min(1, depth / swimDepth);
      let equivalentGrade = 0;
      if (depth === 0) {
        const wetland = this.terrain?.wetlandAt(this.x, this.z);
        // Equivalent uphill grade affects heart rate only, not measured ascent.
        if (wetland === openBog) {
          factor *= 0.8;
          equivalentGrade = 0.08;
        } else if (wetland === bog) equivalentGrade = 0.04;
        else if (this.terrain?.thickets.contains(this.x, this.z)) factor *= 0.7;
        else if (this.terrain?.isOutcrop(this.x, this.z)) factor *= 1.2;
        const nextX = Math.max(0, Math.min(maxX, this.x + dx / steps));
        const nextZ = Math.max(0, Math.min(maxZ, this.z + dz / steps));
        const run = Math.hypot(nextX - this.x, nextZ - this.z);
        if (run > 0) {
          const rise =
            surfaceHeight(this.slopes, nextX, nextZ) -
            surfaceHeight(this.slopes, this.x, this.z);
          // A 10% uphill grade costs 10% speed, capped at a 40% loss.
          factor *= 1 - Math.min(0.4, Math.max(0, rise / run));
        }
      }
      const oldX = this.x,
        oldZ = this.z;
      this.x = Math.max(0, Math.min(maxX, this.x + (dx * factor) / steps));
      this.z = Math.max(0, Math.min(maxZ, this.z + (dz * factor) / steps));
      if (equivalentGrade)
        this.wetlandLoad += equivalentGrade * Math.hypot(this.x - oldX, this.z - oldZ);
      const before = this.cameraHeight(bottom);
      bottom = surfaceHeight(this.hm, this.x, this.z);
      // Ignore changes in lakebed height while floating.
      this.ascent += Math.max(0, this.cameraHeight(bottom) - before);
    }
    this.immersion = Math.min(1, Math.max(0, this.waterLevel - bottom) / swimDepth);
    position.x = this.x;
    position.z = this.z;
    return bottom;
  }
}
