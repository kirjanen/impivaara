import RunningInput from "./RunningInput.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";

import { FxaaPostProcess } from "@babylonjs/core/PostProcesses/fxaaPostProcess";
/**
 * @param {HTMLCanvasElement} canvas
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("@babylonjs/core").Vector3} eye
 * @param {import("@babylonjs/core").Vector3} target
 */
export default function createCamera(canvas, scene, eye, target) {
  const camera = new FreeCamera("camera1", eye, scene);
  camera.setTarget(target);
  // Keep the horizon level when pitch and yaw change after stride roll returns to zero.
  camera.updateUpVectorFromRotation = true;
  camera.inputs.removeByType("FreeCameraKeyboardMoveInput");
  const input = new RunningInput();
  camera.inputs.add(input);
  camera.keysUp.push("W".charCodeAt(0));
  camera.keysLeft.push("A".charCodeAt(0));
  camera.keysDown.push("S".charCodeAt(0));
  camera.keysRight.push("D".charCodeAt(0));
  camera.attachControl(canvas, true);
  input.bindTouch(canvas);
  camera.minZ = 0.2; // Keep the nearby paper visible when looking past its edge.
  camera.speed = 0; // Movement unlocks when the race clock starts.
  new FxaaPostProcess("fxaa", 1, camera);
  return { camera, input };
}
