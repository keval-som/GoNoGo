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
- The mobile brief initially shows the three highest-priority urgent deals and two from other attention groups, with the remainder expandable. The AI review prefills an editable stage and terms proposal when supported by the note, then shows the recommended action; alternative actions, evidence and the draft are expandable. A revised agent offer and signed contract terms may be reviewed together when advancing from negotiation to under contract. Nothing persists until the agent saves. Editing an analyzed note clears its reviewed selections. Pipeline cards label the list price, offer or contract amount rather than showing an unlabeled price.
- Before a provider request, the server reserves one attempt using an atomic conditional PostgreSQL upsert. The shared budget is normally 10 attempts per UTC day and 100 attempts total per database; failed calls count and are not automatically retried. A temporary server-only `AI_LIMITS_DISABLED=true` override keeps recording attempts without enforcing either cap. A missing quota table, database failure or enforced exhausted limit blocks analysis but leaves manual entry available. This limits requests rather than guaranteeing a dollar cost or preventing all demo abuse.
- Agents can read and edit only their assigned deals. Managers can read the whole pipeline and history but cannot edit. Demo user IDs are not authentication: do not use this system with real business data until authentication and authorization are implemented.
- All writes and their activity records occur in the same database transaction. Deal row locks serialize concurrent mutations; the database also protects against duplicate pending tasks.

## Verification

`npm test` covers transition rules, required values, demo roles, calendar boundaries, attention ordering and manager summary reconciliation. On December 24, 2026, all 32 tests passed, as did `npm run typecheck` and `npm run build`. Lint reported no errors and one existing warning in the PostCSS configuration.

Local integration verification used one synthetic deal (2765 Walnut Dr) and one live Claude analysis. The agent reviewed the suggested completion of the repair-estimate task, selected a December 28 follow-up, and approved advancing from Evaluation to Offer & Negotiation with a $125,000 offer. Before approval the deal remained unchanged. After saving and refreshing, the note, completion, next action, terms and stage history persisted with Eastern Time activity timestamps. The manager's read-only view reflected the same update: Evaluation 8 to 7, Offer & Negotiation 8 to 9, stuck deals 5 to 4, and intervention 13 to 12. The active nominal pipeline value decreased from $7,925,600 to $7,903,600 because the $125,000 offer replaced the $147,000 list price in the roll-up. The update remains in the demo database. No communication was sent.

The deal detail was checked at a 390px mobile viewport without horizontal overflow. Other live mutation paths, provider failure scenarios and the Vercel deployment were not exercised in this test.

Phase 8–9 checks: 37 automated tests pass, including mocked quota exhaustion, quota database failure, provider failure and validation before reserving an attempt. Type checking and production build pass; lint retains the existing PostCSS warning. The live app at 390px showed the expandable urgent list, quick-update form, manager risk-first layout and labeled pipeline prices. Navigating to Alex's deal using Daniel's agent route returned 404. The quota migration was generated but could not be applied from the restricted terminal; live quota behavior and the revised AI review with a real response remain to be verified after migration. No additional provider request or deal mutation was performed.

## Manager overview

- Priya can see all 30 synthetic deals, stage counts and nominal deal value, including terminal outcomes. The active pipeline total excludes closed and lost deals. For leads/evaluation, value is original list price; negotiation uses the offer; under contract and closed use the contract amount; lost uses the last available contract, offer, or list price. These are deal values, not projected company revenue or a probability-weighted forecast.
- Stuck and overdue counts use the same stage/time rules as the agent view, counting each applicable deal once. Manager intervention means urgent closing, overdue task, missing next action, stale or stuck; a routine action due today alone is not a management risk.
- Agent workload shows active, urgent, stuck and overdue counts for each agent with assigned deals. Stage and agent filters lead to read-only deal details and the activity timeline. Demo role navigation is not authentication.
