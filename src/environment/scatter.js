import { Axis, Space, Vector3 } from "@babylonjs/core/Maths/math";
import { loadModel } from "../assets/ModelLoader.js";
import { config } from "../config.js";
/** @param {import("../terrain/Terrain.js").default} terrain */
function landPosition(terrain) {
  const { size, waterLevel, minLandHeight } = config.terrain;
  for (let attempt = 0; attempt < 10000; attempt++) {
    const x = size * Math.random(),
      z = size * Math.random(),
      y = terrain.getY(x, z);
    if (y > waterLevel + minLandHeight) return new Vector3(x, y, z);
  }
  throw new Error("Maastosta ei löytynyt kuivaa sijoituspaikkaa.");
}
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 * @param {{mesh:string,name:string,count:number,offset:number,distance:number}} spec
 */
export async function scatter(scene, terrain, spec) {
  const source = await loadModel(scene, "meshs.babylon", spec.mesh);
  return Array.from({ length: spec.count }, (_, i) => {
    const mesh = source.createInstance(spec.name + i);
    const scale = 0.3 + 1.7 * Math.random();
    mesh.scaling.scaleInPlace(scale);
    mesh.rotate(Axis.Y, 2 * Math.PI * Math.random(), Space.WORLD);
    mesh.position = landPosition(terrain);
    mesh.position.y += spec.offset * scale;
    return { mesh, distance: 2 * spec.distance * scale };
  });
}
