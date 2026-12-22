# Pet fee agent: prototype

A prototype of one Extenteam workflow: a guest asks to bring a pet, and the agent answers with the right fee for that property manager, asks the manager when the rules don't cover it, and refuses manipulation.

Prototype by Leo Lopes. Not an Extenteam product; the clients are made up.

## The idea in one line
**The AI reads and writes text. Code reads the database and makes every decision and price.** Change a client's settings and the same guest message gets a different, correct answer. A cheap model can make a reply less polished, but it can never give away a fee.

## How it works

```
guest message
  -> understand     (AI)    fixed fields: animals, count, weight, discount request, manipulation flag, language
  -> load_settings  (code)  the client's pet policy from Postgres (versioned)
  -> decide         (code)  quote / ask manager / decline / ask guest / service animal / hand off
  -> write_reply    (AI)    told the decision and the only amounts it may mention
  -> check_reply    (code)  blocks any amount that isn't allowed; one rewrite, then a safe fixed message
  -> ask_manager    (human) LangGraph interrupt: the approval card, then the final reply
```

- `src/agent/policy.ts`: the rules. Pure functions, unit tested (`pnpm test`).
- `src/agent/graph.ts`: the LangGraph graph.
- `src/agent/prompts.ts`: prompts, versioned (`PROMPT_VERSION` + changelog).
- `src/db/schema.ts`: Drizzle schema. Settings are versioned rows; every run stores the settings version, model and prompt version it used.
- `src/evals/`: the 40-case test suite, the scorer and the AI judge.

## Tests
- `pnpm test`: deterministic tests for the rules (no AI, milliseconds).
- `pnpm test:ai --all --label "what changed"`: runs the 40 cases on every model and saves the result as one row of history.
  Scoring is mostly exact (route, decision, fee). The AI judge (always Claude Sonnet 5.6, so every model gets the same grader) only grades tone, language and the "must not" rule.
- `--min-pass 38` makes it exit with an error below 38/40, so it can block a deploy in CI.

## Models
All models go through OpenRouter (`@langchain/openrouter`), so switching is a string. Every model is called the same way: JSON Schema output validated with zod, no sampling parameters. Cost is what OpenRouter reports per call.

Production note: guest messages are personal data. Through OpenRouter, restrict providers to ones with acceptable data policies (`provider.data_collection: "deny"`, an allow-list), or call the providers directly.

## Run it
Hosted on Google Cloud (Cloud Run + Cloud SQL Postgres). For local work:
```
pnpm db:proxy        # Cloud SQL Auth Proxy on localhost:5433
pnpm db:migrate && pnpm db:seed
pnpm dev
```
`.env.local` needs `OPENROUTER_API_KEY` and `DB_PASSWORD`.
