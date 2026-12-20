import { test, expect } from "@playwright/test";
import { createServer } from "vite";
import { createApp } from "../server/src/app.js";

test("Player can register, reload, sign out and log in from the menu", async ({
  page,
}) => {
  const app = createApp({ filename: ":memory:", production: true, secureCookies: false });
  let web;
  try {
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    web = await createServer({
      mode: "smoke",
      cacheDir: "node_modules/.vite-account",
      define: {
        "import.meta.env.VITE_API_ENABLED": JSON.stringify("true"),
        "import.meta.env.VITE_API_BASE": JSON.stringify("/impivaara/api"),
      },
      server: {
        host: "127.0.0.1",
        port: 5190,
        proxy: {
          "/impivaara/api/": {
            target: address,
            rewrite: (path) => path.slice("/impivaara".length),
          },
        },
      },
    });
    await web.listen();
    await page.goto(web.resolvedUrls.local[0]);
    const courses = page.locator("#courses");
    await expect(courses).toBeVisible();
    await expect(courses).toBeDisabled();
    await expect(courses.locator("small")).toHaveText("Kirjaudu ensin");
    const account = page.locator("#account");
    const dialog = page.locator("#auth");
    const submit = page.locator("#auth-submit");
    const name = page.getByLabel("Nimimerkki");
    const password = page.getByLabel("Salasana", { exact: true });
    const phrase = "a long test phrase 2026";
    await account.click();
    await page.getByRole("button", { name: "Luo tunnus" }).click();
    await name.fill("Kuusi_ä7");
    await dialog
      .getByRole("button", { name: "Tietosuoja ja evästeet", exact: true })
      .click();
    await expect(page.locator("#privacy")).toContainText("impivaara_session");
    await page.locator("#privacy").getByText("Sulje").click();
    await expect(page.locator("#privacy")).toHaveCount(0);
    await dialog.getByText("Käyttöehdot", { exact: true }).click();
    await page.locator("#terms").getByText("Sulje").click();
    await page.getByLabel("Hyväksyn käyttöehdot").check();
    await expect(name).toHaveValue("Kuusi_ä7");
    await password.fill(phrase);
    await submit.click();
    const saved = page.getByText("Olen tallentanut koodin");
    const recoveryCode = await page.getByLabel("Uusi palautuskoodi").inputValue();
    await saved.click();
    await expect(dialog).toBeHidden();
    await expect(account).toContainText("Kuusi_ä7");
    await expect(courses).toBeEnabled();
    await expect(courses.locator("small")).toBeHidden();
    await page.reload();
    await expect(account).toContainText("KIRJAUDU ULOS");
    await account.click();
    await expect(account).toHaveText("KIRJAUDU");
    await expect(courses).toBeDisabled();
    await expect(courses.locator("small")).toBeVisible();
    await account.click();
    await page.getByText("Unohditko salasanan?").click();
    await name.fill("Kuusi_ä7");
    await page.getByLabel("Palautuskoodi", { exact: true }).fill(recoveryCode);
    const newPhrase = "new secret test phrase";
    const fillNew = async (value) => {
      await page.getByLabel("Uusi salasana (15").fill(value);
      await page.getByLabel("Toista uusi salasana").fill(value);
    };
    await fillNew(newPhrase);
    await page.locator("#password-tools form button").click();
    await saved.click();
    await name.fill("kuusi_ä7");
    await password.fill("wrong");
    await submit.click();
    await expect(page.getByRole("alert")).toContainText("väärin");
    await password.fill(newPhrase);
    await submit.click();
    await expect(account).toContainText("Kuusi_ä7");
    await expect(dialog).toBeHidden();
    await expect(page.locator("#start")).toBeEnabled();
    await page.locator("#courses").click();
    const rows = page.locator(".day-row");
    await expect(rows).toHaveCount(7);
    await expect(page.locator(".day-row button:first-child:enabled")).toHaveCount(5);
    await expect(rows.first().locator("button").first()).toBeDisabled();
    await expect(rows.last().locator("button").first()).toBeDisabled();
    await expect(rows.last().locator("button")).toHaveCount(1);
    await rows.first().locator("button").last().click();
    await expect(page.locator("#standings")).toContainText("Ei vielä tuloksia");
    await page.locator("#compare-legs").click();
    await expect(page.locator("#leg-status")).toContainText("ei ole tallennettu");
    await expect(page.locator("#finishers")).toBeHidden();
    await page.locator("#standings form button").click();
    const today = rows.nth(5);
    await today.locator("button").last().click();
    await expect(page.locator("#finishers")).toContainText("Reitit avautuvat");
    await page.locator("#standings form button").click();
    await today.locator("button").first().click();
    await page.locator("#course-start").click();
    await expect(page.locator("#retire")).toBeVisible({ timeout: 35000 });
    const finishResponse = page.waitForResponse((r) => r.url().endsWith("/finish"));
    // Advance a test runner along all legs in short steps without waiting for a full race.
    await page.evaluate(() => {
      const { race, course } = window.__impivaara;
      let now = performance.now();
      for (const flag of course.flags.slice(1)) {
        const start = { ...race.lastPosition };
        const steps = Math.ceil(Math.hypot(flag.x - start.x, flag.z - start.z) / 5);
        for (let i = 1; i <= steps; i++) {
          now += 1000;
          race.track(
            {
              x: start.x + ((flag.x - start.x) * i) / steps,
              z: start.z + ((flag.z - start.z) * i) / steps,
            },
            now,
          );
        }
      }
    });
    expect((await finishResponse).status()).toBe(200);
    await expect(page.locator("#attempt-info")).toContainText("Kilpailu");
    await expect(page.locator("#course-link")).toBeHidden();
    await page.locator("#results form button").click();
    await page.locator("#route-map button").click();
    await page.locator("#courses").click();
    await expect(today.locator("button").first()).toBeDisabled();
    await expect(today).toContainText("Maalissa");
    await today.locator("button").last().click();
    await expect(page.locator("#results-tab")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#legs")).toBeHidden();
    await expect(page.locator("#finishers tbody")).toContainText("Kuusi_ä7");
    await page.locator("#standings tbody button").click();
    await expect(page.locator("#saved-route canvas")).toBeVisible({ timeout: 10000 });
    expect(
      await page.locator("#saved-route canvas").evaluate((canvas) => {
        const pixels = canvas.getContext("2d").getImageData(0, 0, 2048, 2048).data;
        return pixels.some(
          (n, i) =>
            i % 4 === 0 && n === 213 && pixels[i + 1] === 26 && pixels[i + 2] === 53,
        );
      }),
    ).toBe(true);
    await page.locator("#saved-route button").click();
    await page.locator("#compare-legs").click();
    await expect(page.locator("#legs tbody th")).toHaveText([
      "K–1",
      "1–2",
      "2–3",
      "3–4",
      "4–M",
    ]);
    await expect(page.locator("#legs .fastest")).toHaveCount(5);
    await page.locator("#compare-legs").press("ArrowLeft");
    await expect(page.locator("#results-tab")).toBeFocused();
    await expect(page.locator("#finishers")).toBeVisible();
    const star = page.locator("#standings tbody span");
    await expect(star).toHaveText("⭐");
    await expect(star).toHaveAttribute("title", "Ensimmäisenä maaliin");
    await page.locator("#standings form button").click();
    await page.locator("#course-picker form button").click();
    await page.locator("#achievements").click();
    await expect(page.locator("#awards .me td")).toHaveCount(6);
    await expect(page.locator("#awards .me td").last()).toHaveText("1");
    await expect(page.locator("#awards .me td").nth(4)).toHaveText("1");
    await page.locator("#awards form button").click();
    await account.click();
    await expect(account).toHaveText("KIRJAUDU");
    await account.click();
    await page.getByRole("button", { name: "Luo tunnus" }).click();
    await name.fill("Koivu_2");
    await password.fill(phrase);
    await page.getByLabel("Hyväksyn käyttöehdot").check();
    await submit.click();
    await saved.click();
    await courses.click();
    await today.locator("button").last().click();
    await expect(page.locator("#finishers tbody")).toContainText("Kuusi_ä7");
    await expect(page.locator("#finishers")).toContainText("Reitit avautuvat");
    await expect(page.locator("#finishers tbody button")).toHaveCount(0);
    await page.locator("#standings form button").click();
    await page.locator("#course-picker form button").click();
    await page.locator("#main-menu .privacy-link").click();
    await page.getByText("Luo uusi palautuskoodi", { exact: true }).click();
    await page.getByLabel("Nykyinen salasana").fill(phrase);
    await page.locator("#password-tools form button").click();
    await saved.click();
    await page.getByText("Vaihda salasana", { exact: true }).click();
    await page.getByLabel("Nykyinen salasana").fill(phrase);
    await fillNew(newPhrase);
    await page.locator("#password-tools form button").click();
    await saved.click();
    await expect(account).toHaveText("KIRJAUDU");
    await account.click();
    await name.fill("Koivu_2");
    await password.fill(newPhrase);
    await submit.click();
    await expect(account).toContainText("Koivu_2");
    await page.locator("#main-menu .privacy-link").click();
    await page.getByText("Lataa omat tiedot", { exact: true }).click();
    await page.getByLabel("Nykyinen salasana").fill(newPhrase);
    const download = page.waitForEvent("download");
    await page.getByText("Lataa JSON", { exact: true }).click();
    expect((await download).suggestedFilename()).toBe("impivaara.json");
    await page.getByText("Poista tunnus", { exact: true }).click();
    await page.getByLabel("Nykyinen salasana").fill(newPhrase);
    await page.getByText("Poista tunnus pysyvästi", { exact: true }).click();
    await expect(account).toHaveText("KIRJAUDU");
    await page.reload();
    await expect(account).toHaveText("KIRJAUDU");
  } finally {
    await web?.close();
    await app.close();
  }
});
