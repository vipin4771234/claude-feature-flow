// Tests for the EXAMPLE workflow, and a template for testing real ones:
// a throw-away Temporal server, fake activities that record every call, and
// short waits so timeouts finish in seconds. Each test covers one path.
// Delete with the example; copy its shape for each feature workflow.

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestWorkflowEnvironment } from "@temporalio/testing";
import { Worker } from "@temporalio/worker";
import { WorkflowUpdateFailedError } from "@temporalio/client";
import { stopRetrying } from "../patterns";
import type * as realActivities from "../example/activities";
import {
  documentsUploaded,
  getStatus,
  reviewDecision,
  type ReviewRequest,
  type ReviewTimings,
} from "../example/definitions";
import { reviewRequestWorkflow } from "../example/workflow";
import { startTestServer } from "./test-env";

const TASK_QUEUE = "test-review";
const calls: string[] = [];
const fake: typeof realActivities = {
  async checkDocuments(id, docs) {
    calls.push(`check:${id}`);
    if (docs.files.includes("fake.pdf"))
      throw stopRetrying("Document looks fake", "REJECTED");
    return { score: 90 };
  },
  async holdResource(id) {
    calls.push(`hold:${id}`);
    return `HOLD-${id}`;
  },
  async releaseResource(hold) {
    calls.push(`release:${hold.replace("HOLD-", "")}`);
  },
  async completeRequest(id) {
    calls.push(`complete:${id}`);
  },
  async notify(id, _who, msg) {
    calls.push(`notify:${id}:${msg.split(":")[0]}`);
  },
};
const count = (prefix: string) =>
  calls.filter((c) => c.startsWith(prefix)).length;

let env: TestWorkflowEnvironment;
let worker: Worker;
let running: Promise<void>;

before(async () => {
  env = await startTestServer();
  worker = await Worker.create({
    connection: env.nativeConnection,
    taskQueue: TASK_QUEUE,
    workflowsPath: require.resolve("../workflows"),
    activities: fake,
  });
  running = worker.run();
});
after(async () => {
  worker?.shutdown();
  await running;
  await env?.teardown();
});

const FAST: ReviewTimings = {
  documentsWithin: "3 seconds",
  documentReminderEvery: "1 second",
  decideWithin: "3 seconds",
  decisionReminderEvery: "1 second",
};
async function start(overrides: Partial<ReviewRequest> = {}) {
  const requestId = `R-${randomUUID().slice(0, 8)}`;
  const handle = await env.client.workflow.start(reviewRequestWorkflow, {
    taskQueue: TASK_QUEUE,
    workflowId: requestId,
    args: [
      {
        requestId,
        requestedBy: "alice",
        reviewers: ["bob"],
        timings: FAST,
        ...overrides,
      },
    ],
  });
  return { requestId, handle };
}
async function waitForStatus(
  handle: Awaited<ReturnType<typeof start>>["handle"],
  status: string,
) {
  for (let i = 0; i < 100; i++) {
    if ((await handle.query(getStatus)).status === status) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`never reached ${status}`);
}

describe("review request workflow (example)", () => {
  it("approves: documents, check, hold, decision, complete", async () => {
    const { requestId, handle } = await start();
    await handle.signal(documentsUploaded, {
      files: ["id.pdf"],
      uploadedBy: "alice",
    });
    await waitForStatus(handle, "WAITING_FOR_APPROVAL");
    const reply = await handle.executeUpdate(reviewDecision, {
      args: [{ decision: "approve", by: "bob" }],
    });
    assert.equal(reply.message, "Approved");
    assert.deepEqual(await handle.result(), { requestId, status: "APPROVED" });
    assert.equal(count(`complete:${requestId}`), 1);
    assert.equal(count(`release:${requestId}`), 0);
    const view = await handle.query(getStatus);
    assert.deepEqual(
      view.history.map((h) => h.status),
      [
        "SUBMITTED",
        "WAITING_FOR_DOCUMENTS",
        "CHECKING",
        "WAITING_FOR_APPROVAL",
        "APPROVED",
      ],
    );
    assert.equal(view.details.decidedBy, "bob");
  });

  it("refuses bad decisions with a reply, before anything is saved", async () => {
    const { handle } = await start();
    await handle.signal(documentsUploaded, {
      files: ["id.pdf"],
      uploadedBy: "alice",
    });
    await waitForStatus(handle, "WAITING_FOR_APPROVAL");
    const refuse = (d: object, text: RegExp) =>
      assert.rejects(
        handle.executeUpdate(reviewDecision, { args: [d as never] }),
        (e: unknown) =>
          e instanceof WorkflowUpdateFailedError &&
          text.test(String((e.cause as Error | undefined)?.message)),
      );
    await refuse({ decision: "approve", by: "alice" }, /may not decide/);
    await refuse({ decision: "approve", by: "mallory" }, /Not allowed/);
    await refuse({ decision: "reject", by: "bob" }, /reason is required/);
    await handle.executeUpdate(reviewDecision, {
      args: [{ decision: "reject", by: "bob", reason: "Incomplete" }],
    });
    await refuse(
      { decision: "approve", by: "bob" },
      /Already decided|Not waiting/,
    );
  });

  it("rejects and undoes the hold", async () => {
    const { requestId, handle } = await start();
    await handle.signal(documentsUploaded, {
      files: ["id.pdf"],
      uploadedBy: "alice",
    });
    await waitForStatus(handle, "WAITING_FOR_APPROVAL");
    await handle.executeUpdate(reviewDecision, {
      args: [{ decision: "reject", by: "bob", reason: "Incomplete" }],
    });
    assert.deepEqual(await handle.result(), {
      requestId,
      status: "REJECTED",
      reason: "Incomplete",
    });
    assert.equal(count(`release:${requestId}`), 1);
    assert.equal(count(`complete:${requestId}`), 0);
  });

  it("a failed check rejects at once, with nothing to undo", async () => {
    const { requestId, handle } = await start();
    await handle.signal(documentsUploaded, {
      files: ["fake.pdf"],
      uploadedBy: "alice",
    });
    assert.deepEqual(await handle.result(), {
      requestId,
      status: "REJECTED",
      reason: "Document looks fake",
    });
    assert.equal(count(`check:${requestId}`), 1); // not retried
    assert.equal(count(`hold:${requestId}`), 0);
  });

  it("expires when no documents arrive, after sending reminders", async () => {
    const { requestId, handle } = await start();
    const result = await handle.result();
    assert.equal(result.status, "EXPIRED");
    assert.ok(
      count(`notify:${requestId}:Reminder`) >= 1,
      "reminders were sent",
    );
  });

  it("expires and undoes the hold when nobody decides", async () => {
    const { requestId, handle } = await start();
    await handle.signal(documentsUploaded, {
      files: ["id.pdf"],
      uploadedBy: "alice",
    });
    const result = await handle.result();
    assert.deepEqual(result, {
      requestId,
      status: "EXPIRED",
      reason: "No decision in time",
    });
    assert.equal(count(`release:${requestId}`), 1);
  });

  it("replays its own history with the current code (no nondeterminism)", async () => {
    const { handle } = await start();
    await handle.signal(documentsUploaded, {
      files: ["id.pdf"],
      uploadedBy: "alice",
    });
    await waitForStatus(handle, "WAITING_FOR_APPROVAL");
    await handle.executeUpdate(reviewDecision, {
      args: [{ decision: "approve", by: "bob" }],
    });
    await handle.result();
    const history = await handle.fetchHistory();
    await Worker.runReplayHistory(
      { workflowsPath: require.resolve("../workflows") },
      history,
      handle.workflowId,
    );
  });
});
