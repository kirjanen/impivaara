import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { randomStream } from "../seeds.js";

/** @param {import("@babylonjs/core").Scene} scene */
function fenceMaterial(scene) {
  const texture = new DynamicTexture("boardAndNotice", 1024, scene, true);
  const ctx = /** @type {CanvasRenderingContext2D} */ (texture.getContext());
  const random = randomStream("fence", "boards");
  ctx.fillStyle = "#41362c";
  ctx.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 1024; x += 32) {
    const light = Math.floor(119 + random() * 42);
    ctx.fillStyle = `rgb(${light},${light - 22},${light - 46})`;
    ctx.fillRect(x + 1, 0, 30, 704);
    for (let i = 0; i < 42; i++) {
      const u = x + 2 + random() * 27,
        v = random() * 700;
      ctx.strokeStyle = random() < 0.5 ? "#fff1c32b" : "#321e1429";
      ctx.beginPath();
      ctx.moveTo(u, v);
      ctx.quadraticCurveTo(u + random() * 5 - 2.5, v + 44, u, v + 130 * random());
      ctx.stroke();
    }
    ctx.fillStyle = "#33231a75";
    ctx.beginPath();
    ctx.ellipse(
      x + 16,
      50 + random() * 560,
      2 + random() * 4,
      6 + random() * 8,
      0,
      0,
      2 * Math.PI,
    );
    ctx.fill();
    ctx.fillStyle = "#352f2b";
    for (const y of [86, 585]) {
      ctx.beginPath();
      ctx.arc(x + 16, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#fff6da";
  ctx.fillRect(8, 720, 1008, 296);
  ctx.strokeStyle = "#ac2017";
  ctx.lineWidth = 15;
  ctx.strokeRect(26, 738, 972, 260);
  ctx.fillStyle = "#951b14";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 116px sans-serif";
  ctx.fillText("KIELLETTY ALUE", 512, 873, 908);
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.update(false);
  const mat = new StandardMaterial("fenceWood", scene);
  mat.diffuseTexture = texture;
  mat.diffuseColor = new Color3(0.14, 0.14, 0.14);
  mat.specularColor = Color3.Black();
  mat.backFaceCulling = false;
  return mat;
}

/** One continuous strip for each side, with the notices facing inward.
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("../terrain/Terrain.js").default} terrain */
export function createFence(scene, terrain) {
  const size = terrain.hm.getXsize(),
    last = size - 1;
  const material = fenceMaterial(scene);
  // Half a metre beyond the movement limit leaves room for the camera near plane.
  const lo = -0.5,
    hi = last + 0.5;
  for (const [x, z, dx, dz] of [
    [hi, lo, -1, 0],
    [lo, lo, 0, 1],
    [lo, hi, 1, 0],
    [hi, hi, 0, -1],
  ]) {
    const mesh = new Mesh("boundaryFence", scene);
    const data = new VertexData();
    /** @type {number[]} */
    const positions = [];
    /** @type {number[]} */
    const normals = [];
    /** @type {number[]} */
    const uvs = [];
    /** @type {number[]} */
    const indices = [];
    /** @param {number} v */
    const clamp = (v) => Math.max(0, Math.min(last, v));
    /** @param {number} t */
    const floor = (t) => terrain.getY(clamp(x + t * dx), clamp(z + t * dz));
    /** @param {number} t @param {number} y @param {number} u @param {number} v @param {number} inset @param {boolean} [ground] */
    function vertex(t, y, u, v, inset, ground = false) {
      const px = x + t * dx + dz * inset,
        pz = z + t * dz - dx * inset;
      positions.push(ground ? clamp(px) : px, y, ground ? clamp(pz) : pz);
      normals.push(ground ? 0 : dz, ground ? 1 : 0, ground ? 0 : -dx);
      uvs.push(u / 1024, v / 1024);
    }
    /** @param {number} base */
    function quad(base) {
      indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
    // Match every edge vertex, including the half-metre corner extensions.
    for (let i = 0; i <= size; i++) {
      const a = Math.max(0, i - 0.5),
        b = Math.min(size, i + 0.5);
      const base = positions.length / 3;
      const tile = Math.floor(a / 4);
      for (const t of [a, b]) {
        const y = floor(t),
          u = (t - 4 * tile) * 256;
        vertex(t, y + 2.4, u, 12, 0);
        vertex(t, y - 0.06, u, 688, 0);
      }
      quad(base);
      // A narrow sill closes the gap between the last terrain cell and the boards.
      for (const t of [a, b]) {
        const y = floor(t);
        vertex(t, y - 0.06, 2, 685, 0);
        vertex(t, y, 30, 685, 0, true);
      }
      quad(base + 4);
    }
    for (let t = 8; t < size; t += 16) {
      const y = floor(t) + 1.55,
        base = positions.length / 3;
      for (const side of [-1, 1]) {
        vertex(t + side * 0.65, y + 0.19, side < 0 ? 10 : 1014, 722, 0.035);
        vertex(t + side * 0.65, y - 0.19, side < 0 ? 10 : 1014, 1014, 0.035);
      }
      quad(base);
    }
    data.positions = positions;
    data.normals = normals;
    data.uvs = uvs;
    data.indices = indices;
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.isPickable = false;
  }
}
