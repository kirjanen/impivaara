import { createFence } from "./environment/Fence.js";
import { Undergrowth } from "./environment/Undergrowth.js";
import { addSpruceShade } from "./terrain/GroundCover.js";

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
  /** @param {ReturnType<typeof import("./seeds.js").courseSeeds>} seeds */
  constructor(seeds) {
    this.seeds = seeds;
    const canvas = document.getElementById("renderCanvas");
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error("Missing #renderCanvas");

    /** @type {{mesh:import("@babylonjs/core").InstancedMesh,distance:number}[]} */
    this.instances = [];
    this.engine = new Engine(canvas);
    const scene = new Scene(this.engine);
    this.scene = scene;
    this.skybox = createSkyBox(scene);

    this.terrain = new Terrain(seeds.mapSeed);
    this.course = new Course(
      this.terrain.hm,
      config.terrain.waterLevel,
      seeds.courseSeed,
    );

    this.race = new Race(this.course.flags, this.course.controls);
    const ribbon = this.terrain.createRibbon(scene);
    ribbon.isVisible = false;
    this.ribbon = ribbon;
    createFence(scene, this.terrain);

    this.map = new Map(scene, this.terrain, this.course);

    this.map.mesh.setEnabled(false);
    createWater(scene, this.skybox, this.ribbon);
    const k = this.course.flags[0];
    const target = new Vector3(
      k.x,
      this.terrain.getY(k.x, k.z) + config.game.flagHeight,
      k.z,
    );
    this.player = new Player(canvas, scene, this.terrain, this.course.start, target);

    this.race.setSpeed(2);
    this.ui = new Hud(this.race);
    scene.registerBeforeRender(() => this.update());
  }
  update() {
    this.player.update(this.race.state === GameState.RUNNING, this.race.speed);
    this.limitDistances();
    this.undergrowth?.update(this.player.camera.position);
    const { camera } = this.player;
    const awaitingStart = this.race.state === GameState.COUNTDOWN;
    this.race.track(camera.position);
    this.player.pace.update(camera.position, this.race.elapsed);
    if (awaitingStart && this.race.state === GameState.RUNNING) {
      camera.speed = config.player.speed;
      this.map.mesh.setEnabled(true);
      this.ui.controls.hidden = false;
    }
    const i = this.race.legIndex;
    this.map.move(
      camera,
      this.course.controls[i],
      this.course.controls[i + 1],
      this.player.stride,
    );
    this.ui.update(
      this.engine,
      this.race,
      this.player.pace.seconds,
      this.player.heart.bpm,
    );
  }
  async loadEnvironment() {
    const { scene, terrain, course } = this;
    try {
      const [trees, rocks, flags] = await Promise.all([
        loadForest(scene, terrain, course),
        loadRocks(scene, terrain, course),
        loadControls(scene, terrain, course),
      ]);
      const mask = terrain.cover;
      addSpruceShade(mask, terrain.hm.getXsize(), trees);
      this.ribbon.material = createTerrainMaterial(
        scene,
        terrain.hm,
        mask,
        terrain.outcrops,
        terrain.wetlands,
        terrain.cliffMask,
      );
      this.undergrowth = new Undergrowth(scene, terrain, course, mask);
      this.ribbon.isVisible = true;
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
  /** @param {()=>void} returnToMenu
   * @param {(finished:boolean,race:Race,rocks:number[][])=>import("./ui/Summary.jsx").RunInfo | undefined} onEnd */
  start(returnToMenu, onEnd) {
    void this.loadEnvironment();
    const endRace = () => {
      const info = onEnd(
        this.race.state === GameState.FINISHED,
        this.race,
        this.map.rockMarkers,
      );
      this.engine.stopRenderLoop();
      this.player.camera.detachControl();
      this.ui.controls.remove();
      this.ui.startSignal.remove();
      const results = () => {
        this.ui.clockDisplay.panel.remove();
        showResults(this.race, returnToMenu, this.map, info);
      };
      if (this.race.state === GameState.FINISHED) window.setTimeout(results, 1800);
      else results();
    };
    this.ui.retire.addEventListener("click", () => {
      if (this.race.state !== GameState.RUNNING) return;
      this.race.retire();
      endRace();
    });
    this.engine.runRenderLoop(() => {
      this.scene.render();
      if (this.race.state === GameState.FINISHED) endRace();
    });
  }
}

export default Game;
