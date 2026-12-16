import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
/**
 * @param {import("@babylonjs/core").Scene} scene
 */
export default function createSkyBox(scene) {
  const skybox = MeshBuilder.CreateBox("skyBox", { size: 10000.0 }, scene);
  const skyMaterial = new StandardMaterial("skyBox", scene);
  skyMaterial.backFaceCulling = false;

  skybox.material = skyMaterial;

  skyMaterial.disableLighting = true;
  skyMaterial.reflectionTexture = new CubeTexture("pimee", scene, [
    "_px.jpg",
    "_py.jpg",
    "_pz.jpg",
    "_nx.jpg",
    "_py.jpg",
    "_nz.jpg",
  ]);
  skyMaterial.reflectionTexture.coordinatesMode = Texture.SKYBOX_MODE;

  skybox.infiniteDistance = true;

  return skybox;
}
