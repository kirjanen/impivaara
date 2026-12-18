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
      maxDistance: 160,
      count: small,
      dense: true,
    });
    return [...mature, ...young];
  }
  const [pines, spruces] = await Promise.all([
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
  ]);
  // The lowest branches start at 5.3 model units. Leave a short trunk on small pines.
  for (const { mesh } of pines) {
    const scale = mesh.scaling.y;
    const growth = Math.max(
      0,
      (scale - sizes.minScale) / (sizes.maxScale - sizes.minScale),
    );
    mesh.position.y -= 5 * (1 - growth) * scale;
  }
  return [...pines, ...spruces];
}
