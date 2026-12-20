import { courses } from "./courses.js";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { argon2, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { exportPlayer, erasePlayer } from "./privacy.js";

const derive = promisify(argon2);
const lifetime = 7 * 24 * 3600;
const cookieName = "impivaara_session";
const digest = (token) => createHash("sha256").update(token).digest("hex");
const dummySalt = randomBytes(16);

function hashPassword(password, salt) {
  return derive("argon2id", {
    message: password,
    nonce: salt,
    memory: 19456,
    passes: 2,
    parallelism: 1,
    tagLength: 32,
  });
}

export async function auth(app, { secureCookies, cookiePath }) {
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  const db = app.db;
  const options = {
    path: cookiePath,
    httpOnly: true,
    sameSite: "strict",
    secure: secureCookies,
  };
  const find = db.prepare(
    "SELECT id,username,password_hash,salt FROM users WHERE username_key=?",
  );
  const insert = db.prepare(
    "INSERT INTO users(username,username_key,password_hash,salt) VALUES(?,?,?,?) ON CONFLICT(username_key) DO NOTHING RETURNING id,username",
  );
  const lookup = db.prepare(
    "SELECT users.id,username FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires_at>?",
  );
  const remove = db.prepare("DELETE FROM sessions WHERE token_hash=? OR expires_at<=?");
  const store = db.prepare(
    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
  );
  const current = (request) => digest(request.cookies[cookieName] ?? "");
  const purge = db.prepare("DELETE FROM sessions WHERE expires_at<=?");
  purge.run(Date.now());
  const timer = setInterval(() => {
    try {
      purge.run(Date.now());
    } catch {
      app.log.error("Session cleanup failed");
    }
  }, 3600000);
  timer.unref();
  app.addHook("onClose", async () => clearInterval(timer));
  app.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (
      request.method === "POST" &&
      (request.headers["x-impivaara"] !== "1" ||
        (request.headers["sec-fetch-site"] &&
          request.headers["sec-fetch-site"] !== "same-origin"))
    ) {
      return reply.code(403).send({ error: "forbidden" });
    }
  });

  const getUser = (request) => lookup.get(current(request), Date.now()) ?? null;
  app.register(courses, { getUser });
  app.get("/me", async (request) => ({ user: getUser(request) }));

  const credentials = db.prepare("SELECT salt,password_hash FROM users WHERE id=?");
  for (const action of ["export", "delete"]) {
    app.post(
      "/account/" + action,
      {
        bodyLimit: 4096,
        config: { rateLimit: { max: 5, timeWindow: 60000 } },
      },
      async (request, reply) => {
        const user = getUser(request);
        if (!user) return reply.code(401).send({ error: "sign_in_required" });
        const { password, username } = request.body ?? {};
        if (
          username !== user.username ||
          typeof password !== "string" ||
          !password ||
          password.length > 128
        )
          return reply.code(400).send({ error: "invalid_input" });
        const { salt, password_hash } = credentials.get(user.id);
        const hash = await hashPassword(password, salt);
        if (!timingSafeEqual(hash, password_hash) || getUser(request)?.id !== user.id)
          return reply.code(401).send({ error: "invalid_credentials" });
        if (action === "export") {
          reply.header("Content-Disposition", 'attachment; filename="impivaara.json"');
          return exportPlayer(db, user.id);
        }
        erasePlayer(db, user.id);
        reply.clearCookie(cookieName, options);
        return { user: null };
      },
    );
  }

  app.post("/auth/logout", async (request, reply) => {
    remove.run(current(request), Date.now());
    reply.clearCookie(cookieName, options);
    return { user: null };
  });

  for (const mode of ["register", "login"]) {
    const register = mode === "register";
    app.post(
      "/auth/" + mode,
      {
        bodyLimit: 4096,
        config: { rateLimit: { max: register ? 5 : 12, timeWindow: 60000 } },
      },
      async (request, reply) => {
        const { username: input, password } = request.body ?? {};
        if (typeof input !== "string" || typeof password !== "string")
          return reply.code(400).send({ error: "invalid_input" });
        const username = input.trim().normalize("NFC");
        if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(username))
          return reply.code(400).send({ error: "invalid_username" });
        if (
          !password ||
          password.length > 128 ||
          (register && (Array.from(password).length < 15 || !password.trim()))
        )
          return reply.code(400).send({ error: "invalid_password" });
        const key = username.toLowerCase();
        const account = register ? null : find.get(key);
        const salt = register ? randomBytes(16) : (account?.salt ?? dummySalt);
        const hash = await hashPassword(password, salt);
        if (!register && (!account || !timingSafeEqual(hash, account.password_hash)))
          return reply.code(401).send({ error: "invalid_credentials" });

        const token = randomBytes(32).toString("base64url");
        const now = Date.now();
        db.exec("BEGIN IMMEDIATE");
        let user;
        try {
          // A deletion may have completed while Argon2 was running.
          if (
            !register &&
            !Buffer.from(credentials.get(account.id)?.password_hash ?? []).equals(
              account.password_hash,
            )
          ) {
            db.exec("ROLLBACK");
            return reply.code(401).send({ error: "invalid_credentials" });
          }
          user = register ? insert.get(username, key, hash, salt) : account;
          if (!user) {
            db.exec("ROLLBACK");
            return reply.code(409).send({ error: "username_taken" });
          }
          remove.run(current(request), now);
          store.run(digest(token), user.id, now + lifetime * 1000);
          db.exec("COMMIT");
        } catch (error) {
          if (db.isTransaction) db.exec("ROLLBACK");
          throw error;
        }
        reply.setCookie(cookieName, token, { ...options, maxAge: lifetime });
        return reply
          .code(register ? 201 : 200)
          .send({ user: { id: user.id, username: user.username } });
      },
    );
  }
}
