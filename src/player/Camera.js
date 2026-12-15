import RunningInput from "./RunningInput.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math";
import { FxaaPostProcess } from "@babylonjs/core/PostProcesses/fxaaPostProcess";
import { config } from "../config.js";
/**
 * @param {HTMLCanvasElement} canvas
 * @param {import("@babylonjs/core").Scene} scene
 * @param {{x:number,z:number}} start
 */
export default function createCamera(canvas, scene, start) {
  const camera = new FreeCamera("camera1", new Vector3(start.x, 500, start.z), scene);
  camera.setTarget(Vector3.Zero());
  camera.inputs.removeByType("FreeCameraKeyboardMoveInput");
  camera.inputs.add(new RunningInput());
  camera.keysUp.push("W".charCodeAt(0));
  camera.keysLeft.push("A".charCodeAt(0));
  camera.keysDown.push("S".charCodeAt(0));
  camera.keysRight.push("D".charCodeAt(0));
  camera.attachControl(canvas, true);
  camera.minZ = 0.5;
  camera.speed = config.player.speed;
  new FxaaPostProcess("fxaa", 1, camera);
  return camera;
}
