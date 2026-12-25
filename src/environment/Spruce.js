import { branchUV, drawPineBark, drawSpruceBark } from "./Bark.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Material } from "@babylonjs/core/Materials/material";
/** A single mipmapped branch mask, generated once and shared by every tree.
 * @param {import("@babylonjs/core").Scene} scene */
function branchTexture(scene) {
  const texture = new DynamicTexture(
    "spruceBranch",
    { width: 512, height: 1024 },
    scene,
    true,
  );
  const ctx = /** @type {CanvasRenderingContext2D} */ (texture.getContext());
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 256, 256);
  ctx.clip();
  ctx.translate(8, 8);
  ctx.scale(240 / 256, 240 / 256);
  let seed = 97;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = "#999";
  ctx.fillRect(0, 0, 256, 123);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 12, 12);
  /** @param {number} x @param {number} y @param {number} dx @param {number} dy @param {number} width */
  function twig(x, y, dx, dy, width) {
    const shade = Math.floor(110 + 145 * random());
    ctx.strokeStyle = "rgb(" + shade + "," + shade + "," + shade + ")";
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
  for (let y = 10; y < 194; y += 5) {
    for (const sign of [-1, 1]) {
      const length = (1 - y / 260) * (110 + random() * 65);
      const drop = 25 + random() * 54;
      for (let j = 0; j < 35; j++) {
        const u = random();
        const x = 128 + sign * u * length;
        const z = y + u * drop;
        const dx = sign * (6 + random() * 14);
        const dy = 8 + random() * 34;
        twig(x, z, dx, dy, 4);
        for (let k = 0; k < 6; k++) {
          const v = k / 6;
          twig(x + dx * v, z + dy * v, random() * 14 - 7, random() * 12 + 3, 1.6);
        }
      }
    }
  }
  ctx.restore();
  drawSpruceBark(ctx);
  drawPineBark(ctx);
  texture.hasAlpha = true;
  texture.update(false);
  return texture;
}
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math";

/** One alpha-tested, vertex-shaded mesh shared by all spruces.
 * @param {import("@babylonjs/core").Scene} scene
 * @param {StandardMaterial} material */
export function createSpruce(scene, material, sapling = false) {
  const tree = new Mesh(sapling ? "spruceSapling" : "spruceSource", scene);
  tree.isVisible = false;
  /** @type {number[]} */
  const positions = [];
  /** @type {number[]} */
  const colors = [];
  /** @type {number[]} */
  const indices = [];
  /** @type {number[]} */
  const uvs = [];
  /** @param {number} angle @param {number} radius @param {number} height @param {number} light @param {boolean} wood */
  function vertex(angle, radius, height, light, wood = false) {
    positions.push(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    if (wood)
      uvs.push(
        (16 + (224 * angle) / circle) / 512,
        height < 0 ? 304 / 1024 : 1008 / 1024,
      );
    if (wood) colors.push(0.073 * light, 0.059 * light, 0.046 * light, 1);
    else colors.push(0.038 * light, 0.137 * light, 0.067 * light, 1);
    return positions.length / 3 - 1;
  }
  const circle = Math.PI * 2;
  for (let i = 0; i <= 8; i++) {
    const a = (i * circle) / 8;
    vertex(a, 0.19, -0.6, 0.7 + 0.3 * Math.sin((i % 8) * 4), true);
    vertex(a, 0.045, 6.8, 0.38, true);
  }
  for (let i = 0; i < 16; i += 2) {
    const j = i + 2;
    indices.push(i, j, i + 1, i + 1, j, j + 1);
  }
  // Each whorl has a shaded core, raised ridges and uneven hanging tips.
  const tiers = sapling ? 6 : 10;
  const branches = sapling ? 6 : 9;
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1);
    const span = 2.1 - 1.74 * t;
    const y = 2.55 + 4.95 * t;
    const step = circle / branches;
    for (let i = 0; i < branches; i++) {
      const n = tier * branches + i;
      const a = i * step + tier * 2.4 + 0.07 * Math.sin(n * 17);
      const r = span * (0.94 + 0.11 * Math.sin(n * 27));
      const drop = (1.68 - 0.98 * t) * (1 + 0.13 * Math.sin(n * 4));
      const tone = 0.94 + 0.2 * Math.sin(13 * n) + 0.13 * t;
      const root = vertex(a, 0, y, 0.38 * tone);
      const left = vertex(a - step * 0.68, r * 0.65, y - drop * 0.88, 0.48 * tone);
      const right = vertex(a + step * 0.68, r * 0.65, y - drop * 0.91, 0.54 * tone);
      const ridge = vertex(a, r * 0.74, y - drop * 0.54, 1.08 * tone);
      const tip = vertex(a, r, y - drop * 0.86, 1.2 * tone);
      const l = vertex(a - step * 0.32, r * 0.88, y - drop * 1.1, 0.84 * tone);
      const h = vertex(a + step * 0.34, r * 0.91, y - drop * 1.04, 0.9 * tone);
      uvs.push(...branchUV);
      indices.push(
        root,
        left,
        ridge,
        root,
        ridge,
        right,
        left,
        l,
        ridge,
        ridge,
        l,
        tip,
        ridge,
        tip,
        h,
        ridge,
        h,
        right,
      );
    }
  }
  // Thin instance matrices specify the actual height of each sapling in metres.
  if (sapling) for (let i = 0; i < positions.length; i++) positions[i] /= 7.5;
  const data = new VertexData();
  const normals = new Array(positions.length).fill(0);
  VertexData.ComputeNormals(positions, indices, normals);
  data.uvs = uvs;
  data.positions = positions;
  data.normals = normals;
  data.indices = indices;
  data.colors = colors;
  data.applyToMesh(tree);
  tree.material = material;
  return tree;
}

/** @param {import("@babylonjs/core").Scene} scene */
export function createNeedles(scene) {
  const existing = scene.getMaterialByName("coniferNeedles");
  if (existing instanceof StandardMaterial) return existing;
  const needles = new StandardMaterial("coniferNeedles", scene);
  needles.diffuseTexture = branchTexture(scene);
  needles.useAlphaFromDiffuseTexture = true;
  needles.transparencyMode = Material.MATERIAL_ALPHATEST;
  needles.alphaCutOff = 0.4;
  needles.specularColor = Color3.Black();
  needles.backFaceCulling = false;
  needles.twoSidedLighting = true;
  return needles;
}
