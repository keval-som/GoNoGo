# AI Log

## Tools I used

- **ChatGPT/Codex:** researched the real estate workflow, discussed product and architecture choices, implemented the monorepo, iterated on the UI and business logic, wrote tests, diagnosed errors and documented deployment. I chose the direction and reviewed the changes in the running application.
- **Claude Haiku 5.5 (Anthropic API):** the app's optional Quick Update interpreter. It turns synthetic agent notes into structured, reviewable recommendations. It does not decide task urgency or save changes autonomously.

## Three prompts that mattered

1. **"The website has to be mobile first ... within 30 seconds he can get a gist of everything that he needs to know."** I wanted an agent's morning check-in, not another spreadsheet. I used the resulting risk-first Today screen and kept the full pipeline separate.
2. **"Keep the provisions for [AI determining rules] ... don't implement it ... just have AI help interpret the unstructured notes."** I chose explicit urgency rules over a model-generated ranking. AI became a targeted note interpreter, with manual entry as a fallback.
3. **"It only adds a note in next action and date ... it lacks flexibility ... when I enter a prompt I also want it to update the stage and offer details."** I tested the first Quick Update and found that it repeated the note rather than helping me act. I asked for a richer review: blockers, alternative next steps, completion evidence, stage and financial terms, and a draft follow-up. Approved changes are validated and saved together; I kept the offer and signed contract amount distinct.

## Where the AI was wrong

The first AI feature largely paraphrased the raw note into a task and date. I caught this by entering realistic deal updates in the UI: new information, such as a revised offer or change of stage, was not reflected in the proposed update. I expanded the response schema and review form and checked that the server—not the model—enforces the transition rules. When I tested a $240k revised-offer note on an under-contract deal, I also recognized that an offer and an agreed contract are different; an ambiguous note should not silently replace signed terms.

A separate AI-assisted deployment issue surfaced on Vercel: the local build worked with hoisted TypeScript dependencies, but the deployment did not. I fixed the web workspace's direct development dependencies and lockfile rather than assuming a successful local build proved deployment was ready.

## How I verified the work

- Tests check stage transitions, offer/contract requirements, terminal deals, role boundaries, time-based attention, manager totals, AI output validation and usage-budget failure paths.
- In a live local test using the synthetic 2765 Walnut Dr deal, I reviewed a Claude suggestion, approved a $125k offer and December 28 follow-up, and advanced Evaluation to Offer & Negotiation. A refresh preserved the note, stage, task and history. The manager count changed from 8 to 7 in Evaluation and 8 to 9 in Negotiation; replacing the $147k list price with the offer reduced the pipeline value by $22k.
- I checked a 390px mobile layout, a denied agent route for another agent's deal, and the Vercel deployment. The [workflow verification notes](docs/workflow.md#verification) distinguish tests and live checks from untested scenarios.

## What I did without AI

I chose the agent-first mobile experience, the Vercel-only hosting constraint, Neon after considering SQLite, the boundaries of the AI feature, and the decision to defer authentication in the synthetic demo. I tested the experience, challenged suggestions that were not useful, and recorded the walkthrough. I would not delegate domain judgments, security boundaries, financial-term changes or deployment verification to AI without review.

## Full history

- ChatGPT/Codex development conversation: [shared chat history](https://chatgpt.com/share/6b2db938-daa4-83ea-abaa-387c59fa3161).
- Claude API: used within GoNoGo, not as a separate coding chat. Request/response behavior is implemented in [`packages/server/src/quick-update.ts`](packages/server/src/quick-update.ts); synthetic approved updates are recorded in deal history. Full raw model interactions are not retained by the app. Include available screenshots or transcript of runtime testing with the submission.
