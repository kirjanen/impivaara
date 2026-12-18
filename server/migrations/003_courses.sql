CREATE TABLE courses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 80),
  map_id INTEGER NOT NULL REFERENCES maps(id),
  course_seed TEXT NOT NULL CHECK(length(course_seed) BETWEEN 1 AND 20 AND course_seed NOT GLOB '*[^0-9]*'),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(map_id, course_seed)
) STRICT;

CREATE TABLE attempts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  course_id INTEGER NOT NULL REFERENCES courses(id),
  mode TEXT NOT NULL CHECK(mode IN ('competition','practice')),
  status TEXT NOT NULL DEFAULT 'started' CHECK(status IN ('started','retired','finished')),
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  CHECK((status='started') = (ended_at IS NULL))
) STRICT;

CREATE UNIQUE INDEX first_attempt ON attempts(user_id,course_id) WHERE mode='competition';
CREATE INDEX attempts_by_course ON attempts(course_id,user_id);

-- Private seeds are generated once per database, never shipped with the game.
INSERT INTO maps(seed,generator_version) VALUES (CAST(abs(random()) AS TEXT),1);
INSERT INTO courses(name,map_id,course_seed)
VALUES ('Iltarastit 1',last_insert_rowid(),CAST(abs(random()) AS TEXT));
INSERT INTO maps(seed,generator_version) VALUES (CAST(abs(random()) AS TEXT),1);
INSERT INTO courses(name,map_id,course_seed)
VALUES ('Iltarastit 2',last_insert_rowid(),CAST(abs(random()) AS TEXT));
