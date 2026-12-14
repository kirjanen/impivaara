import createSkyBox from "./environment/Sky.js";
import createWater from "./environment/Water.js";
import createTerrainMaterial from "./terrain/TerrainMaterial.js";
import { config } from "./config.js";
import "@babylonjs/core/Loading/Plugins/babylonFileLoader";
import "@babylonjs/core/Meshes/instancedMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Scene } from "@babylonjs/core/scene";
import { Vector3, Axis, Space } from "@babylonjs/core/Maths/math";
import { Engine } from "@babylonjs/core/Engines/engine";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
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

/** @typedef {import("@babylonjs/core").InstancedMesh & {scaleFactor: number, drawDistance?: number}} GameInstance */
/**
 * @typedef {object} ObjectConfig
 * @property {string} name
 * @property {{dir:string, file:string, name:string, obj?:import("@babylonjs/core").Mesh}} mesh
 * @property {Vector3} translate
 * @property {{min:number, max:number}} scale
 * @property {number} [count]
 * @property {number} drawDistance
 * @property {boolean} [doubleSide]
 * @property {boolean} [ready]
 * @property {(instance:GameInstance) => Vector3} [placer]
 * @property {(config:ObjectConfig) => void} adder
 */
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
    this.conf = this.getObjectConf();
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
    this.createObjects(scene);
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
      if (this.conf && !this.ready) {
        const cfg = this.conf;
        const n = cfg.length;
        let count = 0;
        for (let i = 0; i < n; i++) {
          if (cfg[i].ready) count++;
        }
        this.ready = count == n;
        if (this.ready) {
          this.startTime = Date.now() + config.game.countdownSeconds * 1000;
          console.log("this.startTime", this.startTime);
        }
        if (this.ready) this.loadingDisplay.setText("");
      } else if (this.ready) {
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

  limitDistances() {
    const pos = this.camera.position;
    const meshes = this.scene.meshes;
    const n = meshes.length;
    for (let i = 0; i < n; i++) {
      const m = meshes[i];
      if ("drawDistance" in m && typeof m.drawDistance === "number") {
        m.isVisible = Vector3.Distance(m.position, pos) < m.drawDistance;
      }
    }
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

  /**
   * @param {number} y
   */
  isGoodPlace(y) {
    // Älä pistä rantaan tai veteen.
    if (y <= config.terrain.waterLevel + config.terrain.minLandHeight) return false;
    return true;
  }

  /**
   * @param {GameInstance} obj
   */
  placeRandomly(obj) {
    // Rotate all items over Y-axis
    const angle = 2.0 * Math.PI * Math.random();
    obj.rotate(Axis.Y, angle, Space.WORLD);
    let x;
    let y;
    let z;
    // Generate locations
    do {
      x = config.terrain.size * Math.random();
      z = config.terrain.size * Math.random();
      y = this.terrain.getY(x, z);
    } while (!this.isGoodPlace(y));
    const pos = new Vector3(x, y, z);
    return pos;
  }

  getObjectConf() {
    /** @type {ObjectConfig[]} */
    const objects = [
      {
        name: "manty",
        mesh: {
          dir: "mesh/",
          file: "meshs.babylon",
          name: "Tree",
        },
        translate: new Vector3(0.0, 6.5, 0.0),
        scale: {
          min: 0.3,
          max: 2.0,
        },
        count: config.forest.pines,
        drawDistance: 200.0,
        placer: (obj) => this.placeRandomly(obj),
        adder: (obj) => this.placeRandomlyToLand(obj),
      },
      {
        name: "kuusi",
        mesh: {
          dir: "mesh/",
          file: "meshs.babylon",
          name: "Cube.000",
        },
        translate: new Vector3(0.0, 4.5, 0.0),
        scale: {
          min: 0.3,
          max: 2.0,
        },
        count: config.forest.spruces,
        drawDistance: 150.0,
        adder: (obj) => this.placeRandomlyToLand(obj),
      },
      {
        name: "kivi",
        mesh: {
          dir: "mesh/",
          file: "meshs.babylon",
          name: "Icosphere",
        },
        translate: new Vector3(0.0, 0.5, 0.0),
        scale: {
          min: 0.3,
          max: 2.0,
        },
        count: config.forest.rocks,
        drawDistance: 100.0,
        adder: (obj) => this.placeRandomlyToLand(obj),
      },
      {
        name: "lippu",
        mesh: {
          dir: "mesh/",
          file: "lippu2.babylon",
          name: "Cylinder",
        },
        translate: new Vector3(0.0, 0.7, 0.0),
        scale: {
          min: 0.3,
          max: 0.3,
        },
        drawDistance: 200.0,
        doubleSide: true, // Näemme rastilipun sisään.
        adder: (obj) => this.placeControls(obj),
      },
    ];
    return objects;
  }

  /**
   * @param {ObjectConfig} item
   * @param {number} index
   */
  createMeshInstance(item, index) {
    if (!item.mesh.obj) throw new Error("Model not loaded: " + item.name);
    const obj = /** @type {GameInstance} */ (
      item.mesh.obj.createInstance(`${item.name}${index}`)
    );
    const sc = item.scale.min + (item.scale.max - item.scale.min) * Math.random();
    obj.scaling = obj.scaling.multiplyByFloats(sc, sc, sc);
    obj.scaleFactor = sc;
    return obj;
  }

  /**
   * @param {ObjectConfig} item
   */
  placeControls(item) {
    const controls = this.course.controls;
    console.log("controls", controls);

    for (let i = 0; i < controls.length; i++) {
      const obj = this.createMeshInstance(item, i);

      const x = controls[i].x;
      const z = controls[i].z;
      const y = this.terrain.getY(x, z);
      const pos = new Vector3(x, y, z);
      obj.position = pos.add(item.translate);

      // Rastit näkymään kaukaa
      obj.drawDistance = config.terrain.size;
    }
  }

  /**
   * @param {ObjectConfig} item
   */
  placeRandomlyToLand(item) {
    for (let i = 0; i < (item.count ?? 0); i++) {
      const obj = this.createMeshInstance(item, i);

      // valitse sijainti
      const pos = item.placer ? item.placer(obj) : this.placeRandomly(obj);

      // Siirrä jos tarpeen. Yleensä nostataa kohteen ylemmäksi maatasosta.
      obj.position = pos.add(
        item.translate.multiplyByFloats(
          obj.scaleFactor,
          obj.scaleFactor,
          obj.scaleFactor,
        ),
      );

      // Aseta piirtoetäisyys.
      obj.drawDistance = 2.0 * item.drawDistance * obj.scaleFactor;
    }
  }

  /**
   * @param {import("@babylonjs/core").Scene} scene
   */
  createObjects(scene) {
    const cfg = this.conf;

    for (let index = 0; index < cfg.length; index++) {
      const item = cfg[index];

      SceneLoader.ImportMeshAsync(
        item.mesh.name,
        item.mesh.dir,
        item.mesh.file,
        scene,
        null,
      ).then((result) => {
        const mesh = result.meshes[0];
        if (!(mesh instanceof Mesh)) throw new Error("Invalid mesh: " + item.name);
        mesh.isVisible = false;

        item.mesh.obj = mesh;
        if (item.doubleSide && mesh.material) mesh.material.backFaceCulling = false;
        item.adder(item);
        item.ready = true;
      });
    }
  }

  start() {
    this.engine.runRenderLoop(() => {
      this.scene.render();
    });
  }
}

export default Game;
