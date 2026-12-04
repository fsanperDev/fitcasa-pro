"""Streaks, totals and trophy evaluation."""
from __future__ import annotations

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .constants import TROPHIES
from .models import UserTrophy, Workout


def today() -> date:
    return datetime.now(ZoneInfo(settings.app_timezone)).date()


def _streaks(days: set[date], ref: date) -> tuple[int, int]:
    """(current streak, best streak). The current streak stays alive if the user trained
    today or yesterday."""
    if not days:
        return 0, 0
    ordered = sorted(days)
    best = run = 1
    for a, b in zip(ordered, ordered[1:]):
        run = run + 1 if (b - a).days == 1 else 1
        best = max(best, run)
    start = ref if ref in days else ref - timedelta(days=1)
    current = 0
    while start in days:
        current += 1
        start -= timedelta(days=1)
    return current, best


def compute_metrics(db: Session, user_id: str) -> dict:
    total_workouts, total_calories = db.execute(
        select(func.count(Workout.id), func.coalesce(func.sum(Workout.calories), 0)).where(Workout.user_id == user_id)
    ).one()
    days = {d for (d,) in db.execute(select(Workout.date).where(Workout.user_id == user_id).distinct())}
    current, best = _streaks(days, today())
    return {"workouts": int(total_workouts), "calories": int(total_calories), "streak": current, "best_streak": best}


def _metric_value(metrics: dict, metric: str) -> int:
    return metrics["best_streak"] if metric == "streak" else metrics[metric]


def evaluate_trophies(db: Session, user_id: str) -> list[dict]:
    """Unlock every trophy whose target is reached; return the newly unlocked ones."""
    metrics = compute_metrics(db, user_id)
    owned = set(db.scalars(select(UserTrophy.trophy_id).where(UserTrophy.user_id == user_id)))
    new = []
    for t in TROPHIES:
        if t["id"] not in owned and _metric_value(metrics, t["metric"]) >= t["target"]:
            db.add(UserTrophy(user_id=user_id, trophy_id=t["id"]))
            new.append({k: t[k] for k in ("id", "name", "description", "tier")})
    if new:
        db.commit()
    return new


def stats_payload(db: Session, user_id: str) -> dict:
    metrics = compute_metrics(db, user_id)
    unlocked = {ut.trophy_id: ut.unlocked_at for ut in db.scalars(select(UserTrophy).where(UserTrophy.user_id == user_id))}
    trophies = []
    for t in TROPHIES:
        value = _metric_value(metrics, t["metric"])
        trophies.append({
            "id": t["id"], "name": t["name"], "description": t["description"], "tier": t["tier"],
            "target": t["target"], "current": min(value, t["target"]),
            "unlocked": t["id"] in unlocked,
            "unlocked_at": unlocked[t["id"]].isoformat() if t["id"] in unlocked else None,
        })
    return {
        "stats": {
            "current_streak": metrics["streak"],
            "best_streak": metrics["best_streak"],
            "total_calories": metrics["calories"],
            "total_workouts": metrics["workouts"],
            "unlocked_count": len(unlocked),
        },
        "trophies": trophies,
    }
