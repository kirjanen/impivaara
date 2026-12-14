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
  await expect(page.locator("#renderCanvas")).toBeVisible();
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
      () => window.__impivaara.ui.clockDisplay.getControl().text,
    );
    expect(clock).toMatch(/^\d{2}:\d{2}\.\d{2}$/);
    await page.waitForFunction(
      (first) => {
        const game = window.__impivaara;
        return (
          game.ui.clockDisplay.getControl().text > first &&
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
  await page.waitForFunction(() => window.__impivaara?.race.state === "error", null, {
    timeout: 35000,
  });
  await expect
    .poll(() =>
      page.evaluate(() => window.__impivaara.ui.loadingDisplay.getControl().text),
    )
    .toContain("lippu2.babylon");
});
