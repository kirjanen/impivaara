import { test, expect } from "@playwright/test";
import { build, preview } from "vite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("Production game starts under the Caddy content security policy", async ({
  page,
}) => {
  test.setTimeout(90000);
  const config = readFileSync(new URL("../deploy/Caddyfile", import.meta.url), "utf8");
  const policy = config.match(/Content-Security-Policy "([^"]+)"/)?.[1];
  expect(policy).toContain("script-src 'self'");
  const outDir = mkdtempSync(join(tmpdir(), "impivaara-preview-"));
  let server;
  try {
    await build({
      logLevel: "error",
      build: { outDir, emptyOutDir: false },
      define: { "import.meta.env.VITE_API_ENABLED": "false" },
    });
    server = await preview({
      build: { outDir },
      preview: {
        host: "127.0.0.1",
        port: 5196,
        headers: {
          "Content-Security-Policy": policy,
          "X-Content-Type-Options": "nosniff",
        },
      },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      window.violations = [];
      document.addEventListener("securitypolicyviolation", (event) =>
        window.violations.push(event.violatedDirective),
      );
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.getByRole("button", { name: "HARJOITUS" }).click();
    await expect(page.locator("#menu")).toHaveCount(0, { timeout: 35000 });
    await expect(page.locator("#renderCanvas")).toBeVisible();
    expect(await page.evaluate(() => window.violations)).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
    await server?.close();
    rmSync(outDir, { recursive: true, force: true });
  }
});
