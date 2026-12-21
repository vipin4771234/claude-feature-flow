// EXAMPLE activities (delete with the example workflow). Replace each body
// with real calls. Activities may be retried, so make them safe to run twice:
// pass a stable key (here the request ID) and let the other system ignore
// repeats.

import { log } from "@temporalio/activity";
import { stopRetrying } from "../patterns";
import type { Documents } from "./definitions";

export async function checkDocuments(
  requestId: string,
  docs: Documents,
): Promise<{ score: number }> {
  log.info("Checking documents", { requestId, files: docs.files.length });
  if (!docs.files.length)
    throw stopRetrying("No documents were sent", "REJECTED");
  return { score: 80 };
}

export async function holdResource(requestId: string): Promise<string> {
  log.info("Holding resource", { requestId });
  return `HOLD-${requestId}`;
}

export async function releaseResource(holdId: string): Promise<void> {
  log.info("Releasing resource", { holdId });
}

export async function completeRequest(
  requestId: string,
  holdId: string,
): Promise<void> {
  log.info("Completing request", { requestId, holdId });
}

export async function notify(
  requestId: string,
  who: string,
  message: string,
): Promise<void> {
  log.info("Notify", { requestId, who, message });
}
