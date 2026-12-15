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
start.addEventListener("click", async () => {
  if (start.disabled) return;
  start.disabled = true;
  element("status").textContent = "Luodaan maastoa…";
  try {
    const { default: Game } = await import("./Game.js");
    canvas.hidden = false;
    const app = new Game();
    app.start();
    if (import.meta.env.DEV && import.meta.env.MODE === "smoke")
      Object.assign(window, { __impivaara: app });
    window.removeEventListener("resize", redraw);
    menu.remove();
    canvas.focus();
    window.addEventListener("resize", () => app.engine.resize());
  } catch (error) {
    canvas.hidden = true;
    start.disabled = false;
    element("status").textContent =
      "Peli ei käynnistynyt. Tarkista WebGL-tuki ja yritä uudelleen.";
    console.error(error);
  }
});
redraw();
