# Auditoría funcional — FitCasa Pro (Gym en Casa)

Fecha: 4 de diciembre de 2026
Origen analizado: `https://gym-en-casa-1.preview.emergentagent.com` (preview de Emergent)
Método: navegación real con una cuenta de usuario (rol `user`), observación de pantallas,
llamadas de red y respuestas JSON de la API propia. **No se ha copiado código fuente, ni
credenciales, ni sesiones, ni claves.** El rediseño de este repositorio está escrito desde cero.

Leyenda: ✅ verificado en la app original · 🔶 deducido de datos reales (API) · ⚪ no verificable
(se ha reconstruido con un comportamiento razonable y se indica en el código).

---

## 1. Arquitectura observada

| Capa | Observación | Estado |
|---|---|---|
| Frontend | SPA React servida por Vite (modo desarrollo), React Query, componentes estilo shadcn/ui, Tailwind | ✅ |
| Backend | API REST bajo `/api`, respuestas JSON envueltas (`{user}`, `{plans}`, `{workouts}`…) | ✅ |
| Lenguaje backend | Python (el redondeo de `est_minutes` es "half-to-even", típico de `round()` de Python) | 🔶 |
| BD | Documentos con ids tipo `ex_001` / hex de 24 caracteres (estilo MongoDB ObjectId) | 🔶 |
| Sesión | Cookie (`withCredentials`), `/api/auth/me` → 401 sin sesión | ✅ |
| Navegación | Sin rutas en la URL: siempre `/`, las secciones cambian por estado interno | ✅ |

## 2. Autenticación

* Pantalla única `/login` con conmutador **Iniciar sesión ↔ Crear cuenta** ✅
* Campos: **Usuario** y **Contraseña** (no hay email) ✅
* Panel izquierdo con imagen de gimnasio, logo «FITCASA PRO», titular «TU GIMNASIO, EN CASA.» ✅
* Usuario devuelto por `/api/auth/me`: `{ id, username, role, created_at }` ✅
* Roles: `user` (verificado) y `admin` (existe módulo Admin en el frontend) 🔶
* Endpoints de login/registro/logout: no capturados (se hicieron fuera de mi observación) ⚪

## 3. Cabecera / layout privado ✅

Logo · Entrenar · Ejercicios · Mis Planes · Calendario · Logros · indicador de racha
(`🔥 0d`) · conmutador de tema claro/oscuro (persistido en `localStorage: fitcasa-theme`) ·
avatar con inicial + nombre · botón salir. Tema oscuro con acento lima; tema claro con acento verde.

## 4. Asistente «Crea tu plan» (7 pasos) ✅

1. **Grupos musculares** (multi): Pecho, Espalda, Piernas, Hombros, Brazos, Abdomen/Core + botón «Entrenamiento full · todos los grupos». Cada grupo tiene color propio (rojo, azul, morado, naranja, amarillo, verde).
2. **Tiempo**: 15/30/45/60/90 min (30 por defecto) o valor libre entre 5 y 240.
3. **Material** (multi): Peso corporal (por defecto), Mancuernas, Barra, Banco de trabajo, Pelota de pilates, Bandas elásticas, Kettlebell, TRX/Anillas.
4. **Objetivo** (único, sin valor por defecto): Fuerza, Definición, Pérdida de grasa, Hipertrofia, Resistencia, Movilidad.
5. **Periodo**: Un día concreto · Rutina semanal (7 días con descansos) · Plan mensual (4 semanas).
6. **Nivel**: Principiante · Intermedio (por defecto) · Profesional.
7. **Resumen** + «Nombre del plan (opcional)» (placeholder `Objetivo · Periodo`) → **Generar plan**.

Al generar: `POST /api/plans/generate` (no persiste) y después `POST /api/plans` (guarda). Toast «¡Plan creado! A entrenar 💪».

### 4.1 Algoritmo de generación 🔶 (deducido probando `/api/plans/generate`)

* Un ejercicio es elegible solo si **todo** su material está entre el seleccionado y su dificultad no supera el nivel (Principiante → solo principiante; Intermedio → principiante e intermedio; Profesional → todos).
* Orden de candidatos en cada grupo: primero los del **nivel exacto** (principiante/intermedio/avanzado), después los que cumplen el **objetivo**, el resto barajado.
* Los ejercicios se reparten **por turnos entre los grupos del día** y se añaden mientras la suma de `est_minutes` quepa en los minutos elegidos.
* `dia`: 1 día («Entrenamiento de hoy») con todos los grupos.
* `semana`: 7 días; los días 4 y 7 son «· Descanso activo». Con 1–2 grupos, un grupo por día alternando; con 3 o más, ventana rotativa de 2 grupos (A+B, B+C, C+A…).
* `mes`: 28 días = 4 semanas con el mismo patrón, etiquetas «Semana N · Lunes».
* Etiquetas de día: Lunes…Domingo como secuencia (no coinciden con el día real de la semana); la fecha real se calcula como `start_date + offset`.
* Respuesta de generate: `{ days[], estimated_total_calories }`; cada día `{ offset, label, is_rest, muscle_groups, exercises[] }`.
* Plan guardado: `{ id, user_id, name, config{muscle_groups, minutes, equipment, objective, period, level}, days, start_date, created_at }`.

## 5. Vista del plan activo (Entrenar) ✅

* Título del plan, tipo (RUTINA SEMANAL…), botón «Nuevo plan».
* Pestañas de días con fecha real (`VIE 4/12`) y etiqueta; los de descanso marcados.
* Tarjeta de progreso: anillo % completado, `kcal / total del día`, `series hechas / totales`, botón **COMPLETAR**.
* Tarjeta del día: «A ENTRENAR», chips de grupos, barra de progreso, «N% completado · N ejercicios».
* Tarjeta por ejercicio: imagen, chip del grupo, kcal, nombre, `sets×`, reps, segundos de ejecución y de descanso, botones de **series** (1…N).
* Marcar una serie suma `calories_per_set` y lanza un **temporizador de descanso** con `+15s` y `Saltar`.
* Las series marcadas se guardan en `localStorage` (`fitcasa-checks-{planId}-{offset}`) y el plan activo en `fitcasa-active` (sin llamada a la API).
* ▶ abre un modal con un embed de YouTube en modo búsqueda (`/embed?listType=search`). **Ese modo está retirado por YouTube y en la app original muestra «Este vídeo no está disponible»**; hay un enlace «¿No se reproduce? Ábrelo en YouTube».
* Icono de imagen → abre Google Imágenes con «{nombre} ejercicio gym».
* **COMPLETAR** → `POST /api/workouts`; la racha y los trofeos se recalculan y se muestra un toast de trofeo («¡Trofeo bronce desbloqueado! · Primer Paso»).
* Entreno guardado: `{ user_id, plan_id, plan_name, day_label, date, calories, exercises_completed, exercises_total, muscle_groups, completed_at }`. `calories` = kcal de las series marcadas; `exercises_completed` = ejercicios con todas sus series marcadas.

## 6. Mis Planes ✅

Estado vacío («Aún no tienes planes», botón Empezar). Tarjeta: tipo, badge ACTIVO, nombre, `objetivo · minutos · nº ejercicios totales`, puntos de color por grupo, «Continuar» y papelera (borrado: no ejecutado).

## 7. Biblioteca de ejercicios ✅

`GET /api/catalog` → `{exercises[]}` (71 en la BD original; dos añadidos por un admin con id hexadecimal).
Buscador, filtros por grupo y por nivel, tarjetas con imagen, grupo, `sets×reps`, kcal y botón **Añadir/Añadido**;
barra flotante «N ejercicios · CREAR PLAN» para crear un plan a mano (el guardado final no se ejecutó ⚪).

Campos del ejercicio: `id, name, muscle_group, equipment[], objectives[], difficulty, sets, reps, work_seconds,
rest_seconds, calories_per_set, calories_total, image, youtube, est_minutes`.
Fórmulas verificadas sobre los 71 registros: `calories_total = sets × calories_per_set`;
`est_minutes = round(sets × (work + rest) / 60) + 1`.

## 8. Calendario ✅

Entrenos totales · kcal totales · racha actual; **Resumen de la semana** (últimos 7 días: días entrenados /7, kcal,
comparación con la semana previa, músculos trabajados); **Récord personal · tu mejor semana** (semanas de lunes a domingo, por kcal);
navegación por meses con dos calendarios: **días entrenados** (mapa de calor menos→más) y **grupos musculares trabajados** (puntos de color);
**Resumen anual** con selector de año: entrenos, kcal, ejercicios hechos, meses activos /12, trofeos desbloqueados y distribución por músculo.

## 9. Logros / Sala de trofeos ✅

`GET /api/stats` → `{ stats{current_streak,total_calories,total_workouts,unlocked_count}, trophies[] }`.

| id | Nombre | Condición | Nivel |
|---|---|---|---|
| t_primer_paso | Primer Paso | 1 entrenamiento | bronce |
| t_calentando | Calentando Motores | 500 kcal | bronce |
| t_voluntad | Fuerza de Voluntad | racha de 5 días | plata |
| t_constancia | Constancia | 10 entrenamientos | plata |
| t_quemador | Quemador Pro | 2.500 kcal | oro |
| t_imparable | Imparable | 25 entrenamientos | oro |
| t_leyenda | Leyenda del Gym en Casa | 50 entrenamientos | platino |

## 10. Administración ✅ (auditado con cuenta admin «audi»)

Entrada «Admin» en la barra (solo rol `admin`). Título «ADMINISTRACIÓN», pestañas **Usuarios** / **Catálogo**.

**Usuarios** — `GET /api/admin/users` → `{users: [{id, username, role, created_at, workouts, plans}]}`.
Tabla: Usuario (avatar con inicial) · Rol (insignia «Admin»/«Usuario» que es un **botón para alternar el rol**) · Entrenos · Planes · papelera.
Botón **Nuevo usuario** → diálogo «Crear usuario»: Usuario, Contraseña (en el original el campo es de texto visible) y Rol (Usuario / Administrador) → «Crear».

**Catálogo** — usa `GET /api/catalog`. «N ejercicios en el catálogo», botón **Añadir ejercicio**, filtros Todos · Pecho · Espalda · Piernas · Hombros · Brazos · Abdomen/Core · **Full**
(grupo «cuerpo completo» que solo existe en admin; vacío: «No hay ejercicios en este grupo.»). Tarjetas con imagen, nombre, grupo, `sets×reps · kcal`, **Editar** y papelera.
Formulario «Nuevo ejercicio» / «Editar ejercicio»: Nombre · Grupo muscular (uno, incluye Full) · Material (varios) · Objetivos (varios) · Dificultad · Series · Repeticiones · Ejecución (seg) · Descanso (seg) · Calorías por serie · URL de la imagen («https://... (opcional)») · Enlace de vídeo (YouTube) («opcional, se genera solo») → «Añadir» / «Guardar cambios».
Valores por defecto: Pecho, Peso corporal, Fuerza, Intermedio, 4, «12 reps», 40, 60, 12.

No verificado (no se ejecutaron acciones que modifican datos): las rutas exactas de crear/alternar/borrar y si borrar pide confirmación. La primera vez que se abrió, el panel quedó en blanco unos segundos; al recargar funcionó.

## 11. Diferencias deliberadas en la reconstrucción

* Rutas reales en la URL (`/plan`, `/ejercicios`…) para poder enlazar y usar el botón atrás.
* Vídeo: en lugar del embed de búsqueda retirado, el modal ofrece abrir la búsqueda en YouTube.
* Imágenes de ejercicios: las originales no se han extraído; se usan fotos de Unsplash por grupo muscular (editables desde admin).
* Base de datos relacional (PostgreSQL/SQLite) en lugar del almacén documental original.
* Admin: la contraseña del diálogo «Crear usuario» se oculta mientras se escribe, no puedes cambiar tu propio rol ni borrarte, y los borrados piden confirmación.
* Los ejercicios del grupo «Full» aparecen en la biblioteca y en los planes hechos a mano, pero el generador automático no los usa (en el original no había ninguno para comprobarlo).

## 12. Datos de prueba creados durante la auditoría (con permiso)

En la cuenta `usu` de la app original: 1 plan «Hipertrofia (volumen) · Rutina semanal» y 1 entrenamiento (13 kcal) el 4/12/2026, que desbloqueó «Primer Paso».
