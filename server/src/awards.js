import { gunzipSync } from "node:zlib";
import { elevation } from "../../src/terrain/Elevation.js";
import { surfaceHeight } from "../../src/terrain/Surface.js";
import { config } from "../../src/config.js";
import { raceDays } from "./calendar.js";

export function ascent(map, route) {
  let previous,
    total = 0;
  for (const [x, z] of route) {
    const height = Math.max(config.terrain.waterLevel, surfaceHeight(map, x, z));
    if (previous !== undefined) total += Math.max(0, height - previous);
    previous = height;
  }
  return Math.round(total * 10) / 10;
}

export function settle(db) {
  const cutoff = raceDays()[0];
  const pending = db.prepare("SELECT id FROM courses WHERE awarded=0 AND race_date<=?");
  // Older servers could still submit results without ascent or a first-finisher star.
  const incomplete = db.prepare(`SELECT DISTINCT a.course_id AS id FROM results r
    JOIN attempts a ON a.id=r.attempt_id WHERE r.ascent IS NULL`);
  if (!pending.get(cutoff) && !incomplete.get()) return;
  db.exec("BEGIN IMMEDIATE");
  try {
    const missing =
      db.prepare(`SELECT r.attempt_id,r.route,m.seed FROM results r JOIN attempts a ON a.id=r.attempt_id
 JOIN courses c ON c.id=a.course_id JOIN maps m ON m.id=c.map_id WHERE c.id=? AND r.ascent IS NULL`);
    const update = db.prepare("UPDATE results SET ascent=? WHERE attempt_id=?");
    const award = db.prepare(`WITH winners AS MATERIALIZED (
 SELECT attempt_id,rank() OVER(ORDER BY elapsed_ms/10) AS place,
 ascent=min(ascent) OVER() AS low, distance=min(distance) OVER() AS short
 FROM results JOIN attempts ON attempts.id=attempt_id
 WHERE course_id=? AND mode='competition' AND status='finished')
 UPDATE results SET medal=CASE WHEN place<=3 THEN place END,lowest=low,shortest=short
 FROM winners WHERE results.attempt_id=winners.attempt_id`);
    const first = db.prepare(`UPDATE results SET pioneer=1 WHERE attempt_id=(
 SELECT a.id FROM attempts a JOIN results r ON r.attempt_id=a.id
 WHERE a.course_id=? AND a.mode='competition' AND a.status='finished'
 ORDER BY a.ended_at,a.id LIMIT 1)
 AND NOT EXISTS (SELECT 1 FROM results r JOIN attempts a ON a.id=r.attempt_id
 WHERE a.course_id=? AND r.pioneer=1)`);
    for (const { id } of incomplete.all()) {
      first.run(id, id);
      let map;
      for (const row of missing.all(id)) {
        map ??= elevation(row.seed);
        update.run(
          ascent(map, JSON.parse(gunzipSync(row.route).toString()).route),
          row.attempt_id,
        );
      }
    }
    for (const { id } of pending.all(cutoff)) {
      award.run(id);
      db.prepare("UPDATE courses SET awarded=1 WHERE id=?").run(id);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function achievements(db, playerId) {
  settle(db);
  const players = db
    .prepare(
      `WITH totals AS (
 SELECT u.id,u.username,count(a.id) starts,count(CASE WHEN medal=1 THEN 1 END) gold,
 count(CASE WHEN medal=2 THEN 1 END) silver,count(CASE WHEN medal=3 THEN 1 END) bronze,
 coalesce(sum(pioneer+lowest+shortest),0) stars
 FROM users u LEFT JOIN attempts a ON a.user_id=u.id AND a.mode='competition'
 LEFT JOIN results r ON r.attempt_id=a.id GROUP BY u.id)
 SELECT * FROM totals
 WHERE id=? OR starts>0
 ORDER BY gold DESC,silver DESC,bronze DESC,stars DESC,username`,
    )
    .all(playerId);
  return { playerId, players };
}
