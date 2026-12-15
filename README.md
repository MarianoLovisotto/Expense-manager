# Expense Manager

[![CI](https://github.com/MarianoLovisotto/Expense-manager/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MarianoLovisotto/Expense-manager/actions/workflows/ci.yml)

A full-stack personal expense tracker: log what you spend day by day, let the app categorize it, and see where your money goes by month, week and year.

**Live app:** https://expense-manager-web-rosy.vercel.app To look around without signing up, click **Probar la demo** on the login page: you get your own account with three months of sample data. The interface is in Spanish; English is planned.

This is the second version of the project. The first one was a vanilla JavaScript app that stored everything in `localStorage` (see [History](#history-v1)). Version 2 rebuilds it as a TypeScript monorepo with a REST API, a relational database, real authentication and a public deploy.

## Screenshots

The screenshots use sample data from a demo account.

![Statistics page: monthly total, daily average, top category, highest expense, spending per day and the breakdown by category](docs/screenshots/statistics.jpg)

| Daily log                                                                                                                        | Month comparison                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| ![Home page: monthly calendar with the days that have expenses, and the expenses of the selected day](docs/screenshots/home.jpg) | ![Comparison of October and November by category, as a grouped bar chart and a table](docs/screenshots/compare.jpg) |

<p align="center">
  <img src="docs/screenshots/mobile-home.jpg" alt="Home page on a phone, with the bottom tab bar" width="280">
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-statistics.jpg" alt="Breakdown by category on a phone" width="280">
</p>

## Features

- **Daily log:** a monthly calendar that marks the days with expenses, the list for the selected day, and a form to add, edit and delete expenses.
- **Auto-categorization:** the app remembers the category you last chose for each description ("coffee" → Food) and preselects it next time.
- **Your own categories:** create, rename and delete them. Deleting one that still has expenses asks where to move them, and a fallback category ("Otros") can never be deleted, so expenses always have a home.
- **Statistics:** monthly total, breakdown by category with percentages, top category, highest expense, daily average and a chart of spending per day with the detail of each day.
- **Summaries:** weeks of the month, the whole year (highest and lowest month, monthly average) and a side-by-side comparison of two months by category.
- **Accounts:** sign up and log in with email and password. Each user only ever sees their own data.
- **One-click demo:** a private account with sample data around today's date, deleted after 24 hours or as soon as you leave it.
- **Mobile-ready:** bottom tab bar on phones, and charts sized for narrow screens.

## Tech stack

| Layer          | Tools                                                                                               |
| -------------- | --------------------------------------------------------------------------------------------------- |
| Front end      | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, react-hook-form, Recharts |
| API            | Node.js 22, Express 5, TypeScript, Zod, Better Auth (database sessions)                             |
| Database       | PostgreSQL 18 on [Neon](https://neon.com), Drizzle ORM with SQL migrations from drizzle-kit         |
| Shared package | Zod schemas, inferred types and date utilities used by both the front end and the API               |
| Quality        | Vitest, React Testing Library, MSW, Supertest, ESLint, Prettier, GitHub Actions                     |
| Hosting        | Vercel (two projects: the front end and the API)                                                    |

## Architecture

```mermaid
flowchart LR
  browser["Browser<br/>React SPA"]
  subgraph vercel["Vercel"]
    web["expense-manager-web<br/>static files + rewrite"]
    api["expense-manager-api<br/>Express"]
  end
  neon[("Neon<br/>PostgreSQL 18")]

  browser -- "/ and /api/*" --> web
  web -- "rewrite /api/*" --> api
  api -- "HTTP queries (neon-http)" --> neon
  api -- "transactions (pg pool)" --> neon
```

- **One domain for everything.** The browser only talks to the front end's domain. A Vercel rewrite forwards `/api/*` to the API, so the session cookie is first-party: no CORS with credentials and no `SameSite=None` cookies. In development, Vite's proxy does the same job.
- **A monorepo with a shared package.** `packages/shared` holds the Zod schemas for every request and response. The API validates input with them and the front end validates API responses with them, so a contract change breaks the type check on both sides instead of failing at runtime.
- **Two database drivers, each for what it does best.** Most queries go through Neon's HTTP driver, one HTTP request per query (or per atomic batch), which suits serverless functions. The few operations that need an interactive transaction (sign-up, moving a category's expenses before deleting it) use a standard `pg` connection pool.

```
apps/
  web/        React front end (pages, components, TanStack Query hooks, API client)
  api/        Express API (routes, services, Better Auth, Drizzle schema)
packages/
  shared/     Zod schemas, types and date utilities (no React, Express or Drizzle)
drizzle/      SQL migrations generated by drizzle-kit, reviewed and committed
docs/
  plan-v2.md  Migration plan and decision log (in Spanish)
```

## Design decisions

The full reasoning behind each decision, including the alternatives that were ruled out, is in [docs/plan-v2.md](docs/plan-v2.md) (section 10, in Spanish). The main ones:

- **Dates are calendar dates, not instants.** An expense date is a `DATE` column and travels as a `YYYY-MM-DD` string end to end; it is never turned into a JavaScript `Date`. Version 1 had a time zone bug: `new Date("2026-03-01")` is parsed as UTC, so in Buenos Aires (UTC−3) an expense on the 1st showed up in the previous month. "Today" is always decided by the browser, because the servers run in UTC. The date utilities are tested in three time zones.
- **Money is never a float.** Amounts are `numeric(12,2)` in Postgres and strings in the API, validated with a regular expression. The front end formats them with `Intl.NumberFormat` and adds them up in integer cents with `BigInt`.
- **Statistics are computed in SQL.** Totals, percentages, weekly groups and month comparisons are `GROUP BY`, window functions and `generate_series` queries (so days without expenses show up as zero). Each endpoint sends all its queries in one atomic batch, so the total and its breakdown always come from the same snapshot of the data.
- **The database enforces the rules.** Composite foreign keys make it impossible for an expense to point to another user's category. A partial unique index allows only one fallback category per user, and case-insensitive unique names mean "Food" and "food" can't coexist. The API translates the Postgres error codes into clear `409` responses.
- **Every query is scoped to the session's user.** The user id always comes from the session, never from the request body.
- **Sessions, not JWTs.** Better Auth stores sessions in the database, so they can be revoked. It also brings secure cookies, rate limiting and origin checks against CSRF.
- **One demo account per visitor, cleaned up without scheduled jobs.** A shared demo account would let visitors see and overwrite each other's data. Instead, each visit creates an anonymous account (a Better Auth plugin, so it gets the same origin checks and secure cookie as a real sign-in) and fills it with sample data in one transaction. Accounts older than 24 hours are deleted whenever a new demo starts, and a cap on active demos stops anyone from creating them in a loop.
- **UUIDv7 primary keys.** Generated by Postgres 18's `uuidv7()`. They are time-ordered, so the primary key index stays compact as rows are added.
- **Averages over calendar days.** Version 1 divided by "days with expenses", which goes up the fewer days you spend. Version 2 divides by the days in the period (or the days elapsed, for the current month), so months can be compared.

## Running it locally

**Requirements:** Node.js 22 and a [Neon](https://neon.com) project (the free plan is enough) with a `dev` branch for development and a `test` branch for the API tests.

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create `apps/api/.env` from [`apps/api/.env.example`](apps/api/.env.example) with the connection strings of the `dev` branch and a random `BETTER_AUTH_SECRET`. The example file explains each variable and how to generate the secret.

3. Apply the migrations to the `dev` branch:

   ```bash
   npm run db:migrate -w @expense-manager/api
   ```

4. Start the API (port 3000) and the front end (port 5173) in two terminals:

   ```bash
   npm run dev:api
   npm run dev:web
   ```

5. Open http://localhost:5173 and create an account, or click **Probar la demo**.

### Scripts

| Command                                       | What it does                                                    |
| --------------------------------------------- | --------------------------------------------------------------- |
| `npm run dev:web` / `npm run dev:api`         | Start the front end or the API in watch mode                    |
| `npm test`                                    | Run every test (the API tests need `apps/api/.env.test`)        |
| `npm run test:unit`                           | Run the tests that don't need a database (shared and front end) |
| `npm run typecheck`                           | Type check every workspace                                      |
| `npm run lint` / `npm run format:check`       | ESLint and Prettier                                             |
| `npm run build`                               | Build the shared package and the front end                      |
| `npm run db:generate -w @expense-manager/api` | Generate a new migration after changing the Drizzle schema      |
| `npm run db:migrate -w @expense-manager/api`  | Apply pending migrations                                        |

## Testing

- **Shared package:** date and validation utilities, run three times in different time zones (Buenos Aires, UTC and Kiritimati, UTC+14) to catch time zone bugs like the one in version 1.
- **API:** Supertest against the real Express app and a dedicated Neon `test` branch, so the tests exercise the same drivers, SQL, transactions and constraints as production. Migrations are applied automatically before the run, and each test creates and deletes its own users. To run them, create `apps/api/.env.test` from [`apps/api/.env.test.example`](apps/api/.env.test.example).
- **Front end:** React Testing Library with MSW intercepting requests at the network level, so the tests go through the real API client and response validation.
- **CI:** GitHub Actions runs format, lint, type check, build and all the tests on every push and pull request.

## Deployment

Both apps are deployed on Vercel from this repository, each one a project with its own root directory (`apps/web` and `apps/api`). The API runs as a serverless Express app, and the front end is a static build whose [`vercel.json`](apps/web/vercel.json) rewrites `/api/*` to the API and falls back to `index.html` for client-side routes. Production uses its own Neon branch and auth secret. Preview deployments never touch production data.

## History (v1)

Version 1 was a single-page app in vanilla HTML, CSS and JavaScript, with all the data in the browser's `localStorage`. Its code is preserved in the [`v1-vanilla`](https://github.com/MarianoLovisotto/Expense-manager/tree/v1-vanilla) tag. Version 2 keeps its features and its separation of responsibilities (data, logic and UI), and fixes its known bugs: the time zone bug, the first expense with a new name always landing in "others", and an average that rewarded spending on fewer days.

## Roadmap

- Google sign-in.
- Recurring expenses (rent, subscriptions) that appear on their date for you to confirm.
- A "variable spending" average that leaves recurring expenses out.
- Spending trends, custom category colors, filters, data export, budgets and alerts.
- An English version of the interface.

## License

[MIT](LICENSE) © 2026 Mariano Lovisotto
