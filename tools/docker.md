# Docker

**Pick when:** docker, dockerfile, `compose.yaml`, `docker-compose.yml`, container, image, podman, "runs in docker", "containerize", "docker run", "port already allocated".

## Check tools
`docker --version` · `docker info` (daemon running? On Windows/macOS this needs Docker Desktop / colima started) · `docker compose version` (v2 plugin: `docker compose`, not `docker-compose`)

## Dockerfile shape
```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
ENTRYPOINT ["node", "dist/server.js"]
```
- Multi-stage: build deps + compile in a builder, copy only the artifact into a small runtime (slim/alpine/distroless/scratch).
- Copy the dependency manifest + lockfile before the source so `RUN install` stays cached when only code changes.
- Pin base image major versions (`node:22-alpine`, `python:3.12-slim`, `golang:1.23-alpine`), not `latest`.
- Run as non-root (`USER node` / `USER app` created with `adduser`). Never run the server as root.
- `ENTRYPOINT ["exec","form"]` (JSON array) so PID 1 gets signals; add `CMD` for default args.
- `.dockerignore`: `.git`, `node_modules`, `dist`, `.venv`, `*.log`, `.env*`, `target`, `build`, coverage. Smaller context = faster builds and no secret leaks.
- Health endpoint in the app (`/healthz`) + `HEALTHCHECK` so compose/orchestrators know readiness.
- Never bake secrets: no `ENV SECRET=...`, no `ARG SECRET` (visible in `docker history`), no `COPY .env`. Pass at runtime (`--env-file`, `-e`, compose `env_file`, orchestrator secrets). Build secrets via BuildKit `--mount=type=secret` if a private registry needs auth.
- `.env` for compose stays local, gitignored; commit `.env.example` with names only.

## Compose
- `compose.yaml` (or `docker-compose.yml` if exists): services with `build: .`, `ports: "3000:3000"`, `environment:` / `env_file: .env.local`, `depends_on: { db: { condition: service_healthy } }`, `healthcheck:`, named `volumes:` for DB data, `restart: unless-stopped`.
- Dev hot reload: bind mount source (`volumes: - .:/app`) + a dev target in the Dockerfile; don't mount over `node_modules` without an anonymous volume or named volume.
- Don't publish DB ports to `0.0.0.0` unless asked (`127.0.0.1:5432:5432` for local access).

## Commands
Build: `docker build -t app:dev .` · `docker build --target build -t app:build .` · `docker build --platform linux/amd64 -t app .` · `docker builder prune` (destructive-ish, frees cache)
Run: `docker run --rm -p 3000:3000 --env-file .env.local app:dev` · `docker run --rm -it app:dev sh`
Compose: `docker compose up -d --build` · `docker compose ps` · `docker compose logs -f --tail=100 web` · `docker compose exec web sh` · `docker compose restart web` · `docker compose down` (`-v` deletes volumes/data — ask first)
Inspect: `docker ps -a` · `docker logs -f <container>` · `docker inspect <container>` · `docker image ls` · `docker history <image>` · `docker stats --no-stream`
Cleanup (ask first): `docker system df` to see usage, then `docker system prune` / `docker builder prune` / `docker volume prune`.

## Debug order
1. Build fails at `COPY x`: x missing from context (`.dockerignore`) or wrong path relative to context.
2. Container exits immediately: `docker run --rm -it app:dev sh` then run the entrypoint command by hand; read the error.
3. `exec format error`: image built for another arch -> `--platform linux/amd64` (or arm64) on build/run.
4. `port is already allocated`: `docker ps` / host port owner (`lsof -i :3000`, Windows `Get-NetTCPConnection -LocalPort 3000 -State Listen`) -> use another host port `-p 3001:3000` or stop the container you started.
5. Healthy container but app unreachable: app bound to `127.0.0.1` inside the container — bind `0.0.0.0`.
6. DNS/connection errors between services: use the service name as hostname (`db:5432`), not `localhost`.
7. Permissions on bind-mounted files: container user uid vs host uid; fix ownership or run with matching `user:`.
8. Image huge: check `docker image ls` + `docker history`; multi-stage + `.dockerignore` + slimmer base.

## Gotchas
- Containers are ephemeral: data written inside without a volume is lost on `docker compose down`/recreate.
- Rebuild after code changes: `docker compose up -d --build` (a plain `up` reuses the old image).
- Layer cache is invalidated by any changed `COPY` source: order Dockerfile from least to most frequently changed.
- Alpine uses musl: Python wheels / native node modules sometimes have no musl build -> use `-slim` (Debian) instead.
- `localhost` inside a container is the container itself, never the host (use `host.docker.internal` on Docker Desktop, the service name in compose).
- `docker compose down -v` deletes database volumes; `docker volume prune` deletes unused volumes — both are data loss, ask first.
- Logs hold secrets if the app logs env/config at boot — check logs before pasting them anywhere.

## Done means
- `docker build` succeeds; image size reported
- container runs and answers a real request through the mapped port (`curl -i` output shown)
- healthcheck reports healthy (`docker inspect --format '{{.State.Health.Status}}' <c>`)
- compose services up if compose was changed; report exact commands + results
