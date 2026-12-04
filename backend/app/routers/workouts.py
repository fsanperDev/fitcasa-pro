from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user
from ..models import Plan, User, Workout
from ..schemas import WorkoutCreate, workout_out
from ..stats import evaluate_trophies, stats_payload, today

router = APIRouter(prefix="/api", tags=["workouts"])


@router.get("/workouts")
def list_workouts(db: Session = Depends(get_db), user: User = Depends(current_user)):
    rows = db.scalars(select(Workout).where(Workout.user_id == user.id).order_by(Workout.completed_at.desc()))
    return {"workouts": [workout_out(w) for w in rows]}


@router.post("/workouts", status_code=status.HTTP_201_CREATED)
def create_workout(body: WorkoutCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    # The client sends its local date; accept ±1 day around the server date (time zones)
    if abs((body.date - today()).days) > 1:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Solo se puede registrar el entrenamiento de hoy")
    plan_name = ""
    if body.plan_id:
        plan = db.get(Plan, body.plan_id)
        if plan is None or plan.user_id != user.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan no encontrado")
        plan_name = plan.name
    workout = Workout(
        user_id=user.id, plan_id=body.plan_id, plan_name=plan_name, day_label=body.day_label, date=body.date,
        calories=body.calories, exercises_completed=min(body.exercises_completed, body.exercises_total),
        exercises_total=body.exercises_total, muscle_groups=body.muscle_groups,
    )
    db.add(workout)
    db.commit()
    new_trophies = evaluate_trophies(db, user.id)
    return {"workout": workout_out(workout), "new_trophies": new_trophies}


@router.get("/stats")
def stats(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return stats_payload(db, user.id)

