# Decision Log

## The user and the problem, in my own words

Daniel is a real estate agent managing many deals at different stages. He needs to know which action will move each deal forward without piecing together messages and spreadsheets; Priya needs to see where the team is stuck without asking for updates. Success means Daniel understands his day in about 30 seconds and Priya can inspect the same underlying deal history.

## Five decisions I made

1. **Decision:** Mobile-first Today brief with urgent, important and upcoming groups. **Options:** Spreadsheet-style table, stage board as the homepage, or a prioritized task list. **Why:** An agent checking between appointments needs the next action first; the full pipeline is still available.
2. **Decision:** Five lifecycle stages (New Lead, Evaluation, Offer & Negotiation, Under Contract, Closed) plus Lost. **Options:** Many CRM stages or a small process-based model. **Why:** Each transition corresponds to a meaningful business event and required information. Allow one-step reversals and record history, but do not skip or silently reopen stages.
3. **Decision:** Deterministic attention rules and an AI note copilot. **Options:** AI ranks deals, fixed global deadlines, or explainable stage-specific rules with AI only for language. **Why:** Missed closings and follow-ups should take precedence consistently; the agent should be able to review natural-language suggestions rather than trust automatic edits.
4. **Decision:** Next.js/React on Node.js with a modular npm workspace, separating UI, shared types, server logic and database code. **Options:** React with separately hosted Express, or an integrated full-stack app. **Why:** One development command and one deployment, with domain logic testable independently of React.
5. **Decision:** Vercel plus Neon PostgreSQL and Drizzle. **Options:** Local SQLite, a separately hosted backend/database, Supabase, or Neon through Vercel. **Why:** SQLite on a serverless local filesystem is unsuitable for shared durable data. Neon offers a managed persistent PostgreSQL database while keeping the hosting setup small and relational transactions available.

## Assumptions

- Each active deal has one primary next step, with a date, and a single assigned agent. If teams work in parallel, add multiple assigned tasks and role-aware collaboration.
- A new lead goes stale sooner than evaluation; stale and stuck are separate signals. Thresholds are initial product choices, not verified industry benchmarks. Validate with real agents and tune after feedback. Demo dates use Eastern Time.
- Offer, contract and list prices mean different things. Manager totals are nominal pipeline values, not expected profit or probability-weighted revenue. Real customer workflows may need counteroffer history, commissions and contractual contingencies.

## What I cut

I deliberately omitted authentication, external CRM/listing synchronization, outbound messaging, automatic AI priority ranking and a complex reporting system. Fixed synthetic demo identities let me concentrate on a complete, persistent agent-to-manager workflow within the challenge. Authentication and authorization would be mandatory before real customer use.

## What broke

- The original Tailwind build failed with a CommonJS/ES module loading error under the older Node runtime. I aligned the project with supported Node 24/26 releases and reran the build.
- The initial Vercel build exposed missing direct web-workspace TypeScript dependencies. I added the dependencies and updated the lockfile, then deployed and checked the live application.
- AI suggestions were too close to the original note and missed meaningful deal changes. I expanded the structured review and kept workflow validation deterministic. I also standardized demo date handling on Eastern Time to avoid local-date inconsistencies.

## Hosting and cost

Vercel hosts the full-stack app; Neon PostgreSQL stores the synthetic deal data. The intended cost is $0/month for hosting/database within free allowances, with separately billed Claude API usage. At 1,000 users, the unauthenticated demo and shared AI quota/API credits are the first limits; database connection/compute quotas and Vercel execution limits would also need measuring. The default shared quota is 10 attempts per UTC day and 100 overall, with a temporary demo override. It is not a monetary spending limit.

## If I had one more week

1. Add real authentication, tenant/agent-scoped authorization, per-user rate limits and audit identities so the product can safely handle actual accounts.
2. Add reminders and notification preferences for overdue actions and upcoming closings, with delivery retries and opt-outs.
3. Validate stage and attention thresholds with agents, improve offer/counteroffer history and add browser tests for the high-risk workflows and redeployment persistence.
