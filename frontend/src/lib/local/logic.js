/**
 * Browser port of the backend business rules (backend/app/generator.py, stats.py,
 * schemas.py). Keep both in sync: the backend test-suite and e2e/test_pages_local.py
 * check the same behaviour.
 */
import { isoDate, parseISODate, addDays } from "../utils";

export const MUSCLE_GROUPS = ["pecho", "espalda", "piernas", "hombros", "brazos", "core"];
export const CATALOG_GROUPS = [...MUSCLE_GROUPS, "full"];
export const EQUIPMENT = ["peso_corporal", "mancuernas", "barra", "banco", "pelota_pilates", "bandas_elasticas", "kettlebell", "trx"];
export const OBJECTIVES = ["fuerza", "definicion", "perdida_grasa", "hipertrofia", "resistencia", "movilidad"];
export const DIFFICULTIES = ["principiante", "intermedio", "avanzado"];
const LEVEL_TO_DIFFICULTY = { principiante: "principiante", intermedio: "intermedio", profesional: "avanzado" };
const DAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const REST = new Set([3, 6]);

export const OBJECTIVE_LABELS = {
  fuerza: "Fuerza", definicion: "Definición", perdida_grasa: "Pérdida de grasa",
  hipertrofia: "Hipertrofia (volumen)", resistencia: "Resistencia", movilidad: "Movilidad",
};
export const PERIOD_LABELS = { dia: "Un día concreto", semana: "Rutina semanal", mes: "Plan mensual" };

export const TROPHIES = [
  { id: "t_primer_paso", name: "Primer Paso", description: "Completa tu primer entrenamiento", tier: "bronce", metric: "workouts", target: 1 },
  { id: "t_calentando", name: "Calentando Motores", description: "Quema 500 kcal en total", tier: "bronce", metric: "calories", target: 500 },
  { id: "t_voluntad", name: "Fuerza de Voluntad", description: "Racha de 5 días entrenando", tier: "plata", metric: "streak", target: 5 },
  { id: "t_constancia", name: "Constancia", description: "Completa 10 entrenamientos", tier: "plata", metric: "workouts", target: 10 },
  { id: "t_quemador", name: "Quemador Pro", description: "Quema 2.500 kcal en total", tier: "oro", metric: "calories", target: 2500 },
  { id: "t_imparable", name: "Imparable", description: "Completa 25 entrenamientos", tier: "oro", metric: "workouts", target: 25 },
  { id: "t_leyenda", name: "Leyenda del Gym en Casa", description: "Completa 50 entrenamientos", tier: "platino", metric: "workouts", target: 50 },
];

/** Python's round(): halves go to the even neighbour (verified against the original catalog). */
export function roundHalfEven(x) {
  const f = Math.floor(x);
  const diff = x - f;
  if (Math.abs(diff - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
  return Math.round(x);
}

export const estMinutes = (sets, work, rest) => roundHalfEven((sets * (work + rest)) / 60) + 1;

export const youtubeSearchUrl = (name) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} ejercicio técnica`).replace(/%20/g, "+")}`;

export function exerciseOut(e) {
  return {
    id: e.id, name: e.name, muscle_group: e.muscle_group, equipment: [...e.equipment], objectives: [...e.objectives],
    difficulty: e.difficulty, sets: e.sets, reps: e.reps, work_seconds: e.work_seconds, rest_seconds: e.rest_seconds,
    calories_per_set: e.calories_per_set, calories_total: e.sets * e.calories_per_set, image: e.image || "",
    youtube: e.youtube || youtubeSearchUrl(e.name), est_minutes: estMinutes(e.sets, e.work_seconds, e.rest_seconds),
  };
}

// ---------------- generator ----------------
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildDay(catalog, groups, config) {
  const eq = new Set(config.equipment);
  const difficulty = LEVEL_TO_DIFFICULTY[config.level];
  const maxD = DIFFICULTIES.indexOf(difficulty);
  const queues = Object.fromEntries(groups.map((g) => {
    const pool = shuffle(catalog.filter((e) => e.muscle_group === g && DIFFICULTIES.indexOf(e.difficulty) <= maxD && e.equipment.every((x) => eq.has(x))));
    const rank = (e) => (e.difficulty !== difficulty ? 2 : 0) + (e.objectives.includes(config.objective) ? 0 : 1);
    return [g, pool.map((e, i) => [rank(e), i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2])];
  }));
  const chosen = [];
  let used = 0;
  let progress = true;
  while (progress) {
    progress = false;
    for (const g of groups) {
      const q = queues[g];
      const i = q.findIndex((ex) => used + ex.est_minutes <= config.minutes);
      if (i >= 0) {
        chosen.push(q[i]);
        used += q[i].est_minutes;
        q.splice(i, 1);
        progress = true;
      }
    }
  }
  return chosen;
}

const dayGroups = (groups, t) => (groups.length <= 2 ? [groups[t % groups.length]] : [groups[t % groups.length], groups[(t + 1) % groups.length]]);

export function generatePlan(catalog, config) {
  const groups = [...config.muscle_groups];
  const days = [];
  if (config.period === "dia") {
    days.push({ offset: 0, label: "Entrenamiento de hoy", is_rest: false, muscle_groups: groups, exercises: buildDay(catalog, groups, config) });
  } else {
    const weeks = config.period === "semana" ? 1 : 4;
    for (let w = 0; w < weeks; w++) {
      let t = 0;
      for (let d = 0; d < 7; d++) {
        const offset = w * 7 + d;
        const label = weeks === 1 ? DAY_NAMES[d] : `Semana ${w + 1} · ${DAY_NAMES[d]}`;
        if (REST.has(d)) {
          days.push({ offset, label: `${label} · Descanso activo`, is_rest: true, muscle_groups: [], exercises: [] });
          continue;
        }
        const gs = dayGroups(groups, t++);
        days.push({ offset, label, is_rest: false, muscle_groups: gs, exercises: buildDay(catalog, gs, config) });
      }
    }
  }
  const total = days.reduce((a, d) => a + d.exercises.reduce((b, e) => b + e.calories_total, 0), 0);
  return { days, estimated_total_calories: total };
}

// ---------------- stats ----------------
export function streaks(dates, ref = new Date()) {
  const set = new Set(dates);
  if (!set.size) return [0, 0];
  const ordered = [...set].sort();
  let best = 1, run = 1;
  for (let i = 1; i < ordered.length; i++) {
    const gap = Math.round((parseISODate(ordered[i]) - parseISODate(ordered[i - 1])) / 86400000);
    run = gap === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  let cur = set.has(isoDate(ref)) ? ref : addDays(ref, -1);
  let current = 0;
  while (set.has(isoDate(cur))) {
    current += 1;
    cur = addDays(cur, -1);
  }
  return [current, best];
}

export function metrics(workouts) {
  const [streak, best] = streaks(workouts.map((w) => w.date));
  return { workouts: workouts.length, calories: workouts.reduce((a, w) => a + w.calories, 0), streak, best_streak: best };
}

export const metricValue = (m, metric) => (metric === "streak" ? m.best_streak : m[metric]);
