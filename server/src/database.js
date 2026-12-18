import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

export function readMigrations() {
  const directory = resolve(root, "migrations");
  return readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => {
      if (!/^\d{3}_[a-z0-9_]+\.sql$/.test(name))
        throw new Error("Invalid migration name: " + name);
      const sql = readFileSync(resolve(directory, name), "utf8").replaceAll("\r\n", "\n");
      return { name, sql };
    });
}

export function migrate(db, migrations = readMigrations()) {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) STRICT`);
    const applied = db.prepare("SELECT * FROM schema_migrations ORDER BY version").all();
    if (applied.length > migrations.length)
      throw new Error("Database has unknown migrations");
    const record = db.prepare(
      "INSERT INTO schema_migrations (version,name,checksum) VALUES (?,?,?)",
    );
    for (const [index, { name, sql }] of migrations.entries()) {
      const version = index + 1;
      if (Number(name.slice(0, 3)) !== version)
        throw new Error("Unexpected migration order: " + name);
      const checksum = createHash("sha256").update(sql).digest("hex");
      const prior = applied[index];
      if (prior) {
        if (
          prior.version !== version ||
          prior.name !== name ||
          prior.checksum !== checksum
        )
          throw new Error("Migration history mismatch: " + name);
        continue;
      }
      db.exec(sql);
      record.run(version, name, checksum);
    }
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

export function openDatabase(filename = process.env.IMPIVAARA_DB || "data/impivaara.db") {
  const path = filename === ":memory:" ? filename : resolve(root, filename);
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec(
      "PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = FULL;",
    );
    migrate(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
