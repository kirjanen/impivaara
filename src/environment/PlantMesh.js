import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Material } from "@babylonjs/core/Materials/material";
import { Color3 } from "@babylonjs/core/Maths/math";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { generator } from "./PlantPatches.js";

// Each crossed plane represents many leaves facing different directions.
// Face the camera-mounted light so pitch cannot darken the entire plant.
class FoliageLighting extends MaterialPluginBase {
  /** @param {string} type */
  getCustomCode(type) {
    if (type !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
      normalW = viewDirectionW;
    `,
    };
  }
}

/** @param {CanvasRenderingContext2D} ctx @param {boolean} spruce @param {()=>number} random */
function drawWoody(ctx, spruce, random) {
  ctx.lineCap = "round";
  /** @param {number} x @param {number} y @param {number} endX @param {number} endY @param {number} width @param {string} color */
  function stroke(x, y, endX, endY, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }
  if (spruce) {
    stroke(128, 256, 128, 12, 5, "#604536");
    for (let tier = 0; tier < 10; tier++) {
      const y = 216 - tier * 21;
      for (const side of [-1, 1]) {
        const length = (16 + 7 * (9 - tier)) * (0.75 + 0.35 * random());
        for (let j = 0; j < length; j += 2) {
          const x = 128 + side * j;
          const h = y + 0.19 * j - (0.34 * j * j) / length;
          const reach = 5 + random() * 11 * (1 - j / length);
          stroke(x, h, x + side * reach, h + reach, 4, "#25452e");
          stroke(
            x,
            h,
            x + side * reach,
            h - reach * (0.4 + random()),
            3,
            j > length * 0.75 ? "#789750" : "#487043",
          );
        }
      }
    }
    for (let i = 0; i < 18; i++)
      stroke(128, 28 - i, 120 + random() * 16, 18 - i * 0.8, 3, "#62874a");
    return;
  }
  for (let i = 0; i < 13; i++) {
    const dx = (random() - 0.5) * 178;
    const rise = 150 + random() * 79 - Math.abs(dx) * 0.68;
    stroke(128, 256, 128 + dx, 256 - rise, 3, "#705037");
    for (let j = 0; j < 10; j++) {
      const t = 0.28 + j * 0.077,
        x = 128 + t * dx,
        y = 256 - t * rise;
      const side = j % 2 ? 1 : -1;
      const reach = side * (8 + random() * 23);
      stroke(x, y, x + reach, y - 23, 2, "#705637");
      for (let k = 1; k <= 4; k++) {
        ctx.fillStyle = ["#365525", "#547932", "#749345", "#94a94d"][
          Math.floor(random() * 4)
        ];
        ctx.beginPath();
        ctx.ellipse(
          x + (reach * k) / 4,
          y - 6 * k,
          4 + random() * 3,
          8 + random() * 4,
          side * (k % 2 ? 0.35 : 1.15),
          0,
          2 * Math.PI,
        );
        ctx.fill();
      }
    }
  }
}

/** @param {CanvasRenderingContext2D} ctx @param {string} name */
function drawPlant(ctx, name) {
  const random = generator(931 + name.length);
  if (name === "shrub" || name === "spruceSapling")
    return drawWoody(ctx, name === "spruceSapling", random);
  if (name === "grass" || name === "sedge") {
    const sedge = name === "sedge";
    for (let i = 0; i < 65; i++) {
      const x = 128 + (random() - 0.5) * 55;
      const bend = (random() - 0.5) * (sedge ? 115 : 190);
      const y = 8 + random() * 140 + Math.abs(bend) * 0.45;
      const blade = ctx.createLinearGradient(x, 256, x + bend, y);
      blade.addColorStop(0, "#354321");
      blade.addColorStop(
        0.72,
        sedge
          ? ["#bea24e", "#9f8138", "#989341", "#b9ac58", "#857136"][i % 5]
          : ["#687339", "#969449", "#716535", "#b3a765", "#818f43"][i % 5],
      );
      blade.addColorStop(1, sedge ? "#e1cc82" : i % 4 === 0 ? "#c5ad70" : "#a8b562");
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.quadraticCurveTo(x + bend * 0.22, y + 26, x + bend, y);
      ctx.quadraticCurveTo(x + bend * 0.22 + 3, y + 32, x + 4, 256);
      ctx.fill();
    }
    return;
  }
  const blue = name === "bilberry";
  for (let i = 0; i < 10; i++) {
    const base = 128 + (random() - 0.5) * 88;
    const dx = (random() - 0.5) * 113;
    const rise = 145 + random() * 83;
    ctx.strokeStyle = blue ? "#758342" : "#78553a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(base, 256);
    ctx.lineTo(base + dx, 256 - rise);
    ctx.stroke();
    for (let j = 0; j < 13; j++) {
      const u = 0.18 + j * 0.068;
      const x = base + u * dx,
        y = 256 - rise * u;
      const side = j % 2 ? 1 : -1;
      const leaf = 10 + random() * 7;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(side * (0.45 + random() * 1.12));
      ctx.fillStyle = blue
        ? ["#578337", "#809941", "#94ad54"][j % 3]
        : ["#355424", "#567731", "#748b3e"][j % 3];
      ctx.beginPath();
      ctx.ellipse(0, -leaf, blue ? 8 : 7, leaf, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = "#d4d49088";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -leaf * 1.7);
      ctx.stroke();
      ctx.restore();
      if (j > 6 && random() < 0.16) {
        ctx.fillStyle = blue ? "#34487d" : "#b42122";
        ctx.beginPath();
        ctx.arc(x + 5, y + 5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff99";
        ctx.fillRect(x + 3, y + 2, 2, 2);
      }
    }
  }
}

/** @param {import("@babylonjs/core").Scene} scene @param {string} name */
export function plantMesh(scene, name) {
  const mesh = new Mesh(name, scene);
  const texture = new DynamicTexture(name, 256, scene, true);
  drawPlant(/** @type {CanvasRenderingContext2D} */ (texture.getContext()), name);
  texture.hasAlpha = true;
  texture.update();
  const material = new StandardMaterial(name, scene);
  new FoliageLighting(material, "FoliageLighting", 200, {}, true, true);
  material.diffuseTexture = texture;
  // Match the previous brightness at a slight downward viewing angle.
  material.diffuseColor = new Color3(0.09, 0.09, 0.09);
  material.specularColor = Color3.Black();
  material.useAlphaFromDiffuseTexture = true;
  material.transparencyMode = Material.MATERIAL_ALPHATEST;
  material.alphaCutOff = 0.35;
  material.backFaceCulling = false;
  mesh.material = material;
  // Three leaning planes retain a visible canopy even looking straight down.
  const data = new VertexData();
  const positions = [],
    indices = [],
    uvs = [],
    normals = [],
    colors = [];
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3,
      c = Math.cos(a),
      s = Math.sin(a);
    const b = i * 4;
    for (const [x, y] of [
      [-0.58, 0],
      [0.58, 0],
      [0.58, 1],
      [-0.58, 1],
    ]) {
      const lean = name === "spruceSapling" ? 0 : name === "shrub" ? 0.12 : 0.3;
      positions.push(x * c - y * s * lean, y * 1.08 - 0.08, x * s + y * c * lean);
      uvs.push(x < 0 ? 0 : 1, y);
      // All intersecting planes share one normal so their brightness matches.
      normals.push(0, 1, 0);
      const tone = 0.45 + 0.55 * y;
      colors.push(tone, tone, tone, 1);
    }
    indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  data.positions = positions;
  data.indices = indices;
  data.uvs = uvs;
  data.normals = normals;
  data.colors = colors;
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.doNotSyncBoundingInfo = true;
  return mesh;
}
