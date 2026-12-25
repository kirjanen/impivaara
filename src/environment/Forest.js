import { Axis, Space } from "@babylonjs/core/Maths/math";
import { randomStream } from "../seeds.js";
import { woodlandMaterial, woodlandMesh } from "./Birch.js";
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
  const { thickets } = terrain;
  const sizes = { minScale: 1.15, maxScale: 4, offset: 0 };
  /** @param {{mesh:import("@babylonjs/core").Mesh,name:string,count:number,distance:number,maxDistance:number}} spec
   * @param {{density:number,minScale:number,maxScale:number,offset:number}} stand */
  async function plant(spec, stand) {
    const { normal, small } = thickets.counts(spec.count, stand.density);
    const mature = await scatter(scene, terrain, course, {
      ...spec,
      minHeight: config.forest.minTreeHeightAboveWater,
      ...sizes,
      count: normal,
      dense: false,
    });
    const young = await scatter(scene, terrain, course, {
      ...spec,
      minHeight: config.forest.minTreeHeightAboveWater,
      name: spec.name + "Young",
      offset: stand.offset,
      minScale: stand.minScale,
      maxScale: stand.maxScale,
      maxDistance: config.forest.smallTreeDistance,
      count: small,
      dense: true,
    });
    const top = spec.mesh.getBoundingInfo().boundingBox.maximum.y;
    const limit = top * sizes.maxScale * config.forest.smallTreeHeightRatio;
    for (const tree of mature) {
      const scale = tree.mesh.scaling.y;
      // Sink shorter pines to leave a short trunk below the crown.
      const depth =
        spec.name === "pine"
          ? (5 * (sizes.maxScale - scale)) / (sizes.maxScale - sizes.minScale)
          : 0;
      tree.mesh.position.y -= depth * scale;
      if ((top - depth) * scale < limit)
        tree.distance = Math.min(tree.distance, config.forest.smallTreeDistance);
    }
    if (spec.name === "pine")
      for (const { mesh } of young) mesh.position.y -= 5 * mesh.scaling.y;
    return [...mature, ...young];
  }
  const deciduous = woodlandMaterial(scene);
  const [pines, spruces, birches, stumps] = await Promise.all([
    plant(
      {
        mesh: createPine(scene, material),
        name: "pine",
        count: config.forest.pines,
        maxDistance: 520,
        distance: 200,
      },
      { density: 2, minScale: 0.55, maxScale: 1, offset: 0 },
    ),
    // Keep broad lower spruce branches at eye level in dense stands.
    plant(
      {
        mesh: createSpruce(scene, material),
        name: "spruce",
        count: config.forest.spruces,
        maxDistance: 370,
        distance: 110,
      },
      { density: 6, minScale: 1.05, maxScale: 1.6, offset: -0.55 },
    ),
    scatter(scene, terrain, course, {
      mesh: woodlandMesh(scene, deciduous, false),
      name: "birch",
      count: config.forest.birches,
      minScale: 0.95,
      maxScale: 2.7,
      minHeight: config.forest.minTreeHeightAboveWater,
      offset: 0,
      dense: false,
      distance: 85,
      maxDistance: 320,
    }),
    scatter(scene, terrain, course, {
      mesh: woodlandMesh(scene, deciduous, true),
      name: "stump",
      count: config.forest.stumps,
      minScale: 0.65,
      maxScale: 1.45,
      minHeight: config.forest.minTreeHeightAboveWater,
      offset: 0,
      dense: false,
      distance: 50,
      maxDistance: 95,
    }),
  ]);
  const trees = [...pines, ...spruces, ...birches];
  const maxLean = (config.forest.maxTreeLeanDegrees * Math.PI) / 180;
  for (const tree of trees) {
    const { mesh } = tree;
    const random = randomStream(terrain.seed, "lean:" + mesh.name);
    const tilt = maxLean * random() * random();
    const { minimum, maximum } = mesh.sourceMesh.getBoundingInfo().boundingBox;
    const radius = Math.hypot(
      Math.max(-minimum.x, maximum.x),
      Math.max(-minimum.z, maximum.z),
    );
    const clearance = (radius + maximum.y * Math.sin(tilt)) * mesh.scaling.y;
    // Yaw is already random. Tilt about a local axis only if the crown clears the controls.
    if (course.isClear(mesh.position.x, mesh.position.z, clearance))
      mesh.rotate(Axis.X, tilt, Space.LOCAL);
    if (
      mesh.name.startsWith("birch") &&
      mesh.scaling.y < 2.7 * config.forest.smallTreeHeightRatio
    )
      tree.distance = Math.min(tree.distance, config.forest.smallTreeDistance);
  }
  return [...trees, ...stumps];
}
