import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openDatabase } from "../server/src/database.js";
import { run } from "./backup.mjs";
test("daily snapshots, retention, damaged input, rollback and restore", async (t) => {
  const dir = fs.mkdtempSync(join(tmpdir(), "impivaara-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "test.db");
  const db = openDatabase(file);
  db.exec("CREATE TABLE sample(value INTEGER); INSERT INTO sample VALUES(42)");
  db.exec(`INSERT INTO users(username, username_key, password_hash, salt, recovery_hash)
    VALUES('Test','test',X'12',X'34','old-digest');
    INSERT INTO sessions VALUES('session-digest',1,9999999999999)`);
  const calls = [];
  let fail = true;
  const opts = {
    dir,
    file,
    now: new Date("2026-12-19T23:00:00Z"),
    service: {
      owner() {},
      stop() {
        calls.push("stop");
      },
      async startHealthy() {
        calls.push("start");
        if (fail) {
          fail = false;
          throw Error("health");
        }
      },
    },
  };
  const name = "impivaara-2026-12-20.db.gz";
  for (let i = 1; i <= 14; i++)
    fs.writeFileSync(
      join(dir, "impivaara-2026-11-" + String(i).padStart(2, "0") + ".db.gz"),
      "broken",
    );
  try {
    await run(opts, "backup");
    db.exec("UPDATE sample SET value=99");
  } finally {
    db.close();
  }
  assert.equal(fs.readdirSync(dir).filter((x) => x.endsWith(".gz")).length, 14);
  await run(opts, "verify", name);
  await assert.rejects(run(opts, "restore", "impivaara-2026-11-02.db.gz"));
  await assert.rejects(run(opts, "restore", "../" + name));
  assert.deepEqual(calls, []);
  const read = () => {
    const d = openDatabase(file);
    try {
      return d.prepare("SELECT value FROM sample").get().value;
    } finally {
      d.close();
    }
  };
  await assert.rejects(run(opts, "restore", name), /health/);
  assert.equal(read(), 99);
  assert.deepEqual(calls, ["stop", "start", "stop", "start"]);
  opts.now = new Date("2026-12-20T01:00:00Z");
  await run(opts, "restore", name);
  assert.equal(read(), 42);
  const restored = openDatabase(file);
  try {
    assert.equal(restored.prepare("SELECT count(*) n FROM sessions").get().n, 0);
    assert.equal(
      restored.prepare("SELECT recovery_hash FROM users").get().recovery_hash,
      null,
    );
  } finally {
    restored.close();
  }
  assert.equal(fs.readdirSync(dir).filter((n) => n.startsWith("before-")).length, 2);
});
