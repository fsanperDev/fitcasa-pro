from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import MUSCLE_GROUPS, OBJECTIVE_LABELS, PERIOD_LABELS
from ..database import get_db
from ..deps import current_user
from ..generator import generate_plan
from ..models import Plan, User
from ..schemas import CustomPlanCreate, PlanConfig, PlanCreate, plan_out
from ..stats import today
from .catalog import load_catalog

router = APIRouter(prefix="/api/plans", tags=["plans"])


def _default_name(config: dict) -> str:
    return f"{OBJECTIVE_LABELS[config['objective']]} · {PERIOD_LABELS[config['period']]}"


def _owned(db: Session, user: User, plan_id: str) -> Plan:
    plan = db.get(Plan, plan_id)
    if plan is None or plan.user_id != user.id:  # never reveal other users' plans
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan no encontrado")
    return plan


@router.post("/generate")
def generate(config: PlanConfig, db: Session = Depends(get_db), _: User = Depends(current_user)):
    """Preview only: nothing is stored (same as the original)."""
    return generate_plan(load_catalog(db), config.model_dump())


@router.post("", status_code=status.HTTP_201_CREATED)
def create(body: PlanCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    # Rebuild every exercise from the catalog so clients cannot inject arbitrary data.
    catalog = {e["id"]: e for e in load_catalog(db)}
    days = []
    for d in sorted(body.days, key=lambda d: d.offset):
        exercises = []
        for ex in d.exercises:
            ex_id = ex.get("id") if isinstance(ex, dict) else None
            if ex_id not in catalog:
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Ejercicio desconocido: {ex_id}")
            exercises.append(catalog[ex_id])
        days.append({
            "offset": d.offset, "label": d.label, "is_rest": d.is_rest,
            "muscle_groups": [g for g in d.muscle_groups if g in MUSCLE_GROUPS],
            "exercises": [] if d.is_rest else exercises,
        })
    config = body.config.model_dump()
    plan = Plan(user_id=user.id, name=(body.name or "").strip() or _default_name(config), config=config,
                days=days, start_date=today())
    db.add(plan)
    db.commit()
    return plan_out(plan)


@router.post("/custom", status_code=status.HTTP_201_CREATED)
def create_custom(body: CustomPlanCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    """Plan built by hand from the exercise library (one session)."""
    catalog = {e["id"]: e for e in load_catalog(db)}
    missing = [i for i in body.exercise_ids if i not in catalog]
    if missing:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Ejercicios desconocidos: {missing}")
    exercises = [catalog[i] for i in dict.fromkeys(body.exercise_ids)]
    groups = list(dict.fromkeys(e["muscle_group"] for e in exercises))
    equipment = list(dict.fromkeys(eq for e in exercises for eq in e["equipment"]))
    config = {"muscle_groups": groups, "minutes": sum(e["est_minutes"] for e in exercises), "equipment": equipment,
              "objective": None, "period": "dia", "level": None, "custom": True}
    plan = Plan(user_id=user.id, name=(body.name or "").strip() or "Mi plan personalizado", config=config,
                days=[{"offset": 0, "label": "Entrenamiento de hoy", "is_rest": False, "muscle_groups": groups,
                       "exercises": exercises}], start_date=today())
    db.add(plan)
    db.commit()
    return plan_out(plan)


@router.get("")
def list_plans(db: Session = Depends(get_db), user: User = Depends(current_user)):
    plans = db.scalars(select(Plan).where(Plan.user_id == user.id).order_by(Plan.created_at.desc()))
    return {"plans": [plan_out(p) for p in plans]}


@router.get("/{plan_id}")
def get_plan(plan_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return plan_out(_owned(db, user, plan_id))


@router.delete("/{plan_id}")
def delete_plan(plan_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    db.delete(_owned(db, user, plan_id))
    db.commit()
    return {"ok": True}
