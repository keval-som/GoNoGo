# GoNoGo

Mobile-first deal management for real estate acquisition agents and their managers.

**Track:** 2 — Agent Deal Pipeline

## Development status

Phases 8–9: the mobile-first workspace now prioritizes fewer visible actions, provides a compact AI review and labels pipeline prices by their meaning. The server reserves a shared AI usage budget before each provider request. Local end-to-end testing in Phase 7 verified a live Claude suggestion, persistence to Neon and manager reconciliation. The quota migration must be applied before live AI testing; production deployment remains unverified. The [workflow rules](docs/workflow.md) define transitions, role boundaries, tasks, deterministic priorities and manager metrics. The original challenge is preserved in [CHALLENGE.md](CHALLENGE.md), with its [track brief](tracks/02-agent-pipeline.md), synthetic data, and submission templates intact.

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

Use a developer API key from the [Claude Console](https://platform.claude.com/). Add `ANTHROPIC_API_KEY` to `apps/web/.env.local` and restart the dev server. Claude Haiku 5.5 reviews the new note with the current deal stage, terms, pending task and six recent activities only when the agent requests analysis. It suggests developments, blockers, alternative actions, possible completion and stage/terms changes, and a copyable follow-up draft. The agent selects and edits changes before saving; only the original note and approved changes persist. Manual entry remains available without the key or if the provider is unavailable.

Run `npm run db:migrate` on existing demo databases to update the three demo user timezones to Eastern Time (`America/New_York`). This data migration does not change existing due dates, closing dates or timestamp values.

Apply `npm run db:migrate` again to create the shared `ai_usage` quota table. Each configured database permits up to 10 AI attempts per UTC calendar day and 100 attempts total, including failed provider requests. All callers and deployments sharing that database share the same budget; it does not reset on restart or redeployment. An unavailable quota table or exhausted budget blocks AI requests, not manual updates. No IP addresses or notes are stored in the quota table.

For a temporary demo, set `AI_LIMITS_DISABLED=true` in `apps/web/.env.local` or the Vercel environment. Attempts are still recorded, but neither request cap is enforced. Remove the variable or set it to `false` after recording; prior usage is retained. Do not leave an uncapped public deployment running with a paid API key.

Claude API requests may incur charges; these request limits are not a monetary spending cap. Disable automatic credit reload, check available API credits and use a provider-side spending limit if available. Leave the API key unset on public Vercel deployments unless you explicitly choose to expose the limited AI demo. Anyone with access can exhaust the shared quota or edit Daniel's synthetic deals; real business data must not be used. No credentials belong in source control or `NEXT_PUBLIC_` variables.

No authentication is implemented yet. Only synthetic data will be used in the public demo.
