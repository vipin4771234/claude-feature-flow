// EXAMPLE (delete when the first real workflow exists): a generic review
// process: someone submits a request, sends documents, a check runs, a
// resource is held, a reviewer approves or rejects. KYC, loan, onboarding and
// purchase approvals all follow this shape.
//
// Definitions shared by the workflow and the API (signals, updates, query, types).

import { defineSignal } from "@temporalio/workflow";
import type { Duration } from "@temporalio/common";
import { defineDecisionUpdate, defineStatusQuery } from "../patterns";

export type ReviewStatus =
  | "SUBMITTED"
  | "WAITING_FOR_DOCUMENTS"
  | "CHECKING"
  | "WAITING_FOR_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "EXPIRED"
  | "FAILED";

export type ReviewRequest = {
  requestId: string;
  requestedBy: string;
  reviewers: string[];
  /** Waits; shortened in tests. */
  timings?: Partial<ReviewTimings>;
};
export type ReviewTimings = {
  documentsWithin: Duration;
  documentReminderEvery: Duration;
  decideWithin: Duration;
  decisionReminderEvery: Duration;
};
export const DEFAULT_TIMINGS: ReviewTimings = {
  documentsWithin: "7 days",
  documentReminderEvery: "1 day",
  decideWithin: "3 days",
  decisionReminderEvery: "1 day",
};

export type Documents = { files: string[]; uploadedBy: string };
export type ReviewResult = {
  requestId: string;
  status: ReviewStatus;
  reason?: string;
};

export const documentsUploaded = defineSignal<[Documents]>("documentsUploaded");
export const reviewDecision = defineDecisionUpdate("reviewDecision");
export const getStatus = defineStatusQuery<ReviewStatus>();

/** Keyword search attribute mirroring the status (register it with add-temporal's setup). */
export const SA_STATUS = "ProcessStatus";
