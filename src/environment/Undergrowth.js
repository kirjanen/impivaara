import "@babylonjs/core/Meshes/thinInstanceMesh";
import {
  growTile,
  groundRange,
  woodyRange,
  species,
  tileSize,
  visibility,
} from "./PlantPatches.js";
import { plantMesh } from "./PlantMesh.js";

class PlantBatch {
  count = 0;
  matrices = new Float32Array(16 * 1024);
  /** @param {import("@babylonjs/core").Scene} scene @param {string} name */
  constructor(scene, name) {
    this.mesh = plantMesh(scene, name);
    this.mesh.thinInstanceSetBuffer("matrix", this.matrices, 16, false);
  }
  /** @param {ReturnType<typeof growTile>[number]} p @param {number} fade */
  add(p, fade) {
    const i = this.count++ * 16;
    if (i >= this.matrices.length) {
      const larger = new Float32Array(this.matrices.length * 2);
      larger.set(this.matrices);
      this.matrices = larger;
      this.mesh.thinInstanceSetBuffer("matrix", larger, 16, false);
    }
    const m = this.matrices;
    const size = p.height * fade;
    m[i] = m[i + 10] = p.cos * size;
    m[i + 2] = -p.sin * size;
    m[i + 8] = p.sin * size;
    m[i + 5] = size;
    m[i + 12] = p.x;
    m[i + 13] = p.y;
    m[i + 14] = p.z;
    m[i + 15] = 1;
  }
  upload() {
    this.mesh.isVisible = this.count > 0;
    this.mesh.thinInstanceCount = this.count;
    if (this.count) this.mesh.thinInstanceBufferUpdated("matrix");
    this.count = 0;
  }
}

export class Undergrowth {
  /** @type {Map<number,ReturnType<typeof growTile>>} */
  lowTiles = new Map();
  /** @type {Map<number,ReturnType<typeof growTile>>} */
  woodyTiles = new Map();
  lastX = Infinity;
  lastZ = Infinity;
  /** @param {import("@babylonjs/core").Scene} scene
   * @param {import("../terrain/Terrain.js").default} terrain
   * @param {import("../orienteering/Course.js").default} course
   * @param {Uint8Array} mask */
  constructor(scene, terrain, course, mask) {
    this.terrain = terrain;
    this.course = course;
    this.mask = mask;
    this.batches = species.map(({ name }) => new PlantBatch(scene, name));
  }
  /** @param {{x:number,z:number}} position */
  update({ x, z }) {
    if ((x - this.lastX) ** 2 + (z - this.lastZ) ** 2 < 0.15 ** 2) return;
    this.lastX = x;
    this.lastZ = z;
    this.updateGroup(x, z, "low", groundRange);
    this.updateGroup(x, z, "woody", woodyRange);
    for (const batch of this.batches) batch.upload();
  }
  /** @param {number} x @param {number} z @param {"low"|"woody"} group @param {number} range */
  updateGroup(x, z, group, range) {
    const tiles = group === "low" ? this.lowTiles : this.woodyTiles;
    const width = Math.ceil(this.terrain.hm.getXsize() / tileSize);
    // Include patches rooted just outside the render radius.
    const margin = range + 4;
    const left = Math.max(0, Math.floor((x - margin) / tileSize)),
      right = Math.min(width - 1, Math.floor((x + margin) / tileSize));
    const top = Math.max(0, Math.floor((z - margin) / tileSize)),
      bottom = Math.min(width - 1, Math.floor((z + margin) / tileSize));
    for (const key of tiles.keys()) {
      const tx = key % width,
        tz = Math.floor(key / width);
      if (tx < left || tx > right || tz < top || tz > bottom) tiles.delete(key);
    }
    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++) {
        const key = j * width + i;
        let tile = tiles.get(key);
        if (!tile) {
          tile = growTile(i, j, this.mask, this.terrain, this.course, group);
          tiles.set(key, tile);
        }
        for (const p of tile) {
          const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
          if (d2 >= p.range * p.range) continue;
          this.batches[p.kind].add(p, visibility(Math.sqrt(d2), p.range));
        }
      }
    }
  }
}
