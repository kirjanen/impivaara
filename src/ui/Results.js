import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Summary } from "./Summary.jsx";
import { OwnRoute } from "./Routes.jsx";

/** @param {import("../orienteering/Race.js").Race} race
 * @param {()=>void} returnToMenu
 * @param {import("../orienteering/Map.js").default} [map]
 * @param {import("./Summary.jsx").RunInfo} [info] */
export function showResults(race, returnToMenu, map, info) {
  const root = createRoot(
    /** @type {HTMLElement} */ (document.getElementById("post-game")),
  );
  function finish() {
    root.unmount();
    returnToMenu();
  }
  function openRoute() {
    if (map) root.render(createElement(OwnRoute, { race, map, onClose: finish }));
    else finish();
  }
  root.render(createElement(Summary, { race, info, onClose: openRoute }));
}
