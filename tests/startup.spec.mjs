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
  await page.getByRole("button", { name: "ALOITA" }).click();
  await expect(page.locator("#renderCanvas")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#menu")).toHaveCount(0);
  try {
    await page.waitForFunction(
      () => {
        const game = window.__impivaara;
        return (
          game?.race.state === "countdown" &&
          game.ui.loadingDisplay.getControl().text === "Ready..."
        );
      },
      null,
      { timeout: 35000 },
    );
    await page.waitForFunction(
      () => {
        const game = window.__impivaara;
        return (
          game.race.state === "running" &&
          game.ui.loadingDisplay.getControl().text === "GO!"
        );
      },
      null,
      { timeout: 10000 },
    );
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
        terrain: game.ribbon.getTotalVertices() > 0,
        map: game.map.mesh.material.diffuseTexture.isReady(),
        course: game.course.controls.length > 1,
        models:
          game.instances.length ===
          forest.pines + forest.spruces + forest.rocks + game.course.controls.length,
      };
    }, config.forest);
    expect(state).toEqual({
      webgl: true,
      terrain: true,
      map: true,
      course: true,
      models: true,
    });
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

    const times = page.locator("#race-times strong");
    await expect(times.nth(2)).toHaveText("—");
    const visit = async (index) =>
      page.evaluate((i) => {
        const game = window.__impivaara;
        const { x, z } = game.course.controls[i];
        const camera = game.player.camera;
        camera.cameraDirection.setAll(0);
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
      const leg = await page.evaluate(() => window.__impivaara.race.previous.legTime);
      const date = new Date(leg).toISOString().slice(14, 22);
      await expect(times.nth(2)).toHaveText(date);
      if (i < finish) await expect(times.nth(1)).toHaveText(/^00:0[0-9]\.\d{2}$/);
    }
    await expect(times.nth(1)).toHaveText("—");
    await expect(page.locator("#race-times")).toContainText("Maalissa");
    for (const asset of [
      "/mesh/meshs.babylon",
      "/mesh/lippu2.babylon",
      "/nurmi5.jpg",
      "/nurmi7.jpg",
      "/10922-normal.jpg",
    ]) {
      expect(loaded.has(asset), "Missing asset: " + asset).toBe(true);
    }
  } finally {
    expect.soft(errors, "Browser and resource errors").toEqual([]);
  }
});

test("Missing flag model reports a loading error instead of starting", async ({
  page,
}) => {
  await page.route("**/mesh/lippu2.babylon", (route) =>
    route.fulfill({ status: 404, body: "Missing model" }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "ALOITA" }).click();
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
  await expect(page.getByRole("button", { name: "ALOITA" })).toBeEnabled();
  for (const name of ["TULOKSET", "KIRJAUDU"])
    await expect(page.getByRole("button", { name: new RegExp(name) })).toBeDisabled();
  await page.getByRole("button", { name: "OHJEET" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await page.evaluate(() => window.__impivaara)).toBeUndefined();
});
