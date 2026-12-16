import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Material } from "@babylonjs/core/Materials/material";
import { Color3 } from "@babylonjs/core/Maths/math";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { generator } from "./PlantPatches.js";

/** @param {CanvasRenderingContext2D} ctx @param {string} name */
function drawPlant(ctx, name) {
  const random = generator(931 + name.length);
  if (name === "grass") {
    for (let i = 0; i < 65; i++) {
      const x = 128 + (random() - 0.5) * 55;
      const bend = (random() - 0.5) * 190;
      const y = 8 + random() * 140 + Math.abs(bend) * 0.45;
      ctx.fillStyle = ["#687339", "#969449", "#716535", "#b3a765", "#818f43"][i % 5];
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
  material.diffuseTexture = texture;
  material.diffuseColor = new Color3(0.29, 0.29, 0.29);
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
      positions.push(x * c - y * s * 0.3, y * 1.08 - 0.08, x * s + y * c * 0.3);
      uvs.push(x < 0 ? 0 : 1, y);
      normals.push(-0.25 * s, 0.968, 0.25 * c);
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
