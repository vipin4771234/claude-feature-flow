---
name: temporal-patterns
description: How to design and build a business process (approval, onboarding, KYC, order, payment, any multi-step flow) as a Temporal workflow in a project set up with /feature-flow:add-temporal - when to use a workflow, the patterns library (retry presets, saga undo, status query, inbox, approval gate, reminders and expiry), child workflows, schedules, versioning, safety rules and tests. Load it when designing or changing Temporal workflow code, including from /feature-flow:build-feature.
user-invocable: true
---

# Building processes as Temporal workflows

The project's patterns live in `src/temporal/patterns/` (copied by
`/feature-flow:add-temporal`; read them there, they may have been adapted). This
skill says which to use and how to put a feature together.

## 1. Workflow or normal code?

Score the ticket. Use a **workflow** when it has two or more of these:

- several steps that must happen in order and not twice;
- waiting: for a person (approval, upload, activation) or another system
  (callback, delivery), especially for hours or days;
- calls to outside systems that can fail and must be retried;
- something to undo if a later step fails (refund, release, revoke);
- reminders, deadlines or expiry;
- people asking "where is it?" while it runs.

Use **normal code** for screens, simple CRUD, reports and one-call actions.
State the decision and the reasons in the design step and let the person
approve it.

## 2. Shape of a feature

```
src/temporal/<feature>/
  definitions.ts   statuses, input/result types, signals, updates, status query, search attribute names
  workflow.ts      the decisions only (no I/O)
  activities.ts    every call to databases, APIs, files, email; safe to run twice
src/temporal/tests/<feature>.test.ts
```

Export the workflow from `workflows.ts` and the activities from
`activities.ts`. The API starts workflows with a **business ID as the workflow
ID** (order number, application ID) so a double-click cannot start two, and
talks to them only with signals, updates and the status query.

## 3. The patterns

| Need                          | Pattern (`src/temporal/patterns`)                                   | Use it like                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Call an outside system        | `RETRY.standard` / `long` / `quick` with `proxyActivities`          | `const act = proxyActivities<typeof activities>(RETRY.standard)`                                               |
| A failure retrying cannot fix | `stopRetrying(message, type)` in the activity                       | the workflow catches it and rejects or ends                                                                    |
| Undo finished steps           | `Saga` + `RETRY.mustSucceed` for undo activities                    | `saga.add('refund', () => undo.refund(id))`; `await saga.compensate()` on failure, rejection, expiry or cancel |
| "Where is it?"                | `trackStatus(getStatus, 'STARTED', { searchAttribute })`            | `status.set('REVIEW', 'note')`; API queries `getStatus`                                                        |
| Wait for data from outside    | `inbox(signal)`                                                     | `await uploads.next('7 days')`                                                                                 |
| A person decides              | `approvalGate(update, { allowedDeciders, notAllowed })`             | `await gate.wait({ timeout, remindEvery, onRemind })` → approved / rejected / timed_out                        |
| Remind and expire             | `waitWithReminders(isDone, { remindEvery, expireAfter, onRemind })` | waits of days are free and survive restarts                                                                    |

The example in `src/temporal/example/` uses all of them together; copy its
shape.

## 4. Temporal features to use directly

- **Child workflow** (`executeChild`): a sub-process with its own history and
  retries that the parent waits for (delivery, manual review). Give it an ID
  derived from the parent's (`<parentId>-review`) and set
  `parentClosePolicy` deliberately.
- **Schedule** (client `schedule.create`, in `setup.ts`): recurring jobs such as
  "find items stuck for 2 hours" or nightly reconciliation. Use it instead of
  cron.
- **Update vs signal:** use an **update** when the caller needs an answer or a
  refusal (approve, cancel, activate); a **signal** for fire-and-forget input
  (callbacks, uploads).
- **Search attributes:** mirror the status (and an owner or account ID) so
  operations can list and filter in the Temporal UI; register every new one in
  `setup.ts`.
- **Continue-as-new:** for workflows that loop forever or collect very long
  histories (thousands of events).
- **Cancellation:** cancelling a workflow runs the saga's undo steps
  (`Saga.compensate` is non-cancellable).

## 5. Safety rules for workflow code

- No I/O, Node.js modules, `process.env`, `Math.random`, `setTimeout` or
  `performance.now` in workflow files. Use activities, `sleep`, `condition`,
  `uuid4()` and Temporal's `Date.now()`. Run `check:workflows`.
- Activities must be **idempotent**: pass a stable key (business ID + step) so
  a retry does not charge, send or create twice.
- Inputs and results are stored in history: keep them small and never put
  secrets or full documents in them (store a reference instead).
- **Changing a workflow that may have runs in progress:** if the change alters
  what the workflow decides or which activities it calls, wrap it:
  `if (patched('<feature>-<change>')) { new } else { old }`, and later
  `deprecatePatch(...)` once old runs are gone. Add saved histories to
  `tests/histories/` and keep `replay.test.ts` green.

## 6. Tests every workflow needs

Use `tests/test-env.ts` (throw-away server) and fake activities that record
calls, with short timings passed in the input:

- the happy path, with the status history checked;
- each rejection or failure path, checking undo ran exactly once;
- each timeout or expiry, with reminders counted;
- every update's validator refusing bad requests;
- cancellation from outside (undo runs);
- a replay of a completed run (`Worker.runReplayHistory`).

## 7. Diagram

The feature's design diagram (`<KEY>-design.json`) shows the workflow's steps,
waits, signals and updates, and the undo path; use Archify's workflow type for
the process and architecture type for how API, worker, Temporal and outside
systems connect.
