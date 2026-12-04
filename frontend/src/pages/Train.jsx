import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Coffee, Flame, Loader2, PlusCircle } from "lucide-react";
import Wizard from "./Wizard";
import PlanExerciseCard from "../components/PlanExerciseCard";
import { showTrophyToast } from "../components/TrophyToast";
import { Bar, GroupChip, Ring, Spinner } from "../components/ui";
import { errorMessage } from "../lib/api";
import { PERIOD } from "../lib/constants";
import { resolveActivePlan, useCompleteWorkout, usePlans, useWorkouts } from "../lib/queries";
import { addDays, cn, dayChip, isoDate, parseISODate, storage } from "../lib/utils";

const checksKey = (planId, offset) => `fitcasa-checks-${planId}-${offset}`;

function useDayChecks(planId, offset) {
  const key = checksKey(planId, offset);
  const [checks, setChecks] = useState(() => storage.get(key, {}));
  useEffect(() => setChecks(storage.get(key, {})), [key]);
  const toggle = (exIndex, setIndex) =>
    setChecks((prev) => {
      const row = [...(prev[exIndex] || [])];
      row[setIndex] = !row[setIndex];
      const next = { ...prev, [exIndex]: row };
      storage.set(key, next);
      return next;
    });
  return [checks, toggle];
}

export default function Train() {
  const { data: plans, isLoading } = usePlans();
  if (isLoading) return <Spinner />;
  const plan = resolveActivePlan(plans);
  if (!plan) return <Wizard />;
  return <PlanView key={plan.id} plan={plan} />;
}

function PlanView({ plan }) {
  const start = parseISODate(plan.start_date);
  const todayIso = isoDate();
  const days = useMemo(
    () => plan.days.map((d) => ({ ...d, date: addDays(start, d.offset) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan.id],
  );
  const initial = Math.max(0, days.findIndex((d) => isoDate(d.date) === todayIso));
  const [selected, setSelected] = useState(initial);
  const day = days[selected];
  const [checks, toggle] = useDayChecks(plan.id, day.offset);
  const complete = useCompleteWorkout();
  const { data: workouts } = useWorkouts();

  const totals = useMemo(() => {
    let sets = 0, done = 0, kcal = 0, kcalDone = 0, exDone = 0;
    day.exercises.forEach((ex, i) => {
      const row = checks[i] || [];
      const n = row.slice(0, ex.sets).filter(Boolean).length;
      sets += ex.sets;
      done += n;
      kcal += ex.calories_total;
      kcalDone += n * ex.calories_per_set;
      if (n === ex.sets) exDone += 1;
    });
    return { sets, done, kcal, kcalDone, exDone, pct: sets ? done / sets : 0 };
  }, [day, checks]);

  const doneToday = workouts?.some((w) => w.plan_id === plan.id && w.date === todayIso && w.day_label === day.label);

  async function onComplete() {
    try {
      const res = await complete.mutateAsync({
        plan_id: plan.id,
        day_label: day.label,
        date: todayIso,
        calories: totals.kcalDone,
        exercises_completed: totals.exDone,
        exercises_total: day.exercises.length,
        muscle_groups: day.muscle_groups,
      });
      toast.success(`¡Entrenamiento registrado! +${totals.kcalDone} kcal`);
      res.new_trophies?.forEach((t, i) => setTimeout(() => showTrophyToast(t), 400 + i * 700));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">{plan.config?.custom ? "Plan personalizado" : PERIOD[plan.config?.period]?.label}</p>
          <h1 className="title mt-1">{plan.name}</h1>
        </div>
        <Link to="/nuevo-plan" className="btn-ghost normal-case"><PlusCircle className="h-4 w-4" /> Nuevo plan</Link>
      </div>

      {days.length > 1 && (
        <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1">
          {days.map((d, i) => (
            <button
              key={d.offset} onClick={() => setSelected(i)}
              className={cn(
                "shrink-0 rounded-xl border px-3 py-2 text-left transition",
                i === selected ? "border-accent bg-accent/10" : "border-line bg-surface hover:border-muted/60",
                isoDate(d.date) === todayIso && i !== selected && "border-accent/40",
              )}
            >
              <p className="font-mono text-[10px] text-muted">{dayChip(d.date)}</p>
              <p className="flex items-center gap-1 text-xs font-bold">
                {d.is_rest && <Coffee className="h-3 w-3 text-muted" />}{d.label.replace(/^Semana \d+ · /, "")}
              </p>
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-[260px_1fr]">
        <div className="card flex flex-col items-center gap-4 p-5">
          <Ring value={totals.pct}>
            <div>
              <p className="font-display text-4xl font-extrabold">{Math.round(totals.pct * 100)}%</p>
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted">completado</p>
            </div>
          </Ring>
          <div className="flex w-full justify-around text-center">
            <div>
              <p className="flex items-center justify-center gap-1 font-display text-xl font-bold text-kcal"><Flame className="h-4 w-4" />{totals.kcalDone}</p>
              <p className="font-mono text-[10px] uppercase text-muted">kcal / {totals.kcal}</p>
            </div>
            <div className="w-px bg-line" />
            <div>
              <p className="font-display text-xl font-bold">{totals.done}/{totals.sets}</p>
              <p className="font-mono text-[10px] uppercase text-muted">series</p>
            </div>
          </div>
          <button className="btn-accent w-full py-3" disabled={day.is_rest || complete.isPending} onClick={onComplete}>
            {complete.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Completar
          </button>
          {doneToday && <p className="-mt-2 text-xs text-accent">✓ Ya registrado hoy</p>}
        </div>

        <div className="card relative overflow-hidden p-6">
          <p className="label flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{day.label}</p>
          <h2 className="mt-2 font-display text-2xl font-extrabold uppercase">{day.is_rest ? "Descanso activo" : "A entrenar"}</h2>
          {day.is_rest ? (
            <p className="mt-3 max-w-md text-sm text-muted">Hoy toca recuperar. Mantente activo con un paseo o estiramientos suaves y vuelve mañana con energía.</p>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-2">{day.muscle_groups.map((g) => <GroupChip key={g} id={g} />)}</div>
              <Bar value={totals.pct} className="mt-6" />
              <p className="mt-2 text-sm text-muted">{Math.round(totals.pct * 100)}% completado · {day.exercises.length} ejercicios</p>
            </>
          )}
        </div>
      </div>

      {!day.is_rest && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {day.exercises.map((ex, i) => (
            <PlanExerciseCard key={`${day.offset}-${ex.id}-${i}`} exercise={ex} checks={checks[i] || []} onToggle={(s) => toggle(i, s)} />
          ))}
        </div>
      )}
    </div>
  );
}
