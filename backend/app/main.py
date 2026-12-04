from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from .config import settings
from .database import Base, SessionLocal, engine
from .routers import admin, auth, catalog, plans, workouts
from .seed import ensure_admin, seed_catalog

logging.basicConfig(level=logging.INFO)


INIT_LOCK_ID = 727274  # arbitrary, app-wide


def init_db() -> None:
    """Create tables and seed data. With several workers/replicas starting at once, a
    PostgreSQL advisory lock makes this run one process at a time."""
    with engine.connect() as conn:
        is_pg = conn.dialect.name == "postgresql"
        if is_pg:
            conn.execute(text("SELECT pg_advisory_lock(:k)"), {"k": INIT_LOCK_ID})
            conn.commit()
        try:
            Base.metadata.create_all(conn)
            conn.commit()
            with SessionLocal(bind=conn) as db:
                if settings.seed_catalog:
                    seed_catalog(db)
                ensure_admin(db)
        finally:
            if is_pg:
                conn.execute(text("SELECT pg_advisory_unlock(:k)"), {"k": INIT_LOCK_ID})
                conn.commit()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="FitCasa Pro API", version="1.0.0", lifespan=lifespan)

if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type"],
    )


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    response.headers.setdefault("X-Frame-Options", "DENY")
    return response


for r in (auth.router, catalog.router, plans.router, workouts.router, admin.router):
    app.include_router(r)


@app.get("/api/health")
def health():
    return {"status": "ok"}
