import { formatPace, formatTime } from "./ClockDisplay.js";
import "./results.css";

/** @param {number} time Milliseconds
 * @param {number} metres */
function averagePace(time, metres) {
  return formatPace(metres > 0 && time > 0 ? Math.round(time / metres) : null);
}

/** @param {string} label
 * @param {number} time
 * @param {number|null} elapsed
 * @param {number} distance
 * @param {number} line */
function row(label, time, elapsed, distance, line) {
  const tr = document.createElement("tr");
  const heading = document.createElement("th");
  heading.scope = "row";
  heading.textContent = label;
  tr.append(heading);
  const pace = averagePace(time, line);
  for (const value of [
    formatTime(time),
    formatTime(elapsed),
    pace,
    Math.round(distance),
    Math.round(line),
  ]) {
    tr.insertCell().textContent = String(value);
  }
  return tr;
}

/** @param {import("../orienteering/Race.js").Race} race
 * @param {()=>void} returnToMenu */
export function showResults(race, returnToMenu) {
  const dialog = /** @type {HTMLDialogElement} */ (document.getElementById("results"));
  const table = dialog.getElementsByTagName("table")[0];
  const body = table.tBodies[0];
  body.replaceChildren();
  let distance = 0,
    line = 0;
  for (const split of race.splits) {
    const i = split.control;
    const label = (i === 1 ? "K" : i - 1) + "–" + (i === race.splits.length ? "M" : i);
    body.append(row(label, split.legTime, split.elapsed, split.distance, split.line));
    distance += split.distance;
    line += split.line;
  }
  const summary = dialog.getElementsByTagName("dl")[0];
  summary.replaceChildren();
  for (const [label, value] of [
    ["Kokonaisaika", formatTime(race.elapsed)],
    ["Keskivauhti reitillä", averagePace(race.elapsed, distance) + " min/km"],
    ["Keskivauhti radalla", averagePace(race.elapsed, line) + " min/km"],
    ["Kuljettu matka", Math.round(distance) + " m"],
    ["Radan pituus", Math.round(line) + " m"],
    ["Matkaero", Math.round(distance - line) + " m"],
  ]) {
    const item = document.createElement("div");
    const title = document.createElement("dt");
    const result = document.createElement("dd");
    title.textContent = label;
    result.textContent = value;
    item.append(title, result);
    summary.append(item);
  }
  dialog.scrollTop = 0;
  table
    .createTFoot()
    .replaceChildren(row("Yhteensä", race.elapsed, null, distance, line));
  dialog.addEventListener("close", returnToMenu, { once: true });
  dialog.showModal();
}
