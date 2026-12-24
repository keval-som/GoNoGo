# Deal workflow and attention rules

The server owns these rules. AI can recommend changes for review, but only the agent can approve them; priority and permitted transitions remain deterministic. The thresholds are initial product defaults, not industry standards; adjust them in `packages/server/src/attention.ts` after agent feedback.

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

Days are calendar days in the assigned agent's timezone. All three demo identities use Eastern Time (`America/New_York`), including daylight saving. Date-only task/closing deadlines remain calendar dates and stored timestamps remain absolute instants. All conditions are evaluated independently and retained for display. Terminal deals are excluded from attention scores.

Priority order, highest first:

1. Urgent: missed closing, closing in 0–2 days, overdue task.
2. Important: task due today, no next action, stale, stuck in stage.
3. Upcoming: closing in 3–7 days.
4. Normal: no attention reason.

Sort first by the strongest reason (in the order above), then earliest task or closing deadline, longest idle period, and deal ID. A future task does not hide a stale or stuck deal. This ranking does not use property price, AI, or an opaque weighted score.

## Tasks, notes and roles

- Each active deal has at most one pending action. Scheduling again updates that action and logs its old and new values. Completion records the time and leaves the deal without a pending action until one is set.
- Stage changes, completed actions and agent notes count as meaningful activity. Scheduling or rescheduling alone does not reset inactivity. Notes are stored as plain text.
- Quick Update saves the original note, optional explicit completion of the current action, optional new action/date, and optional reviewed stage/terms change in one transaction. With neither task option selected, the pending task is unchanged unless a terminal stage is approved. Same-stage edits support a revised agent offer during negotiation and confirmed contract amount or closing date under contract. Stage age changes only when the stage actually changes. A seller counteroffer is not the agent's offer.
- The copilot receives the current stage, terms, pending action, local calendar date, timezone, and up to six recent activity descriptions (500 characters each). It extracts developments and blockers, suggests up to three alternative actions (only one may be scheduled), distinguishes stated deadlines from recommended ones, and recommends completion or a stage/terms update when supported by the new note. The agent chooses and edits recommendations before saving. Follow-up drafts can be copied or edited but are never sent or stored automatically. Manual updates work without AI; priority is unchanged.
- Agents can read and edit only their assigned deals. Managers can read the whole pipeline and history but cannot edit. Demo user IDs are not authentication: do not use this system with real business data until authentication and authorization are implemented.
- All writes and their activity records occur in the same database transaction. Deal row locks serialize concurrent mutations; the database also protects against duplicate pending tasks.

## Verification

`npm test` covers transition rules, required values, demo roles, calendar boundaries, attention ordering and manager summary reconciliation. `npm run typecheck` checks the server services. Agent reads have been verified in the live local app; persistent writes remain to be verified.

## Manager overview

- Priya can see all 30 synthetic deals, stage counts and nominal deal value, including terminal outcomes. The active pipeline total excludes closed and lost deals. For leads/evaluation, value is original list price; negotiation uses the offer; under contract and closed use the contract amount; lost uses the last available contract, offer, or list price. These are deal values, not projected company revenue or a probability-weighted forecast.
- Stuck and overdue counts use the same stage/time rules as the agent view, counting each applicable deal once. Manager intervention means urgent closing, overdue task, missing next action, stale or stuck; a routine action due today alone is not a management risk.
- Agent workload shows active, urgent, stuck and overdue counts for each agent with assigned deals. Stage and agent filters lead to read-only deal details and the activity timeline. Demo role navigation is not authentication.
