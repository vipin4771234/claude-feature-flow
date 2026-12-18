---
name: report
description: Summarise every feature-flow run in the repository from its run logs, pull requests and tickets - time per ticket, how acceptance criteria were checked, test and CI results, problems hit, human input needed and cost where recorded - and recommend what to change, as a page people can share. Use only when the user runs /report.
argument-hint: [since YYYY-MM-DD]
disable-model-invocation: true
---

# /report: how well is the automation working?

Turn the run logs into evidence: what feature-flow delivered, how much people
had to step in, and what to improve. Use it to evaluate the proof of concept or
to review a period ($ARGUMENTS, default: all runs).

## 1. Collect

- **Run logs:** every file in the profile's run-logs folder except the
  template. From each: ticket, PR, timeline, acceptance criteria and how each
  was checked, test numbers, problems, human input, follow-ups, and cost if
  recorded.
- **Pull requests:** for each run's PR, with `gh pr view <n> --json`:
  created and merged times, review comments, commits pushed after opening
  (rework), CI result, files and lines changed (excluding generated files and
  lockfiles).
- **Tickets:** current status, and whether reopened.
- Runs without a run log: list them as gaps; do not invent their numbers.

## 2. Measure

| Measure             | How                                                                     |
| ------------------- | ----------------------------------------------------------------------- |
| Tickets delivered   | merged PRs with a run log                                               |
| Lead time           | ticket In Progress → PR opened; PR opened → merged                      |
| Acceptance criteria | share checked by automated tests, by hand, not checked                  |
| First-time pass     | PRs merged with no commits after review started                         |
| Rework              | review comments and follow-up commits per PR; fix PRs later             |
| CI                  | share of PRs green on first run (once CI exists)                        |
| Human input         | decisions and manual steps per run, grouped by kind                     |
| Problems            | recurring problems across runs, with their fixes                        |
| Cost                | tokens or money per ticket where the run log records it; say if missing |

Keep small numbers honest: with fewer than five runs, show each run rather
than averages, and say the sample is small.

## 3. Recommend

From the evidence, list what to change, each with the runs that show it: ticket
template gaps, missing tests or CI, setup problems for the doctor to check,
skill steps that people keep doing by hand, and whether the results support
going further (a go / not yet / no recommendation with its reasons).

## 4. Deliver

Write the report as a Markdown file in the run-logs folder
(`report-<YYYY-MM-DD>.md`) on a `docs/` branch with a pull request. If the
person wants to share it with others, also offer to publish it as a page or doc
they can send, private until they share it.

Do not include secrets, personal data beyond names already in the tickets and
PRs, or anything from outside this repository and its tracker.
