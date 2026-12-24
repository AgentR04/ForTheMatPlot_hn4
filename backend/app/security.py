import hashlib
import secrets
import time
from collections import deque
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
DEMO_DOMAIN = "@demo.circulens.app"
# The profile OWASP recommends for Argon2id. The library default takes seconds on a small host.
_hasher = PasswordHasher(time_cost=2, memory_cost=19_456, parallelism=1)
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
        self.hits: dict[str, deque[float]] = {}

    def _recent(self, key: str) -> deque[float]:
        hits = self.hits.get(key, deque())
        while hits and hits[0] < time.monotonic() - self.window:
            hits.popleft()
        return hits

    def check(self, key: str, limit: int | None = None) -> None:
        hits = self._recent(key)
        if len(hits) >= (limit or self.limit):
            raise TooManyAttempts("Too many attempts. Wait a minute and try again.")

    def hit(self, key: str) -> None:
        if len(self.hits) > 10_000:
            # Only drop what has expired. Clearing everything would let someone reset their count.
            self.hits = {k: v for k in list(self.hits) if (v := self._recent(k))}
        self.hits.setdefault(key, deque()).append(time.monotonic())


login_failures = Throttle(limit=8, window_s=60)
assistant_use = Throttle(limit=30, window_s=60)


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def account_allowed(user: User) -> bool:
    # The demo password is public, so those accounts stop working the moment demo mode is off.
    demo_account = user.email.endswith(DEMO_DOMAIN)
    return user.active and (get_settings().demo or not demo_account)


def refuse_demo_data(db: Session) -> None:
    """A demo database must not become a real plant: anyone could have added accounts to it, and
    its simulated custody events can never be deleted."""
    if not get_settings().demo and db.scalar(
            select(User.id).where(User.email.endswith("@demo.circulens.app")).limit(1)):
        raise RuntimeError("This database holds the example plant, but CIRCULENS_DEMO is false. "
                           "Use a new, empty database for a real plant.")


def login(db: Session, email: str, password: str, client: str) -> tuple[User, str]:
    email = email.strip().lower()
    # Tight per person and address together. An outsider guessing at someone's email must not be
    # able to lock them out, so the limit for the email alone is far higher.
    limits = {f"ip:{client}": 40, f"pair:{email}:{client}": 8, f"email:{email}": 200}
    shared = get_settings().demo and email.endswith(DEMO_DOMAIN)
    if shared:
        # Nothing to guess, as the password is on the page. Other people's mistakes must not lock
        # everyone out, so only a flood is refused.
        limits = {f"demo:{client}": 120}
    for key, limit in limits.items():
        login_failures.check(key, limit)
    user = db.scalar(select(User).where(User.email == email))
    try:
        _hasher.verify(user.password_hash if user else _DUMMY_HASH, password)
        ok = user is not None and account_allowed(user)
    except Argon2Error:
        ok = False
    if not ok or shared:
        for key in limits:
            login_failures.hit(key)
    if not ok:
        raise Unauthenticated("That email and password do not match an account.")
    token = secrets.token_urlsafe(32)
    expires = utcnow() + timedelta(days=get_settings().session_days)
    db.query(AuthSession).filter(AuthSession.expires_at < utcnow()).delete()
    db.add(AuthSession(token_hash=digest(token), user_id=user.id, expires_at=expires))
    db.commit()
    return user, token


def logout(db: Session, token: str | None) -> None:
    if token:
        db.query(AuthSession).filter(AuthSession.token_hash == digest(token)).delete()
        db.commit()


def current_user(
    db: Session = Depends(get_db), token: str | None = Cookie(None, alias=COOKIE)
) -> User:
    row = db.get(AuthSession, digest(token)) if token else None
    if row is None or row.expires_at < utcnow() or not account_allowed(row.user):
        raise Unauthenticated("Sign in to continue.")
    return row.user


def require(*roles: Role):
    def check(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise Forbidden("Your account does not have access to this.")
        return user

    return check
