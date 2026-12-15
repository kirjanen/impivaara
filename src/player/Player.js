import { Vector3 } from "@babylonjs/core/Maths/math";
import { Stride } from "./Stride.js";
import { GroundMovement, surfaceHeight } from "./GroundMovement.js";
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
    this.ground = new GroundMovement(terrain.hm, start);
    this.groundHeight = surfaceHeight(terrain.hm, start.x, start.z);
    this.headLight = new HeadLight(scene);
    const eye = new Vector3(
      start.x,
      this.ground.cameraHeight(this.groundHeight),
      start.z,
    );
    this.camera = createCamera(canvas, scene, eye, target);
    this.stride = new Stride();
    this.pace = new Pace(this.camera.position);
  }
  update() {
    const { position } = this.camera;
    const { x, z } = this.ground;
    const height = this.ground.move(position);
    this.stride.update(
      Math.hypot(position.x - x, position.z - z),
      this.camera.getEngine().getDeltaTime(),
    );
    this.camera.rotation.z = this.stride.roll;
    this.pace.update(position);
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
