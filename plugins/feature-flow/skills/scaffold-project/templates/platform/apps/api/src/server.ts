import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createDatabase } from "./db.js";

const config = loadConfig();
const db = createDatabase(config.databaseUrl);
const app = buildApp(db, { logger: true });
app.addHook("onClose", () => db.close());

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => void app.close());

await app.listen({ host: config.host, port: config.port });
