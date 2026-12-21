// PATTERN: undo completed steps when a later step fails (saga).
//
// After each step that changes something outside, register how to undo it.
// If the process stops (failure, rejection, cancellation), run the undo steps
// in reverse order. Undo runs even when the workflow is being cancelled.
//
//   const saga = new Saga();
//   const holdId = await act.reserveSlot(input);
//   saga.add('release slot', () => undo.releaseSlot(holdId));
//   ...
//   try { ...more steps... } catch (err) { await saga.compensate(); throw err; }

import { CancellationScope, log } from "@temporalio/workflow";

type Undo = { name: string; run: () => Promise<unknown> };

export class Saga {
  private readonly steps: Undo[] = [];
  /** Names of undo steps that ran, newest first. Useful in status queries. */
  readonly done: string[] = [];

  add(name: string, run: () => Promise<unknown>): void {
    this.steps.push({ name, run });
  }

  get pending(): number {
    return this.steps.length;
  }

  /**
   * Run every registered undo step, newest first, each once. Undo activities
   * should use RETRY.mustSucceed so they finally succeed. A step that still
   * fails is logged and the others continue; the error is rethrown at the end.
   */
  async compensate(): Promise<void> {
    let firstError: unknown;
    await CancellationScope.nonCancellable(async () => {
      while (this.steps.length) {
        const step = this.steps.pop()!;
        try {
          await step.run();
          this.done.push(step.name);
        } catch (err) {
          log.error("Undo step failed", {
            step: step.name,
            error: String(err),
          });
          firstError ??= err;
        }
      }
    });
    if (firstError) throw firstError;
  }
}
