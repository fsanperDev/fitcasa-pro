import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Dumbbell, X } from "lucide-react";
import { GROUP } from "../lib/constants";
import { cn } from "../lib/utils";

export function Logo({ className }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
        <Dumbbell className="h-4 w-4 -rotate-45" />
      </span>
      <span className="whitespace-nowrap font-display text-lg font-extrabold uppercase tracking-wide">
        FitCasa <span className="text-accent">Pro</span>
      </span>
    </span>
  );
}

export function GroupChip({ id, className }) {
  const g = GROUP[id];
  if (!g) return null;
  return (
    <span className={cn("chip", className)} style={{ color: g.color, borderColor: `${g.color}55`, background: `${g.color}1a` }}>
      {g.label}
    </span>
  );
}

export function GroupDots({ groups }) {
  return (
    <span className="flex gap-1">
      {groups.map((g) => (
        <span key={g} title={GROUP[g]?.label} className="h-2 w-2 rounded-full" style={{ background: GROUP[g]?.color }} />
      ))}
    </span>
  );
}

export function Ring({ value, size = 128, stroke = 10, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line))" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--accent))" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, value))} style={{ transition: "stroke-dashoffset .5s" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, color, className }) {
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-accent/15", className)} style={color ? { background: `${color}22` } : undefined}>
      <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${Math.min(100, value * 100)}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

export function Modal({ open, onClose, title, icon, children, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={cn("card w-full animate-pop p-5 shadow-2xl", wide ? "max-w-2xl" : "max-w-md")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase">{icon}{title}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="rounded-full p-1.5 text-muted hover:bg-surface2 hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Eliminar", onConfirm, onClose, busy }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-muted">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn bg-red-500 text-white hover:bg-red-600" disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Icon className="h-9 w-9 text-muted" />
      <h3 className="font-display text-xl font-bold uppercase">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}

export function Spinner() {
  return <div className="mx-auto my-16 h-7 w-7 animate-spin rounded-full border-2 border-accent border-t-transparent" />;
}
