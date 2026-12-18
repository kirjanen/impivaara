CREATE TABLE splits (
  attempt_id INTEGER NOT NULL REFERENCES attempts(id),
  leg INTEGER NOT NULL CHECK(leg > 0),
  elapsed_ms REAL NOT NULL CHECK(elapsed_ms > 0),
  distance REAL NOT NULL CHECK(distance >= 0),
  PRIMARY KEY(attempt_id,leg)
) STRICT;
