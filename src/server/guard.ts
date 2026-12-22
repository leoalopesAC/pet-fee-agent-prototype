/**
 * Protection for the public link: an access code, a per-visitor message limit, and a daily spending cap.
 * The cap is checked before every AI call, from the real costs stored on each run.
 */
import { cookies } from "next/headers";
import { createHash, randomUUID } from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";

const ACCESS_COOKIE = "pf_access";
const VISITOR_COOKIE = "pf_visitor";
const hash = (s: string) => createHash("sha256").update(`pet-fee-demo:${s}`).digest("hex");

export const LIMITS = {
  messagesPerHour: Number(process.env.MESSAGES_PER_HOUR ?? 60),
  dailyCapUsd: Number(process.env.DAILY_CAP_USD ?? 3),
};

export async function hasAccess() {
  const code = process.env.ACCESS_CODE;
  if (!code) return true; // local development
  const jar = await cookies();
  return jar.get(ACCESS_COOKIE)?.value === hash(code);
}

export async function grantAccess(attempt: string) {
  const code = process.env.ACCESS_CODE;
  if (code && attempt.trim().toLowerCase() !== code.toLowerCase()) return false;
  const jar = await cookies();
  const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/" };
  jar.set(ACCESS_COOKIE, hash(code ?? ""), opts);
  if (!jar.get(VISITOR_COOKIE)) jar.set(VISITOR_COOKIE, randomUUID(), opts);
  return true;
}

export async function visitorId() {
  const jar = await cookies();
  return jar.get(VISITOR_COOKIE)?.value ?? "anonymous";
}

export class GuardError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/** Throws a GuardError with a plain message if this visitor or the whole demo has hit a limit. */
export async function checkLimits(visitor: string) {
  if (!(await hasAccess())) throw new GuardError("Enter the access code first.", 401);
  const hourAgo = new Date(Date.now() - 3600_000);
  const [mine] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.runs)
    .where(and(eq(schema.runs.visitorId, visitor), eq(schema.runs.source, "chat"), gte(schema.runs.createdAt, hourAgo)));
  if (mine.n >= LIMITS.messagesPerHour) throw new GuardError(`You've sent ${LIMITS.messagesPerHour} messages this hour, the demo's limit. Try again in a bit.`, 429);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const [spent] = await db
    .select({ usd: sql<number>`coalesce(sum(cost_usd), 0)::float` })
    .from(schema.runs)
    .where(and(eq(schema.runs.source, "chat"), gte(schema.runs.createdAt, today)));
  if (spent.usd >= LIMITS.dailyCapUsd) throw new GuardError(`The demo reached today's AI spending cap ($${LIMITS.dailyCapUsd}). It resets at midnight UTC.`, 429);
}
