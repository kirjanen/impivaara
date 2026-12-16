import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";

/** Distort the shared rock without changing its local bounding box.
 * @param {import("@babylonjs/core").Mesh} mesh */
export function shapeBoulder(mesh) {
  const data = VertexData.ExtractFromMesh(mesh);
  if (!data.positions || !data.indices || !data.normals) return;
  const p = data.positions;
  const { minimum, maximum } = mesh.getBoundingInfo().boundingBox;
  const low = minimum.asArray(),
    high = maximum.asArray();
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i],
      y = p[i + 1],
      z = p[i + 2];
    const r =
      1 + 0.12 * Math.sin(2.4 * x + 1.6 * y - z) + 0.085 * Math.cos(3 * z - 2 * y + x);
    // Break up long planar cuts with shallow, continuous chips across UV seams.
    const chip =
      0.034 * Math.sin(6 * x + 4 * z - 3 * y) + 0.023 * Math.cos(7 * z - 5 * x + 2 * y);
    p[i] = x * (r + chip) + 0.13 * y;
    p[i + 1] = Math.min(y * r, 1.02 - 0.18 * x + 0.09 * z) + y * chip;
    p[i + 2] = z * (r + chip) - 0.11 * x * y;
  }
  for (let axis = 0; axis < 3; axis++) {
    let min = Infinity,
      max = -Infinity;
    for (let i = axis; i < p.length; i += 3) {
      min = Math.min(min, p[i]);
      max = Math.max(max, p[i]);
    }
    for (let i = axis; i < p.length; i += 3)
      p[i] = low[axis] + ((p[i] - min) * (high[axis] - low[axis])) / (max - min);
  }
  // Retain some rounded shading along worn edges.
  const faces = new Array(p.length).fill(0);
  VertexData.ComputeNormals(p, data.indices, faces);
  for (let i = 0; i < p.length; i += 3) {
    for (let j = i; j < i + 3; j++)
      data.normals[j] = 0.48 * faces[j] + 0.52 * data.normals[j];
    const length = Math.hypot(data.normals[i], data.normals[i + 1], data.normals[i + 2]);
    for (let j = i; j < i + 3; j++) data.normals[j] /= length;
  }
  data.applyToMesh(mesh);
}

/** Shared granite grain and relief. Generate once without consuming course randomness.
 * @param {import("@babylonjs/core").Scene} scene */
export function createGranite(scene) {
  const size = 512;
  const height = new Float32Array(size * size);
  let seed = 341;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const color = new DynamicTexture("graniteGrain", size, scene, true);
  const normal = new DynamicTexture("graniteRelief", size, scene, true);
  const ctx = /** @type {CanvasRenderingContext2D} */ (color.getContext());
  const pixels = ctx.createImageData(size, size);
  const relief = ctx.createImageData(size, size);
  // Periodic value noise at several scales, from mineral patches to fine grains.
  for (const step of [64, 32, 16, 8, 4, 2, 1]) {
    const width = size / step;
    const grid = Float32Array.from({ length: width * width }, () => random() - 0.5);
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / step) * width,
        next = (row + width) % grid.length,
        v = (y % step) / step;
      for (let x = 0; x < size; x++) {
        const a = Math.floor(x / step),
          b = (a + 1) % width,
          u = (x % step) / step;
        const top = grid[row + a] * (1 - u) + grid[row + b] * u;
        const bottom = grid[next + a] * (1 - u) + grid[next + b] * u;
        height[y * size + x] += (top * (1 - v) + bottom * v) * (step > 8 ? 0.48 : 1);
      }
    }
  }
  for (let i = 0; i < height.length; i++) {
    const h = height[i];
    const grain = 130 + 48 * h + (h > 0.63 ? 36 : h < -0.55 ? -38 : 0);
    const warm = random() * 14;
    pixels.data.set([grain + warm, grain + 4, grain + 8 - warm * 0.5, 255], 4 * i);
    const x = i % size;
    const dx =
      height[x === 0 ? i + size - 1 : i - 1] -
      height[x === size - 1 ? i - size + 1 : i + 1];
    const dy =
      height[(i + height.length - size) % height.length] -
      height[(i + size) % height.length];
    relief.data.set([128 + dx * 42, 128 + dy * 42, 255, 255], 4 * i);
  }
  ctx.putImageData(pixels, 0, 0);
  normal.getContext().putImageData(relief, 0, 0);
  for (const texture of [color, normal]) {
    texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.uScale = texture.vScale = 3;
    texture.update();
  }
  const granite = new StandardMaterial("granite", scene);
  granite.diffuseColor = new Color3(0.16, 0.16, 0.17);
  granite.specularColor = Color3.Black();
  granite.diffuseTexture = color;
  granite.bumpTexture = normal;
  return granite;
}
