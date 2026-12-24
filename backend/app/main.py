import asyncio
import json
import logging
import re
import time
import uuid
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm.exc import StaleDataError

from . import auditor, security
from .api import router
from .config import get_settings
from .db import SessionLocal, engine
from .errors import DomainError

log = logging.getLogger("circulens")


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry = {"at": self.formatTime(record), "level": record.levelname, "name": record.name,
                 "message": record.getMessage()} | getattr(record, "extra", {})
        if record.exc_info:
            entry["error"] = self.formatException(record.exc_info)
        return json.dumps(entry, ensure_ascii=False)


@asynccontextmanager
async def lifespan(_: FastAPI):
    with SessionLocal() as db:
        security.refuse_demo_data(db)
    task = None
    if get_settings().auditor_interval_hours > 0:
        task = asyncio.create_task(auditor.loop())
    yield
    if task:
        task.cancel()


def create_app() -> FastAPI:
    s = get_settings()
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    root = logging.getLogger("circulens")
    root.handlers, root.propagate = [handler], False
    root.setLevel(s.log_level)

    app = FastAPI(title="CircuLens API", version="2.0.0", lifespan=lifespan,
                  description="Records, checks and proves the custody of recycled material.",
                  docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)

    app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=6)

    @app.middleware("http")
    async def guard_and_log(request: Request, call_next):
        started = time.perf_counter()
        request_id = uuid.uuid4().hex[:12]
        origin = request.headers.get("origin")
        # The session cookie is SameSite=Lax; this also stops writes from another origin.
        if (request.method not in ("GET", "HEAD", "OPTIONS") and origin
                and urlsplit(origin).netloc != request.headers.get("host")
                and origin.rstrip("/") != s.public_url.rstrip("/")):
            return JSONResponse({"message": "Cross-site request refused."}, status_code=403)
        try:
            response = await call_next(request)
        except Exception:
            log.exception("unhandled error", extra={"extra": {"request_id": request_id}})
            response = JSONResponse(
                {"message": f"Something went wrong on our side. Reference {request_id}."},
                status_code=500)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Permissions-Policy"] = (
            "camera=(self), geolocation=(self), microphone=(self)")
        if not request.url.path.startswith("/api/docs"):
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; "
                "style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; "
                "connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'")
        if s.secure_cookies:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        if request.url.path.startswith("/api"):
            response.headers.setdefault("Cache-Control", "no-store")
            log.info("request", extra={"extra": {
                "request_id": request_id, "method": request.method, "path": request.url.path,
                "status": response.status_code,
                "ms": round((time.perf_counter() - started) * 1000)}})
        return response

    @app.exception_handler(DomainError)
    async def domain_error(_, exc: DomainError):
        return JSONResponse({"message": exc.message, "field": exc.field}, status_code=exc.status)

    @app.exception_handler(StaleDataError)
    @app.exception_handler(IntegrityError)
    async def stale(_, exc):
        # Two people recording the same step at once: the second either finds the batch changed or
        # collides on the step number. Any other broken constraint is our fault, so stays a 500.
        if isinstance(exc, IntegrityError) and not (
                "unique" in str(exc.orig).lower() and "custody_events" in str(exc.orig)
                or "event_seq_unique" in str(exc.orig)):
            raise exc
        return JSONResponse(
            {"message": "Someone else changed this batch just now. Reload and try again."},
            status_code=409)

    @app.exception_handler(RequestValidationError)
    async def invalid(_, exc: RequestValidationError):
        first = exc.errors()[0]
        field = ".".join(str(p) for p in first["loc"][1:]) or None
        name = str(first["loc"][-1]).replace("_", " ")
        return JSONResponse({"message": f"Check {name}: {first['msg'].lower()}.", "field": field},
                            status_code=422)

    @app.get("/healthz", include_in_schema=False)
    def alive():
        return {"ok": True}

    @app.get("/readyz", include_in_schema=False)
    def ready():
        with engine.connect() as conn:
            version = conn.execute(text("SELECT version_num FROM alembic_version")).scalar()
        return {"ok": True, "schema": version}

    app.include_router(router)

    @app.api_route("/api/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
                   include_in_schema=False)
    def unknown(path: str):
        return JSONResponse({"message": "There is nothing at this address."}, status_code=404)

    # In production this process also serves the built web app.
    static = s.static_dir.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def web(path: str):
        # Checked as text before touching the disk: on Windows, resolving \\\\host\\share would
        # already open a connection to that host.
        safe = bool(re.fullmatch(r"[\w@.-]+(?:/[\w@.-]+)*", path)) and ".." not in path
        file = static / path
        if safe and file.is_file() and file.resolve().is_relative_to(static):
            hashed = path.startswith("assets/")
            return FileResponse(file, headers={"Cache-Control": (
                "public, max-age=31536000, immutable" if hashed else "no-cache")})
        index = static / "index.html"
        if not index.is_file():
            return JSONResponse({"message": "The web app is not built. Run npm run build."},
                                status_code=404)
        return FileResponse(index, headers={"Cache-Control": "no-cache"})

    return app


app = create_app()
