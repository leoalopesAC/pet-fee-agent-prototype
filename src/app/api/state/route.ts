import { handler } from "@/server/http";
import { loadState } from "@/server/state";

export const GET = handler(async () => loadState());
