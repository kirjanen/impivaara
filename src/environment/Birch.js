import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Material } from "@babylonjs/core/Materials/material";
import { Color3 } from "@babylonjs/core/Maths/math";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { randomStream } from "../seeds.js";

/** @param {import("@babylonjs/core").Scene} scene */
export function woodlandMaterial(scene) {
  const texture = new DynamicTexture("birchAndStump", 512, scene, true);
  const ctx = /** @type {CanvasRenderingContext2D} */ (texture.getContext());
  const random = randomStream("birch", "bark");
  ctx.fillStyle = "#dedbd1";
  ctx.fillRect(0, 0, 128, 512);
  ctx.fillStyle = "#614835";
  ctx.fillRect(128, 0, 128, 512);
  for (let i = 0; i < 850; i++) {
    const y = random() * 512;
    ctx.fillStyle = random() < 0.35 ? "#372f29" : "#8e897b";
    ctx.fillRect(
      random() * 110,
      y,
      2 + random() * 15,
      0.4 + random() * (y < 90 ? 6 : 1.5),
    );
    ctx.fillStyle = random() < 0.5 ? "#342a22" : "#84654b";
    ctx.fillRect(128 + random() * 124, y, 1 + random() * 3, 4 + random() * 38);
  }
  // End grain of a weathered stump.
  for (let radius = 120; radius > 0; radius -= 4) {
    ctx.fillStyle = radius > 108 ? "#51402d" : radius % 12 === 0 ? "#a47b52" : "#c89e70";
    ctx.beginPath();
    ctx.ellipse(384, 384, radius, radius * 0.96, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  // A cutout spray of pendant twigs with small leaves.
  ctx.strokeStyle = "#594c36";
  for (let i = 0; i < 18; i++) {
    const x = 280 + random() * 208,
      y = 35 + random() * 102;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(384, 12);
    ctx.quadraticCurveTo(x, y * 0.3, x, y + 94);
    ctx.stroke();
    for (let j = 0; j < 35; j++) {
      const px = x + (random() - 0.5) * 35,
        py = y + random() * 97;
      ctx.fillStyle = ["#65923a", "#94b94d", "#48712f", "#b2bf55"][j % 4];
      ctx.beginPath();
      ctx.ellipse(px, py, 4, 8, random() * 2 - 1, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  texture.hasAlpha = true;
  texture.update(false);
  const mat = new StandardMaterial("birchAndStump", scene);
  mat.diffuseTexture = texture;
  mat.useAlphaFromDiffuseTexture = true;
  mat.transparencyMode = Material.MATERIAL_ALPHATEST;
  mat.alphaCutOff = 0.4;
  mat.backFaceCulling = false;
  mat.twoSidedLighting = true;
  mat.specularColor = Color3.Black();
  return mat;
}

/** @param {import("@babylonjs/core").Scene} scene @param {StandardMaterial} material @param {boolean} stump */
export function woodlandMesh(scene, material, stump) {
  const mesh = new Mesh(stump ? "stumpSource" : "birchSource", scene);
  mesh.isVisible = false;
  mesh.material = material;
  /** @type {number[]} */
  const positions = [];
  /** @type {number[]} */
  const indices = [];
  /** @type {number[]} */
  const uvs = [];
  /** @type {number[]} */
  const colors = [];
  /** @param {number} x @param {number} y @param {number} z @param {number} u @param {number} v @param {number} light */
  function vertex(x, y, z, u, v, light) {
    positions.push(x, y, z);
    uvs.push(u / 512, v / 512);
    colors.push(light, light, light, 1);
  }
  const tau = 2 * Math.PI;
  const rings = stump
    ? [
        [-0.42, 0.42],
        [0.06, 0.31],
        [0.55, 0.235],
      ]
    : [
        [-0.55, 0.19],
        [3, 0.13],
        [8.6, 0.032],
      ];
  for (const [row, [y, r]] of rings.entries()) {
    for (let i = 0; i <= 10; i++) {
      const a = (i * tau) / 10;
      const radius = r * (1 + 0.09 * Math.sin(5 * a + 0.4) + 0.06 * Math.cos(3 * a));
      vertex(
        radius * Math.cos(a),
        y,
        radius * Math.sin(a),
        (stump ? 134 : 6) + 11.6 * i,
        10 + 246 * row,
        stump ? 0.16 : row === 0 ? 0.095 : 0.19,
      );
      if (row && i) {
        const k = positions.length / 3 - 1;
        indices.push(k - 12, k - 11, k, k - 12, k, k - 1);
      }
    }
  }
  if (stump) {
    const center = positions.length / 3;
    vertex(0, 0.55, 0, 384, 384, 0.21);
    for (let i = 0; i <= 10; i++) {
      const a = (i * tau) / 10,
        k = 3 * (22 + i);
      vertex(
        positions[k],
        0.55,
        positions[k + 2],
        384 + 114 * Math.cos(a),
        384 + 114 * Math.sin(a),
        0.17,
      );
      if (i) indices.push(center, center + i, center + i + 1);
    }
  } else {
    for (let i = 0; i < 32; i++) {
      const t = i / 31,
        a = i * 2.4,
        c = Math.cos(a),
        s = Math.sin(a);
      const y = 3.1 + 5.4 * t;
      const span = (1.9 - 1.42 * t * t) * (1 + 0.17 * Math.sin(13 * i));
      const base = positions.length / 3;
      // Two folded halves give each branch a raised ridge and a drooping outer edge.
      for (const [reach, side, lift, u, v] of [
        [0, 0, 0, 384, 12],
        [0.82, -0.61, 0.55, 263, 60],
        [0.83, 0, 1.15, 384, 65],
        [0.82, 0.61, 0.55, 505, 60],
        [1, -0.55, -0.7, 263, 246],
        [1.1, 0, -0.52, 384, 246],
        [1, 0.55, -0.7, 505, 246],
      ]) {
        vertex(
          span * (reach * c - side * s),
          y + lift,
          span * (reach * s + side * c),
          u,
          v,
          0.11 + 0.035 * lift + 0.025 * t,
        );
      }
      for (const j of [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3])
        indices.push(base + j);
    }
  }
  const data = new VertexData();
  const normals = new Array(positions.length).fill(0);
  VertexData.ComputeNormals(positions, indices, normals);
  data.positions = positions;
  data.indices = indices;
  data.normals = normals;
  data.uvs = uvs;
  data.colors = colors;
  data.applyToMesh(mesh);
  return mesh;
}
