# Observability plan

Decision record: [ADR-005](../adr/ADR-005-observability-json-logs-prometheus.md).
Alert rules: [prometheus-alerts.yml](prometheus-alerts.yml).

## Logs

Every backend line is JSON on stdout: `docker compose logs -f backend-a backend-b`.

```json
{"ts": "2026-12-06T16:23:50.708+00:00", "level": "INFO", "logger": "findit.http", "msg": "request",
 "request_id": "a5027dbfbb17432085945ace50151d8b", "method": "GET", "route": "/claims/me",
 "status": 200, "duration_ms": 4.8}
```

| Event | Logger / level | Fields |
| --- | --- | --- |
| Every API request (except health/metrics) | `findit.http` INFO, WARNING for 5xx | method, route, status, duration_ms, request_id |
| Missing / invalid token (401) | `findit.security` WARNING | status, reason |
| Forbidden call (403) | `findit.security` WARNING (+ `audit_log` row) | status, user_id, path, reason |
| Email/SMS gateway failure | `findit.notifications` ERROR with stack trace | subject |
| Readiness failure (DB / photo store) | `findit.health` ERROR | — |
| Retention job result or failure | `app.application.retention` INFO / ERROR | marked count |
| Unsafe production configuration | `findit.startup` CRITICAL, then exit | problem |

The same `request_id` is set by nginx, logged by the backend and returned to the
client in `X-Request-ID`, so a user's error report can be traced to one log line.

## Metrics (`GET /metrics`, Prometheus format)

| Metric | Type | Labels | Used for |
| --- | --- | --- | --- |
| `findit_http_requests_total` | counter | method, route, status | traffic, error rate |
| `findit_http_request_duration_seconds` | histogram | method, route | p95 latency of search (QA-2) |
| `findit_auth_failures_total` | counter | status (401/403) | attack / misconfiguration (QA-3) |
| `findit_notification_failures_total` | counter | — | gateway health (FR-03) |
| `findit_business_events_total` | counter | action | lost reports, found items, claims, handovers per day |
| `findit_retention_job_runs_total` | counter | result | FR-06 job health |

Health endpoints: `/health` (liveness, Docker restart), `/health/ready`
(database + photo store; nginx and Docker health checks).

## Alerts

| Alert | Condition | Why |
| --- | --- | --- |
| FindItInstanceDown | an instance not scraped for 1 min | QA-1, the other instance carries the load |
| FindItHighErrorRate | > 2 % of requests 5xx for 5 min | something is broken for users |
| FindItSearchSlow | search p95 > 1.5 s for 10 min | QA-2 target |
| FindItForbiddenSpike | > 20 × 403 in 10 min | possible probing of private claim data (QA-3) |
| FindItNotificationsFailing | > 5 failed messages in 15 min | students miss match / pickup notices |
| FindItRetentionJobFailed | any failed run in a day | FR-06 |

## Monitoring platform

A real monitoring platform is optional for this milestone. The metrics and
rules are ready for the campus Prometheus/Grafana; the team has not deployed one.
Without it, the same signals are available from `docker compose logs` and
`curl -H "Authorization: Bearer $FINDIT_METRICS_TOKEN" localhost:8000/metrics`.
