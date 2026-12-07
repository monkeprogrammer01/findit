from sqlalchemy import select
from sqlalchemy.orm import Session

from app.application.auth import hash_campus_id, parse_campus_email, role_for_email
from app.application.passwords import hash_password, verify_password
from app.infrastructure.db.models import User

_DUMMY_HASH = hash_password("not-a-real-password")


class AccountError(Exception):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _checked_password(password: str) -> str:
    if not 8 <= len(password) <= 128:
        raise AccountError(400, "Пароль должен быть от 8 до 128 символов.")
    return password


def register_user(db: Session, email: str, password: str) -> User:
    parsed = parse_campus_email(email)
    if parsed is None:
        raise AccountError(400, "Нужна почта @sdu.edu.kz.")
    campus_id, address = parsed
    _checked_password(password)

    user = db.scalar(select(User).where(User.campus_id_hash == hash_campus_id(campus_id)))
    if user is not None and user.password_hash:
        raise AccountError(409, "Такая почта уже зарегистрирована. Войдите с паролем.")

    digest = hash_password(password)
    if user is None:
        user = User(
            campus_id=campus_id,
            campus_id_hash=hash_campus_id(campus_id),
            role=role_for_email(address),
            email=address,
            password_hash=digest,
        )
        db.add(user)
    else:
        # Учётка уже была без пароля: первый, кто задаёт пароль, забирает её.
        user.email = address
        user.password_hash = digest
    db.commit()
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    parsed = parse_campus_email(email)
    if parsed is None:
        raise AccountError(400, "Нужна почта @sdu.edu.kz.")
    campus_id, _address = parsed
    _checked_password(password)

    user = db.scalar(select(User).where(User.campus_id_hash == hash_campus_id(campus_id)))
    stored = user.password_hash if user is not None and user.password_hash else _DUMMY_HASH
    if user is None or not user.password_hash or not verify_password(password, stored):
        raise AccountError(401, "Неверная почта или пароль.")
    return user
