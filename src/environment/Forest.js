import { scatter } from "./scatter.js";
import { config } from "../config.js";
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 */
export async function loadForest(scene, terrain) {
  const [pines, spruces] = await Promise.all([
    scatter(scene, terrain, {
      mesh: "Tree",
      name: "pine",
      count: config.forest.pines,
      offset: 6.5,
      distance: 200,
    }),
    scatter(scene, terrain, {
      mesh: "Cube.000",
      name: "spruce",
      count: config.forest.spruces,
      offset: 4.5,
      distance: 150,
    }),
  ]);
  return [...pines, ...spruces];
}
