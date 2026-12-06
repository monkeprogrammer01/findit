# Security plan

Scope: the FindIt web application, API, database, photo store and the way the
repository is handled. Sources: Milestone 1 QA-3 and C-02, ADR-001, ADR-005.

## Risks and controls

| # | Risk | Control in FindIt | Evidence |
| --- | --- | --- | --- |
| R1 | Unauthenticated user creates or changes data (fake found items, fake claims) | Every write endpoint depends on `CurrentUser`; no token / bad signature / expired → **401**. Tokens are RS256, verified against the SSO JWKS; FindIt stores no passwords (ADR-001). | `test_auth.py`, `test_missing_token_is_counted_as_401` |
| R2 | A student reads another student's claim answers, contact data or a lost report (broken access control) | Role checks (`DeskAdmin`, `SysAdmin`) and ownership checks (author only) in the interface layer; **403** with a generic body; reason written to `audit_log`; public item cards hide storage cell, serial number and answers. | `test_roles.py`, `test_students_cannot_review_or_read_other_answers`, `test_public_view_hides_storage_serial_and_questions` |
| R3 | Item handed to the wrong person (social engineering at the desk) | Secret verification questions; one pending claim per student and no retry after rejection (no answer guessing); handover only for an approved claim **and** the claimant's own student ID; State pattern refuses a second handover. | `test_handover_only_to_the_approved_claimant`, `test_item_cannot_be_handed_over_twice` |
| R4 | Secret key or password appears in the repository | All secrets come from environment variables (`.env`, ignored by git); `.env.example` has placeholders only; production mode refuses to start with the development key, hash key or without a JWKS URL / metrics token. | `.gitignore`, `test_production_refuses_to_start_with_development_settings` |
| R5 | Database dump or stolen volume exposes personal data | AES-256-GCM for campus ID, email, phone, verification answers, claim answers and handover student ID (C-02); HMAC-SHA256 hash for lookup; Postgres port bound to 127.0.0.1. | `test_encryption.py`, `raw_id.startswith("v1:")` in the PostgreSQL test |
| R6 | Development SSO left reachable in production (anyone can mint a desk-admin token) | `/dev-sso` is mounted only when `FINDIT_ENVIRONMENT=local`; production requires `FINDIT_OIDC_JWKS_URL`. | `test_production_with_real_settings_has_no_dev_sso` |
| R7 | Malicious upload (script disguised as a photo, path traversal, disk filling) | File type from magic bytes (JPEG/PNG/WebP only), 5 MB per photo, 5 per item, 10 GB total (C-01), random file names, path check in `LocalPhotoStore`; nginx `client_max_body_size 6m`. | `test_photo_type_is_checked_by_content_not_by_name`, `test_storage_limit_10gb_is_enforced` |
| R8 | Operational data leaks through monitoring endpoints | `/metrics` needs a bearer token (mandatory in production) and nginx returns 404 for `/api/metrics`; metrics contain route templates, not ids or personal data. | `test_metrics_need_the_token_when_it_is_configured` |
| R9 | Log injection or personal data in logs | Request id accepted only if it matches `[A-Za-z0-9._-]{1,64}`; logs contain user ids, not names, emails or answers. | `test_every_response_has_a_request_id` |
| R10 | Clickjacking / content sniffing in the web app | nginx headers: `X-Frame-Options DENY`, `X-Content-Type-Options nosniff`, `Referrer-Policy no-referrer`, CSP `default-src 'self'`. | `frontend/nginx.conf` |

## Transport

TLS 1.3 is required by C-02. It is terminated in front of `web` (campus
reverse proxy). Inside the Docker network traffic is plain HTTP between
containers on one host.

## Audit

`audit_log` records every 403 (role, method, path, reason), every handover,
retention runs, role changes and lost-report creation. System admins read it at
`GET /admin/audit-log`.

## Known gaps

- No rate limiting on the API (nginx `limit_req` would be the next step).
- No automated dependency scanning yet (Dependabot / `pip-audit` in CI).
- Database backups are a documented operator task, not automated.
