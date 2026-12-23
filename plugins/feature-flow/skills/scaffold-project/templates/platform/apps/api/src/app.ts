import Fastify, { type FastifyServerOptions } from "fastify";
import type { Database } from "./db.js";

export function buildApp(
  db: Pick<Database, "ping">,
  options: FastifyServerOptions = {},
) {
  const app = Fastify(options);

  // The process is up. Does not touch the database.
  app.get("/health", async () => ({ status: "ok" }));

  // The API can do its work: the database answers.
  app.get("/ready", async (request, reply) => {
    try {
      await db.ping();
      return { status: "ok" };
    } catch (error) {
      request.log.error(error, "database is not reachable");
      return reply.code(503).send({ status: "unavailable" });
    }
  });

  return app;
}
