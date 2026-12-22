import { Command } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, pool, schema } from "@/db";
import { activePolicy } from "@/db/policies";
import { buildGraph, PROMPT_VERSION, type AgentState, type ManagerAnswer, type Step } from "@/agent/graph";
import { StructuredOutputError, type Usage } from "@/lib/llm";
import type { Decision, Understanding } from "@/agent/policy";

/** The chat uses the live settings (activePolicy), and keeps paused graphs in Postgres so an approval survives restarts. */
const g = globalThis as unknown as { __graph?: Promise<ReturnType<typeof buildGraph>> };
function graph() {
  return (g.__graph ??= (async () => {
    const saver = new PostgresSaver(pool);
    await saver.setup();
    return buildGraph(activePolicy, saver);
  })());
}

export type Approval = { proposedFee: number | null; breakdown: string | null; reasons: string[]; summary: string };
export type ChatResult = {
  runId: string;
  reply: string;
  decision: Decision["type"] | "handoff";
  fee: number | null;
  steps: Step[];
  usage: Usage;
  latencyMs: number;
  model: string;
  policyVersion: number | null;
  waiting: Approval | null;
};

const HANDOFF = "Thanks for your message! A member of our team will get back to you shortly.";
type Interrupted = AgentState & { __interrupt__?: { value: unknown }[] };

export async function runChat(args: { clientId: string; bookingId: string; nights: number; message: string; model: string; visitorId: string }): Promise<ChatResult> {
  const threadId = `chat-${randomUUID()}`;
  const t = Date.now();
  const config = { configurable: { thread_id: threadId } };
  let s: Interrupted | null = null;
  let handoff: Step | null = null;
  try {
    s = (await (await graph()).invoke({ clientId: args.clientId, nights: args.nights, message: args.message, model: args.model }, config)) as Interrupted;
  } catch (e) {
    // Broken AI output or a provider error: never guess, hand the message to a person.
    const why = e instanceof StructuredOutputError ? "The AI's output didn't match the required format twice." : `The AI provider failed (${e instanceof Error ? e.message.slice(0, 120) : "unknown error"}).`;
    handoff = { node: "handoff", kind: "code", title: "Handed to a person", detail: `${why} The guest gets a holding message; nothing was decided.`, ms: Date.now() - t, ok: false };
    const snap = await (await graph()).getState(config).catch(() => null);
    s = (snap?.values as Interrupted) ?? null;
  }
  const latencyMs = Date.now() - t;
  const waiting = (s?.__interrupt__?.[0]?.value as Approval | undefined) ?? null;
  const steps = [...(s?.steps ?? []), ...(handoff ? [handoff] : [])];
  const reply = handoff ? HANDOFF : (s?.replies?.at(-1) ?? HANDOFF);
  const usage = s?.usage ?? { calls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, ms: 0 };
  const decision = handoff ? "handoff" : (s?.decision?.type ?? "handoff");
  const [run] = await db
    .insert(schema.runs)
    .values({
      threadId, source: "chat", clientId: args.clientId, bookingId: args.bookingId, visitorId: args.visitorId, policyId: s?.policy?.id ?? null, nights: args.nights,
      guestMessage: args.message, model: args.model, promptVersion: PROMPT_VERSION, understanding: s?.understanding ?? null,
      decision, fee: s?.decision?.fee ?? null, reply, steps,
      status: handoff ? "error" : waiting ? "waiting_manager" : "done", error: handoff?.detail,
      inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, costUsd: usage.costUsd, latencyMs,
    })
    .returning({ id: schema.runs.id });
  return { runId: run.id, reply, decision, fee: s?.decision?.fee ?? null, steps, usage, latencyMs, model: args.model, policyVersion: s?.policy?.version ?? null, waiting };
}

/** Why the manager was asked, as a short key. Used to group decisions into settings suggestions. */
function reasonType(d: Decision, u: Understanding): string {
  const failed = d.checks.filter((c) => !c.ok).map((c) => c.label);
  if (u.animals.some((a) => a.role === "emotional_support")) return "emotional_support";
  if (failed.some((l) => l.startsWith("Species"))) return `species:${u.animals.find((a) => a.role === "pet")?.species ?? "other"}`;
  if (failed.some((l) => l.startsWith("Number of pets"))) return "over_max_pets";
  if (failed.some((l) => l.startsWith("Dog weight"))) return "dog_weight";
  if (u.asks_for_discount) return "discount";
  return "other";
}

export async function resumeChat(args: { runId: string; answer: ManagerAnswer }): Promise<ChatResult> {
  const run = await db.query.runs.findFirst({ where: eq(schema.runs.id, args.runId) });
  if (!run || run.status !== "waiting_manager") throw new Error("This request is not waiting for a manager.");
  const t = Date.now();
  const config = { configurable: { thread_id: run.threadId } };
  const s = (await (await graph()).invoke(new Command({ resume: args.answer }), config)) as AgentState;
  const latencyMs = run.latencyMs + (Date.now() - t);
  const fee = args.answer.action === "decline" ? null : args.answer.action === "counter" ? (args.answer.amount ?? null) : (s.decision?.fee ?? null);
  const reply = s.replies.at(-1)!;
  await db
    .update(schema.runs)
    .set({ status: "done", reply, fee, steps: s.steps, inputTokens: s.usage.inputTokens, outputTokens: s.usage.outputTokens, costUsd: s.usage.costUsd, latencyMs })
    .where(eq(schema.runs.id, run.id));
  await db.insert(schema.managerDecisions).values({
    runId: run.id, clientId: run.clientId, action: args.answer.action, amount: args.answer.action === "counter" ? args.answer.amount : (s.decision?.fee ?? null),
    reasonType: s.decision && s.understanding ? reasonType(s.decision, s.understanding) : "other", note: args.answer.note,
  });
  return { runId: run.id, reply, decision: "approval", fee, steps: s.steps, usage: s.usage, latencyMs, model: run.model, policyVersion: s.policy?.version ?? null, waiting: null };
}
