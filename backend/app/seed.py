"""Initial data: exercise catalog and optional bootstrap administrator."""
from __future__ import annotations

import json
import logging
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .models import Exercise, User
from .security import hash_password

log = logging.getLogger("fitcasa.seed")
CATALOG_FILE = Path(__file__).parent / "data" / "catalog.json"


def seed_catalog(db: Session) -> int:
    if db.scalar(select(func.count(Exercise.id))):
        return 0
    data = json.loads(CATALOG_FILE.read_text(encoding="utf-8"))
    db.add_all(Exercise(**row) for row in data)
    db.commit()
    log.info("Catálogo inicial cargado: %d ejercicios", len(data))
    return len(data)


def ensure_admin(db: Session) -> None:
    if not (settings.admin_username and settings.admin_password):
        return
    user = db.scalar(select(User).where(User.username == settings.admin_username))
    if user is None:
        db.add(User(username=settings.admin_username, password_hash=hash_password(settings.admin_password), role="admin"))
        log.info("Administrador inicial creado: %s", settings.admin_username)
    elif user.role != "admin":
        user.role = "admin"
    db.commit()
