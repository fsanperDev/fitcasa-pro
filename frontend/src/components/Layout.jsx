import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { CalendarDays, Dumbbell, Flame, LayoutGrid, ListChecks, LogOut, Moon, Shield, Sun, Trophy } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useStats } from "../lib/queries";
import { cn } from "../lib/utils";
import { Logo } from "./ui";

const NAV = [
  { to: "/", label: "Entrenar", icon: Dumbbell, end: true },
  { to: "/ejercicios", label: "Ejercicios", icon: ListChecks },
  { to: "/planes", label: "Mis Planes", icon: LayoutGrid },
  { to: "/calendario", label: "Calendario", icon: CalendarDays },
  { to: "/logros", label: "Logros", icon: Trophy },
];

function NavItem({ item, compact }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          compact
            ? "flex flex-1 flex-col items-center gap-1 py-2 text-[10px] font-semibold"
            : "flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition xl:px-4",
          isActive ? (compact ? "text-accent" : "bg-accent text-accent-ink") : "text-muted hover:text-ink",
        )
      }
    >
      <Icon className={compact ? "h-5 w-5" : "h-4 w-4"} />
      {item.label}
    </NavLink>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { data } = useStats();
  const navigate = useNavigate();
  const streak = data?.stats?.current_streak ?? 0;
  const items = user?.role === "admin" ? [...NAV, { to: "/admin", label: "Admin", icon: Shield }] : NAV;

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <NavLink to="/" aria-label="Inicio" className="shrink-0"><Logo /></NavLink>
          <nav className="mx-auto hidden items-center gap-1 md:flex">
            {items.map((i) => <NavItem key={i.to} item={i} />)}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <span title="Racha actual" className="chip border-kcal/40 bg-kcal/10 font-mono text-kcal">
              <Flame className="h-3.5 w-3.5" />{streak}d
            </span>
            <button onClick={toggle} aria-label="Cambiar tema" className="rounded-full p-2 text-muted hover:bg-surface2 hover:text-ink">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <span className="hidden items-center gap-2 border-l border-line pl-3 sm:flex md:hidden lg:flex">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-surface2 text-xs font-bold uppercase">{user?.username?.[0]}</span>
              <span className="text-sm font-semibold">{user?.username}</span>
            </span>
            <button
              onClick={async () => { await logout(); navigate("/login"); }}
              aria-label="Cerrar sesión" title="Cerrar sesión"
              className="rounded-full p-2 text-muted hover:bg-surface2 hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>

      {/* mobile navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-bg/95 backdrop-blur md:hidden">
        {items.map((i) => <NavItem key={i.to} item={i} compact />)}
      </nav>
    </div>
  );
}
