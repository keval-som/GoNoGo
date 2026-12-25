# GoNoGo

A mobile-first deal pipeline that helps real estate acquisition agents know what needs attention today and gives their managers visibility without a status meeting.

- **Live URL:** [GoNoGo](https://go-no-go-mocha.vercel.app/)
- **Track:** [2 - Agent Deal Pipeline](tracks/02-agent-pipeline.md)
- **Video walkthrough:** [Watch on YouTube](https://youtu.be/XxxMVN-qbFg)

## The problem

An agent juggling dozens of property deals can lose track of follow-ups, contract deadlines and stalled negotiations when updates live in spreadsheets and messages. A manager has to ask for status instead of seeing where intervention is needed. GoNoGo brings the next action, deal stage, terms and history together so the agent can know what to do in about 30 seconds.

## What I built

1. Open [Today](https://go-no-go-mocha.vercel.app/). Daniel's daily brief highlights urgent deadlines, overdue actions, stale deals and upcoming closings. Expand a group to see more.
2. Open [Pipeline](https://go-no-go-mocha.vercel.app/pipeline) to browse his deals by stage. Open a deal to see property information, current terms, the next action and activity history.
3. Add a note, schedule or complete an action, or change the deal stage. The server checks required terms and allowed transitions. Saving records the update and its history in Neon.
4. Use **Quick Update** to turn an unstructured note into suggested next actions, dates, stage or terms changes, blockers and a follow-up draft. Review and edit the suggestions before saving. It also works manually without AI.
5. Switch to [Manager](https://go-no-go-mocha.vercel.app/manager) to see Priya's read-only team overview: stage counts and values, stuck deals, overdue actions and agent workload. Drill into a deal to see its history.

No login is required for this synthetic demo. The initial dataset contains 30 properties from the challenge with realistic stages, tasks and outcomes; two demo agents have assigned deals. The database preserves subsequent updates across refreshes. Deal values are nominal list, offer or contract amounts according to stage, not forecast revenue.

## Key decisions

See the [decision log](DECISION_LOG.md) and [workflow rules](docs/workflow.md) for the full rationale.

- **Today first:** prioritize actionable deadlines and risks instead of making a busy agent read the entire pipeline.
- **Rules for urgency, AI for language:** deterministic stage-specific rules are explainable and testable. Claude interprets notes, but the agent reviews every suggested mutation.
- **One deployment, persistent database:** a modular Next.js monorepo and Neon PostgreSQL avoid a separate backend host and keep the demo simple to run.

## Architecture

```text
Mobile / desktop browser
       |
Next.js on Vercel (React UI + server actions)
       |
packages/server (workflow, attention, manager and Quick Update)
       |                         |
packages/database (Drizzle)     Claude API (optional, server-side)
       |
Neon PostgreSQL (deals, tasks, history, usage)
```

| Location | Responsibility |
| --- | --- |
| `apps/web` | Next.js App Router, React, TypeScript, Tailwind CSS, server actions and API routes |
| `packages/server` | Workflow, deterministic attention, manager aggregation, AI interpretation and usage budget |
| `packages/shared` | Shared domain types and constants |
| `packages/database` | Drizzle schema, Neon connection, migrations and seed |
| `data` | Original synthetic challenge properties |
| `tests` | Domain, seed, API health and AI behavior tests |

Hosting: Vercel and Neon through the Vercel Marketplace. The intended demo hosting/database cost is $0/month within their free-tier allowances; Claude API usage is billed separately and is not necessarily free. One Vercel project uses `apps/web` as its Root Directory with access to the monorepo packages, the Next.js preset and Node.js 24.x or 26.x.

## Running locally

Prerequisites: Git, Node.js 24.x or 26.x, npm, and a Neon PostgreSQL database. Older Node releases can fail with the installed Tailwind dependencies.

```sh
git clone https://github.com/keval-som/GoNoGo.git
cd GoNoGo
npm ci
```

Repository access is required because it is private. Create `apps/web/.env.local` from the root [`.env.example`](.env.example). On PowerShell: `Copy-Item .env.example apps/web/.env.local`.

| Environment variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required: your password-based Neon PostgreSQL connection string, preferably pooled |
| `ANTHROPIC_API_KEY` | Optional: enables Claude suggestions |
| `AI_LIMITS_DISABLED` | Optional: `false` (default); temporary demo override `true` |

Never commit real values or expose them using `NEXT_PUBLIC_` variables. Apply the checked-in migrations to your own database, seed it, and run the app from the repository root:

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:3000`. The stable seed identifiers preserve existing demo rows on reruns. `/api/health` reports app liveness; `/api/properties` should return the 30 synthetic properties after seeding.

For Vercel, import the repository, select `apps/web` as the root, configure the same server-side environment variables, and apply migrations to the intended database before deployment. Do not seed production business data into this demo.

## Tests

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

Final checks on December 24, 2026: 40/40 tests passed, type checking and production build passed, and lint found no errors (one existing PostCSS warning). Vitest covers permitted and invalid stage transitions, required financial terms, task and note rules, deterministic attention and Eastern Time calendar boundaries, manager reconciliation, seed data, demo role checks, AI suggestion validation and provider/budget failure paths. Local integration checks also verified a reviewed Claude suggestion, persistence after refresh, the manager's matching update, and mobile layout at 390px. See [workflow verification](docs/workflow.md#verification) for the scope and limitations of those checks.

## AI usage

[AI log](AI_LOG.md) documents the development workflow, key prompts, mistakes and verification. Full interaction history: [ChatGPT/Codex development conversation](https://chatgpt.com/share/6b2db938-daa4-83ea-abaa-387c59fa3161).

Claude Haiku 5.5 interprets a note on demand with bounded deal context (stage, terms, pending task, local date/timezone and up to six recent activities). Suggestions are structured and editable; the server validates the approved update. No message is automatically sent, and priority never depends on AI. The original note and approved changes are saved together.

## Known limitations

- Demo identities are fixed, not authenticated. Agent assignment and manager read-only behavior are enforced in application logic, but anyone who can reach the public demo can act as Daniel. Only synthetic data should be used.
- Staleness thresholds are initial product assumptions rather than validated industry standards. One pending next action per active deal keeps the workflow simple; reminders, integrations and multi-task scheduling are not implemented.
- AI suggestions can misunderstand a note or be unavailable. Manual updates remain usable. The shared default cap is 10 attempts per UTC day and 100 total per database, including failures. `AI_LIMITS_DISABLED=true` temporarily bypasses caps but still records attempts. Never leave an uncapped public demo with a paid API key; use provider-side spend controls where available and restore limits after recording/testing. These are request caps, not dollar caps.
- Automated tests do not cover every browser path or a full deployment/redeployment lifecycle. Production data is stored outside Vercel in Neon; a controlled redeploy persistence test has not been recorded.

Original [challenge](CHALLENGE.md), [track brief](tracks/02-agent-pipeline.md), [templates](templates/) and source data are preserved. See [submission details](SUBMISSION.md).
