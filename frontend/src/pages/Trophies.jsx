import { Lock, Trophy } from "lucide-react";
import { Bar, Spinner } from "../components/ui";
import { TIERS } from "../lib/constants";
import { useStats } from "../lib/queries";
import { cn, fmt } from "../lib/utils";

export default function Trophies() {
  const { data, isLoading } = useStats();
  if (isLoading) return <Spinner />;
  const trophies = data?.trophies || [];
  const unlocked = trophies.filter((t) => t.unlocked).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="title">Sala de trofeos</h1>
          <p className="mt-1 text-sm text-muted">Desbloquea logros entrenando. ¡Hazte con el Platino!</p>
        </div>
        <div className="card flex items-center gap-2 px-4 py-2">
          <Trophy className="h-4 w-4 text-kcal" />
          <span className="font-display text-2xl font-extrabold">{unlocked}</span>
          <span className="text-sm text-muted">/ {trophies.length}</span>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {trophies.map((t) => {
          const tier = TIERS[t.tier];
          return (
            <article key={t.id} className={cn("card p-5 transition", t.unlocked && "shadow-[0_0_34px_-14px_var(--glow)]")}
              style={t.unlocked ? { borderColor: `${tier.color}88`, "--glow": tier.color } : undefined}>
              <div className="flex items-start justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-xl"
                  style={t.unlocked ? { background: `${tier.color}22`, color: tier.color } : undefined}>
                  {t.unlocked ? <Trophy className="h-6 w-6" /> : <Lock className="h-5 w-5 text-muted" />}
                </span>
                <span className="chip font-mono text-[10px] uppercase" style={{ color: tier.color, borderColor: `${tier.color}55`, background: `${tier.color}14` }}>
                  {tier.label}
                </span>
              </div>
              <h2 className="mt-4 font-display text-lg font-extrabold uppercase">{t.name}</h2>
              <p className="text-sm text-muted">{t.description}</p>
              <Bar value={t.current / t.target} className="mt-4" color={t.unlocked ? tier.color : undefined} />
              <p className="mt-2 font-mono text-xs text-muted">
                {fmt(t.current)} / {fmt(t.target)}
                {t.unlocked && t.unlocked_at && <span className="float-right">{new Date(t.unlocked_at).toLocaleDateString("es-ES")}</span>}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
