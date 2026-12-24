# GoNoGo

Mobile-first deal management for real estate acquisition agents and their managers.

**Track:** 2 — Agent Deal Pipeline

## Development status

Phase 4: the agent's mobile-first Today dashboard, pipeline and deal detail UI are implemented on top of the database and server-side workflow services. The migration and seed were reported successful locally; live integration verification is pending. The [workflow rules](docs/workflow.md) define transitions, role boundaries, tasks, and deterministic priorities. AI and the manager dashboard are not implemented yet. The original challenge is preserved in [CHALLENGE.md](CHALLENGE.md), with its [track brief](tracks/02-agent-pipeline.md), synthetic data, and submission templates intact.

## Getting started

Prerequisites: Node.js 24.x or 26.x and npm. Older Node releases may fail to load the installed Tailwind CSS dependencies.

```sh
npm install
npm run dev
```

Open http://localhost:3000 for Daniel's daily brief, or http://localhost:3000/pipeline for his deals. Open a deal to edit its next action, stage or notes. The app currently uses a fixed synthetic demo agent; it is not authenticated. The health endpoint at http://localhost:3000/api/health reports application liveness only, not database readiness.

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

No authentication or AI integration is implemented yet. Only synthetic data will be used in the eventual public demo.
