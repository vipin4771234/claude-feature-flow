import { describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

const up = { ping: async () => {} };
const down = {
  ping: async () => {
    throw new Error("connection refused");
  },
};

describe("health checks", () => {
  it("is healthy even when the database is down", async () => {
    const response = await buildApp(down).inject("/health");
    expect(response.statusCode).toBe(200);
  });

  it("is ready when the database answers", async () => {
    const response = await buildApp(up).inject("/ready");
    expect(response.statusCode).toBe(200);
  });

  it("is not ready when the database is down, and hides the reason", async () => {
    const response = await buildApp(down).inject("/ready");
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: "unavailable" });
  });
});

describe("loadConfig", () => {
  it("fails early without a database", () => {
    expect(() => loadConfig({})).toThrow("DATABASE_URL");
  });

  it("rejects a bad port", () => {
    expect(() => loadConfig({ DATABASE_URL: "x", PORT: "abc" })).toThrow(
      "PORT",
    );
  });
});
