"""Milestone 4: logs and metrics.

Logs are one JSON object per line on stdout, so `docker compose logs` and any log
collector can filter them by field. Every line written while a request is running
carries the request id from the X-Request-ID header.

Metrics use the Prometheus text format and are served by GET /metrics. Each
backend instance keeps its own counters; Prometheus scrapes both instances.
"""

import json
import logging
import sys
from contextvars import ContextVar
from datetime import UTC, datetime

from prometheus_client import CollectorRegistry, Counter, Histogram

request_id_var: ContextVar[str | None] = ContextVar("request_id", default=None)

REGISTRY = CollectorRegistry()

HTTP_REQUESTS = Counter(
    "findit_http_requests_total",
    "HTTP requests handled by the API",
    ["method", "route", "status"],
    registry=REGISTRY,
)
HTTP_LATENCY = Histogram(
    "findit_http_request_duration_seconds",
    "Time to answer an HTTP request",
    ["method", "route"],
    buckets=(0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 1.5, 3.0, 10.0),
    registry=REGISTRY,
)
AUTH_FAILURES = Counter(
    "findit_auth_failures_total",
    "Rejected calls: 401 (no or bad token) and 403 (wrong role or not the owner)",
    ["status"],
    registry=REGISTRY,
)
NOTIFICATION_FAILURES = Counter(
    "findit_notification_failures_total",
    "Email or SMS messages the gateway did not accept",
    registry=REGISTRY,
)
BUSINESS_EVENTS = Counter(
    "findit_business_events_total",
    "Completed business actions (lost report, found item, claim, handover)",
    ["action"],
    registry=REGISTRY,
)
RETENTION_RUNS = Counter(
    "findit_retention_job_runs_total",
    "Runs of the daily 90-day retention job",
    ["result"],
    registry=REGISTRY,
)


class JsonFormatter(logging.Formatter):
    """One JSON object per log line. Extra fields come from logger.info(..., extra={})."""

    _SKIP = set(vars(logging.makeLogRecord({}))) | {"message", "asctime"}

    def format(self, record: logging.LogRecord) -> str:
        data = {
            "ts": datetime.fromtimestamp(record.created, UTC).isoformat(timespec="milliseconds"),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
        }
        request_id = request_id_var.get()
        if request_id:
            data["request_id"] = request_id
        for key, value in vars(record).items():
            if key not in self._SKIP and not key.startswith("_"):
                data[key] = value
        if record.exc_info:
            data["exc"] = self.formatException(record.exc_info)
        return json.dumps(data, ensure_ascii=False, default=str)


def configure_logging(level: str = "INFO", fmt: str = "json") -> None:
    handler = logging.StreamHandler(sys.stdout)
    if fmt == "json":
        handler.setFormatter(JsonFormatter())
    else:
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s"))
    handler.set_name("findit")
    root = logging.getLogger()
    # replace only our own handler, so pytest's caplog handler stays in place
    root.handlers[:] = [h for h in root.handlers if h.get_name() != "findit"] + [handler]
    root.setLevel(level.upper())
