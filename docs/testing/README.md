# Testing

**Result on the Milestone 4 code:** `pytest` → **188 passed, 3 skipped** (the 3
skipped are the PostgreSQL tests, which need a database); with PostgreSQL
`pytest -m postgres` → **3 passed**. Total: **191 automated tests**.
CI runs both on every pull request and push to `main`.

## How to run

```bash
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt

pytest                         # unit + API tests, in-memory SQLite, no Docker needed
ruff check . && ruff format --check .

# integration tests on a real PostgreSQL 17 (repository / migrations)
docker run -d --rm --name findit-it-pg -p 55432:5432 -e POSTGRES_PASSWORD=test postgres:17
FINDIT_TEST_POSTGRES_URL=postgresql+psycopg://postgres:test@localhost:55432/postgres pytest -m postgres -v
docker stop findit-it-pg
```

Expected output: `188 passed, 3 skipped` and `3 passed, 188 deselected`.

## Milestone 4 tests (the required kinds)

| Kind | Test | What it proves |
| --- | --- | --- |
| Successful operation | `test_handover.py::test_handover_returns_item_closes_claim_and_is_audited` | Approved claim → 201, claim and item `returned`, one audit entry, "handed over" email, student ID stored encrypted. |
| Successful operation (real DB) | `integration/test_postgres.py::test_full_claim_flow_on_postgres` | Catalog → claim → approve → handover through the HTTP API on PostgreSQL 17 after `alembic upgrade head`. |
| Validation / business failure | `test_resilience.py::test_invalid_catalog_request_leaves_no_partial_item` | One invalid question → 422 and **no** item or question rows (no partial data). |
| Validation / business failure | `test_resilience.py::test_failed_handover_check_changes_nothing` | Wrong student ID → 409; claim stays `approved`, item `claimed`, no handover row, no audit row. |
| Edge case: duplicate request | `test_resilience.py::test_duplicate_handover_request_does_not_repeat_the_operation` | Double-click on "Hand over": second call 409; exactly one handover, audit entry, `ItemReturned` event, email and statistic. |
| Edge case: repeated event | `test_resilience.py::test_repeated_event_does_not_corrupt_statistics_across_instances` | Same event handled by two sessions ("two instances") three times → counted once. |
| Repository / integration | `integration/test_postgres.py::test_migrations_match_the_models` | The schema built by Alembic equals the SQLAlchemy models (no drift). |
| Repository / integration | `integration/test_postgres.py::test_concurrent_consumers_count_an_event_once` | Two consumers race past the "processed?" check; PostgreSQL's primary key keeps the count at 1. |
| Failure / resilience | `test_resilience.py::test_gateway_down_does_not_undo_approval_or_handover` | SMTP gateway down: approve 200 and handover 201 are still saved; each failure is logged and counted in `findit_notification_failures_total`. |
| Failure / resilience | `test_resilience.py::test_readiness_is_503_when_database_is_down` | No database → `/health/ready` 503 (instance leaves the rotation) while `/health` stays 200. |
| Security | `test_observability.py::test_forbidden_call_is_logged_and_counted` | A student calling a desk-admin endpoint → 403, warning log, metric +1. |
| Security | `test_observability.py::test_production_refuses_to_start_with_development_settings` | Outside `local`, missing JWKS URL / AES key / hash key → the app does not start. |
| Security | `test_roles.py`, `test_claims.py::test_students_cannot_review_or_read_other_answers` | Students and sys-admins cannot read claim answers (FR-04, ADR-001). |
| Deployment | `test_observability.py::test_all_instances_share_one_dev_sso_key` | Both instances use one signing key file (mode 0600), so tokens work on either. |

## No external services in unit tests

- **Database:** fresh in-memory SQLite per test (`get_db` override).
- **Email/SMS:** `FakeNotifier` or `BrokenGateway` — no SMTP connection.
- **SSO:** local test issuer; the real RS256 verification code checks the tokens.
- **Photos:** pytest `tmp_path`.

## Suite by file

| File | Tests | Area |
| --- | --- | --- |
| test_lost_reports.py | 25 | Lost reports (FR-01) |
| test_found_items.py | 17 | Cataloging, photos, 10 GB cap (FR-02, C-01) |
| test_matching.py | 12 | Matching (FR-03) |
| test_claims.py | 13 | Claims and State rules (FR-04) |
| test_handover.py | 10 | Handover (FR-05) |
| test_retention.py, test_reports.py | 8 + 12 | 90-day retention and quarterly report (FR-06) |
| test_admin.py | 31 | Users and roles, audit log, retention setting |
| test_auth.py, test_roles.py, test_encryption.py | 6 + 6 + 7 | JWT 401, roles 403 + audit, AES-256-GCM (C-02) |
| test_search.py | 13 | Search and pagination |
| test_notifications.py | 8 | Templates, fake gateway |
| test_item_returned_event.py, test_lost_report_created.py | 2 + 2 | Events and idempotent consumer |
| **test_resilience.py** | **6** | Milestone 4: failures, duplicates, partial data |
| **test_observability.py** | **9** | Milestone 4: logs, metrics, request id, safe config |
| test_health.py | 1 | Liveness |
| **integration/test_postgres.py** | **3** | Milestone 4: PostgreSQL + Alembic |

## Performance (QA-2)

[load-test.md](load-test.md): 20 000 items, 50 users, 3 minutes, 6 908 search
requests, 0 errors, worst p95 = **43 ms** (target ≤ 1 500 ms).

## End-to-end check of the deployment

Done on 6 December 2026 against `docker compose up` (see
[../deployment/README.md](../deployment/README.md#verification)): full flow
through nginx, `backend-a` stopped in the middle of the flow with no failed
request, crash recovery in 12 s, `/health/ready` 503 while PostgreSQL was stopped.
