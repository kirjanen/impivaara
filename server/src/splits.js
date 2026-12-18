// The current generator places K, four intermediate flags and the finish.
const legs = 5;

export function validSplits(splits, result) {
  if (!Array.isArray(splits) || (result ? splits.length !== legs : splits.length >= legs))
    return false;
  let previous = 0,
    total = 0;
  for (const split of splits) {
    const { elapsed, distance } = split ?? {};
    if (
      !Number.isFinite(elapsed) ||
      elapsed <= previous ||
      elapsed > Number.MAX_SAFE_INTEGER ||
      !Number.isFinite(distance) ||
      distance < 0 ||
      distance > (elapsed - previous) * 0.012 + 5
    )
      return false;
    previous = elapsed;
    total += distance;
  }
  return (
    !result ||
    (Math.floor(previous) === result.elapsed && Math.abs(total - result.distance) < 0.01)
  );
}

export function splitQuery(db) {
  return db.prepare(`WITH times AS (
 SELECT s.leg,u.username,a.status,s.distance,s.elapsed_ms AS elapsed,
 s.elapsed_ms-lag(s.elapsed_ms,1,0) OVER(PARTITION BY a.id ORDER BY s.leg) AS legTime
 FROM splits s JOIN attempts a ON a.id=s.attempt_id JOIN users u ON u.id=a.user_id
 WHERE a.course_id=? AND a.mode='competition' AND a.status IN ('finished','retired'))
 SELECT *,leg=${legs} AS finish,
 rank() OVER(PARTITION BY leg ORDER BY CAST(legTime/10 AS INTEGER)) AS legRank,
 rank() OVER(PARTITION BY leg ORDER BY CAST(elapsed/10 AS INTEGER)) AS overallRank
 FROM times ORDER BY leg,legTime,username`);
}
