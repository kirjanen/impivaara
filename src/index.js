import { drawLandscape } from "./ui/landscape.js";

/** @param {string} id */
function element(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing #" + id);
  return el;
}
const menu = element("menu");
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
  start.disabled = true;
  element("status").textContent = "Luodaan maastoa…";
  try {
    // Request during the click, before the dynamic import consumes user activation.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
    const { default: Game } = await import("./Game.js");
    canvas.hidden = false;
    const app = new Game();
    const resizeGame = () => app.engine.resize();
    app.start(async () => {
      window.removeEventListener("resize", resizeGame);
      app.engine.dispose();
      canvas.hidden = true;
      await exitGameFullscreen();
      canvas.before(menu);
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
