---
name: add-ci
description: Add continuous integration to the current repository from its Automation profile - a GitHub Actions workflow that runs the profile's install, typecheck, test, build, format and diagram checks plus secret, dependency and image scans on every pull request - prove it passes on a pull request, and recommend branch protection. Use only when the user runs /add-ci.
argument-hint: [--no-security]
disable-model-invocation: true
---

# /add-ci: every pull request checks itself

Add a CI workflow so every pull request shows its own pass or fail, instead of
relying on someone's local test run.

## 0. Check first

Run the doctor quick check (`node <doctor skill dir>/doctor.mjs --json`). Stop if
the GitHub account lacks write access or there is no Automation profile. If the
repository already has workflows in `.github/workflows/`, read them: extend or
fix the existing one rather than adding a second CI, and ask before replacing
anything.

Supported Git host: **GitHub Actions**. For GitLab or Azure DevOps, write the
equivalent pipeline file (`.gitlab-ci.yml`, `azure-pipelines.yml`) with the same
jobs, and say it has not been tested by feature-flow yet.

## 1. Branch

From the latest base branch: `chore/ci` (or the profile's naming for chores).

## 2. Write the workflow

Start from [`templates/ci.node.yml`](templates/ci.node.yml) for Node.js projects.
For other stacks keep the same three jobs and swap the setup step
(`actions/setup-java`, `actions/setup-python`, `actions/setup-dotnet`,
`actions/setup-go`) and commands. Fill every `__PLACEHOLDER__` from the profile:

| Job        | Runs                                                               | Notes                                                                                                   |
| ---------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `checks`   | install, typecheck, test, build, format check, diagrams `--check`  | Use the profile's commands exactly. Drop a step only if the profile says it does not exist, and say so. |
| `security` | secret scan (gitleaks), dependency audit, dependency review on PRs | `--no-security` skips this job; recommend against it.                                                   |
| `images`   | build each Dockerfile and scan it with Trivy                       | Only when Dockerfiles exist; nothing is pushed.                                                         |

Rules:

- `permissions: contents: read` at the top; never grant write unless a step
  needs it.
- **No secrets in the file.** If tests need a service (database, cache), use a
  workflow `services:` container or the project's in-memory test setup, not a
  real environment. If a step truly needs a secret, name it
  (`${{ secrets.NAME }}`) and tell the person to add it in the repository
  settings; never ask for its value.
- Local workarounds from the profile (for example a local `mongod` for tests)
  usually do not apply on CI runners. Try without them first.
- Pin third-party actions to a version tag; mention that pinning to a commit SHA
  is stricter if the company requires it.

## 3. Prove it

Commit as `chore: add CI workflow`, push the branch and open a pull request.
Watch the run (`gh pr checks --watch`, or `gh run watch`). If a job fails:

- read the log (`gh run view --log-failed`), fix the workflow, push again;
- if the failure is a real problem in the code on the base branch too (for
  example a failing test or a high-severity vulnerable dependency), do not hide
  it with `continue-on-error`: report it in the PR and ask how to proceed.

Done when every job is green on the pull request.

## 4. Branch protection (ask first)

Recommend protecting the base branch: require a pull request, at least one
approval, and the `checks` and `security` jobs to pass. Changing repository
settings needs admin rights and is the person's call: show the settings page
(`https://github.com/<owner>/<repo>/settings/branches`) or, with their explicit
OK and an admin account, the `gh api` call.

## 5. Update the project

In the same pull request:

- add `- CI: GitHub Actions (.github/workflows/ci.yml): checks, security, images`
  to the Automation profile, and remove "No CI" from its known workarounds;
- in `CLAUDE.md` rules, note that PRs must be green before review.

## Always ask first

Replacing an existing workflow; changing repository settings or branch
protection; adding secrets; disabling or weakening a check.
