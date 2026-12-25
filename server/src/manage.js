import { generatorVersion as currentVersion } from "../../src/seeds.js";
import { randomBytes } from "node:crypto";
import { openDatabase } from "./database.js";

const [action, value, ...args] = process.argv.slice(2);
const seed = () => randomBytes(8).readBigUInt64BE().toString();
const db = openDatabase();
try {
  if (action === "list") {
    console.table(
      db
        .prepare(
          "SELECT id,name,active FROM courses WHERE race_date IS NULL AND map_id IN (SELECT id FROM maps WHERE generator_version=?) ORDER BY id",
        )
        .all(currentVersion),
    );
  } else if (action === "add" && value?.trim()) {
    const [mapSeed = seed(), courseSeed = seed()] = args;
    if (![mapSeed, courseSeed].every((s) => /^\d{1,20}$/.test(s)))
      throw new Error("Expected numeric seeds (1-20 digits)");
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(
        "INSERT INTO maps(seed,generator_version) VALUES (?,?) ON CONFLICT DO NOTHING",
      ).run(mapSeed, currentVersion);
      const row = db
        .prepare(
          "INSERT INTO courses(name,map_id,course_seed) SELECT ?,id,? FROM maps WHERE seed=? AND generator_version=? RETURNING id,name",
        )
        .get(value.trim(), courseSeed, mapSeed, currentVersion);
      db.exec("COMMIT");
      console.log(row);
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  } else if (["archive", "restore"].includes(action) && value) {
    const row = db
      .prepare(
        "UPDATE courses SET active=? WHERE id=? AND race_date IS NULL AND map_id IN (SELECT id FROM maps WHERE generator_version=?) RETURNING id,name,active",
      )
      .get(Number(action === "restore"), value, currentVersion);
    if (!row) throw new Error("Unknown course");
    console.log(row);
  } else
    throw new Error(
      "Use list, add NAME [MAP_SEED COURSE_SEED], archive ID or restore ID",
    );
} finally {
  db.close();
}
