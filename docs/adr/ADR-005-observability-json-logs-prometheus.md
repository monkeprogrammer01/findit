# ADR-005: Structured JSON logs with a request id and Prometheus metrics

- **Status:** Accepted
- **Date:** 6 December 2026

## Context

With two instances behind nginx, one user action can be served by either
instance, and errors are invisible unless someone reads the audit table. The
quality scenarios need evidence in operation: p95 search ≤ 1.5 s (QA-2),
restoration ≤ 60 s (QA-1) and 100 % of unauthorised attempts blocked and logged
(QA-3). The VM is small (C-01), so a full ELK stack is not an option.

## Decision

- **Logs:** every backend log line is one JSON object on stdout (`ts`, `level`,
  `logger`, `msg`, `request_id`, plus fields such as `route`, `status`,
  `duration_ms`). nginx sets `X-Request-ID`; the backend reuses it (only if it
  matches `[A-Za-z0-9._-]{1,64}`) and returns it in the response.
- **Metrics:** `prometheus-client` counters and a latency histogram per route
  template (not per id), auth failures by status, notification failures,
  business events and retention runs. `GET /metrics` requires
  `Bearer $FINDIT_METRICS_TOKEN` when set (mandatory outside `local`) and is
  blocked at nginx.
- **Health:** `/health` (liveness) and `/health/ready` (database + photo store).
- **Alerts:** rules in `docs/observability/prometheus-alerts.yml`, evaluated by
  campus IT's Prometheus if available.

## Reasons

- With two instances one request id is the only way to follow a user action.
- QA-2 (p95 ≤ 1.5 s) and QA-3 (every rejected call logged) need numbers, not
  only an audit table.
- JSON logs and an in-process metrics library add no container (C-01) and keep
  data on campus (C-02).

## Alternatives considered

- **Plain-text logs only.** Cannot be filtered by request id or status.
- **OpenTelemetry tracing + collector.** Valuable with several services; with one
  monolith the request id gives most of the benefit at no extra container.
- **Hosted APM (Sentry, Datadog).** Sends campus data to a third party (C-02).

## Consequences

**Positive**

- One `grep request_id` follows a request through nginx and the backend.
- Rejected calls are now visible three ways: the audit row (unchanged), a
  warning log line and `findit_auth_failures_total`.
- Tested: `test_observability.py` (request id, metrics, 401/403 counting, metrics
  token), `test_resilience.py` (notification failures counted).

**Negative**

- Metrics are per process; Prometheus must scrape both instances directly.
- Logs stay in Docker's json-file driver; retention is whatever the host keeps.
