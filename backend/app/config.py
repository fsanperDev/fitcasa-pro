"""Application settings, read from environment variables (or a .env file)."""
from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _list(name: str, default: str = "") -> list[str]:
    return [v.strip() for v in os.getenv(name, default).split(",") if v.strip()]


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", "sqlite:///./fitcasa.db"))
    # A random fallback keeps development working, but sessions are lost on restart:
    # always set JWT_SECRET in production.
    jwt_secret: str = field(default_factory=lambda: os.getenv("JWT_SECRET") or secrets.token_urlsafe(48))
    jwt_expire_days: int = field(default_factory=lambda: int(os.getenv("JWT_EXPIRE_DAYS", "7")))
    cookie_name: str = field(default_factory=lambda: os.getenv("COOKIE_NAME", "fitcasa_session"))
    cookie_secure: bool = field(default_factory=lambda: _bool("COOKIE_SECURE", False))
    cookie_samesite: str = field(default_factory=lambda: os.getenv("COOKIE_SAMESITE", "lax"))
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:5173"))
    app_timezone: str = field(default_factory=lambda: os.getenv("APP_TIMEZONE", "Europe/Madrid"))
    admin_username: str | None = field(default_factory=lambda: os.getenv("ADMIN_USERNAME") or None)
    admin_password: str | None = field(default_factory=lambda: os.getenv("ADMIN_PASSWORD") or None)
    seed_catalog: bool = field(default_factory=lambda: _bool("SEED_CATALOG", True))
    login_max_attempts: int = field(default_factory=lambda: int(os.getenv("LOGIN_MAX_ATTEMPTS", "10")))
    login_window_seconds: int = field(default_factory=lambda: int(os.getenv("LOGIN_WINDOW_SECONDS", "300")))


settings = Settings()
