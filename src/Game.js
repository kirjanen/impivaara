import { showResults } from "./ui/Results.js";
import { GameState } from "./orienteering/RaceClock.js";
import Hud from "./ui/Hud.js";
import { Race } from "./orienteering/Race.js";
import Player from "./player/Player.js";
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
import Terrain from "./terrain/Terrain.js";
import Course from "./orienteering/Course.js";
import Map from "./orienteering/Map.js";

class Game {
  constructor() {
    const canvas = document.getElementById("renderCanvas");
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error("Missing #renderCanvas");

    /** @type {{mesh:import("@babylonjs/core").InstancedMesh,distance:number}[]} */
    this.instances = [];
    this.engine = new Engine(canvas);
    const scene = new Scene(this.engine);
    this.scene = scene;
    this.skybox = createSkyBox(scene);

    this.terrain = new Terrain();
    this.course = new Course(this.terrain.hm, config.terrain.waterLevel);

    this.race = new Race(this.course.flags, this.course.controls);
    const ribbon = this.terrain.createRibbon(scene);
    ribbon.material = createTerrainMaterial(scene);
    this.ribbon = ribbon;

    this.map = new Map(scene, this.terrain, this.course);

    createWater(scene, this.skybox, this.ribbon);
    this.player = new Player(canvas, scene, this.terrain, this.course.controls[0]);

    this.ui = new Hud();
    scene.registerBeforeRender(() => this.update());
  }
  update() {
    this.player.update();
    this.limitDistances();
    const { camera } = this.player;
    this.race.track(camera.position);
    const i = this.race.legIndex;
    this.map.move(camera, this.course.controls[i], this.course.controls[i + 1]);
    this.ui.update(this.engine, camera.position, this.race, this.player.pace.seconds);
  }
  async loadEnvironment() {
    const { scene, terrain, course } = this;
    try {
      const [trees, rocks, flags] = await Promise.all([
        loadForest(scene, terrain, course),
        loadRocks(scene, terrain, course),
        loadControls(scene, terrain, course),
      ]);
      this.instances = [...trees, ...rocks, ...flags];
      this.map.drawRocks(rocks);
      this.race.countdown();
    } catch (error) {
      this.race.fail(error instanceof Error ? error.message : "Loading failed");
      console.error(error);
    }
  }
  limitDistances() {
    for (const { mesh, distance } of this.instances)
      mesh.isVisible =
        Vector3.DistanceSquared(mesh.position, this.player.camera.position) <
        distance * distance;
  }
  /** @param {()=>void} returnToMenu */
  start(returnToMenu) {
    void this.loadEnvironment();
    this.engine.runRenderLoop(() => {
      this.scene.render();
      if (this.race.state === GameState.FINISHED) {
        this.engine.stopRenderLoop();
        this.player.camera.detachControl();
        window.setTimeout(() => {
          this.ui.clockDisplay.panel.remove();
          showResults(this.race, returnToMenu);
        }, 1800);
      }
    });
  }
}

export default Game;
