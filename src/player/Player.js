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
    this.terrain = terrain;
    this.groundHeight = 0;
    this.headLight = new HeadLight(scene);
    this.camera = createCamera(canvas, scene, start);
  }
  update() {
    const { position } = this.camera;
    const height = this.terrain.getY(position.x, position.z);
    this.groundHeight += (height - this.groundHeight) / 4;
    position.y = this.groundHeight + config.player.eyeHeight;
    this.headLight.move(this.camera);
  }
}
