import { selectCliffs, carveCliffs } from "./Cliffs.js";
import { wetlands } from "./Wetlands.js";
import { addKnolls } from "./Knolls.js";
import { rockExposure } from "./RockExposure.js";
import { groundMask } from "./GroundCover.js";
import { randomStream } from "../seeds.js";
import { Thickets } from "../environment/Thickets.js";
import { forestFloor, surfaceHeight } from "./Surface.js";
import { config } from "../config.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math";
import { elevation } from "./Elevation.js";

class Terrain {
  /** @param {string} seed */
  constructor(seed) {
    this.seed = seed;
    const hm = elevation(seed);
    this.hm = hm;
    this.cover = groundMask(hm);
    this.outcrops = rockExposure(this.cover, hm, config.terrain.waterLevel);
    this.surface = forestFloor(
      hm,
      config.terrain.waterLevel,
      randomStream(seed, "ground"),
    );
    this.thickets = new Thickets(this, randomStream(seed, "thickets"));
    this.wetlands = wetlands(this, config.terrain.waterLevel);
    this.knolls = addKnolls(this);
    this.contours = hm.getPaths();
    this.cliffs = selectCliffs(hm, this.contours, seed);
    this.cliffMask = carveCliffs(this.surface, this.cliffs);
  }

  /** @param {number} x @param {number} z */
  wetlandAt(x, z) {
    return this.wetlands[
      Math.floor(z / 2) * (this.hm.getXsize() / 2) + Math.floor(x / 2)
    ];
  }

  /** @param {number} x @param {number} z */
  isOutcrop(x, z) {
    return (
      this.outcrops[
        Math.floor(z / 2) * Math.floor(this.hm.getXsize() / 2) + Math.floor(x / 2)
      ] === 1
    );
  }

  /**
   * @param {import("@babylonjs/core").Scene} scene
   */
  createRibbon(scene) {
    const pathArray = [];
    const xs = this.hm.getXsize();
    const zs = this.hm.getZsize();

    for (let x = 0; x < xs; x++) {
      const path = [];
      for (let z = 0; z < zs; z++) {
        path.push(new Vector3(x, this.surface.get(x, z), z));
      }
      pathArray.push(path);
    }

    const ribbon = MeshBuilder.CreateRibbon("ribbon", { pathArray }, scene);
    return ribbon;
  }

  /**
   * @param {number} x
   * @param {number} z
   */
  getY(x, z) {
    if (
      x < 0 ||
      z < 0 ||
      x > this.surface.getXsize() - 1 ||
      z > this.surface.getZsize() - 1
    )
      return 0;
    return surfaceHeight(this.surface, x, z);
  }
}

export default Terrain;
