import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math";
import { scatter } from "./scatter.js";
import { config } from "../config.js";
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 * @param {import("../orienteering/Course.js").default} course
 */
export async function loadRocks(scene, terrain, course) {
  const source = MeshBuilder.CreateIcoSphere(
    "singleBoulder",
    { radiusX: 1.55, radiusY: 1.25, radiusZ: 1.32, subdivisions: 2, flat: true },
    scene,
  );
  const granite = new StandardMaterial("granite", scene);
  granite.diffuseColor = new Color3(0.24, 0.25, 0.27);
  granite.specularColor = Color3.Black();
  source.material = granite;
  source.isVisible = false;
  const { forest, rocks: sizes } = config;
  const largeCount = Math.round(forest.rocks * sizes.largeFraction);
  const common = { mesh: source, offset: 0.45, distance: 100 };
  const [small, large, pebbles] = await Promise.all([
    scatter(scene, terrain, course, {
      ...common,
      name: "rockSmall",
      count: forest.rocks - largeCount,
      minScale: sizes.minScale,
      maxScale: sizes.largeScale,
    }),
    scatter(scene, terrain, course, {
      ...common,
      name: "rockLarge",
      count: largeCount,
      minScale: sizes.largeScale,
      maxScale: sizes.maxScale,
    }),
    scatter(scene, terrain, course, {
      ...common,
      name: "pebble",
      count: forest.pebbles,
      minScale: sizes.pebbleMin,
      maxScale: sizes.pebbleMax,
    }),
  ]);
  const rocks = [...small, ...large, ...pebbles];

  for (const [index, { x, z }] of course.controls.slice(1, -1).entries()) {
    const mesh = source.createInstance("controlRock" + (index + 1));
    mesh.position.set(x, terrain.getY(x, z) + 0.45, z);
    mesh.rotation.y = index * 1.7;
    rocks.push({ mesh, distance: config.terrain.size });
  }
  return rocks;
}
