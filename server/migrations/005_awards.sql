ALTER TABLE courses ADD COLUMN awarded INTEGER NOT NULL DEFAULT 0;
ALTER TABLE results ADD COLUMN ascent REAL;
ALTER TABLE results ADD COLUMN medal INTEGER CHECK(medal BETWEEN 1 AND 3);
ALTER TABLE results ADD COLUMN pioneer INTEGER NOT NULL DEFAULT 0;
ALTER TABLE results ADD COLUMN lowest INTEGER NOT NULL DEFAULT 0;
ALTER TABLE results ADD COLUMN shortest INTEGER NOT NULL DEFAULT 0;

UPDATE results SET pioneer=1 WHERE attempt_id IN (
  SELECT id FROM (
    SELECT a.id, row_number() OVER (PARTITION BY a.course_id ORDER BY a.ended_at,a.id) AS arrival
    FROM attempts a JOIN results r ON r.attempt_id=a.id
    WHERE a.mode='competition' AND a.status='finished'
  ) WHERE arrival=1
);
CREATE INDEX pending_awards ON courses(race_date) WHERE awarded=0;
