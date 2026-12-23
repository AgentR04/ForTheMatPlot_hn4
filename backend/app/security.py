import hashlib
import secrets
import time
from collections import defaultdict, deque
from datetime import timedelta

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error
from fastapi import Cookie, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db, utcnow
from .errors import DomainError, Forbidden
from .models import AuthSession, Role, User

COOKIE = "circulens_session"
_hasher = PasswordHasher()
# Verified against when the account is unknown, so both cases take the same time.
_DUMMY_HASH = _hasher.hash("no such account")


class Unauthenticated(DomainError):
    status = 401


class TooManyAttempts(DomainError):
    status = 429


def hash_password(password: str) -> str:
    return _hasher.hash(password)


class Throttle:
    # ponytail: per-process memory. Move to the database if more than one web process runs.
    def __init__(self, limit: int, window_s: int):
        self.limit, self.window = limit, window_s
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int | None = None) -> None:
        now, hits = time.monotonic(), self.hits[key]
        while hits and hits[0] < now - self.window:
            hits.popleft()
        if len(hits) >= (limit or self.limit):
            raise TooManyAttempts("Too many attempts. Wait a minute and try again.")

    def hit(self, key: str) -> None:
        if len(self.hits) > 10_000:
            self.hits.clear()
        self.hits[key].append(time.monotonic())


login_failures = Throttle(limit=8, window_s=60)
assistant_use = Throttle(limit=30, window_s=60)


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def login(db: Session, email: str, password: str, client: str) -> tuple[User, str]:
    email = email.strip().lower()
    # Tight per person and address together. An outsider guessing at someone's email must not be
    # able to lock them out, so the limit for the email alone is far higher.
    limits = {f"pair:{email}:{client}": 8, f"ip:{client}": 40, f"email:{email}": 200}
    for key, limit in limits.items():
        login_failures.check(key, limit)
    user = db.scalar(select(User).where(User.email == email))
    try:
        _hasher.verify(user.password_hash if user else _DUMMY_HASH, password)
        ok = user is not None and user.active
    except Argon2Error:
        ok = False
    if not ok:
        for key in limits:
            login_failures.hit(key)
        raise Unauthenticated("That email and password do not match an account.")
    token = secrets.token_urlsafe(32)
    expires = utcnow() + timedelta(days=get_settings().session_days)
    db.query(AuthSession).filter(AuthSession.expires_at < utcnow()).delete()
    db.add(AuthSession(token_hash=_digest(token), user_id=user.id, expires_at=expires))
    db.commit()
    return user, token


def logout(db: Session, token: str | None) -> None:
    if token:
        db.query(AuthSession).filter(AuthSession.token_hash == _digest(token)).delete()
        db.commit()


def current_user(
    db: Session = Depends(get_db), token: str | None = Cookie(None, alias=COOKIE)
) -> User:
    row = db.get(AuthSession, _digest(token)) if token else None
    if row is None or row.expires_at < utcnow() or not row.user.active:
        raise Unauthenticated("Sign in to continue.")
    return row.user


def require(*roles: Role):
    def check(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise Forbidden("Your account does not have access to this.")
        return user

    return check
