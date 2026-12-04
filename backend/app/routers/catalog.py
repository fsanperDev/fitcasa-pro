from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user
from ..models import Exercise
from ..schemas import exercise_out

router = APIRouter(prefix="/api", tags=["catalog"], dependencies=[Depends(current_user)])


def load_catalog(db: Session) -> list[dict]:
    return [exercise_out(e) for e in db.scalars(select(Exercise).order_by(Exercise.created_at, Exercise.id))]


@router.get("/catalog")
def catalog(db: Session = Depends(get_db)):
    return {"exercises": load_catalog(db)}
