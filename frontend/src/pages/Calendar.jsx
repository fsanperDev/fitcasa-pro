import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Award, ChevronLeft, ChevronRight, Dumbbell, Flame, Medal, Sparkles, TrendingUp, Trophy } from "lucide-react";
import { GroupChip, Spinner } from "../components/ui";
import { GROUP, MUSCLE_GROUPS } from "../lib/constants";
import { useStats, useWorkouts } from "../lib/queries";
import { addDays, cn, fmt, isoDate, parseISODate, weekStart } from "../lib/utils";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const WD = ["L", "M", "X", "J", "V", "S", "D"];

function Delta({ value }) {
  if (value === 0) return <span className="ml-1 text-muted">= vs. sem. previa</span>;
  const up = value > 0;
  return (
    <span className={cn("ml-1 inline-flex items-center", up ? "text-accent" : "text-red-400")}>
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}{up ? "+" : ""}{value}
    </span>
  );
}

function Stat({ icon: Icon, value, label, className }) {
  return (
    <div className="card p-5">
      <Icon className={cn("h-4 w-4", className)} />
      <p className={cn("mt-3 font-display text-3xl font-extrabold", className)}>{value}</p>
      <p className="label mt-1">{label}</p>
    </div>
  );
}

function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1))];
}

export default function Calendar() {
  const { data: workouts, isLoading } = useWorkouts();
  const { data: statsData } = useStats();
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [year, setYear] = useState(now.getFullYear());

  const byDate = useMemo(() => {
    const map = {};
    (workouts || []).forEach((w) => {
      const e = (map[w.date] ||= { kcal: 0, groups: new Set(), count: 0 });
      e.kcal += w.calories;
      e.count += 1;
      w.muscle_groups.forEach((g) => e.groups.add(g));
    });
    return map;
  }, [workouts]);

  const week = useMemo(() => {
    const sum = (from, to) => {
      let days = 0, kcal = 0;
      const groups = new Set();
      for (let i = from; i <= to; i++) {
        const e = byDate[isoDate(addDays(now, -i))];
        if (e) { days += 1; kcal += e.kcal; e.groups.forEach((g) => groups.add(g)); }
      }
      return { days, kcal, groups };
    };
    const cur = sum(0, 6), prev = sum(7, 13);
    return { ...cur, dDays: cur.days - prev.days, dKcal: cur.kcal - prev.kcal };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byDate]);

  const best = useMemo(() => {
    const weeks = {};
    Object.entries(byDate).forEach(([d, e]) => {
      const k = isoDate(weekStart(parseISODate(d)));
      const w = (weeks[k] ||= { kcal: 0, days: 0 });
      w.kcal += e.kcal;
      w.days += 1;
    });
    const top = Object.entries(weeks).sort((a, b) => b[1].kcal - a[1].kcal || b[1].days - a[1].days)[0];
    return top ? { start: parseISODate(top[0]), ...top[1] } : null;
  }, [byDate]);

  const grid = monthGrid(cursor.y, cursor.m);
  const monthEntries = grid.filter(Boolean).map((d) => byDate[isoDate(d)]).filter(Boolean);
  const monthKcal = monthEntries.reduce((a, e) => a + e.kcal, 0);
  const maxKcal = Math.max(1, ...monthEntries.map((e) => e.kcal));
  const level = (kcal) => (kcal <= 0 ? 0 : Math.min(4, Math.ceil((kcal / maxKcal) * 4)));
  const HEAT = ["", "bg-accent/25", "bg-accent/50", "bg-accent/75", "bg-accent text-accent-ink"];

  const annual = useMemo(() => {
    const ws = (workouts || []).filter((w) => w.date.startsWith(`${year}-`));
    const dist = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g.id, 0]));
    ws.forEach((w) => w.muscle_groups.forEach((g) => { if (g in dist) dist[g] += 1; }));
    const trophies = (statsData?.trophies || []).filter((t) => t.unlocked && t.unlocked_at?.startsWith(`${year}`)).length;
    return {
      count: ws.length,
      kcal: ws.reduce((a, w) => a + w.calories, 0),
      exercises: ws.reduce((a, w) => a + w.exercises_completed, 0),
      months: new Set(ws.map((w) => w.date.slice(0, 7))).size,
      trophies,
      dist,
      max: Math.max(1, ...Object.values(dist)),
    };
  }, [workouts, year, statsData]);

  const moveMonth = (n) => setCursor(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const stats = statsData?.stats;

  if (isLoading) return <Spinner />;

  return (
    <div className="space-y-5">
      <h1 className="title">Calendario</h1>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat icon={Dumbbell} value={stats?.total_workouts ?? 0} label="Entrenos totales" />
        <Stat icon={Flame} value={fmt(stats?.total_calories ?? 0)} label="Kcal totales" className="text-kcal" />
        <Stat icon={TrendingUp} value={`${stats?.current_streak ?? 0} días`} label="Racha actual" className="text-accent" />
      </div>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase"><Sparkles className="h-4 w-4 text-accent" />Resumen de la semana · últimos 7 días</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          <div>
            <p className="font-display text-3xl font-extrabold text-accent">{week.days}<span className="text-base text-muted">/7</span></p>
            <p className="label">Días entrenados <Delta value={week.dDays} /></p>
          </div>
          <div>
            <p className="font-display text-3xl font-extrabold text-kcal">{fmt(week.kcal)}</p>
            <p className="label">Kcal quemadas <Delta value={week.dKcal} /></p>
          </div>
          <div>
            <div className="flex min-h-[36px] flex-wrap items-center gap-1.5">
              {week.groups.size ? [...week.groups].map((g) => <GroupChip key={g} id={g} />) : <span className="text-sm text-muted">Sin entrenamientos aún esta semana</span>}
            </div>
            <p className="label mt-1">Músculos trabajados</p>
          </div>
        </div>
      </section>

      {best && (
        <section className="card flex items-center gap-4 border-kcal/40 p-5">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-kcal/15 text-kcal"><Medal className="h-6 w-6" /></span>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-kcal">Récord personal · tu mejor semana</p>
            <p className="font-display text-2xl font-extrabold">{fmt(best.kcal)} KCAL</p>
            <p className="text-sm text-muted">{best.days} días entrenados · semana del {best.start.toLocaleDateString("es-ES")}</p>
          </div>
        </section>
      )}

      <div className="flex items-center justify-between">
        <button className="rounded-full border border-line p-2 hover:bg-surface2" aria-label="Mes anterior" onClick={() => moveMonth(-1)}><ChevronLeft className="h-4 w-4" /></button>
        <h2 className="font-display text-xl font-extrabold uppercase">{MONTHS[cursor.m]} {cursor.y}</h2>
        <button className="rounded-full border border-line p-2 hover:bg-surface2" aria-label="Mes siguiente" onClick={() => moveMonth(1)}><ChevronRight className="h-4 w-4" /></button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold uppercase">Días entrenados</h3>
            <span className="flex items-center gap-1 font-mono text-xs text-kcal"><Flame className="h-3 w-3" />{fmt(monthKcal)} kcal</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WD.map((d) => <span key={d} className="font-mono text-[10px] text-muted">{d}</span>)}
            {grid.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const e = byDate[isoDate(d)];
              const isToday = isoDate(d) === isoDate(now);
              return (
                <div key={i} title={e ? `${e.kcal} kcal · ${e.count} entreno(s)` : undefined}
                  className={cn("grid aspect-square place-items-center rounded-lg bg-surface2 text-sm font-semibold", e && HEAT[level(e.kcal)], isToday && !e && "ring-1 ring-accent/60")}>
                  {d.getDate()}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted">
            Menos {HEAT.slice(1).map((c, i) => <span key={i} className={cn("h-3 w-3 rounded", c)} />)} Más
          </div>
        </section>

        <section className="card p-4">
          <h3 className="mb-3 font-display text-sm font-bold uppercase">Grupos musculares trabajados</h3>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WD.map((d) => <span key={d} className="font-mono text-[10px] text-muted">{d}</span>)}
            {grid.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const e = byDate[isoDate(d)];
              return (
                <div key={i} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg bg-surface2 text-sm font-semibold">
                  {d.getDate()}
                  {e && (
                    <span className="flex gap-0.5">
                      {[...e.groups].map((g) => <span key={g} className="h-1.5 w-1.5 rounded-full" style={{ background: GROUP[g]?.color }} />)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
            {MUSCLE_GROUPS.map((g) => (
              <span key={g.id} className="flex items-center gap-1 text-[11px] text-muted"><span className="h-2 w-2 rounded-full" style={{ background: g.color }} />{g.label}</span>
            ))}
          </div>
        </section>
      </div>

      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase"><Award className="h-4 w-4 text-accent" />Resumen anual</h2>
          <div className="flex items-center gap-2">
            <button className="rounded-full border border-line p-1.5 hover:bg-surface2" aria-label="Año anterior" onClick={() => setYear((y) => y - 1)}><ChevronLeft className="h-3.5 w-3.5" /></button>
            <span className="font-display text-lg font-extrabold">{year}</span>
            <button className="rounded-full border border-line p-1.5 hover:bg-surface2" aria-label="Año siguiente" onClick={() => setYear((y) => y + 1)}><ChevronRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            [annual.count, "Entrenos", ""],
            [fmt(annual.kcal), "Kcal quemadas", "text-kcal"],
            [annual.exercises, "Ejercicios hechos", ""],
            [`${annual.months}/12`, "Meses activos", "text-accent"],
          ].map(([v, l, c]) => (
            <div key={l} className="rounded-xl bg-surface2 p-4">
              <p className={cn("font-display text-2xl font-extrabold", c)}>{v}</p>
              <p className="label">{l}</p>
            </div>
          ))}
        </div>
        <p className="label mt-5 flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5 text-kcal" />Hitos: {annual.trophies} trofeos desbloqueados</p>
        <p className="label mt-4">Distribución por músculo</p>
        <div className="mt-2 space-y-1.5">
          {MUSCLE_GROUPS.map((g) => (
            <div key={g.id} className="grid grid-cols-[110px_1fr_24px] items-center gap-3 text-xs">
              <span style={{ color: g.color }}>{g.label}</span>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface2">
                <div className="h-full rounded-full transition-all" style={{ width: `${(annual.dist[g.id] / annual.max) * 100}%`, background: g.color }} />
              </div>
              <span className="text-right font-mono text-muted">{annual.dist[g.id]}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
