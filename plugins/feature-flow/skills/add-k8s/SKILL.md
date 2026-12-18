---
name: add-k8s
description: Make the current repository deployable to Kubernetes - a Helm chart with one Deployment and Service per containerized service, probes, resource limits, hardened security settings and per-environment values - validate it, then deploy it to a local kind cluster and prove the app works there. Never touches a cloud or shared cluster. Use only when the user runs /add-k8s.
argument-hint: [--chart-dir deploy/chart]
disable-model-invocation: true
---

# /add-k8s: deployable to Kubernetes, proven locally

Write a Helm chart for the project, check it, and run the whole app on a
**local kind cluster** (Kubernetes inside Docker on this machine) to prove it
works. Staging and production clusters are set up later by the platform team;
the same chart is used there with different values.

## 0. Check first

Run the doctor quick check. Needs: Docker running, `kubectl`, `helm`, `kind`
(and `kubeconform` for validation), an Automation profile, and **Dockerfiles**:
if there are none, stop and suggest `/feature-flow:containerize` first.

If the project already has Kubernetes files (Helm, Kustomize, plain manifests)
or the company has a standard chart, follow that instead of adding a second
system, and ask before replacing anything. Use Kustomize instead of Helm only if
the person or the company standard asks for it.

**Cluster safety:** this skill only ever works on a cluster it created, named
`kind-<app>`. Before every `kubectl` or `helm` command, pass
`--context kind-<app>` explicitly. Never change the person's current context to
or from another cluster, and never run anything against a cluster that is not
local.

## 1. Plan

From the Dockerfiles, compose file and profile, list each service: image, port,
health endpoint, environment variables, and which settings are **secrets**
(passwords, connection strings with credentials, API keys). List dependencies
(database, cache) and how each environment gets them: on the local cluster as a
throwaway container; on staging and production as a managed service (for
example MongoDB Atlas, Amazon DocumentDB, Azure Cosmos DB) given to the app
through a Secret. Show the plan before writing files.

## 2. Branch and write

Branch `chore/kubernetes`. Copy the templates into the project (default
`deploy/`) and fill the `__PLACEHOLDERS__`:

| File                             | Template                                                 | What it holds                                                                                                                                                                |
| -------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deploy/chart/`                  | [`templates/chart/`](templates/chart/)                   | `Chart.yaml`; `values.yaml` (shared: components, probes, resources, ingress); `templates/components.yaml` (a Deployment and Service per component); `templates/ingress.yaml` |
| `deploy/chart/values-local.yaml` | [`values-local.yaml`](templates/chart/values-local.yaml) | Local images (`pullPolicy: Never`), one replica, throwaway database                                                                                                          |
| `deploy/kind-config.yaml`        | [`kind-config.yaml`](templates/kind-config.yaml)         | One-node local cluster                                                                                                                                                       |
| `deploy/README.md`               | (write it)                                               | How to run locally, and what staging/production need                                                                                                                         |

Rules:

- **No secret values** in any file. Components read secrets from a Kubernetes
  Secret named in `envFromSecret`; the platform team creates it (directly, with
  External Secrets, Vault, AWS Secrets Manager or Azure Key Vault). The only
  exception is the local throwaway database, which has no password.
- Every component has **readiness and liveness probes** (HTTP on its health
  path, or TCP), **resource requests and memory limits**, and the hardened
  security settings (non-root, no privilege escalation, all capabilities
  dropped). Set `hardened: false` only for third-party images that need root to
  start (for example the local MongoDB), and say why in a comment.
- Leave `values-staging.yaml` and `values-prod.yaml` out unless the person gives
  the real registry, domain and secret names: write their required settings as
  a checklist in `deploy/README.md` instead of guessing.

## 3. Validate

```bash
helm lint deploy/chart -f deploy/chart/values-local.yaml
helm template app deploy/chart -f deploy/chart/values-local.yaml | kubeconform -strict -summary
helm template app deploy/chart | kubeconform -strict -summary
```

Fix every error before deploying.

## 4. Prove it on a local cluster

```bash
kind create cluster --name <app> --config deploy/kind-config.yaml
docker build -f <service>/Dockerfile -t <app>-<service>:local .   # each service
kind load docker-image <app>-<service>:local --name <app>         # each service
helm --kube-context kind-<app> upgrade --install <app> deploy/chart -f deploy/chart/values-local.yaml --wait --timeout 5m
kubectl --context kind-<app> get pods
kubectl --context kind-<app> port-forward svc/<app>-web 8081:8080   # keep running in a terminal tab
```

Locally the app is reached with `port-forward`, so no ingress controller is
installed. The chart's ingress (on in `values.yaml`, off in `values-local.yaml`)
is for real clusters, where the platform team provides the ingress controller;
set its `className` to theirs.

Then open `http://localhost:8081`, check the main page loads, `/api/health`
answers through the web component, and one real action works end to end. If
something fails, read `kubectl --context kind-<app> describe pod` and `logs`,
fix the chart or image, and redeploy. Leave the cluster running for the person
to try, and tell them how to remove it: `kind delete cluster --name <app>`.

## 5. Update the project

In the same pull request:

- Automation profile: add
  `- Kubernetes: Helm chart in deploy/chart; local cluster: kind (deploy/kind-config.yaml), app via kubectl port-forward on http://localhost:8081`
  and a `- Local deploy:` line with the build, load and `helm upgrade` commands;
- CI (if it exists): add a step that runs `helm lint` and `kubeconform` on the
  rendered chart;
- `deploy/README.md`: what staging and production need from the platform team
  (cluster and namespace, ingress controller class, registry, image pull
  secret, domain and TLS, the Secret names, who approves production deploys).

Commit as `chore: add Helm chart and local Kubernetes setup`, push and open a
pull request listing what was deployed locally and what was checked.

## Never without explicit approval

Any cluster that is not the local `kind-<app>` one; pushing images to a
registry; creating cloud resources; storing or asking for credentials;
deleting a cluster or namespace this skill did not create.
