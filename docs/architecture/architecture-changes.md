# Architecture changes since Milestone 3

The style is unchanged: a **layered modular monolith** (Milestone 2), one
PostgreSQL database and one photo store. Milestone 4 changes how it is deployed,
observed and checked. Every change below is reflected in the diagrams in this
folder; diagrams were not changed to describe anything that is not in the code.

| # | What changed | Why | Driven by |
| --- | --- | --- | --- |
| 1 | **Two backend instances behind nginx** (`backend-a`, `backend-b`) with `max_fails` and `proxy_next_upstream`; Docker `restart: unless-stopped` | Milestone 2 promised two instances behind a load balancer, but Milestone 3 ran only one (stated as a gap). One crashed process now does not stop the service, and Docker restarts it (measured: 12 s to healthy). | QA-1 Availability (≤ 60 s, ≥ 99.5 %), ADR-004 |
| 2 | **Web application built and served by nginx**; nginx also proxies `/api` | The React app existed only as `npm run dev`. nginx serves the static build and is the single public entry point, so the backend ports stay on 127.0.0.1. | Stakeholder needs (students, desk), C-01, ADR-004 |
| 3 | **Migration job** (`migrate` service, `alembic upgrade head`) | The Milestone 3 image did not contain `alembic/`, so a fresh `docker compose up` started a backend with **no tables**. Running migrations once, before both instances, avoids two instances racing on DDL. | Deployment readiness, ADR-004 |
| 4 | **Readiness check** `/health/ready` (database + photo store); the Docker health check and nginx use it | `/health` only proved the process was alive. An instance without a database must leave the rotation. | QA-1 |
| 5 | **Structured JSON logs + request id**, **Prometheus `/metrics`** (protected by a token, blocked at nginx) | Milestone 3 had no way to see failures except the audit table. Operators need to see 5xx, slow searches, rejected calls and notification failures. | QA-1, QA-2, QA-3, ADR-005 |
| 6 | **Fail-fast production settings**: outside `local` the app refuses to start without a JWKS URL, a real AES key, a real hash key and a metrics token | ADR-001 amendment listed "production must set the JWKS URL, or dev SSO would be reachable" as a risk; now it is enforced. | QA-3, C-02, ADR-001 |
| 7 | **Shared development SSO key** (file in the `devsso` volume) | With two instances each process generated its own RSA key, so a token from instance A was rejected by instance B (random 401s). Found while testing change 1. | QA-1, ADR-004 |
| 8 | **`ItemReturned` event + idempotent consumer** (merged after Milestone 3) | Handover publishes an event; the statistics consumer counts each event once using `processed_events (event_id, consumer)` as a primary key. Safe with two instances and with redelivery. | FR-06 reports, ADR-003 |
| 9 | **CI**: PostgreSQL integration job, frontend build, compose validation and image builds | SQLite unit tests could not catch migration drift or PostgreSQL-only behaviour. | Quality of all FRs |

Unchanged: the four layers, ADR-001 (SSO, no passwords), ADR-002 (State pattern),
FR-01…FR-06, C-01, C-02 and the three quality scenarios from Milestone 1.
