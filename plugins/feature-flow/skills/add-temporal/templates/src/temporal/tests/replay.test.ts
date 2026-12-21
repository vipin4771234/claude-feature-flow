// REPLAY CHECK: "is this change safe for workflows already running?"
//
// tests/histories/ holds saved histories of real workflow runs (from staging
// or production, made by the code currently deployed). This re-runs each one
// against the code on disk. If the new code would make a different decision at
// any step, Temporal reports nondeterminism and this test fails before deploy.
// Fix: guard the change with patched()/deprecatePatch() (see the
// temporal-patterns skill), or confirm no old runs are still open.
//
// Save a history:  temporal workflow show --workflow-id <id> --output json > src/temporal/tests/histories/<id>.json

import { describe, it } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { Worker, DefaultLogger, Runtime } from "@temporalio/worker";
import { historyFromJSON } from "@temporalio/common/lib/proto-utils";

Runtime.install({ logger: new DefaultLogger("ERROR") });
const DIR = path.join(__dirname, "histories");
const files = fs.existsSync(DIR)
  ? fs.readdirSync(DIR).filter((f) => f.endsWith(".json"))
  : [];

describe("replay saved histories against the current code", () => {
  if (!files.length) it("no saved histories yet", () => {});
  for (const file of files) {
    it(file, async () => {
      const history = historyFromJSON(
        JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")),
      );
      await Worker.runReplayHistory(
        { workflowsPath: require.resolve("../workflows") },
        history,
        file.replace(/\.json$/, ""),
      );
    });
  }
});
