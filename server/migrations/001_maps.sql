CREATE TABLE maps (
  id INTEGER PRIMARY KEY,
  seed TEXT NOT NULL CHECK (length(trim(seed)) > 0),
  generator_version INTEGER NOT NULL CHECK (generator_version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (seed, generator_version)
) STRICT;
