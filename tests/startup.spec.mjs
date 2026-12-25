import { config } from "../src/config.js";
import { test, expect } from "@playwright/test";

import { createServer } from "vite";

let server;
test.beforeAll(async () => {
  server = await createServer({
    mode: "smoke",
    cacheDir: "node_modules/.vite-smoke",
    server: { host: "127.0.0.1", port: 5187, strictPort: true },
  });
  await server.listen();
});
test.afterAll(async () => {
  await server?.close();
});

test("Impivaara loads the course, counts down and starts the clock", async ({ page }) => {
  const errors = [];
  const loaded = new Set();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.location().url + " " + msg.text());
  });
  page.on("requestfailed", (req) =>
    errors.push(req.url() + " " + req.failure()?.errorText),
  );
  page.on("response", (res) => {
    if (res.status() >= 400) errors.push(res.status() + " " + res.url());
    if (res.ok()) loaded.add(new URL(res.url()).pathname);
  });

  await page.goto("/");
  await page.getByRole("button", { name: "HARJOITUS" }).click();
  await expect(page.locator("#renderCanvas")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#menu")).toHaveCount(0);
  const fullscreen = () =>
    page.evaluate(() => document.fullscreenElement === document.documentElement);
  expect(await fullscreen()).toBe(true);
  try {
    await page.waitForFunction(
      () => {
        const game = window.__impivaara;
        return (
          game?.race.state === "countdown" &&
          /^Lähtöön [1-5] s$/.test(game.ui.startSignal.textContent) &&
          !game.ui.startSignal.hidden
        );
      },
      null,
      { timeout: 35000 },
    );
    await page.keyboard.down("w");
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
        ),
    );
    const locked = await page.evaluate(() => {
      const { player, map, race, course, scene } = window.__impivaara;
      const { position, cameraDirection } = player.camera;
      const [k, first] = course.controls;
      const flag = scene.getMeshByName("flag0").position;
      const toFlag = flag.subtract(position);
      const dx = first.x - k.x,
        dz = first.z - k.z;
      const scale = 5 / Math.hypot(dx, dz);
      return (
        race.state === "countdown" &&
        race.elapsed === 0 &&
        flag.x === k.x &&
        flag.z === k.z &&
        Math.abs(toFlag.x - dx * scale) < 0.0001 &&
        Math.abs(toFlag.z - dz * scale) < 0.0001 &&
        player.groundHeight > player.ground.waterLevel &&
        player.camera
          .getTarget()
          .subtract(position)
          .normalize()
          .subtract(toFlag.normalize())
          .length() < 0.001 &&
        race.distance === 0 &&
        cameraDirection.length() === 0 &&
        !map.mesh.isEnabled() &&
        !map.marker?.isEnabled()
      );
    });
    await page.keyboard.up("w");
    expect(locked).toBe(true);
    await expect(page.locator("#retire")).toBeHidden();
    await page.waitForFunction(
      () => {
        const game = window.__impivaara;
        return (
          game.map.mesh.isEnabled() &&
          game.player.camera.speed > 0 &&
          game.race.state === "running" &&
          game.ui.startSignal.textContent === "Lähde!" &&
          !game.ui.startSignal.hidden
        );
      },
      null,
      { timeout: 10000 },
    );
    const normal = page.getByRole("button", { name: "1X", exact: true });
    const fast = page.getByRole("button", { name: "2X", exact: true });
    await expect(fast).toHaveAttribute("aria-pressed", "true");
    await normal.click();
    expect(await page.evaluate(() => window.__impivaara.race.speed)).toBe(1);
    await expect(page.locator("#renderCanvas")).toBeFocused();
    await fast.click();
    expect(await page.evaluate(() => window.__impivaara.race.speed)).toBe(2);
    const clock = await page.evaluate(
      () => window.__impivaara.ui.clockDisplay.total.value.textContent,
    );
    expect(clock).toMatch(/^\d{2}:\d{2}\.\d{2}$/);
    await page.waitForFunction(
      (first) => {
        const game = window.__impivaara;
        return (
          game.ui.clockDisplay.total.value.textContent > first &&
          game.ui.loadingDisplay.getControl().text === "" &&
          game.scene.isReady()
        );
      },
      clock,
      { timeout: 10000 },
    );
    const state = await page.evaluate((forest) => {
      const game = window.__impivaara;
      return {
        webgl: game.engine.webGLVersion >= 1,
        terrain:
          game.ribbon.getTotalVertices() > 0 &&
          game.ribbon.material.diffuseTexture.isReady() &&
          game.ribbon.material.bumpTexture.isReady() &&
          game.ribbon.material.bumpTexture.uScale ===
            game.ribbon.material.diffuseTexture.uScale &&
          game.ribbon.material.bumpTexture.vScale ===
            game.ribbon.material.diffuseTexture.vScale,
        map: game.map.mesh.material.diffuseTexture.isReady(),
        course: game.course.controls.length > 1,
        models:
          game.instances.length ===
          forest.pines +
            forest.spruces +
            forest.birches +
            forest.stumps +
            Math.round(forest.pines * game.terrain.thickets.fraction) +
            5 * Math.round(forest.spruces * game.terrain.thickets.fraction) +
            forest.rocks +
            forest.pebbles +
            game.course.controls.length +
            game.course.controls.length -
            1,
      };
    }, config.forest);
    expect(state).toEqual({
      webgl: true,
      terrain: true,
      map: true,
      course: true,
      models: true,
    });

    const fabric = await page.evaluate(() => {
      const flag = window.__impivaara.scene.getMeshByName("flag0");
      const [outside, inside] = flag.material.subMaterials;
      const normals = flag.sourceMesh.getVerticesData("normal");
      return (
        flag.subMeshes.length === 2 &&
        flag.sourceMesh.getTotalVertices() > 36 &&
        outside.backFaceCulling &&
        inside.backFaceCulling &&
        !!outside.diffuseTexture &&
        !inside.diffuseTexture &&
        inside.diffuseColor.equals(outside.diffuseColor.scale(0.7)) &&
        Math.abs(inside.emissiveColor.r - 0.196) < 0.001 &&
        normals.every(
          (n, i) => i >= normals.length / 2 || n === -normals[i + normals.length / 2],
        )
      );
    });
    expect(fabric).toBe(true);
    expect(
      await page.evaluate(() => {
        const { course, scene } = window.__impivaara;
        return course.flags.every((_, i) => {
          const pole = scene.getMeshByName("pole" + i);
          return (
            pole?.isVisible &&
            pole.position.equals(scene.getMeshByName("flag" + i).position)
          );
        });
      }),
    ).toBe(true);
    // Each map dot represents one boulder, never the old three-rock asset.
    const singleBoulders = await page.evaluate(() => {
      const { instances } = window.__impivaara;
      const control = instances.find(({ mesh }) => mesh.name === "controlRock1");
      const rocks = instances.filter(({ mesh }) => mesh.name.startsWith("rock"));
      return (
        rocks.length === 0 ||
        (control?.mesh.sourceMesh.name === "singleBoulder" &&
          control.mesh.scaling.x === 1 &&
          control.mesh.material.diffuseTexture?.isReady() &&
          control.mesh.material.bumpTexture?.isReady() &&
          rocks.some(({ mesh }) => Math.abs(mesh.rotationQuaternion?.x) > 0.05) &&
          rocks.every(({ mesh }) => mesh.sourceMesh === control.mesh.sourceMesh))
      );
    });
    expect(singleBoulders).toBe(true);
    const layout = await page.evaluate(({ game, terrain, map, rocks, forest }) => {
      const { instances, course, map: paper } = window.__impivaara;
      const scene = window.__impivaara.scene;
      const fence = scene.meshes.filter((m) => m.name === "boundaryFence");
      if (fence.length !== 4) throw new Error("Missing boundary fence");
      for (const side of fence) {
        const points = side.getVerticesData("position");
        const end = 8 * (terrain.size + 1) * 3;
        if (
          !side.material.diffuseTexture.isReady() ||
          points.length !== end + (12 * terrain.size) / 16
        )
          throw new Error("Missing fence boards or signs");
        for (let i = 0; i < end; i += 24) {
          if (i > 0 && points.slice(i, i + 3).some((v, j) => v !== points[i - 18 + j]))
            throw new Error("Gap between fence segments");
          if (Math.abs(points[i + 1] - points[i + 4] - 2.46) > 0.001)
            throw new Error("Incorrect fence height");
        }
      }
      const sapling = scene.getMeshByName("spruceSapling");
      const spruce = scene.getMeshByName("spruceSource");
      if (
        !sapling ||
        sapling.material !== spruce.material ||
        sapling.getTotalIndices() <= 36 ||
        sapling.getTotalIndices() >= spruce.getTotalIndices()
      )
        throw new Error("Saplings must share spruce needles and use simpler 3D branches");
      const ctx = paper.paperTexture.getContext();
      const pixels = ctx.getImageData(0, 0, map.resolution, map.resolution).data;
      const scale = map.resolution / terrain.size;
      const hills = window.__impivaara.terrain.knolls;
      const cliffs = window.__impivaara.terrain.cliffs;
      const blackCliffs = cliffs.filter(({ points }) => {
        const p = points[Math.floor(points.length / 2)];
        const i =
          4 *
          (Math.floor(map.resolution - p.z * scale) * map.resolution +
            Math.floor(p.x * scale));
        return pixels[i] === 16 && pixels[i + 1] === 20 && pixels[i + 2] === 22;
      });
      if (!cliffs.length || blackCliffs.length < 0.9 * cliffs.length)
        throw new Error("Missing black cliff symbols on contours");
      let marshLines = false,
        openGround = false;
      for (let i = 0; i < pixels.length && !(marshLines && openGround); i += 4 * 4) {
        if (pixels[i] === 36 && pixels[i + 1] === 154 && pixels[i + 2] === 207)
          marshLines = true;
        if (pixels[i] === 255 && pixels[i + 1] === 225 && pixels[i + 2] === 154)
          openGround = true;
      }
      if (!marshLines || !openGround) throw new Error("Missing wetland markings");
      const result = {
        knolls: hills.length,
        brown: hills.filter(({ x, z }) => {
          const i = 4 * ((map.resolution - z * scale) * map.resolution + x * scale);
          return pixels[i] === 188 && pixels[i + 1] === 94 && pixels[i + 2] === 30;
        }).length,
        young: 0,
        birches: 0,
        stumps: 0,
        leaning: 0,
        green: 0,
        fraction: window.__impivaara.terrain.thickets.fraction,
        markers: 0,
        large: 0,
        small: 0,
        pebbles: 0,
        rocks: 0,
        overlaps: 0,
        flags: 0,
      };
      for (const { mesh, distance } of instances) {
        const { x, z } = mesh.position;
        if (mesh.name.startsWith("birch")) result.birches++;
        if (mesh.name.startsWith("stump")) result.stumps++;
        if (/^(pine|spruce|birch)/.test(mesh.name)) {
          const q = mesh.rotationQuaternion;
          const tilt = (2 * Math.asin(Math.hypot(q.x, q.z)) * 180) / Math.PI;
          if (tilt > forest.maxTreeLeanDegrees + 0.001)
            throw new Error("Excessive tree lean");
          if (tilt > 0.5) result.leaning++;
        }
        if (/^(birch|stump)/.test(mesh.name)) {
          if (
            !mesh.material.diffuseTexture.isReady() ||
            window.__impivaara.terrain.wetlandAt(x, z) === 3
          )
            throw new Error("Unexpected birch or stump");
        }
        if (mesh.name.startsWith("spruce") || mesh.name.startsWith("pine")) {
          if (
            !mesh.material.useAlphaFromDiffuseTexture ||
            !mesh.material.needAlphaTesting() ||
            mesh.material.needAlphaBlending()
          )
            throw new Error("Conifers must cut out transparent gaps between needles");
          if (window.__impivaara.terrain.wetlandAt(x, z) === 3)
            throw new Error("Tree inside open bog");
          const treeScale = mesh.scaling.y;
          const dense = window.__impivaara.terrain.thickets.contains(x, z);
          if (dense) {
            result.young++;
            const pixel =
              4 *
              (Math.floor(map.resolution - z * scale) * map.resolution +
                Math.floor(x * scale));
            if (
              pixels[pixel] === 182 &&
              pixels[pixel + 1] === 230 &&
              pixels[pixel + 2] === 168
            )
              result.green++;
          }
          const depth =
            (window.__impivaara.terrain.getY(x, z) - mesh.position.y) / treeScale;
          const denseSpruce = dense && mesh.name.startsWith("spruce");
          const expectedDepth = mesh.name.startsWith("pine")
            ? Math.min(5, (5 * (4 - treeScale)) / (4 - 1.15))
            : denseSpruce
              ? 0.55
              : 0;
          if (Math.abs(depth - expectedDepth) > 0.0001)
            throw new Error("Unexpected tree planting depth");
          const top = mesh.sourceMesh.getBoundingInfo().boundingBox.maximum.y;
          const small = (top - depth) * treeScale < top * 4 * forest.smallTreeHeightRatio;
          if (small !== distance <= forest.smallTreeDistance)
            throw new Error("Unexpected tree draw distance");
          const budget = mesh.name.startsWith("pine") ? 242 : 566;
          if (
            denseSpruce
              ? treeScale < 1.05 || treeScale > 1.6
              : dense
                ? treeScale < 0.55 || treeScale > 1
                : treeScale < 1.15 || treeScale > 4
          )
            throw new Error("Unexpected tree scale");
          if (
            mesh.sourceMesh.getTotalIndices() > budget * 3 ||
            mesh.sourceMesh.subMeshes.length !== 1
          )
            throw new Error(
              "Tree exceeds the original triangle budget or uses multiple materials",
            );
        }
        if (mesh.name.startsWith("flag")) {
          const flag = course.flags[Number(mesh.name.slice(4))];
          if (x === flag.x && z === flag.z) result.flags++;
          continue;
        }
        if (mesh.name.startsWith("controlRock")) {
          const i = Number(mesh.name.slice(11));
          const p = course.controls[i],
            flag = course.flags[i];
          const previous = course.controls[i - 1];
          const dx = x - previous.x,
            dz = z - previous.z;
          const projection = ((flag.x - x) * dx + (flag.z - z) * dz) / Math.hypot(dx, dz);
          const expected =
            i === course.controls.length - 1 ? -game.flagOffset : game.flagOffset;
          if (
            Math.abs(projection - expected) < 0.001 &&
            x === p.x &&
            z === p.z &&
            Math.abs(Math.hypot(x - flag.x, z - flag.z) - game.flagOffset) < 0.001
          )
            result.markers++;
        } else {
          const { minimum, maximum } = mesh.getBoundingInfo().boundingBox;
          const radius = Math.hypot(
            Math.max(-minimum.x, maximum.x) * mesh.scaling.x,
            Math.max(-minimum.z, maximum.z) * mesh.scaling.z,
          );
          if (
            [...course.flags, ...course.controls].some(
              (flag) => Math.hypot(flag.x - x, flag.z - z) < game.flagClearance + radius,
            )
          )
            result.overlaps++;
        }
        if (
          mesh.name.startsWith("rock") &&
          (mesh.scaling.x < rocks.minScale || mesh.scaling.x > rocks.maxScale)
        )
          throw new Error("Rock scale outside configured range");
        if (mesh.name.startsWith("pebble")) {
          if (mesh.scaling.x < rocks.pebbleMin || mesh.scaling.x > rocks.pebbleMax)
            throw new Error("Unexpected pebble size");
          result.pebbles++;
        }
        if (mesh.name.startsWith("rock")) {
          if (mesh.scaling.x >= rocks.largeScale) result.large++;
          else result.small++;
        }
        if (mesh.name.toLowerCase().includes("rock")) {
          const px = Math.floor(x * scale),
            py = Math.floor(map.resolution - z * scale);
          const offset = 4 * (py * map.resolution + px);
          if (
            pixels[offset] === 16 &&
            pixels[offset + 1] === 20 &&
            pixels[offset + 2] === 22
          )
            result.rocks++;
        }
      }
      return { ...result, count: course.controls.length };
    }, config);
    expect(layout.birches).toBe(config.forest.birches);
    expect(layout.stumps).toBe(config.forest.stumps);
    expect(layout.leaning).toBeGreaterThan(500);
    expect(layout.knolls).toBe(config.terrain.knolls);
    expect(layout.brown).toBeGreaterThan(layout.knolls * 0.9);
    expect(layout.fraction).toBeGreaterThan(0);
    expect(layout.young).toBe(
      2 *
        (Math.round(config.forest.pines * layout.fraction) +
          3 * Math.round(config.forest.spruces * layout.fraction)),
    );
    expect(layout.green).toBeGreaterThan(layout.young * 0.5);
    expect(layout.pebbles).toBe(config.forest.pebbles);
    expect(layout.large).toBe(
      Math.round(config.forest.rocks * config.rocks.largeFraction),
    );
    expect(layout.small).toBe(config.forest.rocks - layout.large);
    expect(layout.overlaps).toBe(0);
    expect(layout.flags).toBe(layout.count);
    expect(layout.markers).toBe(layout.count - 1);
    expect(layout.rocks).toBe(config.forest.rocks + layout.count - 1);

    // Draw isolated symbols so neighbouring rocks cannot affect the pixel check.
    const island = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1024;
      const ctx = canvas.getContext("2d");
      const ring = (start, end) => [
        { x: start, z: start },
        { x: end, z: start },
        { x: end, z: end },
        { x: start, z: end },
        { x: start, z: start },
      ];
      const terrain = {
        hm: { getXsize: () => 256 },
        outcrops: new Uint8Array(128 * 128),
        wetlands: new Uint8Array(128 * 128),
        thickets: { patches: [] },
        knolls: [],
        cliffs: [],
        contours: [
          { height: 0, path: ring(0, 255) },
          { height: 0, path: ring(80, 160) },
          { height: 0, path: ring(10, 230).reverse() },
          { height: 0, path: ring(105, 135).reverse() },
        ],
      };
      window.__impivaara.map.constructor.draw(ctx, 1024, terrain, { controls: [] });
      return [50, 90, 120, 245].map((x) =>
        Array.from(ctx.getImageData(x, 1024 - x, 1, 1).data).slice(0, 3),
      );
    });
    const blue = [0, 163, 221],
      white = [255, 255, 255];
    expect(island).toEqual([blue, white, blue, white]);

    const symbols = await page.evaluate(({ terrain, map, rocks }) => {
      const paper = window.__impivaara.map;
      const canvas = document.createElement("canvas");
      canvas.width = 384;
      canvas.height = 128;
      const ctx = canvas.getContext("2d");
      const scale = map.resolution / terrain.size;
      const sizes = [
        rocks.pebbleMin,
        rocks.pebbleMax,
        1,
        rocks.largeScale - 0.01,
        rocks.largeScale,
        rocks.maxScale,
      ];
      paper.drawRocks.call(
        { paperTexture: { getContext: () => ctx, update() {} } },
        sizes.map((x, i) => ({
          mesh: {
            scaling: { x },
            position: { x: (32 + i * 64) / scale, z: terrain.size - 64 / scale },
          },
        })),
      );
      return sizes.map((_, i) => {
        const pixels = ctx.getImageData(i * 64, 64, 64, 1).data;
        return pixels.filter((v, j) => j % 4 === 3 && v > 127).length;
      });
    }, config);
    const { small, large } = config.map.rockRadius;
    expect(symbols).toEqual(
      [0, 0, small, small, large, large].map((r) =>
        Math.round((2 * r * 0.75 * config.map.resolution) / config.terrain.size),
      ),
    );
    const pace = page.locator("#race-times strong").last();
    await expect(pace).toHaveText("—");
    const fingerprint = () =>
      page.evaluate(async () => {
        const { terrain, course, instances, seeds } = window.__impivaara;
        const hash = async (data) =>
          Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)));
        const objects = instances.map(({ mesh }) => [
          mesh.name,
          mesh.position.asArray(),
          mesh.scaling.asArray(),
          mesh.rotationQuaternion?.asArray() ?? mesh.rotation.asArray(),
        ]);
        return {
          seeds,
          controls: course.controls,
          flags: course.flags,
          start: course.start,
          heights: await hash(new Float64Array(terrain.hm.h)),
          ground: await hash(new Float64Array(terrain.surface.h)),
          scenery: await hash(
            new TextEncoder().encode(JSON.stringify([terrain.thickets.patches, objects])),
          ),
        };
      });
    const firstWorld = await fingerprint();
    const restingDistance = await page.evaluate(() => window.__impivaara.map.translate.z);
    expect(restingDistance).toBeCloseTo(config.map.restingDistance);
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(() => {
        const { player, map } = window.__impivaara;
        return (
          map.translate.z > 0.6 &&
          Math.abs(player.camera.rotation.z) > 0.001 &&
          Math.abs(map.mesh.rotation.z - player.camera.rotation.y) > 0.001
        );
      });
      await expect(pace).toHaveText(/^\d+:\d\d$/);
    } finally {
      await page.keyboard.up("w");
    }
    await expect(pace).toHaveText("—");
    await page.waitForFunction(() => {
      const { player, map } = window.__impivaara;
      return (
        player.camera.rotation.z === 0 && map.mesh.rotation.z === player.camera.rotation.y
      );
    });
    await page.waitForFunction(
      (rest) => Math.abs(window.__impivaara.map.translate.z - rest) < 0.005,
      restingDistance,
    );
    // Stop while looking down, turn in place and raise the view to the horizon.
    const horizon = await page.evaluate(() => {
      const camera = window.__impivaara.player.camera;
      const original = camera.rotation.clone();
      camera.rotation.set(1.35, original.y, 0.02);
      camera.getViewMatrix();
      camera.rotation.z = 0;
      camera.getViewMatrix();
      camera.rotation.y += Math.PI / 2;
      camera.getViewMatrix();
      camera.rotation.x = 0;
      const view = camera.getViewMatrix().m;
      const vertical = [view[4], view[5]];
      camera.rotation.copyFrom(original);
      camera.getViewMatrix();
      return vertical;
    });
    expect(horizon[0]).toBeCloseTo(0, 4);
    expect(horizon[1]).toBeCloseTo(1, 4);
    // Measure movement relative to the camera heading on the random course.
    for (const [key, forward, right] of [
      ["w", 1, 0],
      ["s", -1, 0],
      ["a", 0, -1],
      ["d", 0, 1],
      ["ArrowUp", 1, 0],
      ["ArrowDown", -1, 0],
      ["ArrowLeft", 0, -1],
      ["ArrowRight", 0, 1],
    ]) {
      await test.step("Move with " + key, async () => {
        const origin = await page.evaluate(() => {
          const { position, rotation } = window.__impivaara.player.camera;
          return { x: position.x, z: position.z, yaw: rotation.y };
        });
        await page.keyboard.down(key);
        try {
          await page.waitForFunction(
            ({ origin, forward, right }) => {
              const { x, z } = window.__impivaara.player.camera.position;
              const sin = Math.sin(origin.yaw),
                cos = Math.cos(origin.yaw);
              return (
                (x - origin.x) * (forward * sin + right * cos) +
                  (z - origin.z) * (forward * cos - right * sin) >
                0.1
              );
            },
            { origin, forward, right },
            { timeout: 3000 },
          );
        } finally {
          await page.keyboard.up(key);
        }
      });
    }

    await test.step("Hold to run and drag to turn on a touchscreen", async () => {
      const session = await page.context().newCDPSession(page);
      const origin = await page.evaluate(() => {
        const { position, rotation } = window.__impivaara.player.camera;
        return { x: position.x, z: position.z, yaw: rotation.y };
      });
      try {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x: 400, y: 260 }],
        });
        await page.waitForFunction(() => window.__impivaara.player.input.effort > 0);
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: 510, y: 260 }],
        });
        await page.waitForFunction(
          (p) => {
            const { position, rotation } = window.__impivaara.player.camera;
            return (
              Math.abs(rotation.y - p.yaw) > 0.01 &&
              Math.hypot(position.x - p.x, position.z - p.z) > 0.4
            );
          },
          origin,
          { timeout: 5000 },
        );
      } finally {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await session.detach();
      }
      await page.waitForFunction(() => window.__impivaara.player.input.effort === 0);
    });
    const punch = page.locator("#race-times output");
    await expect(page.locator("#race-times")).toContainText("K–1");
    await expect(punch).toBeHidden();
    const times = page.locator("#race-times strong");
    await expect(page.locator("#race-times span").nth(2)).toHaveText("SYKE");
    await expect(times.nth(2)).toHaveText(/^\d{2,3}$/);
    const visit = async (index) =>
      page.evaluate((i) => {
        const game = window.__impivaara;
        const { x, z } = game.course.flags[i];
        const camera = game.player.camera;
        camera.cameraDirection.setAll(0);
        Object.assign(game.player.ground, { x, z });
        camera.position.x = x;
        camera.position.z = z;
      }, index);
    const finish = await page.evaluate(
      () => window.__impivaara.course.controls.length - 1,
    );
    for (let i = 1; i <= finish; i++) {
      await visit(i);
      if (config.map.showPlayer) {
        await page.waitForFunction(
          ({ size, speed }) => {
            const { player, map } = window.__impivaara;
            const { x, z } = player.camera.position;
            const marker = map.marker;
            return (
              player.camera.speed === speed &&
              marker?.isVisible &&
              marker.parent === map.mesh &&
              Math.abs((marker.position.x / map.paperSize + 0.5) * size - x) < 0.001 &&
              Math.abs((marker.position.y / map.paperSize + 0.5) * size - z) < 0.001
            );
          },
          { size: config.terrain.size, speed: config.player.speed },
          { timeout: 3000 },
        );
      }
      await expect
        .poll(() => page.evaluate(() => window.__impivaara.race.splits.length))
        .toBe(i);
      if (i < finish) {
        await expect(punch).toHaveText("✓ Rasti " + i + " leimattu");
        await expect(punch).toBeVisible();
        const centered = await punch.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return (
            Math.abs(rect.left + rect.width / 2 - innerWidth / 2) < 1 &&
            Math.abs(rect.top + rect.height / 2 - innerHeight / 2) < 1
          );
        });
        expect(centered).toBe(true);
        if (i === 1) await expect(punch).toBeHidden();
      } else await expect(punch).toBeHidden();
      expect(
        await times
          .nth(2)
          .evaluate(
            (el) =>
              Number(el.textContent) === Math.round(window.__impivaara.player.heart.bpm),
          ),
      ).toBe(true);
      if (i < finish) await expect(times.nth(1)).toHaveText(/^00:0[0-9]\.\d{2}$/);
    }
    await expect(times.nth(1)).toHaveText("—");
    await expect(page.locator("#race-times")).toContainText("Maalissa");
    const results = page.locator("#results");
    await expect(results).toBeVisible();
    await expect(page.locator("#course-link")).toBeVisible();
    const practiceLink = await page.locator("#course-link").getAttribute("href");
    expect(new URL(practiceLink).searchParams.get("mapSeed")).toBe(
      firstWorld.seeds.mapSeed,
    );
    expect(new URL(practiceLink).searchParams.get("courseSeed")).toBe(
      firstWorld.seeds.courseSeed,
    );
    expect(await fullscreen()).toBe(true);
    await expect(results.locator("tbody tr")).toHaveCount(finish);
    await expect(results.locator("tbody th").first()).toHaveText("K–1");
    await expect(results.locator("tbody th").last()).toHaveText(finish - 1 + "–M");
    await expect(results.locator("tfoot td").first()).toHaveText(
      await page.evaluate(() =>
        new Date(window.__impivaara.race.elapsed).toISOString().slice(14, 22),
      ),
    );
    await expect(results.locator("thead th").nth(1)).toHaveText("Rastivälin aika");
    await expect(results.locator("thead th").nth(2)).toHaveText("Väliaika");
    await expect(results.locator("tbody tr").last().locator("td").nth(1)).toHaveText(
      await results.locator("tfoot td").first().innerText(),
    );
    await expect(results.locator("tfoot td").nth(2)).toHaveText(/^\d+:\d{2}$/);
    const elapsedSort = results.locator("thead th").nth(2);
    await elapsedSort.click();
    await expect(elapsedSort).toHaveAttribute("aria-sort", "ascending");
    await elapsedSort.click();
    await expect(elapsedSort).toHaveAttribute("aria-sort", "descending");
    await expect(results.locator("tbody th").first()).toHaveText(finish - 1 + "–M");
    await expect(results.locator("tfoot th")).toHaveText("Yhteensä");
    await results.locator("form button").click();
    await expect(results).toBeHidden();
    const routeMap = page.locator("#route-map");
    const checkRoute = async (label) => {
      await expect(routeMap).toBeVisible();
      expect(
        await routeMap.evaluate(
          (dialog) =>
            dialog.scrollHeight <= dialog.clientHeight &&
            dialog.scrollWidth <= dialog.clientWidth,
        ),
      ).toBe(true);
      expect(await fullscreen()).toBe(true);
      await expect(routeMap.locator("strong")).toHaveText(label);
      expect(
        await routeMap.locator("canvas").evaluate((canvas) => {
          const { race, course, terrain } = window.__impivaara;
          const scale = canvas.width / terrain.hm.getXsize();
          const last = race.route.at(-1);
          const pixel = canvas
            .getContext("2d")
            .getImageData(last.x * scale, canvas.height - last.z * scale, 1, 1).data;
          return (
            race.route[0].x === course.start.x &&
            race.route[0].z === course.start.z &&
            pixel[0] === 8 &&
            pixel[1] === 40 &&
            pixel[2] === 56
          );
        }),
      ).toBe(true);
      await routeMap.getByRole("button").click();
      await expect(page.locator("#start")).toBeVisible();
      expect(await fullscreen()).toBe(false);
    };
    await checkRoute("Maali");
    // Verify that detours do not change the denominator for either legs or totals.
    await page.evaluate(async () => {
      const { showResults } = await import("/src/ui/Results.js");
      showResults(
        {
          elapsed: 300000,
          splits: [
            { control: 1, legTime: 120000, elapsed: 120000, distance: 500, line: 400 },
            { control: 2, legTime: 180000, elapsed: 300000, distance: 650, line: 600 },
          ],
        },
        () => {},
      );
    });
    await expect(results.locator("#race-summary dd")).toHaveText([
      "05:00.00",
      "4:21 min/km",
      "5:00 min/km",
      "1150 m",
      "1000 m",
      "150 m",
    ]);
    await expect(results.locator("td:nth-of-type(3)")).toHaveText([
      "5:00",
      "5:00",
      "5:00",
    ]);
    await results.locator("form button").click();
    await expect(page.locator("#start")).toBeEnabled();
    await expect(page.locator("#renderCanvas")).toBeHidden();
    await page.goto(practiceLink);
    await expect(page.locator("#linked-course")).toContainText(firstWorld.seeds.mapSeed);
    await page.locator("#start").click();
    await expect(page.locator("#renderCanvas")).toBeVisible({ timeout: 15000 });
    await expect(page.locator("#race-times")).toHaveCount(1);
    const retire = page.getByRole("button", { name: "Keskeytä" });
    await expect(retire).toBeVisible({ timeout: 20000 });
    await expect(fast).toHaveAttribute("aria-pressed", "true");
    expect(await fingerprint()).toEqual(firstWorld);
    await visit(1);
    await expect(page.locator("#race-times output")).toBeVisible();
    await page.evaluate(() => {
      const { player } = window.__impivaara;
      player.camera.position.x += 10;
      player.ground.x += 10;
    });
    await page.waitForFunction(() => window.__impivaara.race.distance >= 9.9);
    await retire.click();
    await expect(results).toContainText("Keskeytetty");
    await expect(results.locator("tbody th")).toHaveText(["K–1", "1–keskeytys"]);
    await expect(results.locator("tbody tr").last().locator("td").nth(3)).toHaveText(
      "10",
    );
    await expect(results.locator("#race-summary dd").last()).toHaveText("10 m");
    await results.locator("form button").click();
    await checkRoute("Keskeytyskohta");
    for (const asset of ["/mesh/lippu2.babylon", "/10922-normal.jpg"]) {
      expect(loaded.has(asset), "Missing asset: " + asset).toBe(true);
    }
  } finally {
    expect.soft(errors, "Browser and resource errors").toEqual([]);
  }
});

test("Missing flag model reports a loading error instead of starting", async ({
  page,
}) => {
  // A denied fullscreen request must still allow the game to load.
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.reject(new Error("Denied"));
  });
  await page.route("**/mesh/lippu2.babylon", (route) =>
    route.fulfill({ status: 404, body: "Missing model" }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "HARJOITUS" }).click();
  await page.waitForFunction(() => window.__impivaara?.race.state === "error", null, {
    timeout: 35000,
  });
  await expect
    .poll(() =>
      page.evaluate(() => window.__impivaara.ui.loadingDisplay.getControl().text),
    )
    .toContain("lippu2.babylon");
});

test("Menu waits for the player and offers instructions", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#renderCanvas")).toBeHidden();
  await expect(page.getByRole("button", { name: "HARJOITUS" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "TULOKSET" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /KIRJAUDU/ })).toBeDisabled();
  await expect(page.locator("h1")).toHaveCSS("user-select", "none");
  await expect(page.locator("h1")).toHaveCSS("cursor", "default");
  await page.getByRole("button", { name: "OHJEET" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await page.evaluate(() => window.__impivaara)).toBeUndefined();
});
