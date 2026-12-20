import { gunzipSync } from "node:zlib";

export function exportPlayer(db, id) {
  const user = db
    .prepare(
      "SELECT id, username, created_at, terms_version, terms_accepted_at FROM users WHERE id=?",
    )
    .get(id);
  const sessions = db
    .prepare("SELECT expires_at FROM sessions WHERE user_id=? AND expires_at>?")
    .all(id, Date.now());
  const attempts = db
    .prepare(
      `SELECT a.id, a.course_id, c.name, c.race_date, a.mode, a.status,
    a.started_at, a.ended_at, r.elapsed_ms, r.distance, r.ascent, r.medal, r.pioneer,
    r.lowest, r.shortest, r.route FROM attempts a JOIN courses c ON c.id=a.course_id
    LEFT JOIN results r ON r.attempt_id=a.id WHERE a.user_id=? ORDER BY a.id`,
    )
    .all(id);
  const splits = db.prepare(
    "SELECT leg,elapsed_ms,distance FROM splits WHERE attempt_id=? ORDER BY leg",
  );
  for (const attempt of attempts) {
    attempt.splits = splits.all(attempt.id);
    const data = attempt.route?.length
      ? JSON.parse(gunzipSync(attempt.route).toString())
      : null;
    attempt.route = data?.route ?? null;
    attempt.rocks = data?.rocks ?? null;
  }
  return { user, sessions, attempts };
}

export function erasePlayer(db, id) {
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const table of ["splits", "results"]) {
      db.prepare(
        `DELETE FROM ${table} WHERE attempt_id IN (SELECT id FROM attempts WHERE user_id=?)`,
      ).run(id);
    }
    db.prepare("DELETE FROM attempts WHERE user_id=?").run(id);
    // Foreign keys cascade to all sessions, including other devices.
    db.prepare("DELETE FROM users WHERE id=?").run(id);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
