import { drawRoute } from "./RouteMap.js";
import { apiV1 } from "./api.js";
import { config } from "../config.js";
import { generatorVersion } from "../seeds.js";

/** @typedef {{id:number,name:string,generatorVersion:number,state:"closed"|"open"|"upcoming",firstAttempt:null|"started"|"retired"|"finished"}} CourseEntry */
/** @typedef {ReturnType<typeof import("../seeds.js").courseSeeds> & {name:string,mode:"competition"|"practice",attemptId:number}} Attempt */

export class CourseError extends Error {}

/** @param {string} path @param {object} [body] */
export async function api(path, body) {
  const response = await fetch(apiV1 + path, {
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
  const route = race.route.map(({ x, z }) => [
    Math.round(x * 100) / 100,
    Math.round(z * 100) / 100,
  ]);
  return api("attempts/" + attempt.attemptId + "/finish", {
    splits,
    elapsed: Math.floor(race.elapsed),
    distance: race.splits.reduce((sum, s) => sum + s.distance, 0),
    route,
    rocks,
  });
}

/** @param {number} id @param {HTMLCanvasElement} canvas @param {AbortSignal} signal */
export async function drawSavedRoute(id, canvas, signal) {
  const [data, { default: Terrain }, { default: Course }, { default: Paper }] =
    await Promise.all([
      api("attempts/" + id + "/route"),
      import("../terrain/Terrain.js"),
      import("../orienteering/Course.js"),
      import("../orienteering/Map.js"),
    ]);
  if (signal.aborted) return;
  if (data.generatorVersion !== generatorVersion)
    throw new CourseError("Radan versiota ei tueta.");
  const terrain = new Terrain(data.mapSeed);
  const course = new Course(terrain.hm, config.terrain.waterLevel, data.courseSeed);
  const size = 2048;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new CourseError("Kartan piirto epäonnistui.");
  Paper.draw(ctx, size, terrain, course);
  Paper.drawMarkers(ctx, size, data.rocks);
  const points = data.route.map(/** @param {number[]} p */ (p) => ({ x: p[0], z: p[1] }));
  drawRoute(ctx, size, points, points.at(-1));
}
