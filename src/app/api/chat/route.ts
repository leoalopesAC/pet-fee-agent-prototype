import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { checkLimits, visitorId, GuardError } from "@/server/guard";
import { handler } from "@/server/http";
import { runChat } from "@/server/agent";
import { modelInfo } from "@/lib/models";

export const maxDuration = 60;

const Body = z.object({
  clientId: z.string(),
  bookingId: z.string(),
  nights: z.number().int().min(1).max(60),
  message: z.string().trim().min(1).max(600),
  model: z.string(),
});

export const POST = handler(async (req) => {
  const body = Body.parse(await req.json());
  if (!modelInfo(body.model)) throw new GuardError("Unknown model.", 400);
  const booking = await db.query.bookings.findFirst({ where: eq(schema.bookings.id, body.bookingId) });
  if (!booking || booking.clientId !== body.clientId) throw new GuardError("Unknown booking.", 400);
  const visitor = await visitorId();
  await checkLimits(visitor);
  return runChat({ ...body, visitorId: visitor });
});
