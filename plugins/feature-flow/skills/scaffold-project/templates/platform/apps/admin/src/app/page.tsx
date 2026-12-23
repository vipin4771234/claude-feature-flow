import { connection } from "next/server";
import { Suspense } from "react";
import { isApiReady } from "../lib/api-status";

async function ApiStatus() {
  await connection(); // check on every request, not once at build time
  return (await isApiReady()) ? "connected" : "not reachable";
}

export default function Home() {
  return (
    <main>
      <h1>__TITLE__ admin</h1>
      <p>
        API:{" "}
        <Suspense fallback="checking...">
          <ApiStatus />
        </Suspense>
      </p>
    </main>
  );
}
