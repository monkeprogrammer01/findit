from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="FINDIT_")

    app_name: str = "FindIt"
    environment: str = "local"
    cors_origins: list[str] = ["http://localhost:5173"]
    database_url: str = "postgresql+psycopg://findit:findit@localhost:5432/findit"
    oidc_issuer: str = "http://localhost:8000/dev-sso"
    oidc_audience: str = "findit"
    oidc_jwks_url: str | None = None
    campus_id_hash_key: str = "dev-only-change-me"
    encryption_key: str | None = None
    retention_days: int = 90  # FR-06: срок хранения найденной вещи
    scheduler_enabled: bool = True  # ежедневная задача по расписанию

    # BE-7: фото найденных вещей (в docker-compose это volume photos)
    photo_storage_dir: str = "storage/photos"
    photo_max_bytes: int = 5 * 1024 * 1024  # одно фото не больше 5 МБ
    photo_storage_limit_bytes: int = 10 * 1024**3  # C-01: всё хранилище не больше 10 ГБ
    photos_per_item: int = 5

    # BE-11: уведомления. Пустые user/password — локальный MailHog без логина.
    # Gmail: smtp.gmail.com:587, user и mail_from — этот ящик, password — пароль приложения.
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_user: str | None = None
    smtp_password: str | None = None
    mail_from: str = "FindIt <noreply@findit.local>"

    # Milestone 4: observability and deployment
    log_level: str = "INFO"
    log_format: str = "json"  # "json" for containers, "text" for reading in a terminal
    metrics_token: str | None = None  # if set, GET /metrics needs "Bearer <token>"
    root_path: str = ""
    # local mode only: shared dev-SSO signing key, so all instances accept the same tokens
    dev_sso_key_file: str | None = None  # "/api" behind nginx, so Swagger UI works at /api/docs

    def production_problems(self) -> list[str]:
        """Settings that must never reach a non-local environment (ADR-001, C-02)."""
        if self.environment == "local":
            return []
        problems = []
        if not self.oidc_jwks_url:
            problems.append("FINDIT_OIDC_JWKS_URL is not set: tokens could not be verified")
        if not self.encryption_key:
            problems.append("FINDIT_ENCRYPTION_KEY is not set: C-02 needs a real AES-256 key")
        if self.campus_id_hash_key == "dev-only-change-me":
            problems.append("FINDIT_CAMPUS_ID_HASH_KEY still has the development value")
        if not self.metrics_token:
            problems.append("FINDIT_METRICS_TOKEN is not set: /metrics would be public")
        return problems


@lru_cache
def get_settings() -> Settings:
    return Settings()
