import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { LOCAL_MODE, errorMessage } from "../lib/api";
import { Logo } from "../components/ui";

const HERO = "https://images.unsplash.com/photo-1571019613914-85f342c6a11e?crop=entropy&cs=srgb&fm=jpg&q=80&w=1400";

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(mode, username.trim(), password);
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden lg:block">
        <img src={HERO} alt="" onError={(ev) => (ev.currentTarget.style.visibility = "hidden")} className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/60 to-bg/20" />
        <div className="absolute bottom-0 left-0 p-10">
          <Logo className="mb-6" />
          <h1 className="font-display text-6xl font-extrabold uppercase leading-[0.95]">
            Tu gimnasio,<br /><span className="text-accent">en casa.</span>
          </h1>
          <p className="mt-5 max-w-md text-muted">
            Planes de entrenamiento personalizados, seguimiento de progreso, trofeos y calorías. Sin salir de casa.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <h2 className="font-display text-3xl font-extrabold uppercase">{isLogin ? "Iniciar sesión" : "Crear cuenta"}</h2>
          <p className="label mt-1">{isLogin ? "Bienvenido de vuelta" : "Empieza a entrenar hoy"}</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="username" className="text-sm font-semibold">Usuario</label>
              <input id="username" className="input" autoComplete="username" placeholder="Tu nombre de usuario"
                value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} maxLength={30} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="password" className="text-sm font-semibold">Contraseña</label>
              <input id="password" type="password" className="input" placeholder="••••••••"
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={password} onChange={(e) => setPassword(e.target.value)} required minLength={isLogin ? 1 : 6} maxLength={128} />
              {!isLogin && <p className="text-xs text-muted">Mínimo 6 caracteres.</p>}
            </div>
            {error && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
            <button type="submit" className="btn-accent w-full py-3" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {isLogin ? "Entrar" : "Registrarme"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => { setMode(isLogin ? "register" : "login"); setError(""); }}
            className="mt-6 w-full text-center text-sm text-muted hover:text-ink"
          >
            {isLogin ? <>¿No tienes cuenta? <span className="text-accent">Crear una</span></> : <>¿Ya tienes cuenta? <span className="text-accent">Inicia sesión</span></>}
          </button>
          {LOCAL_MODE && (
            <p className="mt-8 rounded-xl border border-line bg-surface p-3 text-xs text-muted">
              Versión sin servidor: tu cuenta y tus datos se guardan solo en este navegador.
              La primera cuenta creada en este dispositivo es la de administrador.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
