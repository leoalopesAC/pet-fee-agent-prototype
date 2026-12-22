# AGENTS.md

A guide for anyone changing this repo: people and AI coding agents. The [README](README.md) says what the app is; this file says how to work on it without repeating mistakes we already made.

## The one rule

**The AI reads and writes text. Code makes every decision and every price.**

- Any dollar amount a guest can see comes from `decide()` in `src/agent/policy.ts`, never from a model.
- `write_reply` gets the list of allowed amounts; `check_reply` blocks anything else.
- If a change needs the model to pick, compute or "remember" a number, the change is in the wrong place. Put the logic in `policy.ts` and pass the result to the prompt as a fact.

## Where to make a change

| I want to... | Edit | Then |
|---|---|---|
| Change a pricing or permission rule | `src/agent/policy.ts` | Add a case to `tests/policy.test.mts`, run `pnpm test`, then the AI tests |
| Change what the AI extracts from a message | `UNDERSTAND_SYSTEM` in `src/agent/prompts.ts` and the zod schema in `policy.ts` | Prompt checklist below |
| Change how replies read | `REPLY_SYSTEM` and `GUIDE` in `src/agent/prompts.ts` | Prompt checklist below |
| Add or fix a test case | `src/evals/cases.json` | `pnpm db:seed`, then run the cases |
| Add a model | `src/lib/models.ts` | A full `pnpm test:ai --all` run, so the picker can score it |
| Add a client or booking | `src/db/seed-data.ts` | `pnpm db:seed` |
| Change the database | `src/db/schema.ts` | `pnpm db:generate`, read the SQL in `drizzle/`, then `pnpm db:migrate` |
| Change the screen | `src/components/`; colours, radii and type sizes in `src/app/globals.css` (`@theme`) | `pnpm docs:shots` if the README screenshots changed |

## Checklists

### Changing a prompt

1. Bump `PROMPT_VERSION` and add one line to `PROMPT_CHANGELOG` saying what changed and why. Every run stores the version, so the history stays readable.
2. **Restart `pnpm dev`.** The compiled graph is cached on `globalThis` (`src/server/agent.ts`), so hot reload does not pick up changes to `src/agent/`.
3. Try 3 or 4 messages by hand through the app or `POST /api/chat`.
4. Run every model with one label: `pnpm test:ai --all --label "v7: what changed"`. The default model is picked from the newest label that **all** models finished; a run on one model never changes the default.
5. Read the reply and the judge's note for every FAIL, not just the score. Some failures are the test's fault (see mistakes below).
6. Examples in a prompt must not reuse names or messages from `cases.json`. If they do, the model can copy a test answer, and the score means nothing.

### Changing a rule

1. Write the unit test first in `tests/policy.test.mts`; `pnpm test` runs in milliseconds and needs no network.
2. Remember that `ruleText()` is shown to the AI. Wording there is prompt wording.
3. Run the AI tests: a rule change can change what the reply must say.

### A test case is wrong

1. Fix it in `src/evals/cases.json`, then `pnpm db:seed`.
2. If only the "must not" wording changed: `npx tsx scripts/rejudge-case.mts <id> "<batch label>"` re-grades that case in a batch without calling the agent again.
3. If the expected decision or fee changed, re-grading is not enough: route, decision and fee are scored when the case runs. Run the case again.

### Before every commit

```bash
npx tsc --noEmit && pnpm test && pnpm lint
```

## Mistakes we already made

Each was real. Symptom → cause → fix.

- **A code change has no effect in dev.** → The graph is cached on `globalThis`. → Restart `pnpm dev` after changing anything in `src/agent/`.
- **`export const dynamic` breaks the build.** → `cacheComponents` is on (Next 16). → Put request-time data inside `<Suspense>`, as `src/app/page.tsx` does. Read `node_modules/next/dist/docs/` before writing Next code; this version differs from older docs.
- **"Module not found: ws" (from langsmith).** → LangChain or `pg` got bundled. → Add the package to `serverExternalPackages` in `next.config.ts`.
- **A Tailwind class is ignored** (e.g. `text-white` on an `h2`). → Base CSS outside a layer beats utilities in Tailwind 4. → Base element styles go in `@layer base` in `globals.css`.
- **A decline said "service animals are always welcome".** → It came from two places: the prompt and the rule summary code sends the AI. → Never mention service or support animals unless the guest did; `check_reply` blocks it (`ASSISTANCE` in `policy.ts`). Any text code gives the AI is part of the prompt.
- **The guest got the fallback message instead of an answer.** → In v5 the model wrote "$75, not $20"; code blocks any amount not on the list, twice, then sends the fixed message. → Fix the prompt and the retry feedback; never loosen the check.
- **Four models "failed" a case they got right.** → The case's "must not" rule was too broad (it banned a correct answer). → Read the reply before blaming the model; fix the case and re-grade.
- **The model picker defaulted to the wrong model during a run.** → It read each model's latest run, including half-finished batches. → It now reads the newest batch every model finished (`modelScores()` in `src/server/state.ts`).
- **Database calls fail with `ECONNRESET`.** → The gcloud sign-in behind the Cloud SQL proxy expired. → `gcloud auth login`, then restart `pnpm db:proxy`.
- **Type errors appear inside `.next/` after a config change.** → Next is regenerating its route types. → Restart `pnpm dev`; they go away.

## Data rules

- **Rules are versioned, never edited in place.** Use `savePolicy()` in `src/db/policies.ts`: it deactivates the old row and inserts a new version. Every run stores the version it used, so any past answer can be explained.
- **Seed data is made up.** Don't add real guest names, emails or phone numbers, in seeds, tests or prompts.
- **Costs are measured, not estimated.** Use the usage OpenRouter returns (`src/lib/llm.ts`); don't compute cost from price tables.

## Secrets and deploys

- Keys live in `.env.local` (gitignored) and in Secret Manager on Cloud Run. Never commit them, print them in logs or put them in the Dockerfile. `.env.example` lists every variable.
- Always pass `--project=extenteam-petfee-demo` to `gcloud`. The deploy commands are in the README; env vars and secrets carry over between deploys.
- The hosted app needs `ACCESS_CODE` set. Locally it is unset, so the gate is off.
- One test run of all models costs about $1.50 in OpenRouter credit, and the hosted demo has a daily cap (`DAILY_CAP_USD`). Don't loop test runs.

## Style

- **Words on screen are for a non-technical reader.** Plain sentences: "Asked the owner", not "approval_required". Step details in the trace are read by operations people.
- **Every AI output is parsed with zod.** If parsing fails, the message goes to a person; nothing is guessed.
- **Replies follow Extenteam's voice:** the answer first, one or two short sentences, no filler. Escalations say who has it now.
- **Keep files small and named for what they do;** the repo map in the README should stay true.

The blocks below are written by `next dev`. Leave them as they are; Next rewrites them.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
