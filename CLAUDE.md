# Expense Manager

App de gestión de gastos personales. Se está migrando de la v1 (HTML + CSS + JS vanilla con localStorage, guardada en el tag `v1-vanilla`) a una v2 full stack en un monorepo.

El plan completo, el stack, el modelo de datos y el roadmap están en:

@docs/plan-v2.md

## Stack v2

- **apps/web:** React + TypeScript + Vite + Tailwind + React Router + TanStack Query + react-hook-form + Zod. Tests con Vitest + React Testing Library.
- **apps/api:** Express + TypeScript + Drizzle ORM (migraciones SQL con drizzle-kit) + Zod + Better Auth (sesiones en la base, no JWT).
- **packages/shared:** esquemas Zod, tipos inferidos y utilidades de fechas. Sin dependencias de Drizzle, Express ni React.
- **Base de datos:** PostgreSQL 18 en Neon (branches `production` y `dev`).
- **Deploy:** Vercel (dos proyectos + rewrite `/api/*` hacia la API).

## Reglas importantes

- Las fechas de gasto son siempre strings `YYYY-MM-DD` (tipo `DATE` en Postgres). Nunca usar `new Date("YYYY-MM-DD")` para filtrar ni agrupar: ese fue un bug de zona horaria en la v1.
- Los montos son `numeric(12,2)`, nunca float.
- Toda consulta filtra por el `user_id` de la sesión. Nunca se toma el `user_id` del body.
- Las estadísticas se calculan en SQL (`GROUP BY`, `date_trunc`), no trayendo todo a JS.
- Las migraciones se generan con `drizzle-kit generate`, se revisan y se commitean. `drizzle-kit push` es solo para experimentar.
- El handler de Better Auth se monta en `/api/auth/*`, antes de `express.json()`.
- Usar las versiones estables de las librerías (por ejemplo Drizzle 0.45.x), no los release candidates.
- Antes de decidir algo que el plan marca como "a definir" o "pendiente", preguntame.

## Idioma

- **En inglés:** todo lo que se ve en GitHub. Commits, títulos y descripciones de PR, README y **comentarios del código**, además de los logs, los errores internos y los `message` de los errores de la API (son para desarrolladores; el front muestra textos según el `code`).
- **En español:** el texto de la interfaz (labels, mensajes de validación, nombres de categorías por defecto). La app está pensada para hispanohablantes; el inglés como segundo idioma llega en la etapa de i18n.
- **En español:** `docs/plan-v2.md` y este archivo, que son guías de trabajo internas.

## Cómo trabajo

- Avanzar por etapas según el roadmap de `docs/plan-v2.md` y marcar las tareas completadas.
- Commits chicos y descriptivos, una feature por PR.
- **Los commits, push, PRs y merges los hago yo.** Claude indica cómo agrupar los `git add` en commits y propone los mensajes y las descripciones de los PR, pero no ejecuta esas operaciones.
- Explicame las decisiones técnicas importantes: este proyecto es parte de mi portfolio y tengo que poder defenderlo en entrevistas.
