import { damp, bog, openBog } from "../terrain/Wetlands.js";
import { outcropRings } from "./Outcrops.js";
import { depressionTicks, isShortRing } from "./DepressionTicks.js";
import { config } from "../config.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3, Vector3 } from "@babylonjs/core/Maths/math";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";

// Scale only the printed symbols, preserving placement clearances.
const pointSymbolScale = 0.75;
const indexContourWidth = 1.4 * 2.5;

/** @param {import("@babylonjs/core").ICanvasRenderingContext | CanvasRenderingContext2D} ctx
 * @param {number} size @param {import("../terrain/Cliffs.js").Cliff[]} cliffs */
function drawCliffs(ctx, size, cliffs) {
  const scale = size / config.terrain.size;
  ctx.save();
  ctx.strokeStyle = "#101416";
  ctx.lineJoin = "round";
  ctx.lineWidth = indexContourWidth * scale;
  for (const { points } of cliffs) {
    ctx.beginPath();
    ctx.moveTo(points[0].x * scale, size - points[0].z * scale);
    for (let i = 1; i < points.length; i++)
      ctx.lineTo(points[i].x * scale, size - points[i].z * scale);
    ctx.stroke();
  }
  ctx.restore();
}

export default class Map {
  /**
   * @param {import("@babylonjs/core").Scene} scene
   * @param {import("../terrain/Terrain.js").default} terrain
   * @param {import("./Course.js").default} course
   */
  constructor(scene, terrain, course) {
    /** @type {number[][]} */
    this.rockMarkers = [];
    const reso = config.map.resolution;
    const texture = new DynamicTexture("paperiTexture", reso, scene);
    this.paperTexture = texture;
    const ctx = texture.getContext();
    const paperMaterial = new StandardMaterial("paperiPinta", scene);

    this.translate = new Vector3(0, 0, config.map.restingDistance);
    this.paperSize = config.map.paperSize;
    paperMaterial.bumpTexture = new Texture("10922-normal.jpg", scene);
    paperMaterial.diffuseTexture = texture;
    paperMaterial.specularColor = new Color3(0.1, 0.1, 0.1);

    const mapMesh = MeshBuilder.CreatePlane(
      "plane",
      { height: this.paperSize, width: this.paperSize },
      scene,
    );
    mapMesh.position.y = 100.0;
    mapMesh.material = paperMaterial;

    Map.draw(ctx, reso, terrain, course);
    this.mesh = mapMesh;
    this.marker = config.map.showPlayer ? this.createMarker(scene) : null;
  }

  /** Finish the paper texture once the actual rock locations are known.
   * @param {{mesh:import("@babylonjs/core").InstancedMesh}[]} rocks */
  drawRocks(rocks) {
    this.rockMarkers = rocks
      .filter(({ mesh }) => mesh.scaling.x > config.rocks.pebbleMax)
      .map(({ mesh }) => [
        mesh.position.x,
        mesh.position.z,
        Number(mesh.scaling.x >= config.rocks.largeScale),
      ]);
    Map.drawMarkers(
      this.paperTexture.getContext(),
      config.map.resolution,
      this.rockMarkers,
    );
    this.paperTexture.update();
  }
  /** @param {import("@babylonjs/core").ICanvasRenderingContext | CanvasRenderingContext2D} ctx @param {number} size @param {number[][]} markers */
  static drawMarkers(ctx, size, markers) {
    const scale = size / config.terrain.size;
    ctx.fillStyle = "#101416";
    for (const [x, z, big] of markers) {
      const { small, large } = config.map.rockRadius;
      ctx.beginPath();
      ctx.arc(
        x * scale,
        size - z * scale,
        (big ? large : small) * scale * pointSymbolScale,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  /** @param {import("@babylonjs/core").Scene} scene */
  createMarker(scene) {
    // Keep the marker on the paper without redrawing the entire terrain texture.
    const marker = MeshBuilder.CreatePlane(
      "playerMarker",
      { size: this.paperSize * 0.026 },
      scene,
    );
    marker.parent = this.mesh;
    marker.isPickable = false;
    const texture = new DynamicTexture("positionDot", 128, scene, false);
    texture.hasAlpha = true;
    const ctx = texture.getContext();
    for (const { radius, color } of [
      { radius: 63, color: "#17283a" },
      { radius: 55, color: "#ffffff" },
      { radius: 40, color: "#f12229" },
    ]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(64, 64, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    texture.update();
    const material = new StandardMaterial("positionMarker", scene);
    material.disableLighting = true;
    material.emissiveTexture = texture;
    material.opacityTexture = texture;
    marker.material = material;
    return marker;
  }

  /**
   * @param {import("@babylonjs/core").ICanvasRenderingContext | CanvasRenderingContext2D} ctx
   * @param {number} reso
   * @param {import("../terrain/Terrain.js").default} terrain
   * @param {import("./Course.js").default} course
   */
  static draw(ctx, reso, terrain, course) {
    const multi = reso / config.terrain.size;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, reso, reso);

    // Keep outcrops beneath thickets, contours and course symbols.
    const size = terrain.hm.getXsize();
    /** @param {Uint8Array} cells */
    function traceArea(cells) {
      ctx.beginPath();
      for (const ring of outcropRings(cells, Math.floor(size / 2))) {
        const prev = ring[ring.length - 1];
        ctx.moveTo(
          ((prev.x + ring[0].x) * multi) / 2,
          reso - ((prev.z + ring[0].z) * multi) / 2,
        );
        for (let i = 0; i < ring.length; i++) {
          const p = ring[i],
            q = ring[(i + 1) % ring.length];
          ctx.quadraticCurveTo(
            p.x * multi,
            reso - p.z * multi,
            ((p.x + q.x) * multi) / 2,
            reso - ((p.z + q.z) * multi) / 2,
          );
        }
        ctx.closePath();
      }
    }

    ctx.fillStyle = "#cecece";
    traceArea(terrain.outcrops);
    ctx.fill();

    // Offset alternating damp-ground rows by half a dash cycle.
    for (const type of [damp, bog, openBog]) {
      ctx.save();
      traceArea(terrain.wetlands.map((cell) => Number(cell === type)));
      if (type === openBog) {
        ctx.fillStyle = "#ffe19a";
        ctx.fill();
      }
      ctx.clip();
      ctx.strokeStyle = "#249acf";
      ctx.lineWidth = 1.35 * multi;
      const dash = 10 * multi,
        gap = 4 * multi;
      if (type === damp) ctx.setLineDash([dash, gap]);
      ctx.beginPath();
      for (let row = 3; row < size; row += 6) {
        const stagger = type === damp && (row - 3) % 12 !== 0;
        ctx.moveTo(stagger ? -(dash + gap) / 2 : 0, row * multi);
        ctx.lineTo(reso, row * multi);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#b6e6a8";
    for (const { points } of terrain.thickets.patches) {
      ctx.beginPath();
      ctx.moveTo(multi * points[0].x, reso - multi * points[0].z);
      for (const point of points.slice(1))
        ctx.lineTo(multi * point.x, reso - multi * point.z);
      ctx.closePath();
      ctx.fill();
    }

    const water = config.terrain.waterLevel;
    const paths = terrain.contours;

    // Lake and island rings wind in opposite directions. A single fill
    // leaves land visible, including the contours and vegetation on islands.
    ctx.beginPath();
    for (const { height, path } of paths) {
      if (height !== water) continue;
      // The land surrounding the map starts at the grid origin.
      if (path[0].x === 0 && path[0].z === 0) continue;
      ctx.moveTo(multi * path[0].x, reso - multi * path[0].z);
      for (let i = 1; i < path.length; i++)
        ctx.lineTo(multi * path[i].x, reso - multi * path[i].z);
      ctx.closePath();
    }
    ctx.fillStyle = "#00A3DD";
    ctx.fill();
    ctx.strokeStyle = "#222";
    ctx.lineWidth = multi * 1.8;
    ctx.stroke();

    for (let j = 0; j < paths.length; j++) {
      const { height, path } = paths[j];

      if (height > water) {
        if (isShortRing(path)) continue;
        // Käyräväli on 5 m, joten johtokäyrä piirretään 25 m välein.
        ctx.strokeStyle = "#BC5E1E"; // PMS 471
        ctx.lineWidth = multi * (height % 25 === 0 ? indexContourWidth : 1.4 * 1.5);
        ctx.beginPath();
        ctx.moveTo(multi * path[0].x, reso - multi * path[0].z);
        for (let i = 1; i < path.length; i++) {
          ctx.lineTo(multi * path[i].x, reso - multi * path[i].z);
        }
        ctx.lineTo(multi * path[0].x, reso - multi * path[0].z);

        for (const { x, z, endX, endZ } of depressionTicks(path)) {
          ctx.moveTo(multi * x, reso - multi * z);
          ctx.lineTo(multi * endX, reso - multi * endZ);
        }
        ctx.stroke();
      }
    }

    // Piirä pohjoisviivat
    ctx.beginPath();
    ctx.lineWidth = multi * 1; // 0.1mm
    ctx.strokeStyle = "#444"; // mustan sijasta tummaa, jotta vähempi pykältävää
    for (let i = 0; i < 10; i++) {
      // viivaväli 30mm
      ctx.moveTo(multi * (300 * i), reso - 0);
      ctx.lineTo(multi * (300 * i), reso - multi * config.terrain.size);
    }
    ctx.stroke();

    ctx.fillStyle = "#BC5E1E";
    for (const { x, z } of terrain.knolls) {
      ctx.beginPath();
      ctx.arc(
        x * multi,
        reso - z * multi,
        config.map.rockRadius.large * multi * pointSymbolScale,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    drawCliffs(ctx, reso, terrain.cliffs);

    // Piirä ratapainatus. Lähtö ja maali ovat samassa listassa.
    const controls = course.controls;
    const kulma120 = (2.0 * Math.PI) / 3.0;
    const kulma240 = (4.0 * Math.PI) / 3.0;
    const kulma360 = 2.0 * Math.PI;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = multi * 3.5; // 0.35mm
    ctx.fillStyle = ctx.strokeStyle = "#AA00AA";
    ctx.font = `${multi * 40}px sans-serif`; // 4.0mm font

    // Ratipisteet
    for (let i = 0; i < controls.length; i++) {
      const x = controls[i].x;
      const z = controls[i].z;

      if (i == 0) {
        // Lähtö. TODO: pyöräytä osoittamaan ekaa rastia
        ctx.beginPath();
        ctx.moveTo(
          multi * (x + 35 * Math.cos(kulma120)),
          reso - multi * (z + 35 * Math.sin(kulma120)),
        );
        ctx.lineTo(
          multi * (x + 35 * Math.cos(kulma240)),
          reso - multi * (z + 35 * Math.sin(kulma240)),
        );
        ctx.lineTo(
          multi * (x + 35 * Math.cos(kulma360)),
          reso - multi * (z + 35 * Math.sin(kulma360)),
        );
        ctx.lineTo(
          multi * (x + 35 * Math.cos(kulma120)),
          reso - multi * (z + 35 * Math.sin(kulma120)),
        );
        ctx.closePath();
        ctx.stroke();
      } else if (i === controls.length - 1) {
        // Maali
        ctx.beginPath();
        ctx.arc(
          multi * x,
          reso - multi * z,
          multi * 20.0, // 4.0mm
          0,
          kulma360,
        );
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(
          multi * x,
          reso - multi * z,
          multi * 30.0, // 6.0mm
          0,
          kulma360,
        );
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(
          multi * x,
          reso - multi * z,
          multi * 25.0, // 5.0mm
          0,
          kulma360,
        );
        ctx.stroke();

        ctx.fillText(`${i}`, multi * (x + 50), reso - multi * z);
      }
    }

    // Rativäliviivat
    for (let i = 0; i < controls.length - 1; i++) {
      const x1 = controls[i].x;
      const z1 = controls[i].z;
      const x2 = controls[i + 1].x;
      const z2 = controls[i + 1].z;

      const dx = x2 - x1;
      const dz = z2 - z1;
      const d = Math.sqrt(dx * dx + dz * dz);

      const x1b = x1 + (40 * dx) / d;
      const z1b = z1 + (40 * dz) / d;
      const x2b = x2 - (40 * dx) / d;
      const z2b = z2 - (40 * dz) / d;

      ctx.beginPath();
      ctx.moveTo(multi * x1b, reso - multi * z1b);
      ctx.lineTo(multi * x2b, reso - multi * z2b);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
  }

  // Pidä kartta kameran alla ja hieman edessä.
  // Tätä kutsutaan usein, pidä nopeana.
  /**
   * @param {import("@babylonjs/core").FreeCamera} camera
   * @param {{x:number,z:number}} control1
   * @param {{x:number,z:number}} control2
   * @param {import("../player/Stride.js").Stride} stride
   */
  move(camera, control1, control2, stride) {
    if (this.marker) {
      const { x, z } = camera.position;
      const size = config.terrain.size;
      this.marker.isVisible = x >= 0 && x <= size && z >= 0 && z <= size;
      this.marker.position.set(
        (x / size - 0.5) * this.paperSize,
        (z / size - 0.5) * this.paperSize,
        -0.0005,
      );
    }
    // Rastivälin keskipiste maastossa
    const mx = (control1.x + control2.x) / 2;
    const mz = (control1.z + control2.z) / 2;

    // Rastivälin keskipiste kartalla
    const kx = this.paperSize / 2 - (this.paperSize * mx) / config.terrain.size;
    const kz = this.paperSize / 2 - (this.paperSize * mz) / config.terrain.size;

    // Centre the leg in paper coordinates so it stays centred at any pitch.
    this.translate.x = kx;
    this.translate.y = kz;
    const yaw = camera.rotation.y;
    this.mesh.rotation.set(
      (config.map.pitchDegrees * Math.PI) / 180,
      yaw,
      yaw + stride.mapTilt,
    );
    this.mesh.position.set(
      camera.position.x + Math.cos(yaw) * stride.mapSide,
      camera.position.y + stride.mapLift,
      camera.position.z - Math.sin(yaw) * stride.mapSide,
    );
    const { restingDistance, runningDistance } = config.map;
    const target =
      restingDistance + (runningDistance - restingDistance) * stride.intensity;
    // Ease the paper back towards the eyes even after the last step has stopped.
    const blend = 1 - Math.exp(-camera.getEngine().getDeltaTime() / 180);
    this.translate.z += (target - this.translate.z) * blend;
    this.mesh.locallyTranslate(this.translate);
  }
}
