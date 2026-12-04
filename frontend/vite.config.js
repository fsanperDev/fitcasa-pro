import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the API runs on :8000 and Vite proxies /api, so the session cookie
// stays first-party. In production nginx (or any reverse proxy) does the same.
export default defineConfig({
  // GitHub Pages serves the site under /<repo>/ : the Pages workflow sets VITE_BASE.
  base: process.env.VITE_BASE || "/",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": { target: process.env.VITE_API_PROXY || "http://localhost:8000", changeOrigin: true } },
  },
});
