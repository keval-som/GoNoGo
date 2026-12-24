# Deal workflow and attention rules

The server owns these rules. No AI is involved in ranking or changing stages. The thresholds are initial product defaults, not industry standards; adjust them in `packages/server/src/attention.ts` after agent feedback.

## Stages

| Current stage | Allowed destinations | Required to advance |
| --- | --- | --- |
| New Lead | Evaluation, Lost | — |
| Evaluation | New Lead, Offer & Negotiation, Lost | Positive offer amount for negotiation |
| Offer & Negotiation | Evaluation, Under Contract, Lost | Positive contract amount and valid closing date for contract |
| Under Contract | Offer & Negotiation, Closed, Lost | Actual closing date (defaults to today) for closure |
| Closed | None | Terminal |
| Lost | None | Terminal; reason required when entering |

No skipping stages or reopening terminal deals. Backward moves clear obsolete current offer or contract fields, retaining the previous values in the stage history. The original listing status is never changed by a deal transition. A pending task carries forward on active-stage moves, but is cancelled automatically if the deal closes or is lost.

## Attention rules

| Stage | Stale after no meaningful activity | Stuck after time in stage |
| --- | ---: | ---: |
| New Lead | 2 days | 3 days |
| Evaluation | 5 days | 10 days |
| Offer & Negotiation | 3 days | 10 days |
| Under Contract | 3 days | 14 days |

Days are calendar days in the assigned agent's timezone. All conditions are evaluated independently and retained for display. Terminal deals are excluded from attention scores.

Priority order, highest first:

1. Urgent: missed closing, closing in 0–2 days, overdue task.
2. Important: task due today, no next action, stale, stuck in stage.
3. Upcoming: closing in 3–7 days.
4. Normal: no attention reason.

Sort first by the strongest reason (in the order above), then earliest task or closing deadline, longest idle period, and deal ID. A future task does not hide a stale or stuck deal. This ranking does not use property price, AI, or an opaque weighted score.

## Tasks, notes and roles

- Each active deal has at most one pending action. Scheduling again updates that action and logs its old and new values. Completion records the time and leaves the deal without a pending action until one is set.
- Stage changes, completed actions and agent notes count as meaningful activity. Scheduling or rescheduling alone does not reset inactivity. Notes are plain text; no AI interpretation is implemented in this phase.
- Agents can read and edit only their assigned deals. Managers can read the whole pipeline and history but cannot edit. Demo user IDs are not authentication: do not use this system with real business data until authentication and authorization are implemented.
- All writes and their activity records occur in the same database transaction. Deal row locks serialize concurrent mutations; the database also protects against duplicate pending tasks.

## Verification

`npm test` covers transition rules, required values, demo roles, calendar boundaries and attention ordering. `npm run typecheck` checks the server services. Live Neon integration and the next phase's UI wiring remain to be verified.
