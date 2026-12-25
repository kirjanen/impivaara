-- Keep original courses, dates, attempts and results under their existing IDs.
DROP INDEX one_course_per_day;
CREATE UNIQUE INDEX one_active_course_per_day ON courses(race_date) WHERE active=1;

-- Recreate active standalone courses with new IDs. Daily courses are generated on demand.
INSERT INTO maps(seed,generator_version)
SELECT DISTINCT m.seed,2 FROM maps m JOIN courses c ON c.map_id=m.id
WHERE m.generator_version=1 AND c.active=1 AND c.race_date IS NULL
ON CONFLICT(seed,generator_version) DO NOTHING;

INSERT INTO courses(name,map_id,course_seed)
SELECT c.name,n.id,c.course_seed FROM courses c
JOIN maps m ON m.id=c.map_id JOIN maps n ON n.seed=m.seed AND n.generator_version=2
WHERE m.generator_version=1 AND c.active=1 AND c.race_date IS NULL ORDER BY c.id;

UPDATE courses SET active=0 WHERE map_id IN (SELECT id FROM maps WHERE generator_version=1);
