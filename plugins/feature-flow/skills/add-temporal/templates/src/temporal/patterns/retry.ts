// PATTERN: call outside systems with the right retry policy.
//
// Activities are the only place that talks to the outside world (APIs,
// databases, files, email). These presets say how Temporal retries them.
// Import them in a workflow and pass them to proxyActivities.
//
//   const act = proxyActivities<typeof activities>(RETRY.standard);
//   const undo = proxyActivities<typeof activities>(RETRY.mustSucceed);
//
// In an activity, throw a non-retryable error when retrying cannot help
// (bad input, rule says no), so the workflow can react at once:
//
//   throw stopRetrying('Document is expired', 'DOCUMENT_EXPIRED');

import type { ActivityOptions } from "@temporalio/common";
import { ApplicationFailure } from "@temporalio/common";

/** Error types that are never retried, whatever preset is used. Extend per project. */
export const NON_RETRYABLE = [
  "INVALID_INPUT",
  "NOT_ALLOWED",
  "NOT_FOUND",
  "REJECTED",
];

export const RETRY = {
  /** Normal calls: 1s, 2s, 4s ... up to 30s between tries, 10 tries. */
  standard: {
    startToCloseTimeout: "10 seconds",
    retry: {
      initialInterval: "1 second",
      backoffCoefficient: 2,
      maximumInterval: "30 seconds",
      maximumAttempts: 10,
      nonRetryableErrorTypes: NON_RETRYABLE,
    },
  },
  /** Slow outside work (reports, big uploads): one try may take 5 minutes; heartbeat to show progress. */
  long: {
    startToCloseTimeout: "5 minutes",
    heartbeatTimeout: "30 seconds",
    retry: {
      initialInterval: "5 seconds",
      maximumInterval: "2 minutes",
      maximumAttempts: 5,
      nonRetryableErrorTypes: NON_RETRYABLE,
    },
  },
  /** Undo steps (refunds, releases, revokes): must finally succeed, so retry with no limit. */
  mustSucceed: {
    startToCloseTimeout: "10 seconds",
    retry: {
      initialInterval: "1 second",
      backoffCoefficient: 2,
      maximumInterval: "1 minute",
    },
  },
  /** Checks where a fast answer matters more than a late one: 3 quick tries. */
  quick: {
    startToCloseTimeout: "3 seconds",
    retry: {
      initialInterval: "500 milliseconds",
      maximumAttempts: 3,
      nonRetryableErrorTypes: NON_RETRYABLE,
    },
  },
} satisfies Record<string, ActivityOptions>;

/** Use inside an activity: fail now, do not retry. `type` lets the workflow tell failures apart. */
export function stopRetrying(
  message: string,
  type: string,
  details?: unknown,
): ApplicationFailure {
  return ApplicationFailure.nonRetryable(
    message,
    type,
    ...(details === undefined ? [] : [details]),
  );
}
