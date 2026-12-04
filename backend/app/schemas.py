"""Request validation (pydantic) and response serialisers.
Response shapes follow the original API: {user}, {exercises}, {plans}, {workouts}, {stats, trophies}."""
from __future__ import annotations

import re
from datetime import date
from typing import Literal
from urllib.parse import quote_plus

from pydantic import BaseModel, Field, field_validator

from .constants import EQUIPMENT, MUSCLE_GROUPS, OBJECTIVES
from .models import Exercise, Plan, User, Workout

USERNAME_RE = re.compile(r"^[A-Za-z0-9_.-]{3,30}$")


# ---------- auth ----------
class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=6, max_length=128)

    @field_validator("username")
    @classmethod
    def _username(cls, v: str) -> str:
        v = v.strip()
        if not USERNAME_RE.match(v):
            raise ValueError("El usuario solo puede tener letras, números, '.', '_' o '-' (3-30)")
        return v


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=30)
    password: str = Field(min_length=1, max_length=128)


# ---------- plans ----------
class PlanConfig(BaseModel):
    muscle_groups: list[Literal["pecho", "espalda", "piernas", "hombros", "brazos", "core"]] = Field(min_length=1)
    minutes: int = Field(ge=5, le=240)
    equipment: list[Literal["peso_corporal", "mancuernas", "barra", "banco", "pelota_pilates", "bandas_elasticas", "kettlebell", "trx"]] = Field(min_length=1)
    objective: Literal["fuerza", "definicion", "perdida_grasa", "hipertrofia", "resistencia", "movilidad"]
    period: Literal["dia", "semana", "mes"]
    level: Literal["principiante", "intermedio", "profesional"]

    @field_validator("muscle_groups", "equipment")
    @classmethod
    def _dedupe(cls, v: list[str]) -> list[str]:
        return list(dict.fromkeys(v))


class PlanDayIn(BaseModel):
    offset: int = Field(ge=0, le=27)
    label: str = Field(max_length=80)
    is_rest: bool = False
    muscle_groups: list[str] = []
    exercises: list[dict] = Field(default_factory=list, max_length=40)


class PlanCreate(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    config: PlanConfig
    days: list[PlanDayIn] = Field(min_length=1, max_length=28)


class CustomPlanCreate(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    exercise_ids: list[str] = Field(min_length=1, max_length=40)


# ---------- workouts ----------
class WorkoutCreate(BaseModel):
    plan_id: str | None = None
    day_label: str = Field(default="", max_length=80)
    date: date
    calories: int = Field(ge=0, le=20000)
    exercises_completed: int = Field(ge=0, le=100)
    exercises_total: int = Field(ge=0, le=100)
    muscle_groups: list[str] = Field(default_factory=list, max_length=6)

    @field_validator("muscle_groups")
    @classmethod
    def _groups(cls, v: list[str]) -> list[str]:
        return [g for g in dict.fromkeys(v) if g in MUSCLE_GROUPS]


# ---------- admin ----------
class ExerciseIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    muscle_group: Literal["pecho", "espalda", "piernas", "hombros", "brazos", "core", "full"]
    equipment: list[str] = Field(min_length=1)
    objectives: list[str] = Field(min_length=1)
    difficulty: Literal["principiante", "intermedio", "avanzado"]
    sets: int = Field(ge=1, le=20)
    reps: str = Field(min_length=1, max_length=40)
    work_seconds: int = Field(ge=5, le=600)
    rest_seconds: int = Field(ge=0, le=600)
    calories_per_set: int = Field(ge=0, le=500)
    image: str = Field(default="", max_length=500)
    youtube: str = Field(default="", max_length=500)

    @field_validator("equipment")
    @classmethod
    def _eq(cls, v: list[str]) -> list[str]:
        bad = [e for e in v if e not in EQUIPMENT]
        if bad:
            raise ValueError(f"Material no válido: {bad}")
        return list(dict.fromkeys(v))

    @field_validator("objectives")
    @classmethod
    def _obj(cls, v: list[str]) -> list[str]:
        bad = [o for o in v if o not in OBJECTIVES]
        if bad:
            raise ValueError(f"Objetivo no válido: {bad}")
        return list(dict.fromkeys(v))

    @field_validator("image", "youtube")
    @classmethod
    def _url(cls, v: str) -> str:
        v = v.strip()
        if v and not v.startswith(("https://", "http://")):
            raise ValueError("Debe ser una URL http(s)")
        return v


class RoleIn(BaseModel):
    role: Literal["user", "admin"]


class AdminUserCreate(Credentials):
    role: Literal["user", "admin"] = "user"


# ---------- serialisers ----------
def est_minutes(sets: int, work: int, rest: int) -> int:
    # Formula verified against all 71 records of the original catalog
    # (Python round() = banker's rounding, as in the original backend).
    return round(sets * (work + rest) / 60) + 1


def youtube_search_url(name: str) -> str:
    return "https://www.youtube.com/results?search_query=" + quote_plus(f"{name} ejercicio técnica")


def exercise_out(e: Exercise) -> dict:
    return {
        "id": e.id,
        "name": e.name,
        "muscle_group": e.muscle_group,
        "equipment": list(e.equipment or []),
        "objectives": list(e.objectives or []),
        "difficulty": e.difficulty,
        "sets": e.sets,
        "reps": e.reps,
        "work_seconds": e.work_seconds,
        "rest_seconds": e.rest_seconds,
        "calories_per_set": e.calories_per_set,
        "calories_total": e.sets * e.calories_per_set,
        "image": e.image or "",
        "youtube": e.youtube or youtube_search_url(e.name),
        "est_minutes": est_minutes(e.sets, e.work_seconds, e.rest_seconds),
    }


def user_out(u: User) -> dict:
    return {"id": u.id, "username": u.username, "role": u.role, "created_at": u.created_at.isoformat()}


def plan_out(p: Plan) -> dict:
    return {
        "id": p.id,
        "user_id": p.user_id,
        "name": p.name,
        "config": p.config,
        "days": p.days,
        "start_date": p.start_date.isoformat(),
        "created_at": p.created_at.isoformat(),
    }


def workout_out(w: Workout) -> dict:
    return {
        "id": w.id,
        "user_id": w.user_id,
        "plan_id": w.plan_id,
        "plan_name": w.plan_name,
        "day_label": w.day_label,
        "date": w.date.isoformat(),
        "calories": w.calories,
        "exercises_completed": w.exercises_completed,
        "exercises_total": w.exercises_total,
        "muscle_groups": list(w.muscle_groups or []),
        "completed_at": w.completed_at.isoformat(),
    }

