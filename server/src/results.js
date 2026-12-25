import { generatorVersion as currentVersion } from "../../src/seeds.js";
import { raceDays } from "./calendar.js";
import { splitQuery } from "./splits.js";
import { ascent, settle, achievements } from "./awards.js";
import { gzipSync, gunzipSync } from "node:zlib";
import { elevation } from "../../src/terrain/Elevation.js";
import { Course } from "../../src/orienteering/Course.js";
import { config } from "../../src/config.js";

const coordinate = (n) => Number.isFinite(n) && n >= 0 && n <= config.terrain.size;
export function validateResult(body, attempt) {
  const { elapsed, distance, route, rocks } = body ?? {};
  if (
    !Number.isSafeInteger(elapsed) ||
    elapsed < 1 ||
    !Number.isFinite(distance) ||
    distance <= 0 ||
    !Array.isArray(route) ||
    route.length < 2 ||
    route.length > 100000 ||
    !Array.isArray(rocks) ||
    rocks.length > 500 ||
    !rocks.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 3 &&
        coordinate(p[0]) &&
        coordinate(p[1]) &&
        [0, 1].includes(p[2]),
    )
  )
    return null;
  const map = elevation(attempt.mapSeed);
  const course = new Course(map, config.terrain.waterLevel, attempt.courseSeed);
  let previous = course.start,
    travel = 0,
    next = 1;
  for (const p of route) {
    if (!Array.isArray(p) || p.length !== 2 || !p.every(coordinate)) return null;
    const [x, z] = p;
    const step = Math.hypot(previous.x - x, previous.z - z);
    if (step > 30) return null;
    travel += step;
    previous = { x, z };
    const flag = course.flags[next];
    if (flag && Math.hypot(flag.x - x, flag.z - z) <= config.game.punchRadius + 0.02)
      next++;
  }
  if (
    next !== course.flags.length ||
    Math.abs(travel - distance) > Math.max(5, distance * 0.05) ||
    distance > elapsed * 0.012 + 5
  )
    return null;
  return {
    ascent: ascent(map, route),
    elapsed,
    distance,
    data: gzipSync(JSON.stringify({ route, rocks })),
  };
}

// The oldest visible race is closed but still has playable routes.
// Keep its results and release only older tracks after awards are final.
export function expireRoutes(db, cutoff = raceDays()[0]) {
  settle(db, cutoff);
  // The original schema requires a non-null BLOB. An empty blob marks expiry.
  return db
    .prepare(
      `UPDATE results SET route=X'' WHERE length(route)>0 AND ascent IS NOT NULL AND attempt_id IN (
 SELECT a.id FROM attempts a JOIN courses c ON c.id=a.course_id
 WHERE c.race_date<? AND c.awarded=1 AND a.mode='competition' AND a.status='finished')`,
    )
    .run(cutoff).changes;
}

export async function resultRoutes(app) {
  const db = app.db;
  const splits = splitQuery(db);
  const completed = db.prepare(`SELECT 1 FROM attempts WHERE course_id=? AND user_id=?
    AND mode='competition' AND status IN ('finished','retired')`);
  const date = db.prepare("SELECT race_date FROM courses WHERE id=?");
  function canViewRoutes(courseId, userId, days) {
    const day = date.get(courseId)?.race_date;
    if (day === days[0]) return true;
    if (day !== null && !days.slice(1, 6).includes(day)) return false;
    return !!completed.get(courseId, userId);
  }
  const ranked =
    db.prepare(`SELECT a.id AS attemptId,u.username,r.elapsed_ms AS elapsed,r.distance,r.ascent,r.medal,r.pioneer,r.lowest,r.shortest,
 RANK() OVER(ORDER BY r.elapsed_ms/10) AS rank
 FROM results r JOIN attempts a ON a.id=r.attempt_id JOIN users u ON u.id=a.user_id
 WHERE a.course_id=? AND a.mode='competition' AND a.status='finished'
 ORDER BY r.elapsed_ms,a.id`);
  app.get("/courses/:id/results", async (request) => {
    settle(db);
    return {
      canViewRoutes: canViewRoutes(request.params.id, request.player.id, raceDays()),
      results: ranked.all(request.params.id),
      splits: splits.all(request.params.id),
    };
  });
  app.get("/achievements", async (request) => achievements(db, request.player.id));
  const getRoute =
    db.prepare(`SELECT a.course_id,r.route,m.seed AS mapSeed,c.course_seed AS courseSeed,m.generator_version AS generatorVersion
 FROM results r JOIN attempts a ON a.id=r.attempt_id JOIN courses c ON c.id=a.course_id JOIN maps m ON m.id=c.map_id
 WHERE m.generator_version=${currentVersion} AND a.id=? AND a.mode='competition' AND a.status='finished' AND length(r.route)>0 AND (c.race_date IS NULL OR c.race_date>=?)`);
  app.get("/attempts/:id/route", async (request, reply) => {
    const days = raceDays();
    const row = getRoute.get(request.params.id, days[0]);
    if (!row) return reply.code(404).send({ error: "route_not_found" });
    const { course_id, route, ...seeds } = row;
    if (!canViewRoutes(course_id, request.player.id, days))
      return reply.code(403).send({ error: "route_locked" });
    return { ...seeds, ...JSON.parse(gunzipSync(route).toString()) };
  });
}
