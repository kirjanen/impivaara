import { bog, openBog } from "../terrain/Wetlands.js";
import { randomStream } from "../seeds.js";
import { Axis, Space, Vector3 } from "@babylonjs/core/Maths/math";
import { loadModel } from "../assets/ModelLoader.js";
import { config } from "../config.js";
/** @param {import("../terrain/Terrain.js").default} terrain
 * @param {import("../orienteering/Course.js").default} course
 * @param {number} radius
 * @param {()=>number} random
 * @param {number} minHeight
 * @param {boolean|undefined} dense
 * @param {number} [markerRadius] */
function landPosition(
  terrain,
  course,
  radius,
  random,
  minHeight,
  dense,
  markerRadius = 0,
) {
  const { size, waterLevel } = config.terrain;
  for (let attempt = 0; attempt < 10000; attempt++) {
    const x = size * random(),
      z = size * random(),
      y = terrain.getY(x, z);
    if (
      y > waterLevel + minHeight &&
      !terrain.cliffMask[(Math.floor(z / 2) * size) / 2 + Math.floor(x / 2)] &&
      course.isClear(x, z, radius) &&
      (!markerRadius ||
        terrain.knolls.every(
          (p) =>
            (p.x - x) ** 2 + (p.z - z) ** 2 >
            (markerRadius + config.map.rockRadius.large) ** 2,
        )) &&
      (dense === undefined ||
        (terrain.thickets.contains(x, z) === dense &&
          terrain.wetlandAt(x, z) !== openBog &&
          (terrain.wetlandAt(x, z) !== bog || random() < 0.35) &&
          (!terrain.isOutcrop(x, z) || random() < config.forest.outcropTreeDensity)))
    )
      return new Vector3(x, y, z);
  }
  throw new Error("Maastosta ei löytynyt kuivaa sijoituspaikkaa.");
}
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 * @param {import("../orienteering/Course.js").default} course
 * @param {{mesh:string | import("@babylonjs/core").Mesh,name:string,count:number,offset:number,distance:number,maxDistance?:number,minScale?:number,maxScale?:number,minHeight?:number,dense?:boolean,markerRadius?:number}} spec
 */
export async function scatter(scene, terrain, course, spec) {
  const source =
    typeof spec.mesh === "string"
      ? await loadModel(scene, "meshs.babylon", spec.mesh)
      : spec.mesh;
  // Enclose the entire rotated footprint, including off-centre geometry.
  const { minimum, maximum } = source.getBoundingInfo().boundingBox;
  const radius = Math.hypot(
    Math.max(-minimum.x, maximum.x) * source.scaling.x,
    Math.max(-minimum.z, maximum.z) * source.scaling.z,
  );
  const { minScale = 0.3, maxScale = 2 } = spec;
  return Array.from({ length: spec.count }, (_, i) => {
    // A clearing can move one object without reshuffling the whole forest.
    const random = randomStream(terrain.seed, spec.name + ":" + i);
    const mesh = source.createInstance(spec.name + i);
    const scale = minScale + (maxScale - minScale) * random();
    mesh.scaling.scaleInPlace(scale);
    mesh.rotate(Axis.Y, 2 * Math.PI * random(), Space.WORLD);
    mesh.position = landPosition(
      terrain,
      course,
      radius * scale,
      random,
      spec.minHeight ?? config.terrain.minLandHeight,
      spec.dense,
      spec.markerRadius,
    );
    mesh.position.y += spec.offset * scale;
    const distance = Math.min(2 * spec.distance * scale, spec.maxDistance ?? Infinity);
    return { mesh, distance };
  });
}
