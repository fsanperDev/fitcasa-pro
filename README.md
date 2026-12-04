# FitCasa Pro — Entrenador en casa

Reconstrucción independiente y completa de la aplicación **Gym en Casa / FitCasa Pro**:
planes de entrenamiento personalizados, biblioteca de ejercicios, series con temporizador de
descanso, calendario de progreso, rachas, trofeos y panel de administración.

* **Frontend:** React 18 + Vite + Tailwind CSS + React Router + TanStack Query
* **Backend:** FastAPI (Python 3.13) + SQLAlchemy 2
* **Base de datos:** PostgreSQL (producción) · SQLite (desarrollo / tests)
* **Autenticación:** usuario + contraseña con bcrypt, sesión JWT en cookie `HttpOnly`
* **Despliegue:** Docker Compose (PostgreSQL + API + nginx) · CI con GitHub Actions

No depende de ningún servicio de Emergent. La auditoría funcional de la app original, con lo
verificado y lo deducido, está en [`docs/AUDITORIA.md`](docs/AUDITORIA.md).

---

## Funcionalidades

| Sección | Qué hace |
|---|---|
| **Acceso** | Registro e inicio de sesión con usuario y contraseña; límite de intentos de login |
| **Entrenar** | Asistente de 7 pasos (grupos, tiempo, material, objetivo, periodo, nivel, resumen) que genera un plan de 1 día, 1 semana o 4 semanas; vista del plan activo con días, % completado, kcal y series |
| **Series y descanso** | Marca cada serie; arranca un temporizador de descanso (+15 s / Saltar); el progreso se guarda en el navegador |
| **Completar** | Registra el entrenamiento (kcal de las series hechas, ejercicios completos, grupos) y desbloquea trofeos con aviso |
| **Ejercicios** | Catálogo de 71 ejercicios con buscador y filtros por grupo y nivel; crea un plan a mano con los que elijas |
| **Mis planes** | Lista, activa o elimina planes |
| **Calendario** | Totales, racha, resumen de los últimos 7 días comparado con la semana previa, mejor semana, mapa de calor mensual, grupos trabajados por día y resumen anual |
| **Logros** | 7 trofeos (bronce → platino) con progreso |
| **Tema** | Oscuro (por defecto) y claro |
| **Admin** | Usuarios (crear con rol, alternar Usuario/Admin, borrar con todos sus datos) y catálogo (añadir, editar, borrar; incluye el grupo «Full») |

### Cómo se genera un plan

Un ejercicio entra si tienes **todo** su material y su dificultad no supera tu nivel. Dentro de
cada grupo se priorizan los ejercicios de tu nivel exacto y después los de tu objetivo. Se reparten
por turnos entre los grupos del día hasta llenar los minutos elegidos. En la rutina semanal los días
4 y 7 son de descanso activo; con 3 o más grupos se rotan de dos en dos.
Detalle en `backend/app/generator.py` y en la auditoría (§4.1).

---

## Puesta en marcha rápida (Docker)

Requisitos: Docker y Docker Compose.

```bash
git clone <tu-repo> fitcasa && cd fitcasa
cp .env.example .env
# Edita .env: POSTGRES_PASSWORD, JWT_SECRET y, si quieres, ADMIN_USERNAME / ADMIN_PASSWORD
docker compose up -d --build
```

La app queda en **http://localhost:8080**. nginx sirve el frontend y redirige `/api` a la API,
así que todo funciona bajo un único dominio. Los datos se guardan en el volumen `pgdata`.

Genera un secreto JWT con:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

---

## Desarrollo local (sin Docker)

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                                    # SQLite por defecto
uvicorn app.main:app --reload --port 8000
```

Al arrancar se crean las tablas y se carga el catálogo de ejercicios. Documentación interactiva
de la API: http://localhost:8000/docs

### Frontend

```bash
cd frontend
npm install
npm run dev            # http://localhost:5173  (redirige /api a :8000)
```

### Crear un administrador

Tienes dos opciones:

* Define `ADMIN_USERNAME` y `ADMIN_PASSWORD` en el `.env` del backend: el usuario se crea, o se
  asciende a admin, al arrancar.
* Usa la línea de comandos:

```bash
cd backend
python -m app.cli create-admin miusuario     # pide la contraseña
python -m app.cli promote usuario_existente
# con Docker:  docker compose exec backend python -m app.cli promote usuario_existente
```

---

## Pruebas

```bash
# Backend: 20 tests (auth, permisos, aislamiento entre usuarios, generador, trofeos, admin)
cd backend && pytest -q
DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/fitcasa_test pytest -q   # contra PostgreSQL

# End-to-end en navegador (Playwright), con la app en marcha
pip install playwright pytest && playwright install chromium
BASE_URL=http://localhost:8080 ADMIN_USERNAME=admin ADMIN_PASSWORD=... pytest e2e -s
```

El flujo E2E recorre: registro → asistente → plan → series y descanso → vídeo → completar →
trofeo → calendario → logros → biblioteca → plan a mano → borrar plan → tema → bloqueo de admin
→ logout → contraseña incorrecta → panel de admin (usuarios y catálogo) → vista móvil.

GitHub Actions (`.github/workflows/ci.yml`) ejecuta en cada push los tests del backend sobre
SQLite y PostgreSQL, compila el frontend y construye las imágenes Docker.

---

## Estructura

```
fitcasa/
├── backend/
│   ├── app/
│   │   ├── main.py          # app FastAPI, arranque, cabeceras de seguridad
│   │   ├── config.py        # configuración por variables de entorno
│   │   ├── database.py      # motor SQLAlchemy
│   │   ├── models.py        # User, Exercise, Plan, Workout, UserTrophy
│   │   ├── schemas.py       # validación (pydantic) y serializadores
│   │   ├── security.py      # bcrypt, JWT, limitador de login
│   │   ├── generator.py     # algoritmo de generación de planes
│   │   ├── stats.py         # rachas, totales y trofeos
│   │   ├── seed.py / cli.py # datos iniciales y administración por consola
│   │   ├── data/catalog.json
│   │   └── routers/         # auth, catalog, plans, workouts, admin
│   ├── tests/
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/           # Login, Train, Wizard, Plans, ExerciseLibrary, Calendar, Trophies, Admin
│   │   ├── components/      # Layout, PlanExerciseCard, ExerciseMedia, TrophyToast, ui
│   │   ├── context/         # AuthContext, ThemeContext
│   │   └── lib/             # api, queries, constants, utils
│   ├── nginx.conf
│   └── Dockerfile
├── e2e/test_e2e.py
├── docs/AUDITORIA.md
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## API

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` · `/api/auth/logout` | Sesión (cookie) |
| GET | `/api/auth/me` | Usuario actual |
| GET | `/api/catalog` | Ejercicios |
| POST | `/api/plans/generate` | Previsualiza un plan (no guarda nada) |
| POST | `/api/plans` · `/api/plans/custom` | Guarda un plan generado o uno hecho a mano |
| GET / DELETE | `/api/plans` · `/api/plans/{id}` | Planes del usuario |
| GET / POST | `/api/workouts` | Historial y registro de entrenamientos (devuelve los trofeos nuevos) |
| GET | `/api/stats` | Totales, racha y trofeos |
| GET / POST | `/api/admin/users` | Listar / crear usuarios (admin) |
| GET | `/api/admin/overview` | Métricas globales |
| PATCH / DELETE | `/api/admin/users/{id}` | Cambiar rol / borrar usuario |
| POST / PUT / DELETE | `/api/admin/catalog[/{id}]` | Gestionar el catálogo |

## Seguridad

* Contraseñas con **bcrypt** (12 rondas); nunca se devuelven ni se registran en logs.
* Sesión **JWT firmada** en cookie `HttpOnly` + `SameSite=Lax` (`Secure` con HTTPS): el JavaScript
  no puede leerla y queda protegida frente a CSRF entre sitios.
* **Aislamiento de datos:** cada consulta filtra por el usuario de la sesión. Pedir el plan de otro
  usuario devuelve 404. Borrar un usuario elimina sus planes, entrenos y trofeos (`ON DELETE CASCADE`).
* Al guardar un plan, el servidor **reconstruye** los ejercicios desde el catálogo, así que no se
  pueden inyectar datos falsos.
* Validación estricta de entradas, límite de intentos de login y cabeceras `nosniff`,
  `X-Frame-Options` y `Referrer-Policy`.
* Rutas de administración protegidas por rol en el servidor; un admin no puede quitarse su propio rol.

**En producción:** sirve la app por HTTPS (por ejemplo con Caddy, Traefik o un nginx con
Let's Encrypt delante), pon `COOKIE_SECURE=true` y usa un `JWT_SECRET` largo y aleatorio.
El limitador de login guarda los intentos en memoria: si ejecutas varias réplicas, cámbialo por
uno compartido (por ejemplo Redis).

## Desplegar en otro servidor

* **VPS con Docker:** pasos de «Puesta en marcha rápida», con un proxy HTTPS delante del puerto 8080.
* **Servicios gestionados:** despliega `backend/` como servicio Python (comando
  `uvicorn app.main:app --host 0.0.0.0 --port $PORT`) con `DATABASE_URL` de un PostgreSQL gestionado,
  y `frontend/` como sitio estático (`npm run build` → `dist/`) con una regla que redirija `/api/*`
  al backend y otra de *fallback* a `index.html`.
  Si la API va en otro dominio, define en el build `VITE_API_URL=https://api.tudominio.com` y en el
  backend `CORS_ORIGINS=https://tudominio.com`, `COOKIE_SAMESITE=none` y `COOKIE_SECURE=true`.

## GitHub Pages (versión sin servidor)

Igual que en *fun-party*, hay una versión **100 % estática** que se publica sola en GitHub Pages. La misma
interfaz ejecuta la lógica del backend (generador de planes, rachas, trofeos, admin) **dentro del navegador**
y guarda los datos en **IndexedDB**. No hay que desplegar nada más.

1. Sube el repositorio a GitHub. Para usar Pages con una cuenta gratuita tiene que ser **público**.
2. En **Settings → Pages → Build and deployment → Source**, elige **GitHub Actions**.
3. Haz un push a `main`, o pulsa **Run workflow** en *Actions → GitHub Pages*.
4. Abre `https://<usuario>.github.io/<repositorio>/` y crea tu cuenta: **la primera cuenta creada en cada
   dispositivo es la de administrador**.

| | Con servidor (Docker) | GitHub Pages (sin servidor) |
|---|---|---|
| Datos | PostgreSQL, compartidos entre dispositivos | En este navegador (IndexedDB) |
| Cuentas | Seguras (bcrypt + cookie HttpOnly) | Solo separan perfiles en este dispositivo (PBKDF2) |
| Admin | Gestiona a todos los usuarios | Gestiona las cuentas y el catálogo de este navegador |
| Funcionalidades | Todas | Todas |

Si borras los datos del navegador, pierdes los de la versión sin servidor.

Para compilarla en local:
`cd frontend && VITE_STORAGE=local VITE_BASE=/fitcasa/ npm run build && cp dist/index.html dist/404.html`.
Prueba E2E (servida igual que Pages y sin backend): ver `e2e/test_pages_local.py`.

**Pages conectado a tu propio backend (opcional).** Si defines la variable del repositorio `VITE_API_URL`
(*Settings → Secrets and variables → Actions → Variables*), el workflow compila la versión conectada a ese
servidor. En el backend tendrás que poner `CORS_ORIGINS=https://<usuario>.github.io`, `COOKIE_SECURE=true`
y `COOKIE_SAMESITE=none`. Aviso: Safari bloquea las cookies entre dominios distintos. Para esa
combinación usa un dominio propio para las dos partes (`app.tudominio.com` con `PAGES_CUSTOM_DOMAIN=true`
y `api.tudominio.com`).

## Diferencias con la app original

Están documentadas en la auditoría (§11). Resumen:

* rutas reales en la URL;
* el vídeo se abre en YouTube, porque el reproductor de búsqueda embebido que usaba el original ya no funciona;
* fotos de ejercicio genéricas por grupo muscular (editables desde admin);
* base de datos relacional;
* panel de administración igual al original, con protecciones extra (contraseña oculta, confirmación al borrar, no puedes quitarte tu rol).
