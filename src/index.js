import { setupCourses, beginAttempt, endAttempt, CourseError } from "./ui/Courses.js";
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

start.addEventListener("click", () => launch());
setupCourses(launch);

/** @param {import("./ui/Courses.js").CourseEntry} [course] */
async function launch(course) {
  if (start.disabled) return;
  start.disabled = true;
  const status = element("status");
  status.textContent = course ? "Avataan rataa…" : "Luodaan maastoa…";
  const link = /** @type {HTMLAnchorElement} */ (element("course-link"));
  const info = element("attempt-info");
  link.hidden = !!course;
  link.removeAttribute("href");
  link.textContent = "";
  info.hidden = !course;
  info.textContent = "";
  /** @type {import("./ui/Courses.js").Attempt | undefined} */
  let attempt;
  /** @type {import("./orienteering/Race.js").Race | undefined} */
  let activeRace;
  const retire = () => closeAttempt(false, activeRace);
  /** @param {boolean} finished @param {import("./orienteering/Race.js").Race} [race] @param {number[][]} [rocks] */
  function closeAttempt(finished, race, rocks) {
    window.removeEventListener("pagehide", retire);
    if (!attempt) return;
    const current = attempt;
    attempt = undefined;
    const label =
      current.name + " · " + (current.mode === "competition" ? "Kilpailu" : "Harjoitus");
    info.textContent = label;
    void endAttempt(current, finished, race, rocks).catch(() => {
      if (info.textContent === label)
        info.textContent = label + " · Lopetuksen vahvistus epäonnistui.";
    });
  }
  try {
    const url = new URL(location.href);
    const practice = course ? null : courseSeeds(url.searchParams);
    // Request during the click, before the dynamic import consumes user activation.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
    const { default: Game } = await import("./Game.js");
    if (course) {
      attempt = await beginAttempt(course);
      window.addEventListener("pagehide", retire);
    } else if (practice) {
      link.href = courseLink(url, practice);
      link.textContent =
        "Avaa sama rata · Kartta " + practice.mapSeed + " · Rata " + practice.courseSeed;
    }
    const seeds = attempt ?? practice;
    if (!seeds) throw new Error("Missing seeds");
    canvas.hidden = false;
    const app = new Game(seeds);
    activeRace = app.race;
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
    }, closeAttempt);
    if (import.meta.env.DEV && import.meta.env.MODE === "smoke")
      Object.assign(window, { __impivaara: app });
    window.removeEventListener("resize", redraw);
    menu.remove();
    canvas.focus();
    window.addEventListener("resize", resizeGame);
  } catch (error) {
    closeAttempt(false);
    await exitGameFullscreen();
    canvas.hidden = true;
    start.disabled = false;
    status.textContent =
      error instanceof CourseError || error instanceof RangeError
        ? error.message
        : "Peli ei käynnistynyt. Tarkista WebGL-tuki ja yritä uudelleen.";
    console.error(error);
  }
}
redraw();
