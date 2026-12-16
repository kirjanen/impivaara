import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import { Color3 } from "@babylonjs/core/Maths/math";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { SubMesh } from "@babylonjs/core/Meshes/subMesh";

/** Shape the shared triangular flag once, before instancing it.
 * @param {import("@babylonjs/core").Mesh} mesh */
export function shapeFlag(mesh) {
  const outer = mesh.material;
  if (!(outer instanceof StandardMaterial))
    throw new Error("Rastilipun materiaali puuttuu");
  mesh.increaseVertices(17);
  const data = VertexData.ExtractFromMesh(mesh);
  if (!data.positions || !data.indices || !data.uvs)
    throw new Error("Rastilipun pinta puuttuu");
  const positions = Array.from(data.positions);
  const indices = Array.from(data.indices);
  const uv = Array.from(data.uvs);

  // All three corner seams lie on a circle. Pin them and let the middle sag.
  const radius = Math.hypot(positions[0], positions[2]);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i],
      y = positions[i + 1],
      z = positions[i + 2];
    const slack = Math.max(0, 1 - (x * x + z * z) / (radius * radius));
    const fold =
      0.055 * Math.sin(5 * x + 3.5 * z + 0.7 * y) + 0.03 * Math.sin(7 * z - 2.5 * x - y);
    const stretch = 1 + slack * (0.065 * (1 - y * y) + fold);
    positions[i] *= stretch;
    positions[i + 1] -= slack * (0.085 - 0.03 * y);
    positions[i + 2] *= stretch;
  }
  const normals = new Array(positions.length).fill(0);
  VertexData.ComputeNormals(positions, indices, normals);
  // Reverse both triangle winding and lighting normals for the grey lining.
  const count = positions.length / 3;
  data.positions = positions.concat(positions);
  data.normals = normals.concat(normals.map((n) => -n));
  data.uvs = uv.concat(uv);
  data.indices = indices.concat(
    indices
      .slice()
      .reverse()
      .map((i) => i + count),
  );
  data.applyToMesh(mesh);

  const scene = mesh.getScene();
  const inner = new StandardMaterial("flagInside", scene);
  // 30% grey relative to the white fabric, lit by the same headlamp.
  const shade = 0.7;
  inner.diffuseColor = outer.diffuseColor.scale(shade);
  inner.emissiveColor = Color3.White().scale(0.28 * shade);
  for (const side of [outer, inner]) {
    side.backFaceCulling = true;
    side.specularColor = Color3.Black();
  }
  const fabric = new MultiMaterial("flagFabric", scene);
  fabric.subMaterials.push(outer, inner);
  mesh.material = fabric;
  mesh.releaseSubMeshes();
  new SubMesh(0, 0, count, 0, indices.length, mesh);
  new SubMesh(1, count, count, indices.length, indices.length, mesh);
}
