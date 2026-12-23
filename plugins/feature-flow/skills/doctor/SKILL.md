---
name: doctor
description: Check that this machine and repository are ready for feature-flow - tools (git, gh, node, docker, kubectl, helm, kind), Git identity, GitHub account and repo access, tracker and Confluence connectors, the project's Automation profile, CI, containers and plugins - then fix what is safe and say exactly what the person must do. Use only when the user runs /doctor.
argument-hint: [--fix]
disable-model-invocation: true
---

# /doctor: is everything ready?

Check the machine and the current repository, explain each problem in plain
words, and fix what is safe to fix. Other feature-flow skills run the same
checks at their start (see "Quick check" below).

## 1. Run the local checks

Run the script in this skill's directory from the repository root:

```bash
node <this skill's directory>/doctor.mjs
```

Add `--json` when you need to parse the results. It works on Windows, macOS and
Linux, only reads, never prints tokens, and checks:

- tools: git, gh, node (required); docker, kubectl, helm, kind, kubeconform,
  trivy (needed by the infrastructure skills);
- Git identity, the repository remote and whether the working tree is clean;
- the **active** GitHub account, whether it has write access to this
  repository, and branch protection on the base branch;
- Docker engine running, local kind clusters, and the current kubectl context
  (a context that is not a local cluster is flagged);
- for a mobile app only: the Android SDK, `adb`, Java 17 or newer, a connected
  emulator or phone, Maestro, and Xcode on a Mac;
- the project: Automation profile in `CLAUDE.md`, `.claude/settings.json`
  offering the plugins, CI workflows, Dockerfiles, Helm charts;
- the feature-flow and archify plugins, and any old personal Archify copy.

## 2. Check the connectors (the script cannot)

- **Tracker:** with the Atlassian connector, read one ticket of the profile's
  project. If the connector is missing or not signed in, show its Connect card
  (search the connector registry) and wait; the person signs in themselves.
- **Confluence** (only if the profile names a spec space): search that space. A
  403 "not permitted" means the account needs Confluence product access from a
  site admin, then a reconnect of the connector.

## 3. Report

Show one table: area, check, status (ok / warning / failure), and for each
problem **the exact next step**. Group failures first. Say which skills each
warning blocks (for example "helm missing: blocks /feature-flow:add-k8s").

## 4. Fix (only what is safe, and only with `--fix` or the person's OK)

| Problem                                                         | What you may do                                                                                                                                             |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Missing CLI tools (helm, kind, kubeconform, trivy, gh, maestro) | Install with the system package manager (`brew`, `winget`, `apt`) after the person agrees. Never install with `sudo` or a downloaded script without asking. |
| Several GitHub accounts, wrong one active                       | Tell the person which account has access and give `gh auth switch --user <name>`. Switching changes their machine's default, so ask first.                  |
| No Automation profile                                           | Suggest `/feature-flow:onboard-project`.                                                                                                                    |
| No CI / containers / chart                                      | Suggest `/feature-flow:add-ci`, `/feature-flow:containerize`, `/feature-flow:add-k8s`.                                                                      |
| No Android SDK or no device                                     | Give the Android Studio link, or the steps to turn on USB debugging. The person installs it and accepts its licences.                                       |
| Docker not running                                              | Ask the person to start Docker Desktop (or `colima start`).                                                                                                 |
| Old `~/.claude/skills/archify`                                  | Suggest removing it; delete only with the person's OK.                                                                                                      |

Never sign in for the person, never type or ask for passwords or tokens, and
never install desktop apps that need an administrator password: give the
command or link instead.

## Quick check (used by other skills)

Before doing any work, the other feature-flow skills run `doctor.mjs --json` and
stop with a short list if anything they need fails:

| Skill            | Needs                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| scaffold-project | git, node; gh for the first push (no profile yet)                                                           |
| build-feature    | gh with write access, profile, tracker; docker + kind if the profile has a chart; a device for a mobile app |
| add-ci           | gh with write access, profile                                                                               |
| containerize     | docker running, profile                                                                                     |
| add-k8s          | docker running, kubectl, helm, kind, profile                                                                |
| investigate      | gh; kubectl for cluster checks                                                                              |
| report           | profile (run-logs folder)                                                                                   |
