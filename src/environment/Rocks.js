import { scatter } from "./scatter.js";
import { config } from "../config.js";
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 */
export function loadRocks(scene, terrain) {
  return scatter(scene, terrain, {
    mesh: "Icosphere",
    name: "rock",
    count: config.forest.rocks,
    offset: 0.5,
    distance: 100,
  });
}
