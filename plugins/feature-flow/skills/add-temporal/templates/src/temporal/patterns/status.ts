// PATTERN: let screens and people ask "where is it?" (query + history).
//
// Keeps the current status and a short history inside the workflow, answers a
// query with them, and (optionally) copies the status into a search attribute
// so operations can list "all items stuck in REVIEW" in the Temporal UI.
//
// Shared definitions (import in the workflow AND the client/API):
//   export const getStatus = defineStatusQuery<MyStatus>();
//
// In the workflow:
//   const status = trackStatus<MyStatus>(getStatus, 'STARTED', { searchAttribute: SA_STATUS });
//   status.set('VERIFYING', 'Checking documents');
//
// In the API:
//   await client.workflow.getHandle(id).query(getStatus);

import {
  defineQuery,
  setHandler,
  upsertSearchAttributes,
  workflowInfo,
  type QueryDefinition,
} from "@temporalio/workflow";

export type StatusEntry<S extends string> = {
  status: S;
  at: string;
  note?: string;
};
export type StatusView<S extends string> = {
  id: string;
  status: S;
  updatedAt: string;
  history: StatusEntry<S>[];
  details: Record<string, unknown>;
};

/** One query name for every workflow, so tools and screens work the same everywhere. */
export function defineStatusQuery<S extends string>(): QueryDefinition<
  StatusView<S>
> {
  return defineQuery<StatusView<S>>("getStatus");
}

export type StatusOptions = {
  /** Keyword search attribute (registered on the server) to mirror the status into. */
  searchAttribute?: string;
  /** Keep at most this many history entries (oldest dropped). */
  maxHistory?: number;
};

export function trackStatus<S extends string>(
  query: QueryDefinition<StatusView<S>>,
  initial: S,
  options: StatusOptions = {},
) {
  const max = options.maxHistory ?? 50;
  const now = () => new Date(Date.now()).toISOString(); // Temporal makes Date.now() replay-safe
  const view: StatusView<S> = {
    id: workflowInfo().workflowId,
    status: initial,
    updatedAt: now(),
    history: [{ status: initial, at: now() }],
    details: {},
  };
  const mirror = (s: S) => {
    if (options.searchAttribute)
      upsertSearchAttributes({ [options.searchAttribute]: [s] });
  };
  mirror(initial);
  setHandler(query, () => view);

  return {
    get current(): S {
      return view.status;
    },
    /** Move to a new status, with an optional note shown in history. */
    set(status: S, note?: string): void {
      view.status = status;
      view.updatedAt = now();
      view.history.push({
        status,
        at: view.updatedAt,
        ...(note ? { note } : {}),
      });
      if (view.history.length > max)
        view.history.splice(0, view.history.length - max);
      mirror(status);
    },
    /** Attach facts screens need (reference numbers, scores, who approved). */
    detail(key: string, value: unknown): void {
      view.details[key] = value;
    },
    view: (): StatusView<S> => view,
  };
}
