import { auth } from "./auth.js";
import Fastify from "fastify";
import { openDatabase } from "./database.js";

export function createApp({
  filename,
  logger = false,
  production = process.env.NODE_ENV === "production",
  secureCookies = production,
} = {}) {
  // Caddy connects directly to the IPv4 loopback listener in production.
  const app = Fastify({
    logger,
    logController: new Fastify.LogController({ disableRequestLogging: true }),
    trustProxy: production
      ? (address, hop) => hop === 0 && address === "127.0.0.1"
      : false,
  });
  const db = openDatabase(filename);
  app.decorate("db", db);
  app.addHook("onClose", async () => {
    db.close();
  });
  const status = db.prepare("SELECT max(version) AS version FROM schema_migrations");
  app.get("/api/v1/health", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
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
