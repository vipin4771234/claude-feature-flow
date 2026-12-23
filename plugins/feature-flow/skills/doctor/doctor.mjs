#!/usr/bin/env node
// feature-flow doctor: checks the local machine and the current repository.
// Works on Windows, macOS and Linux. Read-only: it never installs or changes
// anything, never prints tokens, and makes no network calls except through the
// `gh` and `docker`/`kubectl` CLIs the user already has.
//
// Usage: node doctor.mjs [--json] [--repo <path>]

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const repoArg = args.indexOf("--repo");
const repo = resolve(repoArg >= 0 ? args[repoArg + 1] : process.cwd());
const isWin = process.platform === "win32";
if (!existsSync(repo)) {
  console.error(`doctor: folder not found: ${repo}`);
  process.exit(2);
}

function run(cmd, cmdArgs, opts = {}) {
  const r = spawnSync(cmd, cmdArgs, {
    cwd: opts.cwd ?? repo,
    encoding: "utf8",
    timeout: opts.timeout ?? 15000,
    shell: isWin, // resolves .cmd/.exe shims on Windows
    env: { ...process.env, GH_PROMPT_DISABLED: "1", NO_COLOR: "1" },
  });
  return {
    ok: r.status === 0,
    out: `${r.stdout ?? ""}`.trim(),
    err: `${r.stderr ?? ""}`.trim(),
    missing:
      r.error?.code === "ENOENT" ||
      (isWin && r.status === 1 && /not recognized/i.test(r.stderr ?? "")),
  };
}

const results = [];
function add(area, name, status, detail, fix) {
  results.push({ area, name, status, detail, ...(fix ? { fix } : {}) });
}
const firstLine = (s) => (s.split(/\r?\n/)[0] || "").slice(0, 120);

// ---------- Tools ----------
const tools = [
  // name, args to print a version, required?, what needs it, install hint
  ["git", ["--version"], true, "everything", "https://git-scm.com/downloads"],
  [
    "gh",
    ["--version"],
    true,
    "pull requests, CI logs",
    "brew install gh / winget install GitHub.cli",
  ],
  ["node", ["--version"], true, "diagrams, this check", "https://nodejs.org"],
  [
    "docker",
    ["--version"],
    false,
    "containerize, add-k8s, local tests",
    "Docker Desktop, Colima, Rancher Desktop or Podman",
  ],
  [
    "kubectl",
    ["version", "--client"],
    false,
    "add-k8s, investigate",
    "brew install kubectl / winget install Kubernetes.kubectl",
  ],
  [
    "helm",
    ["version", "--short"],
    false,
    "add-k8s",
    "brew install helm / winget install Helm.Helm",
  ],
  [
    "kind",
    ["version"],
    false,
    "add-k8s local cluster",
    "brew install kind / winget install Kubernetes.kind",
  ],
  [
    "kubeconform",
    ["-v"],
    false,
    "add-k8s manifest validation",
    "brew install kubeconform",
  ],
  [
    "trivy",
    ["--version"],
    false,
    "local image scans (CI scans without it)",
    "brew install trivy",
  ],
  [
    "temporal",
    ["--version"],
    false,
    "Temporal projects: dev server and workflow tests",
    "brew install temporal / https://temporal.io/setup",
  ],
];
const have = {};
for (const [name, vArgs, required, usedBy, hint] of tools) {
  const r = run(name, vArgs);
  have[name] = r.ok;
  if (r.ok) add("tools", name, "ok", firstLine(r.out || r.err));
  else
    add(
      "tools",
      name,
      required ? "fail" : "warn",
      `not found (needed for ${usedBy})`,
      `Install: ${hint}`,
    );
}

// ---------- Git ----------
const inRepo =
  have.git && run("git", ["rev-parse", "--is-inside-work-tree"]).ok;
if (have.git) {
  const name = run("git", ["config", "user.name"]).out;
  const email = run("git", ["config", "user.email"]).out;
  if (name && email) add("git", "identity", "ok", `${name} <${email}>`);
  else
    add(
      "git",
      "identity",
      "fail",
      "user.name or user.email not set",
      'git config --global user.name "Your Name" and user.email',
    );
}
let remoteSlug = null;
if (inRepo) {
  const url = run("git", ["remote", "get-url", "origin"]).out;
  const m = url.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/);
  remoteSlug = m ? m[1] : null;
  add(
    "git",
    "repository",
    "ok",
    url.replace(/\/\/[^@/]+@/, "//") || "no origin remote",
  );
  const branch = run("git", ["branch", "--show-current"]).out;
  const dirty = run("git", ["status", "--porcelain"]).out;
  add(
    "git",
    "working tree",
    dirty ? "warn" : "ok",
    `branch ${branch || "(detached)"}${dirty ? ", uncommitted changes" : ", clean"}`,
  );
} else {
  add(
    "git",
    "repository",
    "warn",
    "not inside a Git repository; repository checks skipped",
  );
}

// ---------- GitHub ----------
if (have.gh) {
  const st = run("gh", ["auth", "status", "--hostname", "github.com"]);
  const text = `${st.out}\n${st.err}`;
  const active = text.match(
    /Logged in to github\.com account (\S+)[^\n]*\n(?:[^\n]*\n)*?\s*- Active account: true/,
  );
  const accounts = [...text.matchAll(/account (\S+)/g)].map((m) => m[1]);
  if (!st.ok && !accounts.length) {
    add("github", "sign-in", "fail", "not signed in", "gh auth login");
  } else {
    const activeName = active ? active[1] : accounts[0];
    add(
      "github",
      "active account",
      "ok",
      `${activeName}${accounts.length > 1 ? ` (also signed in: ${accounts.filter((a) => a !== activeName).join(", ")})` : ""}`,
    );
    if (remoteSlug) {
      const perm = run("gh", [
        "repo",
        "view",
        remoteSlug,
        "--json",
        "viewerPermission",
        "--jq",
        ".viewerPermission",
      ]);
      const p = perm.out;
      if (!perm.ok)
        add(
          "github",
          "repo access",
          "fail",
          `${activeName} cannot see ${remoteSlug}`,
          accounts.length > 1
            ? `Switch account: gh auth switch --user <account with access>`
            : "Ask the repo owner for access, or gh auth login with another account",
        );
      else if (["WRITE", "MAINTAIN", "ADMIN"].includes(p))
        add("github", "repo access", "ok", `${p} on ${remoteSlug}`);
      else
        add(
          "github",
          "repo access",
          "fail",
          `only ${p || "no"} access on ${remoteSlug}; cannot push branches`,
          "Use an account with write access (gh auth switch --user <name>)",
        );
      const prot = run("gh", [
        "api",
        `repos/${remoteSlug}/branches/${run("git", ["rev-parse", "--abbrev-ref", "origin/HEAD"]).out.replace("origin/", "") || "main"}/protection`,
        "--silent",
      ]);
      add(
        "github",
        "base branch protection",
        prot.ok ? "ok" : "warn",
        prot.ok ? "protected" : "not protected (or no permission to see it)",
        prot.ok
          ? undefined
          : "Turn on branch protection: require PRs and passing CI",
      );
    }
  }
}

// ---------- Docker and Kubernetes ----------
if (have.docker) {
  const info = run("docker", ["info", "--format", "{{.ServerVersion}}"], {
    timeout: 20000,
  });
  if (info.ok)
    add("containers", "docker engine", "ok", `running (server ${info.out})`);
  else
    add(
      "containers",
      "docker engine",
      "warn",
      "installed but not running",
      "Start Docker Desktop (or colima start)",
    );
}
if (have.kind && have.docker) {
  const clusters = run("kind", ["get", "clusters"]).out;
  add(
    "kubernetes",
    "kind clusters",
    "ok",
    clusters
      ? clusters.split(/\r?\n/).join(", ")
      : "none yet (add-k8s creates one)",
  );
}
if (have.kubectl) {
  const ctx = run("kubectl", ["config", "current-context"]);
  if (!ctx.ok) add("kubernetes", "current context", "ok", "none set");
  else {
    const local =
      /^(kind-|minikube|docker-desktop|rancher-desktop|colima|orbstack)/.test(
        ctx.out,
      );
    add(
      "kubernetes",
      "current context",
      local ? "ok" : "warn",
      ctx.out,
      local
        ? undefined
        : "Not a local cluster: feature-flow only changes local clusters without asking",
    );
  }
}

// ---------- Mobile (only when the repository is a mobile app) ----------
if (inRepo) {
  const root = run("git", ["rev-parse", "--show-toplevel"]).out || repo;
  let deps = {};
  try {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    deps = { ...pkg.dependencies, ...pkg.devDependencies };
  } catch {}
  if (deps["react-native"] || deps.expo) {
    add(
      "mobile",
      "app",
      "ok",
      deps.expo ? `Expo ${deps.expo}` : `React Native ${deps["react-native"]}`,
    );

    const sdk = [
      process.env.ANDROID_HOME,
      process.env.ANDROID_SDK_ROOT,
      join(homedir(), "Library", "Android", "sdk"),
      join(homedir(), "Android", "Sdk"),
      join(homedir(), "AppData", "Local", "Android", "Sdk"),
    ].find((p) => p && existsSync(p));
    add(
      "mobile",
      "Android SDK",
      sdk ? "ok" : "warn",
      sdk ?? "not found (needed to build and check the Android app)",
      sdk ? undefined : "Install Android Studio: developer.android.com/studio",
    );

    // Java prints its version on stderr, sometimes after other lines.
    const java = run("java", ["-version"]);
    const major = Number(
      `${java.out}\n${java.err}`.match(/version "(\d+)/)?.[1] ?? 0,
    );
    add(
      "mobile",
      "java",
      major >= 17 ? "ok" : "warn",
      major ? `version ${major}` : "not found",
      major >= 17
        ? undefined
        : "Install Java 17 or newer (Android builds, Maestro)",
    );

    const bundledAdb = sdk
      ? join(sdk, "platform-tools", isWin ? "adb.exe" : "adb")
      : null;
    let adb = run("adb", ["devices"]);
    if (!adb.ok && bundledAdb && existsSync(bundledAdb))
      adb = run(isWin ? `"${bundledAdb}"` : bundledAdb, ["devices"]);
    if (!adb.ok)
      add(
        "mobile",
        "adb",
        "warn",
        "not found",
        "Comes with the Android SDK platform-tools; add that folder to PATH",
      );
    else {
      const rows = adb.out
        .split(/\r?\n/)
        .map((line) => line.trim().split(/\s+/))
        .filter((cols) => cols.length === 2);
      const ready = rows.filter((cols) => cols[1] === "device").length;
      const waiting = rows.filter((cols) => cols[1] === "unauthorized").length;
      add(
        "mobile",
        "Android device",
        ready ? "ok" : "warn",
        ready
          ? `${ready} connected`
          : waiting
            ? "a phone is connected but has not allowed this computer"
            : "none connected",
        ready
          ? undefined
          : waiting
            ? "Accept the USB debugging question on the phone"
            : "Start an emulator, or connect a phone with USB debugging on",
      );
    }

    const maestro = run("maestro", ["--version"], { timeout: 30000 });
    add(
      "mobile",
      "maestro",
      maestro.ok ? "ok" : "warn",
      maestro.ok
        ? firstLine(maestro.out)
        : "not found (needed to run UI flows on this machine)",
      maestro.ok ? undefined : "https://docs.maestro.dev/maestro-cli",
    );

    if (process.platform === "darwin") {
      const xcode = run("xcodebuild", ["-version"]);
      add(
        "mobile",
        "xcode",
        xcode.ok ? "ok" : "warn",
        xcode.ok ? firstLine(xcode.out) : "not found (needed for iOS builds)",
        xcode.ok ? undefined : "Install Xcode from the App Store",
      );
    }
  }
}

// ---------- Project ----------
if (inRepo) {
  const root = run("git", ["rev-parse", "--show-toplevel"]).out || repo;
  const claudeMd = join(root, "CLAUDE.md");
  const md = existsSync(claudeMd) ? readFileSync(claudeMd, "utf8") : "";
  add(
    "project",
    "CLAUDE.md profile",
    md.includes("## Automation profile") ? "ok" : "fail",
    md
      ? md.includes("## Automation profile")
        ? "Automation profile found"
        : "CLAUDE.md has no Automation profile"
      : "no CLAUDE.md",
    md.includes("## Automation profile")
      ? undefined
      : "Run /feature-flow:onboard-project",
  );
  const settings = join(root, ".claude", "settings.json");
  let offers = false;
  try {
    offers = /feature-flow@/.test(readFileSync(settings, "utf8"));
  } catch {}
  add(
    "project",
    "plugins offered to teammates",
    offers ? "ok" : "warn",
    offers
      ? ".claude/settings.json enables feature-flow"
      : "no .claude/settings.json entry",
    offers ? undefined : "onboard-project adds it",
  );
  const wf = join(root, ".github", "workflows");
  const hasCi =
    existsSync(wf) && readdirSync(wf).some((f) => /\.ya?ml$/.test(f));
  add(
    "project",
    "CI",
    hasCi ? "ok" : "warn",
    hasCi
      ? `${readdirSync(wf)
          .filter((f) => /\.ya?ml$/.test(f))
          .join(", ")}`
      : "no GitHub Actions workflows",
    hasCi ? undefined : "Run /feature-flow:add-ci",
  );
  const dockerfiles = run("git", [
    "ls-files",
    "*Dockerfile*",
    "**/Dockerfile*",
  ]).out;
  add(
    "project",
    "containers",
    dockerfiles ? "ok" : "warn",
    dockerfiles ? dockerfiles.split(/\r?\n/).join(", ") : "no Dockerfile",
    dockerfiles ? undefined : "Run /feature-flow:containerize",
  );
  const charts = run("git", ["ls-files", "**/Chart.yaml", "Chart.yaml"]).out;
  add(
    "project",
    "Kubernetes",
    charts ? "ok" : "warn",
    charts ? charts.split(/\r?\n/).join(", ") : "no Helm chart",
    charts ? undefined : "Run /feature-flow:add-k8s",
  );
}

// ---------- Plugins ----------
const pluginRoot = join(homedir(), ".claude", "plugins");
function findPlugin(name) {
  for (const base of [
    join(pluginRoot, "cache"),
    join(pluginRoot, "marketplaces"),
  ]) {
    if (!existsSync(base)) continue;
    const stack = [[base, 0]];
    while (stack.length) {
      const [dir, depth] = stack.pop();
      if (depth > 5) continue;
      let entries = [];
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const e of entries) {
        if (!e.isDirectory()) continue;
        const p = join(dir, e.name);
        if (
          e.name === name &&
          existsSync(join(p, ".claude-plugin", "plugin.json"))
        )
          return p;
        stack.push([p, depth + 1]);
      }
    }
  }
  return null;
}
for (const p of ["feature-flow", "archify"]) {
  const found = findPlugin(p);
  add(
    "plugins",
    p,
    found ? "ok" : "warn",
    found ? "installed" : "not found in ~/.claude/plugins",
    found ? undefined : `claude plugin install ${p}@team-feature-flow`,
  );
}
if (existsSync(join(homedir(), ".claude", "skills", "archify"))) {
  add(
    "plugins",
    "old personal archify",
    "warn",
    "~/.claude/skills/archify also exists",
    "Remove it so only the pinned plugin copy is used",
  );
}

// ---------- Output ----------
const counts = { ok: 0, warn: 0, fail: 0 };
for (const r of results) counts[r.status]++;
if (asJson) {
  console.log(
    JSON.stringify(
      { platform: process.platform, repo, counts, results },
      null,
      2,
    ),
  );
} else {
  const icon = { ok: "OK  ", warn: "WARN", fail: "FAIL" };
  let area = "";
  for (const r of results) {
    if (r.area !== area) {
      area = r.area;
      console.log(`\n${area.toUpperCase()}`);
    }
    console.log(`  ${icon[r.status]}  ${r.name}: ${r.detail}`);
    if (r.fix) console.log(`        -> ${r.fix}`);
  }
  console.log(
    `\n${counts.ok} ok, ${counts.warn} warnings, ${counts.fail} failures`,
  );
}
process.exitCode = counts.fail ? 1 : 0;
