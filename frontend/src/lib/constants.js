// Vocabulary and labels observed in the original application.

export const MUSCLE_GROUPS = [
  { id: "pecho", label: "Pecho", color: "#EF4444", icon: "Shield" },
  { id: "espalda", label: "Espalda", color: "#3B82F6", icon: "Mountain" },
  { id: "piernas", label: "Piernas", color: "#A855F7", icon: "Footprints" },
  { id: "hombros", label: "Hombros", color: "#F97316", icon: "Wind" },
  { id: "brazos", label: "Brazos", color: "#EAB308", icon: "Dumbbell" },
  { id: "core", label: "Abdomen / Core", color: "#22C55E", icon: "Zap" },
];
// "Full" (cuerpo completo) only exists in the admin catalog, as in the original.
export const CATALOG_GROUPS = [...MUSCLE_GROUPS, { id: "full", label: "Full", color: "#14B8A6", icon: "Flame" }];
export const GROUP = Object.fromEntries(CATALOG_GROUPS.map((g) => [g.id, g]));

export const TIME_OPTIONS = [15, 30, 45, 60, 90];

export const EQUIPMENT = [
  { id: "peso_corporal", label: "Peso corporal" },
  { id: "mancuernas", label: "Mancuernas" },
  { id: "barra", label: "Barra" },
  { id: "banco", label: "Banco de trabajo" },
  { id: "pelota_pilates", label: "Pelota de pilates" },
  { id: "bandas_elasticas", label: "Bandas elásticas" },
  { id: "kettlebell", label: "Kettlebell (pesa rusa)" },
  { id: "trx", label: "TRX / Anillas" },
];
export const EQUIPMENT_LABEL = Object.fromEntries(EQUIPMENT.map((e) => [e.id, e.label]));

export const OBJECTIVES = [
  { id: "fuerza", label: "Fuerza" },
  { id: "definicion", label: "Definición" },
  { id: "perdida_grasa", label: "Pérdida de grasa" },
  { id: "hipertrofia", label: "Hipertrofia (volumen)" },
  { id: "resistencia", label: "Resistencia" },
  { id: "movilidad", label: "Movilidad" },
];
export const OBJECTIVE_LABEL = Object.fromEntries(OBJECTIVES.map((o) => [o.id, o.label]));

export const PERIODS = [
  { id: "dia", label: "Un día concreto", hint: "Rutina para hoy", tag: "Día concreto" },
  { id: "semana", label: "Rutina semanal", hint: "7 días con descansos", tag: "Rutina semanal" },
  { id: "mes", label: "Plan mensual", hint: "4 semanas completas", tag: "Plan mensual" },
];
export const PERIOD = Object.fromEntries(PERIODS.map((p) => [p.id, p]));

export const LEVELS = [
  { id: "principiante", label: "Principiante", hint: "Ejercicios más sencillos" },
  { id: "intermedio", label: "Intermedio", hint: "Dificultad equilibrada" },
  { id: "profesional", label: "Profesional", hint: "Ejercicios más exigentes" },
];
export const LEVEL_LABEL = Object.fromEntries(LEVELS.map((l) => [l.id, l.label]));

export const DIFFICULTIES = [
  { id: "principiante", label: "Principiante" },
  { id: "intermedio", label: "Intermedio" },
  { id: "avanzado", label: "Avanzado" },
];

export const TIERS = {
  bronce: { label: "Bronce", color: "#CD7F32" },
  plata: { label: "Plata", color: "#A8B0BD" },
  oro: { label: "Oro", color: "#F5C518" },
  platino: { label: "Platino", color: "#67E8F9" },
};
