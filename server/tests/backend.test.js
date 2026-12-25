import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createApp } from "../src/app.js";
import { openDatabase, migrate, readMigrations } from "../src/database.js";

test("Production requires an existing initialized database", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "impivaara-production-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const filename = join(dir, "production.db");
  assert.throws(
    () => createApp({ production: true, filename: "relative.db" }),
    /absolute/,
  );
  assert.throws(() => createApp({ production: true, filename }));
  new DatabaseSync(filename).close();
  assert.throws(() => createApp({ production: true, filename }));
  openDatabase(filename).close();
  const app = createApp({ production: true, filename });
  await app.close();
});

test("API error responses keep internal details private and disable caching", async (t) => {
  const app = createApp({ filename: ":memory:" });
  t.after(() => app.close());
  app.get("/test-error", async () => {
    throw new Error("local test detail");
  });
  const response = await app.inject({ url: "/test-error" });
  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.json(), { error: "internal_error" });
  assert.equal(response.headers["cache-control"], "no-store");
  assert.equal(response.headers["x-content-type-options"], "nosniff");
});

test("Migration 007 keeps previous accounts and does not invent terms acceptance", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const migrations = readMigrations();
  migrate(db, migrations.slice(0, 6));
  db.exec(
    "INSERT INTO users(username,username_key,password_hash,salt) VALUES('Koivu','koivu',X'12',X'34')",
  );
  migrate(db, migrations);
  const row = db.prepare("SELECT * FROM users WHERE username_key='koivu'").get();
  assert.equal(row.username, "Koivu");
  assert.equal(row.password_hash[0], 0x12);
  assert.equal(row.salt[0], 0x34);
  assert.equal(row.recovery_hash, null);
  assert.equal(row.terms_version, null);
  assert.equal(row.terms_accepted_at, null);
});

test("Health reports the live database and closing the app releases it", async () => {
  const app = createApp({ filename: ":memory:" });
  try {
    const response = await app.inject({ url: "/api/v1/health" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      status: "ok",
      database: "ok",
      schemaVersion: readMigrations().length,
    });
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal((await app.inject({ url: "/api/v1/missing" })).statusCode, 404);
    assert.equal(app.db.prepare("PRAGMA foreign_keys").get().foreign_keys, 1);
  } finally {
    await app.close();
  }
  assert.equal(app.db.isOpen, false);
});

test("Reopening a file preserves seeds and applies migrations only once", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "impivaara-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "nested", "test.db");
  let db = openDatabase(file);
  try {
    const insert = db.prepare("INSERT INTO maps(seed,generator_version) VALUES(?,?)");
    insert.run("000123", 1);
    assert.throws(() => insert.run("000123", 1), /UNIQUE/);
    assert.throws(() => insert.run(" ", 1), /CHECK/);
    insert.run("000123", 2);
    db.close();
    db = openDatabase(file);
    assert.deepEqual(
      db
        .prepare("SELECT seed FROM maps WHERE seed='000123' ORDER BY id")
        .all()
        .map((row) => row.seed),
      ["000123", "000123"],
    );
    assert.equal(
      db.prepare("SELECT count(*) AS n FROM schema_migrations").get().n,
      readMigrations().length,
    );
  } finally {
    if (db.isOpen) db.close();
  }
});

test("Migration failure rolls back DDL and prevents a partial upgrade", (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const history = readMigrations();
  const name = String(history.length + 1).padStart(3, "0") + "_bad.sql";
  assert.throws(
    () =>
      migrate(db, [
        ...history,
        { name, sql: "CREATE TABLE partial(id INTEGER); INSERT INTO missing VALUES(1);" },
      ]),
    /missing/,
  );
  assert.equal(db.isTransaction, false);
  assert.equal(
    db.prepare("SELECT name FROM sqlite_schema WHERE name='partial'").get(),
    undefined,
  );
  migrate(db);
});

test("Changed or missing applied migrations are rejected", (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const history = readMigrations();
  history[0].sql += " -- changed";
  assert.throws(() => migrate(db, history), /history mismatch/);
  assert.throws(() => migrate(db, []), /unknown migrations/);
});

test("Generator upgrade keeps results and frees dates for new daily courses", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("PRAGMA foreign_keys=ON");
  migrate(db, readMigrations().slice(0, 7));
  const { dailyCourses, raceDays } = await import("../src/calendar.js");
  const now = Date.now();
  db.prepare("UPDATE courses SET race_date=? WHERE id=1").run(raceDays(now)[5]);
  db.exec(`INSERT INTO users(username,username_key,password_hash,salt) VALUES('Runner','runner',X'00',X'00');
 INSERT INTO attempts(user_id,course_id,mode,status,started_at,ended_at) VALUES(1,1,'competition','finished',1,2);
 INSERT INTO results(attempt_id,elapsed_ms,distance,route,ascent) VALUES(1,50000,100,X'1234',2);`);
  migrate(db);
  const races = dailyCourses(db, 1, now);
  assert.equal(races.length, 7);
  assert.ok(
    races.every((c) => c.generatorVersion === 2 && c.id !== 1 && !c.firstAttempt),
  );
  const row = db
    .prepare(
      "SELECT c.active,c.race_date,m.generator_version,r.elapsed_ms,hex(r.route) track FROM results r JOIN attempts a ON a.id=r.attempt_id JOIN courses c ON c.id=a.course_id JOIN maps m ON m.id=c.map_id WHERE c.id=1",
    )
    .get();
  assert.deepEqual(
    { ...row },
    {
      active: 0,
      race_date: races[5].date,
      generator_version: 1,
      elapsed_ms: 50000,
      track: "1234",
    },
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});
