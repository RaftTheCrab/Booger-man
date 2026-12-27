# DevOps: CI/CD, cloud, Kubernetes

**Pick when:** ci, cd, github actions, workflow, pipeline, deploy, vercel, netlify, cloudflare, aws, gcp, azure, terraform, kubernetes, k8s, kubectl, helm, nginx, reverse proxy, env vars, secrets, monitoring, sre, incident, rollout, "deploy it", "it's down".

Deploys, restarts, migrations and cloud changes are consequential: do them only when the user asked for that exact scope; otherwise prepare the change and name the command that runs it.

## CI (GitHub Actions and friends)
- File: `.github/workflows/<name>.yml`. Trigger on the branches that matter (`on: push: branches: [main]`, `pull_request:`), add `concurrency:` to cancel stale runs.
- Least privilege at the top: `permissions: contents: read` (add `packages: write` / `id-token: write` only where needed).
- Cache + pin versions: `actions/setup-node@v4` with `cache: npm` (or setup-python/uv/go caches), same runtime version as local (`.nvmrc`, `.python-version`, `go.mod`).
- Commands in CI are the same commands from the language card (`npm ci && npm test`, `pytest -q`, `go test -race ./...`). If it fails in CI and passes locally, diff the runtime version, lockfile install (`ci` vs `install`) and env vars first.
- Secrets: `${{ secrets.NAME }}` only in `env:` of the step that needs it; never `echo` them, never `set -x` around them; fork PRs don't get secrets (guard with `if: github.event.pull_request.head.repo.full_name == github.repository` when needed).
- Artifacts: `actions/upload-artifact` for build output; build once, deploy the same artifact to every environment.
- Other systems: GitLab `.gitlab-ci.yml` (stages, `rules:`, `artifacts:`), Azure Pipelines `azure-pipelines.yml` — same principles.
- Verify locally: run every command the workflow runs; lint YAML by eye or `actionlint` if installed.

## Deploy rules
- Environments: dev -> staging/preview -> production. Config comes from env vars per environment; no prod values in code.
- Migrations: backward compatible first (expand: add nullable column/table, deploy code that writes both, backfill, then contract). Never rename/drop a column in the same deploy that still reads it.
- After deploy: hit the health endpoint and one real feature path; check logs for new errors for a minute.
- Have the rollback before starting: previous build/image tag, `kubectl rollout undo`, `vercel rollback`, platform's revert, or `git revert` + redeploy. Say the command.
- Risky changes go behind a feature flag or canary % rollout, not a big bang.
- Never deploy, restart production, rotate secrets, or delete cloud resources on your own initiative — ask with the exact command.

## Cloud basics (AWS / GCP / Azure)
- Credentials from environment / workload identity (OIDC in CI), never committed; scope IAM to the resource and action needed.
- Storage: buckets private by default, encryption on, versioning for critical data, no public ACLs.
- Network: databases and admin ports closed to the internet (no `0.0.0.0/0` on 5432/3306/22); only 443 (and 80 -> redirect) public through the load balancer/reverse proxy.
- Terraform/OpenTofu: `terraform fmt -check`, `terraform validate`, `terraform plan -out=tfplan`, read the plan (anything `destroy`/`replace` gets explicit user eyes), `terraform apply tfplan`. State in remote backend with locking; never commit state or `.tfvars` with secrets.
- Cost: right-size, set budget alerts, delete unused volumes/IPs only when the user confirms.

## Kubernetes / Helm
- Look: `kubectl -n <ns> get pods,deploy,svc,ingress` · `kubectl -n <ns> describe pod <pod>` (events at the bottom) · `kubectl -n <ns> logs -f deploy/<name> --tail=100` · `kubectl -n <ns> logs <pod> --previous` (crashed container's last logs)
- Rollout: `kubectl -n <ns> rollout status deploy/<name> --timeout=120s` · `kubectl -n <ns> rollout undo deploy/<name>` · `kubectl -n <ns> rollout history deploy/<name>`
- Apply: `kubectl apply -f k8s/` · `kustomize build overlays/prod | kubectl apply -f -` · Helm: `helm upgrade --install <rel> <chart> -n <ns> -f values.yaml`, check `helm diff`/`helm get manifest` before.
- Manifests: `resources.requests` + `limits` on every container, `livenessProbe` + `readinessProbe` (and `startupProbe` for slow boots), `securityContext.runAsNonRoot: true`, `readOnlyRootFilesystem` where possible, PodDisruptionBudget for multi-replica services, `replicas >= 2` for zero-downtime rollouts.
- Diagnose: `CrashLoopBackOff` -> logs + `--previous` + describe; `ImagePullBackOff` -> image name/tag or `imagePullSecrets`; `OOMKilled` -> memory limit too low or leak; `Pending` -> requests vs node capacity/quota; `0/1 Running` ready -> readiness probe failing (port/path mismatch).

## Monitoring and incidents
- Logs: structured (JSON), request id, no secrets/PII. Metrics that matter: error rate, latency p50/p95/p99, traffic, saturation (CPU/mem/disk), queue depth.
- Alerts: on symptoms users feel (5xx rate, latency, health check fail), not every CPU spike; every alert links a runbook.
- Incident order: stop the bleeding (rollback / flag off) -> confirm with health check + logs -> find cause -> fix forward -> blameless postmortem with timeline and follow-up actions.
- Status: `curl -i https://host/healthz`, TLS expiry `echo | openssl s_client -connect host:443 2>/dev/null | openssl x509 -noout -dates`, DNS `dig +short host`.

## Gotchas
- CI passes but deploy fails: the deploy job is missing the lockfile copy, secrets, or builds with a different runtime version.
- Env var set in the dashboard but not in the failing environment (preview vs prod); print var NAMES (never values) at boot to debug.
- "Works locally, 502 in prod": app binds 127.0.0.1 instead of 0.0.0.0, or reverse proxy points at the wrong port.
- Nginx: `proxy_pass http://127.0.0.1:3000;` (trailing slash changes path handling), `client_max_body_size` for uploads (default 1m!), WebSocket needs `Upgrade`/`Connection` headers, config test `nginx -t` before reload.
- Secrets in GitHub Actions logs are masked only for registered secrets — derived values (base64, split) leak; don't transform secrets into logs.
- K8s `kubectl apply` of a manifest missing a field the controller defaulted can revert it — check `kubectl diff -f` first when available.
- Preview deploys share the prod database unless the project separates them — check env before testing destructive flows.

## Done means
- CI change: workflow commands run locally, YAML reviewed, run URL/status reported once pushed
- deploy: health check + one real request verified after, rollback command named
- never claim a deploy/rollout succeeded without reading `rollout status`/health output
