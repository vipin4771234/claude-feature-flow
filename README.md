# feature-flow

A Claude Code plugin that takes a feature from an idea to pull requests ready for
review: a spec page in Confluence, Jira tickets from the approved spec, then for
each ticket design, branch, build, tests, manual check in the running app,
diagrams, pull request and ticket update. It is the reusable version of the
process proven on a proof-of-concept project (a Node.js + React task manager).

> Status: **draft 0.9.0**. Ticket-to-PR proven end to end on one Node.js + React
> project. New: React Native support (0.9, not yet proven
> on a device), scaffold-project for new projects (0.8), Temporal workflows for business processes (0.7: add-temporal and
> the patterns library), infrastructure and operations skills (0.6), spec and
> tickets (0.5).

## The flow

```
feature request (doc, link, text)
  → /feature-flow:write-spec      spec page in Confluence, Status: Draft
  → people review, answer open questions, set Status: Approved
  → /feature-flow:create-tickets  Jira epic + stories (one repository each)
  → /feature-flow:build-feature   one story → one pull request, in that repository
```

A new project starts with `/feature-flow:scaffold-project`, which creates the
repositories. Each repository is set up once with `/feature-flow:onboard-project`, then made
ready to ship with `/feature-flow:add-ci`, `/feature-flow:containerize` and
`/feature-flow:add-k8s` (each a pull request to review). A feature
that spans repositories (for example an API and a frontend) uses one spec and one
epic, with a story per repository.

## What is in it

| Skill                        | Command                                                          | What it does                                                                                                                                                                                                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scaffold-project`           | `/feature-flow:scaffold-project <name>`                          | Starts a **new** project: agrees the stack, creates the API, Next.js admin and React Native (Expo) apps with their official generators, adds one test each and the standard scripts, proves them from a fresh clone, and pushes the first commit with your OK.                                      |
| `onboard-project`            | `/feature-flow:onboard-project [KEY]`                            | Detects a repository's commands and structure, writes the **Automation profile** in its `CLAUDE.md`, and reports what is missing (tests, CI, access).                                                                                                                                               |
| `build-feature`              | `/feature-flow:build-feature <KEY>`                              | Runs the full flow for one ticket and stops at a pull request for a person to review. Never merges.                                                                                                                                                                                                 |
| `write-spec`                 | `/feature-flow:write-spec <file, link or text>`                  | Reads a feature request and the onboarded repositories (what exists, what is missing) and publishes a spec page to Confluence as a **Draft**: requirements, design, phases, open questions. Run it again on the page to revise it after review.                                                     |
| `create-tickets`             | `/feature-flow:create-tickets <page>`                            | For an **Approved** spec: plans one Jira epic and stories (one repository each, numbered acceptance criteria, dependencies), shows the plan, then creates them and links them on the page.                                                                                                          |
| `doctor`                     | `/feature-flow:doctor [--fix]`                                   | Checks the machine and repository: tools, Git identity, the **active** GitHub account and its access, connectors, profile, CI, containers, plugins. Fixes what is safe with your OK and says exactly what to do for the rest. Every other skill runs its quick check first.                         |
| `add-ci`                     | `/feature-flow:add-ci`                                           | Adds a GitHub Actions workflow from the profile: install, typecheck, test, build, format and diagram checks, plus secret, dependency and image scans. Proves it green on a PR and recommends branch protection.                                                                                     |
| `containerize`               | `/feature-flow:containerize`                                     | Writes multi-stage, non-root Dockerfiles with health checks and a `compose.yaml` that runs the whole app and its database with `docker compose up`, then builds and runs it to prove it.                                                                                                            |
| `add-k8s`                    | `/feature-flow:add-k8s`                                          | Writes a Helm chart (probes, resource limits, hardened security, per-environment values, secrets by name only), validates it, and runs the app on a **local kind cluster** to prove it. Never touches cloud or shared clusters.                                                                     |
| `investigate`                | `/feature-flow:investigate <PR, run, ticket or "local">`         | Finds why something failed from CI logs, local cluster state and recent commits, explains the cause and opens a fix PR. Read-only on anything that is not local.                                                                                                                                    |
| `report`                     | `/feature-flow:report [since]`                                   | Summarises all run logs, PRs and tickets: lead time, how criteria were checked, rework, CI, human input and cost, with recommendations.                                                                                                                                                             |
| `add-temporal`               | `/feature-flow:add-temporal`                                     | Sets a project up to build **business processes as Temporal workflows**: client, worker, config, the patterns library, tests on a throw-away Temporal server with replay checks, a workflow safety check, search-attribute setup, and Temporal in compose and the Helm chart. Proves it end to end. |
| `temporal-patterns`          | loaded by `build-feature` (or `/feature-flow:temporal-patterns`) | When a feature is a process (approvals, waits, retries, undo), how to build it from the patterns: retry presets, saga undo, status query, inbox, approval gate, reminders and expiry; plus child workflows, schedules, versioning, safety rules and the tests each workflow needs.                  |
| `archify` (plugin `archify`) | used by the two skills above                                     | Draws and checks the diagrams. A reviewed, pinned copy of [Archify](https://github.com/tt-a1i/archify) 3.3.0, commit `3ca198d`.                                                                                                                                                                     |

The spec template is in `plugins/feature-flow/skills/write-spec/templates/spec.md`.
Templates in `plugins/feature-flow/skills/build-feature/templates/`: ticket,
pull request body, ticket comment, run log. `onboard-project/templates/build-diagrams.mjs`
is copied into each project to build all diagrams on any OS into
`flowdiagram.html`.

All feature-flow skills only run when a person types the command (`disable-model-invocation`).

## Diagrams with Archify (local only)

`onboard-project` creates three baseline diagrams for a project (architecture,
feature status, feature map), and `build-feature` draws a design diagram for each
ticket and updates the baseline ones in the same pull request.

Everything ends up in **one file people open, `flowdiagram.html`**: a
self-contained page with a searchable menu (project diagrams, then one design
per ticket with a link to the ticket). Behind it are a few small sources:

| Source              | What it is                                                                                                                                                                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `features.json`     | The list of features with their ticket, status and code. Generates the **feature status** and **feature map** diagrams, colours and counts included. See [`features.example.json`](plugins/feature-flow/skills/onboard-project/templates/features.example.json). |
| `architecture.json` | The system architecture (an Archify diagram).                                                                                                                                                                                                                    |
| `<KEY>-design.json` | One design per ticket. `--new-design <KEY>` starts one from the branch's changed files.                                                                                                                                                                          |

Citations follow the code: a source can name a function, class, const or test
block (`"symbol": "createTask"`) or a line of text (`"find": "app.get('/health'"`),
and the build turns it into line ranges at the pinned commit. Diagrams pinned to
`"HEAD"` follow the latest commit that changed the files they cite, so rebuilding
without code changes gives an identical page (`--check` verifies this, for CI).
The separate Archify `.html` files and receipts stay in a temporary cache.

Archify runs **entirely on the developer's machine**: it builds standalone HTML,
checks cited source lines against the local Git repository and renders the page
in a local headless Chrome. Nothing is uploaded. The skills enforce:

- `ARCHIFY_UPDATE_CHECK_DISABLED=1` on every Archify command, so it makes no
  update check;
- never using Archify's PR features (`pr attach`), which upload images to the Git
  host, unless the user asks;
- never committing Archify receipt files, which contain local paths;
- no explainer pages unless asked.

What does leave the machine is not Archify: Claude reads source code to write a
diagram (the same as any Claude Code work), and the finished `.html` diagrams are
committed and pushed with the pull request on purpose.

The bundled Archify copy was reviewed (install scripts, network calls,
subprocesses) and verified byte-for-byte against upstream commit
`3ca198d867ce4b616332f846ff66e5c8e5e60f95`. To upgrade it, review the new version
the same way before replacing `plugins/archify/skills/archify/`. Archify is
Apache-2.0; its `LICENSE` and `NOTICE` are kept in `plugins/archify/`.

## How it splits generic and project-specific

- **Generic (this plugin):** the steps, the rules (never push to the base branch,
  ticket key in commits, test every acceptance criterion, diagrams in the same PR,
  never merge), and the templates.
- **Per project (`CLAUDE.md` in each repository):** an `## Automation profile`
  section with the tracker key, repository, branch naming and the
  install/run/test/typecheck/build/format commands. `onboard-project` writes it.

Example profile (a Node.js + React app with MongoDB):

```markdown
## Automation profile

- Tracker: Jira, site example.atlassian.net, project APP
- Docs: Confluence, site example.atlassian.net, space APP, parent page Specs
- Repository: github.com/your-org/your-repo, base branch main
- Related repos: ../your-api (backend this app calls)
- Branches: feature/APP-<n>-<slug>, fix/APP-<n>-<slug>, docs/<slug>
- Install: `npm ci`
- Run: `npm run dev` (check at http://127.0.0.1:5173); needs: MongoDB and backend/.env
- Test: `npm test`
- Typecheck/lint: `npm run typecheck`
- Build: `npm run build`
- Format check: `npx prettier --check docs frontend backend CLAUDE.md README.md`
- Diagrams: docs/diagrams/ (Archify)
- Diagrams build: `node scripts/build-diagrams.mjs --title "My app"`
- Run logs: docs/runs/
- Design approval: required
- Known workarounds: if the test MongoDB download fails, point MONGOMS_SYSTEM_BINARY at a local mongod
```

Profile commands must work in PowerShell, cmd and bash, because the same
`CLAUDE.md` is used on every machine. `onboard-project` checks this.

## Install (Windows, macOS, Linux)

The marketplace is the GitHub repository
[`vidit2019/claude-feature-flow-vb`](https://github.com/vidit2019/claude-feature-flow-vb).

### 1. Prerequisites on the machine

| Tool                                                       | Why                                             | Windows                                                                | macOS                                | Linux                                    |
| ---------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------ | ---------------------------------------- |
| [Claude Code](https://docs.claude.com/en/docs/claude-code) | runs the skills                                 | installer or `npm i -g @anthropic-ai/claude-code`                      | same                                 | same                                     |
| Git                                                        | clone, branches                                 | [git-scm.com](https://git-scm.com)                                     | `xcode-select --install` or Homebrew | package manager                          |
| GitHub CLI `gh`                                            | sign-in, pull requests                          | `winget install GitHub.cli`                                            | `brew install gh`                    | [cli.github.com](https://cli.github.com) |
| Node.js 18+                                                | Archify (projects may need newer, e.g. Node 24) | [nodejs.org](https://nodejs.org) or `winget install OpenJS.NodeJS.LTS` | Homebrew or nvm                      | nvm or package manager                   |
| Chrome, Chromium or Edge                                   | Archify's browser check                         | Edge is already there                                                  | Chrome                               | `chromium` / `google-chrome`             |

Installing the plugins needs no GitHub account. For the feature workflow itself,
sign in to GitHub with an account that can push branches to your project:

```bash
gh auth login
```

```bash
gh auth setup-git
```

The second command lets `git` use the same sign-in when it pushes branches.

### 2. Add the marketplace and install the plugins

In a terminal (any shell):

```bash
claude plugin marketplace add vidit2019/claude-feature-flow-vb
```

```bash
claude plugin install feature-flow@team-feature-flow
```

```bash
claude plugin install archify@team-feature-flow
```

Or inside Claude Code: `/plugin marketplace add vidit2019/claude-feature-flow-vb`,
then `/plugin` to install. A project onboarded with `onboard-project` also lists
the marketplace in its `.claude/settings.json`, so Claude Code offers the plugins
when you open the cloned project and trust the folder.

To get updates later:

```bash
claude plugin marketplace update team-feature-flow
```

If you already installed Archify as a personal skill in `~/.claude/skills/archify`,
remove that copy so only the pinned version is used.

### 3. Connect the tracker

In Claude (claude.ai, Settings > Connectors) connect **Atlassian** with an account
that can read and comment on the project's Jira tickets. The connector belongs to
each person's Claude account, so every user connects their own.

### 4. Per project

Clone the project, install its own tools (runtime, database, `.env` files; these
are listed in its profile and README), then:

- an already onboarded project: run `/feature-flow:build-feature <KEY>-<n>`;
- an existing project, first time: run `/feature-flow:onboard-project <KEY>`;
- no code yet: run `/feature-flow:scaffold-project <name>`, then onboard each
  repository it creates.

Optional, personal: add
`[archify explainer: on-demand] Make Archify explainer pages only when I ask for one.`
to `~/.claude/CLAUDE.md` (Windows: `%USERPROFILE%\.claude\CLAUDE.md`).

### Troubleshooting

| Problem                                             | Fix                                                                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Marketplace add fails                               | Check the name: `vidit2019/claude-feature-flow-vb`, and that the machine can reach github.com                                  |
| Archify "browser check" cannot find a browser       | Set `ARCHIFY_CHROME` to the browser's full path. In a Linux container without a sandbox also set `ARCHIFY_CHROME_NO_SANDBOX=1` |
| `scripts/build-diagrams.mjs` says Archify not found | Install the archify plugin, or set `ARCHIFY_BIN` to `.../skills/archify/bin/archify.mjs`                                       |
| Setting a variable for one command                  | bash: `VAR=1 command`; PowerShell: `$env:VAR='1'; command`; cmd: `set VAR=1 && command`                                        |

## Business processes with Temporal

For features that are processes (KYC, onboarding, approvals, orders,
payments), `/feature-flow:add-temporal` adds Temporal to the project once.
After that, `build-feature` decides per ticket whether it is a workflow or
normal code, and builds workflows from the project's
`src/temporal/patterns/`:

| Pattern                           | For                                                                                                                    |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `RETRY` presets, `stopRetrying()` | calling outside systems; failures retrying cannot fix                                                                  |
| `Saga`                            | undoing finished steps when a later one fails, is rejected or expires                                                  |
| `trackStatus`                     | "where is it?" query, history and a search attribute for the Temporal UI                                               |
| `inbox`                           | waiting for uploads or callbacks (signals) with a deadline                                                             |
| `approvalGate`                    | a person approves or rejects via an update, with rules (four-eyes, allowed reviewers, reason to reject) and a deadline |
| `waitWithReminders`               | reminders and expiry over hours or days                                                                                |

Templates are TypeScript; other Temporal SDKs follow the same layout. They are
tested on a real Temporal server: an example review process passes seven
tests (approve, reject with undo, refused decisions, failed check, two
expiries, replay) and runs end to end through worker, client and search.

## Mobile apps (React Native with Expo)

A repository whose profile says `App type: mobile` is handled differently:

| Skill             | For a mobile app                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `doctor`          | Also checks the Android SDK, Java, a connected device, Maestro and Xcode                                                           |
| `onboard-project` | Writes the mobile profile lines: platforms, application ID, device check, UI flows                                                 |
| `build-feature`   | Checks on an emulator or phone instead of a local URL, takes screenshots, and lists what only a person with a real phone can check |
| `add-ci`          | Adds an `android` job that builds the app and runs the UI flows on an emulator                                                     |

No skill signs for a store, submits an app or publishes an update.

## Infrastructure: what runs where

| Where                                                     | What feature-flow does there                                                                                                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Your machine                                              | Everything: build images, run compose, create and change the local `kind-<app>` cluster                                                                                  |
| GitHub                                                    | Opens PRs and writes the CI workflow; CI runs on GitHub's servers                                                                                                        |
| Staging / production clusters, cloud accounts, registries | **Nothing on its own.** It writes the chart and lists what the platform team must provide; it reads logs there only with read-only access you set up and only when asked |

`build-feature` keeps Dockerfiles, the chart and CI in step with each feature,
and (when the project has a chart) tests the change on the local cluster before
opening the PR, then follows the PR until CI is green.

Tools these skills use (the doctor checks them): Docker (Docker Desktop, Colima,
Rancher Desktop or Podman), `kubectl`, `helm`, `kind`, `kubeconform`; optional
`trivy` for local image scans (CI scans without it); the `temporal` CLI for
Temporal projects.

## Before using it on another project

- Check the project's owner allows sending its code to the Claude API, and use the
  organisation's API key.
- Use a bot account with branch-only push access and a protected base branch.
- Make sure the project has tests and CI; `onboard-project` reports gaps.

## Roadmap

1. ~~Prove it on a first project with `/feature-flow:build-feature`.~~ Done.
2. ~~Publish to a team Git repository.~~ Done (public GitHub repository).
3. Try it on a Windows and a Linux machine.
4. Pilot on a second project with a different stack.
5. Add it to the organisation's plugin catalog.
6. Deploys to a real staging cluster and preview environments per PR, once a
   cluster, registry and read-only access are provided.
7. Headless runs triggered from Jira (label or assignment) with an API key and bot account.

## Contributing

`main` is protected: nobody, including the owner, can push to it directly. To
change the plugins, fork the repository (or push a branch if you have write
access), and open a pull request. The owner reviews and merges it. Bump
`version` in the changed plugin's `plugin.json` so installs pick up the update.
