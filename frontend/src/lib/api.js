import axios from "axios";

// Same-origin by default (/api is proxied by Vite in dev and by nginx in production).
// Set VITE_API_URL only if the API lives on another domain (then configure CORS_ORIGINS
// and COOKIE_SAMESITE=none + COOKIE_SECURE=true on the backend).
const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export const api = axios.create({ baseURL: `${BASE}/api`, withCredentials: true });

export function errorMessage(err) {
  const detail = err?.response?.data?.detail;
  if (!detail) return err?.response?.status === 429 ? "Demasiados intentos" : "Algo salió mal. Inténtalo de nuevo.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d?.msg?.replace(/^Value error, /, "") || JSON.stringify(d)).join(" · ");
  return String(detail);
}
