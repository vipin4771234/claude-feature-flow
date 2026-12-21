#!/usr/bin/env node
// Quick safety check for Temporal workflow code (any OS). Flags things that
// break replay: randomness, real timers, I/O and Node.js modules inside
// workflow files. Temporal's bundler catches some of these at worker start;
// this catches them in review and CI first.
//
// Usage: node scripts/check-workflows.mjs [workflow dir ...]   (default src/temporal)
// Exits 1 if anything is found. Silence one line with: // temporal-safe: <reason>

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const roots = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["src/temporal"];
// Files that run in the worker or API, not in the workflow sandbox.
const NOT_WORKFLOW =
  /(activities|activity|client|worker|setup|config|tests?|api)(\.|\/|\\)/i;

const RULES = [
  [
    /\bMath\.random\s*\(/,
    "Math.random(): use uuid4() from @temporalio/workflow, or do it in an activity",
  ],
  [
    /\bset(Timeout|Interval)\s*\(/,
    "setTimeout/setInterval: use sleep() or condition(..., timeout)",
  ],
  [/\bperformance\.now\s*\(/, "performance.now(): not replay-safe"],
  [/\b(fetch|axios)\s*\(/, "network call: move it to an activity"],
  [
    /from\s+['"](node:)?(fs|path|os|http|https|net|child_process|crypto|dns)['"]/,
    "Node.js module import: workflows cannot use it",
  ],
  [
    /require\(\s*['"](node:)?(fs|path|os|http|https|net|child_process|crypto)['"]\s*\)/,
    "Node.js module require: workflows cannot use it",
  ],
  [/process\.env/, "process.env: pass settings in the workflow input instead"],
  [
    /from\s+['"]@temporalio\/(client|worker|activity)['"]/,
    "client/worker/activity import in workflow code",
  ],
  [/\bnew\s+Promise\s*\([^)]*setTimeout/, "timer promise: use sleep()"],
];

const files = [];
function walk(p) {
  const s = statSync(p);
  if (s.isDirectory()) for (const e of readdirSync(p)) walk(join(p, e));
  else if (/\.(ts|mts|js|mjs)$/.test(p) && !/\.d\.ts$/.test(p)) files.push(p);
}
for (const r of roots) walk(r);

let problems = 0;
for (const f of files) {
  const rel = relative(process.cwd(), f);
  if (NOT_WORKFLOW.test(rel.replace(/\\/g, "/"))) continue;
  readFileSync(f, "utf8")
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (/temporal-safe:/.test(line) || /^\s*(\/\/|\*)/.test(line)) return;
      for (const [re, why] of RULES) {
        if (re.test(line)) {
          problems++;
          console.log(`${rel}:${i + 1}: ${why}\n    ${line.trim()}`);
        }
      }
    });
}
console.log(
  problems
    ? `\n${problems} problem(s) in workflow code.`
    : `Workflow code check passed (${files.length} files scanned).`,
);
process.exitCode = problems ? 1 : 0;
