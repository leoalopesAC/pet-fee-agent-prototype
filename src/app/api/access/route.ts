import { z } from "zod";
import { grantAccess, GuardError } from "@/server/guard";
import { handler } from "@/server/http";

export const POST = handler(
  async (req) => {
    const { code } = z.object({ code: z.string().max(100) }).parse(await req.json());
    if (!(await grantAccess(code))) throw new GuardError("That code isn't right.", 401);
    return { ok: true };
  },
  { open: true },
);
