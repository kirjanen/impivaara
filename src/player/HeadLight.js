import { config } from "../config.js";
import { SpotLight } from "@babylonjs/core/Lights/spotLight";
import { Vector3, Color3 } from "@babylonjs/core/Maths/math";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";

export default class HeadLight {
  /**
   * @param {import("@babylonjs/core").Scene} scene
   */
  constructor(scene) {
    const light = new SpotLight(
      "spotLight",
      new Vector3(0, 70, -10),
      new Vector3(1, 0, 1),
      config.headLight.angle,
      // Offset the brighter center at the cone edge (30 degrees).
      30.34,
      scene,
    );
    light.shadowEnabled = false;
    light.range = config.headLight.range;
    light.diffuse = new Color3(5, 5, 5);
    light.intensity = config.headLight.intensity;
    this.light = light;

    // Apu tähtäämiseen
    this.targetHelp = MeshBuilder.CreateSphere("help", { diameter: 1 }, scene);
    this.targetHelp.isVisible = false;
    this.targetOffset = new Vector3(0, 0, 1);
  }

  /**
   * @param {import("@babylonjs/core").FreeCamera} camera
   */
  move(camera) {
    const target = this.targetHelp;
    target.position.x = camera.position.x;
    target.position.y = camera.position.y;
    target.position.z = camera.position.z;
    target.locallyTranslate(this.targetOffset);

    target.rotation.y = camera.rotation.y;
    target.rotation.x = camera.rotation.x;

    this.light.position = camera.position;
    this.light.setDirectionToTarget(target.position);
  }
}
