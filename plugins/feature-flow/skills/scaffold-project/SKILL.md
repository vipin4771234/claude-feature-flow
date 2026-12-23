---
name: scaffold-project
description: Start a new project from nothing - agree the repositories and stack, create each app (Node.js API, Next.js web or admin, React Native mobile) with its official generator, add tests, checks and a README, prove every command works, and push the first commit with the person's OK. Use only when the user runs /scaffold-project, before /onboard-project.
argument-hint: <project-name> [platform|mobile|all]
disable-model-invocation: true
---

# /scaffold-project: from an empty folder to a repository that works

Create the starting repositories for **$ARGUMENTS**: apps that start, with one
passing test each and **no features**. `/feature-flow:onboard-project` then reads
them and writes the Automation profile. Keep the user's task list updated, one
step per line.

This is for **new** projects. If the target folder or remote repository already
has code, stop and suggest `/feature-flow:onboard-project`.

## 0. Check first

Run the doctor quick check (`node <doctor skill dir>/doctor.mjs --json`) from the
parent folder. Stop if git, node or the Git identity fails. Everything under
`project` (profile, CI, containers) is expected to be missing here: ignore it.
If `gh` is missing or not signed in, continue, but say the push in step 7 will
have to wait.

## 1. Agree the setup

If a spec, notes or an earlier conversation already answer a question, do not
ask it again. Show the rest as one table with these defaults, and wait for the
person's OK:

| Decision        | Default                                                                      |
| --------------- | ---------------------------------------------------------------------------- |
| Project name    | lower case with hyphens, for example `my-app`                                |
| Repositories    | `<name>-platform` (API + admin) and `<name>-mobile`; skip what is not needed |
| Location        | sibling folders in the current directory                                     |
| Language        | TypeScript everywhere                                                        |
| API             | Node.js with Fastify                                                         |
| Web / admin     | Next.js                                                                      |
| Mobile          | React Native with Expo and development builds; Android first                 |
| Database        | PostgreSQL, run locally with Docker                                          |
| Package manager | npm                                                                          |
| Git host        | GitHub, **private** repositories; which owner or organisation                |

For mobile also ask for the **application ID** (for example
`com.company.myapp`): it cannot be changed once the app is published to a store.

Another stack is fine. Use that framework's official generator and reach the
same finish line (step 6). Say that feature-flow has no tested template for it.

## 2. Rules for everything created

- **Generators first.** Create web and mobile apps with the official generator at
  its latest version, not from memory. Read its `--help` before running it: the
  options change. Then add only what is listed below.
- **Follow the generated `AGENTS.md`.** It describes the installed version. Claude
  Code reads `CLAUDE.md`, so where a generator writes only `AGENTS.md`, add a
  `CLAUDE.md` next to it containing `@AGENTS.md`.
- **Latest stable versions**, recorded in the lockfile. If two tools do not work
  together, use the newest version that does, and list it in the README.
- **No features.** No sign-in, no business tables, no sample data. Those come from
  a spec and tickets.
- **No secrets.** Settings come from environment variables; commit
  `.env.example` with names and safe local values only.
- **Commands that work everywhere**: package scripts that run the same in
  PowerShell, cmd and bash.
- Every repository answers to the same script names: `dev`, `test`, `typecheck`,
  `lint`, `build`, `format`, `format:check`.
- In the templates, replace `__NAME__` (project name), `__DB_NAME__` (the name
  with underscores), `__TITLE__` (display name) and `__NODE_MAJOR__` (the current
  Node.js LTS major version, which must also satisfy the generators).

## 3. Platform repository (API + admin)

An npm workspace:

```text
<name>-platform/
  package.json     root scripts that run every app
  compose.yaml     local PostgreSQL
  apps/api/        Fastify API
  apps/admin/      Next.js app
```

1. `git init -b main`, then create the admin app in `apps/admin` with
   `create-next-app`: TypeScript, App Router, `src/` folder, ESLint,
   `--skip-install`, `--disable-git`. Do this first: it needs an empty folder.
2. Copy [`templates/platform/`](templates/platform/) over it. This replaces the
   demo page. Rename `gitignore` to `.gitignore` and both `env.example` files to
   `.env.example`. Delete the demo images and `page.module.css`.
3. In `apps/admin/package.json` add `"test": "vitest run"` and
   `"typecheck": "next typegen && tsc --noEmit"`. `next typegen` creates the
   types a fresh clone does not have yet.
4. Install, from the repository root:

   ```bash
   npm install -w apps/api fastify pg
   npm install -w apps/api -D typescript tsx vitest @types/node @types/pg
   npm install -w apps/admin -D vitest
   npm install -D concurrently prettier
   ```

The API has `GET /health` (the process is up) and `GET /ready` (the database
answers; 503 if not). The admin home page shows whether it can reach the API,
which proves the parts are connected. The API has strict type checks but no
linter; say so in the README. There are no tables and no migration tool:
choose one in the first spec that stores data.

## 4. Mobile repository

A separate repository, because it builds and releases differently.

1. Create it with `create-expo-app`, default template. Then **check for a
   `.git` folder**: the generator may have made its own first commit. Keep one
   repository with the branch `main` and no generator commit.
2. Remove the demo screens and every component, hook, style and image only they
   use, and the `reset-project` script. Copy
   [`templates/mobile/`](templates/mobile/): one screen, a root layout, a test and
   a UI flow. Rename `maestro/` to `.maestro/`, set `__APP_ID__` in it,
   and add `maestro-results/` to `.gitignore`.
3. In `app.json` set `name`, `slug`, `scheme`, `android.package` and
   `ios.bundleIdentifier`.
4. Install with `npx expo install`, which picks versions that match the SDK
   (where a proxy blocks Expo's server, set `EXPO_OFFLINE=1`). `--dev` matters:
   without it the test tools ship as production dependencies.

   ```bash
   npx expo install expo-dev-client
   npx expo install --dev jest-expo jest @types/jest @testing-library/react-native test-renderer eslint eslint-config-expo prettier
   ```

5. Scripts: `dev` (`expo start`), `android` (`expo run:android`), `ios`
   (`expo run:ios`), `test` (`jest`), `typecheck` (`tsc --noEmit`), `lint`
   (`expo lint`, which writes its config on the first run), `build`
   (`expo export --platform android`), `format`, `format:check`, `e2e:build`
   (`expo run:android --variant release --no-bundler`), `e2e`
   (`maestro test --test-output-dir=maestro-results .maestro`). Add
   `"jest": { "preset": "jest-expo" }` to `package.json` and
   `"types": ["jest"]` to `compilerOptions` in `tsconfig.json`.
6. Delete the generated `LICENSE`: it is Expo's, for their template. Leave the
   generated dependencies alone, even ones no file imports: several are needed by
   Expo Router. Tell the person that Expo's `.claude/settings.json` enables its
   own Claude Code plugin, and ask whether to keep it.

`build` here proves that the JavaScript bundles. It does **not** make an
installable app. Development builds are used, not Expo Go, because native
modules (for example live camera processing) do not run in Expo Go. They need the
Android SDK on the machine, or an Expo cloud build, which needs an account: ask
first.

## 5. Shared files, in each repository

- `.nvmrc` with the Node.js major version.
- `.prettierignore`: lockfile, build output, generated files.
- `README.md`: what it is, what must be installed, how to start it, a **Commands**
  table with every script, environment variables, and the known limits. This is
  what `/feature-flow:onboard-project` reads.
- Check every `.gitignore`, including the ones in app folders: `node_modules`,
  build output and `.env` are ignored, `.env.example` is **not**. Generators get
  this wrong both ways: Next.js ignores `.env.example` (add `!.env.example`), and
  Expo does not ignore `.env`. Check with `git check-ignore`.
- Run `npm run format` once, because generated files may not pass the check.

Do not add CI, Dockerfiles, a Helm chart or an Automation profile: other
feature-flow skills do that.

## 6. Prove it

In a **fresh copy** of each repository (`git clone` to a temporary folder), so
nothing depends on leftovers, run `npm ci`, then `typecheck`, `lint`, `test`,
`build` and `format:check`. Then:

- **Platform:** `npm run db:up`, copy the `.env.example` files to `.env`, start
  with `npm run dev`. `/health` and `/ready` answer 200, and the admin page says
  the API is connected. Stop the database: `/ready` answers 503 and `/health`
  still 200.
- **Mobile:** start it on an Android emulator or a real phone
  (`npx @expo/agent-cli smoke --android`), look at the screenshot, then run the UI
  flow with `npm run e2e:build` and `npm run e2e`. If there is none, write **"not checked on a device"**; a passing test
  or bundle does not replace it.
- Run `npm audit --omit=dev --audit-level=high` and report what it finds. Do not
  run `npm audit fix --force`: it can move the framework to a much older
  version. A new Expo app can have findings in its build tools. Say that they
  will fail the audit step of `/feature-flow:add-ci` until Expo updates or the
  person accepts them.

Fix what fails. Record each result as passed, failed or **not checked** (say
why). Never claim a check that did not run.

## 7. First commit and push (ask first)

feature-flow never pushes to a base branch. A new repository has no base branch
yet, so this step is the **one exception**, for one commit:

1. Look at `git status` and the staged files. No `.env`, keys or build output.
2. Commit on `main` as `chore: scaffold <repository>`.
3. Show the person, for each repository: owner, name, visibility and the check
   results. Ask for a clear yes to create the remote repository and push `main`.
4. After the yes: `gh repo create <owner>/<repo> --private --source . --push`. If
   they made the repository already, confirm it is empty with
   `git ls-remote <url>` (no output), then add the remote and push.
   If it is not empty, stop. Never force-push.

From here on every change goes through a branch and a pull request.

## 8. Hand over

Show a table: repository, link or local path, what works, what was not checked.
Then the next commands, to run **in each repository**:

1. `/feature-flow:onboard-project <KEY>`: writes the Automation profile. Name the
   other repository under **Related repos**.
2. `/feature-flow:add-ci`, then branch protection.
3. `/feature-flow:containerize` in the platform repository, when it is needed.
4. `/feature-flow:write-spec` for the first feature.

Tell the person that mobile tickets are checked on an emulator or a phone, and that
camera, speed and battery need a person with a real phone.

## Always ask first

Creating a remote repository; the first push; making a repository public;
installing system software (Docker, Android SDK); creating an Expo or any other
account; writing into a folder that is not empty.
