// feature-flow Temporal patterns: small, generic building blocks for workflows.
// Workflow-safe (no I/O, clocks or randomness). Copied into the project by
// /feature-flow:add-temporal; change them freely, they are now project code.
//
//   retry     RETRY presets for activities, stopRetrying() for non-retryable errors
//   saga      undo completed steps in reverse when a later step fails
//   status    "where is it?" query, history and search attribute
//   inbox     wait for data from outside (uploads, callbacks) via signals
//   approval  a person approves/rejects via an Update, with rules and a deadline
//   timers    wait with reminders and an expiry
//
// Child workflows, schedules and versioning use Temporal's own APIs directly;
// see the temporal-patterns skill for how and when.

export * from "./retry";
export * from "./saga";
export * from "./status";
export * from "./inbox";
export * from "./approval";
export * from "./timers";
export * from "./duration";
