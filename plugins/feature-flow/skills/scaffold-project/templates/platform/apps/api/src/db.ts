import pg from "pg";

export type Database = {
  ping(): Promise<void>;
  close(): Promise<void>;
};

export function createDatabase(connectionString: string): Database {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 2000 });
  // Without a listener, a dropped idle connection would stop the process.
  pool.on("error", (error) => console.error("database:", error.message));

  return {
    async ping() {
      await pool.query("select 1");
    },
    async close() {
      await pool.end();
    },
  };
}
