"""Milestone 4: repository / integration test against a real PostgreSQL 17.

The unit tests use in-memory SQLite. This file runs the Alembic migrations on a
real PostgreSQL database and then the whole claim flow through the HTTP API, so
it catches what SQLite hides: migrations that drift from the models, enum and
constraint differences, and concurrent writers.

Skipped unless FINDIT_TEST_POSTGRES_URL is set. CI starts a postgres:17 service;
locally:
    docker run -d --rm -p 55432:5432 -e POSTGRES_PASSWORD=test postgres:17
    FINDIT_TEST_POSTGRES_URL=postgresql+psycopg://postgres:test@localhost:55432/postgres \
        pytest -m postgres
"""

import os
import uuid
from pathlib import Path

import pytest
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.orm import sessionmaker

from alembic import command
from app.application.return_statistics import ReturnStatisticsConsumer, returned_count
from app.config import get_settings
from app.domain.events import ItemReturned
from app.infrastructure.db.base import Base
from app.infrastructure.db.models import AuditLog, Handover, ItemCategory
from app.infrastructure.db.session import get_db
from app.main import app

URL = os.environ.get("FINDIT_TEST_POSTGRES_URL")
pytestmark = [
    pytest.mark.postgres,
    pytest.mark.skipif(not URL, reason="FINDIT_TEST_POSTGRES_URL is not set"),
]
BACKEND = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def pg_engine():
    """A fresh schema per run, built only by `alembic upgrade head`."""
    schema = f"it_{uuid.uuid4().hex[:8]}"
    admin = create_engine(URL)
    with admin.begin() as conn:
        conn.execute(text(f"CREATE SCHEMA {schema}"))
    url = f"{URL}{'&' if '?' in URL else '?'}options=-csearch_path%3D{schema}"

    settings = get_settings()
    old_url = settings.database_url
    settings.database_url = url  # alembic/env.py reads the URL from the settings
    try:
        config = Config(str(BACKEND / "alembic.ini"))
        config.set_main_option("script_location", str(BACKEND / "alembic"))
        command.upgrade(config, "head")
    finally:
        settings.database_url = old_url

    engine = create_engine(url)
    yield engine
    engine.dispose()
    with admin.begin() as conn:
        conn.execute(text(f"DROP SCHEMA {schema} CASCADE"))
    admin.dispose()


@pytest.fixture
def pg_client(pg_engine, client):
    sessions = sessionmaker(bind=pg_engine, expire_on_commit=False)

    def override():
        with sessions() as session:
            yield session

    app.dependency_overrides[get_db] = override
    return client, sessions


def test_migrations_match_the_models(pg_engine):
    """`alembic upgrade head` builds exactly the schema the ORM models describe."""
    with pg_engine.connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn), Base.metadata)
    assert diff == []


def test_full_claim_flow_on_postgres(pg_client):
    from tests.helpers import ADMIN, create_found_item
    from tests.test_claims import submit
    from tests.test_handover import hand_over

    client, sessions = pg_client
    item = create_found_item(client)
    claim = submit(client, item["id"]).json()
    assert client.post(f"/claims/{claim['id']}/approve", headers=ADMIN).status_code == 200
    assert hand_over(client, claim["id"]).status_code == 201
    assert hand_over(client, claim["id"]).status_code == 409  # duplicate request
    assert client.get("/health/ready").status_code == 200

    with sessions() as session:
        handovers = session.scalar(
            select(func.count()).select_from(Handover).where(Handover.claim_id == claim["id"])
        )
        raw_id = session.execute(
            text("SELECT recipient_student_id FROM handovers WHERE claim_id = :c"),
            {"c": claim["id"]},
        ).scalar_one()
        audit = session.scalars(
            select(AuditLog).where(AuditLog.details.like(f"claim={claim['id']} %"))
        ).all()
    assert handovers == 1
    assert raw_id.startswith("v1:")  # AES-256-GCM ciphertext in PostgreSQL (C-02)
    assert len(audit) == 1


def test_concurrent_consumers_count_an_event_once(pg_engine):
    """Two instances both pass the 'already processed?' check before either commits.
    PostgreSQL's primary key on processed_events rejects the second insert."""
    sessions = sessionmaker(bind=pg_engine, expire_on_commit=False)
    event = ItemReturned.new(found_item_id=1, claim_id=1, category="keys")

    with sessions() as a, sessions() as b:
        consumer_a, consumer_b = ReturnStatisticsConsumer(a), ReturnStatisticsConsumer(b)
        assert not consumer_a._already_processed(event.event_id)
        assert not consumer_b._already_processed(event.event_id)
        consumer_a.handle(event)
        consumer_b._already_processed = lambda _id: False  # B lost the race
        consumer_b.handle(event)

    with sessions() as session:
        assert returned_count(session, ItemCategory.keys) == 1
