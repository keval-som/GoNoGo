# GoNoGo

Mobile-first deal management for real estate acquisition agents and their managers.

**Track:** 2 — Agent Deal Pipeline

## Development status

Phase 6: the mobile-first agent workspace, read-only manager dashboard and review-before-save Quick Update are implemented. Live agent reads were verified locally; database writes and live AI requests still require integration verification. The [workflow rules](docs/workflow.md) define transitions, role boundaries, tasks, deterministic priorities and manager metrics. The original challenge is preserved in [CHALLENGE.md](CHALLENGE.md), with its [track brief](tracks/02-agent-pipeline.md), synthetic data, and submission templates intact.

## Getting started

Prerequisites: Node.js 24.x or 26.x and npm. Older Node releases may fail to load the installed Tailwind CSS dependencies.

```sh
npm install
npm run dev
```

Open http://localhost:3000 for Daniel's daily brief, or http://localhost:3000/pipeline for his deals. Open a deal to edit its next action, stage or notes. Choose Manager view to see Priya's read-only team overview at http://localhost:3000/manager. The app uses fixed synthetic demo identities; it is not authenticated. The health endpoint at http://localhost:3000/api/health reports application liveness only, not database readiness.

### Database setup

Set `DATABASE_URL` to your Neon PostgreSQL connection string in `apps/web/.env.local`. Use a password-based connection string with pooling enabled. Do not commit this file.

From the repository root, after installing dependencies, generate the initial migration (if not already generated), apply migrations, and seed the demo data:

```sh
npm run db:generate -- --name=initial
npm run db:migrate
npm run db:seed
```

The seed uses stable identifiers and preserves existing rows on reruns. Apply migrations only to the intended GoNoGo database. With the app running, `/api/properties` should return the 30 synthetic properties after seeding.

```sh
npm run build
npm run start
npm run lint
npm run typecheck
npm test
```

## Architecture

- `apps/web`: Next.js App Router, React, TypeScript, Tailwind CSS, and API routes.
- `packages/server`: business services, workflow, and attention rules.
- `packages/shared`: common types and constants.
- `packages/database`: Drizzle schema, Neon connection, migrations, and seed scripts.
- `data`: original synthetic properties; unchanged.

Deployment target: one Vercel project with `apps/web` as its Root Directory and access to the repository's shared workspace packages. Import the existing GitHub repository. Use the Next.js framework preset. Set a password-based `DATABASE_URL` in the Vercel project and `apps/web/.env.local`; never commit credentials or prefix them with `NEXT_PUBLIC_`.

### Optional AI suggestions

Create an API key in [Google AI Studio](https://aistudio.google.com/api-keys) using a project on the free tier with billing disabled. Add `GEMINI_API_KEY` to `apps/web/.env.local` and restart the dev server. Flash-Lite interprets a note only when the agent requests a suggestion; no AI call occurs when saving an update. The original note is saved, not the AI summary. Manual entry remains available without the key or if the provider is unavailable.

For Vercel, optionally configure the same server-side variable. This demo is unauthenticated, so anyone with access can request suggestions and use the project's quota. Keep billing disabled, use only synthetic notes (free-tier API inputs may be used by Google to improve its products), and leave the key unset on public deployments if quota abuse is a concern. No credentials belong in source control or `NEXT_PUBLIC_` variables.

No authentication is implemented yet. Only synthetic data will be used in the public demo.
