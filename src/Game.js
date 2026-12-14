import { loadForest } from "./environment/Forest.js";
import { loadRocks } from "./environment/Rocks.js";
import { loadControls } from "./orienteering/ControlPoint.js";
import createSkyBox from "./environment/Sky.js";
import createWater from "./environment/Water.js";
import createTerrainMaterial from "./terrain/TerrainMaterial.js";
import { config } from "./config.js";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math";
import { Engine } from "@babylonjs/core/Engines/engine";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { FxaaPostProcess } from "@babylonjs/core/PostProcesses/fxaaPostProcess";
import { AdvancedDynamicTexture } from "@babylonjs/gui/2D";
import Terrain from "./terrain/Terrain.js";
import FpsDisplay from "./ui/FpsDisplay.js";
import PositionDisplay from "./ui/PositionDisplay.js";
import LoadingDisplay from "./ui/LoadingDisplay.js";
import ClockDisplay from "./ui/ClockDisplay.js";
import Course from "./orienteering/Course.js";
import Map from "./orienteering/Map.js";
import HeadLight from "./player/HeadLight.js";
//import "@babylonjs/core/Debug/debugLayer";
// import "@babylonjs/inspector";

class Game {
  constructor() {
    this.started = false;
    this.nextControl = 1;
    this.fpsDisplay = new FpsDisplay();
    this.posDisplay = new PositionDisplay();
    this.loadingDisplay = new LoadingDisplay();
    this.clockDisplay = new ClockDisplay();

    const canvas = document.getElementById("renderCanvas");
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error("Missing #renderCanvas");
    this.ready = false;
    this.startTime = 0;
    /** @type {{mesh:import("@babylonjs/core").InstancedMesh,distance:number}[]} */
    this.instances = [];
    this.engine = new Engine(canvas);
    const scene = (this.scene = new Scene(this.engine));
    this.headLight = new HeadLight(scene); // this.createHeadLight(scene);
    this.skybox = createSkyBox(scene);

    this.terrain = new Terrain();
    this.waterLevel = config.terrain.waterLevel; //Math.floor((this.terrain.hm.getY(0, 0) - 25) / 5) * 5;
    this.course = new Course(this.terrain.hm, this.waterLevel);

    const ribbon = this.terrain.createRibbon(scene);
    ribbon.material = createTerrainMaterial(scene);
    this.ribbon = ribbon;

    //this.kartta = this.createPaper(scene);
    this.map = new Map(scene, this.terrain, this.course);

    createWater(scene, this.skybox, this.ribbon);
    this.camera = this.createCamera(canvas, this.scene);
    this.camera.speed = config.player.speed;
    this.lastCameraY = 0.0;
    // this.scene.debugLayer.show();

    // Reunanpehmennys päälle
    new FxaaPostProcess("fxaa", 1.0, this.camera);

    // Näytöt
    const advancedTexture = AdvancedDynamicTexture.CreateFullscreenUI("myUI");
    advancedTexture.addControl(this.fpsDisplay.getControl());
    advancedTexture.addControl(this.posDisplay.getControl());
    advancedTexture.addControl(this.loadingDisplay.getControl());
    advancedTexture.addControl(this.clockDisplay.getControl());

    this.scene.registerBeforeRender(() => (this.camera.position.y = this.cameraY()));
    this.scene.registerBeforeRender(() => this.fpsDisplay.updateFps(this.engine));
    this.scene.registerBeforeRender(() => {
      this.posDisplay.updatePos(
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
      );

      // Käännä otsavalo aina kameran suuntaan,
      // koska kamera (silmät) on samassa päässä kuin otsalamppu.
      this.headLight.move(this.camera);
    });

    this.scene.registerBeforeRender(() => {
      this.limitDistances();
    });

    // Pidä kartta suunnistajan mukana
    this.scene.registerBeforeRender(() => {
      this.map.move(this.camera, this.course.controls[0], this.course.controls[1]);
    });

    // For waiting loading, and start
    this.scene.registerBeforeRender(() => {
      if (this.ready) {
        const time = Date.now();
        if (this.startTime > time) this.loadingDisplay.setText("Ready...");
        else if (this.startTime + config.game.goSeconds * 1000 > time) {
          this.loadingDisplay.setText("GO!");
          this.started = true;
        } else this.loadingDisplay.setText("");
      }
    });

    // For showing time
    this.scene.registerBeforeRender(() => {
      if (this.started) {
        this.clockDisplay.updateTime(Date.now() - this.startTime);
      }
    });
  }

  async loadEnvironment() {
    const { scene, terrain, course } = this;
    try {
      const groups = await Promise.all([
        loadForest(scene, terrain),
        loadRocks(scene, terrain),
        loadControls(scene, terrain, course),
      ]);
      this.instances = groups.flat();
      this.ready = true;
      this.startTime = Date.now() + config.game.countdownSeconds * 1000;
    } catch (error) {
      this.loadingDisplay.setText(
        error instanceof Error ? error.message : "Loading failed",
      );
      console.error(error);
    }
  }
  limitDistances() {
    for (const { mesh, distance } of this.instances)
      mesh.isVisible =
        Vector3.DistanceSquared(mesh.position, this.camera.position) <
        distance * distance;
  }
  cameraY() {
    const py = this.lastCameraY;
    const cy = this.terrain.getY(this.camera.position.x, this.camera.position.z);
    const d = cy - py;
    const y = py + d / 4.0;
    this.lastCameraY = y;
    return config.player.eyeHeight + y;
  }

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import("@babylonjs/core").Scene} scene
   */
  createCamera(canvas, scene) {
    const startPosition = this.course.controls[0];

    const camera = new FreeCamera(
      "camera1",
      new Vector3(startPosition.x, 500, startPosition.z),
      scene,
    );
    camera.setTarget(Vector3.Zero());
    camera.attachControl(canvas, true);

    console.log("minZ:", camera.minZ);
    camera.minZ = 0.5;
    return camera;
  }

  start() {
    void this.loadEnvironment();
    this.engine.runRenderLoop(() => {
      this.scene.render();
    });
  }
}

export default Game;
