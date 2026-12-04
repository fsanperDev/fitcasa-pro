from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import app
from app.generator import generate_plan
from app.stats import _streaks, today
from tests.conftest import make_user

WEEK_CFG = {"muscle_groups": ["pecho", "espalda"], "minutes": 30, "equipment": ["peso_corporal", "mancuernas"],
            "objective": "hipertrofia", "period": "semana", "level": "intermedio"}


# ---------------- auth ----------------
def test_register_login_me_logout(client):
    assert client.get("/api/auth/me").status_code == 401
    u = make_user(client)
    assert u["role"] == "user" and "password_hash" not in u
    assert client.get("/api/auth/me").json()["user"]["username"] == "ana"
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401
    r = client.post("/api/auth/login", json={"username": "ANA", "password": "secreto123"})
    assert r.status_code == 200
    assert "httponly" in r.headers["set-cookie"].lower()


def test_register_validation_and_duplicates(client):
    assert client.post("/api/auth/register", json={"username": "a", "password": "secreto123"}).status_code == 422
    assert client.post("/api/auth/register", json={"username": "bob", "password": "123"}).status_code == 422
    assert client.post("/api/auth/register", json={"username": "bob<script>", "password": "secreto123"}).status_code == 422
    make_user(client, "bob")
    assert client.post("/api/auth/register", json={"username": "BOB", "password": "secreto123"}).status_code == 409


def test_login_wrong_password_and_rate_limit(client):
    make_user(client)
    client.post("/api/auth/logout")
    for _ in range(5):
        assert client.post("/api/auth/login", json={"username": "ana", "password": "mal"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "ana", "password": "secreto123"}).status_code == 429


def test_tampered_cookie_rejected(client):
    client.cookies.set("fitcasa_session", "not-a-jwt")
    assert client.get("/api/auth/me").status_code == 401


# ---------------- catalog ----------------
def test_catalog_requires_auth_and_formulas(client):
    assert client.get("/api/catalog").status_code == 401
    make_user(client)
    ex = client.get("/api/catalog").json()["exercises"]
    assert len(ex) == 71
    first = ex[0]
    assert first["id"] == "ex_001" and first["calories_total"] == 48 and first["est_minutes"] == 8
    wall = next(e for e in ex if e["id"] == "ex_030")
    assert wall["est_minutes"] == 5  # banker's rounding, as in the original
    assert first["youtube"].startswith("https://www.youtube.com/results")


# ---------------- generator ----------------
def _catalog(client):
    return client.get("/api/catalog").json()["exercises"]


def test_generator_week_pattern(user_client):
    plan = generate_plan(_catalog(user_client), WEEK_CFG, seed=1)
    days = plan["days"]
    assert len(days) == 7
    assert [d["is_rest"] for d in days] == [False, False, False, True, False, False, True]
    assert [d["muscle_groups"] for d in days if not d["is_rest"]] == [["pecho"], ["espalda"], ["pecho"], ["espalda"], ["pecho"]]
    # equipment filter: every exercise uses only selected material
    for d in days:
        for e in d["exercises"]:
            assert set(e["equipment"]) <= {"peso_corporal", "mancuernas"}
            assert e["difficulty"] != "avanzado"  # intermedio never gets advanced work
        assert sum(e["est_minutes"] for e in d["exercises"]) <= 30
    # same result as the original for this configuration (pecho: 3 eligible, espalda: 2)
    assert {e["id"] for e in days[0]["exercises"]} == {"ex_001", "ex_002", "ex_003"}
    assert {e["id"] for e in days[1]["exercises"]} == {"ex_013", "ex_015"}
    assert plan["estimated_total_calories"] == 3 * 130 + 2 * (68 + 21)


def test_generator_rotation_month_and_day(user_client):
    cat = _catalog(user_client)
    cfg = {**WEEK_CFG, "muscle_groups": ["pecho", "piernas", "core"], "period": "mes", "minutes": 45,
           "equipment": ["peso_corporal", "mancuernas", "banco", "barra", "kettlebell", "bandas_elasticas", "pelota_pilates", "trx"]}
    days = generate_plan(cat, cfg, seed=2)["days"]
    assert len(days) == 28
    assert days[0]["label"] == "Semana 1 · Lunes" and days[27]["label"].endswith("Descanso activo")
    training = [d["muscle_groups"] for d in days[:7] if not d["is_rest"]]
    assert training == [["pecho", "piernas"], ["piernas", "core"], ["core", "pecho"], ["pecho", "piernas"], ["piernas", "core"]]
    assert days[7]["muscle_groups"] == ["pecho", "piernas"]  # rotation restarts each week
    day = generate_plan(cat, {**cfg, "period": "dia", "minutes": 90, "level": "profesional",
                              "muscle_groups": ["pecho", "espalda", "piernas", "hombros", "brazos", "core"]}, seed=3)["days"]
    assert len(day) == 1 and day[0]["label"] == "Entrenamiento de hoy"
    groups_in_order = [e["muscle_group"] for e in day[0]["exercises"]][:6]
    assert groups_in_order == ["pecho", "espalda", "piernas", "hombros", "brazos", "core"]  # round-robin
    assert day[0]["exercises"][0]["difficulty"] == "avanzado"  # exact level first


def test_generate_validation(user_client):
    bad = {**WEEK_CFG, "minutes": 2}
    assert user_client.post("/api/plans/generate", json=bad).status_code == 422
    assert user_client.post("/api/plans/generate", json={**WEEK_CFG, "muscle_groups": []}).status_code == 422
    r = user_client.post("/api/plans/generate", json=WEEK_CFG)
    assert r.status_code == 200 and len(r.json()["days"]) == 7
    assert user_client.get("/api/plans").json()["plans"] == []  # generate does not persist


# ---------------- plans & ownership ----------------
def _create_plan(c):
    gen = c.post("/api/plans/generate", json=WEEK_CFG).json()
    r = c.post("/api/plans", json={"config": WEEK_CFG, "days": gen["days"]})
    assert r.status_code == 201, r.text
    return r.json()


def test_plan_crud_and_isolation(client):
    make_user(client, "ana")
    plan = _create_plan(client)
    assert plan["name"] == "Hipertrofia (volumen) · Rutina semanal"
    assert plan["start_date"] == today().isoformat()
    client.post("/api/auth/logout")
    make_user(client, "eva")
    assert client.get("/api/plans").json()["plans"] == []
    assert client.get(f"/api/plans/{plan['id']}").status_code == 404
    assert client.delete(f"/api/plans/{plan['id']}").status_code == 404
    client.post("/api/auth/login", json={"username": "ana", "password": "secreto123"})
    assert client.delete(f"/api/plans/{plan['id']}").status_code == 200
    assert client.get("/api/plans").json()["plans"] == []


def test_plan_rejects_injected_exercises(user_client):
    days = [{"offset": 0, "label": "x", "is_rest": False, "muscle_groups": ["pecho"],
             "exercises": [{"id": "ex_fake", "calories_total": 99999}]}]
    assert user_client.post("/api/plans", json={"config": WEEK_CFG, "days": days}).status_code == 422
    days[0]["exercises"] = [{"id": "ex_001", "calories_total": 99999}]
    plan = user_client.post("/api/plans", json={"config": WEEK_CFG, "days": days}).json()
    assert plan["days"][0]["exercises"][0]["calories_total"] == 48  # rebuilt from catalog


def test_custom_plan(user_client):
    r = user_client.post("/api/plans/custom", json={"exercise_ids": ["ex_001", "ex_021"]})
    assert r.status_code == 201
    p = r.json()
    assert p["config"]["period"] == "dia" and p["days"][0]["muscle_groups"] == ["pecho", "piernas"]


# ---------------- workouts, stats, trophies ----------------
def test_workout_trophies_and_stats(user_client):
    plan = _create_plan(user_client)
    stats = user_client.get("/api/stats").json()
    assert stats["stats"] == {"current_streak": 0, "best_streak": 0, "total_calories": 0, "total_workouts": 0, "unlocked_count": 0}
    assert [t["id"] for t in stats["trophies"]][0] == "t_primer_paso" and len(stats["trophies"]) == 7
    body = {"plan_id": plan["id"], "day_label": "Lunes", "date": today().isoformat(), "calories": 520,
            "exercises_completed": 3, "exercises_total": 3, "muscle_groups": ["pecho", "inventado"]}
    r = user_client.post("/api/workouts", json=body)
    assert r.status_code == 201
    assert {t["id"] for t in r.json()["new_trophies"]} == {"t_primer_paso", "t_calentando"}
    w = r.json()["workout"]
    assert w["plan_name"] == plan["name"] and w["muscle_groups"] == ["pecho"]
    # second workout: no repeated unlocks
    assert user_client.post("/api/workouts", json=body).json()["new_trophies"] == []
    s = user_client.get("/api/stats").json()["stats"]
    assert s["total_workouts"] == 2 and s["total_calories"] == 1040 and s["current_streak"] == 1 and s["unlocked_count"] == 2
    assert len(user_client.get("/api/workouts").json()["workouts"]) == 2


def test_workout_validation(user_client):
    old = (today() - timedelta(days=10)).isoformat()
    assert user_client.post("/api/workouts", json={"date": old, "calories": 1, "exercises_completed": 0, "exercises_total": 1}).status_code == 422
    assert user_client.post("/api/workouts", json={"plan_id": "nope", "date": today().isoformat(), "calories": 1,
                                                   "exercises_completed": 0, "exercises_total": 1}).status_code == 404


def test_streaks():
    ref = date(2026, 12, 4)
    d = lambda n: ref - timedelta(days=n)  # noqa: E731
    assert _streaks(set(), ref) == (0, 0)
    assert _streaks({d(0), d(1), d(2)}, ref) == (3, 3)
    assert _streaks({d(1), d(2)}, ref) == (2, 2)  # yesterday keeps the streak alive
    assert _streaks({d(2), d(3), d(4), d(5), d(6), d(7)}, ref) == (0, 6)


# ---------------- admin ----------------
def test_admin_permissions(user_client):
    assert user_client.get("/api/admin/users").status_code == 403


def test_admin_users_and_cascade(client):
    ana = make_user(client, "ana")
    _create_plan(client)
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"username": "admin", "password": "admin-pass-123"})
    users = client.get("/api/admin/users").json()["users"]
    row = next(u for u in users if u["username"] == "ana")
    assert row["plans"] == 1
    me = next(u for u in users if u["username"] == "admin")
    assert client.patch(f"/api/admin/users/{me['id']}", json={"role": "user"}).status_code == 400
    assert client.delete(f"/api/admin/users/{me['id']}").status_code == 400
    assert client.patch(f"/api/admin/users/{ana['id']}", json={"role": "admin"}).json()["user"]["role"] == "admin"
    assert client.delete(f"/api/admin/users/{ana['id']}").status_code == 200
    assert client.get("/api/admin/overview").json()["plans"] == 0  # cascade removed her plan


def test_admin_catalog_crud(admin_client):
    body = {"name": "Flexión arquero", "muscle_group": "pecho", "equipment": ["peso_corporal"], "objectives": ["fuerza"],
            "difficulty": "avanzado", "sets": 3, "reps": "8 por lado", "work_seconds": 40, "rest_seconds": 60, "calories_per_set": 12}
    r = admin_client.post("/api/admin/catalog", json=body)
    assert r.status_code == 201
    ex = r.json()["exercise"]
    assert ex["id"].startswith("ex_") and ex["calories_total"] == 36 and ex["est_minutes"] == 6
    assert admin_client.post("/api/admin/catalog", json={**body, "equipment": ["sofa"]}).status_code == 422
    assert admin_client.post("/api/admin/catalog", json={**body, "image": "javascript:alert(1)"}).status_code == 422
    upd = admin_client.put(f"/api/admin/catalog/{ex['id']}", json={**body, "sets": 4}).json()["exercise"]
    assert upd["calories_total"] == 48
    assert len(admin_client.get("/api/catalog").json()["exercises"]) == 72
    assert admin_client.delete(f"/api/admin/catalog/{ex['id']}").status_code == 200


def test_health():
    with TestClient(app) as c:
        assert c.get("/api/health").json() == {"status": "ok"}


def test_admin_create_user_and_full_group(admin_client):
    r = admin_client.post("/api/admin/users", json={"username": "coach", "password": "secreto123", "role": "admin"})
    assert r.status_code == 201 and r.json()["user"]["role"] == "admin"
    assert admin_client.post("/api/admin/users", json={"username": "COACH", "password": "secreto123"}).status_code == 409
    assert admin_client.post("/api/admin/users", json={"username": "x", "password": "secreto123"}).status_code == 422
    body = {"name": "Burpee con salto", "muscle_group": "full", "equipment": ["peso_corporal"], "objectives": ["perdida_grasa"],
            "difficulty": "intermedio", "sets": 4, "reps": "12 reps", "work_seconds": 40, "rest_seconds": 60, "calories_per_set": 12}
    assert admin_client.post("/api/admin/catalog", json=body).json()["exercise"]["muscle_group"] == "full"
    # the new admin can log in
    admin_client.post("/api/auth/logout")
    assert admin_client.post("/api/auth/login", json={"username": "coach", "password": "secreto123"}).json()["user"]["role"] == "admin"


def test_frontend_catalog_copy_in_sync():
    """The serverless GitHub Pages build ships its own copy of the seed catalog."""
    import json
    from pathlib import Path
    root = Path(__file__).resolve().parents[2]
    back = json.loads((root / "backend/app/data/catalog.json").read_text(encoding="utf-8"))
    front = json.loads((root / "frontend/src/lib/local/catalog.json").read_text(encoding="utf-8"))
    assert back == front, "copia backend/app/data/catalog.json en frontend/src/lib/local/catalog.json"
