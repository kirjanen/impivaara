import { GroundMovement, surfaceHeight } from "./GroundMovement.js";
import { Pace } from "./Pace.js";
import createCamera from "./Camera.js";
import HeadLight from "./HeadLight.js";
import { config } from "../config.js";
export default class Player {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import("@babylonjs/core").Scene} scene
   * @param {import("../terrain/Terrain.js").default} terrain
   * @param {{x:number,z:number}} start
   */
  constructor(canvas, scene, terrain, start) {
    this.ground = new GroundMovement(terrain.hm, start);
    this.groundHeight = surfaceHeight(terrain.hm, start.x, start.z);
    this.headLight = new HeadLight(scene);
    this.camera = createCamera(canvas, scene, start);
    this.camera.position.y = this.groundHeight + config.player.eyeHeight;
    this.pace = new Pace(this.camera.position);
  }
  update() {
    const { position } = this.camera;
    const height = this.ground.move(position);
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
    }
    this.headLight.move(this.camera);
  }
}
