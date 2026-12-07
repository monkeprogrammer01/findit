# Deployment — Option B: reproducible local deployment

FindIt is deployed with Docker Compose on one host (ADR-004). The same commands
work on a laptop and on a campus VM. There is no public URL: the university has
not issued SSO (OIDC) credentials, and a public instance would need them.

Diagram: [../architecture/deployment-diagram.md](../architecture/deployment-diagram.md)

## Required software

| Software | Version | Used for |
| --- | --- | --- |
| Docker Engine / Docker Desktop | 24+ with Compose v2 | everything below |
| Git | any | clone the repository |
| Python | 3.12 (optional) | running tests or the backend without Docker |
| Node.js | 22 (optional) | frontend dev server with hot reload |

Free ports on the host: 8080 (web), 8000 (backend-a, localhost only), 5432,
1025 and 8025 (localhost only). Each one can be changed in `.env`.

## Configuration files

| File | Purpose | Committed? |
| --- | --- | --- |
| `.env.example` | Template for the compose stack | yes |
| `.env` | Your values (copy of the template) | **no** — in `.gitignore` |
| `backend/.env.example` | Backend running on the host without Docker | yes |
| `docker-compose.yml` | db, migrate, backend-a, backend-b, web, mailhog | yes |
| `backend/Dockerfile` | Backend + Alembic image, non-root user | yes |
| `frontend/Dockerfile`, `frontend/nginx.conf` | React build served by nginx, `/api` proxy and load balancing | yes |
| `docs/observability/prometheus-alerts.yml` | Alert rules for an external Prometheus | yes |

## Environment variables

| Variable | Required | Example / default | Meaning |
| --- | --- | --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | yes | `findit`, *your password*, `findit` | Database account created on first start |
| `WEB_PORT` | no | `8080` | Public port of nginx |
| `POSTGRES_PORT`, `BACKEND_PORT`, `MAILHOG_SMTP_PORT`, `MAILHOG_UI_PORT` | no | `5432`, `8000`, `1025`, `8025` | Host ports (bound to 127.0.0.1) |
| `FINDIT_ENVIRONMENT` | no | `local` | `local` enables dev SSO; anything else is production mode |
| `FINDIT_ENCRYPTION_KEY` | production | base64 of 32 random bytes | AES-256-GCM key (C-02) |
| `FINDIT_CAMPUS_ID_HASH_KEY` | production | random string | HMAC key for campus-ID lookup |
| `FINDIT_OIDC_JWKS_URL` | production | `https://sso.<university>/.well-known/jwks.json` | University SSO public keys |
| `FINDIT_METRICS_TOKEN` | production | random string | Bearer token for `/metrics` |

Compose sets the internal ones itself (`FINDIT_DATABASE_URL`, `FINDIT_ROOT_PATH=/api`,
`FINDIT_LOG_FORMAT=json`, `FINDIT_DEV_SSO_KEY_FILE`, SMTP host). In production mode
the backend **refuses to start** if any production variable is missing.

Generate secrets:

```bash
python3 -c "import os,base64;print(base64.b64encode(os.urandom(32)).decode())"   # FINDIT_ENCRYPTION_KEY
python3 -c "import secrets;print(secrets.token_urlsafe(32))"                     # hash key, metrics token
```

## Database setup

Nothing manual. The `db` service creates the database from `POSTGRES_*` on its
first start (volume `pgdata`). The `migrate` service then runs
`alembic upgrade head` and exits; both backends wait for it. Optional test data
(20 000 found items for the load test), from `backend/` on the host:
`FINDIT_DATABASE_URL=postgresql+psycopg://findit:<password>@localhost:5432/findit python -m scripts.seed_found_items 20000`.

## Build, test, start

```bash
git clone https://github.com/monkeprogrammer01/findit.git && cd findit
git checkout v1.0.0

cp .env.example .env                 # then set POSTGRES_PASSWORD

# build
docker compose build

# test (backend, no Docker needed)
cd backend && pip install -r requirements-dev.txt && pytest && cd ..

# start
docker compose up -d
docker compose ps                    # backend-a, backend-b, db, web: (healthy); migrate: exited (0)
```

| What | URL |
| --- | --- |
| Web application | http://localhost:8080 |
| API docs (Swagger) | http://localhost:8080/api/docs |
| Readiness | http://localhost:8080/api/health/ready |
| Emails sent (MailHog) | http://localhost:8025 |

Sign in on the web app with `student001@sdu.edu.kz`, `desk001@sdu.edu.kz` or
`admin001@sdu.edu.kz` (development SSO). In Swagger use
`POST /dev-sso/token?role=student|desk_admin|sys_admin` and **Authorize**.

Logs: `docker compose logs -f backend-a backend-b` (JSON lines).
Stop: `docker compose down` (data kept) or `docker compose down -v` (data deleted).

## Production differences

1. Set `FINDIT_ENVIRONMENT=production` and the four production variables.
2. Put TLS 1.3 in front of `web` (campus reverse proxy, or a Caddy container).
3. Back up PostgreSQL daily: `docker compose exec db pg_dump -U findit findit > backup.sql`.
4. Point the campus Prometheus at both backends and load `prometheus-alerts.yml`.

## Verification

Run on 6 December 2026 (macOS, Docker 29.9, fresh volumes):

| Check | Result |
| --- | --- |
| `docker compose up -d --build` | migrate exited 0 (4 migrations), both backends and web healthy |
| 10× `GET /api/me` with one token (round robin over both instances) | 10 × 200 |
| Report → catalog → match (0.923) → claim → student approve 403 → admin approve 200 | as expected |
| `docker compose stop backend-a`, then handover and 6 more requests | handover 201, duplicate 409, 6 × 200 — no failed request |
| Emails in MailHog | possible match, claim approved, item handed over |
| Kill the uvicorn process in backend-a | restarted and healthy again after **12 s** (QA-1: ≤ 60 s) |
| `docker compose stop db` | `/health/ready` → 503; after `start db` → 200 |
| `GET /api/metrics` from outside | 404 (blocked by nginx) |
