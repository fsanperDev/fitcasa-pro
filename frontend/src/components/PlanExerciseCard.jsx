import { useEffect, useRef, useState } from "react";
import { Check, Clock, Flame, Plus, SkipForward, Timer } from "lucide-react";
import { GroupChip } from "./ui";
import { ImageSearchButton, VideoButton } from "./ExerciseMedia";
import { cn } from "../lib/utils";

function RestTimer({ seconds, onDone }) {
  const [total, setTotal] = useState(seconds);
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0) {
      try { navigator.vibrate?.(200); } catch { /* not supported */ }
      done.current();
    }
  }, [left]);

  return (
    <div className="mt-3 rounded-xl border border-accent/40 bg-accent/10 p-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-accent">
          <Timer className="h-3.5 w-3.5" /> Descanso
        </span>
        <span className="font-display text-2xl font-extrabold tabular-nums">{Math.max(0, left)}s</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-accent/20">
        <div className="h-full bg-accent transition-all duration-1000 ease-linear" style={{ width: `${(Math.max(0, left) / total) * 100}%` }} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-ghost py-1.5 text-xs normal-case" onClick={() => { setLeft((l) => l + 15); setTotal((t) => t + 15); }}>
          <Plus className="h-3.5 w-3.5" /> 15s
        </button>
        <button className="btn-accent py-1.5 text-xs normal-case" onClick={() => done.current()}>
          <SkipForward className="h-3.5 w-3.5" /> Saltar
        </button>
      </div>
    </div>
  );
}

export default function PlanExerciseCard({ exercise: ex, checks, onToggle }) {
  const [resting, setResting] = useState(false);
  const doneCount = checks.filter(Boolean).length;

  function toggle(i) {
    const marking = !checks[i];
    onToggle(i);
    if (marking && ex.rest_seconds > 0) {
      setResting(false);
      requestAnimationFrame(() => setResting(true)); // restart timer
    }
  }

  return (
    <article className={cn("card overflow-hidden transition", doneCount === ex.sets && "border-accent/60")}>
      <div className="relative h-40 bg-surface2">
        {ex.image && <img src={ex.image} alt="" onError={(ev) => (ev.currentTarget.style.visibility = "hidden")} loading="lazy" className="h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
        <GroupChip id={ex.muscle_group} className="absolute left-3 top-3 bg-black/40 backdrop-blur" />
        <div className="absolute right-3 top-3"><ImageSearchButton name={ex.name} /></div>
        <span className="chip absolute bottom-3 left-3 border-kcal/40 bg-black/50 font-mono text-kcal backdrop-blur">
          <Flame className="h-3 w-3" />{ex.calories_total} kcal
        </span>
        <div className="absolute bottom-3 right-3"><VideoButton exercise={ex} /></div>
      </div>
      <div className="p-4">
        <h3 className="font-display text-lg font-bold">{ex.name}</h3>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-surface2 px-2 py-2">
            <p className="font-display text-base font-bold">{ex.sets}×</p>
            <p className="text-[11px] text-muted">{ex.reps}</p>
          </div>
          <div className="rounded-lg bg-surface2 px-2 py-2">
            <p className="flex items-center justify-center gap-1 font-display text-base font-bold"><Clock className="h-3.5 w-3.5" />{ex.work_seconds}s</p>
            <p className="text-[11px] text-muted">ejecución</p>
          </div>
          <div className="rounded-lg bg-surface2 px-2 py-2">
            <p className="flex items-center justify-center gap-1 font-display text-base font-bold"><Timer className="h-3.5 w-3.5" />{ex.rest_seconds}s</p>
            <p className="text-[11px] text-muted">descanso</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="label">Series</span>
          <span className="font-mono text-xs font-bold text-accent">{doneCount}/{ex.sets}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {Array.from({ length: ex.sets }, (_, i) => (
            <button
              key={i} onClick={() => toggle(i)} aria-pressed={!!checks[i]} aria-label={`Serie ${i + 1}`}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition",
                checks[i] ? "border-accent bg-accent/15 text-ink" : "border-line text-muted hover:border-muted",
              )}
            >
              <span className={cn("grid h-4 w-4 place-items-center rounded-full border", checks[i] ? "border-accent bg-accent text-accent-ink" : "border-accent/70")}>
                {checks[i] && <Check className="h-2.5 w-2.5" strokeWidth={4} />}
              </span>
              {i + 1}
            </button>
          ))}
        </div>
        {resting && <RestTimer seconds={ex.rest_seconds} onDone={() => setResting(false)} />}
      </div>
    </article>
  );
}
