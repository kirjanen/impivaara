import "@babylonjs/core/Loading/Plugins/babylonFileLoader";
import "@babylonjs/core/Meshes/instancedMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
/**
 * @param {import("@babylonjs/core").Scene} scene
 * @param {string} file
 * @param {string} name
 */
export async function loadModel(scene, file, name) {
  try {
    const { meshes } = await SceneLoader.ImportMeshAsync(name, "mesh/", file, scene);
    const mesh = meshes[0];
    if (!(mesh instanceof Mesh)) throw new Error("Missing mesh: " + name);
    mesh.isVisible = false;
    return mesh;
  } catch (cause) {
    throw new Error("Mallin lataus epäonnistui: " + file + " (" + name + ")", { cause });
  }
}
