import { createPine } from "./Pine.js";
import { createNeedles, createSpruce } from "./Spruce.js";
import { scatter } from "./scatter.js";
import { config } from "../config.js";
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 * @param {import("../orienteering/Course.js").default} course
 */
export async function loadForest(scene, terrain, course) {
  const material = createNeedles(scene);
  const sizes = { minScale: 1.15, maxScale: 4, offset: 0 };
  const [pines, spruces] = await Promise.all([
    scatter(scene, terrain, course, {
      ...sizes,
      mesh: createPine(scene, material),
      name: "pine",
      count: config.forest.pines,
      maxDistance: 520,
      distance: 200,
    }),
    scatter(scene, terrain, course, {
      ...sizes,
      mesh: createSpruce(scene, material),
      name: "spruce",
      count: config.forest.spruces,
      maxDistance: 370,
      distance: 110,
    }),
  ]);
  return [...pines, ...spruces];
}
