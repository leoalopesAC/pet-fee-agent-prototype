/** Dumps test results to JSON for the spreadsheet export (scripts/xlsx_add_results.py). */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { db, schema, pool } = await import("../src/db/index.ts");
const { desc, eq, inArray } = await import("drizzle-orm");
const { MODELS } = await import("../src/lib/models.ts");
const { PROMPT_CHANGELOG } = await import("../src/agent/prompts.ts");
const { writeFileSync } = await import("node:fs");

const all = await db.select().from(schema.testRuns).orderBy(desc(schema.testRuns.startedAt));
const cases0 = await db.select().from(schema.testCases);
const full = all.filter((r) => r.finishedAt && r.cases >= 40);
const latest = MODELS.map((m) => full.find((r) => r.model === m.id && r.cases === cases0.length) ?? full.find((r) => r.model === m.id)).filter(Boolean) as typeof full;
const results = latest.length ? await db.select().from(schema.testResults).where(inArray(schema.testResults.testRunId, latest.map((r) => r.id))) : [];
const cases = await db.select().from(schema.testCases).orderBy(schema.testCases.id);
const out = {
  models: MODELS,
  latest: latest.map((r) => ({ ...r, label: r.label })),
  history: full.slice().reverse(),
  results,
  cases,
  changelog: PROMPT_CHANGELOG,
};
writeFileSync(process.argv[2] ?? "results.json", JSON.stringify(out, null, 1));
console.log(`exported ${latest.length} models, ${results.length} results, ${full.length} history rows`);
await pool.end();
