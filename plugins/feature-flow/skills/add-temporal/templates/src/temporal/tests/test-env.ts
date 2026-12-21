// Starts a private, throw-away Temporal server for tests (in-memory, random
// port). Uses the installed `temporal` CLI when present (fast, works offline);
// otherwise the SDK downloads it once. Set TEMPORAL_CLI_PATH to choose a binary.

import { execSync } from "node:child_process";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import { DefaultLogger, Runtime } from "@temporalio/worker";

let installed = false;

function findTemporalCli(): string | undefined {
  if (process.env.TEMPORAL_CLI_PATH) return process.env.TEMPORAL_CLI_PATH;
  try {
    const cmd =
      process.platform === "win32" ? "where temporal" : "command -v temporal";
    return (
      execSync(cmd, { stdio: ["ignore", "pipe", "ignore"] })
        .toString()
        .split(/\r?\n/)[0]
        .trim() || undefined
    );
  } catch {
    return undefined;
  }
}

export async function startTestServer(
  searchAttributes: Parameters<
    typeof TestWorkflowEnvironment.createLocal
  >[0] extends infer O
    ? O extends { server?: { searchAttributes?: infer S } }
      ? S
      : never
    : never = [],
): Promise<TestWorkflowEnvironment> {
  if (!installed) {
    Runtime.install({ logger: new DefaultLogger("WARN") });
    installed = true;
  }
  const cli = findTemporalCli();
  return TestWorkflowEnvironment.createLocal({
    server: {
      ...(cli
        ? { executable: { type: "existing-path" as const, path: cli } }
        : {}),
      searchAttributes,
    },
  });
}
