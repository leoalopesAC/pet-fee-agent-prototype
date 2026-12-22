import { NextResponse } from "next/server";
import { GuardError, hasAccess } from "./guard";

/** Wraps a route handler: access check, and errors as plain JSON messages the UI can show. */
export function handler<T>(fn: (req: Request) => Promise<T>, opts: { open?: boolean } = {}) {
  return async (req: Request) => {
    try {
      if (!opts.open && !(await hasAccess())) throw new GuardError("Enter the access code first.", 401);
      return NextResponse.json(await fn(req));
    } catch (e) {
      const status = e instanceof GuardError ? e.status : 500;
      const message = e instanceof Error ? e.message : "Something went wrong.";
      if (status === 500) console.error(e);
      return NextResponse.json({ error: message }, { status });
    }
  };
}
