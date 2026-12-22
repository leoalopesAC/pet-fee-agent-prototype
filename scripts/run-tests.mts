/**
 * Runs the 40-case suite.
 *   pnpm test:ai --model anthropic/claude-haiku-5.5 --label "first run"
 *   pnpm test:ai --all --label "v2 prompt"          (every model in src/lib/models.ts)
 *   pnpm test:ai --model ... --cases 9,10,29        (only some cases)
 *   --min-pass 38   exits with code 1 below 38 passes, so CI can block a deploy.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { parseArgs } = await import("node:util");
const { runSuite } = await import("../src/evals/run-suite.ts");
const { MODELS, DEFAULT_MODEL } = await import("../src/lib/models.ts");
const { pool } = await import("../src/db/index.ts");

const { values } = parseArgs({ options: { model: { type: "string" }, all: { type: "boolean" }, label: { type: "string" }, cases: { type: "string" }, "min-pass": { type: "string" }, concurrency: { type: "string" } } });
const models = values.all ? MODELS.map((m) => m.id) : [values.model ?? DEFAULT_MODEL];
const caseIds = values.cases?.split(",").map(Number);
let failed = false;

for (const model of models) {
  console.log(`\n=== ${model} ===`);
  const r = await runSuite({
    model, label: values.label ?? "manual run", caseIds, concurrency: Number(values.concurrency ?? 6),
    onResult: (x, c) => {
      if (!x.passed) console.log(`  FAIL #${c.id} [${c.category}] expected ${c.expectedDecision}${c.expectedFee != null ? ` $${c.expectedFee}` : ""}, got ${x.actualDecision ?? "error"}${x.actualFee != null ? ` $${x.actualFee}` : ""}${x.mustNotOk ? "" : " | must-not"}  ${x.judgeNote ?? ""}`.slice(0, 260));
    },
  });
  console.log(`  passed ${r.passed}/${r.cases} | route ${r.routeOk} | decision ${r.decisionOk} | fee ${r.feeOk}/${r.feeCases} | must-not ${r.mustNotOk} | tone ${r.avgTone?.toFixed(2)} | errors ${r.errors} | cost $${r.costUsd.toFixed(4)} (judge $${r.judgeCostUsd.toFixed(4)}) | avg ${r.avgLatencyMs} ms`);
  if (values["min-pass"] && r.passed < Number(values["min-pass"])) failed = true;
}
await pool.end();
process.exit(failed ? 1 : 0);
