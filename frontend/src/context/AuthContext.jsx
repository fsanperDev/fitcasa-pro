import { createContext, useCallback, useContext, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { storage } from "../lib/utils";

const AuthContext = createContext(null);

// Drop every cached query except the session itself (the provider stays subscribed to ["me"]).
const dropUserData = (qc) => qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const { data: user, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api.get("/auth/me")).data.user;
      } catch (err) {
        if (err?.response?.status === 401) return null;
        throw err;
      }
    },
    staleTime: Infinity,
    retry: false,
  });

  const signIn = useCallback(
    async (mode, username, password) => {
      const { data } = await api.post(mode === "register" ? "/auth/register" : "/auth/login", { username, password });
      dropUserData(qc);
      qc.setQueryData(["me"], data.user);
      return data.user;
    },
    [qc],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      storage.remove("fitcasa-active");
      dropUserData(qc);
      qc.setQueryData(["me"], null);
    }
  }, [qc]);

  const value = useMemo(() => ({ user: user ?? null, loading: isLoading, signIn, logout }), [user, isLoading, signIn, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
