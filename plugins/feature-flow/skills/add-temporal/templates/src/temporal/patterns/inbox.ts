// PATTERN: wait for input from outside (uploads, callbacks, webhooks).
//
// A signal delivers data into a running workflow (a customer uploaded files,
// a partner system called back). The inbox keeps arrivals in order, so nothing
// is lost if two arrive close together, and the workflow waits with a time limit.
//
// Shared definitions:
//   export const documentsUploaded = defineSignal<[UploadedDocs]>('documentsUploaded');
//
// In the workflow:
//   const uploads = inbox(documentsUploaded);
//   const docs = await uploads.next('7 days');   // undefined if nothing came in time
//
// From the API:
//   await client.workflow.getHandle(id).signal(documentsUploaded, docs);

import {
  condition,
  setHandler,
  type SignalDefinition,
} from "@temporalio/workflow";
import type { Duration } from "@temporalio/common";

export function inbox<T>(signal: SignalDefinition<[T]>) {
  const queue: T[] = [];
  setHandler(signal, (value: T) => {
    queue.push(value);
  });
  return {
    /** Items waiting to be taken. */
    get size(): number {
      return queue.length;
    },
    /** Take the next item, waiting up to `timeout` (no timeout = wait forever). */
    async next(timeout?: Duration): Promise<T | undefined> {
      if (timeout === undefined) await condition(() => queue.length > 0);
      else if (!(await condition(() => queue.length > 0, timeout)))
        return undefined;
      return queue.shift();
    },
    /** Take everything that has arrived so far, without waiting. */
    drain(): T[] {
      return queue.splice(0, queue.length);
    },
  };
}
