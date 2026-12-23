/** True when the API says it is ready. Runs on the server only. */
export async function isApiReady(
  baseUrl = process.env.API_URL ?? "http://127.0.0.1:4000",
): Promise<boolean> {
  try {
    const response = await fetch(new URL("/ready", baseUrl), {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
