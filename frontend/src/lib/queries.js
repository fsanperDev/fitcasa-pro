import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { storage } from "./utils";

export const useCatalog = () =>
  useQuery({ queryKey: ["catalog"], queryFn: async () => (await api.get("/catalog")).data.exercises, staleTime: 5 * 60_000 });

export const usePlans = () => useQuery({ queryKey: ["plans"], queryFn: async () => (await api.get("/plans")).data.plans });

export const useWorkouts = () => useQuery({ queryKey: ["workouts"], queryFn: async () => (await api.get("/workouts")).data.workouts });

export const useStats = () => useQuery({ queryKey: ["stats"], queryFn: async () => (await api.get("/stats")).data });

// ---- active plan (kept per browser, like the original's `fitcasa-active`) ----
const ACTIVE_KEY = "fitcasa-active";
export const getActivePlanId = () => storage.get(ACTIVE_KEY);
export const setActivePlanId = (id) => (id ? storage.set(ACTIVE_KEY, id) : storage.remove(ACTIVE_KEY));

export function resolveActivePlan(plans) {
  if (!plans?.length) return null;
  const id = getActivePlanId();
  return plans.find((p) => p.id === id) || plans[0];
}

export function useSavePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ custom, ...body }) => (await api.post(custom ? "/plans/custom" : "/plans", body)).data,
    onSuccess: (plan) => {
      setActivePlanId(plan.id);
      // put the new plan in the cache right away so the next screen already sees it
      qc.setQueryData(["plans"], (old) => [plan, ...(old || []).filter((p) => p.id !== plan.id)]);
      qc.invalidateQueries({ queryKey: ["plans"] });
    },
  });
}

export function useDeletePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id) => (await api.delete(`/plans/${id}`)).data,
    onSuccess: (_, id) => {
      if (getActivePlanId() === id) setActivePlanId(null);
      qc.invalidateQueries({ queryKey: ["plans"] });
    },
  });
}

export function useCompleteWorkout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => (await api.post("/workouts", body)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workouts"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
    },
  });
}
