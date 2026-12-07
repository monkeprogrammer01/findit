"""Liveness, readiness and metrics.

/health        - the process answers (Docker restarts the container if it does not).
/health/ready  - the database and the photo store work; nginx and the load
                 balancer send traffic only to a ready instance.
/metrics       - Prometheus counters; protected by FINDIT_METRICS_TOKEN when set.
"""

import logging
import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy import text

from app.config import get_settings
from app.infrastructure.observability import REGISTRY
from app.infrastructure.storage.photos import LocalPhotoStore, get_photo_store
from app.interface.api.deps import DbSession

router = APIRouter(tags=["health"])
log = logging.getLogger("findit.health")


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/health/ready")
def ready(
    db: DbSession,
    response: Response,
    photos: Annotated[LocalPhotoStore, Depends(get_photo_store)],
) -> dict[str, str]:
    checks = {"database": "ok", "photo_store": "ok"}
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        log.exception("readiness: database is not reachable")
        checks["database"] = "unavailable"
    if not photos.is_writable():
        log.error("readiness: photo store is not writable")
        checks["photo_store"] = "unavailable"

    ok = all(value == "ok" for value in checks.values())
    if not ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return {"status": "ok" if ok else "unavailable", **checks}


@router.get("/metrics", include_in_schema=False)
def metrics(authorization: Annotated[str | None, Header()] = None) -> Response:
    expected = get_settings().metrics_token
    if expected and not secrets.compare_digest(authorization or "", f"Bearer {expected}"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    return Response(generate_latest(REGISTRY), media_type=CONTENT_TYPE_LATEST)
