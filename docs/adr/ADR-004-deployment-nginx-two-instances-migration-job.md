# ADR-004: Deploy with Docker Compose — nginx in front of two backend instances and a one-shot migration job

- **Status:** Accepted
- **Date:** 6 December 2026

## Context

Quality attribute 1 (Milestone 1) requires service to be restored within 60
seconds after an instance or database failure and ≥ 99.5 % uptime with up to 200
concurrent users. Milestone 2 chose two instances of the monolith behind a load
balancer; Milestone 3 still ran one. Constraint C-01 limits hosting to Docker
containers on one low-tier VM. Milestone 3 also had a hidden deployment bug: the
image did not include the Alembic migrations, so a fresh database had no tables.

## Decision

One `docker-compose.yml` describes the production-like deployment:

- **web** — nginx serves the React build and is the only public port. It proxies
  `/api/*` to an upstream of `backend-a` and `backend-b` (`max_fails=2
  fail_timeout=10s`, `proxy_next_upstream error timeout 502 503 504`). nginx does
  **not** retry POST requests on the other instance (its default for
  non-idempotent methods), so a handover is never executed twice by the proxy.
  It blocks `/api/metrics` and adds security headers.
- **backend-a / backend-b** — the same image, `restart: unless-stopped`, health
  check on `/health/ready`. Only `backend-a` runs the daily retention scheduler.
  Both share the photo volume and the development-SSO key file.
- **migrate** — the same image runs `alembic upgrade head` once and exits; the
  backends start only after it succeeds (`service_completed_successfully`).
- **db** — PostgreSQL 17 with a named volume; port bound to 127.0.0.1 only.

## Reasons

- QA-1 needs the service to survive one failed instance: two instances behind
  nginx plus automatic restart give that on a single low-tier VM (C-01).
- A fresh database had no tables; the schema must be created by the deployment
  itself, and exactly once, not by two instances at the same time.
- Only nginx is public, so the backend, database and metrics are not reachable
  from outside.

## Alternatives considered

- **Run migrations in each backend's entrypoint.** Two instances would run DDL at
  the same time on every start.
- **Kubernetes (k3s) with a Deployment of 2 replicas.** Better self-healing, but
  too heavy for a low-tier VM (C-01) and for a four-person team to operate.
- **`deploy.replicas: 2` on one compose service.** Works with Docker DNS, but the
  instances are not individually addressable for the retention-only-once rule and
  for the demo of stopping one instance.
- **Managed PaaS (Render/Railway).** Would give a public URL, but free tiers sleep
  after inactivity (breaks QA-1) and the database would leave campus control (C-02).

## Consequences

**Positive**

- `cp .env.example .env && docker compose up -d --build` reproduces the whole
  system on any machine with Docker.
- Verified on 6 December 2026: stopping `backend-a` mid-flow did not fail any
  request; a crashed process was restarted and healthy again in 12 s.
- Schema creation is part of the deployment, not a manual step.

**Negative**

- One VM is still a single point of failure; PostgreSQL has no replica, so a DB
  crash is recovered by Docker restart + volume, not by failover. Backups
  (`pg_dump` cron) are an operator task.
- TLS 1.3 (C-02) is terminated outside this compose file (campus proxy or a
  Caddy container) — documented, not automated.
