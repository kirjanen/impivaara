import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import { config } from "../config.js";
import { Color3, Plane } from "@babylonjs/core/Maths/math";
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("@babylonjs/core").Mesh} skybox
 * @param {import("@babylonjs/core").Mesh} ribbon
 */
export default function createWater(scene, skybox, ribbon) {
  const waterSurface = MeshBuilder.CreatePlane(
    "water",
    { size: 10000 }, // Älä käytä liian isoa arvoa, tai rantaviiva rupeaa nykimään. (jokin floatin tarkkuusraja, tms?).
    scene,
  );
  waterSurface.rotation.x = Math.PI / 2;
  waterSurface.position.y = config.terrain.waterLevel; // this.waterLevel + 20;

  const water = new StandardMaterial("mirrorMat", scene);
  water.backFaceCulling = true;
  water.diffuseColor = new Color3(0.1, 0.1, 0.25);
  water.emissiveColor = new Color3(0.0, 0.0, 0.05);
  const mirror = new MirrorTexture("mirrorText", { ratio: 1.0 }, scene, true);
  mirror.mirrorPlane = new Plane(0, -1, 0, config.terrain.waterLevel + 1);
  mirror.renderList = [skybox, ribbon];
  mirror.level = 0.3;

  mirror.adaptiveBlurKernel = 32;
  water.reflectionTexture = mirror;
  waterSurface.material = water;
}
