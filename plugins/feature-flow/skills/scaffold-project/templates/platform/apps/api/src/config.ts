export type Config = { host: string; port: number; databaseUrl: string };

/** Reads settings from environment variables and fails early if one is wrong. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");

  const port = Number(env.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("PORT must be a number from 1 to 65535");

  return { host: env.HOST ?? "127.0.0.1", port, databaseUrl };
}
