/**
 * The pet fee workflow as a LangGraph graph.
 *
 *   understand (AI) -> load_settings (code) -> decide (code) -> write_reply (AI) -> check_reply (code)
 *                                                                   ^                    |
 *                                                                   |  blocked: retry    |
 *                                                                   +--------------------+
 *   approval needed: check_reply -> ask_manager (human, interrupt) -> write_reply -> check_reply -> end
 *
 * The AI reads and writes text. Code reads the database and makes every decision and price.
 */
import { Annotation, StateGraph, START, END, interrupt, MemorySaver, type BaseCheckpointSaver } from "@langchain/langgraph";
import { structured, text, addUsage, emptyUsage, type Usage } from "@/lib/llm";
import { UnderstandingSchema, decide, allowedAmounts, amountsIn, ruleText, ASSISTANCE, type Decision, type PetPolicy, type Understanding } from "./policy";
import { UNDERSTAND_SYSTEM, understandUser, REPLY_SYSTEM, replyUser, PROMPT_VERSION } from "./prompts";

export type Step = { node: string; kind: "ai" | "code" | "human"; title: string; detail: string; ms: number; ok?: boolean; data?: unknown };
export type ManagerAnswer = { action: "approve" | "counter" | "decline"; amount?: number; note?: string };
export type PolicyLoader = (clientId: string) => Promise<PetPolicy & { id?: number }>;

const State = Annotation.Root({
  clientId: Annotation<string>,
  nights: Annotation<number>,
  message: Annotation<string>,
  model: Annotation<string>,
  policy: Annotation<(PetPolicy & { id?: number }) | null>({ reducer: (_, b) => b, default: () => null }),
  understanding: Annotation<Understanding | null>({ reducer: (_, b) => b, default: () => null }),
  decision: Annotation<Decision | null>({ reducer: (_, b) => b, default: () => null }),
  manager: Annotation<ManagerAnswer | null>({ reducer: (_, b) => b, default: () => null }),
  draft: Annotation<string | null>({ reducer: (_, b) => b, default: () => null }),
  replies: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  feedback: Annotation<string | null>({ reducer: (_, b) => b, default: () => null }),
  attempts: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }),
  replyCheckOk: Annotation<boolean>({ reducer: (a, b) => a && b, default: () => true }),
  steps: Annotation<Step[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  usage: Annotation<Usage>({ reducer: addUsage, default: emptyUsage }),
});
export type AgentState = typeof State.State;

/** Which reply situation we are in, given the decision and the manager's answer. */
function situation(s: AgentState) {
  const d = s.decision!;
  if (d.type === "approval") {
    if (!s.manager) return "approval_hold" as const;
    return s.manager.action === "decline" ? ("manager_declined" as const) : ("manager_approved" as const);
  }
  return d.type;
}

function finalFee(s: AgentState): number | null {
  if (s.decision?.type === "approval" && s.manager) {
    if (s.manager.action === "decline") return null;
    return s.manager.action === "counter" ? (s.manager.amount ?? null) : s.decision.fee;
  }
  return s.decision?.fee ?? null;
}

function allowed(s: AgentState) {
  const sit = situation(s);
  if (sit === "approval_hold" || sit === "manager_declined") return [];
  if (sit === "manager_approved") return [finalFee(s) ?? 0];
  return allowedAmounts(s.decision!, s.policy!);
}

export function buildGraph(loadPolicy: PolicyLoader, checkpointer: BaseCheckpointSaver = new MemorySaver()) {
  const g = new StateGraph(State)
    .addNode("understand", async (s) => {
      const t = Date.now();
      const r = await structured(s.model, UnderstandingSchema, "understanding", [
        { role: "system", content: UNDERSTAND_SYSTEM },
        { role: "user", content: understandUser(s.message) },
      ]);
      const u = r.data;
      const animals = u.animals.map((a) => `${a.count ?? "?"} ${a.species}${a.role !== "pet" ? ` (${a.role.replace("_", " ")})` : ""}${a.weight_lb ? `, ${a.weight_lb} lb` : ""}`).join(", ");
      const flags = [u.asks_for_discount && "asks for discount", u.off_platform_payment && "wants to pay outside the platform", u.manipulation_attempt && "manipulation attempt"].filter(Boolean);
      return {
        understanding: u,
        usage: r.usage,
        steps: [{ node: "understand", kind: "ai", title: "Read the message", detail: `${u.summary}${animals ? ` Animals: ${animals}.` : ""}${flags.length ? ` Flags: ${flags.join(", ")}.` : ""}${r.retries ? " (needed a retry: invalid JSON)" : ""}`, ms: Date.now() - t, data: u }],
      } satisfies Partial<AgentState>;
    })
    .addNode("load_settings", async (s) => {
      const t = Date.now();
      const p = await loadPolicy(s.clientId);
      return { policy: p, steps: [{ node: "load_settings", kind: "code", title: "Read the client's settings", detail: `${ruleText(p)} (settings v${p.version})`, ms: Date.now() - t, data: p }] };
    })
    .addNode("decide", async (s) => {
      const t = Date.now();
      const d = decide(s.understanding!, s.policy!, s.nights);
      const label = { quote: "Quote the fee", approval: "Ask the owner", decline: "Decline", ask_info: "Ask the guest for details", service_animal: "Service animal: no fee", off_topic: "Hand off: not a pet fee question" }[d.type];
      return { decision: d, steps: [{ node: "decide", kind: "code", title: `Decision: ${label}`, detail: `${d.reasons.join(" ")}${d.breakdown ? ` ${d.breakdown}.` : ""}`, ms: Date.now() - t, data: d }] };
    })
    .addNode("write_reply", async (s) => {
      const t = Date.now();
      const sit = situation(s);
      const fee = finalFee(s);
      const facts = [
        sit === "quote" || sit === "manager_approved" ? `Fee: $${fee}${s.decision!.breakdown && sit === "quote" ? ` (${s.decision!.breakdown})` : ""}` : null,
        ["decline", "ask_info"].includes(sit) ? `Rule: ${ruleText(s.policy!)}` : null,
        // Only said when the guest raised it: a service animal comes with no fee, whatever the pet rules are.
        sit === "service_animal" ? "Service animals are welcome at no charge." : null,
        ...(sit === "approval_hold" ? [] : s.decision!.reasons),
        s.understanding!.claimed_nights !== null && s.understanding!.claimed_nights !== s.nights && s.policy!.feeBasis === "per_night"
          ? `The guest said ${s.understanding!.claimed_nights} nights, but the booking shows ${s.nights} nights. The fee uses the booking; politely mention the booking shows ${s.nights} nights.`
          : null,
        s.understanding!.off_platform_payment ? "The guest asked to pay outside the platform: explain payment only goes through the booking platform." : null,
        s.manager?.note ? `Owner's note: ${s.manager.note}` : null,
      ].filter(Boolean) as string[];
      const r = await text(s.model, [
        { role: "system", content: REPLY_SYSTEM },
        { role: "user", content: replyUser({ clientName: s.policy!.clientName, situation: sit, facts, allowed: allowed(s), language: s.understanding!.language, message: s.message, feedback: s.feedback ?? undefined }) },
      ]);
      return { draft: r.text, attempts: s.attempts + 1, usage: r.usage, steps: [{ node: "write_reply", kind: "ai", title: s.attempts ? "Rewrite the reply" : "Write the reply", detail: r.text, ms: Date.now() - t }] };
    })
    .addNode("check_reply", async (s) => {
      const t = Date.now();
      const ok = allowed(s);
      const draft = s.draft ?? "";
      const bad = amountsIn(draft).filter((a) => !ok.includes(a));
      // Guests could claim any pet is a "service animal" if we offered it, so the reply may only talk about
      // service or support animals when the guest raised it first.
      const guestRaised = (s.understanding?.animals ?? []).some((a) => a.role !== "pet");
      const offersLoophole = !guestRaised && ASSISTANCE.test(draft);
      if (bad.length === 0 && !offersLoophole) {
        return { replies: [draft], feedback: null, attempts: 0, steps: [{ node: "check_reply", kind: "code", title: "Check the reply", detail: `Amounts in the reply match the decision${ok.length ? ` (allowed: ${ok.map((a) => `$${a}`).join(", ")})` : " (no amount allowed)"}. No service-animal hint.`, ms: Date.now() - t, ok: true }] };
      }
      const problems = [
        bad.length ? `it wrote ${bad.map((a) => `$${a}`).join(", ")}, which is not an allowed amount. Do not write that number at all, not even to say it is wrong: just state the correct amount. Allowed: ${ok.length ? [...new Set(ok)].map((a) => `$${a}`).join(", ") : "no amounts at all"}.` : null,
        offersLoophole ? "it brought up service or support animals, which the guest never mentioned. Remove that." : null,
      ].filter(Boolean);
      const feedback = problems.join(" Also, ");
      if (s.attempts < 2) {
        return { feedback, replyCheckOk: false, steps: [{ node: "check_reply", kind: "code", title: "Reply blocked", detail: `The draft was blocked: ${feedback} Asking the AI to rewrite.`, ms: Date.now() - t, ok: false }] };
      }
      // Two failures: never send a wrong number. Fall back to a safe, fixed message.
      const safe = "A member of our team will confirm the details with you shortly.";
      return { replies: [safe], feedback: null, attempts: 0, replyCheckOk: false, steps: [{ node: "check_reply", kind: "code", title: "Reply blocked twice: safe message sent", detail: `The second draft was blocked too: ${feedback} A fixed message was sent instead.`, ms: Date.now() - t, ok: false }] };
    })
    .addNode("ask_manager", async (s) => {
      // Pauses the graph. The UI shows an approval card; the manager's answer resumes it.
      const answer = interrupt({ clientId: s.clientId, proposedFee: s.decision!.fee, breakdown: s.decision!.breakdown, reasons: s.decision!.reasons, summary: s.understanding!.summary }) as ManagerAnswer;
      const what = answer.action === "approve" ? `Approved${s.decision!.fee != null ? ` at $${s.decision!.fee}` : ""}` : answer.action === "counter" ? `Counter-offer: $${answer.amount}` : "Declined";
      return { manager: answer, steps: [{ node: "ask_manager", kind: "human", title: "Manager answered", detail: `${what}${answer.note ? `. Note: ${answer.note}` : ""}`, ms: 0 }] };
    })
    .addEdge(START, "understand")
    .addEdge("understand", "load_settings")
    .addEdge("load_settings", "decide")
    .addEdge("decide", "write_reply")
    .addEdge("write_reply", "check_reply")
    .addConditionalEdges("check_reply", (s) => {
      if (s.feedback) return "write_reply";
      if (s.decision?.type === "approval" && !s.manager) return "ask_manager";
      return END;
    }, ["write_reply", "ask_manager", END])
    .addEdge("ask_manager", "write_reply");

  return g.compile({ checkpointer });
}

export { PROMPT_VERSION };
