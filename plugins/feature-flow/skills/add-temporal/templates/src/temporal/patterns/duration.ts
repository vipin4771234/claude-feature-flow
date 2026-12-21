// Turn a Temporal Duration ('3 days', '500 milliseconds', 1000) into milliseconds.
// Safe in workflow code (pure function).
import type { Duration } from "@temporalio/common";
import { msToNumber } from "@temporalio/common/lib/time";

export function msOf(d: Duration): number {
  return msToNumber(d);
}
