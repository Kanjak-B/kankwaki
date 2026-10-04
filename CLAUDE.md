# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Kankwaki: Next.js 16 / React 19 app that distributes household chores among members. Public read-only planning page (`app/page.tsx`), authenticated admin (`app/admin`), Drizzle ORM on libSQL (local `local.db` file or Turso), Tailwind 4 + shadcn/base-ui components. UI text, errors and docs are in French. Package manager is pnpm.

## Commands

```bash
pnpm dev                 # dev server on :3000
pnpm build / pnpm start
pnpm lint
node node_modules/typescript/bin/tsc --noEmit   # type-check (no script for it)
pnpm test                # = node scripts/test-planning.mjs (single integration test; no test runner/filtering)
pnpm db:generate         # drizzle-kit: generate migration into db/migrations
pnpm db:push             # apply schema to the DB in TURSO_DATABASE_URL (default file:local.db)
pnpm db:clean            # scripts/clean-db.mjs: dry-run by default; --yes wipes planning/absences/journal, --all also members/tasks/config; remote DBs need --remote
pnpm db:setup            # scripts/setup.mjs: create house + admin from .env.local (re-running resets admin password)
node --env-file=.env.local scripts/smoke-http.mjs   # HTTP smoke check against the running local server
```

First-time setup: copy `.env.example` to `.env.local`, then `pnpm db:push`, `pnpm db:setup`, `pnpm dev`, log in at `/admin/login`.

## Architecture

- **Schema** (`db/schema.ts`): `houses` → `members`, `tasks` → `occurrences` (one row per task per daily slot, `position` ≤ `tasks.occurrencesPerDay` is active), `configs` (single row: `startDate`, `generationDays` block size, `mode` FIXED|RANDOM, `active` = planning started), `fixed` (occurrence → member for FIXED mode), `days` (unique per house+date), `assignments` (unique per day+occurrence; denormalizes `taskName`/`label` so history survives task edits).
- **Planning engine** (`services/planning.ts`, `generatePlanning(initial)`): the core business logic, run in a single transaction. It generates planning in whole *blocks* of `generationDays` days. `initial=true` starts the planning (errors if days already exist, then sets `config.active`). `initial=false` is called by the cron: it does nothing until today reaches the last generated day, then creates the next block, catching up on missed blocks. Inserts use `onConflictDoNothing`, so existing days/assignments (including manual corrections) are never overwritten. FIXED mode requires every active slot to have an active fixed owner, otherwise it throws; RANDOM mode shuffles members/slots per day.
- **Trigger paths**: admin server actions in `app/admin/actions.ts` (single `mutate` action dispatching on a `kind` form field, each guarded by `requireAdmin()` and validated with zod) and the cron route `app/api/cron/generate/route.ts` (requires `Authorization: Bearer $CRON_SECRET`; scheduled in `vercel.json` at 22:00 UTC = midnight `Africa/Johannesburg`).
- **Auth** (`lib/auth.ts`): custom, no library. scrypt password hashes in `admins`; session is an HMAC-signed expiry cookie (`admin-session`, 8h) keyed by `AUTH_SECRET` (≥32 chars). Members optionally have a 4–6 digit PIN (`members.pin_hash`, set by the admin) that unlocks a personal view via the signed `member-session` cookie (30 days, `app/member/actions.ts`; failed attempts are rate-limited in process memory).
- **Routes**: public site in the `app/(site)` route group (shared layout + nav; data via `lib/site.ts` `loadSite()`, cached per request): `/` today (`?day=&f=&m=`), `/semaine`, `/classement` (`?p=week|month&d=`), `/connexion`, and the member portal `/moi` (today), `/moi/semaine`, `/moi/stats`, `/moi/reglages` (layout redirects to `/connexion` when logged out; tabs via `components/nav-links.tsx`). Admin: `/admin/login`, `/admin/[section]` with sections `overview|members|tasks|planning|settings|journal` rendered by `app/admin/_sections/*` (list + detail panel selected with `?edit=<id>` / `?new=1`). API: `/api/cron/generate`, `/api/calendar/[token]`, `/api/admin/export`, `/pwa-icon/[size]`. Old `/?view=…` URLs are redirected in `next.config.ts`. Server actions: `app/member/actions.ts`, `app/admin/actions.ts`.
- **Members**: log in with `members.username` (unique, auto-generated from the name, editable by admin and member) + PIN. Each member has **skills** (`skills` table, member × task): they are only assigned / can only take tasks they know; `assertCoverage` forbids leaving an active task with nobody able to do it; legacy tasks without skill rows are opened to all by `ensureSkills`.
- **Distribution** (`services/fairness.ts` `distribute`): eligible members only, never two heavy tasks (weight ≥ 4) to one person the same day, soft daily point cap, least 28-day load, avoids giving the same task as the day before.
- **Public UI** (`app/page.tsx`): one server page with four views, `?view=today|week|ranking|me` plus `day`/`week` params ("me" needs the member session). Interactive bits are client components calling server actions from `app/member/actions.ts` (`toggleDone`, `offerTask`/`takeTask` = « passer la main » pool, self-service absences). Design tokens, light/dark theme and the mobile tab bar live in `app/globals.css`.
- **Fairness & stats** (`services/fairness.ts`, `services/stats.ts`): `distribute()` gives slots (heaviest first, `tasks.weight`) to the least-loaded candidate over the last 28 days, skipping absent members (`absences` table); used by generation, `reshuffle` and `declareAbsence`. Points = weights of done assignments; streak = consecutive fully-done days. `app/api/calendar/[token]` serves a private per-member .ics feed (`members.calendar_token`).
- **Backend guarantees**: `services/sync.ts` (`syncFutureTx`) re-aligns future days with the current config after member/task changes (adds missing slots, drops removed ones, moves tasks off inactive/absent members; done tasks untouched). Member actions use conditional SQL updates (race-safe take/toggle, 7-day edit window). Login/PIN attempts are throttled in the `throttle` table; every notable action is written to `activity` (admin « Journal »). `/api/admin/export` returns a JSON backup. Member icons are lucide keys stored in the historical `members.emoji` column (`icon` in the schema).
- **Admin tooling** (`services/admin.ts`): `removeMember`/`removeTask` redistribute or drop *future* assignments and keep history (the row is deactivated instead of deleted when past assignments exist); `autoFixed` fills the FIXED reference split; `reshuffle` rebalances non-past days. The planning admin page edits assignments inline via `components/auto-submit-select.tsx`.
- **Dates** (`lib/dates.ts`): days are civil `YYYY-MM-DD` strings compared lexicographically; "today" is computed in the house timezone (`houses.timezone`), never the server's.
- **DB access** (`db/index.ts`): lazy singleton `database()`; `closeDatabase()` exists for scripts/tests. In production `TURSO_DATABASE_URL` is required.
- **Tests** (`scripts/test-planning.mjs`): transpiles the TS sources on the fly with the `typescript` package, runs `db/migrations/*.sql` (per `meta/_journal.json`) against an in-memory libSQL DB, and asserts planning rules. If you add a migration or a new module imported by the planning service, this loader resolves `@/` and relative `.ts` / `index.ts` imports only.

Further docs: `doc/historique.md` (commit history, keep it updated after each commit), `doc/cahier-charge.md` (specification), `doc/deploiement.md` (deployment), README (Turso/Vercel, PWA notes: no service worker, no offline mode by design).
