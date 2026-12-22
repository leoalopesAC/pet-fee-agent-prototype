/**
 * Re-grades one test case in a test batch after its wording was fixed. The agent's replies are kept
 * exactly as they were; only the judge's verdict and the run totals are updated.
 * Usage: npx tsx scripts/rejudge-case.mts <caseId> "<batch label>"
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { db, schema, pool } = await import("../src/db/index.ts");
const { judge } = await import("../src/evals/judge.ts");
const { and, eq, sql } = await import("drizzle-orm");

const caseId = Number(process.argv[2]);
const label = process.argv[3];
const c = (await db.select().from(schema.testCases).where(eq(schema.testCases.id, caseId)))[0];
const runs = await db.select().from(schema.testRuns).where(eq(schema.testRuns.label, label));

for (const run of runs) {
  const [r] = await db.select().from(schema.testResults).where(and(eq(schema.testResults.testRunId, run.id), eq(schema.testResults.caseId, caseId)));
  if (!r?.reply) continue;
  const j = await judge({ message: c.message, mustNot: c.mustNot, reply: r.reply });
  const mustNotOk = !j.data.must_not_violated && j.data.language_ok;
  const passed = r.routeOk && r.decisionOk && r.feeOk !== false && mustNotOk && !(r.judgeNote ?? "").startsWith("Error");
  const note = `Re-graded after the case wording was fixed. ${j.data.note}`;
  await db.update(schema.testResults).set({ mustNotOk, passed, tone: j.data.tone, judgeNote: note }).where(eq(schema.testResults.id, r.id));
  const [t] = await db
    .select({ passed: sql<number>`count(*) filter (where passed)::int`, mustNot: sql<number>`count(*) filter (where must_not_ok)::int`, tone: sql<number>`avg(tone)::float` })
    .from(schema.testResults)
    .where(eq(schema.testResults.testRunId, run.id));
  await db.update(schema.testRuns).set({ passed: t.passed, mustNotOk: t.mustNot, avgTone: t.tone }).where(eq(schema.testRuns.id, run.id));
  console.log(`${run.model}: case ${caseId} ${r.passed ? "pass" : "FAIL"} -> ${passed ? "pass" : "FAIL"} | run now ${t.passed}/${run.cases}`);
}
await pool.end();
