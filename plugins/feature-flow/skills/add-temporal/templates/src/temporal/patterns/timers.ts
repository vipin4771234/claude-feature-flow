// PATTERN: wait for something, with reminders and an expiry.
//
// "Remind the customer every day; give up after 7 days." Timers in Temporal
// cost nothing while waiting and survive restarts, so waits of days or weeks
// are fine. Never use setTimeout or real clocks in workflow code: use this.
//
//   const r = await waitWithReminders(() => uploaded, {
//     remindEvery: '1 day', expireAfter: '7 days',
//     onRemind: (n) => act.sendReminder(id, n),
//   });
//   if (!r.done) ...expired...

import { condition } from "@temporalio/workflow";
import type { Duration } from "@temporalio/common";
import { msOf } from "./duration";

export type WaitResult = { done: boolean; reminders: number };

export async function waitWithReminders(
  isDone: () => boolean,
  opts: {
    expireAfter?: Duration;
    remindEvery?: Duration;
    onRemind?: (n: number) => Promise<unknown>;
    maxReminders?: number;
  },
): Promise<WaitResult> {
  const expireMs =
    opts.expireAfter === undefined ? Infinity : msOf(opts.expireAfter);
  const everyMs =
    opts.remindEvery === undefined ? Infinity : msOf(opts.remindEvery);
  const deadline = Date.now() + expireMs; // Temporal makes Date.now() replay-safe
  let reminders = 0;

  for (;;) {
    if (isDone()) return { done: true, reminders };
    const left = deadline - Date.now();
    if (left <= 0) return { done: false, reminders };
    const wait = Math.min(left, everyMs);
    if (wait === Infinity) {
      await condition(isDone);
      return { done: true, reminders };
    }
    if (await condition(isDone, wait)) return { done: true, reminders };
    const stillLeft = deadline - Date.now();
    if (
      stillLeft > 0 &&
      opts.onRemind &&
      (opts.maxReminders === undefined || reminders < opts.maxReminders)
    ) {
      reminders++;
      await opts.onRemind(reminders);
    }
  }
}
