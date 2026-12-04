import { toast } from "sonner";
import { Trophy } from "lucide-react";
import { TIERS } from "../lib/constants";

export function showTrophyToast(trophy) {
  const tier = TIERS[trophy.tier] || TIERS.bronce;
  toast.custom(
    () => (
      <div
        className="flex w-[340px] items-center gap-3 rounded-xl border bg-surface p-3 shadow-2xl"
        style={{ borderColor: `${tier.color}88`, boxShadow: `0 0 30px -8px ${tier.color}` }}
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg" style={{ background: `${tier.color}22`, color: tier.color }}>
          <Trophy className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em]" style={{ color: tier.color }}>
            ¡Trofeo {tier.label} desbloqueado!
          </p>
          <p className="font-display text-base font-bold uppercase text-ink">{trophy.name}</p>
          <p className="truncate text-xs text-muted">{trophy.description}</p>
        </div>
      </div>
    ),
    { duration: 5000 },
  );
}
