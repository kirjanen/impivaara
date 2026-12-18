import { openDatabase } from "./database.js";
const db = openDatabase();
try {
  console.log(
    "Database ready, schema version",
    db.prepare("SELECT max(version) AS version FROM schema_migrations").get().version,
  );
} finally {
  db.close();
}
