import { shapeFlag } from "./FlagFabric.js";
import { Vector3 } from "@babylonjs/core/Maths/math";
import { loadModel } from "../assets/ModelLoader.js";
import { config } from "../config.js";
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 * @param {import("./Course.js").default} course
 */
export async function loadControls(scene, terrain, course) {
  const source = await loadModel(scene, "lippu2.babylon", "Cylinder");
  shapeFlag(source);
  return course.flags.map(({ x, z }, i) => {
    const mesh = source.createInstance("flag" + i);
    mesh.scaling.scaleInPlace(0.3);
    mesh.position = new Vector3(x, terrain.getY(x, z) + config.game.flagHeight, z);
    return { mesh, distance: config.terrain.size };
  });
}
