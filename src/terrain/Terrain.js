import { randomStream } from "../seeds.js";
import { Thickets } from "../environment/Thickets.js";
import { forestFloor, surfaceHeight } from "./Surface.js";
import { config } from "../config.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math";
import HeightMap from "./HeightMap.js";

class Terrain {
  /** @param {string} seed */
  constructor(seed) {
    this.seed = seed;
    const random = randomStream(seed, "elevation");
    const hm32 = new HeightMap(32, 32);
    hm32.randomize(random);
    hm32.setEdge(0.5);
    hm32.smooth(5);
    hm32.multiply(15.0);

    const hm128 = new HeightMap(128, 128);
    hm128.randomize(random);
    hm128.setEdge(0.5);
    hm128.multiply(2.0);
    hm128.addHeightMap(hm32);
    hm128.smooth(5);
    hm128.multiply(3.0);

    const hm256 = new HeightMap(256, 256);
    hm256.randomize(random);
    hm256.setEdge(0.5);
    hm256.multiply(0.5);
    hm256.addHeightMap(hm128);
    hm256.smooth(5);
    hm256.multiply(1.0);

    const hm = new HeightMap(config.terrain.size, config.terrain.size);
    hm.randomize(random);
    hm.setEdge(0.5);
    hm.multiply(0.4);
    hm.addHeightMap(hm256);
    hm.smooth(6);
    hm.multiply(5.0);

    // Adjust to that 10% is under zero (water)
    const max = hm.getMax();
    const min = hm.getMin();

    hm.decrease(min + 0.3 * (max - min));

    this.hm = hm;
    this.surface = forestFloor(
      hm,
      config.terrain.waterLevel,
      randomStream(seed, "ground"),
    );
    this.thickets = new Thickets(this, randomStream(seed, "thickets"));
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
