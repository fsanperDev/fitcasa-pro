// Administration panel, matching the original (audited with an admin account on 4/12/2026):
// tabs "Usuarios" (create user with role, toggle role, delete) and "Catálogo" (add/edit/delete).
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Flame, Loader2, Pencil, Plus, Shield, Trash2, User, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ConfirmDialog, GroupChip, Modal, Spinner } from "../components/ui";
import { api, errorMessage } from "../lib/api";
import { CATALOG_GROUPS, DIFFICULTIES, EQUIPMENT, OBJECTIVES } from "../lib/constants";
import { useCatalog } from "../lib/queries";
import { cn } from "../lib/utils";

// Defaults observed in the original "Nuevo ejercicio" form
const EMPTY_EXERCISE = {
  name: "", muscle_group: "pecho", equipment: ["peso_corporal"], objectives: ["fuerza"], difficulty: "intermedio",
  sets: 4, reps: "12 reps", work_seconds: 40, rest_seconds: 60, calories_per_set: 12, image: "", youtube: "",
};

export default function Admin() {
  const [tab, setTab] = useState("users");
  const [creating, setCreating] = useState(false);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="title">Administración</h1>
        {tab === "users" && (
          <button className="btn-accent" onClick={() => setCreating(true)}><UserPlus className="h-4 w-4" /> Nuevo usuario</button>
        )}
      </div>
      <div className="mt-5 flex gap-2">
        {[["users", "Usuarios"], ["catalog", "Catálogo"]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={cn("rounded-full px-4 py-2 text-sm font-semibold transition", tab === id ? "bg-accent text-accent-ink" : "bg-surface text-muted hover:text-ink")}>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-5">{tab === "users" ? <UsersTab /> : <CatalogTab />}</div>
      {creating && <CreateUserDialog onClose={() => setCreating(false)} />}
    </div>
  );
}

/* ------------------------------ Usuarios ------------------------------ */

function UsersTab() {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const [del, setDel] = useState(null);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "users"], queryFn: async () => (await api.get("/admin/users")).data.users });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] });

  const toggleRole = useMutation({
    mutationFn: (u) => api.patch(`/admin/users/${u.id}`, { role: u.role === "admin" ? "user" : "admin" }),
    onSuccess: (res) => { toast.success(`Rol de ${res.data.user.username}: ${res.data.user.role === "admin" ? "Admin" : "Usuario"}`); refresh(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/users/${id}`),
    onSuccess: () => { toast.success("Usuario eliminado"); refresh(); setDel(null); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <Spinner />;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <th className="label px-4 py-3 font-normal">Usuario</th>
            <th className="label px-4 py-3 font-normal">Rol</th>
            <th className="label px-4 py-3 text-center font-normal">Entrenos</th>
            <th className="label px-4 py-3 text-center font-normal">Planes</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {data.map((u) => {
            const isAdmin = u.role === "admin";
            const isMe = u.id === me.id;
            return (
              <tr key={u.id} className="border-b border-line/60 last:border-0" data-testid={`admin-user-${u.username}`}>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-3">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-surface2 text-xs font-bold uppercase">{u.username[0]}</span>
                    <span className="font-semibold">{u.username}</span>
                    {isMe && <span className="text-xs text-muted">(tú)</span>}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => toggleRole.mutate(u)} disabled={isMe || toggleRole.isPending}
                    title={isMe ? "No puedes cambiar tu propio rol" : `Cambiar a ${isAdmin ? "Usuario" : "Admin"}`}
                    aria-label={`Rol de ${u.username}: ${isAdmin ? "Admin" : "Usuario"}. Cambiar`}
                    className={cn("chip transition disabled:cursor-not-allowed", isAdmin ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted hover:text-ink")}
                  >
                    {isAdmin ? <Shield className="h-3 w-3" /> : <User className="h-3 w-3" />}{isAdmin ? "Admin" : "Usuario"}
                  </button>
                </td>
                <td className="px-4 py-3 text-center font-mono">{u.workouts}</td>
                <td className="px-4 py-3 text-center font-mono">{u.plans}</td>
                <td className="px-4 py-3 text-right">
                  {!isMe && (
                    <button onClick={() => setDel(u)} aria-label={`Eliminar ${u.username}`} className="rounded-lg p-1.5 text-muted hover:text-red-400">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ConfirmDialog open={!!del} title="Eliminar usuario" busy={remove.isPending}
        message={`Se borrará «${del?.username}» junto con todos sus planes, entrenamientos y trofeos. No se puede deshacer.`}
        onClose={() => setDel(null)} onConfirm={() => remove.mutate(del.id)} />
    </div>
  );
}

function CreateUserDialog({ onClose }) {
  const qc = useQueryClient();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("user");
  const create = useMutation({
    mutationFn: () => api.post("/admin/users", { username: username.trim(), password, role }),
    onSuccess: () => { toast.success("Usuario creado"); qc.invalidateQueries({ queryKey: ["admin"] }); onClose(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Modal open onClose={onClose} title="Crear usuario">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <label className="block"><span className="text-sm font-semibold">Usuario</span>
          <input className="input mt-1.5" autoFocus required minLength={3} maxLength={30} value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="block"><span className="text-sm font-semibold">Contraseña</span>
          <input className="input mt-1.5" type="password" autoComplete="new-password" required minLength={6} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <div><span className="text-sm font-semibold">Rol</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {[["user", "Usuario"], ["admin", "Administrador"]].map(([id, label]) => (
              <button type="button" key={id} aria-pressed={role === id} onClick={() => setRole(id)}
                className={cn("rounded-xl border py-2.5 text-sm font-semibold transition", role === id ? "border-accent bg-accent/10 text-accent" : "border-line hover:border-muted")}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-end">
          <button className="btn-accent" disabled={create.isPending}>{create.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Crear</button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ Catálogo ------------------------------ */

function CatalogTab() {
  const qc = useQueryClient();
  const { data: catalog, isLoading } = useCatalog();
  const [group, setGroup] = useState("all");
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const list = useMemo(() => (catalog || []).filter((e) => group === "all" || e.muscle_group === group), [catalog, group]);
  const refresh = () => qc.invalidateQueries({ queryKey: ["catalog"] });

  const saveEx = useMutation({
    mutationFn: ({ id, ...body }) => (id ? api.put(`/admin/catalog/${id}`, body) : api.post("/admin/catalog", body)),
    onSuccess: (_, v) => { toast.success(v.id ? "Ejercicio actualizado" : "Ejercicio añadido"); refresh(); setEdit(null); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/catalog/${id}`),
    onSuccess: () => { toast.success("Ejercicio eliminado"); refresh(); setDel(null); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <Spinner />;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted"><b className="font-display text-lg text-ink">{catalog.length}</b> ejercicios en el catálogo</p>
        <button className="btn-accent" onClick={() => setEdit({ ...EMPTY_EXERCISE })}><Plus className="h-4 w-4" /> Añadir ejercicio</button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {[{ id: "all", label: "Todos" }, ...CATALOG_GROUPS].map((g) => (
          <button key={g.id} onClick={() => setGroup(g.id)}
            className={cn("rounded-full border px-3.5 py-1.5 text-xs font-semibold transition", group === g.id ? "border-accent bg-accent/15 text-ink" : "border-line text-muted hover:text-ink")}>
            {g.label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((e) => (
          <article key={e.id} className="card flex gap-3 p-3">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-surface2">
              {e.image && <img src={e.image} alt="" loading="lazy" onError={(ev) => (ev.currentTarget.style.visibility = "hidden")} className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display font-bold">{e.name}</h3>
              <GroupChip id={e.muscle_group} className="mt-1" />
              <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                {e.sets}×{e.reps} · <Flame className="h-3 w-3 text-kcal" /><span className="text-kcal">{e.calories_total} kcal</span>
              </p>
              <div className="mt-2 flex items-center gap-1">
                <button className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs font-semibold hover:bg-surface2"
                  aria-label={`Editar ${e.name}`}
                  onClick={() => setEdit({ ...EMPTY_EXERCISE, ...e, youtube: e.youtube?.includes("/results?") ? "" : e.youtube })}>
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </button>
                <button className="rounded-lg p-1.5 text-muted hover:text-red-400" aria-label={`Eliminar ${e.name}`} onClick={() => setDel(e)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </article>
        ))}
        {!list.length && <p className="col-span-full py-10 text-center text-sm text-muted">No hay ejercicios en este grupo.</p>}
      </div>

      {edit && <ExerciseForm value={edit} busy={saveEx.isPending} onClose={() => setEdit(null)} onSave={(v) => saveEx.mutate(v)} />}
      <ConfirmDialog open={!!del} title="Eliminar ejercicio" busy={remove.isPending}
        message={`¿Eliminar «${del?.name}» del catálogo? Los planes ya creados lo conservan.`}
        onClose={() => setDel(null)} onConfirm={() => remove.mutate(del.id)} />
    </div>
  );
}

function ChipGroup({ label, options, value, onToggle, multi }) {
  return (
    <fieldset>
      <legend className="label mb-1.5">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = multi ? value.includes(o.id) : value === o.id;
          const color = !multi && o.color;
          return (
            <button type="button" key={o.id} aria-pressed={on} onClick={() => onToggle(o.id)}
              className={cn("rounded-full border px-3 py-1 text-xs font-semibold transition", on && !color && "border-accent bg-accent/15 text-ink", !on && "border-line text-muted hover:text-ink")}
              style={on && color ? { borderColor: color, color, background: `${color}1f` } : undefined}>
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function ExerciseForm({ value, onSave, onClose, busy }) {
  const [f, setF] = useState(value);
  const isEdit = !!f.id;
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const toggle = (k, id) => set(k, f[k].includes(id) ? f[k].filter((x) => x !== id) : [...f[k], id]);
  const num = (k, extra) => (
    <input type="number" className="input mt-1" required value={f[k]} {...extra}
      onChange={(e) => set(k, e.target.value === "" ? "" : Number(e.target.value))} />
  );

  function submit(e) {
    e.preventDefault();
    const keys = Object.keys(EMPTY_EXERCISE);
    onSave({ id: f.id, ...Object.fromEntries(keys.map((k) => [k, typeof f[k] === "string" ? f[k].trim() : f[k]])) });
  }

  return (
    <Modal open onClose={onClose} title={isEdit ? "Editar ejercicio" : "Nuevo ejercicio"} wide>
      <form onSubmit={submit} className="max-h-[72vh] space-y-4 overflow-y-auto pr-1">
        <label className="block"><span className="label">Nombre</span>
          <input className="input mt-1" required minLength={2} maxLength={120} autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} />
        </label>
        <ChipGroup label="Grupo muscular" options={CATALOG_GROUPS} value={f.muscle_group} onToggle={(id) => set("muscle_group", id)} />
        <ChipGroup label="Material (varios)" options={EQUIPMENT} value={f.equipment} onToggle={(id) => toggle("equipment", id)} multi />
        <ChipGroup label="Objetivos (varios)" options={OBJECTIVES} value={f.objectives} onToggle={(id) => toggle("objectives", id)} multi />
        <ChipGroup label="Dificultad" options={DIFFICULTIES} value={f.difficulty} onToggle={(id) => set("difficulty", id)} />
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Series</span>{num("sets", { min: 1, max: 20 })}</label>
          <label><span className="label">Repeticiones</span>
            <input className="input mt-1" required maxLength={40} value={f.reps} onChange={(e) => set("reps", e.target.value)} />
          </label>
          <label><span className="label">Ejecución (seg)</span>{num("work_seconds", { min: 5, max: 600 })}</label>
          <label><span className="label">Descanso (seg)</span>{num("rest_seconds", { min: 0, max: 600 })}</label>
        </div>
        <label className="block"><span className="label">Calorías por serie</span>{num("calories_per_set", { min: 0, max: 500 })}</label>
        <label className="block"><span className="label">URL de la imagen</span>
          <input className="input mt-1" type="url" placeholder="https://... (opcional)" value={f.image} onChange={(e) => set("image", e.target.value)} />
        </label>
        <label className="block"><span className="label">Enlace de vídeo (YouTube)</span>
          <input className="input mt-1" type="url" placeholder="https://youtube.com/... (opcional, se genera solo)" value={f.youtube} onChange={(e) => set("youtube", e.target.value)} />
        </label>
        {(!f.equipment.length || !f.objectives.length) && <p className="text-xs text-red-400">Elige al menos un material y un objetivo.</p>}
        <div className="flex justify-end">
          <button className="btn-accent" disabled={busy || !f.equipment.length || !f.objectives.length}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {isEdit ? "Guardar cambios" : "Añadir"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
