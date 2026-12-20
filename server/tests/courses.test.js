import { gzipSync } from "node:zlib";
import { expireRoutes } from "../src/results.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

async function setup(t) {
  const app = createApp({ filename: ":memory:" });
  t.after(() => app.close());
  function call(cookie, path, payload) {
    return app.inject({
      url: "/api/v1/" + path,
      method: payload ? "POST" : "GET",
      headers: { cookie, "x-impivaara": "1" },
      payload,
    });
  }
  async function player(username) {
    const result = await call("", "auth/register", {
      username,
      password: "a long test phrase 2026",
      termsVersion: "1",
    });
    assert.equal(result.statusCode, 201);
    return result.headers["set-cookie"].split(";")[0];
  }
  const user = await player("Runner1");
  const start = (cookie, mode = "competition", generatorVersion = 1) =>
    call(cookie, "courses/1/start", { mode, generatorVersion });
  return { app, call, user, player, start };
}

test("Seeds are private until an authenticated first start; attempts are per user", async (t) => {
  const { app, call, user, player, start } = await setup(t);
  assert.equal((await call("", "courses")).statusCode, 401);
  assert.equal((await start("")).statusCode, 401);
  const list = await call(user, "courses");
  assert.equal(list.statusCode, 200, list.body);
  assert.equal(list.headers["cache-control"], "no-store");
  assert.deepEqual(
    list.json().courses.find((c) => c.id === 1),
    { id: 1, name: "Iltarastit 1", generatorVersion: 1, firstAttempt: null },
  );
  assert.equal((await start(user, "practice")).statusCode, 409);
  assert.equal((await start(user, "competition", 99)).statusCode, 409);
  const starts = await Promise.all([start(user), start(user)]);
  assert.deepEqual(starts.map((r) => r.statusCode).sort(), [201, 409]);
  const a = starts.find((r) => r.statusCode === 201).json();
  assert.equal(a.mode, "competition");
  assert.equal(app.db.prepare("SELECT count(*) n FROM attempts").get().n, 1);
  const other = await player("Runner2");
  const b = (await start(other)).json();
  assert.equal(a.mapSeed, b.mapSeed);
  assert.equal(a.courseSeed, b.courseSeed);
  assert.notEqual(a.attemptId, b.attemptId);
  const path = "attempts/" + a.attemptId;
  assert.equal((await call(other, path + "/finish", {})).statusCode, 404);
  assert.equal((await call(user, path + "/retire", {})).json().status, "retired");
  assert.equal((await call(user, path + "/finish", {})).statusCode, 409);
  assert.equal((await start(user)).statusCode, 409);
  const practice = (await start(user, "practice")).json();
  assert.equal(practice.mode, "practice");
  assert.equal(practice.courseSeed, a.courseSeed);
  assert.equal(
    (await call(user, "attempts/" + practice.attemptId + "/finish", {})).json().status,
    "finished",
  );
  assert.equal(
    (await call(user, "courses")).json().courses.find((c) => c.id === 1).firstAttempt,
    "retired",
  );
  assert.equal(
    (await call(other, "attempts/" + b.attemptId + "/finish", {})).json().status,
    "finished",
  );
  assert.equal((await start(other)).statusCode, 409);
});

test("Archived courses reject starts and retain their history", async (t) => {
  const { app, user, start, call } = await setup(t);
  const attempt = (await start(user)).json();
  app.db.exec("UPDATE courses SET active=0 WHERE id=1");
  assert.equal(
    (await call(user, "courses")).json().courses.some((c) => c.id === 1),
    false,
  );
  assert.equal((await start(user, "practice")).statusCode, 404);
  assert.equal(
    (await call(user, "attempts/" + attempt.attemptId + "/finish", {})).statusCode,
    200,
  );
  app.db.exec("UPDATE courses SET active=1 WHERE id=1");
  assert.equal((await start(user)).statusCode, 409);
});

import { raceDays, dailyCourses } from "../src/calendar.js";
import { elevation } from "../../src/terrain/Elevation.js";
import { Course } from "../../src/orienteering/Course.js";

test("Seven local dates roll across Finnish midnight and the daylight saving change", async (t) => {
  const { app } = await setup(t);
  const before = Date.parse("2026-03-29T20:59:59Z");
  assert.equal(raceDays(before)[5], "2026-03-29");
  assert.equal(raceDays(before + 1000)[5], "2026-03-30");
  const current = dailyCourses(app.db, 1, before);
  const next = dailyCourses(app.db, 1, before + 1000);
  assert.deepEqual(
    current.slice(1).map((c) => c.id),
    next.slice(0, 6).map((c) => c.id),
  );
  assert.deepEqual(
    next.map((c) => c.state),
    ["closed", "open", "open", "open", "open", "open", "upcoming"],
  );
});

test("Daily starts respect the window, results and ties are ranked by game time", async (t) => {
  const { app, call, user, player } = await setup(t);
  const list = (await call(user, "daily")).json().courses;
  assert.equal(list.length, 7);
  const start = (id, runner = user, mode = "competition") =>
    call(runner, "courses/" + id + "/start", { mode, generatorVersion: 1 });
  for (const c of [list[0], list[6]]) assert.equal((await start(c.id)).statusCode, 409);
  const id = list[5].id;
  const attempt = (await start(id)).json();
  assert.equal((await start(id)).statusCode, 409);
  assert.equal((await start(id, user, "practice")).statusCode, 409);
  const path = "attempts/" + attempt.attemptId + "/finish";
  assert.equal((await call(user, path, {})).statusCode, 400);
  const course = new Course(elevation(attempt.mapSeed), 0, attempt.courseSeed);
  const route = [[course.start.x, course.start.z]];
  let distance = 0;
  for (const p of course.flags.slice(1)) {
    const [x, z] = route.at(-1);
    const length = Math.hypot(p.x - x, p.z - z);
    distance += length;
    const n = Math.ceil(length / 10);
    for (let i = 1; i <= n; i++)
      route.push([x + ((p.x - x) * i) / n, z + ((p.z - z) * i) / n]);
  }
  const splits = course.flags
    .slice(1)
    .map((p, i) => ({ elapsed: 300000 * (i + 1), distance: distance / 5 }));
  const result = { route, distance, rocks: [], elapsed: 1500000, splits };
  assert.equal(
    (await call(user, path, { ...result, splits: splits.slice(1) })).statusCode,
    400,
  );
  assert.equal(
    (
      await call(user, path, {
        ...result,
        splits: splits.map((s) => ({ ...s, distance: 1 })),
      })
    ).statusCode,
    400,
  );
  assert.equal((await call(user, path, result)).statusCode, 200);
  await call(user, path, { ...result, elapsed: 1 });
  for (const username of ["Faster", "Equal"]) {
    const runner = await player(username);
    const other = (await start(id, runner)).json();
    assert.equal(
      (
        await call(runner, "attempts/" + other.attemptId + "/finish", {
          ...result,
          elapsed: 1200000,
          splits: splits.map((s) => ({ ...s, elapsed: s.elapsed * 0.8 })),
        })
      ).statusCode,
      200,
    );
  }
  // Simulate a result submitted by an older server after migration.
  app.db
    .prepare("UPDATE results SET ascent=NULL,pioneer=0 WHERE attempt_id=?")
    .run(attempt.attemptId);
  const { results: rows, splits: legs } = (
    await call(user, "courses/" + id + "/results")
  ).json();
  assert.equal(legs.length, 15);
  assert.deepEqual(
    legs.filter((s) => s.leg === 2).map((s) => [s.legRank, s.legTime, s.overallRank]),
    [
      [1, 240000, 1],
      [1, 240000, 1],
      [3, 300000, 3],
    ],
  );
  assert.equal(legs.at(-1).finish, 1);
  assert.ok(Number.isFinite(rows[2].ascent));
  assert.equal(rows[2].ascent, rows[0].ascent);
  assert.deepEqual(
    rows.map((r) => r.rank),
    [1, 1, 3],
  );
  assert.equal(rows[2].elapsed, result.elapsed);
  assert.deepEqual(
    rows.map((r) => r.pioneer),
    [0, 0, 1],
  );
  assert.ok(rows.every((r) => !r.medal && !r.lowest && !r.shortest));
  const totals = async () => (await call(user, "achievements")).json();
  assert.equal((await totals()).players[0].stars, 1);
  app.db.prepare("UPDATE courses SET race_date='2000-01-01' WHERE id=?").run(list[0].id);
  app.db.prepare("UPDATE courses SET race_date=? WHERE id=?").run(list[0].date, id);
  assert.equal(expireRoutes(app.db), 0);
  const final = await totals();
  assert.deepEqual(
    final.players.map((p) => [p.gold, p.silver, p.bronze, p.stars]),
    [
      [1, 0, 0, 2],
      [1, 0, 0, 2],
      [0, 0, 1, 3],
    ],
  );
  assert.deepEqual(await totals(), final);
  assert.deepEqual(
    (await call(user, "attempts/" + attempt.attemptId + "/route")).json().route,
    route,
  );
  app.db.prepare("UPDATE courses SET race_date='2000-01-02' WHERE id=?").run(id);
  assert.equal(expireRoutes(app.db), 3);
  assert.equal(expireRoutes(app.db), 0);
  assert.equal(app.db.prepare("SELECT sum(length(route)) n FROM results").get().n, 0);
  assert.equal(
    (await call(user, "attempts/" + attempt.attemptId + "/route")).statusCode,
    404,
  );
  assert.deepEqual(await totals(), final);
  const history = (await call(user, "courses/" + id + "/results")).json();
  assert.deepEqual(history.splits, legs);
  assert.deepEqual(
    history.results.map((r) => [r.elapsed, r.distance, r.ascent]),
    rows.map((r) => [r.elapsed, r.distance, r.ascent]),
  );
  assert.equal((await call("", "courses/" + id + "/results")).statusCode, 401);
  const retired = (await start(list[1].id)).json();
  await call(user, "attempts/" + retired.attemptId + "/retire", {
    splits: splits.slice(0, 2),
  });
  const partial = (await call(user, "courses/" + list[1].id + "/results")).json().splits;
  assert.deepEqual(
    partial.map((s) => [s.leg, s.status]),
    [
      [1, "retired"],
      [2, "retired"],
    ],
  );
  assert.equal((await totals()).players.find((p) => p.id === final.playerId).starts, 2);
  assert.equal((await start(list[1].id)).statusCode, 409);
  assert.deepEqual(
    (await call(user, "courses/" + list[1].id + "/results")).json().results,
    [],
  );
});

test("Tracks unlock only after the viewer finishes or retires in this race, or it closes", async (t) => {
  const { app, call, user, player } = await setup(t);
  const viewer = await player("Viewer");
  const spectator = await player("Spectator");
  const list = (await call(user, "daily")).json().courses;
  const id = list[5].id;
  const start = async (cookie, course = id) =>
    (
      await call(cookie, "courses/" + course + "/start", {
        mode: "competition",
        generatorVersion: 1,
      })
    ).json().attemptId;
  const winner = await start(user);
  app.db
    .prepare("UPDATE attempts SET status='finished',ended_at=? WHERE id=?")
    .run(Date.now(), winner);
  const route = [
    [10, 20],
    [30, 40],
  ];
  app.db
    .prepare(
      "INSERT INTO results(attempt_id,elapsed_ms,distance,route,ascent,pioneer) VALUES(?,50000,100,?,2,1)",
    )
    .run(winner, gzipSync(JSON.stringify({ route, rocks: [] })));
  async function check(cookie, allowed) {
    const standings = (await call(cookie, "courses/" + id + "/results")).json();
    assert.equal(standings.results.length, 1);
    assert.equal(standings.canViewRoutes, allowed);
    const response = await call(cookie, "attempts/" + winner + "/route");
    assert.equal(response.statusCode, allowed ? 200 : 403);
    if (allowed) assert.deepEqual(response.json().route, route);
    else assert.deepEqual(response.json(), { error: "route_locked" });
  }
  await check(user, true);
  await check(viewer, false);
  const other = await start(viewer, list[4].id);
  await call(viewer, "attempts/" + other + "/retire", {});
  await check(viewer, false);
  const mine = await start(viewer);
  await check(viewer, false);
  await call(viewer, "attempts/" + mine + "/retire", {});
  await check(viewer, true);
  await check(spectator, false);
  app.db.prepare("UPDATE courses SET race_date='2000-01-01' WHERE id=?").run(list[0].id);
  app.db.prepare("UPDATE courses SET race_date=? WHERE id=?").run(list[0].date, id);
  await check(spectator, true);
});
