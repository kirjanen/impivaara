import { courseLink, courseSeeds } from "./seeds.js";
import { setupAccount } from "./ui/Account.js";
import { drawLandscape } from "./ui/landscape.js";

/** @param {string} id */
function element(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing #" + id);
  return el;
}
const menu = element("menu");
const refreshAccount = setupAccount();
const params = new URLSearchParams(location.search);
if (["mapSeed", "courseSeed", "generatorVersion"].some((key) => params.has(key))) {
  const info = element("linked-course");
  const map = params.get("mapSeed") ?? "satunnainen";
  const course = params.get("courseSeed") ?? "satunnainen";
  info.querySelector("span")?.replaceChildren("Kartta " + map + " · Rata " + course);
  const reset = info.querySelector("a");
  if (reset) reset.href = location.pathname;
  info.hidden = false;
}
const canvas = element("renderCanvas");
const start = /** @type {HTMLButtonElement} */ (element("start"));
const help = /** @type {HTMLDialogElement} */ (element("title").closest("dialog"));
element("help").addEventListener("click", () => help.showModal());
const background = /** @type {HTMLCanvasElement} */ (element("landscape"));
const redraw = () => drawLandscape(background);
window.addEventListener("resize", redraw);
async function exitGameFullscreen() {
  if (document.fullscreenElement === document.documentElement) {
    await document.exitFullscreen().catch(() => {});
  }
}

start.addEventListener("click", async () => {
  if (start.disabled) return;
  const url = new URL(location.href);
  let seeds;
  try {
    seeds = courseSeeds(url.searchParams);
  } catch (error) {
    element("status").textContent = String(
      error instanceof Error ? error.message : error,
    );
    return;
  }
  const link = /** @type {HTMLAnchorElement} */ (element("course-link"));
  link.href = courseLink(url, seeds);
  link.textContent =
    "Avaa sama rata · Kartta " + seeds.mapSeed + " · Rata " + seeds.courseSeed;
  start.disabled = true;
  element("status").textContent = "Luodaan maastoa…";
  try {
    // Request during the click, before the dynamic import consumes user activation.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
    const { default: Game } = await import("./Game.js");
    canvas.hidden = false;
    const app = new Game(seeds);
    const resizeGame = () => app.engine.resize();
    app.start(async () => {
      window.removeEventListener("resize", resizeGame);
      app.engine.dispose();
      canvas.hidden = true;
      await exitGameFullscreen();
      canvas.before(menu);
      void refreshAccount();
      start.disabled = false;
      element("status").textContent = "";
      window.addEventListener("resize", redraw);
      redraw();
      start.focus();
    });
    if (import.meta.env.DEV && import.meta.env.MODE === "smoke")
      Object.assign(window, { __impivaara: app });
    window.removeEventListener("resize", redraw);
    menu.remove();
    canvas.focus();
    window.addEventListener("resize", resizeGame);
  } catch (error) {
    await exitGameFullscreen();
    canvas.hidden = true;
    start.disabled = false;
    element("status").textContent =
      "Peli ei käynnistynyt. Tarkista WebGL-tuki ja yritä uudelleen.";
    console.error(error);
  }
});
redraw();
