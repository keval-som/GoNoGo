# GoNoGo

Mobile-first deal management for real estate acquisition agents and their managers.

**Track:** 2 — Agent Deal Pipeline

## Development status

Phase 1: Next.js application foundation. Database, workflow, AI, and manager dashboard are not implemented yet. The original challenge is preserved in [CHALLENGE.md](CHALLENGE.md), with its [track brief](tracks/02-agent-pipeline.md), synthetic data, and submission templates intact.

## Getting started

Prerequisites: Node.js 24.x or 26.x and npm. Older Node releases may fail to load the installed Tailwind CSS dependencies.

```sh
npm install
npm run dev
```

Open http://localhost:3000. The health endpoint at http://localhost:3000/api/health reports application liveness only, not database readiness.

```sh
npm run build
npm run start
npm run lint
npm run typecheck
npm test
```

## Architecture

- `apps/web`: Next.js App Router, React, TypeScript, Tailwind CSS, and API routes.
- `packages/server`: business services (initially process liveness).
- `packages/shared`: common types and constants.
- `packages/database`: reserved for Drizzle schema and Neon connection in Phase 2.
- `data`: original synthetic properties; unchanged.

Deployment target: one Vercel project with `apps/web` as its Root Directory and access to the repository's shared workspace packages. Import the GitHub repository after the scaffold is committed and pushed. Use the Next.js framework preset. The initial application needs no secrets. For Phase 2, set `DATABASE_URL` in the Vercel project and `apps/web/.env.local`; never commit credentials or prefix them with `NEXT_PUBLIC_`.

No authentication, database persistence, or AI integration is implemented in this phase. Only synthetic data will be used in the eventual public demo.
