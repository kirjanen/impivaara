import { HeartRate } from "./HeartRate.js";
import { Vector3 } from "@babylonjs/core/Maths/math";
import { Stride } from "./Stride.js";
import { GroundMovement } from "./GroundMovement.js";
import { Pace } from "./Pace.js";
import createCamera from "./Camera.js";
import HeadLight from "./HeadLight.js";
export default class Player {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import("@babylonjs/core").Scene} scene
   * @param {import("../terrain/Terrain.js").default} terrain
   * @param {{x:number,z:number}} start
   * @param {Vector3} target
   */
  constructor(canvas, scene, terrain, start, target) {
    this.ground = new GroundMovement(
      terrain.surface,
      start,
      undefined,
      terrain.hm,
      terrain,
    );
    this.groundHeight = terrain.getY(start.x, start.z);
    this.headLight = new HeadLight(scene);
    const eye = new Vector3(
      start.x,
      this.ground.cameraHeight(this.groundHeight),
      start.z,
    );
    const { camera, input } = createCamera(canvas, scene, eye, target);
    this.camera = camera;
    this.input = input;
    this.heart = new HeartRate();
    this.stride = new Stride();
    this.pace = new Pace(this.camera.position, 0);
  }
  /** @param {boolean} running
   * @param {number} speed */
  update(running, speed) {
    const { position } = this.camera;
    const { x, z } = this.ground;
    const height = this.ground.move(position, this.heart.speedFactor * speed);
    const distance = Math.hypot(position.x - x, position.z - z);
    const milliseconds = this.camera.getEngine().getDeltaTime() * speed;
    this.stride.update(distance, milliseconds);
    if (running) {
      const effort =
        distance > 0 && this.input.effort > 0
          ? Math.max(this.input.effort, this.ground.immersion)
          : 0;
      this.heart.update(
        milliseconds / 1000,
        effort,
        this.ground.ascent + (effort > 0 ? this.ground.wetlandLoad : 0),
      );
    }
    this.camera.rotation.z = this.stride.roll;
    if (height <= this.ground.waterLevel) {
      this.groundHeight = height;
      position.y = this.ground.cameraHeight(height);
    } else {
      this.groundHeight += (height - this.groundHeight) / 4;
      position.y = Math.max(
        height + 0.6,
        this.ground.cameraHeight(Math.max(this.groundHeight, this.ground.waterLevel)),
      );
      position.y +=
        this.stride.bounce * Math.min(1, (height - this.ground.waterLevel) / 0.3);
    }
    this.headLight.move(this.camera);
  }
}
