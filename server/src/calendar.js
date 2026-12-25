import { generatorVersion as currentVersion } from "../../src/seeds.js";
import { randomBytes } from "node:crypto";

const helsinki = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const seed = () => randomBytes(8).readBigUInt64BE().toString();

export function raceDays(now = Date.now()) {
  // Use UTC arithmetic on local calendar dates, including 23/25-hour days.
  const midnight = Date.parse(helsinki.format(now) + "T00:00:00Z");
  return Array.from({ length: 7 }, (_, i) =>
    new Date(midnight + (i - 5) * 86400000).toISOString().slice(0, 10),
  );
}

export function dailyCourses(db, user, now = Date.now()) {
  const days = raceDays(now);
  const list =
    db.prepare(`SELECT c.id,c.name,c.race_date AS date,m.generator_version AS generatorVersion,a.status AS firstAttempt
 FROM courses c JOIN maps m ON m.id=c.map_id
 LEFT JOIN attempts a ON a.course_id=c.id AND a.user_id=? AND a.mode='competition'
 WHERE c.active=1 AND m.generator_version=${currentVersion} AND c.race_date BETWEEN ? AND ? ORDER BY c.race_date`);
  const rows = () => list.all(user, days[0], days[6]);
  if (rows().length !== 7) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const existing = new Set(rows().map((row) => row.date));
      const map = db.prepare("INSERT INTO maps(seed,generator_version) VALUES(?,?)");
      const add = db.prepare(
        "INSERT INTO courses(name,map_id,course_seed,race_date) VALUES(?,?,?,?)",
      );
      for (const day of days) {
        if (existing.has(day)) continue;
        const name = day.split("-").reverse().join(".");
        add.run(name, map.run(seed(), currentVersion).lastInsertRowid, seed(), day);
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return rows().map((row, i) => ({
    ...row,
    state: i === 0 ? "closed" : i === 6 ? "upcoming" : "open",
  }));
}
