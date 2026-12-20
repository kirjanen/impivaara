import { auth } from "./auth.js";
import Fastify from "fastify";
import { openDatabase } from "./database.js";
import { isAbsolute } from "node:path";
import { DatabaseSync } from "node:sqlite";

// Only the explicit migration command may initialize a production database.
function productionDatabase(file) {
  if (!file || !isAbsolute(file))
    throw new Error("Set IMPIVAARA_DB to an absolute database path");
  const existing = new DatabaseSync(file, { readOnly: true });
  try {
    existing.prepare("SELECT id FROM users LIMIT 0").get();
    existing.prepare("SELECT version FROM schema_migrations LIMIT 1").get();
  } finally {
    existing.close();
  }
  return file;
}

export function createApp({
  filename,
  logger = false,
  production = process.env.NODE_ENV === "production",
  secureCookies = production,
} = {}) {
  // Caddy connects directly to the IPv4 loopback listener in production.
  const app = Fastify({
    logger,
    bodyLimit: 4096,
    requestTimeout: 30000,
    logController: new Fastify.LogController({ disableRequestLogging: true }),
    trustProxy: production
      ? (address, hop) => hop === 0 && address === "127.0.0.1"
      : false,
  });
  const db = openDatabase(
    production && filename !== ":memory:"
      ? productionDatabase(filename ?? process.env.IMPIVAARA_DB)
      : filename,
  );
  app.addHook("onRequest", async (_request, reply) => {
    reply.header("Cache-Control", "no-store");
    reply.header("X-Content-Type-Options", "nosniff");
  });
  app.setErrorHandler((error, request, reply) => {
    const status = error.statusCode;
    if (status >= 400 && status < 500) {
      return reply
        .code(status)
        .send({ error: status === 429 ? "rate_limited" : "invalid_request" });
    }
    request.log.error({ requestId: request.id, code: error.code }, "API request failed");
    return reply.code(500).send({ error: "internal_error" });
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ error: "not_found" }),
  );
  app.decorate("db", db);
  app.addHook("onClose", async () => {
    db.close();
  });
  const status = db.prepare("SELECT max(version) AS version FROM schema_migrations");
  app.get("/api/v1/health", async (request, reply) => {
    try {
      const { version } = status.get();
      return { status: "ok", database: "ok", schemaVersion: version };
    } catch (error) {
      request.log.error(error);
      return reply.code(503).send({ status: "error", database: "unavailable" });
    }
  });
  app.register(auth, {
    prefix: "/api/v1",
    secureCookies,
    cookiePath: production ? "/impivaara/api" : "/api",
  });
  return app;
}
