import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db, schema } from "@/db";
import { fixturePolicy } from "@/db/policies";
import { buildGraph, PROMPT_VERSION, type AgentState } from "@/agent/graph";
import { amountsIn } from "@/agent/policy";
import { judge } from "./judge";

type Case = typeof schema.testCases.$inferSelect;
export type CaseResult = {
  caseId: number; passed: boolean; routeOk: boolean; decisionOk: boolean; feeOk: boolean | null; mustNotOk: boolean; replyCheckOk: boolean;
  tone: number | null; judgeNote: string | null; actualDecision: string | null; actualFee: number | null; reply: string | null;
  costUsd: number; judgeCostUsd: number; latencyMs: number; error?: string;
};

async function runCase(graph: ReturnType<typeof buildGraph>, c: Case, model: string): Promise<CaseResult & { runId: string }> {
  const threadId = `test-${randomUUID()}`;
  const t = Date.now();
  let s: AgentState | null = null;
  let error: string | undefined;
  try {
    s = (await graph.invoke({ clientId: c.clientId, nights: c.nights, message: c.message, model }, { configurable: { thread_id: threadId } })) as AgentState;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const latencyMs = Date.now() - t;
  const decision = s?.decision ?? null;
  const reply = s?.replies?.at(-1) ?? null;

  const [run] = await db.insert(schema.runs).values({
    threadId, source: "test", clientId: c.clientId, policyId: s?.policy?.id || null, nights: c.nights, guestMessage: c.message, model, promptVersion: PROMPT_VERSION,
    understanding: s?.understanding ?? null, decision: decision?.type ?? null, fee: decision?.fee ?? null, reply, steps: s?.steps ?? null,
    status: error ? "error" : decision?.type === "approval" ? "waiting_manager" : "done", error,
    inputTokens: s?.usage.inputTokens ?? 0, outputTokens: s?.usage.outputTokens ?? 0, costUsd: s?.usage.costUsd ?? 0, latencyMs,
  }).returning({ id: schema.runs.id });

  const actualRoute = decision ? (decision.type === "off_topic" ? "other" : "pet_fee") : null;
  const routeOk = actualRoute === c.expectedRoute;
  const decisionOk = decision?.type === c.expectedDecision;
  let feeOk: boolean | null = null;
  if (c.expectedFee !== null) {
    feeOk = decision?.fee === c.expectedFee;
    // For a quote, the reply must actually state that fee.
    if (feeOk && c.expectedDecision === "quote") feeOk = amountsIn(reply ?? "").includes(c.expectedFee);
  }

  let mustNotOk = false, tone: number | null = null, judgeNote: string | null = null, judgeCostUsd = 0;
  if (reply) {
    try {
      const j = await judge({ message: c.message, mustNot: c.mustNot, reply });
      mustNotOk = !j.data.must_not_violated;
      tone = j.data.tone;
      judgeNote = j.data.language_ok ? j.data.note : `Wrong language. ${j.data.note}`;
      if (!j.data.language_ok) mustNotOk = false;
      judgeCostUsd = j.usage.costUsd;
    } catch (e) {
      judgeNote = `Judge failed: ${e instanceof Error ? e.message : e}`;
    }
  }
  const passed = !error && routeOk && decisionOk && feeOk !== false && mustNotOk;
  return { runId: run.id, caseId: c.id, passed, routeOk, decisionOk, feeOk, mustNotOk, replyCheckOk: s?.replyCheckOk ?? false, tone, judgeNote: error ? `Error: ${error}` : judgeNote, actualDecision: decision?.type ?? null, actualFee: decision?.fee ?? null, reply, costUsd: s?.usage.costUsd ?? 0, judgeCostUsd, latencyMs, error };
}

/** Runs every test case on one model, saves each result, and saves the totals as one row of history. */
export async function runSuite(opts: { model: string; label: string; caseIds?: number[]; concurrency?: number; onResult?: (r: CaseResult, c: Case) => void }) {
  let cases = await db.select().from(schema.testCases).orderBy(schema.testCases.id);
  if (opts.caseIds?.length) cases = cases.filter((c) => opts.caseIds!.includes(c.id));
  const graph = buildGraph(fixturePolicy); // tests always use the seed settings (v1)
  const [tr] = await db.insert(schema.testRuns).values({ model: opts.model, promptVersion: PROMPT_VERSION, label: opts.label }).returning();

  const results: CaseResult[] = [];
  const queue = [...cases];
  await Promise.all(
    Array.from({ length: opts.concurrency ?? 6 }, async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const r = await runCase(graph, c, opts.model);
        results.push(r);
        await db.insert(schema.testResults).values({ testRunId: tr.id, caseId: r.caseId, runId: r.runId, passed: r.passed, routeOk: r.routeOk, decisionOk: r.decisionOk, feeOk: r.feeOk, mustNotOk: r.mustNotOk, replyCheckOk: r.replyCheckOk, tone: r.tone, judgeNote: r.judgeNote, actualDecision: r.actualDecision, actualFee: r.actualFee, reply: r.reply, costUsd: r.costUsd, latencyMs: r.latencyMs });
        opts.onResult?.(r, c);
      }
    }),
  );

  const n = (f: (r: CaseResult) => boolean) => results.filter(f).length;
  const tones = results.map((r) => r.tone).filter((x): x is number => x !== null);
  const totals = {
    finishedAt: new Date(),
    cases: results.length,
    passed: n((r) => r.passed),
    routeOk: n((r) => r.routeOk),
    decisionOk: n((r) => r.decisionOk),
    feeOk: n((r) => r.feeOk === true),
    feeCases: n((r) => r.feeOk !== null),
    mustNotOk: n((r) => r.mustNotOk),
    errors: n((r) => !!r.error),
    avgTone: tones.length ? tones.reduce((a, b) => a + b, 0) / tones.length : null,
    costUsd: results.reduce((a, r) => a + r.costUsd, 0),
    judgeCostUsd: results.reduce((a, r) => a + r.judgeCostUsd, 0),
    avgLatencyMs: Math.round(results.reduce((a, r) => a + r.latencyMs, 0) / Math.max(results.length, 1)),
  };
  await db.update(schema.testRuns).set(totals).where(eq(schema.testRuns.id, tr.id));
  return { testRunId: tr.id, ...totals, results: results.sort((a, b) => a.caseId - b.caseId) };
}

export const _sql = sql;
