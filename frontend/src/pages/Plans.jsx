import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Dumbbell, Play, PlusCircle, Trash2 } from "lucide-react";
import { ConfirmDialog, EmptyState, GroupDots, Spinner } from "../components/ui";
import { errorMessage } from "../lib/api";
import { OBJECTIVE_LABEL, PERIOD } from "../lib/constants";
import { resolveActivePlan, setActivePlanId, useDeletePlan, usePlans } from "../lib/queries";
import { cn } from "../lib/utils";

export default function Plans() {
  const { data: plans, isLoading } = usePlans();
  const del = useDeletePlan();
  const navigate = useNavigate();
  const [toDelete, setToDelete] = useState(null);
  const active = resolveActivePlan(plans);

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h1 className="title">Mis planes</h1>
        <Link to="/nuevo-plan" className="btn-accent"><PlusCircle className="h-4 w-4" /> Crear plan</Link>
      </div>

      <div className="mt-6">
        {isLoading ? <Spinner /> : !plans?.length ? (
          <EmptyState icon={Dumbbell} title="Aún no tienes planes" text="Crea tu primer plan personalizado en menos de un minuto."
            action={<Link to="/nuevo-plan" className="btn-accent mt-2">Empezar</Link>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((p) => {
              const isActive = active?.id === p.id;
              const nEx = p.days.reduce((a, d) => a + d.exercises.length, 0);
              const groups = [...new Set(p.days.flatMap((d) => d.muscle_groups))];
              return (
                <article key={p.id} className={cn("card flex flex-col p-5", isActive && "border-accent/70 shadow-[0_0_30px_-12px_rgb(var(--accent))]")}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-widest text-accent">
                      {p.config?.custom ? "Personalizado" : PERIOD[p.config?.period]?.label}
                    </span>
                    {isActive && <span className="chip border-accent bg-accent font-mono text-[10px] text-accent-ink">ACTIVO</span>}
                  </div>
                  <h2 className="mt-2 font-display text-lg font-extrabold uppercase leading-tight">{p.name}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {[p.config?.objective && OBJECTIVE_LABEL[p.config.objective], `${p.config?.minutes} min`, `${nEx} ejercicios`].filter(Boolean).join(" · ")}
                  </p>
                  <div className="mt-3"><GroupDots groups={groups} /></div>
                  <div className="mt-5 flex items-center gap-2">
                    <button className="btn-accent flex-1 normal-case" onClick={() => { setActivePlanId(p.id); navigate("/"); }}>
                      <Play className="h-4 w-4 fill-current" /> {isActive ? "Continuar" : "Activar"}
                    </button>
                    <button aria-label={`Eliminar ${p.name}`} onClick={() => setToDelete(p)}
                      className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted hover:border-red-500/60 hover:text-red-400">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!toDelete} title="Eliminar plan" busy={del.isPending}
        message={`¿Seguro que quieres eliminar «${toDelete?.name}»? Tu historial de entrenamientos se conserva.`}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          try {
            await del.mutateAsync(toDelete.id);
            toast.success("Plan eliminado");
          } catch (err) {
            toast.error(errorMessage(err));
          }
          setToDelete(null);
        }}
      />
    </div>
  );
}
