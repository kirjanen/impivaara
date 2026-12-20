import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { gzipSync } from "node:zlib";

const credentials = {
  username: "Mänty-7",
  password: "a long test phrase 2026",
  termsVersion: "1",
};
function setup(t, production = false) {
  const app = createApp({ filename: ":memory:", production, secureCookies: true });
  t.after(() => app.close());
  const post = (route, payload = credentials, cookie = "") =>
    app.inject({
      method: "POST",
      url: "/api/v1/auth/" + route,
      headers: { "x-impivaara": "1", cookie },
      payload,
    });
  const me = async (cookie) =>
    (await app.inject({ url: "/api/v1/me", headers: { cookie } })).json().user;
  return { app, post, me };
}
const session = (response) => response.headers["set-cookie"].split(";")[0];

test("Registration records terms and only a digest of a single-use recovery code", async (t) => {
  const { app, post, me } = setup(t);
  for (const termsVersion of [undefined, "0"])
    assert.equal(
      (await post("register", { ...credentials, termsVersion })).statusCode,
      400,
    );
  const registered = await post("register");
  const { recoveryCode } = registered.json();
  const row = app.db
    .prepare("SELECT recovery_hash,terms_version,terms_accepted_at FROM users")
    .get();
  assert.equal(row.terms_version, "1");
  assert.ok(row.terms_accepted_at > 0);
  assert.notEqual(row.recovery_hash, recoveryCode);
  const cookie = session(registered);
  const other = session(await post("login"));
  const newPassword = "a different long test phrase";
  const body = { username: credentials.username, recoveryCode, newPassword };
  assert.equal(
    (await post("recover", { ...body, newPassword: "short" })).statusCode,
    400,
  );
  assert.equal(
    (await post("recover", { ...body, recoveryCode: "x".repeat(32) })).statusCode,
    401,
  );
  assert.ok(await me(cookie));
  const responses = await Promise.all([post("recover", body), post("recover", body)]);
  assert.deepEqual(responses.map((r) => r.statusCode).sort(), [200, 401]);
  const result = responses.find((r) => r.statusCode === 200);
  assert.notEqual(result.json().recoveryCode, recoveryCode);
  assert.equal(result.headers["cache-control"], "no-store");
  assert.equal((await post("recover", body)).statusCode, 401);
  assert.equal(await me(cookie), null);
  assert.equal(await me(other), null);
  assert.equal((await post("login")).statusCode, 401);
  assert.equal(
    (await post("login", { ...credentials, password: newPassword })).statusCode,
    200,
  );
});

test("Legacy players can issue a code, replace it and change password", async (t) => {
  const { app, post, me } = setup(t);
  const cookie = session(await post("register"));
  app.db.exec(
    "UPDATE users SET recovery_hash=NULL,terms_version=NULL,terms_accepted_at=NULL",
  );
  const call = (path, payload = credentials) =>
    app.inject({
      method: "POST",
      url: "/api/v1/account/" + path,
      headers: { cookie, "x-impivaara": "1" },
      payload,
    });
  const newPassword = "replacement test password";
  for (const path of ["recovery-code", "password"])
    assert.equal(
      (await call(path, { ...credentials, password: "wrong", newPassword })).statusCode,
      401,
    );
  const old = (await call("recovery-code")).json().recoveryCode;
  const next = (await call("recovery-code")).json().recoveryCode;
  assert.match(old, /^[\w-]{32}$/);
  assert.notEqual(old, next);
  const recover = (recoveryCode) =>
    post("recover", { username: credentials.username, newPassword, recoveryCode });
  assert.equal((await recover(old)).statusCode, 401);
  const result = await call("password", { ...credentials, newPassword });
  assert.equal(result.statusCode, 200);
  assert.match(result.json().recoveryCode, /^[\w-]{32}$/);
  assert.equal(await me(cookie), null);
  assert.equal((await recover(next)).statusCode, 401);
  assert.equal((await post("login")).statusCode, 401);
  assert.equal(
    (await post("login", { ...credentials, password: newPassword })).statusCode,
    200,
  );
});

test("Private export and permanent erasure are limited to the authenticated player", async (t) => {
  const { app, post, me } = setup(t, true);
  const first = session(await post("register"));
  const second = session(await post("login"));
  const other = session(await post("register", { ...credentials, username: "Other" }));
  const db = app.db;
  for (const id of [1, 2]) {
    db.prepare(
      "INSERT INTO attempts(id,user_id,course_id,mode,status,started_at,ended_at) VALUES(?,?,1,'competition','finished',1,2)",
    ).run(id, id);
    db.prepare(
      "INSERT INTO results(attempt_id,elapsed_ms,distance,route) VALUES(?,1,1,?)",
    ).run(id, gzipSync(JSON.stringify({ route: [[id, 2]], rocks: [] })));
    db.prepare("INSERT INTO splits VALUES(?,1,1,1)").run(id);
  }
  const call = (action, cookie = first, payload = credentials, site = "same-origin") =>
    app.inject({
      method: "POST",
      url: "/api/v1/account/" + action,
      headers: { cookie, "x-impivaara": "1", "sec-fetch-site": site },
      payload,
    });
  for (const action of ["export", "delete"]) {
    assert.equal((await call(action, "")).statusCode, 401);
    assert.equal(
      (await call(action, first, { ...credentials, password: "wrong" })).statusCode,
      401,
    );
    assert.equal((await call(action, other)).statusCode, 400);
    assert.equal((await call(action, first, credentials, "cross-site")).statusCode, 403);
  }
  const data = await call("export");
  assert.equal(data.headers["cache-control"], "no-store");
  assert.doesNotMatch(data.body, /password|salt|token|Other|seed|recovery/i);
  assert.equal(data.json().attempts.length, 1);
  assert.deepEqual(data.json().attempts[0].route, [[1, 2]]);
  assert.equal(data.json().attempts[0].splits.length, 1);
  const deleted = await call("delete");
  assert.equal(deleted.statusCode, 200);
  assert.match(deleted.headers["set-cookie"], /Path=\/impivaara\/api;/);
  assert.equal(await me(first), null);
  assert.equal(await me(second), null);
  assert.equal((await me(other)).username, "Other");
  for (const table of ["users", "sessions", "attempts", "results", "splits"])
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM " + table).get().n, 1);
  assert.equal(db.prepare("SELECT attempt_id FROM results").get().attempt_id, 2);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});

test("New account, session rotation, login and logout", async (t) => {
  const { app, post, me } = setup(t);
  const result = await post("register");
  assert.equal(result.statusCode, 201, result.body);
  const user = { id: 1, username: credentials.username };
  assert.deepEqual(result.json().user, user);
  assert.match(result.json().recoveryCode, /^[\w-]{32}$/);
  assert.equal(result.headers["cache-control"], "no-store");
  const header = result.headers["set-cookie"];
  for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/api"])
    assert.ok(header.includes(flag));
  const first = session(result);
  assert.deepEqual(await me(first), user);
  assert.equal(await me(""), null);
  const row = app.db
    .prepare(
      "SELECT password_hash,salt,token_hash FROM users JOIN sessions ON users.id=sessions.user_id",
    )
    .get();
  assert.equal(row.password_hash.length, 32);
  assert.equal(row.salt.length, 16);
  assert.notEqual(row.token_hash, first.split("=")[1]);
  const lower = { ...credentials, username: "mänty-7" };
  assert.equal((await post("register", lower)).statusCode, 409);
  const wrong = await post("login", { ...lower, password: "wrong" });
  assert.equal(wrong.statusCode, 401);
  assert.deepEqual(
    wrong.json(),
    (await post("login", { ...lower, username: "missing" })).json(),
  );
  const login = await post("login", lower, first);
  assert.equal(login.statusCode, 200);
  const next = session(login);
  assert.notEqual(first, next);
  assert.equal(await me(first), null);
  assert.deepEqual(await me(next), user);
  assert.equal((await post("logout", {}, next)).statusCode, 200);
  assert.equal(await me(next), null);
});

test("Production sets and clears sessions on the public API path", async (t) => {
  const { post } = setup(t, true);
  const registered = await post("register");
  const login = await post("login");
  const logout = await post("logout", {}, session(login));
  for (const response of [registered, login, logout]) {
    assert.match(response.headers["set-cookie"], /Path=\/impivaara\/api;/);
    assert.match(response.headers["set-cookie"], /Secure/);
  }
});

test("Expired sessions and deleted users have no access", async (t) => {
  const { app, post, me } = setup(t);
  const first = session(await post("register"));
  app.db.exec("UPDATE sessions SET expires_at=0");
  assert.equal(await me(first), null);
  const second = session(await post("login"));
  app.db.exec("DELETE FROM users");
  assert.equal(await me(second), null);
  assert.equal(app.db.prepare("SELECT count(*) n FROM sessions").get().n, 0);
});

test("Registration rejects invalid input, cross-site requests and excessive attempts", async (t) => {
  const { app, post } = setup(t);
  for (const headers of [{}, { "x-impivaara": "1", "sec-fetch-site": "cross-site" }]) {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: credentials,
      headers,
    });
    assert.equal(res.statusCode, 403);
  }
  for (const body of [
    { username: "" },
    { username: "<a>" },
    { password: "short" },
    { password: "x".repeat(129) },
    { username: 42 },
  ]) {
    const res = await post("register", { ...credentials, ...body });
    assert.equal(res.statusCode, 400);
  }
  assert.equal((await post("register")).statusCode, 429);
  assert.equal(app.db.prepare("SELECT count(*) n FROM users").get().n, 0);
});

test("Only a direct local production proxy separates client rate limits", async (t) => {
  for (const [production, peer, separate] of [
    [true, "127.0.0.1", true],
    [true, "192.0.2.1", false],
    [false, "127.0.0.1", false],
  ]) {
    const app = createApp({ filename: ":memory:", production });
    t.after(() => app.close());
    for (const [mode, limit] of [
      ["register", 5],
      ["login", 12],
    ]) {
      const send = (ip) =>
        app.inject({
          method: "POST",
          url: "/api/v1/auth/" + mode,
          remoteAddress: peer,
          headers: { "x-impivaara": "1", "x-forwarded-for": ip },
          payload: {},
        });
      for (let i = 0; i < limit; i++)
        assert.equal((await send("192.0.2.10")).statusCode, 400);
      assert.equal((await send("192.0.2.10")).statusCode, 429);
      assert.equal((await send("192.0.2.11")).statusCode, separate ? 400 : 429);
    }
  }
});
