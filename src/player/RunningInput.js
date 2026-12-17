import { FreeCameraKeyboardMoveInput } from "@babylonjs/core/Cameras/Inputs/freeCameraKeyboardMoveInput";
import { Vector3 } from "@babylonjs/core/Maths/math";
import { runningFactor } from "./Pace.js";

export default class RunningInput extends FreeCameraKeyboardMoveInput {
  effort = 0;
  previous = Vector3.Zero();
  local = Vector3.Zero();
  checkInputs() {
    const camera = this.camera;
    const direction = camera.cameraDirection;
    this.previous.copyFrom(direction);
    super.checkInputs();
    this.effort = 0;
    if (direction.equals(this.previous)) return;
    // Recover Babylon's normalized keyboard step, excluding other input devices.
    direction.subtractInPlace(this.previous);
    Vector3.TransformNormalToRef(direction, camera.getViewMatrix(), this.local);
    const { x: pitch, y: yaw } = camera.rotation;
    const factor = runningFactor((pitch * 180) / Math.PI, this.local.x, this.local.z);
    this.effort = factor;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    // Apply only yaw so looking down does not shorten the step a second time.
    direction.set(
      (this.local.x * cos + this.local.z * sin) * factor,
      0,
      (this.local.z * cos - this.local.x * sin) * factor,
    );
    direction.addInPlace(this.previous);
  }
}
