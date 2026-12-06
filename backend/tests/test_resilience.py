"""Milestone 4: failure-related and resilience tests.

Each test breaks something on purpose (the email gateway, the database, a request
that is sent twice, invalid input) and checks that FindIt stays consistent.
"""

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

from app.application.event_bus import InProcessEventBus
from app.application.return_statistics import ReturnStatisticsConsumer, returned_count
from app.domain.events import ItemReturned
from app.infrastructure.db.models import (
    AuditLog,
    Claim,
    FoundItem,
    Handover,
    ItemCategory,
    VerificationQuestion,
)
from app.infrastructure.db.session import get_db
from app.infrastructure.observability import REGISTRY
from app.interface.api.deps import DbSession
from app.interface.api.events import get_event_bus
from app.main import app
from tests.helpers import ADMIN, create_found_item, found_payload
from tests.test_claims import submit
from tests.test_handover import hand_over


def metric(name: str, **labels) -> float:
    return REGISTRY.get_sample_value(name, labels) or 0.0


def count(session, model) -> int:
    return session.scalar(select(func.count()).select_from(model))


class BrokenGateway:
    """The email/SMS gateway is down: every send raises."""

    def __init__(self):
        self.attempts = 0

    def send(self, message):
        self.attempts += 1
        raise ConnectionRefusedError("SMTP server is not reachable")


@pytest.fixture
def approved(client):
    item = create_found_item(client)
    claim = submit(client, item["id"]).json()
    assert client.post(f"/claims/{claim['id']}/approve", headers=ADMIN).status_code == 200
    return {"item": item, "claim": claim}


# ---- unavailable dependency is handled safely ----


def test_gateway_down_does_not_undo_approval_or_handover(client, session_factory, caplog):
    """The notification gateway is down. The desk action still succeeds and is saved;
    the failure is logged and counted, so the alert on notification failures fires."""
    from app.infrastructure.notifications.gateway import get_notifier

    broken = BrokenGateway()
    app.dependency_overrides[get_notifier] = lambda: broken
    failures_before = metric("findit_notification_failures_total")

    item = create_found_item(client)
    claim = submit(client, item["id"]).json()
    approve = client.post(f"/claims/{claim['id']}/approve", headers=ADMIN)
    handover = hand_over(client, claim["id"])

    assert approve.status_code == 200
    assert handover.status_code == 201
    assert broken.attempts >= 2  # approval email and handover email were both tried
    with session_factory() as session:
        assert session.get(Claim, claim["id"]).status.value == "returned"
        assert session.get(FoundItem, item["id"]).status.value == "returned"
        assert count(session, Handover) == 1
    assert metric("findit_notification_failures_total") - failures_before == broken.attempts
    assert any("failed to send notification" in r.getMessage() for r in caplog.records)


def test_readiness_is_503_when_database_is_down(client):
    """The load balancer must stop sending traffic to an instance without a database."""
    dead = create_engine("sqlite:////nonexistent-dir/findit.db")
    dead_sessions = sessionmaker(bind=dead)

    def broken_db():
        with dead_sessions() as session:
            yield session

    assert client.get("/health/ready").status_code == 200
    app.dependency_overrides[get_db] = broken_db

    response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json() == {
        "status": "unavailable",
        "database": "unavailable",
        "photo_store": "ok",
    }
    assert client.get("/health").status_code == 200  # liveness: the process itself is fine


# ---- duplicate request does not repeat the operation ----


def test_duplicate_handover_request_does_not_repeat_the_operation(
    client, approved, session_factory, notifier
):
    """The desk admin double-clicks "Hand over" (or the browser resends the POST).
    Only one handover, one audit entry, one ItemReturned event and one email exist."""
    published = []

    def spying_bus(db: DbSession) -> InProcessEventBus:
        bus = InProcessEventBus()
        bus.subscribe(ItemReturned, published.append)
        bus.subscribe(ItemReturned, ReturnStatisticsConsumer(db).handle)
        return bus

    app.dependency_overrides[get_event_bus] = spying_bus
    claim_id = approved["claim"]["id"]

    first = hand_over(client, claim_id)
    second = hand_over(client, claim_id)

    assert first.status_code == 201
    assert second.status_code == 409
    assert len(published) == 1
    assert notifier.to("student001@stu.sdu.edu.kz").count("FindIt: item handed over") == 1
    with session_factory() as session:
        assert count(session, Handover) == 1
        audit = session.scalars(select(AuditLog).where(AuditLog.action == "handover")).all()
        assert len(audit) == 1
        assert returned_count(session, ItemCategory.electronics) == 1


def test_repeated_event_does_not_corrupt_statistics_across_instances(session_factory):
    """Two backend instances (two sessions) receive the same ItemReturned event.
    The processed_events primary key lets only one of them count it."""
    event = ItemReturned.new(found_item_id=7, claim_id=7, category="wallet")

    with session_factory() as instance_a, session_factory() as instance_b:
        ReturnStatisticsConsumer(instance_a).handle(event)
        ReturnStatisticsConsumer(instance_b).handle(event)
        ReturnStatisticsConsumer(instance_a).handle(event)

    with session_factory() as session:
        assert returned_count(session, ItemCategory.wallet) == 1


# ---- failed validation does not leave partial data ----


def test_invalid_catalog_request_leaves_no_partial_item(client, session_factory):
    """A found item with one invalid question is refused as a whole: no item row and
    no orphan question rows."""
    bad = found_payload(
        questions=[
            {"question": "What is the lock-screen picture?", "answer": "A cat"},
            {"question": "", "answer": ""},  # invalid
        ]
    )
    response = client.post("/found-items", json=bad, headers=ADMIN)

    assert response.status_code == 422
    with session_factory() as session:
        assert count(session, FoundItem) == 0
        assert count(session, VerificationQuestion) == 0


def test_failed_handover_check_changes_nothing(client, approved, session_factory):
    """Wrong student ID at the desk: 409, and the claim, the item, the handover table
    and the audit log are exactly as before."""
    response = hand_over(client, approved["claim"]["id"], recipient_student_id="student999")

    assert response.status_code == 409
    with session_factory() as session:
        assert session.get(Claim, approved["claim"]["id"]).status.value == "approved"
        assert session.get(FoundItem, approved["item"]["id"]).status.value == "claimed"
        assert count(session, Handover) == 0
        assert session.scalars(select(AuditLog).where(AuditLog.action == "handover")).all() == []
