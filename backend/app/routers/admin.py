"""Administration, matching the original panel (audited with an admin account):
users tab (create user with role, toggle role, delete) and catalog tab (add/edit/delete)."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import admin_user
from ..models import Exercise, Plan, User, Workout
from ..schemas import AdminUserCreate, ExerciseIn, RoleIn, exercise_out, user_out
from ..security import hash_password

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(admin_user)])


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    return {
        "users": db.scalar(select(func.count(User.id))),
        "plans": db.scalar(select(func.count(Plan.id))),
        "workouts": db.scalar(select(func.count(Workout.id))),
        "calories": int(db.scalar(select(func.coalesce(func.sum(Workout.calories), 0)))),
        "exercises": db.scalar(select(func.count(Exercise.id))),
    }


@router.get("/users")
def users(db: Session = Depends(get_db)):
    plan_counts = dict(db.execute(select(Plan.user_id, func.count(Plan.id)).group_by(Plan.user_id)).all())
    wk = {uid: (n, kcal, last) for uid, n, kcal, last in db.execute(
        select(Workout.user_id, func.count(Workout.id), func.coalesce(func.sum(Workout.calories), 0), func.max(Workout.date))
        .group_by(Workout.user_id)
    )}
    out = []
    for u in db.scalars(select(User).order_by(User.created_at)):
        n, kcal, last = wk.get(u.id, (0, 0, None))
        out.append({**user_out(u), "plans": plan_counts.get(u.id, 0), "workouts": n, "calories": int(kcal),
                    "last_workout": last.isoformat() if last else None})
    return {"users": out}


@router.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(body: AdminUserCreate, db: Session = Depends(get_db)):
    if db.scalar(select(User.id).where(func.lower(User.username) == body.username.lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ese nombre de usuario ya existe")
    user = User(username=body.username, password_hash=hash_password(body.password), role=body.role)
    db.add(user)
    db.commit()
    return {"user": {**user_out(user), "plans": 0, "workouts": 0, "calories": 0, "last_workout": None}}


@router.patch("/users/{user_id}")
def set_role(user_id: str, body: RoleIn, db: Session = Depends(get_db), me: User = Depends(admin_user)):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
    if user.id == me.id and body.role != "admin":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No puedes quitarte el rol de administrador")
    user.role = body.role
    db.commit()
    return {"user": user_out(user)}


@router.delete("/users/{user_id}")
def delete_user(user_id: str, db: Session = Depends(get_db), me: User = Depends(admin_user)):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
    if user.id == me.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No puedes borrar tu propia cuenta")
    db.delete(user)  # plans, workouts and trophies cascade
    db.commit()
    return {"ok": True}


@router.post("/catalog", status_code=status.HTTP_201_CREATED)
def create_exercise(body: ExerciseIn, db: Session = Depends(get_db)):
    ex = Exercise(id="ex_" + uuid.uuid4().hex[:10], **body.model_dump())
    db.add(ex)
    db.commit()
    return {"exercise": exercise_out(ex)}


@router.put("/catalog/{exercise_id}")
def update_exercise(exercise_id: str, body: ExerciseIn, db: Session = Depends(get_db)):
    ex = db.get(Exercise, exercise_id)
    if ex is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ejercicio no encontrado")
    for k, v in body.model_dump().items():
        setattr(ex, k, v)
    db.commit()
    return {"exercise": exercise_out(ex)}


@router.delete("/catalog/{exercise_id}")
def delete_exercise(exercise_id: str, db: Session = Depends(get_db)):
    ex = db.get(Exercise, exercise_id)
    if ex is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ejercicio no encontrado")
    db.delete(ex)  # existing plans keep their own snapshot of the exercise
    db.commit()
    return {"ok": True}
