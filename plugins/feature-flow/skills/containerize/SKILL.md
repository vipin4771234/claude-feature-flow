---
name: containerize
description: Package the current repository's services as Docker images (multi-stage, non-root, with health checks) and add a docker-compose file that runs the whole app and its dependencies locally with one command, then build and run it to prove it works. Use only when the user runs /containerize.
argument-hint: [service ...]
disable-model-invocation: true
---

# /containerize: the same box everywhere

Make every service of the project run from a Docker image, and the whole app
start with `docker compose up`. The same images are later used by CI
(`/feature-flow:add-ci`) and Kubernetes (`/feature-flow:add-k8s`).

## 0. Check first

Run the doctor quick check. Stop if Docker is not installed or not running (ask
the person to start Docker Desktop or `colima start`), or if there is no
Automation profile. If Dockerfiles or a compose file already exist, read them
and improve them rather than starting over; ask before replacing.

## 1. Find the services

From the profile, manifests and code, list each runnable part: its folder, how it
builds, how it starts, the port it listens on, its health endpoint, and the
settings it reads from environment variables (`process.env`, `System.getenv`,
`os.environ`...). Also list what it depends on (database, cache, queue) and how
the frontend reaches the API.

If a service reads settings only from files or hard-coded values, or listens on
`127.0.0.1` only, note it: containers need settings from environment variables
and to listen on `0.0.0.0`. Make the smallest code change needed (for example
read `HOST`), keep the old default, and call it out in the PR.

Show the list and the plan before writing files.

## 2. Branch and write

Branch `chore/containerize`. Use the templates as a starting point and fill the
`__PLACEHOLDERS__`:

| File               | Template                                                   | For                                                                                          |
| ------------------ | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `<api>/Dockerfile` | [`Dockerfile.node-api`](templates/Dockerfile.node-api)     | Node.js APIs; adapt for Java (`eclipse-temurin` + jar), Python (`python:3.x-slim`), .NET, Go |
| `<web>/Dockerfile` | [`Dockerfile.static-web`](templates/Dockerfile.static-web) | Single-page apps served by nginx                                                             |
| `<web>/nginx.conf` | [`nginx.conf`](templates/nginx.conf)                       | Serves the app and forwards `/api/` to the API                                               |
| `compose.yaml`     | [`compose.yaml`](templates/compose.yaml)                   | All services plus their dependencies                                                         |
| `.dockerignore`    | (write it)                                                 | `node_modules`, `dist`, `.git`, `.env*`, logs, test output                                   |

Rules for every image:

- **Multi-stage**: build tools stay in the build stage; the runtime stage has
  only what runs.
- **Non-root user**, a `HEALTHCHECK` on the service's health endpoint, and
  `EXPOSE` for its port.
- Base images on a **specific major version** (`node:24-alpine`, not `latest`).
  If the company has approved base images, use those.
- **No secrets** in images or compose files: settings come from environment
  variables. The local database in compose has no password and its ports are
  bound to `127.0.0.1` only, which is fine for local development only.
- The build context is the repository root when the project uses workspaces or
  a shared lockfile.

## 3. Prove it

```bash
docker compose build
docker compose up -d
docker compose ps
```

Wait for health checks, then open the app (usually `http://localhost:8080`) and
check that the main page loads, the API health endpoint answers through the web
container (`/api/health`), and one real action works end to end (for example
create and list an item). Read `docker compose logs` if anything fails, fix,
and repeat. Report each image's size (`docker images`). Stop the stack with
`docker compose down` when done (keep the volume unless asked).

## 4. Update the project

In the same pull request:

- add to the Automation profile:
  `- Containers: <list of Dockerfiles>; run everything with docker compose up --build (app at http://localhost:8080)`;
- add a "Run with Docker" section to the README;
- if CI exists, add the images to its `images` job (build and scan, no push).

Commit as `chore: add Dockerfiles and docker compose`, push and open a pull
request with what was built, image sizes and what was checked.

## Always ask first

Replacing existing Dockerfiles or compose files; changing application code
beyond reading settings from the environment; pushing images to any registry;
deleting volumes that may hold someone's data.
