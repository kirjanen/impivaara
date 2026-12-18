import { branchUV } from "./Bark.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";

/** A tapered Scots pine with an open, irregular crown.
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("@babylonjs/core").Material} material */
export function createPine(scene, material) {
  const tree = new Mesh("pineSource", scene);
  tree.isVisible = false;
  tree.material = material;
  /** @type {number[]} */
  const positions = [];
  /** @type {number[]} */
  const indices = [];
  /** @type {number[]} */
  const colors = [];
  /** @type {number[]} */
  const uvs = [];

  // Dark bark at the foot, thinner copper bark below the crown.
  const circle = 2 * Math.PI;
  for (const [height, radius, bend, red, green, blue] of [
    [-0.75, 0.235, 0, 0.062, 0.042, 0.03],
    [4.8, 0.16, 0.06, 0.111, 0.055, 0.025],
    [10.6, 0.052, -0.07, 0.143, 0.074, 0.036],
  ]) {
    for (let i = 0; i <= 8; i++) {
      const a = (i * circle) / 8;
      const shade = 0.85 + 0.15 * Math.sin((i % 8) * 4);
      positions.push(bend + radius * Math.cos(a), height, radius * Math.sin(a));
      colors.push(red * shade, green * shade, blue * shade, 1);
      uvs.push((272 + i * 28) / 512, (16 + (992 * (height + 0.75)) / 11.35) / 1024);
    }
  }
  for (let ring = 0; ring < 2; ring++) {
    for (let i = ring * 9; i < ring * 9 + 8; i++) {
      indices.push(i, i + 1, i + 9, i + 9, i + 1, i + 10);
    }
  }

  // Spiral branches turn up towards the tips. The top tier closes the crown.
  for (let n = 0; n < 34; n++) {
    const t = n / 33;
    const a = n * 2.4 + 0.12 * Math.sin(17 * n);
    const y = 5.3 + 5.25 * t;
    const reach =
      (2.1 + 0.7 * Math.sin(4.5 * t) - 0.65 * t) * (1 + 0.13 * Math.sin(n * 7));
    const width = 0.54 * reach;
    const shade = 0.85 + 0.18 * Math.sin(n * 11) + 0.12 * t;
    const base = positions.length / 3;
    for (const [along, side, lift, light] of [
      [0, 0, 0, 0.32],
      [0.63, -1, 0.08, 0.58],
      [0.63, 1, 0.16, 0.62],
      [0.68, 0, 1.18, 1.08],
      [1, 0, 0.85, 1.15],
      [0.89, -0.51, 0.25, 0.86],
      [0.92, 0.56, 0.37, 0.92],
    ]) {
      positions.push(
        along * reach * Math.cos(a) - side * width * Math.sin(a),
        y + lift + along * 0.26 * Math.sin(n * 5),
        along * reach * Math.sin(a) + side * width * Math.cos(a),
      );
      const value = shade * light;
      colors.push(0.052 * value, 0.124 * value, 0.062 * value, 1);
    }
    uvs.push(...branchUV);
    for (const index of [0, 1, 3, 0, 3, 2, 1, 5, 3, 3, 5, 4, 3, 4, 6, 3, 6, 2])
      indices.push(base + index);
  }
  const data = new VertexData();
  const normals = new Array(positions.length).fill(0);
  VertexData.ComputeNormals(positions, indices, normals);
  data.positions = positions;
  data.normals = normals;
  data.indices = indices;
  data.colors = colors;
  data.uvs = uvs;
  data.applyToMesh(tree);
  return tree;
}
