// EXAMPLE workflow (delete when the first real workflow exists). Shows every
// pattern together: status query, waiting for documents with reminders and
// expiry, an activity check that can refuse, a held resource with undo (saga),
// a reviewer decision with rules and a deadline.
//
// Rules for workflow code (Temporal replays it from history):
//   no I/O, no Node.js modules, no Math.random, no setTimeout, no real clocks:
//   activities do the work; condition/sleep/Date.now() from Temporal are safe.

import {
  ActivityFailure,
  ApplicationFailure,
  isCancellation,
  proxyActivities,
} from "@temporalio/workflow";
import {
  approvalGate,
  inbox,
  RETRY,
  Saga,
  trackStatus,
  waitWithReminders,
} from "../patterns";
import type * as activities from "./activities";
import {
  DEFAULT_TIMINGS,
  documentsUploaded,
  getStatus,
  reviewDecision,
  SA_STATUS,
  type ReviewRequest,
  type ReviewResult,
  type ReviewStatus,
} from "./definitions";

const act = proxyActivities<typeof activities>(RETRY.standard);
const undo = proxyActivities<typeof activities>(RETRY.mustSucceed);

export async function reviewRequestWorkflow(
  req: ReviewRequest,
): Promise<ReviewResult> {
  const t = { ...DEFAULT_TIMINGS, ...req.timings };
  const status = trackStatus<ReviewStatus>(getStatus, "SUBMITTED", {
    searchAttribute: req.timings ? undefined : SA_STATUS, // tests run without registered attributes
  });
  const uploads = inbox(documentsUploaded);
  const gate = approvalGate(reviewDecision, {
    allowedDeciders: req.reviewers,
    notAllowed: [req.requestedBy],
  });
  const saga = new Saga();
  const finish = (s: ReviewStatus, reason?: string): ReviewResult => {
    status.set(s, reason);
    return {
      requestId: req.requestId,
      status: s,
      ...(reason ? { reason } : {}),
    };
  };

  try {
    // 1. Wait for documents, reminding the requester.
    status.set("WAITING_FOR_DOCUMENTS");
    const got = await waitWithReminders(() => uploads.size > 0, {
      expireAfter: t.documentsWithin,
      remindEvery: t.documentReminderEvery,
      onRemind: (n) =>
        act.notify(
          req.requestId,
          req.requestedBy,
          `Reminder ${n}: please upload your documents`,
        ),
    });
    if (!got.done)
      return finish("EXPIRED", "No documents were received in time");
    const docs = (await uploads.next())!;

    // 2. Check them. A non-retryable failure means "rule says no".
    status.set("CHECKING");
    const check = await act.checkDocuments(req.requestId, docs);
    status.detail("score", check.score);

    // 3. Hold something while the reviewer decides; undo it if we do not finish.
    const holdId = await act.holdResource(req.requestId);
    saga.add("release resource", () => undo.releaseResource(holdId));

    // 4. A reviewer decides.
    status.set("WAITING_FOR_APPROVAL");
    const outcome = await gate.wait({
      timeout: t.decideWithin,
      remindEvery: t.decisionReminderEvery,
      onRemind: (n) =>
        act.notify(
          req.requestId,
          req.reviewers.join(","),
          `Reminder ${n}: decision needed`,
        ),
    });
    if (outcome.kind === "timed_out") {
      await saga.compensate();
      return finish("EXPIRED", "No decision in time");
    }
    status.detail("decidedBy", outcome.by);
    if (outcome.kind === "rejected") {
      await saga.compensate();
      return finish("REJECTED", outcome.reason);
    }

    // 5. Done.
    await act.completeRequest(req.requestId, holdId);
    return finish("APPROVED");
  } catch (err) {
    await saga.compensate();
    if (isCancellation(err)) throw err; // cancelled from outside: undo done, report cancelled
    const cause = err instanceof ActivityFailure ? err.cause : err;
    if (cause instanceof ApplicationFailure && cause.nonRetryable)
      return finish("REJECTED", cause.message);
    finish("FAILED", String((cause as Error)?.message ?? cause));
    throw err;
  }
}
