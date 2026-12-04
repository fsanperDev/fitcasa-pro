/**
 * Serverless mode (GitHub Pages, VITE_STORAGE=local): an axios adapter that answers the
 * same /api routes as the FastAPI backend, with the data stored in this browser's IndexedDB.
 * The UI does not know which mode it runs in.
 *
 * Limits of this mode (see README): accounts and data exist only on this device/browser;
 * passwords are hashed (PBKDF2) but anyone with access to the device can read the data.
 * The first account created on a device is its administrator.
 */
import { AxiosError } from "axios";
import catalogSeed from "./catalog.json";
import { db, openLocalDb } from "./db";
import {
  CATALOG_GROUPS, DIFFICULTIES, EQUIPMENT, MUSCLE_GROUPS, OBJECTIVES, OBJECTIVE_LABELS, PERIOD_LABELS, TROPHIES,
  exerciseOut, generatePlan, metricValue, metrics,
} from "./logic";
import { isoDate, parseISODate, storage } from "../utils";

const SESSION_KEY = "fitcasa-local-session";
const USERNAME_RE = /^[A-Za-z0-9_.-]{3,30}$/;
const uid = () => crypto.randomUUID().replace(/-/g, "");
const nowIso = () => new Date().toISOString();

class HttpError extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}
const fail = (status, detail) => { throw new HttpError(status, detail); };

// ---------------- passwords (PBKDF2-SHA256) ----------------
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
async function hashPassword(password, saltB64) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, key, 256);
  return `pbkdf2$${b64(salt)}$${b64(bits)}`;
}
async function verifyPassword(password, stored) {
  const [, salt] = stored.split("$");
  return (await hashPassword(password, salt)) === stored;
}

// ---------------- helpers ----------------
const userOut = (u) => ({ id: u.id, username: u.username, role: u.role, created_at: u.created_at });
const findUser = (name) => db.all("users").find((u) => u.username.toLowerCase() === String(name).trim().toLowerCase());
const catalog = () =>
  db.all("exercises").sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)).map(exerciseOut);
const userWorkouts = (userId) => db.all("workouts").filter((w) => w.user_id === userId);

function currentUser() {
  const id = storage.get(SESSION_KEY);
  const u = id && db.get("users", id);
  if (!u) fail(401, "No autenticado");
  return u;
}
function requireAdmin() {
  const u = currentUser();
  if (u.role !== "admin") fail(403, "Solo administradores");
  return u;
}

function validateCredentials(body) {
  const username = String(body?.username ?? "").trim();
  const password = String(body?.password ?? "");
  if (!USERNAME_RE.test(username)) fail(422, "El usuario solo puede tener letras, números, '.', '_' o '-' (3-30)");
  if (password.length < 6 || password.length > 128) fail(422, "La contraseña debe tener entre 6 y 128 caracteres");
  return { username, password };
}

function validateConfig(c) {
  const ok =
    c && Array.isArray(c.muscle_groups) && c.muscle_groups.length && c.muscle_groups.every((g) => MUSCLE_GROUPS.includes(g)) &&
    Number.isInteger(c.minutes) && c.minutes >= 5 && c.minutes <= 240 &&
    Array.isArray(c.equipment) && c.equipment.length && c.equipment.every((e) => EQUIPMENT.includes(e)) &&
    OBJECTIVES.includes(c.objective) && ["dia", "semana", "mes"].includes(c.period) && ["principiante", "intermedio", "profesional"].includes(c.level);
  if (!ok) fail(422, "Configuración del plan no válida");
  return { ...c, muscle_groups: [...new Set(c.muscle_groups)], equipment: [...new Set(c.equipment)] };
}

function validateExercise(b) {
  const isUrl = (v) => !v || /^https?:\/\//.test(v);
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const ok =
    b && typeof b.name === "string" && b.name.trim().length >= 2 && b.name.length <= 120 && CATALOG_GROUPS.includes(b.muscle_group) &&
    Array.isArray(b.equipment) && b.equipment.length && b.equipment.every((e) => EQUIPMENT.includes(e)) &&
    Array.isArray(b.objectives) && b.objectives.length && b.objectives.every((o) => OBJECTIVES.includes(o)) &&
    DIFFICULTIES.includes(b.difficulty) && int(b.sets, 1, 20) && typeof b.reps === "string" && b.reps.trim() &&
    int(b.work_seconds, 5, 600) && int(b.rest_seconds, 0, 600) && int(b.calories_per_set, 0, 500) && isUrl(b.image) && isUrl(b.youtube);
  if (!ok) fail(422, "Datos del ejercicio no válidos");
  const keys = ["name", "muscle_group", "equipment", "objectives", "difficulty", "sets", "reps", "work_seconds", "rest_seconds", "calories_per_set", "image", "youtube"];
  return Object.fromEntries(keys.map((k) => [k, typeof b[k] === "string" ? b[k].trim() : b[k] ?? ""]));
}

function ownedPlan(user, id) {
  const p = db.get("plans", id);
  if (!p || p.user_id !== user.id) fail(404, "Plan no encontrado");
  return p;
}

function evaluateTrophies(userId) {
  const m = metrics(userWorkouts(userId));
  const owned = new Set(db.all("trophies").filter((t) => t.user_id === userId).map((t) => t.trophy_id));
  const fresh = [];
  for (const t of TROPHIES) {
    if (!owned.has(t.id) && metricValue(m, t.metric) >= t.target) {
      db.put("trophies", `${userId}:${t.id}`, { user_id: userId, trophy_id: t.id, unlocked_at: nowIso() });
      fresh.push({ id: t.id, name: t.name, description: t.description, tier: t.tier });
    }
  }
  return fresh;
}

function statsPayload(userId) {
  const m = metrics(userWorkouts(userId));
  const unlocked = Object.fromEntries(db.all("trophies").filter((t) => t.user_id === userId).map((t) => [t.trophy_id, t.unlocked_at]));
  return {
    stats: { current_streak: m.streak, best_streak: m.best_streak, total_calories: m.calories, total_workouts: m.workouts, unlocked_count: Object.keys(unlocked).length },
    trophies: TROPHIES.map((t) => ({
      id: t.id, name: t.name, description: t.description, tier: t.tier, target: t.target,
      current: Math.min(metricValue(m, t.metric), t.target), unlocked: t.id in unlocked, unlocked_at: unlocked[t.id] ?? null,
    })),
  };
}

function deleteUserCascade(userId) {
  for (const s of ["plans", "workouts"]) db.all(s).filter((x) => x.user_id === userId).forEach((x) => db.del(s, x.id));
  db.all("trophies").filter((t) => t.user_id === userId).forEach((t) => db.del("trophies", `${userId}:${t.trophy_id}`));
  db.del("users", userId);
}

// ---------------- routes ----------------
const routes = [
  ["GET", "/health", () => ({ status: "ok", mode: "local" })],

  ["POST", "/auth/register", async (b) => {
    const { username, password } = validateCredentials(b);
    if (findUser(username)) fail(409, "Ese nombre de usuario ya existe");
    const first = db.count("users") === 0;
    const user = { id: uid(), username, password_hash: await hashPassword(password), role: first ? "admin" : "user", created_at: nowIso() };
    db.put("users", user.id, user);
    storage.set(SESSION_KEY, user.id);
    return [201, { user: userOut(user) }];
  }],
  ["POST", "/auth/login", async (b) => {
    const user = findUser(b?.username ?? "");
    if (!user || !(await verifyPassword(String(b?.password ?? ""), user.password_hash))) fail(401, "Usuario o contraseña incorrectos");
    storage.set(SESSION_KEY, user.id);
    return { user: userOut(user) };
  }],
  ["POST", "/auth/logout", () => { storage.remove(SESSION_KEY); return { ok: true }; }],
  ["GET", "/auth/me", () => ({ user: userOut(currentUser()) })],

  ["GET", "/catalog", () => { currentUser(); return { exercises: catalog() }; }],

  ["POST", "/plans/generate", (b) => { currentUser(); return generatePlan(catalog(), validateConfig(b)); }],
  ["POST", "/plans", (b) => {
    const user = currentUser();
    const config = validateConfig(b?.config);
    const byId = Object.fromEntries(catalog().map((e) => [e.id, e]));
    if (!Array.isArray(b?.days) || !b.days.length || b.days.length > 28) fail(422, "Días no válidos");
    const days = [...b.days].sort((x, y) => x.offset - y.offset).map((d) => ({
      offset: d.offset, label: String(d.label).slice(0, 80), is_rest: !!d.is_rest,
      muscle_groups: (d.muscle_groups || []).filter((g) => MUSCLE_GROUPS.includes(g)),
      exercises: d.is_rest ? [] : (d.exercises || []).map((e) => byId[e?.id] || fail(422, `Ejercicio desconocido: ${e?.id}`)),
    }));
    const name = String(b.name || "").trim() || `${OBJECTIVE_LABELS[config.objective]} · ${PERIOD_LABELS[config.period]}`;
    const plan = { id: uid(), user_id: user.id, name: name.slice(0, 120), config, days, start_date: isoDate(), created_at: nowIso() };
    return [201, db.put("plans", plan.id, plan)];
  }],
  ["POST", "/plans/custom", (b) => {
    const user = currentUser();
    const byId = Object.fromEntries(catalog().map((e) => [e.id, e]));
    const ids = [...new Set(b?.exercise_ids || [])];
    if (!ids.length || ids.length > 40) fail(422, "Elige entre 1 y 40 ejercicios");
    const exercises = ids.map((i) => byId[i] || fail(422, `Ejercicio desconocido: ${i}`));
    const groups = [...new Set(exercises.map((e) => e.muscle_group))];
    const config = { muscle_groups: groups, minutes: exercises.reduce((a, e) => a + e.est_minutes, 0), equipment: [...new Set(exercises.flatMap((e) => e.equipment))], objective: null, period: "dia", level: null, custom: true };
    const plan = { id: uid(), user_id: user.id, name: String(b.name || "").trim() || "Mi plan personalizado", config, start_date: isoDate(), created_at: nowIso(),
      days: [{ offset: 0, label: "Entrenamiento de hoy", is_rest: false, muscle_groups: groups, exercises }] };
    return [201, db.put("plans", plan.id, plan)];
  }],
  ["GET", "/plans", () => {
    const user = currentUser();
    return { plans: db.all("plans").filter((p) => p.user_id === user.id).sort((a, b) => b.created_at.localeCompare(a.created_at)) };
  }],
  ["GET", "/plans/:id", (_, p) => ownedPlan(currentUser(), p.id)],
  ["DELETE", "/plans/:id", (_, p) => {
    const plan = ownedPlan(currentUser(), p.id);
    db.all("workouts").filter((w) => w.plan_id === plan.id).forEach((w) => db.put("workouts", w.id, { ...w, plan_id: null }));
    db.del("plans", plan.id);
    return { ok: true };
  }],

  ["GET", "/workouts", () => {
    const user = currentUser();
    return { workouts: userWorkouts(user.id).sort((a, b) => b.completed_at.localeCompare(a.completed_at)) };
  }],
  ["POST", "/workouts", (b) => {
    const user = currentUser();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b?.date || "") || Math.abs((parseISODate(b.date) - parseISODate(isoDate())) / 86400000) > 1)
      fail(422, "Solo se puede registrar el entrenamiento de hoy");
    let planName = "";
    if (b.plan_id) planName = ownedPlan(user, b.plan_id).name;
    const total = Math.max(0, Math.min(100, b.exercises_total | 0));
    const w = {
      id: uid(), user_id: user.id, plan_id: b.plan_id || null, plan_name: planName, day_label: String(b.day_label || "").slice(0, 80),
      date: b.date, calories: Math.max(0, Math.min(20000, b.calories | 0)), exercises_completed: Math.min(Math.max(0, b.exercises_completed | 0), total),
      exercises_total: total, muscle_groups: [...new Set(b.muscle_groups || [])].filter((g) => MUSCLE_GROUPS.includes(g)), completed_at: nowIso(),
    };
    db.put("workouts", w.id, w);
    return [201, { workout: w, new_trophies: evaluateTrophies(user.id) }];
  }],
  ["GET", "/stats", () => statsPayload(currentUser().id)],

  // ---- admin (manages the accounts and catalog of this device)
  ["GET", "/admin/overview", () => {
    requireAdmin();
    return { users: db.count("users"), plans: db.count("plans"), workouts: db.count("workouts"),
      calories: db.all("workouts").reduce((a, w) => a + w.calories, 0), exercises: db.count("exercises") };
  }],
  ["GET", "/admin/users", () => {
    requireAdmin();
    const plans = db.all("plans"), workouts = db.all("workouts");
    return { users: db.all("users").sort((a, b) => a.created_at.localeCompare(b.created_at)).map((u) => {
      const ws = workouts.filter((w) => w.user_id === u.id);
      return { ...userOut(u), plans: plans.filter((p) => p.user_id === u.id).length, workouts: ws.length,
        calories: ws.reduce((a, w) => a + w.calories, 0), last_workout: ws.map((w) => w.date).sort().pop() ?? null };
    }) };
  }],
  ["POST", "/admin/users", async (b) => {
    requireAdmin();
    const { username, password } = validateCredentials(b);
    if (findUser(username)) fail(409, "Ese nombre de usuario ya existe");
    const role = b.role === "admin" ? "admin" : "user";
    const user = { id: uid(), username, password_hash: await hashPassword(password), role, created_at: nowIso() };
    db.put("users", user.id, user);
    return [201, { user: { ...userOut(user), plans: 0, workouts: 0, calories: 0, last_workout: null } }];
  }],
  ["PATCH", "/admin/users/:id", (b, p) => {
    const me = requireAdmin();
    const user = db.get("users", p.id) || fail(404, "Usuario no encontrado");
    if (!["user", "admin"].includes(b?.role)) fail(422, "Rol no válido");
    if (user.id === me.id && b.role !== "admin") fail(400, "No puedes quitarte el rol de administrador");
    user.role = b.role;
    db.put("users", user.id, user);
    return { user: userOut(user) };
  }],
  ["DELETE", "/admin/users/:id", (_, p) => {
    const me = requireAdmin();
    if (!db.get("users", p.id)) fail(404, "Usuario no encontrado");
    if (p.id === me.id) fail(400, "No puedes borrar tu propia cuenta");
    deleteUserCascade(p.id);
    return { ok: true };
  }],
  ["POST", "/admin/catalog", (b) => {
    requireAdmin();
    const ex = { id: `ex_${uid().slice(0, 10)}`, ...validateExercise(b), created_at: nowIso() };
    db.put("exercises", ex.id, ex);
    return [201, { exercise: exerciseOut(ex) }];
  }],
  ["PUT", "/admin/catalog/:id", (b, p) => {
    requireAdmin();
    const ex = db.get("exercises", p.id) || fail(404, "Ejercicio no encontrado");
    const next = { ...ex, ...validateExercise(b) };
    db.put("exercises", ex.id, next);
    return { exercise: exerciseOut(next) };
  }],
  ["DELETE", "/admin/catalog/:id", (_, p) => {
    requireAdmin();
    if (!db.get("exercises", p.id)) fail(404, "Ejercicio no encontrado");
    db.del("exercises", p.id);
    return { ok: true };
  }],
].map(([method, path, handler]) => {
  const keys = [];
  const re = new RegExp(`^${path.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)"))}$`);
  return { method, re, keys, handler };
});

export async function initLocalBackend() {
  await openLocalDb();
  if (db.count("exercises") === 0) {
    const base = Date.now();
    catalogSeed.forEach((e, i) => db.put("exercises", e.id, { ...e, created_at: new Date(base + i).toISOString() }));
  }
}

export async function localAdapter(config) {
  const method = (config.method || "get").toUpperCase();
  const path = (config.url || "").split("?")[0].replace(/\/$/, "") || "/";
  let body = config.data;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = undefined; }
  }
  const respond = (status, data) => ({ data, status, statusText: String(status), headers: {}, config, request: {} });
  try {
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = path.match(r.re);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const out = await r.handler(body, params);
      return Array.isArray(out) ? respond(out[0], out[1]) : respond(200, out);
    }
    fail(404, "Ruta no encontrada");
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (!(e instanceof HttpError)) console.error(e);
    const response = respond(status, { detail: e instanceof HttpError ? e.detail : "Error interno" });
    throw new AxiosError(response.data.detail, status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST, config, {}, response);
  }
}
