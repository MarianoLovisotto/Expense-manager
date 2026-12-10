# Expense Manager

App de gestión de gastos personales. Se está migrando de la v1 (HTML + CSS + JS vanilla con localStorage, guardada en el tag `v1-vanilla`) a una v2 full stack en un monorepo.

El plan completo, el stack, el modelo de datos y el roadmap están en:

@docs/plan-v2.md

## Stack v2

- **apps/web:** React + TypeScript + Vite + Tailwind + React Router + TanStack Query + react-hook-form + Zod. Tests con Vitest + React Testing Library.
- **apps/api:** Express + TypeScript + Drizzle ORM (migraciones SQL con drizzle-kit) + Zod + Better Auth (sesiones en la base, no JWT).
- **packages/shared:** esquemas Zod, tipos inferidos y utilidades de fechas. Sin dependencias de Drizzle, Express ni React.
- **Base de datos:** PostgreSQL en Neon (branches `main` y `dev`).
- **Deploy:** Vercel (dos proyectos + rewrite `/api/*` hacia la API).

## Reglas importantes

- Las fechas de gasto son siempre strings `YYYY-MM-DD` (tipo `DATE` en Postgres). Nunca usar `new Date("YYYY-MM-DD")` para filtrar ni agrupar: ese fue un bug de zona horaria en la v1.
- Los montos son `numeric` o enteros en centavos, nunca float.
- Toda consulta filtra por el `user_id` de la sesión. Nunca se toma el `user_id` del body.
- Las estadísticas se calculan en SQL (`GROUP BY`, `date_trunc`), no trayendo todo a JS.
- Las migraciones se generan con `drizzle-kit generate`, se revisan y se commitean. `drizzle-kit push` es solo para experimentar.
- El handler de Better Auth se monta en `/api/auth/*`, antes de `express.json()`.
- Usar las versiones estables de las librerías (por ejemplo Drizzle 0.45.x), no los release candidates.
- Antes de decidir algo que el plan marca como "a definir" o "pendiente", preguntame.

## Cómo trabajo

- Avanzar por etapas según el roadmap de `docs/plan-v2.md` y marcar las tareas completadas.
- Commits chicos y descriptivos, una feature por PR.
- Explicame las decisiones técnicas importantes: este proyecto es parte de mi portfolio y tengo que poder defenderlo en entrevistas.
