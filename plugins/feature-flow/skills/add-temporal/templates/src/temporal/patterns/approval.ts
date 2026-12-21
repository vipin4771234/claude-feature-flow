// PATTERN: a person approves or rejects, and gets an answer back.
//
// Uses an Update (not a signal) so the person's screen gets a reply at once:
// "Approved", "Already decided", "A reason is required to reject". A validator
// refuses bad requests before anything is saved in the workflow history.
// The workflow waits with a deadline and can send reminders while waiting.
//
// Shared definitions (workflow AND API):
//   export const reviewDecision = defineDecisionUpdate('reviewDecision');
//
// In the workflow:
//   const gate = approvalGate(reviewDecision, { allowedDeciders: input.reviewers });
//   const outcome = await gate.wait({ timeout: '3 days', remindEvery: '1 day', onRemind: (n) => act.notifyReviewers(id, n) });
//   if (outcome.kind === 'approved') ...
//
// From the API:
//   const reply = await handle.executeUpdate(reviewDecision, { args: [{ decision: 'approve', by: 'officer-7' }] });

import { condition, defineUpdate, setHandler } from "@temporalio/workflow";
import type { Duration, UpdateDefinition } from "@temporalio/common";
import { waitWithReminders } from "./timers";

export type Decision = {
  decision: "approve" | "reject";
  by: string;
  reason?: string;
};
export type DecisionReply = { accepted: true; message: string };
export type ApprovalOutcome =
  | { kind: "approved"; by: string; reason?: string; at: string }
  | { kind: "rejected"; by: string; reason: string; at: string }
  | { kind: "timed_out"; reminders: number };

export function defineDecisionUpdate(
  name: string,
): UpdateDefinition<DecisionReply, [Decision]> {
  return defineUpdate<DecisionReply, [Decision]>(name);
}

export type ApprovalOptions = {
  /** Only these people may decide (empty or missing = anyone). */
  allowedDeciders?: string[];
  /** People who may not decide, e.g. the requester (four-eyes rule). */
  notAllowed?: string[];
  /** Require a reason when rejecting (default true). */
  reasonRequiredToReject?: boolean;
};

export function approvalGate(
  update: UpdateDefinition<DecisionReply, [Decision]>,
  options: ApprovalOptions = {},
) {
  let decision: (Decision & { at: string }) | undefined;
  let open = false;

  setHandler(
    update,
    (d: Decision): DecisionReply => {
      decision = { ...d, at: new Date(Date.now()).toISOString() };
      return {
        accepted: true,
        message: d.decision === "approve" ? "Approved" : "Rejected",
      };
    },
    {
      validator: (d: Decision) => {
        if (!open)
          throw new Error(
            decision ? "Already decided" : "Not waiting for a decision now",
          );
        if (d.decision !== "approve" && d.decision !== "reject")
          throw new Error("Decision must be approve or reject");
        if (!d.by) throw new Error("Who is deciding is required");
        if (options.notAllowed?.includes(d.by))
          throw new Error("This person may not decide on their own request");
        if (
          options.allowedDeciders?.length &&
          !options.allowedDeciders.includes(d.by)
        )
          throw new Error("Not allowed to decide");
        if (
          d.decision === "reject" &&
          (options.reasonRequiredToReject ?? true) &&
          !d.reason?.trim()
        )
          throw new Error("A reason is required to reject");
      },
    },
  );

  return {
    get decided(): boolean {
      return decision !== undefined;
    },
    /** Wait for a decision. Without a timeout it waits forever. */
    async wait(
      opts: {
        timeout?: Duration;
        remindEvery?: Duration;
        onRemind?: (n: number) => Promise<unknown>;
      } = {},
    ): Promise<ApprovalOutcome> {
      open = true;
      let reminders = 0;
      try {
        if (opts.timeout === undefined) {
          await condition(() => decision !== undefined);
        } else {
          const r = await waitWithReminders(() => decision !== undefined, {
            expireAfter: opts.timeout,
            remindEvery: opts.remindEvery,
            onRemind: opts.onRemind,
          });
          reminders = r.reminders;
          if (!r.done) return { kind: "timed_out", reminders };
        }
      } finally {
        open = false;
      }
      const d = decision!;
      return d.decision === "approve"
        ? {
            kind: "approved",
            by: d.by,
            at: d.at,
            ...(d.reason ? { reason: d.reason } : {}),
          }
        : { kind: "rejected", by: d.by, at: d.at, reason: d.reason ?? "" };
    },
  };
}
