# FindIt

[![CI](https://github.com/monkeprogrammer01/findit/actions/workflows/ci.yml/badge.svg)](https://github.com/monkeprogrammer01/findit/actions/workflows/ci.yml)

**Automated University & Campus Lost and Found Management System**

## Team 404

| Member | Student ID |
| --- | --- |
| Yerkebulan Kenzhegali | 240107051 |
| Arsen Seitkali | 240107064 |
| Begzhan Imangali | 240107042 |
| Zhumash Nurdaulet (left the team) | 240107053 |

## Problem

On university campuses, lost and found is split across physical security desks,
social media channels (Telegram, WhatsApp, Instagram) and paper notice boards.
Matches are slow, storage backlogs grow, ownership claims are hard to verify, and
campus administration has no operational visibility.

FindIt centralises lost-item reports and found-item cataloging, matches items on
structured metadata (category, location, date, attributes), and records a verified
handover to the rightful owner.

## Scope

**In scope**

- Digital lost-item reporting and found-item cataloging
- Metadata tag matching (category, location, date, attributes)
- Claim verification with secret verification questions
- Admin dashboard for physical desk inventory and handover logging
- Automated email/SMS status notifications

**Out of scope**

- Shipping or courier delivery
- RFID/Bluetooth hardware tracking tags
- Monetary rewards or escrow payments
- Public off-campus / citywide marketplace

## Main functionality

| Who | What they can do | Requirement |
| --- | --- | --- |
| Student / staff | Report a lost item; search the catalog; see suggested matches with a score; claim a found item by answering its secret questions; track claims and see where to pick the item up | FR-01, FR-03, FR-04 |
| Desk admin | Catalog a found item with photos, storage cell and secret questions; review claims (answers next to the correct ones); approve or reject; hand the item over after checking the student ID | FR-02, FR-04, FR-05 |
| System admin | Manage roles, read the audit log, change the retention period, get the quarterly report | FR-06 |
| System | Matches lost and found items automatically and emails the owner; marks items older than 90 days as eligible for disposal every night; encrypts personal data (AES-256-GCM) | FR-03, FR-06, C-02 |

## Technologies

| Part | Technology |
| --- | --- |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, Alembic, APScheduler, PyJWT (RS256), cryptography (AES-256-GCM), prometheus-client |
| Frontend | React 19, React Router 7, TypeScript, Vite 6 |
| Database / storage | PostgreSQL 17, Docker volume for photos |
| Deployment | Docker Compose, nginx 1.27 (static files, reverse proxy, load balancer), MailHog for local email |
| Quality | pytest (191 tests), ruff, Locust load test, GitHub Actions CI |

## Architecture

A **layered modular monolith** (interface, application, domain, infrastructure)
deployed as two identical backend instances behind nginx, with PostgreSQL and a
photo volume. Identity comes from University SSO; notifications go through an
email/SMS gateway.

| Document | |
| --- | --- |
| Container diagram | [docs/architecture/container-diagram.md](docs/architecture/container-diagram.md) |
| Component diagram (claim and handover) | [docs/architecture/component-diagram.md](docs/architecture/component-diagram.md) |
| Deployment diagram | [docs/architecture/deployment-diagram.md](docs/architecture/deployment-diagram.md) |
| Class diagram (State pattern) | [docs/architecture/claim-flow-class-diagram.md](docs/architecture/claim-flow-class-diagram.md) |
| Changes since Milestone 3 | [docs/architecture/architecture-changes.md](docs/architecture/architecture-changes.md) |
| ADR-001 University SSO (amended) | [docs/adr/ADR-001-university-sso.md](docs/adr/ADR-001-university-sso.md) |
| ADR-002 State pattern for claims | [docs/adr/ADR-002-claim-state-pattern.md](docs/adr/ADR-002-claim-state-pattern.md) |
| ADR-003 `ItemReturned` event, idempotent consumer | [docs/adr/ADR-003-item-returned-event-idempotent-consumer.md](docs/adr/ADR-003-item-returned-event-idempotent-consumer.md) |
| ADR-004 nginx + two instances + migration job | [docs/adr/ADR-004-deployment-nginx-two-instances-migration-job.md](docs/adr/ADR-004-deployment-nginx-two-instances-migration-job.md) |
| ADR-005 JSON logs + Prometheus metrics | [docs/adr/ADR-005-observability-json-logs-prometheus.md](docs/adr/ADR-005-observability-json-logs-prometheus.md) |
| Testing | [docs/testing/README.md](docs/testing/README.md), [load test](docs/testing/load-test.md) |
| Deployment | [docs/deployment/README.md](docs/deployment/README.md) |
| Security plan | [docs/security/README.md](docs/security/README.md) |
| Observability plan | [docs/observability/README.md](docs/observability/README.md) |

## Project layout

```
backend/
  app/
    interface/       # FastAPI routers, auth dependencies, middleware, scheduler
    application/     # use cases: reports, cataloging, matching, claims, handover, retention, events
    domain/          # claim states, match rules, events (no FastAPI / SQLAlchemy)
    infrastructure/  # database, crypto, SSO tokens, photo store, email/SMS, metrics and logs
  alembic/           # database migrations
  tests/             # unit and API tests; tests/integration = PostgreSQL tests
  loadtest/, scripts/
frontend/            # React app + nginx.conf + Dockerfile
docs/
  architecture/  adr/  testing/  deployment/  security/  observability/
docker-compose.yml   # db, migrate, backend-a, backend-b, web, mailhog
.env.example         # template for .env (never commit .env)
```

## Installation and deployment (Docker)

Requires Docker with Compose v2. Full guide, environment variables and the
verification log: [docs/deployment/README.md](docs/deployment/README.md).

```bash
git clone https://github.com/monkeprogrammer01/findit.git && cd findit
cp .env.example .env          # set POSTGRES_PASSWORD; change ports if they are taken
docker compose up -d --build
docker compose ps             # backend-a, backend-b, db, web healthy; migrate exited (0)
```

| What | URL |
| --- | --- |
| Web application | http://localhost:8080 |
| API docs (Swagger) | http://localhost:8080/api/docs |
| Emails sent (MailHog) | http://localhost:8025 |

Sign in with `student001@sdu.edu.kz`, `desk001@sdu.edu.kz` or `admin001@sdu.edu.kz`
(development SSO). In Swagger get a token with
`POST /dev-sso/token?role=student|desk_admin|sys_admin` and press **Authorize**.

Stop with `docker compose down`; `docker compose down -v` also deletes the data.

## Running the tests

```bash
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
ruff check . && ruff format --check .
pytest                                    # 188 passed, 3 skipped (PostgreSQL tests)
```

PostgreSQL integration tests (migrations, full flow, concurrent consumers):

```bash
docker run -d --rm --name findit-it-pg -p 55432:5432 -e POSTGRES_PASSWORD=test postgres:17
FINDIT_TEST_POSTGRES_URL=postgresql+psycopg://postgres:test@localhost:55432/postgres pytest -m postgres
```

See [docs/testing/README.md](docs/testing/README.md) for what each test proves.

## Development without Docker for the backend

```bash
docker compose up -d db mailhog
cd backend && source .venv/bin/activate
alembic upgrade head
uvicorn app.main:app --reload             # http://localhost:8000/docs

cd frontend && npm install && npm run dev # http://localhost:5173, proxies /api to :8000
```

(When backend-a is not running, port 8000 is free for this.)

## API overview

| Area | Endpoints | Who |
| --- | --- | --- |
| Lost reports (FR-01) | `POST /lost-reports`, `GET /lost-reports/me`, `GET/PATCH/DELETE /lost-reports/{id}` | author |
| Matches (FR-03) | `GET /lost-reports/{id}/matches` | author, staff |
| Found items (FR-02) | `POST /found-items`, `POST /found-items/{id}/photos`, `GET /found-items/{id}/full` | desk_admin |
| Search | `GET /found-items?q=&category=&location=&date_from=&date_to=&color=&limit=&offset=` | everyone |
| Item card | `GET /found-items/{id}`, `GET /found-items/{id}/questions`, `GET /found-items/{id}/photos/{name}` | everyone |
| Claims (FR-04) | `POST /found-items/{id}/claims`, `GET /claims/me` | student |
| Claim review | `GET /claims?status=`, `GET /claims/{id}`, `POST /claims/{id}/approve`, `POST /claims/{id}/reject` | desk_admin |
| Handover (FR-05) | `POST /claims/{id}/handover` | desk_admin |
| Admin (FR-06) | `GET /admin/users`, `PATCH /admin/users/{id}/role`, `GET /admin/audit-log`, `GET/PUT /admin/settings/retention`, `GET /reports/quarterly` | sys_admin |
| Operations | `GET /health`, `GET /health/ready`, `GET /metrics` (token) | infrastructure |

## CI

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) on every pull
request and push to `main`: ruff lint and format check, `pytest`, PostgreSQL 17
integration tests, frontend build, `docker compose config` and image builds.

## Team contributions

| Member | Contribution | Repository evidence |
| --- | --- | --- |
| Yerkebulan Kenzhegali (240107051) | Found-item cataloging and photos (FR-02), search, matching (FR-03), email notifications, claims with the State pattern (FR-04), handover (FR-05), `ItemReturned` event with a duplicate-safe statistics consumer; ADR-002, ADR-003 | Commits `4b72e88`, `e27d5c7`, `d7fc851`, `097e164`, `bf87a9b`, `9a060e2`, `4024dba`; PR #10–#15, #19 |
| Arsen Seitkali (240107064) | Repository and FastAPI skeleton, Docker Compose, backend Dockerfile, GitHub Actions CI; React frontend: login shell, catalog, claim form, lost reports with match scores; `LostReportCreated` audit event | Commits `43307e9`, `b60d4af`, `abb7e72`, `8854a8a`, `bad565b`, `26d51f2`, `41f8217`; PR #1–#3, #20–#24 |
| Begzhan Imangali (240107042) | Database and migrations, SSO/JWT auth, roles with 403 + audit, AES-256-GCM encryption, lost reports (FR-01), retention job and quarterly report (FR-06), admin endpoints, load test; Milestone 4: logs/metrics/readiness, nginx + two instances + migration job, resilience and PostgreSQL tests, ADR-004, ADR-005 | Commits `7401d91`, `39029e8`, `ed6563c`, `380f3e1`, `55b4594`, `41e63f3`, `deef117`, `cc7dc88`; PR #4–#9, #16–#18; branch `milestone-4/final-architecture` |
| Zhumash Nurdaulet (240107053) | Left the team; no contribution to Milestone 4 | — |

## Known limitations

- **No public deployment.** The university has not issued OIDC credentials, so the
  system runs with the development SSO (`FINDIT_ENVIRONMENT=local`). Production
  mode is implemented and refuses to start without real SSO and keys.
- **Desk-admin and system-admin screens in the web app are placeholders.** Those
  roles use Swagger UI (`/api/docs`); the API is complete and tested.
- **SMS is a stub** that only logs; email goes to MailHog locally.
- **One VM, one PostgreSQL.** Two backend instances cover a process crash; a host
  or database failure is recovered by Docker restart and the volume, not by
  failover. Backups are a manual operator task.
- **In-process event bus.** An event is lost if the process dies right after the
  handover commit (the handover itself is safe). `LostReportCreated` still keeps
  processed ids in memory.
- **TLS 1.3** is expected from the campus reverse proxy in front of nginx; the
  compose stack itself serves HTTP on localhost.
- No API rate limiting and no automated dependency scanning yet.
