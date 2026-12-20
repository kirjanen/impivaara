/* global console, fetch, AbortSignal */
import * as fs from "node:fs";
import { join, dirname } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";
import { createGzip, createGunzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import { execFileSync } from "node:child_process";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";

const daily = /^impivaara-\d{4}-\d{2}-\d{2}\.db\.gz$/;
const safety = /^before-restore-[\dTZ-]+\.db\.gz$/;
function check(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    if (
      db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get()
    )
      throw Error("Database integrity check failed");
    db.prepare(
      "SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1",
    ).get();
    for (const table of [
      "users",
      "sessions",
      "courses",
      "attempts",
      "results",
      "splits",
      "maps",
    ])
      db.prepare("SELECT * FROM " + table + " LIMIT 0").get();
  } finally {
    db.close();
  }
}
async function unpack(input, out) {
  await pipeline(
    fs.createReadStream(input),
    createGunzip(),
    fs.createWriteStream(out, { flags: "wx", mode: 0o600 }),
  );
  check(out);
}
async function snapshot(dbPath, dir, name) {
  const temp = fs.mkdtempSync(join(dir, ".backup-"));
  try {
    const raw = join(temp, "copy.db"),
      archive = join(temp, "copy.gz");
    const db = new DatabaseSync(dbPath, { readOnly: true, timeout: 5000 });
    try {
      await backup(db, raw);
    } finally {
      db.close();
    }
    check(raw);
    await pipeline(
      fs.createReadStream(raw),
      createGzip(),
      fs.createWriteStream(archive, { mode: 0o600, flush: true }),
    );
    fs.unlinkSync(raw);
    await unpack(archive, raw);
    fs.renameSync(archive, join(dir, name));
    console.log("Verified", name);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
function noSidecars(file) {
  for (const suffix of ["-wal", "-shm", "-journal"])
    if (fs.existsSync(file + suffix))
      throw Error("SQLite sidecar found; manual review required: " + file + suffix);
}
export async function run({ file, dir, service, now = new Date() }, action, name) {
  if (action === "backup") {
    const day = now.toLocaleDateString("sv-SE", { timeZone: "Europe/Helsinki" });
    await snapshot(file, dir, "impivaara-" + day + ".db.gz");
    const files = fs
      .readdirSync(dir)
      .filter((n) => daily.test(n))
      .sort();
    for (const old of files.slice(0, -14)) fs.unlinkSync(join(dir, old));
    return;
  }
  if (
    !["verify", "restore"].includes(action) ||
    !name ||
    !(daily.test(name) || safety.test(name))
  )
    throw Error("Usage: backup | verify FILE | restore FILE (basename only)");
  const temp = fs.mkdtempSync(
    join(action === "verify" ? dir : dirname(file), ".restore-"),
  );
  const staged = join(temp, "candidate.db"),
    previous = join(temp, "original.db");
  let keep = false;
  try {
    await unpack(join(dir, name), staged);
    if (action === "verify") {
      console.log("Restore check OK", name);
      return;
    }
    // Never reactivate sessions or previously consumed recovery codes.
    const db = new DatabaseSync(staged);
    try {
      db.exec("DELETE FROM sessions");
      if (
        db
          .prepare("SELECT 1 FROM pragma_table_info('users') WHERE name='recovery_hash'")
          .get()
      )
        db.exec("UPDATE users SET recovery_hash=NULL WHERE recovery_hash IS NOT NULL");
    } finally {
      db.close();
    }
    check(staged);
    noSidecars(staged);
    service.owner(staged);
    service.stop();
    let replaced = false;
    try {
      noSidecars(file);
      const saved =
        "before-restore-" + now.toISOString().replace(/[:.]/g, "-") + ".db.gz";
      await snapshot(file, dir, saved);
      fs.linkSync(file, previous);
      fs.renameSync(staged, file);
      replaced = true;
      await service.startHealthy();
      console.log("Restored", name);
    } catch (error) {
      if (replaced) {
        keep = true;
        service.stop();
        noSidecars(file);
        fs.renameSync(previous, file);
        keep = false;
      }
      await service.startHealthy();
      throw error;
    }
  } finally {
    if (keep) console.error("Manual recovery needed. Original:", previous);
    else fs.rmSync(temp, { recursive: true, force: true });
  }
}
const ctl = (action) =>
  execFileSync("/usr/bin/systemctl", [action, "impivaara.service"], { stdio: "inherit" });
if (import.meta.main) {
  process.umask(0o077);
  const service = {
    owner: (path) => execFileSync("/usr/bin/chown", ["impivaara:impivaara", path]),
    stop: () => ctl("stop"),
    async startHealthy() {
      ctl("start");
      for (let i = 0; i < 20; i++) {
        await delay(500);
        try {
          const res = await fetch("http://127.0.0.1:3000/api/v1/health", {
            signal: AbortSignal.timeout(1500),
          });
          const body = await res.json();
          if (res.ok && body.status === "ok" && body.database === "ok") return;
        } catch {
          continue;
        }
      }
      throw Error("Impivaara health check failed");
    },
  };
  await run(
    { file: "/var/lib/impivaara/impivaara.db", dir: "/var/backups/impivaara", service },
    ...process.argv.slice(2),
  );
}
