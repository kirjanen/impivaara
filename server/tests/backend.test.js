import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app.js";
import { openDatabase, migrate, readMigrations } from "../src/database.js";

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
