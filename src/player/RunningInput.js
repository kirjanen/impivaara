import { FreeCameraKeyboardMoveInput } from "@babylonjs/core/Cameras/Inputs/freeCameraKeyboardMoveInput";
import { Vector3 } from "@babylonjs/core/Maths/math";
import { runningFactor } from "./Pace.js";

export default class RunningInput extends FreeCameraKeyboardMoveInput {
  effort = 0;
  /** @type {number|null} */
  touchId = null;
  /** @param {HTMLCanvasElement} canvas */
  bindTouch(canvas) {
    const events = new AbortController();
    const options = { signal: events.signal };
    canvas.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType === "touch" && event.isPrimary)
          this.touchId = event.pointerId;
      },
      options,
    );
    for (const type of /** @type {const} */ ([
      "pointerup",
      "pointercancel",
      "lostpointercapture",
    ])) {
      canvas.addEventListener(
        type,
        (event) => {
          if (this.touchId === event.pointerId) this.touchId = null;
        },
        options,
      );
    }
    window.addEventListener(
      "blur",
      () => {
        this.touchId = null;
      },
      options,
    );
    this.camera.onDisposeObservable.addOnce(() => events.abort());
  }
  previous = Vector3.Zero();
  local = Vector3.Zero();
  checkInputs() {
    const camera = this.camera;
    const direction = camera.cameraDirection;
    this.previous.copyFrom(direction);
    super.checkInputs();
    this.effort = 0;
    if (direction.equals(this.previous)) {
      if (this.touchId === null || !camera.speed) return;
      this.local.set(0, 0, camera._computeLocalCameraSpeed());
    } else {
      direction.subtractInPlace(this.previous);
      Vector3.TransformNormalToRef(direction, camera.getViewMatrix(), this.local);
    }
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
