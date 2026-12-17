import { test, expect } from "@playwright/test";
import { createServer } from "vite";
import { createApp } from "../server/src/app.js";

test("Player can register, reload, sign out and log in from the menu", async ({
  page,
}) => {
  const app = createApp({ filename: ":memory:", secureCookies: false });
  let web;
  try {
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    web = await createServer({
      cacheDir: "node_modules/.vite-account",
      define: { "import.meta.env.VITE_API_ENABLED": JSON.stringify("true") },
      server: { host: "127.0.0.1", port: 5190, proxy: { "/api": address } },
    });
    await web.listen();
    await page.goto(web.resolvedUrls.local[0]);
    const account = page.locator("#account");
    const dialog = page.locator("#auth");
    const submit = page.locator("#auth-submit");
    const name = page.getByLabel("Nimimerkki");
    const password = page.getByLabel("Salasana", { exact: true });
    const phrase = "a long test phrase 2026";
    await account.click();
    await page.getByRole("button", { name: "Luo tunnus" }).click();
    await name.fill("Kuusi_ä7");
    await password.fill(phrase);
    await submit.click();
    await expect(dialog).toBeHidden();
    await expect(account).toContainText("Kuusi_ä7");
    await page.reload();
    await expect(account).toContainText("KIRJAUDU ULOS");
    await account.click();
    await expect(account).toHaveText("KIRJAUDU");
    await account.click();
    await name.fill("kuusi_ä7");
    await password.fill("wrong");
    await submit.click();
    await expect(page.getByRole("alert")).toContainText("väärin");
    await password.fill(phrase);
    await submit.click();
    await expect(account).toContainText("Kuusi_ä7");
    await expect(dialog).toBeHidden();
    await expect(page.locator("#start")).toBeEnabled();
  } finally {
    await web?.close();
    await app.close();
  }
});
