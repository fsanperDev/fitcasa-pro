import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Check, ChevronLeft, ChevronRight, Dumbbell, Flame, Footprints, Loader2, Mountain, Shield, Sparkles, Wind, Zap } from "lucide-react";
import { api, errorMessage } from "../lib/api";
import { EQUIPMENT, EQUIPMENT_LABEL, LEVELS, LEVEL_LABEL, MUSCLE_GROUPS, OBJECTIVES, OBJECTIVE_LABEL, PERIOD, PERIODS, TIME_OPTIONS } from "../lib/constants";
import { useSavePlan } from "../lib/queries";
import { cn } from "../lib/utils";

const GROUP_ICONS = { Shield, Mountain, Footprints, Wind, Dumbbell, Zap };

const STEPS = ["Grupos musculares", "Tiempo", "Material", "Objetivo", "Periodo", "Nivel", "Resumen"];

const INITIAL = { muscle_groups: [], minutes: 30, equipment: ["peso_corporal"], objective: null, period: null, level: "intermedio" };

function Tick() {
  return (
    <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-accent text-accent-ink">
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  );
}

function Option({ on, onClick, children, className }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("option", on && "option-on", className)}>
      {on && <Tick />}
      {children}
    </button>
  );
}

export default function Wizard() {
  const navigate = useNavigate();
  const save = useSavePlan();
  const [step, setStep] = useState(0);
  const [cfg, setCfg] = useState(INITIAL);
  const [customMinutes, setCustomMinutes] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const toggle = (key, id) =>
    setCfg((c) => ({ ...c, [key]: c[key].includes(id) ? c[key].filter((x) => x !== id) : [...c[key], id] }));

  const valid = [
    cfg.muscle_groups.length > 0,
    cfg.minutes >= 5 && cfg.minutes <= 240,
    cfg.equipment.length > 0,
    !!cfg.objective,
    !!cfg.period,
    !!cfg.level,
    true,
  ][step];

  const defaultName = cfg.objective && cfg.period ? `${OBJECTIVE_LABEL[cfg.objective]} · ${PERIOD[cfg.period].label}` : "";

  async function generate() {
    setBusy(true);
    try {
      const { data } = await api.post("/plans/generate", cfg);
      await save.mutateAsync({ name: name.trim() || defaultName, config: cfg, days: data.days });
      toast.success("¡Plan creado! A entrenar 💪");
      navigate("/");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const allSelected = cfg.muscle_groups.length === MUSCLE_GROUPS.length;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="title">Crea tu plan</h1>
      <p className="label mt-1">Paso {step + 1} de {STEPS.length} · {STEPS[step]}</p>
      <div className="mt-4 h-1 overflow-hidden rounded-full bg-accent/15">
        <div className="h-full bg-accent transition-all duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>

      <div className="mt-6 min-h-[260px]">
        {step === 0 && (
          <>
            <button
              type="button"
              onClick={() => setCfg((c) => ({ ...c, muscle_groups: allSelected ? [] : MUSCLE_GROUPS.map((g) => g.id) }))}
              className={cn("mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-3.5 font-display text-sm font-bold uppercase hover:border-accent/60", allSelected && "border-accent bg-accent/10")}
            >
              <Flame className="h-4 w-4" /> Entrenamiento full · todos los grupos
            </button>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {MUSCLE_GROUPS.map((g) => {
                const Icon = GROUP_ICONS[g.icon] || Dumbbell;
                const on = cfg.muscle_groups.includes(g.id);
                return (
                  <Option key={g.id} on={on} onClick={() => toggle("muscle_groups", g.id)}
                    className={on ? "!bg-transparent" : ""}>
                    <span style={on ? { position: "absolute", inset: 0, borderRadius: 12, boxShadow: `inset 0 0 0 1.5px ${g.color}`, background: `${g.color}12` } : undefined} />
                    <Icon className="relative h-6 w-6" style={{ color: g.color }} />
                    <span className="relative font-display text-sm font-bold uppercase">{g.label}</span>
                  </Option>
                );
              })}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {TIME_OPTIONS.map((m) => (
                <Option key={m} on={cfg.minutes === m && !customMinutes} onClick={() => { setCustomMinutes(""); setCfg((c) => ({ ...c, minutes: m })); }}>
                  <span className="font-display text-4xl font-extrabold">{m}</span>
                  <span className="label">minutos</span>
                </Option>
              ))}
            </div>
            <div className="card mt-4 p-4">
              <p className="label mb-2">O introduce tu propio tiempo</p>
              <div className="flex items-center gap-3">
                <input
                  type="number" min={5} max={240} inputMode="numeric" className="input w-28" placeholder="Ej. 25" value={customMinutes}
                  onChange={(e) => {
                    setCustomMinutes(e.target.value);
                    const n = parseInt(e.target.value, 10);
                    setCfg((c) => ({ ...c, minutes: Number.isFinite(n) ? n : 0 }));
                  }}
                />
                <span className="text-sm text-muted">minutos (entre 5 y 240)</span>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {EQUIPMENT.map((e) => (
              <Option key={e.id} on={cfg.equipment.includes(e.id)} onClick={() => toggle("equipment", e.id)}>
                <span className="font-display text-sm font-bold uppercase">{e.label}</span>
              </Option>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {OBJECTIVES.map((o) => (
              <Option key={o.id} on={cfg.objective === o.id} onClick={() => setCfg((c) => ({ ...c, objective: o.id }))}>
                <span className="font-display text-sm font-bold uppercase">{o.label}</span>
              </Option>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="grid gap-3 sm:grid-cols-3">
            {PERIODS.map((p) => (
              <Option key={p.id} on={cfg.period === p.id} onClick={() => setCfg((c) => ({ ...c, period: p.id }))}>
                <span className="font-display text-base font-bold uppercase">{p.label}</span>
                <span className="text-xs text-muted">{p.hint}</span>
              </Option>
            ))}
          </div>
        )}

        {step === 5 && (
          <div className="grid gap-3 sm:grid-cols-3">
            {LEVELS.map((l) => (
              <Option key={l.id} on={cfg.level === l.id} onClick={() => setCfg((c) => ({ ...c, level: l.id }))}>
                <span className="font-display text-base font-bold uppercase">{l.label}</span>
                <span className="text-xs text-muted">{l.hint}</span>
              </Option>
            ))}
          </div>
        )}

        {step === 6 && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["Grupos", cfg.muscle_groups.map((g) => MUSCLE_GROUPS.find((x) => x.id === g).label).join(", ")],
                ["Tiempo", `${cfg.minutes} min / sesión`],
                ["Material", cfg.equipment.map((e) => EQUIPMENT_LABEL[e]).join(", ")],
                ["Objetivo", OBJECTIVE_LABEL[cfg.objective]],
                ["Periodo", PERIOD[cfg.period].label],
                ["Nivel", LEVEL_LABEL[cfg.level]],
              ].map(([k, v]) => (
                <div key={k} className="card p-4">
                  <p className="label">{k}</p>
                  <p className="mt-1 font-semibold">{v}</p>
                </div>
              ))}
            </div>
            <label className="label mt-5 block" htmlFor="plan-name">Nombre del plan (opcional)</label>
            <input id="plan-name" className="input mt-2" maxLength={120} placeholder={defaultName} value={name} onChange={(e) => setName(e.target.value)} />
          </>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button className="btn-ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
          <ChevronLeft className="h-4 w-4" /> Atrás
        </button>
        {step < STEPS.length - 1 ? (
          <button className="btn-accent" disabled={!valid} onClick={() => setStep((s) => s + 1)}>
            Siguiente <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button className="btn-accent" disabled={busy} onClick={generate}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Generar plan
          </button>
        )}
      </div>
    </div>
  );
}
