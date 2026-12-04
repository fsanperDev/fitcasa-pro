"""Plan generator. Rules reverse-engineered by probing the original POST /api/plans/generate
(see docs/AUDITORIA.md §4.1):

* an exercise is eligible only if ALL of its equipment was selected and its difficulty
  does not exceed the level (principiante -> principiante; intermedio -> up to intermedio;
  profesional -> any);
* candidates per group: exact level first, then objective match, the rest shuffled;
* exercises are taken round-robin across the day's groups while the sum of est_minutes fits;
* dia -> 1 day with every group; semana -> 7 days, days 4 and 7 are active rest;
  1-2 groups -> one group per training day, 3+ groups -> rotating window of 2 groups
  (the rotation restarts each week); mes -> 4 weeks with the same pattern.
"""
from __future__ import annotations

import random
from collections.abc import Sequence

from .constants import DAY_NAMES, DIFFICULTIES, LEVEL_TO_DIFFICULTY, REST_OFFSETS_IN_WEEK


def _eligible(ex: dict, equipment: set[str], difficulty: str) -> bool:
    within_level = DIFFICULTIES.index(ex["difficulty"]) <= DIFFICULTIES.index(difficulty)
    return within_level and set(ex["equipment"]).issubset(equipment)


def _ranked(candidates: list[dict], difficulty: str, objective: str, rng: random.Random) -> list[dict]:
    pool = candidates[:]
    rng.shuffle(pool)
    # stable sort keeps the shuffle as tie-breaker
    pool.sort(key=lambda e: (e["difficulty"] != difficulty, objective not in e["objectives"]))
    return pool


def build_day(catalog: Sequence[dict], groups: Sequence[str], config: dict, rng: random.Random) -> list[dict]:
    equipment = set(config["equipment"])
    difficulty = LEVEL_TO_DIFFICULTY[config["level"]]
    budget = int(config["minutes"])
    queues = {
        g: _ranked([e for e in catalog if e["muscle_group"] == g and _eligible(e, equipment, difficulty)], difficulty, config["objective"], rng)
        for g in groups
    }
    chosen: list[dict] = []
    used = 0
    progress = True
    while progress:
        progress = False
        for g in groups:
            q = queues[g]
            for i, ex in enumerate(q):
                if used + ex["est_minutes"] <= budget:
                    chosen.append(ex)
                    used += ex["est_minutes"]
                    q.pop(i)
                    progress = True
                    break
    return chosen


def day_groups(groups: Sequence[str], training_index: int) -> list[str]:
    n = len(groups)
    if n <= 2:
        return [groups[training_index % n]]
    return [groups[training_index % n], groups[(training_index + 1) % n]]


def generate_plan(catalog: Sequence[dict], config: dict, seed: int | None = None) -> dict:
    rng = random.Random(seed)
    groups = list(config["muscle_groups"])
    days: list[dict] = []

    if config["period"] == "dia":
        days.append({"offset": 0, "label": "Entrenamiento de hoy", "is_rest": False, "muscle_groups": groups,
                     "exercises": build_day(catalog, groups, config, rng)})
    else:
        weeks = 1 if config["period"] == "semana" else 4
        for w in range(weeks):
            t = 0
            for d in range(7):
                offset = w * 7 + d
                name = DAY_NAMES[d]
                label = name if weeks == 1 else f"Semana {w + 1} · {name}"
                if d in REST_OFFSETS_IN_WEEK:
                    days.append({"offset": offset, "label": f"{label} · Descanso activo", "is_rest": True,
                                 "muscle_groups": [], "exercises": []})
                    continue
                gs = day_groups(groups, t)
                t += 1
                days.append({"offset": offset, "label": label, "is_rest": False, "muscle_groups": gs,
                             "exercises": build_day(catalog, gs, config, rng)})

    total = sum(e["calories_total"] for d in days for e in d["exercises"])
    return {"days": days, "estimated_total_calories": total}
