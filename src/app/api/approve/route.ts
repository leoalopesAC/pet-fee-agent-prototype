import { z } from "zod";
import { checkLimits, visitorId } from "@/server/guard";
import { handler } from "@/server/http";
import { resumeChat } from "@/server/agent";

export const maxDuration = 60;

const Body = z.object({
  runId: z.string().uuid(),
  action: z.enum(["approve", "counter", "decline"]),
  amount: z.number().int().min(0).max(5000).optional(),
  note: z.string().trim().max(300).optional(),
});

/** The manager's tap on the approval card. Resumes the paused LangGraph run. */
export const POST = handler(async (req) => {
  const { runId, ...answer } = Body.parse(await req.json());
  if (answer.action === "counter" && answer.amount === undefined) throw new Error("A counter-offer needs an amount.");
  await checkLimits(await visitorId());
  return resumeChat({ runId, answer });
});
