import { scatter } from "./scatter.js";
import { config } from "../config.js";
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 * @param {import("../orienteering/Course.js").default} course
 */
export async function loadForest(scene, terrain, course) {
  const [pines, spruces] = await Promise.all([
    scatter(scene, terrain, course, {
      mesh: "Tree",
      name: "pine",
      count: config.forest.pines,
      offset: 6.5,
      distance: 200,
    }),
    scatter(scene, terrain, course, {
      mesh: "Cube.000",
      name: "spruce",
      count: config.forest.spruces,
      offset: 4.5,
      distance: 150,
    }),
  ]);
  return [...pines, ...spruces];
}
