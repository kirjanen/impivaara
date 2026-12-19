import { sortKeys, sortable } from "./TableSort.js";
import { GameState } from "../orienteering/RaceClock.js";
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
 * @param {number|null} line */
function row(label, time, elapsed, distance, line) {
  const tr = document.createElement("tr");
  const heading = document.createElement("th");
  heading.scope = "row";
  heading.textContent = label;
  tr.append(heading);
  const pace = line === null ? "—" : averagePace(time, line);
  for (const value of [
    formatTime(time),
    formatTime(elapsed),
    pace,
    Math.round(distance),
    line === null ? "—" : Math.round(line),
  ]) {
    tr.insertCell().textContent = String(value);
  }
  return tr;
}

/** @param {import("../orienteering/Race.js").Race} race
 * @param {()=>void} openRoute */
export function showResults(race, openRoute) {
  const dialog = /** @type {HTMLDialogElement} */ (document.getElementById("results"));
  const retired = race.state === GameState.RETIRED;
  dialog.getElementsByClassName("label")[0].textContent = retired
    ? "Impivaara · Keskeytetty"
    : "Impivaara · Maalissa";
  dialog.getElementsByTagName("h2")[0].textContent = retired
    ? "Suoritus keskeytyshetkellä"
    : "Koko suoritus";
  const table = dialog.getElementsByTagName("table")[0];
  const body = table.tBodies[0];
  body.replaceChildren();
  sortable(body);
  let distance = 0,
    line = 0;
  for (const split of race.splits) {
    const i = split.control;
    const label =
      (i === 1 ? "K" : i - 1) + "–" + (!retired && i === race.splits.length ? "M" : i);
    const leg = row(label, split.legTime, split.elapsed, split.distance, split.line);
    sortKeys(leg, [
      i,
      split.legTime,
      split.elapsed,
      split.line > 0 ? split.legTime / split.line : null,
      split.distance,
      split.line,
    ]);
    body.append(leg);
    distance += split.distance;
    line += split.line;
  }
  if (retired) {
    distance += race.distance;
    const label = (race.splits.length || "K") + "–keskeytys";
    const partial = row(label, race.currentTime ?? 0, race.elapsed, race.distance, null);
    sortKeys(partial, [
      race.splits.length + 1,
      race.currentTime,
      race.elapsed,
      null,
      race.distance,
      null,
    ]);
    body.append(partial);
  }
  const summary = dialog.getElementsByTagName("dl")[0];
  summary.replaceChildren();
  const routePace = averagePace(race.elapsed, distance);
  const stats = [
    ["Kokonaisaika", formatTime(race.elapsed)],
    ["Keskivauhti reitillä", routePace === "—" ? "—" : routePace + " min/km"],
    retired
      ? ["Leimatut rastit", race.splits.length + " / " + (race.controls.length - 2)]
      : ["Keskivauhti radalla", averagePace(race.elapsed, line) + " min/km"],
    ["Kuljettu matka", Math.round(distance) + " m"],
    [retired ? "Valmiiden välien pituus" : "Radan pituus", Math.round(line) + " m"],
    retired
      ? ["Kesken olevan välin matka", Math.round(race.distance) + " m"]
      : ["Matkaero", Math.round(distance - line) + " m"],
  ];
  for (const [label, value] of stats) {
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
    .replaceChildren(
      row("Yhteensä", race.elapsed, null, distance, retired ? null : line),
    );
  dialog.addEventListener("close", openRoute, { once: true });
  dialog.showModal();
}
