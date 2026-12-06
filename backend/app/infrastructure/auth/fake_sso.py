"""Фейковый SSO для локальной разработки: выдаёт подписанные RS256-токены."""

import os
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from app.config import get_settings


def _new_pem() -> bytes:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )


def load_or_create_key(path: str | None) -> bytes:
    """Milestone 4: one signing key for every backend instance.

    Without a file each process made its own key, so behind the load balancer a
    token issued by instance A was rejected by instance B. With a shared file the
    first process creates it (O_EXCL, so two processes cannot both write it) and
    every other process reads the same key.
    """
    if not path:
        return _new_pem()
    file = Path(path)
    file.parent.mkdir(parents=True, exist_ok=True)
    try:
        fd = os.open(file, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        for _ in range(50):  # the other process may still be writing it
            data = file.read_bytes()
            if data.strip().endswith(b"-----END PRIVATE KEY-----"):
                return data
            time.sleep(0.1)
        raise RuntimeError(f"development SSO key file {path} is incomplete") from None
    pem = _new_pem()
    with os.fdopen(fd, "wb") as out:
        out.write(pem)
    return pem


_private_pem = load_or_create_key(get_settings().dev_sso_key_file)
public_key = serialization.load_pem_private_key(_private_pem, password=None).public_key()

# по одному тестовому пользователю на каждую роль
TEST_USERS = {
    "student": "student001",
    "desk_admin": "desk001",
    "sys_admin": "admin001",
}


def issue_token(
    campus_id: str, role: str | None, email: str | None = None, expires_in: int = 3600
) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    claims = {
        "iss": settings.oidc_issuer,
        "aud": settings.oidc_audience,
        "sub": campus_id,
        "role": role,
        "email": email,
        "iat": now,
        "exp": now + timedelta(seconds=expires_in),
    }
    return jwt.encode(claims, _private_pem, algorithm="RS256")
