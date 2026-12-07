from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.application.accounts import AccountError, authenticate, register_user
from app.infrastructure.auth.fake_sso import issue_token
from app.interface.api.deps import DbSession

router = APIRouter(prefix="/auth", tags=["auth"])


class Credentials(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


def _token(user) -> TokenResponse:
    token = issue_token(user.campus_id, user.role.value, email=user.email)
    return TokenResponse(access_token=token)


def _call(action, db: DbSession, body: Credentials) -> TokenResponse:
    try:
        user = action(db, body.email, body.password)
    except AccountError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    return _token(user)


@router.post("/register", response_model=TokenResponse)
def register(body: Credentials, db: DbSession):
    return _call(register_user, db, body)


@router.post("/login", response_model=TokenResponse)
def login(body: Credentials, db: DbSession):
    return _call(authenticate, db, body)
