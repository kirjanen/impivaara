import { sortKeys, sortable } from "./TableSort.js";
import { formatTime } from "./ClockDisplay.js";
import { config } from "../config.js";
import { generatorVersion } from "../seeds.js";

/** @typedef {{id:number,name:string,generatorVersion:number,state:"closed"|"open"|"upcoming",firstAttempt:null|"started"|"retired"|"finished"}} CourseEntry */
/** @typedef {ReturnType<typeof import("../seeds.js").courseSeeds> & {name:string,mode:"competition"|"practice",attemptId:number}} Attempt */

export class CourseError extends Error {}

/** @param {string} path @param {object} [body] */
async function api(path, body) {
  const response = await fetch("/api/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json", "X-Impivaara": "1" } : {},
    body: body ? JSON.stringify(body) : undefined,
    keepalive: path.endsWith("/retire"),
    signal: AbortSignal.timeout(10000),
  }).catch(() => {
    throw new CourseError("Yhteys katkesi. Tarkista yrityksen tila ratalistasta.");
  });
  if (response.status === 401)
    throw new CourseError("Istunto on päättynyt. Kirjaudu uudelleen.");
  if (response.status === 409)
    throw new CourseError("Radan tai yrityksen tila muuttui. Avaa ratalista uudelleen.");
  if (!response.ok)
    throw new CourseError("Rataa ei saatu palvelimelta. Yritä uudelleen.");
  return response.json();
}

/** @param {CourseEntry} course @returns {Promise<Attempt>} */
export function beginAttempt(course) {
  return api("courses/" + course.id + "/start", {
    mode: "competition",
    generatorVersion,
  });
}

/** @param {Attempt} attempt @param {boolean} finished
 * @param {import("../orienteering/Race.js").Race} [race] @param {number[][]} [rocks] */
export function endAttempt(attempt, finished, race, rocks) {
  const splits =
    race?.splits.map(({ elapsed, distance }) => ({ elapsed, distance })) ?? [];
  if (!finished || !race)
    return api("attempts/" + attempt.attemptId + "/retire", { splits });
  const route = [];
  let last;
  for (const p of race.route) {
    if (
      last &&
      Math.hypot(p.x - last.x, p.z - last.z) < 0.5 &&
      p !== race.route.at(-1) &&
      !race.controls.some(
        (flag) => Math.hypot(p.x - flag.x, p.z - flag.z) <= config.game.punchRadius,
      )
    )
      continue;
    route.push([Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100]);
    last = p;
  }
  return api("attempts/" + attempt.attemptId + "/finish", {
    splits,
    elapsed: Math.floor(race.elapsed),
    distance: race.splits.reduce((sum, s) => sum + s.distance, 0),
    route,
    rocks,
  });
}

/** @param {string} id */
function dialog(id) {
  return /** @type {HTMLDialogElement} */ (document.getElementById(id));
}

/** @param {number} id @param {string} title */
async function viewRoute(id, title) {
  const [
    data,
    { default: Terrain },
    { default: Course },
    { default: Paper },
    { drawRoute },
  ] = await Promise.all([
    api("attempts/" + id + "/route"),
    import("../terrain/Terrain.js"),
    import("../orienteering/Course.js"),
    import("../orienteering/Map.js"),
    import("./RouteMap.js"),
  ]);
  if (data.generatorVersion !== generatorVersion)
    throw new CourseError("Radan versiota ei tueta.");
  const terrain = new Terrain(data.mapSeed);
  const course = new Course(terrain.hm, config.terrain.waterLevel, data.courseSeed);
  const viewer = dialog("saved-route");
  viewer.querySelector("h2")?.replaceChildren(title);
  const canvas = viewer.getElementsByTagName("canvas")[0];
  const size = 2048;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new CourseError("Kartan piirto epäonnistui.");
  Paper.draw(ctx, size, terrain, course);
  Paper.drawMarkers(ctx, size, data.rocks);
  const points = data.route.map(/** @param {number[]} p */ (p) => ({ x: p[0], z: p[1] }));
  drawRoute(ctx, size, points, points.at(-1));
  if (dialog("standings").open) viewer.showModal();
}

/** @param {CourseEntry} course */
async function standings(course) {
  const compare = /** @type {HTMLButtonElement} */ (
    document.getElementById("compare-legs")
  );
  compare.disabled = true;
  const resultsTab = /** @type {HTMLButtonElement} */ (
    document.getElementById("results-tab")
  );
  const tabs = [resultsTab, compare];
  /** @param {HTMLButtonElement} selected */
  function selectTab(selected) {
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      document
        .getElementById(tab.getAttribute("aria-controls") ?? "")
        ?.toggleAttribute("hidden", !active);
    }
  }
  for (const tab of tabs) {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next =
        event.key === "Home"
          ? resultsTab
          : event.key === "End"
            ? compare
            : tab === compare
              ? resultsTab
              : compare;
      if (!next.disabled) {
        selectTab(next);
        next.focus();
      }
    };
  }
  selectTab(resultsTab);
  const board = dialog("standings");
  const status = board.getElementsByTagName("p")[0];
  const body = board.getElementsByTagName("tbody")[0];
  body.replaceChildren();
  sortable(body, [5]);
  board.querySelector("h2")?.replaceChildren("Kisa \u00b7 " + course.name);
  status.textContent = "Haetaan tuloksia…";
  board.showModal();
  board.querySelector(".standing-scroll")?.scrollTo(0, 0);
  const requestId = String(course.id);
  board.dataset.course = requestId;
  try {
    const { results, splits } = await api("courses/" + course.id + "/results");
    if (board.dataset.course !== requestId) return;
    compare.disabled = false;
    renderLegs(splits ?? [], Array.isArray(splits));
    status.textContent = results.length ? "" : "Ei vielä tuloksia.";
    for (const result of results) {
      const row = body.insertRow();
      for (const value of [
        result.rank + ".",
        result.username,
        formatTime(result.elapsed),
        Math.round(result.distance) + " m",
        result.ascent == null ? "-" : result.ascent.toFixed(1).replace(".", ",") + " m",
      ])
        row.insertCell().textContent = value;
      // Medal first, then stars within each medal class.
      const medal = result.medal ? 4 - result.medal : 0;
      const stars =
        Number(result.pioneer) + Number(result.lowest) + Number(result.shortest);
      sortKeys(row, [
        result.rank,
        result.username,
        result.elapsed,
        result.distance,
        result.ascent,
        medal * 4 + stars,
      ]);
      const awards = row.insertCell();
      for (const [won, icon, title] of [
        [
          result.medal,
          ["", "🥇", "🥈", "🥉"][result.medal],
          ["", "Kulta", "Hopea", "Pronssi"][result.medal],
        ],
        [result.pioneer, "⭐", "Ensimmäisenä maaliin"],
        [result.lowest, "⭐", "Vähiten nousua"],
        [result.shortest, "⭐", "Lyhin matka"],
      ]) {
        if (!won) continue;
        const badge = document.createElement("span");
        badge.title = title;
        badge.setAttribute("aria-label", title);
        badge.setAttribute("role", "img");
        badge.textContent = icon;
        awards.append(badge);
      }
      const link = document.createElement("button");
      link.textContent = "Reitti";
      link.setAttribute("aria-label", "Reitti · " + result.username);
      link.onclick = async () => {
        link.disabled = true;
        status.textContent = "Piirretään karttaa…";
        try {
          await viewRoute(result.attemptId, result.username + " · " + course.name);
          status.textContent = "";
        } catch {
          status.textContent = "Reitin avaaminen epäonnistui.";
        } finally {
          link.disabled = false;
        }
      };
      row.insertCell().append(link);
    }
  } catch {
    status.textContent = "Tuloksia ei saatu palvelimelta.";
  }
}

/** @param {(entry:CourseEntry)=>void} launch */
export function setupCourses(launch) {
  document.getElementById("achievements")?.addEventListener("click", showAwards);
  const picker = dialog("course-picker");
  const confirm = dialog("confirm-course");
  const list = /** @type {HTMLElement} */ (document.getElementById("course-list"));
  const info = /** @type {HTMLElement} */ (document.getElementById("course-info"));
  const trophy = /** @type {HTMLTemplateElement} */ (document.getElementById("trophy"));
  const submit = /** @type {HTMLButtonElement} */ (
    document.getElementById("course-start")
  );
  const labels = { started: "Aloitettu", finished: "Maalissa", retired: "Keskeytetty" };
  async function refresh() {
    try {
      /** @type {{courses:CourseEntry[]}} */
      const { courses } = await api("daily");
      if (!picker.open) return;
      list.replaceChildren();
      info.textContent = "";
      for (const [i, entry] of courses.entries()) {
        const row = document.createElement("div");
        row.className = "day-row" + (i === 5 ? " today" : "");
        const button = document.createElement("button");
        button.textContent = entry.name;
        const state = document.createElement("small");
        state.textContent =
          entry.state === "closed"
            ? "Suljettu"
            : entry.state === "upcoming"
              ? "Avautuu huomenna"
              : entry.firstAttempt
                ? labels[entry.firstAttempt]
                : i === 5
                  ? "Tänään · Avoin"
                  : "Avoin";
        button.append(state);
        button.disabled =
          entry.state !== "open" ||
          !!entry.firstAttempt ||
          entry.generatorVersion !== generatorVersion;
        button.onclick = () => {
          confirm.querySelector("h2")?.replaceChildren("Kisa · " + entry.name);
          submit.onclick = () => {
            confirm.close();
            picker.close();
            launch(entry);
          };
          confirm.showModal();
        };
        const results = document.createElement("button");
        results.setAttribute("aria-label", "Tulokset " + entry.name);
        results.title = "Tulokset " + entry.name;
        results.append(trophy.content.cloneNode(true));
        results.onclick = () => void standings(entry);
        row.append(button);
        if (entry.state !== "upcoming") row.append(results);
        list.append(row);
      }
    } catch (error) {
      info.textContent =
        error instanceof CourseError ? error.message : "Kisoja ei saatu palvelimelta.";
    }
  }
  document.getElementById("courses")?.addEventListener("click", () => {
    list.replaceChildren();
    info.textContent = "Haetaan kisoja…";
    picker.showModal();
    void refresh();
    const timer = setInterval(() => {
      if (!confirm.open && !dialog("standings").open) void refresh();
    }, 60000);
    picker.addEventListener("close", () => clearInterval(timer), { once: true });
  });
}

async function showAwards() {
  const board = dialog("awards");
  const mine = board.getElementsByTagName("div")[0];
  const status = board.getElementsByTagName("p")[0];
  const body = board.getElementsByTagName("tbody")[0];
  mine.replaceChildren();
  body.replaceChildren();
  sortable(body, [1, 2, 3, 4, 5]);
  status.textContent = "Haetaan saavutuksia…";
  board.showModal();
  try {
    const { playerId, players } = await api("achievements");
    for (const p of players) {
      const row = body.insertRow();
      const counts = [p.gold, p.silver, p.bronze, p.stars];
      if (p.id === playerId) {
        row.className = "me";
        for (const [i, label] of [
          "🥇 Kulta",
          "🥈 Hopea",
          "🥉 Pronssi",
          "⭐ Tähdet",
        ].entries()) {
          const item = document.createElement("div");
          const n = document.createElement("strong");
          n.textContent = counts[i];
          item.append(label, n);
          mine.append(item);
        }
      }
      const values = [p.username, ...counts, p.starts];
      sortKeys(row, values);
      for (const value of values) row.insertCell().textContent = value;
    }
    status.textContent = "";
  } catch {
    status.textContent = "Saavutuksia ei saatu palvelimelta.";
  }
}

/** @param {boolean} supported
 * @param {{leg:number,finish:number,username:string,status:string,legRank:number,overallRank:number,legTime:number,elapsed:number,distance:number}[]} splits */
function renderLegs(splits, supported) {
  const board = /** @type {HTMLElement} */ (document.getElementById("legs"));
  const body = board.getElementsByTagName("tbody")[0];
  body.replaceChildren();
  sortable(body);
  const empty = !splits.length;
  board
    .querySelector("#leg-status")
    ?.replaceChildren(
      !supported
        ? "Palvelin ei tue vielä rastiväliaikoja. Käynnistä päivitetty palvelin uudelleen."
        : empty
          ? "Tähän kisaan ei ole tallennettu rastiväliaikoja."
          : "",
    );
  for (const item of board.querySelectorAll(".course-note,.standing-scroll"))
    item.toggleAttribute("hidden", empty);
  let previous = 0;
  for (const s of splits) {
    if (previous !== s.leg) {
      const heading = document.createElement("th");
      heading.colSpan = 6;
      heading.textContent =
        (s.leg === 1 ? "K" : s.leg - 1) + "–" + (s.finish ? "M" : s.leg);
      body.insertRow().append(heading);
      previous = s.leg;
    }
    const row = body.insertRow();
    sortKeys(row, [
      s.legRank,
      s.username,
      s.legTime,
      s.distance,
      s.elapsed,
      s.overallRank,
    ]);
    if (s.legRank === 1) row.className = "fastest";
    for (const value of [
      s.legRank + ".",
      s.username + (s.status === "retired" ? " (kesk.)" : ""),
      formatTime(s.legTime),
      Math.round(s.distance) + " m",
      formatTime(s.elapsed),
      s.overallRank + ".",
    ])
      row.insertCell().textContent = value;
  }
  board.querySelector(".standing-scroll")?.scrollTo(0, 0);
}
