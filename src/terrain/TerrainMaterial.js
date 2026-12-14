import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math";
/**
 * @param {import("@babylonjs/core").Scene} scene
 */
export default function createTerrainMaterial(scene) {
  const stdMaterial = new StandardMaterial("material", scene);
  const terrainTexture = new Texture("./nurmi5.jpg", scene);
  const bumpTexture = new Texture("./nurmi7.jpg", scene);

  terrainTexture.uScale = 512;
  terrainTexture.vScale = 512;
  bumpTexture.uScale = 128;
  bumpTexture.vScale = 128;
  stdMaterial.ambientTexture = terrainTexture;
  stdMaterial.diffuseTexture = terrainTexture;
  stdMaterial.specularColor = new Color3(0, 0, 0);
  stdMaterial.bumpTexture = bumpTexture;
  return stdMaterial;
}
