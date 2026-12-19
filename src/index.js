import { createElement } from "react";
import { createRoot } from "react-dom/client";
import App from "./ui/App.jsx";
import { beginAttempt, endAttempt, CourseError } from "./ui/Courses.js";
import { courseLink, courseSeeds } from "./seeds.js";

import { drawLandscape } from "./ui/landscape.js";

/** @param {string} id */
function element(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing #" + id);
  return el;
}
const menu = element("menu");
const canvas = element("renderCanvas");
const help = /** @type {HTMLDialogElement} */ (element("title").closest("dialog"));
const background = /** @type {HTMLCanvasElement} */ (element("landscape"));
const redraw = () => drawLandscape(background);
window.addEventListener("resize", redraw);
async function exitGameFullscreen() {
  if (document.fullscreenElement === document.documentElement) {
    await document.exitFullscreen().catch(() => {});
  }
}

const root = createRoot(element("main-menu"));
let state = { busy: false, status: "" };
/** @param {typeof state} changes */
function updateMenu(changes) {
  state = changes;
  root.render(createElement(App, { ...state, launch, onHelp: () => help.showModal() }));
}
updateMenu(state);

/** @param {import("./ui/Courses.js").CourseEntry} [course] */
async function launch(course) {
  if (state.busy) return;
  updateMenu({ busy: true, status: course ? "Avataan rataa…" : "Luodaan maastoa…" });
  /** @type {import("./ui/Summary.jsx").RunInfo|undefined} */
  let practiceInfo;
  /** @type {import("./ui/Courses.js").Attempt | undefined} */
  let attempt;
  /** @type {import("./orienteering/Race.js").Race | undefined} */
  let activeRace;
  const retire = () => closeAttempt(false, activeRace);
  /** @param {boolean} finished @param {import("./orienteering/Race.js").Race} [race] @param {number[][]} [rocks] */
  function closeAttempt(finished, race, rocks) {
    window.removeEventListener("pagehide", retire);
    if (!attempt) return practiceInfo;
    const current = attempt;
    attempt = undefined;
    const label =
      current.name + " · " + (current.mode === "competition" ? "Kilpailu" : "Harjoitus");
    return {
      label,
      save: endAttempt(current, finished, race, rocks).then(
        () => true,
        () => false,
      ),
    };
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
      practiceInfo = {
        href: courseLink(url, practice),
        label:
          "Avaa sama rata · Kartta " +
          practice.mapSeed +
          " · Rata " +
          practice.courseSeed,
      };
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
      updateMenu({ busy: false, status: "" });

      window.addEventListener("resize", redraw);
      redraw();
      requestAnimationFrame(() => menu.querySelector("button")?.focus());
    }, closeAttempt);
    if (import.meta.env.DEV && import.meta.env.MODE === "smoke")
      Object.assign(window, { __impivaara: app });
    window.removeEventListener("resize", redraw);
    root.render(null);
    menu.remove();
    canvas.focus();
    window.addEventListener("resize", resizeGame);
  } catch (error) {
    closeAttempt(false);
    await exitGameFullscreen();
    canvas.hidden = true;
    updateMenu({
      busy: false,
      status:
        error instanceof CourseError || error instanceof RangeError
          ? error.message
          : "Peli ei käynnistynyt. Tarkista WebGL-tuki ja yritä uudelleen.",
    });
    console.error(error);
  }
}
redraw();
