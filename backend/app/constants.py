"""Domain vocabulary, as observed in the original application."""

MUSCLE_GROUPS = ["pecho", "espalda", "piernas", "hombros", "brazos", "core"]
# "full" (cuerpo completo) exists only in the admin catalog of the original; the wizard does not offer it.
CATALOG_GROUPS = MUSCLE_GROUPS + ["full"]
EQUIPMENT = ["peso_corporal", "mancuernas", "barra", "banco", "pelota_pilates", "bandas_elasticas", "kettlebell", "trx"]
OBJECTIVES = ["fuerza", "definicion", "perdida_grasa", "hipertrofia", "resistencia", "movilidad"]
DIFFICULTIES = ["principiante", "intermedio", "avanzado"]
LEVELS = ["principiante", "intermedio", "profesional"]
PERIODS = ["dia", "semana", "mes"]

# Wizard level -> catalog difficulty
LEVEL_TO_DIFFICULTY = {"principiante": "principiante", "intermedio": "intermedio", "profesional": "avanzado", "avanzado": "avanzado"}

DAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
REST_OFFSETS_IN_WEEK = {3, 6}  # 4th and 7th day: "Descanso activo"

OBJECTIVE_LABELS = {
    "fuerza": "Fuerza",
    "definicion": "Definición",
    "perdida_grasa": "Pérdida de grasa",
    "hipertrofia": "Hipertrofia (volumen)",
    "resistencia": "Resistencia",
    "movilidad": "Movilidad",
}
PERIOD_LABELS = {"dia": "Un día concreto", "semana": "Rutina semanal", "mes": "Plan mensual"}

# Trophy definitions (ids, names, targets and tiers taken from GET /api/stats of the original)
TROPHIES = [
    {"id": "t_primer_paso", "name": "Primer Paso", "description": "Completa tu primer entrenamiento", "tier": "bronce", "metric": "workouts", "target": 1},
    {"id": "t_calentando", "name": "Calentando Motores", "description": "Quema 500 kcal en total", "tier": "bronce", "metric": "calories", "target": 500},
    {"id": "t_voluntad", "name": "Fuerza de Voluntad", "description": "Racha de 5 días entrenando", "tier": "plata", "metric": "streak", "target": 5},
    {"id": "t_constancia", "name": "Constancia", "description": "Completa 10 entrenamientos", "tier": "plata", "metric": "workouts", "target": 10},
    {"id": "t_quemador", "name": "Quemador Pro", "description": "Quema 2.500 kcal en total", "tier": "oro", "metric": "calories", "target": 2500},
    {"id": "t_imparable", "name": "Imparable", "description": "Completa 25 entrenamientos", "tier": "oro", "metric": "workouts", "target": 25},
    {"id": "t_leyenda", "name": "Leyenda del Gym en Casa", "description": "Completa 50 entrenamientos", "tier": "platino", "metric": "workouts", "target": 50},
]
