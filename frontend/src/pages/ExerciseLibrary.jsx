import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Check, ClipboardList, Flame, Loader2, Plus, Search, X } from "lucide-react";
import { GroupChip, Modal, Spinner } from "../components/ui";
import { errorMessage } from "../lib/api";
import { DIFFICULTIES, MUSCLE_GROUPS } from "../lib/constants";
import { useCatalog, useSavePlan } from "../lib/queries";
import { cn } from "../lib/utils";

function Pill({ on, onClick, children }) {
  return (
    <button onClick={onClick} className={cn("rounded-full border px-3.5 py-1.5 text-xs font-semibold transition", on ? "border-accent bg-accent/15 text-ink" : "border-line text-muted hover:text-ink")}>
      {children}
    </button>
  );
}

export default function ExerciseLibrary() {
  const { data: catalog, isLoading } = useCatalog();
  const save = useSavePlan();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("all");
  const [level, setLevel] = useState("all");
  const [picked, setPicked] = useState([]);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  const list = useMemo(() => {
    const term = q.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    return (catalog || []).filter(
      (e) =>
        (group === "all" || e.muscle_group === group) &&
        (level === "all" || e.difficulty === level) &&
        (!term || e.name.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").includes(term)),
    );
  }, [catalog, q, group, level]);

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  async function createPlan() {
    try {
      await save.mutateAsync({ custom: true, name: name.trim() || undefined, exercise_ids: picked });
      toast.success("¡Plan creado! A entrenar 💪");
      navigate("/");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="pb-20">
      <h1 className="title">Biblioteca de ejercicios</h1>
      <p className="mt-1 text-sm text-muted">Elige los ejercicios que quieras y crea tu propio plan a mano.</p>

      <div className="relative mt-6">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input className="input pl-10" placeholder="Buscar ejercicio..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar ejercicio" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Pill on={group === "all"} onClick={() => setGroup("all")}>Todos</Pill>
        {MUSCLE_GROUPS.map((g) => <Pill key={g.id} on={group === g.id} onClick={() => setGroup(g.id)}>{g.label}</Pill>)}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Pill on={level === "all"} onClick={() => setLevel("all")}>Cualquier nivel</Pill>
        {DIFFICULTIES.map((d) => <Pill key={d.id} on={level === d.id} onClick={() => setLevel(d.id)}>{d.label}</Pill>)}
      </div>

      {isLoading ? <Spinner /> : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => {
            const on = picked.includes(e.id);
            return (
              <article key={e.id} className={cn("card flex gap-3 p-3 transition", on && "border-accent/70")}>
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-surface2">
                  {e.image && <img src={e.image} alt="" onError={(ev) => (ev.currentTarget.style.visibility = "hidden")} loading="lazy" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-display font-bold">{e.name}</h3>
                  <GroupChip id={e.muscle_group} className="mt-1" />
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                    {e.sets}×{e.reps} · <Flame className="h-3 w-3 text-kcal" /><span className="text-kcal">{e.calories_total}</span>
                  </p>
                  <button onClick={() => toggle(e.id)}
                    className={cn("mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition", on ? "bg-accent text-accent-ink" : "text-ink hover:bg-surface2")}>
                    {on ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}{on ? "Añadido" : "Añadir"}
                  </button>
                </div>
              </article>
            );
          })}
          {!list.length && <p className="col-span-full py-10 text-center text-sm text-muted">No hay ejercicios con esos filtros.</p>}
        </div>
      )}

      {picked.length > 0 && (
        <div className="fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 md:bottom-6">
          <div className="card flex items-center gap-4 py-2 pl-4 pr-2 shadow-2xl">
            <span className="flex items-center gap-2 text-sm font-semibold"><ClipboardList className="h-4 w-4 text-accent" />{picked.length} ejercicios</span>
            <button className="rounded-full p-1.5 text-muted hover:text-ink" aria-label="Vaciar selección" onClick={() => setPicked([])}><X className="h-4 w-4" /></button>
            <button className="btn-accent py-2" onClick={() => setNaming(true)}>Crear plan</button>
          </div>
        </div>
      )}

      <Modal open={naming} onClose={() => setNaming(false)} title="Crear plan">
        <label className="label" htmlFor="custom-name">Nombre del plan (opcional)</label>
        <input id="custom-name" className="input mt-2" maxLength={120} placeholder="Mi plan personalizado" value={name} onChange={(e) => setName(e.target.value)} />
        <p className="mt-3 text-sm text-muted">{picked.length} ejercicios en una sesión.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setNaming(false)}>Cancelar</button>
          <button className="btn-accent" disabled={save.isPending} onClick={createPlan}>
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Crear plan
          </button>
        </div>
      </Modal>
    </div>
  );
}
