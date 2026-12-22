# Expense Manager v2 — Plan de migración

> Documento de contexto y decisiones de arquitectura para la v2.
> Última actualización: 21/12/2026.

## 1. Contexto

Expense Manager es mi proyecto personal más ambicioso. La v1 es una app frontend en **HTML, CSS y JavaScript vanilla**, con persistencia en **localStorage**.

El objetivo de la v2 es convertirla en una **app full stack real** para mostrar en mi portfolio. Se mantiene la idea y la organización por responsabilidades de la v1, pero con un stack moderno, base de datos relacional, autenticación y deploy público gratuito.

Restricción clave: **todo el hosting tiene que ser gratuito y permanente** (por eso no Railway, ni Render Postgres, que vence a los 30 días).

## 2. Estado actual (v1)

### Estructura

El código de la v1 ya no está en la rama `v2`. Se conserva en el tag `v1-vanilla` (por ejemplo: `git show v1-vanilla:logic/expensesService.js`).

```
data/
  categories.js       # array fijo: food, transport, services, entertainment, others
  expenses.js         # lee "expenses" de localStorage
  knownExpenses.js    # diccionario nombre → { category }, en localStorage
logic/
  expensesService.js  # toda la lógica de negocio y cálculos
ui/
  calendar.js, charts.js, monthYearPicker.js, render.js, renderSummary.js
utils/
  dates.js
main.js               # estado global, navegación entre secciones, refreshUI()
index.html, style.css
```

### Modelo de datos (localStorage)

- `expenses`: array de `{ id (UUID), type, amount, date: "YYYY-MM-DD", category }` (`type` es el nombre del gasto).
- `knownExpenses`: objeto `{ [type]: { category } }`. Cuando se carga un gasto con un nombre conocido, se le asigna la categoría automáticamente; si no, va a `others`.

### Funcionalidades

- **Home:** calendario mensual, selección de día activo, lista de gastos del día, formulario dinámico para agregar y eliminar gastos.
- **Estadísticas:** totales diarios y mensuales, resumen por categoría con porcentajes, categoría dominante, gasto más alto del mes, promedio diario y gráficos de barras.
- **Resúmenes:** semanal, mensual y anual, comparación entre meses e historial del mes seleccionado.

### Funciones de `expensesService.js` a portar

| Función v1                                                | Qué hace                                                         |
| --------------------------------------------------------- | ---------------------------------------------------------------- |
| `addExpense` / `removeExpense`                            | CRUD, con autocategorización vía `knownExpenses`                 |
| `getExpensesPerDate`, `getTotalPerDate`, `getTotalByDate` | gastos y total de un día (las dos últimas están duplicadas)      |
| `getExpensesPerMonth`, `getTotalPerMonth`                 | gastos y total del mes                                           |
| `getCategorySummary`, `getTopCategory`                    | totales por categoría y categoría dominante                      |
| `getHighestExpense`, `getDailyAverage`                    | gasto más alto del mes y promedio diario                         |
| `getWeeklySummary`, `getHighestWeek`                      | agrupa el mes en semanas y detecta la semana más alta            |
| `getMonthlyHistory`                                       | gastos del mes agrupados por fecha                               |
| `getComparisonData`                                       | compara totales por categoría entre dos meses                    |
| `getYearlySummary`                                        | totales mensuales, mes más alto y más bajo, categorías, promedio |

### Bugs conocidos de la v1 (no repetir en la v2)

1. **Bug de zona horaria:** `getExpensesPerMonth` usa `new Date("YYYY-MM-DD")`, que JS interpreta como UTC. En Buenos Aires (UTC-3), un gasto del día 1 aparece en el mes anterior. `getWeeklySummary` parte el string y no tiene el problema, así que hay inconsistencia entre funciones.
2. `getTotalPerDate` y `getTotalByDate` duplican la misma lógica.
3. Quedó un `console.log(history)` de debug en `main.js`.

**Regla para la v2:** las fechas de gasto se manejan **siempre como string `YYYY-MM-DD`** (tipo `DATE` en Postgres). Nunca se convierten a `Date` de JS para filtrar ni agrupar.

## 3. Stack definido para la v2

### Frontend (`apps/web`)

| Herramienta                    | Uso                                                                      |
| ------------------------------ | ------------------------------------------------------------------------ |
| React + TypeScript             | framework de UI                                                          |
| Vite                           | bundler y servidor de desarrollo                                         |
| Tailwind CSS                   | estilos                                                                  |
| React Router                   | navegación (home / estadísticas / resúmenes / auth)                      |
| TanStack Query                 | estado del servidor: fetching, cache, invalidación después de mutaciones |
| react-hook-form + Zod          | formularios con validación (esquemas compartidos con el back)            |
| Vitest + React Testing Library | tests                                                                    |
| Better Auth client             | `signIn`, `signOut`, `useSession`                                        |

### Backend (`apps/api`)

| Herramienta                                  | Uso                                                                                           |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Node.js + Express + TypeScript               | API REST                                                                                      |
| Drizzle ORM (versión estable 0.45.x)         | acceso a datos y definición del schema en TS                                                  |
| drizzle-kit                                  | genera migraciones en archivos `.sql` (`generate` + `migrate`; `push` solo para experimentar) |
| Zod                                          | validación de bodies y query params                                                           |
| Better Auth + `@better-auth/drizzle-adapter` | autenticación con sesiones en la base                                                         |

### Base de datos

- **PostgreSQL en Neon**, plan gratis: 1 GB por proyecto y escala a cero tras 5 minutos sin uso, pero se reactiva en milisegundos y nunca queda pausada.
- **Branches de Neon:** `production` (producción; Neon lo llama así, no `main`) y `dev` (desarrollo local). Las migraciones se prueban primero en `dev`.
- **Variables de entorno** (en `apps/api/.env`): `DATABASE_URL` (con pooling, host con `-pooler`) para la app y `DATABASE_URL_UNPOOLED` (directa) para `drizzle-kit`. Son los mismos nombres que usa la integración de Neon con Vercel.
- **Drivers:** `drizzle-orm/neon-http` para casi todas las consultas (incluido `db.batch`). Si hace falta una transacción interactiva, se usa un `Pool` TCP de `pg` (`drizzle-orm/node-postgres`). Ver sección 10, "Drivers de Neon".

### Deploy

- **Vercel**, con dos proyectos apuntando al mismo repo (Root Directory `apps/web` y `apps/api`).
- **Rewrite en el front:** `/api/*` → API, para que front y back compartan dominio y la cookie de sesión funcione sin pelear con `SameSite=None` ni con CORS con credenciales.
- **Producción:** front en `https://expense-manager-web-rosy.vercel.app` y API en `https://expense-manager-api-jade.vercel.app`. Ver sección 10, "Deploy en Vercel".

### Por qué este stack (resumen de decisiones)

- **Postgres y no Firebase:** los datos son relacionales y casi todo son agregaciones (totales por mes, por categoría, comparaciones). En SQL es un `GROUP BY`; en Firestore habría que calcular en el cliente.
- **Neon y no Supabase:** Supabase pausa los proyectos gratis después de 7 días con poca actividad. Neon no se pausa. Además quiero una API propia para mostrar backend.
- **Drizzle y no Prisma:** es SQL tipado, genera migraciones `.sql` legibles, funciona nativo con el driver serverless de Neon y tiene bundle chico.
- **Better Auth y no JWT propio:** el JWT con bcrypt ya lo hice en JettyWallet. Better Auth suma sesiones revocables en la base, seguridad incluida (rate limiting, CSRF, cookies seguras) y plugins como OAuth y verificación de email.
- **Monorepo:** permite compartir esquemas Zod y tipos entre front y back, y que cada feature sea un solo PR. También deja un solo link para mostrar.

## 4. Estructura del monorepo

Se trabaja **en el mismo repositorio**, para conservar el historial que muestra la evolución de v1 a v2.

```
expense-manager/
├── apps/
│   ├── web/                 # React + Vite + Tailwind
│   │   └── src/
│   │       ├── components/  # ex ui/
│   │       ├── pages/       # home, statistics, summaries, auth
│   │       ├── hooks/       # hooks de TanStack Query (useExpenses, useMonthlyStats…)
│   │       ├── api/         # cliente HTTP (ex data/)
│   │       └── lib/         # authClient, queryClient, utils
│   └── api/                 # Express
│       └── src/
│           ├── db/          # schema Drizzle, conexión, seed
│           ├── auth/        # configuración de Better Auth
│           ├── routes/
│           ├── services/    # lógica de negocio (ex logic/)
│           └── middleware/  # requireAuth, validate(zodSchema), errorHandler
├── packages/
│   └── shared/              # esquemas Zod, tipos inferidos (z.infer), utils de fechas
├── drizzle/                 # migraciones .sql generadas
├── docs/
│   └── plan-v2.md           # este documento
├── package.json             # npm workspaces
├── tsconfig.base.json
└── CLAUDE.md
```

Reglas:

- `packages/shared` **no depende** de Drizzle, Express ni React. Solo Zod y utilidades puras.
- Los esquemas Zod de `shared` se escriben a mano. `drizzle-zod` se puede usar dentro de `apps/api`, pero no en `shared`.
- Las utilidades de fechas viven en `shared` y trabajan con strings `YYYY-MM-DD`.
- Herramienta de workspaces: npm workspaces. Turborepo o Nx no hacen falta por ahora.

## 5. Modelo de datos

Las tablas de auth (`user`, `session`, `account`, `verification`) **las genera el CLI de Better Auth** y se migran con drizzle-kit como cualquier otra tabla.

```sql
categories (
  id          uuid PK,
  user_id     text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  name        text NOT NULL,
  color       text,
  is_fallback boolean NOT NULL DEFAULT false,   -- categoría comodín ("Otros")
  created_at  timestamptz DEFAULT now(),
  UNIQUE INDEX (user_id, lower(name)),           -- nombres únicos sin distinguir mayúsculas
  UNIQUE INDEX (user_id) WHERE is_fallback       -- como máximo una comodín por usuario
)

expenses (
  id           uuid PK,
  user_id      text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  description  text NOT NULL,          -- ex "type" en la v1
  amount       numeric(12,2) NOT NULL CHECK (amount > 0),
  date         date NOT NULL,
  category_id  uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
)
-- índices: expenses (user_id, date) y expenses (category_id)

category_rules (                       -- ex knownExpenses
  user_id          text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  normalized_name  text NOT NULL,      -- lowercase + trim
  category_id      uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, normalized_name)
)
```

Reglas del modelo:

- `amount` es `numeric(12,2)`, **nunca float**. Llega a JS como string.
- `date` es `DATE`. Hay que configurar el driver para que devuelva `DATE` como string y no como `Date` de JS.
- Toda consulta de datos del usuario filtra por `user_id` de la sesión. **Nunca** se toma el `user_id` del body.
- Los tipos de `user.id` deben coincidir con lo que genere Better Auth (por defecto `text`).

### Decisiones pendientes del modelo

- [x] **Categorías por defecto:** **una copia por usuario al registrarse** (`user_id NOT NULL`). Ver sección 10.
- [x] **Índices:** `expenses (user_id, date)` y `expenses (category_id)`. Ver sección 10.
- [x] **Seed:** no hay categorías globales que sembrar (son por usuario). El usuario demo pasa a la Etapa 6.
- [x] **Moneda:** sin columna `currency` por ahora; todo en ARS.
- [x] **Montos:** `numeric(12,2)`, no centavos.
- [x] **Borrar una categoría con gastos:** ver sección 10.
- [x] **Tipo de UUID:** `uuidv7()` (Postgres 18). Ver sección 10.

## 6. Autenticación (Better Auth)

- **Modelo:** sesiones guardadas en la base, **no JWT**. La cookie httpOnly lleva un token opaco y en cada request se valida la sesión en la base. Se puede activar `cookieCache` (por ejemplo 5 minutos) para evitar la consulta en cada request.
- **Contraseñas:** scrypt por defecto (configurable).
- **Montaje en Express:** el handler de Better Auth va en `/api/auth/*` y **se monta antes de `express.json()`**.
- **Middleware `requireAuth`:** llama a `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`, responde 401 si no hay sesión y, si hay, pone `req.user` y `req.session`.
- **Front:** `authClient` con `signIn.email`, `signUp.email`, `signOut` y `useSession`. Rutas protegidas con un wrapper en React Router. Ojo: hay que chequear `session?.user`, no solo `session`.
- **Etapa 1:** email + contraseña.
- **Etapa posterior:** login con Google (plugin) y usuario demo con acceso en un clic.

## 7. API (borrador de endpoints)

Todo bajo `/api`, protegido con `requireAuth` salvo auth.

```
GET    /api/expenses?date=YYYY-MM-DD          # gastos de un día
GET    /api/expenses?month=YYYY-MM            # gastos de un mes
POST   /api/expenses                          # crea; si no viene categoría, aplica category_rules
PATCH  /api/expenses/:id
DELETE /api/expenses/:id

GET    /api/categories
POST   /api/categories
PATCH  /api/categories/:id
DELETE /api/categories/:id?moveTo=<id>       # sin moveTo y con gastos → 409 CATEGORY_HAS_EXPENSES

GET    /api/stats/monthly?month=YYYY-MM       # total, por categoría + %, top categoría, gasto más alto, promedio diario
GET    /api/stats/weekly?month=YYYY-MM        # semanas del mes + semana más alta
GET    /api/stats/yearly?year=YYYY            # resumen anual
GET    /api/stats/compare?a=YYYY-MM&b=YYYY-MM # comparación por categoría
```

- Las estadísticas se resuelven **en SQL** (`date_trunc`, `GROUP BY`, `SUM`, `AVG`) con el helper `sql` de Drizzle y resultados tipados. No se trae todo para calcular en JS.
- Validación de params y bodies con los esquemas Zod de `shared`, mediante un middleware `validate`.
- Errores con un formato uniforme (`{ error: { code, message } }`) desde un `errorHandler` central.

## 8. Roadmap de migración

### Etapa 0 — Preparación

- [x] `git tag v1-vanilla` y push del tag.
- [x] Crear la rama `v2`.
- [x] Armar el monorepo con npm workspaces, `tsconfig.base.json`, ESLint y Prettier.
- [x] Scaffold de `apps/web` (Vite + React + TS + Tailwind), `apps/api` (Express + TS) y `packages/shared`.

### Etapa 1 — Base de datos

- [x] Proyecto en Neon con branches `production` y `dev`. Variables de entorno (`.env` fuera del repo; `.env.example` commiteado).
- [x] Borrar el código de la v1 de la rama `v2` (queda en el tag `v1-vanilla`).
- [x] Conexión con Drizzle y configuración de `drizzle.config.ts`.
- [x] Resolver las decisiones pendientes del modelo (sección 5).
- [x] Schema de las tablas de Better Auth (generado con su CLI). El handler y el middleware siguen en la Etapa 2.
- [x] Schema de dominio + primera migración, aplicada en el branch `dev`.

### Etapa 2 — Auth

- [x] Configurar Better Auth con el adapter de Drizzle (las tablas se generaron en la Etapa 1), con transacciones (primero con `neon-serverless`; desde el deploy, con `node-postgres`).
- [x] Crear las categorías por defecto del usuario al registrarse (hook + `ensureDefaultCategories`), y `GET /api/categories` con reparación.
- [x] Montar el handler en Express y crear el middleware `requireAuth`, más un `errorHandler` con el formato uniforme de errores.
- [x] Pantallas de registro y login en el front, rutas protegidas y logout.

### Etapa 3 — Categorías y CRUD de gastos

**Categorías (PR `feat/categories`, antes que los gastos):**

- [x] Migración `0001`: nombres únicos sin distinguir mayúsculas y categoría comodín (`is_fallback`).
- [x] API de categorías: crear, renombrar y borrar (con `moveTo`), con errores traducidos desde las restricciones de la base.
- [x] Pantalla de gestión de categorías en el front (con TanStack Query).

**Gastos (PR `feat/expenses`):**

- [x] Esquemas Zod en `shared` (`expenseCreateSchema`, `expenseUpdateSchema`, etc.).
- [x] Endpoints de gastos con autocategorización por `category_rules` y `GET /api/category-rules`.
- [x] Home en React: calendario, selector de mes y año, lista del día, formulario.
- [x] Hooks de TanStack Query con invalidación después de crear, editar o borrar.

### Etapa 4 — Estadísticas y resúmenes

- [x] Portar las funciones de `expensesService.js` a consultas SQL (ver tabla de la sección 2).
- [x] Páginas de estadísticas y resúmenes, con Recharts (cargada aparte con `React.lazy`).

### Etapa 5 — Calidad y deploy

- [x] Tests con Vitest: utils de `shared` (en tres zonas horarias), la API con Supertest contra el branch `test` de Neon y componentes clave con React Testing Library + MSW.
- [x] CI con GitHub Actions: formato, lint, typecheck, build y tests en cada push y PR.
- [x] Deploy en Vercel (2 proyectos + rewrite `/api/*`). El `Pool` de las transacciones pasa a `pg` con `attachDatabasePool` (ver sección 10, "Drivers de Neon" y "Deploy en Vercel").
- [x] Configurar `BETTER_AUTH_URL` y `BETTER_AUTH_SECRET` de producción.
- [x] Migraciones aplicadas en el branch `production` de Neon.
- [x] Revisar qué rama toma Vercel como producción: `main`.
- [x] Diseño mobile (PR `feat/mobile`): barra de navegación fija abajo en el celular, márgenes responsivos y gráficos con más ancho útil (eje Y más angosto, menos padding).
- [x] Separación entre columnas en las tablas de números (PR `fix/table-spacing`): en el celular, un monto largo quedaba pegado a la columna vecina.
- [x] Dona por categoría (PR `fix/donut-grouping`): las 5 categorías más grandes tienen su porción aunque las haya creado el usuario, con la paleta validada completa (8 colores).
- [x] README de la v2 que explique la arquitectura, las decisiones y cómo correrla, y que mencione la v1 (tag `v1-vanilla`). Licencia MIT.
- [x] Merge de `v2` a `main` y volver a poner `main` como rama por defecto en GitHub. Desde ahí, Vercel despliega producción solo en cada merge.
- [x] Tag `v2.0.0` y release de GitHub con las notas de la v2.
- [x] Proteger `main` en GitHub con un ruleset: sin borrarla ni force push, cambios solo por PR (0 aprobaciones, porque GitHub no deja aprobar un PR propio) y con el job `check` del CI obligatorio.
- [x] Borrar la rama `v2` (la historia queda en `main` y la v1 en su tag).
- [x] Leyenda de la comparación en el orden de los meses (PR `fix/compare-legend`), el primer PR que pasó por la protección de `main`.
- [x] Capturas en el README (cuenta demo con datos de ejemplo, escritorio y celular) y el CI sin la rama `v2`.

### Etapa 6 — Mejoras (roadmap original de la v1 y nuevas)

- [ ] Login con Google.
- [x] Usuario demo con acceso en un clic (PR `feat/demo-user`): una cuenta por visitante, con datos de ejemplo alrededor del "hoy" del cliente, que se borra a las 24 h sin procesos programados. Ver sección 10, "Usuario demo".
- [x] **Gastos recurrentes previstos** (por ejemplo, "pádel, $15.000, todos los viernes" o "alquiler, el 10 de cada mes"). Una regla de repetición (descripción, monto estimado, categoría, frecuencia semanal o mensual, fecha de inicio) genera **previstos**, que aparecen recién cuando llega su fecha, nunca antes. El usuario los confirma con un clic (pudiendo corregir el monto) o los descarta, y solo al confirmarlos pasan a ser gastos reales y cuentan en las estadísticas. Ver sección 10, "Gastos recurrentes".
  - [x] PR `feat/recurring-api`: migración, esquemas en `shared`, CRUD de reglas, previstos pendientes, confirmar y descartar.
  - [x] PR `feat/recurring-ui`: página "Recurrentes" y bloque "Pendientes de confirmar" en la home.
- [ ] **Promedio de gasto variable** (sin los recurrentes), una vez que existan los recurrentes: muestra el gasto de un día normal sin que el alquiler o los servicios inflen el promedio.
- [ ] Tendencias de gasto y detección de gastos chicos frecuentes.
- [ ] Colores dinámicos por categoría.
- [ ] Filtros personalizados, exportar datos, metas de gasto y alertas.

### Etapa 7 — Internacionalización (i18n)

- [ ] Elegir la librería (candidatas: react-i18next, FormatJS / react-intl, Lingui).
- [ ] Extraer los textos de la interfaz (incluidos los mensajes de validación de `shared` y las traducciones de errores) a archivos de traducción.
- [ ] Español como idioma base e inglés como segundo idioma, con selector de idioma.
- [ ] Formatos de fecha y moneda según el idioma (`Intl`).
- [ ] Definir qué pasa con los nombres de las categorías por defecto, que hoy se guardan en la base en español.

### Después de la Etapa 7

- [ ] Preferencia del usuario para el día de inicio de la semana (lunes o domingo). Cambia a la vez el calendario y el resumen semanal. Ver sección 10, "La semana empieza el lunes".

## 9. Temas todavía abiertos

- Manejo de moneda.
- Librería de i18n (Etapa 7).
- **Identidad visual** (después de la Etapa 7 o durante ella): logo, frase, colores insignia y un rediseño de la interfaz, más profesional y propio. El diseño actual es provisional. El logo definitivo también va a la pantalla de consentimiento de Google (Google Cloud), que hasta entonces se publica sin logo: cada cambio de logo repite la verificación de marca.

## 10. Decisiones tomadas

### Categorías por defecto: copia por usuario

Al registrarse, cada usuario recibe sus propias categorías por defecto (food, transport, services, entertainment, others). `categories.user_id` es `NOT NULL`.

- Cada usuario puede editar o borrar sus categorías sin afectar a otros.
- Todas las consultas usan el mismo filtro (`WHERE user_id = $me`), sin el caso especial `OR user_id IS NULL`.
- `UNIQUE (user_id, name)` funciona sin trucos. Con filas compartidas (`user_id NULL`) no alcanzaría, porque en Postgres dos `NULL` no se consideran iguales dentro de una restricción UNIQUE: se podrían duplicar las categorías por defecto, o un usuario podría crear "food" además de la compartida.
- Costo: unas pocas filas por usuario. Se insertan al crear el usuario, idealmente en la misma transacción.

### Drivers de Neon

- `drizzle-orm/neon-http` para las consultas de la app: cada consulta es un request HTTP, ideal para serverless.
- `neon-http` no soporta **transacciones interactivas** (`BEGIN`, consultas con lógica en el medio, `COMMIT`), porque no mantiene una conexión abierta. Solo ofrece `db.batch([...])`, que es atómico pero no interactivo.
- Las transacciones interactivas (registro de Better Auth, borrar una categoría moviendo sus gastos, cambiar la categoría de un gasto) usan `txDb`: un `Pool` TCP de `pg` con `drizzle-orm/node-postgres`.
- **Por qué `pg` y no el `Pool` por WebSocket de `neon-serverless`** (lo que se usó hasta el deploy): Vercel corre la API con **Fluid compute**, donde una instancia atiende varios requests a la vez y conserva el estado del módulo entre invocaciones. Para ese modelo, Neon recomienda un pool TCP estándar, y Vercel ofrece `attachDatabasePool` (`@vercel/functions`), que cierra los clientes ociosos antes de suspender la instancia para que no queden conexiones colgadas. Su documentación nombra `pg`; el `Pool` de Neon no figura, y probarlo era un riesgo innecesario. Fuera de Vercel, `attachDatabasePool` no hace nada.
- `db` sigue en `neon-http`: `db.batch` (estadísticas y creación de gastos) existe solo en ese driver.
- El pool escucha el evento `error`: si se corta una conexión ociosa (por ejemplo, cuando Neon escala a cero), `pg` lo emite en el pool y, sin un listener, Node terminaría el proceso.
- Las URLs usan `sslmode=verify-full`, que es lo que `pg` aplica hoy con `require` (verifica el certificado y el host). Escribirlo explícito evita que `pg` 9 baje la seguridad cuando `require` pase a la semántica de libpq (cifra sin verificar el certificado).

### Deploy en Vercel

- **Dos proyectos** sobre el mismo repo: `expense-manager-api` (Root Directory `apps/api`, preset Express) y `expense-manager-web` (`apps/web`, preset Vite). Los dos con "Include files outside the root directory" (el build necesita `packages/shared`) y Node 22, igual que el CI (`engines` en cada `package.json`; Vercel usa Node 26 por defecto).
- **Rama de producción: `main`.** Cada merge a `main` despliega producción solo, y las demás ramas generan previews. Antes del merge de `v2` a `main` (versión `v2.0.0`), la producción se desplegaba a mano desde la rama de trabajo, con `target: production` explícito.
- **Ojo:** un deploy creado por la API de Vercel sin `target` salió como producción aunque el proyecto rastrea `main`. Los deploys de Git y los creados desde el panel sí respetan la rama de producción.
- **Variables por entorno**, cargadas a mano en el panel (nunca pasan por el chat ni por el repo):
  - **Preview** de la API: `DATABASE_URL` del branch `dev` de Neon, un `BETTER_AUTH_SECRET` propio y `BETTER_AUTH_URL` provisoria.
  - **Production** de la API: `DATABASE_URL` del branch `production`, otro `BETTER_AUTH_SECRET` y `BETTER_AUTH_URL` = dominio del front (`https://expense-manager-web-rosy.vercel.app`).
  - El front no necesita variables: llama a `/api` con rutas relativas.
  - Los previews nunca tocan datos reales, y un secreto filtrado de Preview no sirve para firmar sesiones de producción.
- **`apps/web/vercel.json`:** rewrite de `/api/:path*` al dominio de producción de la API, el header `x-vercel-enable-rewrite-caching: 0` (desde 2026 Vercel puede cachear las respuestas de un rewrite externo; las de la API son de cada usuario) y el fallback de la SPA a `/index.html` para el ruteo del cliente. La regla de `/api` va primero: Vercel aplica la primera que coincide.
- **Previews del front:** sirven para ver la interfaz, pero no para iniciar sesión. El rewrite apunta a la API de producción (los previews de la API están protegidos con el login de Vercel), y Better Auth rechaza un origen que no es su `BETTER_AUTH_URL`. Alternativas descartadas: un rewrite por entorno o saltear la protección de los previews, más complejidad sin beneficio real para este proyecto.
- **Validación de variables al arrancar:** en el primer deploy de producción, `BETTER_AUTH_URL` tenía un valor inválido. `env.ts` frenó la app al iniciar con `{ BETTER_AUTH_URL: ['Invalid URL'] }` en el log (solo el nombre, nunca el valor), en vez de fallar más tarde con un error confuso.
- **Sin `X-Powered-By`:** la API no anuncia que usa Express.
- **Migraciones de producción:** se aplican a mano con `npm run db:migrate`, pasando la URL directa del branch `production` solo a esa ejecución (`read -rs`, sin tocar `.env` y sin que quede en el historial). `process.loadEnvFile` no pisa una variable que ya existe en la terminal.

### Diseño mobile

- **Navegación:** en el celular, una barra fija abajo con los 4 links (ícono y texto), al alcance del pulgar: el estándar de las apps móviles. El encabezado se queda con el nombre y "Cerrar sesión". Desde tablet (`md`), la navegación vuelve al encabezado. Hay un solo `<nav>` visible a la vez.
- **Bordes blancos al deslizar:** el encabezado no entraba en 375 px y la home se ensanchaba por la fila de un gasto (una grilla de una columna se estira al ancho mínimo de su contenido; con `grid-cols-1`, que es `minmax(0, 1fr)`, nunca supera el ancho disponible). El fondo pasó del `div` principal a `<html>`, así el rebote de iOS tampoco muestra blanco. Los desbordes se corrigieron donde se originaban, sin tapar nada con `overflow-x: hidden`.
- **Gráficos con más ancho útil:** en el celular el eje Y pasa de 72 a 40 px y muestra `150 k` en lugar de `$150 k` (el tooltip y la tabla mantienen el monto exacto con el signo pesos), con márgenes y padding más chicos. El área de "Gastos por día" pasó de ~207 a ~307 px.
- **Detección del ancho en JavaScript** (`useMediaQuery` con `useSyncExternalStore`): Recharts recibe tamaños como props y no puede usar las clases responsivas de Tailwind. El resto del diseño responsivo es CSS.
- **Detalles:** las tarjetas de estadísticas no cortan un monto con "…" (lo pasan de línea), en el celular la fila de un gasto pone el monto arriba de los botones, `viewport-fit=cover` y `env(safe-area-inset-bottom)` dejan la barra por encima del indicador de inicio del iPhone, y el contenido tiene espacio abajo para que la barra no lo tape.
- **Verificación:** Chrome headless con 375 × 812 y pantalla táctil, contra la app local y el branch `dev`. Un script recorre cada pantalla, compara el ancho del documento con el de la pantalla, lista los elementos que se pasan y saca capturas. También se revisó que en escritorio no cambiara nada.

### ESM nativo de Node en la API y en `shared`

- **El problema:** Vercel transpila cada `.ts` de la API a `.js` por separado, sin empaquetar, y Node resuelve los `import` en runtime. En ESM, Node no completa extensiones (`./env`) ni entra a carpetas (`./auth` → `./auth/index.js`). En local no se veía porque `tsx`, Vite y Vitest resuelven esas rutas solos. El primer deploy de preview falló con `ERR_UNSUPPORTED_DIR_IMPORT`.
- **Decisión:** `module` y `moduleResolution` en `NodeNext` para `apps/api` y `packages/shared`, con extensiones `.js` explícitas en los imports relativos (`./auth/index.js`). TypeScript las exige, así que un import mal escrito falla en el typecheck y en el CI, no en producción. El front sigue con `Bundler`, porque lo empaqueta Vite.
- **`shared` se compila** a `dist/` con `tsc` (`tsconfig.build.json`): Node no importa `.ts` desde un paquete. El build de la API (`npm run build`) lo compila antes del deploy.
- **`exports` condicionales en `shared`:** `source` y `types` apuntan a `src/index.ts`, y `default` a `dist/index.js`. Vite, Vitest y `tsx` (`--conditions=source`) usan la condición `source` y leen el código fuente, así que en desarrollo y en los tests no hace falta compilar nada ni hay riesgo de probar un build viejo. Node en producción no conoce `source` y usa `dist/`.
- **Alternativa descartada:** empaquetar la API con esbuild en un solo archivo. No requería tocar los imports, pero sumaba una herramienta de build, y la detección de Express de Vercel no documenta cómo apuntarla a un archivo generado.
- **Entrypoint:** Vercel busca la app de Express en `src/app`, `src/index` y `src/server`, en ese orden, y el archivo elegido tiene que exportarla por defecto. Por eso el módulo que arma la app se llama `createApp.ts` (exporta la función, sin default) y el entrypoint es `src/index.ts`, que exporta la app y solo escucha un puerto fuera de Vercel. Además, Vercel solo acepta un entrypoint cuyo texto contenga un import de `"express"` (lo busca con una expresión regular en el código de `@vercel/express`), así que `src/index.ts` importa el tipo `Express` para tipar la app que exporta.
- **Verificación local de lo mismo que corre en Vercel:** transpilar la API con `tsc` y correrla con `node` (sin `tsx`).

### Promedios: sobre días calendario

La v1 calculaba el promedio diario como `total / días con gastos`. Ese número sube cuanto menos días se gasta (gastar $30.000 en un solo día da "$30.000 por día") y no permite comparar meses. En la v2:

- **Promedio diario = total / días del período.** En un mes pasado, los días del mes. En el mes en curso, los días transcurridos hasta hoy inclusive (el "hoy" lo manda el cliente).
- Mismo criterio para el promedio mensual del resumen anual: total / meses del período (transcurridos, si es el año en curso).
- Opcional: mostrar además el "promedio por día con gastos", con ese nombre explícito.
- Los montos se redondean solo al mostrarlos. La base y la API trabajan con valores exactos.

### Fechas: fecha de calendario, no instante

Una fecha de gasto es una fecha de calendario, como un cumpleaños: no tiene hora ni zona horaria.

1. En la base es `DATE`, y en Drizzle `date(..., { mode: "string" })`. Viaja como `"YYYY-MM-DD"` de punta a punta.
2. Validación con Zod sin `Date`: regex más un chequeo de que el día exista (rechaza `2026-02-30`).
3. Las utilidades de `shared` trabajan sobre strings: `todayLocal()`, `monthRange("YYYY-MM")`, `daysInMonth`, `addDays`. Los strings `YYYY-MM-DD` se comparan directo porque su orden alfabético es el cronológico.
4. En SQL se filtra por rangos: `date >= '2026-03-01' AND date < '2026-04-01'`.
5. **El "hoy" lo decide el cliente.** Los servidores de Vercel corren en UTC: a las 22 hs en Buenos Aires ya es el día siguiente. La API nunca calcula "hoy" por su cuenta.
6. `created_at` y `updated_at` sí son instantes (`timestamptz`) y se muestran con `Intl.DateTimeFormat`.
7. Los tests de fechas corren con varias zonas horarias (`TZ=America/Argentina/Buenos_Aires`, `UTC`, `Pacific/Kiritimati`).

### Flujo de ramas

```
main ──●──────────────────────────────────────────●  (merge final)
       │ tag v1-vanilla                          ↑
       └─ v2 ──●─────●─────●─────●──────────────┘
               ↑     ↑     ↑     ↑
        feat/monorepo  feat/db  feat/auth  feat/expenses...
```

**Hasta el MVP (Etapas 0 a 5):** cada feature sale de `v2` en una rama `feat/*` y vuelve a `v2` con un PR. Al terminar, `v2` se mergea a `main`.

- **Por qué una rama larga:** la v2 es una reescritura completa y durante meses no fue usable, mientras que `main` tenía la v1 funcionando. Una rama de integración larga solo se justifica en un caso así (una reescritura o una migración que no puede entrar de a poco).
- **Por qué cerrarla en el MVP:** desde que la v2 funciona y está en producción, mantenerla aparte solo tiene costos: cada cambio necesita un deploy de producción a mano, `main` muestra en GitHub una app que ya no es la real y, cuanto más se separan las ramas, más riesgoso es el merge final. Las etapas del roadmap son planificación del producto, no ramas de Git: lo que decide si algo entra en `main` es si funciona y se puede desplegar, no si el roadmap está completo.

**Después del merge (GitHub Flow):**

- `main` está siempre estable y es lo que está en producción.
- Cada cambio sale de `main` en una rama corta (`feat/*`, `fix/*`, `refactor/*`, `docs/*`) y vuelve con un PR. Las ramas duran días, no meses.
- El CI tiene que pasar para mergear, y cada merge despliega producción solo.
- **`main` protegida en GitHub:** sin push directo y con el CI obligatorio, para que nadie (tampoco yo por un descuido) pueda romper producción salteando el proceso.
- **Features grandes** (por ejemplo, los gastos recurrentes): no vuelven a una rama larga. Se parten en PRs que se pueden mergear solos (primero la migración y la API, después la pantalla: una API que todavía no usa ninguna pantalla no rompe nada). Si una parte visible tuviera que entrar sin terminar, se oculta con un _feature flag_.

**Versiones (semantic versioning, con tags y releases de GitHub):**

- `v1-vanilla`: la v1 (tag existente).
- `v2.0.0`: el merge de `v2` a `main` (versión mayor nueva: otra arquitectura).
- Versión menor (`v2.1.0`) cuando entra una feature, y parche (`v2.1.1`) para un fix.
- Cada release lleva notas con lo que cambió.

### Montos, moneda e índices

- **Montos en `numeric(12,2)`:** las sumas en SQL son exactas y los valores se leen tal cual en la base. Llegan a JS como string, lo que evita los floats por diseño.
- **Sin columna `currency`** por ahora: todo es ARS. Si hace falta, es una migración simple (`ADD COLUMN currency text NOT NULL DEFAULT 'ARS'`).
- **Índices:**
  - `expenses (user_id, date)`: casi todas las consultas filtran por usuario y rango de fechas.
  - `expenses (category_id)`: Postgres no indexa solas las claves foráneas, y sin este índice cada borrado o chequeo de una categoría recorre toda la tabla.
  - `(user_id, category_id)` no hace falta: las estadísticas primero filtran por fecha y después agrupan por categoría.

### Borrar una categoría con gastos

- **Base:** `expenses.category_id` es `ON DELETE RESTRICT`: la base nunca deja gastos huérfanos.
- **API:** `DELETE /api/categories/:id` sobre una categoría con gastos responde `409` con código `CATEGORY_HAS_EXPENSES` y la cantidad de gastos. La API no cuenta antes de borrar: intenta el `DELETE` y, si la base lo rechaza (`23001`), cuenta para el mensaje. Así no hay una ventana entre "contar" y "borrar" en la que se cuele un gasto nuevo.
- **Front:** un modal pide elegir la categoría destino, o crear una nueva en ese momento, y llama a `DELETE /api/categories/:id?moveTo=<id>`.
- **Servicio:** en una transacción (`txDb`) mueve los gastos y las reglas de `category_rules` a la categoría destino y después borra la original.
- `category_rules.category_id` es `ON DELETE CASCADE`: una regla es solo una sugerencia de autocategorización, y no tiene sentido que impida borrar una categoría que ya no tiene gastos.

### Categoría comodín (`is_fallback`)

- Cada usuario tiene una categoría comodín ("Otros" al registrarse) que **no se puede borrar** (`409 CATEGORY_PROTECTED`) pero **sí renombrar**.
- Resuelve dos problemas a la vez: el usuario nunca se queda sin categorías (no hace falta un `LAST_CATEGORY`) y siempre hay un destino para los gastos sin categoría ni regla.
- Se identifica con la columna `is_fallback`, no por el nombre: buscar `WHERE name = 'Otros'` se rompería al renombrarla o al traducir la interfaz (Etapa 7). Un índice único parcial `(user_id) WHERE is_fallback` garantiza que haya como máximo una por usuario.
- La migración `0001` incluye un `UPDATE` escrito a mano que marca el "Otros" de los usuarios existentes: `drizzle-kit` solo compara estructuras, y una migración tiene que dejar también los datos coherentes.

### Nombres de categorías sin distinguir mayúsculas

"Comida", "comida" y "COMIDA" son la misma categoría: índice único sobre `(user_id, lower(name))`. El nombre se guarda tal como lo escribió el usuario (con `trim`). Una categoría puede renombrarse cambiando solo las mayúsculas, porque no choca consigo misma.

### Autocategorización

- **Bug de la v1 (no repetir):** al confirmar un gasto nuevo, se ejecutaba `addExpense` (que buscaba la regla, todavía inexistente, y asignaba `others`) antes de `addKnownExpense`. El primer gasto de cada nombre nuevo quedaba en "others" aunque se eligiera otra categoría.
- **La última elección explícita gana:** cada vez que el usuario elige una categoría para una descripción (al crear un gasto o al cambiarle la categoría al editarlo), se hace un upsert de la regla. En la v1 la regla se guardaba solo la primera vez y no se podía corregir.
- **Formulario:** el selector de categoría está siempre visible. Mientras se escribe la descripción, el front busca una regla y preselecciona esa categoría; si no hay, preselecciona la comodín. Las reglas salen de `GET /api/category-rules` (son pocas), se cachean con TanStack Query y se buscan en el navegador, sin un request por tecla.
- **API:** si `POST /api/expenses` llega sin categoría, aplica la regla; si no hay regla, usa la comodín.

### Validación de requests

El plan proponía un middleware `validate`. Se implementó como función: `parseOrThrow(schema, data)` devuelve el dato tipado o lanza `400 VALIDATION_ERROR` con el detalle por campo (`z.flattenError`). Motivos: en Express 5 `req.query` es de solo lectura (un middleware no puede reemplazarlo por el valor validado), y un middleware no le pasa el tipo inferido al handler.

### Errores de Postgres traducidos

Las reglas viven en la base y la API las traduce: `getPgError` lee el `code` y la `constraint` del error (Drizzle lo envuelve en `cause`). Por ejemplo, `23505` sobre `categories_user_id_lower_name_unique` → `409 CATEGORY_NAME_TAKEN`, y `23001` → `409 CATEGORY_HAS_EXPENSES`.

### Gastos en la API

- **El monto viaja como string** (`"1500.50"`) y nunca pasa por `number`: un regex valida hasta 10 enteros y 2 decimales (el límite de `numeric(12,2)`), y Postgres recibe el texto exacto. El "mayor a 0" se chequea sin convertir: los únicos strings válidos sin un dígito del 1 al 9 son los ceros. La coma del formato argentino la traduce el formulario antes de enviar.
- **Sin categoría, se resuelve dentro del mismo INSERT:** `COALESCE(regla, comodín)` con dos subconsultas, sin una ventana entre buscar e insertar. Si el usuario no tiene comodín (el hook del registro falló), se crean sus categorías por defecto y se reintenta una vez. Sin categoría no se guarda regla: el usuario no eligió nada.
- **Batch o transacción:** al crear con categoría, el gasto y la regla van en un `db.batch` (`neon-http`, un request, atómico) porque las dos sentencias se conocen de antemano. Al cambiar la categoría de un gasto, la regla necesita la descripción guardada, que puede no venir en el `PATCH`: la segunda sentencia depende del resultado de la primera, así que se usa una transacción interactiva (`txDb`).
- **`normalizeDescription` vive en `shared`:** la usan la API al guardar reglas y el front al buscarlas. Pasa a minúsculas, hace `trim` y une los espacios repetidos.
- **Categoría inexistente o de otro usuario:** la misma respuesta (`400 INVALID_CATEGORY`), detectada por la clave foránea compuesta. La API no revela ids ajenos.
- **Listado:** `?date=` o `?month=` (exactamente uno). El mes se filtra con el rango semiabierto de `monthRange` (`>= 2026-03-01 AND < 2026-04-01`).

### Home: calendario y gastos del día

- **El día seleccionado vive en la URL** (`/?date=2026-03-10`): sobrevive a una recarga, se puede compartir y es una sola fuente de verdad. Sin parámetro, es hoy (calculado en el navegador). Se navega con `replace` para no llenar el historial.
- **Una query por mes** (`["expenses", "month", "2026-03"]`): el calendario marca los días con gastos y la lista del día se filtra de esos mismos datos, sin un request por clic. Al cambiar de mes se mantiene el anterior en pantalla (`keepPreviousData`) para no desmontar el formulario.
- **Invalidación:** cualquier cambio en gastos invalida todos los meses (editar la fecha puede mover un gasto de mes) y las reglas. Borrar una categoría con `moveTo` también invalida gastos y reglas.
- **Montos en el front, sin floats:** se formatean con `Intl.NumberFormat`, que acepta strings numéricos (ES2023). El total del día se suma en centavos con `BigInt` (son pocos gastos ya cargados; las estadísticas van en SQL). El input acepta el formato argentino (`1.500,50`) y lo normaliza a `1500.50` antes de validar.
- **Editar manda solo lo que cambió.** Sobre todo `categoryId`: mandarlo siempre volvería a guardar la categoría de ese gasto como regla y pisaría una elección más nueva hecha en otro gasto.
- **Campo de fecha nativo** (`<input type="date">`): su valor siempre es `YYYY-MM-DD`, pero el navegador lo muestra según su idioma (`dd/mm/aaaa` en español, `mm/dd/aaaa` en inglés de EE.UU.). Se deja así a propósito: respeta la preferencia de cada usuario y en el celular abre el selector del sistema. Las fechas que muestra la app se formatean con `Intl` en `es-AR`.
- **Preselección de la categoría:** al escribir la descripción se busca la regla en el navegador (o se elige la comodín). Si el usuario elige una categoría a mano, escribir ya no la cambia.

### Estadísticas en SQL

- **Endpoints:** `/api/stats/monthly?month=&today=`, `/weekly?month=`, `/yearly?year=&today=` y `/compare?a=&b=`. El `today` lo manda el cliente y define los días o meses del período para los promedios (`daysInPeriod` y `monthsInPeriod` en `shared`).
- **Un `db.batch` por endpoint:** todas las consultas viajan en un request HTTP y corren en una transacción, así que leen la misma foto de los datos (el total y el desglose siempre cierran).
- **`generate_series` + `LEFT JOIN`:** los días, semanas y meses sin gastos aparecen con total `0.00`, sin huecos en los gráficos.
- **Semanas en SQL:** los días se agrupan por el inicio de su semana (fórmula con `WEEK_START`); `min`/`max` dan el rango recortado al mes y `count(*)` su largo. La semana más alta sale de `row_number()` (en un empate, la primera).
- **Porcentajes con una función de ventana** (`sum(...) over ()`) y **comparación con `FILTER (WHERE ...)`**: dos sumas en una sola pasada.
- **Mes más bajo, solo entre meses completos:** el mes en curso sería casi siempre el más bajo solo por no haber terminado. El más alto sí puede ser el mes en curso.
- **Valores exactos:** montos, promedios y porcentajes salen de Postgres como texto (`"32.2580645161290323"`) y se redondean al mostrarlos.
- **Portadas de la v1:** `getTotalPerMonth`, `getCategorySummary`, `getTopCategory` (la primera del desglose), `getHighestExpense`, `getDailyAverage` (ahora sobre días calendario), `getWeeklySummary`, `getHighestWeek`, `getYearlySummary` y `getComparisonData`. `getMonthlyHistory` no necesita endpoint propio: es `GET /api/expenses?month=`.

### Tests

- **Vitest con un solo archivo de configuración y cinco proyectos:** `shared` tres veces (Buenos Aires, UTC y Kiritimati), `web` y `api`. `npm test` corre todo; `npm run test:unit` corre lo que no necesita base.
- **Zonas horarias desde la configuración** (`env: { TZ }`), no desde la terminal: Git Bash en Windows descarta una variable `TZ` con barra. El primer test de `shared` comprueba que la zona se aplicó; sin ese chequeo, las tres corridas podrían usar la zona de la máquina y pasar igual.
- **API: Supertest contra un branch `test` de Neon.** Los tests usan la app real (`createApp()`, sin levantar un puerto) y prueban lo mismo que corre en producción: drivers de Neon, `db.batch`, transacciones, Postgres 18 y las restricciones de la base.
  - **Alternativas descartadas:** PGlite (Postgres en memoria; su driver de Drizzle no tiene `db.batch`, así que la atomicidad de gastos y estadísticas quedaría sin probar), Docker con Testcontainers (los drivers de Neon necesitan un proxy HTTP extra) y mocks de la base (no prueban el SQL, que es donde está la lógica).
  - Cada test crea sus propios usuarios con emails únicos y los borra al final (en cascada): los tests no dependen entre sí ni de datos existentes.
  - Antes de correr, un `globalSetup` aplica las migraciones commiteadas al branch `test`, así su schema siempre coincide con el código. Solo ese branch se migra solo; `dev` y `production` se siguen migrando a mano.
  - La configuración sale de `apps/api/.env.test` (fuera de git), nunca de `.env`, para no tocar `dev` por error. En CI viene de los secretos del repo.
- **Front: React Testing Library + MSW.** MSW intercepta los `fetch` a nivel de red, así que los tests pasan por el `apiFetch` real y por la validación con Zod. Cualquier request sin un handler hace fallar el test (`onUnhandledFrame: "error"`). jsdom no implementa `showModal()` del `<dialog>`: el setup agrega una versión mínima.
- **CI con GitHub Actions** en cada push a `v2`/`main` y en cada PR: formato, lint, typecheck, build y tests. El secreto de Better Auth se genera en cada corrida (solo firma sesiones de prueba); las URLs del branch `test` son secretos del repo.

### Mediana: descartada por ahora

Se evaluó mostrar la mediana junto al promedio, porque un gasto grande (el alquiler) infla el promedio diario. Se descartó: en una app del día a día muchos usuarios no saben qué muestra la mediana. El mismo problema se resuelve mejor con el **promedio de gasto variable** (Etapa 6), que excluye los gastos recurrentes y se entiende sin explicación. Si más adelante hace falta, se mostraría como "día típico", con una línea que la explique.

### Gráficos: Recharts

- **Recharts 3:** componentes JSX que dibujan SVG (`<BarChart><Bar dataKey="total" /></BarChart>`). Encaja con la forma de trabajar en React, alcanza para barras, tortas y líneas (tendencias de la Etapa 6) y es la librería de gráficos más usada en React.
- **Alternativas descartadas:** Chart.js (canvas y configuración por objeto; más liviana, pero los gráficos no son elementos del DOM), Nivo (más pesada y todavía en 0.x), visx (piezas de bajo nivel: cada gráfico se arma a mano) y ECharts (enorme para lo que hace falta).
- **Costo:** pesa alrededor de 100 kB gzip. Las páginas de estadísticas y resúmenes se cargan aparte con `React.lazy`, así que quien entra a la home no descarga Recharts.
- **Desglose por categoría en dona con leyenda** (decisión de producto: el porcentaje queda junto a su porción y se lee de un vistazo). Para que funcione con muchas categorías: las 5 más grandes y el resto agrupado en "Otras" (gris), con el detalle de lo que agrupa en el tooltip y también en la leyenda (en el celular no hay hover). Si "Otras" tuviera una sola categoría, se muestra esa categoría.
- **El monto decide qué categoría tiene porción; el color se asigna después.** Bug corregido (PR `fix/donut-grouping`): la paleta tenía solo 5 colores y una categoría sin color iba a "Otras" sin importar su monto. Como las 5 por defecto se crean primero y se quedaban con los colores, una categoría creada por el usuario nunca tenía porción propia, aunque fuera la de mayor gasto del mes (el 30,8% de "Supermercado" terminaba dentro de "Otras"). Ahora la regla de los colores no puede sacar a una categoría de la dona. Lo cubren tests de `buildSlices` (`categorySlices.ts`).
- **El color sigue a la categoría, no a su puesto:** las primeras 8 categorías del usuario (ordenadas por `id`) tienen cada una su color, uno por cada lugar de la paleta validada (azul, naranja, aguamarina, amarillo, magenta, verde, violeta, rojo), así que "Comida" tiene el mismo color todos los meses. Una categoría más allá de la 8ª toma el primer color que no use ninguna porción visible: siempre hay uno, porque la paleta tiene 8 y la dona como máximo 6 porciones. Nunca se genera un color nuevo. Es la base de "Colores dinámicos por categoría" (Etapa 6), que usará la columna `categories.color`.
- **El color nunca es la única pista:** el validador confirma que ningún conjunto de más de 3 colores se distingue en todos los pares para personas daltónicas, y en una torta cualquier porción puede quedar al lado de cualquier otra. Por eso las porciones llevan su porcentaje, tienen una separación blanca de 2px y la leyenda muestra todos los valores como texto.
- **Detalle de un día:** clic en una barra de "Gastos por día" (o "Ver detalle" en la tabla) muestra los gastos de ese día con monto, categoría y descripción. Reutiliza la consulta de gastos del mes de la home (misma clave de cache): sin endpoint nuevo.
- **Colores de una paleta validada:** azul y naranja (los dos primeros lugares), comprobados con un validador de daltonismo y contraste. El naranja queda apenas debajo de 3:1 sobre blanco, así que la comparación siempre incluye una tabla. Los gráficos de barras tienen "Ver tabla" (lectores de pantalla y valores exactos).
- **Leyenda de la comparación en el orden de los meses:** Recharts ordena la leyenda alfabéticamente por defecto, así que con octubre como mes A mostraba primero "Noviembre" (bug corregido en el PR `fix/compare-legend`). Ahora se ordena por `dataKey` (`valueA` antes que `valueB`). Se descartó `itemSorter={null}`: la documentación de Recharts avisa que, sin orden, puede cambiar entre renders. Lo cubre un test que dibuja el gráfico con un tamaño fijo (jsdom no mide el contenedor).
- **Números solo para dibujar:** Recharts necesita `number` para la altura de las barras; los tooltips y las tablas muestran el string exacto de la API. La diferencia entre dos totales se calcula en centavos con `BigInt`.
- **Configuración en la URL:** `/statistics?month=` y `/summaries?view=compare&a=&b=`, con el mismo criterio que la home.
- **Invalidación:** las estadísticas cuelgan de `["stats"]`; cualquier cambio en gastos, y renombrar o borrar una categoría, las invalida. El `today` es parte de la clave de las consultas que lo usan.

### Resumen semanal: semanas recortadas al mes

- Las semanas van de lunes a domingo (`WEEK_START`) y **se recortan en los bordes del mes**: marzo de 2026 (empieza un domingo) queda 1/3, 2–8, 9–15, 16–22, 23–29 y 30–31.
- Cada semana muestra su rango, su total y su **promedio diario** (total / días de esa semana dentro del mes), que permite comparar semanas de distinto largo. "La semana más alta" se decide por el total.
- **Alternativa descartada:** semanas completas aunque se pasen de mes. Serían todas iguales, pero el resumen de un mes incluiría gastos de los meses vecinos y se perdería el sentido de calendario: sería comparar los 365 días del año en fracciones arbitrarias.

### La semana empieza el lunes

- **Motivos:** es lo que define CLDR para `es-AR` (el estándar de locales que usan los navegadores y los calendarios de los celulares; el domingo primero es una tradición de los calendarios de papel). Además deja el fin de semana en una misma fila del calendario y en una misma semana del resumen, y coincide con `date_trunc('week')` de Postgres (semana ISO).
- **Un solo lugar:** una constante `WEEK_START` en `shared` (`1` = lunes, `7` = domingo, como `isodow`). La usan el calendario y la API, que la pasa como parámetro al SQL. Nada escribe "lunes" de forma fija.
- **En SQL, con un parámetro:** `date - ((extract(isodow from date)::int - :firstDay + 7) % 7)` da el inicio de la semana para cualquier día de inicio. Con `1` equivale a `date_trunc('week', date)`.
- **Sin impacto en los datos:** las semanas no se guardan, se calculan al consultar. Cambiar el día de inicio no requiere migración.
- **Más adelante:** la constante pasa a ser una preferencia del usuario (ver "Después de la Etapa 7"), y el valor por defecto puede salir del idioma con `Intl.Locale(...).getWeekInfo()`.

### Front: datos del servidor con TanStack Query

- **Cliente HTTP propio (`apiFetch`):** usa rutas relativas (`/api/...`), así la cookie de sesión viaja sola. Si la respuesta no es 2xx, lanza un `ApiRequestError` con el `code` de la API, y el front elige el texto en español según ese código (`apiErrorMessage`).
- **Las respuestas se validan con los esquemas Zod de `shared`:** si la API y el front se desincronizan, falla en el borde con un error claro y no en un componente.
- **Después de cada mutación se invalida la query** en lugar de editar la cache a mano. El servidor sigue siendo la fuente de verdad (orden, `trim` del nombre), a cambio de un GET extra.
- **Sin reintentos para los 4xx:** un 401, un 404 o un error de validación no se arreglan reintentando. Los errores de red y los 5xx se reintentan dos veces.
- **Al cerrar sesión se vacía la cache** (`queryClient.clear()`): si entra otro usuario en la misma pestaña, no ve ni por un instante los datos del anterior.
- **Antes de navegar al login se espera a que `useSession` se entere** (`await refetch()`). `signOut` solo dispara la recarga de la sesión en segundo plano: si se navega antes, `GuestRoute` todavía ve al usuario, rebota a la home y sus consultas fallan con 401. Lo detectó la prueba e2e del usuario demo.
- **Borrar una categoría:** el front intenta el `DELETE` sin saber si la categoría tiene gastos. Si recibe `409 CATEGORY_HAS_EXPENSES`, el modal pide el destino (la comodín viene preseleccionada) o permite crear una categoría nueva, y vuelve a llamar con `moveTo`.
- **Modal con `<dialog>` nativo:** `showModal()` resuelve el foco atrapado, el cierre con Escape y el fondo inerte, sin librerías extra.

### Claves primarias con UUIDv7

Las tablas propias (`categories`, `expenses`) usan `DEFAULT uuidv7()`, nativo desde Postgres 18 (RFC 9562, 2024).

- Un UUIDv7 empieza con un timestamp: los ids se generan en orden, cada insert va al final del índice de la clave primaria y el índice se mantiene compacto. Con UUIDv4 (aleatorio) cada insert cae en cualquier parte del índice.
- Costo: el id revela cuándo se creó el registro. Para un gasto no es sensible, porque ya tiene su fecha.
- Las tablas de Better Auth usan sus propios ids (`text`), generados por Better Auth.

### Aislamiento entre usuarios en la base (claves foráneas compuestas)

`expenses` y `category_rules` apuntan a `categories (id, user_id)`, no solo a `categories (id)`. Así **la base garantiza que un gasto o una regla solo pueden usar categorías del mismo usuario**, aunque un servicio se olvide de chequearlo. Es defensa en profundidad: la regla "toda consulta filtra por `user_id`" protege las lecturas, y esta, las escrituras. Requiere `UNIQUE (id, user_id)` en `categories`.

### Generación del schema de Better Auth

- El CLI de Better Auth ahora es el paquete `auth` (`@better-auth/cli` está deprecado). Se corre con `npm run auth:generate` y escribe `apps/api/src/db/schema/auth.ts`.
- **Ese archivo no se edita a mano:** si se regenera, se pierden los cambios. Por eso sus timestamps quedan como `timestamp` (sin zona horaria) y los nuestros son `timestamptz`. No es un problema: Drizzle los guarda y los lee en UTC.
- El adapter de Drizzle tiene `transaction: false` por defecto, así que funciona con `neon-http`, pero las operaciones del registro no son atómicas. En la Etapa 2 se decide si se le pasa una instancia `neon-serverless` con `transaction: true`.

### Registro atómico (Better Auth + transacciones)

- El endpoint de registro de Better Auth crea el usuario, la cuenta (con el hash de la contraseña) y la sesión dentro de `runWithTransaction`. Con `transaction: false` esas escrituras se aplican una por una y no se pueden deshacer: si falla la segunda, queda un usuario sin contraseña que no puede entrar ni registrarse de nuevo.
- **Decisión:** Better Auth usa la instancia de Drizzle con transacciones (`txDb`) y `transaction: true`. El registro nunca queda a medias.
- El resto de la app sigue usando `neon-http` (`db`). La instancia con transacciones (`txDb`) se reserva para lo que necesita atomicidad.
- `txDb` usó primero `neon-serverless` (`Pool` por WebSocket) y para el deploy pasó a `pg`: ver "Drivers de Neon".

### Categorías por defecto: hook + función idempotente

- Los hooks `databaseHooks.*.after` de Better Auth corren **después del commit**, fuera de la transacción del registro (`queueAfterTransactionHook`). Por eso las categorías no pueden crearse en la misma transacción que el usuario usando un hook.
- **Decisión:** el hook `user.create.after` llama a `ensureDefaultCategories(userId)`, que inserta con `ON CONFLICT DO NOTHING` y es idempotente. Si falla, el error se loguea y no se propaga, porque el registro ya fue exitoso. `GET /api/categories` la vuelve a llamar si el usuario no tiene categorías, así que **se repara sola**.
- Alternativa descartada: un trigger `AFTER INSERT ON "user"` en Postgres. Es atómico, pero la lógica queda escondida en SQL y es más difícil de testear.
- **Nombres por defecto, en español:** Comida, Transporte, Servicios, Entretenimiento, Otros.
- Se ordenan por `id` y no por `created_at`: se insertan en una sola sentencia y comparten el mismo `created_at`, mientras que los UUIDv7 de una misma conexión son estrictamente crecientes.

### Configuración de Better Auth

- `BETTER_AUTH_URL` es el **origen del front** (en desarrollo, `http://localhost:5173`): el navegador llega a `/api/auth` por el proxy de Vite (en producción, por el rewrite de Vercel). Better Auth rechaza las peticiones de otros orígenes (`INVALID_ORIGIN`), lo que funciona como protección CSRF.
- El handler se monta con `app.all("/api/auth/{*any}", toNodeHandler(auth))` (sintaxis de rutas de Express 5), antes de `express.json()`.
- Contraseña: mínimo 8 caracteres (el valor por defecto de Better Auth). La verificación de email y la recuperación de contraseña quedan para más adelante: requieren un servicio de envío de mails.
- Los endpoints de `/api/auth/*` responden errores con el formato propio de Better Auth (`{ message, code }`). El resto de la API usa `{ error: { code, message } }`.

### Usuario demo

- **Una cuenta por visitante, no una compartida:** cada clic en "Probar la demo" crea un usuario nuevo con datos de ejemplo. Nadie ve ni pisa lo que cargó otro, y no hace falta resetear nada.
- **Plugin `anonymous` de Better Auth:** crea el usuario (con `is_anonymous = true`, migración `0002`), un email que nadie tiene (`temp-…@demo.invalid`; `.invalid` es un dominio reservado, RFC 2606) y sin contraseña, e inicia la sesión como cualquier login: chequeo de origen, rate limit y cookie httpOnly. Crear la sesión a mano habría sido reescribir lo más delicado de la autenticación. La columna se llama como la define el plugin (`is_anonymous`), no `is_demo`: renombrarla obligaría a configurarlo y el nombre del código no coincidiría con su documentación.
- **Dos pasos:** `POST /api/auth/sign-in/anonymous` (Better Auth crea la cuenta) y `POST /api/demo/seed` con `{ today }` (nuestra API la llena). El endpoint de Better Auth no recibe datos propios, y así cada parte hace lo suyo.
- **Datos de ejemplo** (`demoData.ts`): el mes en curso y los dos anteriores vistos desde el "hoy" del cliente, así el demo nunca muestra datos viejos. Nada queda después de hoy, un día 31 pasa al último día de un mes corto, y se agregan Supermercado, Salud y Hogar para que la dona agrupe en "Otras". También se cargan las reglas, así el formulario autocategoriza mientras el visitante prueba.
- **Carga atómica e idempotente:** una transacción interactiva (`txDb`) que bloquea la fila del usuario (`FOR UPDATE`) y no hace nada si ya tiene gastos. Un reintento no duplica datos, y solo las cuentas demo pueden cargarlos (`403 NOT_A_DEMO_ACCOUNT`).
- **Limpieza sin procesos programados:** un hook `before` de Better Auth, antes de crear cada demo, borra los que tienen más de 24 h (`DEMO_LIFETIME_HOURS` en `shared`, que también usa el aviso del front). Se borran en cascada sus sesiones y datos; quien tenga uno vencido abierto recibe un 401 y vuelve al login.
- **Tope de 200 demos activos** (`503 DEMO_UNAVAILABLE`): un rate limit en memoria contaría por instancia de Vercel, el conteo en la base vale para todas. No es exacto ante pedidos simultáneos (contar y crear son dos sentencias), y no hace falta: frena un script que cree demos en bucle.
- **"Salir de la demo" borra la cuenta en el momento** (`deleteAnonymousUser`): sin contraseña nadie puede volver a entrar, así que no tiene sentido esperar las 24 h. "Crear cuenta" hace lo mismo y lleva al registro.
- **Front:** el botón está en el login. `GuestRoute` permite retener la redirección mientras se cargan los datos, porque al iniciar sesión `useSession` se actualiza y el visitante vería por un momento la cuenta vacía. Si la carga falla, se queda en el login con el error, y el reintento solo vuelve a cargar los datos, sin crear otra cuenta.
- **Aviso arriba a la derecha:** en escritorio, "Cuenta demo · se borra en 24 h" y "Crear cuenta". En el celular el encabezado no tiene lugar, así que es una etiqueta "Demo" que abre el detalle (`<details>` nativo, accesible sin código extra).
- **Tests:** en los tests del front, MSW arranca al cargar el setup y no en `beforeAll`, porque el cliente de Better Auth guarda el `fetch` global al crearse. Y en modo test Better Auth no chequea el origen, así que esa protección no se puede probar con Supertest.

### Gastos recurrentes

- **Regla y previstos:** una regla (descripción, monto estimado, categoría, frecuencia y día, fecha de inicio) genera fechas. Un **previsto** es una fecha de la regla que ya llegó (hasta el "hoy" del cliente) y que el usuario todavía no resolvió. Los previstos **no se guardan**: se calculan al consultar, sin procesos programados.
- **Frecuencias: semanal y mensual.** Son las que se repiten lo bastante seguido como para que anotarlas cada vez moleste, que es el motivo de la feature. Las quincenales o bimestrales son poco comunes. Más adelante se puede sumar un intervalo personalizado ("cada N semanas o meses") con una columna `interval` (valor por defecto 1, sin tocar las reglas existentes). No se agrega ahora porque habría que validarla y testearla sin que nada la use.
- **Día:** para las semanales, el día de la semana (1–7, como `isodow`), y la primera fecha es la primera que coincide desde el inicio. Para las mensuales, el día del mes (1–31); en un mes más corto pasa al último día, como en la demo.
- **Modelo:**
  - `recurring_rules`: `id`, `user_id`, `description`, `amount` (`numeric(12,2)`, obligatorio: es el valor con el que se confirma por defecto), `category_id` (clave foránea compuesta con `user_id`, como `expenses`), `frequency`, `day`, `start_date`, `end_date` (nulo mientras está vigente), `archived_at` y `created_at`.
  - `recurring_occurrences`: lo que el usuario ya resolvió. `rule_id`, `date` (la fecha programada), `status` (`confirmed` o `dismissed`) y `expense_id` (`ON DELETE SET NULL`). Clave primaria `(rule_id, date)`: dos clics rápidos en "Confirmar" no pueden crear dos alquileres, la base lo rechaza.
  - Previstos = fechas de la regla hasta hoy (y hasta `end_date`) menos las de `recurring_occurrences`.
- **Pendientes: todos, desde el inicio de la regla.** Si el usuario no abre la app en dos meses, ve todo lo que se le acumuló: es plata que se gastó. La fecha de inicio puede estar en el pasado (sirve para cargar historia); el formulario sugiere hoy.
- **Confirmar:** crea el gasto con la categoría de la regla y el monto estimado, que se puede corregir en ese momento. Desde ahí es un gasto común: la fecha, la categoría o cualquier otra cosa se cambian editándolo, sin tocar la regla. No guarda una regla de autocategorización, porque el usuario no eligió la categoría.
- **Descartar** también se guarda: si no, el previsto volvería a aparecer en cada consulta. Si el usuario borra un gasto que vino de una regla, el previsto no reaparece (sigue resuelto).
- **El gasto confirmado sigue vinculado a su regla** (por `recurring_occurrences`): el **promedio de gasto variable** lo necesita para excluirlo.
- **Editar una regla:**
  - Monto, descripción y categoría se editan en la misma regla y afectan solo a los pendientes. Los gastos confirmados no cambian.
  - **Un cambio de calendario (frecuencia o día) rige desde hoy, nunca antes.** Si la regla tiene historia, la vieja recibe `end_date` = hoy y se crea una nueva que arranca mañana, en una transacción. Si se recalculara la misma regla con el día nuevo, las fechas viejas resueltas (10/1, 10/2…) no coincidirían con las nuevas (5/1, 5/2…) y aparecerían como pendientes alquileres ya pagados. El día del cambio queda en la regla vieja: si la nueva arrancara hoy, algo resuelto hoy con el calendario viejo podría volver a aparecer hoy con el nuevo. Los pendientes de la regla vieja hasta hoy siguen apareciendo: se gastaron de verdad.
  - **Historia = cualquier fecha resuelta,** confirmada o descartada: un descarte del 10/1 también dejaría de coincidir con el día 5. Con historia, la fecha de inicio ya no se puede cambiar (`409 RECURRING_START_LOCKED`): es desde donde empieza la historia. Sin historia, todo se edita directamente.
  - La API devuelve `hasHistory` en cada regla, para que el formulario sepa qué campos bloquear.
- **Eliminar una regla:** con gastos confirmados se **archiva** (`archived_at`): deja de verse y de generar previstos, sus pendientes desaparecen y la historia queda intacta para el promedio variable. Sin gastos confirmados se borra de verdad, porque no hay historia que cuidar. Para el usuario es el mismo botón. Es el criterio de las categorías: nada queda huérfano.
- **Borrar una categoría con reglas recurrentes:** la clave foránea es `RESTRICT`, como la de los gastos. Las reglas visibles bloquean el borrado (el `409 CATEGORY_HAS_EXPENSES` informa `recurringRuleCount` además de `expenseCount`) y `moveTo` las mueve junto con los gastos. Las ocultas (archivadas o reemplazadas) pasan solas a la comodín: el usuario no las ve, así que no pueden ser lo que le impide borrar.
- **Fechas en SQL:** los previstos salen de `generate_series` día por día desde el inicio de cada regla, filtrados por una única condición "la regla cae este día" (`isodow` para las semanales; para las mensuales, el día del mes o el último si el mes es más corto). La misma condición valida confirmar y descartar, así que la lista y las validaciones no pueden contradecirse.
- **Concurrencia:** confirmar, descartar, editar y borrar bloquean la fila de la regla (`FOR UPDATE`) dentro de una transacción. Dos confirmaciones simultáneas de la misma fecha dan un `201` y un `409 RECURRING_ALREADY_RESOLVED`, con un solo gasto creado (lo cubre un test).
- **Endpoints:** `GET /api/recurring-rules`, `POST`, `PATCH /:id` y `DELETE /:id` para las reglas; `GET /pending?today=` para los previstos; `POST /:id/confirm` (`{ date, today, amount? }`) y `POST /:id/dismiss` (`{ date, today }`). Como siempre, el "hoy" lo manda el cliente.
- **Dónde se ven:** un bloque "Pendientes de confirmar" arriba en la home (fecha, descripción, monto, Confirmar y Descartar) y una página propia, **"Recurrentes"**, para las reglas: en el celular la barra pasa a tener 5 pestañas.
- **Dos PRs que se pueden mergear solos:** primero la migración y la API (ninguna pantalla la usa todavía, así que no rompe nada) y después la interfaz.
- **Interfaz:**
  - **"Pendientes de confirmar"** aparece arriba en la home solo si hay previstos (sin un bloque vacío todos los días). Muestra los 5 más viejos y un botón "Ver los N pendientes": después de dos meses sin abrir la app, la lista no empuja el calendario fuera de la pantalla.
  - **Confirmar es un clic** con el monto estimado. "Otro monto" abre un campo en la misma fila, precargado con el estimado, para el caso de una factura que vino distinta. Descartar no pide confirmación: es un previsto, no un gasto.
  - **Confirmar invalida también los gastos y las estadísticas** (es un gasto nuevo); descartar, solo los recurrentes.
  - **Formulario de la regla:** el selector del día cambia entre "Día de la semana" y "Día del mes" según la frecuencia, y al cambiar la frecuencia se sugiere el día de la fecha de inicio. Con un día mayor a 28 se avisa que en los meses cortos cae el último día. Con historia, "Desde" queda de solo lectura (`readOnly` y no `disabled`, porque react-hook-form descarta el valor de los campos deshabilitados) y un aviso explica que el día nuevo rige desde mañana.
  - **Editar manda solo lo que cambió** (`buildRulePatch`): frecuencia y día siempre juntos, y la fecha de inicio solo si la regla no tiene historia.
  - **Las reglas se ordenan por descripción:** al cambiar el día de una regla con historia nace una regla nueva (con otro `id`), y ordenar por `id` la movía al final de la lista.
  - **Borrar una categoría:** el modal dice qué tiene ("3 gastos y 1 gasto recurrente") y mueve todo junto.
  - **Encabezado:** con la quinta pestaña, el aviso de la demo pasa a ser la etiqueta "Demo" también en escritorio (en 1280 px el texto completo partía en dos líneas los botones del encabezado).

### Tiempos de respuesta

- **Regiones:** la función de la API corre en `iad1` (Washington, la región por defecto de Vercel) y la base de Neon en `us-east-1` (Virginia). Están juntas, así que cada consulta hace un viaje corto y solo la respuesta cruza el continente. El request entra a Vercel por `gru1` (São Paulo). Se lee en el header `x-vercel-id` (`gru1::iad1::…`).
- **Piso medido desde Argentina** (`/api/health`, que no toca la base, 20 requests en caliente): unos 176 ms a la API directa y 194 ms a través del rewrite del front, con la conexión ya abierta. Casi todo es la distancia hasta Washington. Bajarlo exigiría mover la función a `gru1` y la base a `sa-east-1` juntas, y Neon no cambia la región de un proyecto: habría que crear otro y migrar. Para una app con servicios gratuitos no vale la pena.
- **`Server-Timing`:** cada respuesta de la API trae el header con `total`, `auth` (validar la sesión), `db` (consultas por `neon-http`) y `pool` (tiempo con una conexión de `pg` tomada), cada uno con su cantidad. Las DevTools del navegador lo muestran en Network → Timing. Solo lleva duraciones, nunca consultas ni datos.
  - El tiempo del request viaja con `AsyncLocalStorage`, así los drivers lo registran sin recibir `req`. `db` envuelve el `fetch` del driver de Neon (`neonConfig.fetchFunction`); `pool` usa los eventos `acquire` y `release` del pool.
  - **Trampa del pool:** los eventos de una conexión TCP corren en el contexto del request que la abrió, no del que la usa. Registrar en `release` le atribuía el tiempo a un request viejo, así que el request se captura en `acquire`. Lo cubre un test.
- **Primera lectura** (API local contra `dev`, o sea cada consulta cruza de Argentina a Virginia): validar la sesión hace 2 consultas en serie (unos 370 ms acá), más 1 de datos por endpoint (unos 190 ms). Esos números exageraban la distancia, no el código: había que medir en producción antes de optimizar.
- **Medición en producción** (21/12/2026, una cuenta demo creada y borrada al final, a través del rewrite del front, medianas de 5 rondas en caliente, en ms):

  | Endpoint                   | Latencia de punta a punta | Tiempo en el servidor (`total`) | auth | db  | pool |
  | -------------------------- | ------------------------- | ------------------------------- | ---- | --- | ---- |
  | `/health`                  | 171                       | 0,2                             | –    | –   | –    |
  | `/categories`              | 191                       | 10,7                            | 6,6  | 3,1 | 4,5  |
  | `/expenses?month=`         | 194                       | 11,3                            | 6,8  | 3,4 | 4,5  |
  | `/stats/monthly`           | 205                       | 15,0                            | 6,7  | 6,2 | 4,6  |
  | `/stats/yearly`            | 190                       | 14,4                            | 6,8  | 6,2 | 4,5  |
  | `/recurring-rules/pending` | 180                       | 12,2                            | 7,8  | 3,3 | 4,7  |
  - **Latencia de punta a punta:** medida en el cliente, desde que sale el request hasta el último byte de la respuesta, con la conexión ya abierta (sin DNS ni TLS). **Tiempo en el servidor:** el `total` de `Server-Timing`. La diferencia es casi toda red.
  - **El servidor tarda entre 11 y 15 ms**: más del 90% de la latencia es la distancia hasta Washington.
  - **Validar la sesión cuesta unos 7 ms** con la función al lado de la base. **Decisión: no se activa `session.cookieCache`.** Ahorraría esos 7 ms de unos 190, a cambio de que una sesión borrada (por ejemplo, al salir de la demo) siga valiendo hasta que vence el cache.
  - Las estadísticas, lo más pesado, tardan unos 6 ms en la base porque cada endpoint es un solo `db.batch`.

- **Arranque en frío de Neon:** el primer request de la medición (crear la cuenta demo) tardó 1,36 s, 1,29 s de ellos en sus 3 consultas. Lo más probable es que la base estuviera dormida: Neon escala a cero tras 5 minutos sin uso y la primera consulta paga el arranque. Después todo volvió a milisegundos. Es el costo del plan gratis y solo lo paga el primer request después de un rato sin tráfico. No se confirmó comparando con la base despierta.

### Orden de la Etapa 1

El schema de dominio tiene claves foráneas a la tabla `"user"`, que es de Better Auth. Por eso el schema de las tablas de auth se genera en la Etapa 1, para que la primera migración sea coherente. La configuración del handler, el middleware y las pantallas siguen en la Etapa 2.

### Seed

Como las categorías son por usuario, no hay categorías globales que sembrar: se crean con una función al registrarse (Etapa 2). El usuario demo necesita Better Auth para guardar la contraseña con hash, así que pasa a la Etapa 6, junto con el acceso en un clic. Al final se resolvió con cuentas sin contraseña, una por visitante: ver "Usuario demo".

### Idioma del proyecto

- **Inglés:** commits, PRs, README, comentarios del código, logs, errores internos y `message` de los errores de la API. Motivos: consistencia, alcance del portfolio (lo puede leer cualquier reclutador) y convención del ecosistema.
- **Español:** la interfaz (la app es para hispanohablantes) y los documentos internos (`docs/plan-v2.md`, `CLAUDE.md`).
- El inglés como segundo idioma de la interfaz llega en la Etapa 7 (i18n).

### Datos de la v1

No se importan: eran datos de prueba.
