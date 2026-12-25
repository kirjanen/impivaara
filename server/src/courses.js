import { generatorVersion as currentVersion } from "../../src/seeds.js";
import { validSplits } from "./splits.js";
import { dailyCourses, raceDays } from "./calendar.js";
import { expireRoutes, resultRoutes, validateResult } from "./results.js";
export async function courses(app, { getUser }) {
  const db = app.db;
  app.decorateRequest("player", null);
  app.addHook("preHandler", async (request, reply) => {
    request.player = getUser(request);
    if (!request.player) return reply.code(401).send({ error: "sign_in_required" });
  });
  const list =
    db.prepare(`SELECT c.id,c.name,m.generator_version AS generatorVersion,a.status AS firstAttempt
 FROM courses c JOIN maps m ON c.map_id=m.id
 LEFT JOIN attempts a ON a.course_id=c.id AND a.user_id=? AND a.mode='competition'
 WHERE c.active=1 AND m.generator_version=${currentVersion} AND c.race_date IS NULL ORDER BY c.id DESC`);
  app.get("/courses", async (request) => ({ courses: list.all(request.player.id) }));

  let lastCutoff;
  function refreshCalendar() {
    const cutoff = raceDays()[0];
    if (cutoff === lastCutoff) return;
    expireRoutes(db, cutoff);
    lastCutoff = cutoff;
  }
  refreshCalendar();
  const timer = setInterval(() => {
    try {
      refreshCalendar();
    } catch (error) {
      app.log.error(error, "Route cleanup failed");
    }
  }, 60000);
  timer.unref();
  app.addHook("onClose", async () => clearInterval(timer));
  app.register(resultRoutes);
  app.get("/daily", async (request) => {
    refreshCalendar();
    return { courses: dailyCourses(db, request.player.id) };
  });
  const find =
    db.prepare(`SELECT c.race_date,c.name,c.course_seed AS courseSeed,m.seed AS mapSeed,m.generator_version AS generatorVersion
 FROM courses c JOIN maps m ON m.id=c.map_id WHERE c.id=? AND c.active=1 AND m.generator_version=${currentVersion}`);
  const first = db.prepare(
    "SELECT id FROM attempts WHERE user_id=? AND course_id=? AND mode='competition'",
  );
  const insert = db.prepare(
    "INSERT INTO attempts(user_id,course_id,mode,started_at) VALUES(?,?,?,?)",
  );
  app.post("/courses/:id/start", async (request, reply) => {
    const user = request.player.id;
    const { id } = request.params;
    const { mode, generatorVersion } = request.body ?? {};
    if (!/^[1-9]\d*$/.test(id) || !["competition", "practice"].includes(mode))
      return reply.code(400).send({ error: "invalid_start" });
    db.exec("BEGIN IMMEDIATE");
    try {
      const course = find.get(id);
      if (!course || course.generatorVersion !== generatorVersion) {
        db.exec("ROLLBACK");
        return reply
          .code(course ? 409 : 404)
          .send({ error: course ? "unsupported_version" : "course_unavailable" });
      }
      if (
        course.race_date &&
        (mode !== "competition" || !raceDays().slice(1, 6).includes(course.race_date))
      ) {
        db.exec("ROLLBACK");
        return reply.code(409).send({ error: "course_closed" });
      }
      const attempted = !!first.get(user, id);
      if (attempted !== (mode === "practice")) {
        db.exec("ROLLBACK");
        return reply
          .code(409)
          .send({ error: attempted ? "already_started" : "competition_required" });
      }
      const startedAt = Date.now();
      const { lastInsertRowid } = insert.run(user, id, mode, startedAt);
      db.exec("COMMIT");
      return reply
        .code(201)
        .send({ ...course, attemptId: lastInsertRowid, mode, startedAt });
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    }
  });
  const end = db.prepare(
    "UPDATE attempts SET status=?,ended_at=? WHERE id=? AND user_id=? AND status='started'",
  );
  const state =
    db.prepare(`SELECT a.course_id,a.status,a.mode,c.race_date,m.seed AS mapSeed,c.course_seed AS courseSeed
    FROM attempts a JOIN courses c ON c.id=a.course_id JOIN maps m ON m.id=c.map_id WHERE a.id=? AND a.user_id=? AND m.generator_version=${currentVersion}`);
  const saveSplit = db.prepare(
    "INSERT INTO splits(attempt_id,leg,elapsed_ms,distance) VALUES(?,?,?,?)",
  );
  const save = db.prepare(
    `INSERT INTO results(attempt_id,elapsed_ms,distance,route,ascent,pioneer) VALUES(?,?,?,?,?,NOT EXISTS(SELECT 1 FROM results r JOIN attempts a ON a.id=r.attempt_id WHERE a.course_id=? AND r.pioneer=1))`,
  );
  for (const [action, status] of [
    ["finish", "finished"],
    ["retire", "retired"],
  ]) {
    app.post(
      "/attempts/:id/" + action,
      { bodyLimit: 3000000 },
      async (request, reply) => {
        const keys = [request.params.id, request.player.id];
        if (!/^[1-9]\d*$/.test(keys[0]))
          return reply.code(400).send({ error: "invalid_attempt" });
        const attempt = state.get(...keys);
        if (!attempt) return reply.code(404).send({ error: "attempt_not_found" });
        if (attempt.status === status) return { status };
        if (attempt.status !== "started")
          return reply.code(409).send({ error: "attempt_closed" });
        let result;
        if (action === "finish" && attempt.race_date) {
          result = validateResult(request.body, attempt);
          if (!result) return reply.code(400).send({ error: "invalid_result" });
        }
        const splits = attempt.race_date ? (request.body?.splits ?? []) : [];
        if (!validSplits(splits, result))
          return reply.code(400).send({ error: "invalid_splits" });
        db.exec("BEGIN IMMEDIATE");
        try {
          const now = Date.now();
          if (result && attempt.race_date <= raceDays(now)[0]) {
            db.exec("ROLLBACK");
            return reply.code(409).send({ error: "course_closed" });
          }
          if (!end.run(status, now, ...keys).changes) {
            db.exec("ROLLBACK");
            return reply.code(409).send({ error: "attempt_closed" });
          }
          if (result)
            save.run(
              keys[0],
              result.elapsed,
              result.distance,
              result.data,
              result.ascent,
              attempt.course_id,
            );
          splits.forEach(({ elapsed, distance }, i) =>
            saveSplit.run(keys[0], i + 1, elapsed, distance),
          );
          db.exec("COMMIT");
          return { status };
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    );
  }
}
