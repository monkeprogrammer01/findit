import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.application.errors import BusinessRuleError, NotFoundError, StorageLimitError
from app.config import Settings, get_settings
from app.infrastructure.observability import configure_logging
from app.interface.api import (
    accounts,
    admin,
    claims,
    dev_sso,
    found_items,
    health,
    lost_reports,
    me,
    reports,
)
from app.interface.lifespan import lifespan
from app.interface.middleware import ObservabilityMiddleware

log = logging.getLogger("findit.startup")

# Ошибки прикладного слоя -> HTTP-коды, в одном месте для всех роутеров
ERROR_STATUS = {NotFoundError: 404, BusinessRuleError: 409, StorageLimitError: 507}


async def _app_error(request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(status_code=ERROR_STATUS[type(exc)], content={"detail": str(exc)})


class UnsafeConfiguration(RuntimeError):
    """Production settings are missing; the process refuses to start (fail fast)."""


def check_settings(settings: Settings) -> None:
    problems = settings.production_problems()
    for problem in problems:
        log.critical("unsafe configuration: %s", problem)
    if problems:
        raise UnsafeConfiguration("; ".join(problems))


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level, settings.log_format)
    check_settings(settings)

    app = FastAPI(title=settings.app_name, lifespan=lifespan, root_path=settings.root_path)
    app.add_middleware(ObservabilityMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(health.router)
    app.include_router(accounts.router)
    app.include_router(me.router)
    app.include_router(admin.router)
    app.include_router(reports.router)
    app.include_router(lost_reports.router)
    app.include_router(found_items.router)
    app.include_router(claims.router)
    for error in ERROR_STATUS:
        app.add_exception_handler(error, _app_error)
    if settings.environment == "local":
        app.include_router(dev_sso.router)
    return app


app = create_app()
