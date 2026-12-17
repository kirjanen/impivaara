import { shapeFlag } from "./FlagFabric.js";
import { Vector3 } from "@babylonjs/core/Maths/math";
import { loadModel } from "../assets/ModelLoader.js";
import { config } from "../config.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math";

const flagScale = 0.3;

/** Build one shared wooden stake and three suspension cords in metres.
 * @param {import("@babylonjs/core").Scene} scene */
function createStake(scene) {
  const bottom = -config.game.flagHeight - 0.25;
  const top = flagScale + 0.24;
  const pole = MeshBuilder.CreateCylinder(
    "stake",
    {
      diameterTop: 0.038,
      diameterBottom: 0.052,
      height: top - bottom,
      tessellation: 10,
    },
    scene,
  );
  pole.position.y = (top + bottom) / 2;
  const parts = [pole];
  // The triangular fabric has a radius of 1.4 model units.
  for (let i = 0; i < 3; i++) {
    const angle = (i * 2 * Math.PI) / 3;
    const radius = 1.4 * flagScale;
    const corner = new Vector3(
      radius * Math.sin(angle),
      flagScale,
      radius * Math.cos(angle),
    );
    parts.push(
      MeshBuilder.CreateTube(
        "cord",
        { path: [new Vector3(0, top - 0.04, 0), corner], radius: 0.005, tessellation: 5 },
        scene,
      ),
    );
  }
  for (const part of parts) {
    const positions = part.getVerticesData("position");
    if (!positions) throw new Error("Missing stake geometry");
    const colors = [];
    for (let i = 0; i < positions.length; i += 3) {
      const grain = 0.88 + 0.12 * Math.sin(315 * positions[i] + 177 * positions[i + 2]);
      if (part === pole) colors.push(0.65 * grain, 0.42 * grain, 0.21 * grain, 1);
      else colors.push(0.86, 0.8, 0.66, 1);
    }
    part.setVerticesData("color", colors);
  }
  const stake = Mesh.MergeMeshes(parts, true);
  if (!stake) throw new Error("Missing stake mesh");
  const material = new StandardMaterial("woodAndTwine", scene);
  material.specularColor = Color3.Black();
  stake.material = material;
  stake.isVisible = false;
  return stake;
}
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain
 * @param {import("./Course.js").default} course
 */
export async function loadControls(scene, terrain, course) {
  const source = await loadModel(scene, "lippu2.babylon", "Cylinder");
  shapeFlag(source);
  const stake = createStake(scene);
  return course.flags.map(({ x, z }, i) => {
    const mesh = source.createInstance("flag" + i);
    mesh.scaling.scaleInPlace(flagScale);
    mesh.position = new Vector3(x, terrain.getY(x, z) + config.game.flagHeight, z);
    const pole = stake.createInstance("pole" + i);
    pole.position.copyFrom(mesh.position);
    return { mesh, distance: config.terrain.size };
  });
}
