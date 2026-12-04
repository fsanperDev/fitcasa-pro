import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Train from "./pages/Train";
import Wizard from "./pages/Wizard";
import Plans from "./pages/Plans";
import ExerciseLibrary from "./pages/ExerciseLibrary";
import Calendar from "./pages/Calendar";
import Trophies from "./pages/Trophies";
import Admin from "./pages/Admin";

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center">
      <Loader2 className="h-7 w-7 animate-spin text-accent" />
    </div>
  );
}

function RequireAuth({ admin = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (admin && user.role !== "admin") return <Navigate to="/" replace />;
  return <Outlet />;
}

export default function App() {
  const { user, loading } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={loading ? <Splash /> : user ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Train />} />
          <Route path="nuevo-plan" element={<Wizard />} />
          <Route path="ejercicios" element={<ExerciseLibrary />} />
          <Route path="planes" element={<Plans />} />
          <Route path="calendario" element={<Calendar />} />
          <Route path="logros" element={<Trophies />} />
          <Route element={<RequireAuth admin />}>
            <Route path="admin" element={<Admin />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
