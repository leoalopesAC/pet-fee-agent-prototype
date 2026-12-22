import { z } from "zod";
import { handler } from "@/server/http";
import { savePolicy, activePolicy } from "@/db/policies";
import { policyVersions } from "@/server/state";
import { SPECIES } from "@/agent/policy";

const Patch = z.object({
  petsAllowed: z.boolean(),
  allowedSpecies: z.array(z.enum(SPECIES)).max(8),
  feeBasis: z.enum(["per_stay", "per_night"]),
  feePerPet: z.number().int().min(0).max(1000),
  capPerPet: z.number().int().min(0).max(5000).nullable(),
  maxPets: z.number().int().min(0).max(10),
  maxDogWeightLb: z.number().int().min(0).max(300).nullable(),
  exceptionsTo: z.enum(["owner", "auto_decline"]),
  discounts: z.enum(["ask_owner", "never"]),
});

export const GET = handler(async (req) => {
  const clientId = new URL(req.url).searchParams.get("clientId") ?? "";
  return { versions: await policyVersions(clientId) };
});

/** Saving settings creates a new version; the old one is kept so past answers stay explainable. */
export const POST = handler(async (req) => {
  const body = z.object({ clientId: z.string(), patch: Patch, note: z.string().trim().max(200).optional() }).parse(await req.json());
  const patch = { ...body.patch, capPerPet: body.patch.capPerPet || null, maxDogWeightLb: body.patch.maxDogWeightLb || null };
  await savePolicy(body.clientId, patch, "demo visitor", body.note || undefined);
  return { policy: await activePolicy(body.clientId), versions: await policyVersions(body.clientId) };
});
