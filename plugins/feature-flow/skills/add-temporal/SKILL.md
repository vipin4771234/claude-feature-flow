---
name: add-temporal
description: Add Temporal to the current repository so multi-step business processes (approvals, onboarding, KYC, orders, payments) can be built as durable workflows - client, worker, config, the feature-flow patterns library, tests on a throw-away Temporal server with replay checks, a workflow safety check, setup for search attributes, and Temporal in docker compose and the Helm chart - then prove it end to end. Use only when the user runs /add-temporal.
argument-hint: [--no-example]
disable-model-invocation: true
---

# /add-temporal: durable workflows for business processes

Set the project up so features that are **processes** (several steps, waiting
for people or other systems, retries, undo) are built as Temporal workflows.
After this, `/feature-flow:build-feature` uses the patterns in the
`temporal-patterns` skill for such features. Simple screens and CRUD stay
normal code.

Supported first: **TypeScript / Node.js** (the templates). For Java, Python, Go
or .NET, keep the same layout, rules and tests with that language's Temporal
SDK, and say the templates were adapted.

## 0. Check first

Run the doctor quick check. Needs an Automation profile and a clean working
tree. If the project already uses Temporal, read how (SDK version, folders,
worker, tests) and fill only the gaps; never replace working setup without
asking.

Ask the person where Temporal runs beyond their laptop, and write the answer in
the profile; do not create anything there:

- **Temporal Cloud** (managed): needs a namespace, its address, and an API key
  stored as a secret by the platform team;
- **self-hosted** (the official Temporal Helm chart, run by the platform team);
- **not decided yet**: local only for now.

## 1. Branch and install

Branch `chore/temporal`. Add the SDK packages with the project's package
manager, same version for all of them (use the latest 1.x unless the project
pins one):

- runtime: `@temporalio/client`, `@temporalio/worker`, `@temporalio/workflow`,
  `@temporalio/activity`, `@temporalio/common`, `@temporalio/proto`
- dev: `@temporalio/testing`

Local tools: the `temporal` CLI (dev server and tests use it; `brew install
temporal` or https://temporal.io/setup). Tests download it once if missing.

## 2. Copy the templates

From [`templates/`](templates/) into the service that will run workflows
(usually the backend), replacing `__APP_NAME__`:

| Path in project                              | What it is                                                                                                  |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/temporal/config.ts`                     | Address, namespace, task queue, API key/TLS from environment variables                                      |
| `src/temporal/client.ts`                     | Shared client for the API: start, signal, update, query                                                     |
| `src/temporal/worker.ts`                     | The worker process (stops cleanly on SIGTERM)                                                               |
| `src/temporal/workflows.ts`, `activities.ts` | One export line per feature                                                                                 |
| `src/temporal/patterns/`                     | The **patterns library**: retry presets, saga, status query, inbox, approval, timers                        |
| `src/temporal/setup.ts`                      | Registers search attributes; safe to re-run                                                                 |
| `src/temporal/example/`                      | A generic review process using every pattern (skip with `--no-example`; delete once a real workflow exists) |
| `src/temporal/tests/`                        | `test-env.ts` (throw-away server), `example.test.ts`, `replay.test.ts`, `histories/`                        |
| `scripts/check-workflows.mjs`                | Flags randomness, timers, I/O and Node modules in workflow code                                             |

Adjust paths to the project's layout (keep `src/temporal/` together). Add
package scripts: `worker`, `temporal:setup`, `temporal:dev`
(`temporal server start-dev --db-filename .temporal/dev.db`), include the
Temporal tests in `test`, and add `check:workflows`. Git-ignore `.temporal/`.

## 3. Wire the infrastructure (only what the project already has)

- **docker compose** (if `compose.yaml` exists): merge
  [`templates/infra/compose.temporal.yaml`](templates/infra/compose.temporal.yaml):
  Temporal dev server with UI on `localhost:8233`, a one-shot setup service,
  and the worker built from the backend's Dockerfile with a different command.
- **Helm chart** (if `deploy/chart` exists): merge
  [`templates/infra/values-temporal.yaml`](templates/infra/values-temporal.yaml)
  into `values.yaml` (worker Deployment, no port, Temporal address from the
  profile) and
  [`templates/infra/values-local-temporal.yaml`](templates/infra/values-local-temporal.yaml)
  into `values-local.yaml` (a Temporal dev server inside the kind cluster). The
  chart supports components without a port, with `command`/`args` and
  `terminationGracePeriodSeconds`.
- **CI** (if a workflow exists): install the `temporal` CLI in the job (or let
  the tests download it), run the Temporal tests and `check:workflows`.

The worker usually ships in the same image as the API with a different start
command; give it its own Dockerfile only if its dependencies differ a lot.

## 4. Prove it

1. Typecheck, `check:workflows`, and the tests: every example path must pass
   (approve, reject with undo, bad decisions refused, failed check, both
   expiries, replay).
2. End to end: start a dev server, run `temporal:setup`, start the worker,
   start one example workflow from a small script or the API, send the
   documents signal and the approval update, and confirm the result and that
   the status search attribute finds it in the Temporal UI.
3. If compose or the chart changed, bring them up as `containerize` and
   `add-k8s` do and repeat step 2 there.

## 5. Update the project

In the same pull request:

- Automation profile: add
  `- Workflows: Temporal (TypeScript SDK <version>), code in src/temporal; dev server: <temporal:dev command>; worker: <worker command>; UI http://localhost:8233; tests: <command>; safety check: <check:workflows command>; environments: <Cloud / self-hosted / local only>`
- `CLAUDE.md` rules: "Multi-step processes are Temporal workflows built from
  `src/temporal/patterns` (see the temporal-patterns skill). Workflow code has
  no I/O, randomness or real timers. Changes to running workflows need a replay
  check and, when they change decisions, `patched()`."
- README: how to run the worker and the Temporal UI.

Commit as `chore: add Temporal workflows setup`, push and open a pull request
listing what was added and how it was proven.

## Never without explicit approval

Creating Temporal Cloud namespaces or API keys; deploying Temporal to a shared
cluster; storing credentials; deleting workflow histories or terminating
workflows that are not this skill's own test runs.
