import { afterEach, describe, expect, it, vi } from "vitest";
import { isApiReady } from "./api-status";

afterEach(() => vi.unstubAllGlobals());

describe("isApiReady", () => {
  it.each([
    [200, true],
    [503, false],
  ])("status %i gives %s", async (status, expected) => {
    vi.stubGlobal("fetch", async () => new Response(null, { status }));
    expect(await isApiReady()).toBe(expected);
  });

  it("is false when the API cannot be reached", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new Error("connection refused");
    });
    expect(await isApiReady()).toBe(false);
  });
});
