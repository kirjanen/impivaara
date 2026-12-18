ALTER TABLE courses ADD COLUMN race_date TEXT;
CREATE UNIQUE INDEX one_course_per_day ON courses(race_date);

CREATE TABLE results (
  attempt_id INTEGER PRIMARY KEY REFERENCES attempts(id),
  elapsed_ms INTEGER NOT NULL CHECK(elapsed_ms > 0),
  distance REAL NOT NULL CHECK(distance > 0),
  route BLOB NOT NULL
) STRICT;
