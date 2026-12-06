"""Milestone 4: logs, metrics, request ids and safe production settings."""

import json
import logging
import stat

import pytest

from app.config import Settings, get_settings
from app.infrastructure.auth.fake_sso import load_or_create_key
from app.infrastructure.observability import REGISTRY, JsonFormatter, request_id_var
from app.main import UnsafeConfiguration, create_app
from tests.helpers import STUDENT, create_found_item


def metric(name: str, **labels) -> float:
    return REGISTRY.get_sample_value(name, labels) or 0.0


# ---- request id ----


def test_every_response_has_a_request_id(client):
    generated = client.get("/health")
    kept = client.get("/health", headers={"X-Request-ID": "nginx-abc123"})
    unsafe = client.get("/health", headers={"X-Request-ID": "bad id\nwith newline"})

    assert len(generated.headers["X-Request-ID"]) == 32
    assert kept.headers["X-Request-ID"] == "nginx-abc123"
    assert unsafe.headers["X-Request-ID"] != "bad id\nwith newline"  # no log injection


def test_json_log_line_carries_request_id_and_fields():
    record = logging.makeLogRecord(
        {"name": "findit.http", "levelname": "INFO", "msg": "request", "status": 201}
    )
    token = request_id_var.set("req-42")
    try:
        line = json.loads(JsonFormatter().format(record))
    finally:
        request_id_var.reset(token)
    assert line["msg"] == "request"
    assert line["request_id"] == "req-42"
    assert line["status"] == 201


# ---- metrics ----


def test_requests_are_counted_by_route_template(client):
    item = create_found_item(client)
    before = metric(
        "findit_http_requests_total", method="GET", route="/found-items/{item_id}", status="200"
    )
    client.get(f"/found-items/{item['id']}", headers=STUDENT)
    client.get(f"/found-items/{item['id']}", headers=STUDENT)

    after = metric(
        "findit_http_requests_total", method="GET", route="/found-items/{item_id}", status="200"
    )
    assert after - before == 2  # one series for all ids, not one per id
    body = client.get("/metrics").text
    assert "findit_http_request_duration_seconds_bucket" in body
    assert 'findit_business_events_total{action="found_item_cataloged"}' in body


def test_forbidden_call_is_logged_and_counted(client, caplog):
    """Security alert input: every 403 is a warning log line and a metric."""
    before = metric("findit_auth_failures_total", status="403")
    with caplog.at_level(logging.WARNING, logger="findit.security"):
        response = client.post("/found-items", json={}, headers=STUDENT)

    assert response.status_code == 403
    assert metric("findit_auth_failures_total", status="403") - before == 1
    record = next(r for r in caplog.records if r.getMessage() == "forbidden call rejected")
    assert record.status == 403
    assert record.path == "/found-items"


def test_missing_token_is_counted_as_401(client):
    before = metric("findit_auth_failures_total", status="401")
    assert client.get("/claims/me").status_code == 401
    assert metric("findit_auth_failures_total", status="401") - before == 1


def test_metrics_need_the_token_when_it_is_configured(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "metrics_token", "s3cret")
    assert client.get("/metrics").status_code == 401
    assert client.get("/metrics", headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert client.get("/metrics", headers={"Authorization": "Bearer s3cret"}).status_code == 200


# ---- configuration: fail fast instead of running unsafe ----


def test_production_refuses_to_start_with_development_settings():
    with pytest.raises(UnsafeConfiguration) as error:
        create_app(Settings(_env_file=None, environment="production"))
    message = str(error.value)
    assert "FINDIT_OIDC_JWKS_URL" in message
    assert "FINDIT_ENCRYPTION_KEY" in message
    assert "FINDIT_CAMPUS_ID_HASH_KEY" in message


def test_production_with_real_settings_has_no_dev_sso():
    settings = Settings(
        _env_file=None,
        environment="production",
        oidc_jwks_url="https://sso.example.edu/.well-known/jwks.json",
        encryption_key="A" * 43 + "=",
        campus_id_hash_key="a-real-secret",
        metrics_token="another-secret",
    )
    paths = {route.path for route in create_app(settings).routes}
    assert "/claims/{claim_id}/handover" in paths
    assert not any(path.startswith("/dev-sso") for path in paths)


def test_all_instances_share_one_dev_sso_key(tmp_path):
    """Behind the load balancer instance B must accept a token issued by instance A."""
    key_file = tmp_path / "dev-sso" / "key.pem"
    instance_a = load_or_create_key(str(key_file))
    instance_b = load_or_create_key(str(key_file))

    assert instance_a == instance_b
    assert stat.S_IMODE(key_file.stat().st_mode) == 0o600  # private key is not world-readable
