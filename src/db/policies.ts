import { and, desc, eq } from "drizzle-orm";
import { db, schema } from ".";
import type { PetPolicy } from "@/agent/policy";
import { CLIENTS, POLICIES } from "./seed-data";

type Row = typeof schema.petPolicies.$inferSelect;
export const toPolicy = (r: Row, clientName: string): PetPolicy & { id: number } => ({
  id: r.id,
  clientId: r.clientId,
  clientName,
  version: r.version,
  petsAllowed: r.petsAllowed,
  allowedSpecies: r.allowedSpecies,
  feeBasis: r.feeBasis,
  feePerPet: r.feePerPet,
  capPerPet: r.capPerPet,
  maxPets: r.maxPets,
  maxDogWeightLb: r.maxDogWeightLb,
  exceptionsTo: r.exceptionsTo,
  discounts: r.discounts,
});

/** The live settings a manager has saved. */
export async function activePolicy(clientId: string) {
  const client = await db.query.clients.findFirst({ where: eq(schema.clients.id, clientId) });
  if (!client) throw new Error(`Unknown client ${clientId}`);
  const row = await db.query.petPolicies.findFirst({
    where: and(eq(schema.petPolicies.clientId, clientId), eq(schema.petPolicies.active, true)),
    orderBy: desc(schema.petPolicies.version),
  });
  if (!row) throw new Error(`No active policy for ${clientId}`);
  return toPolicy(row, client.name);
}

/**
 * The settings the test suite runs against: always version 1 (the seed), never the live
 * edits. Otherwise editing a setting in the demo would make the tests' expected answers wrong.
 */
export async function fixturePolicy(clientId: string) {
  const client = CLIENTS.find((c) => c.id === clientId)!;
  const row = await db.query.petPolicies.findFirst({
    where: and(eq(schema.petPolicies.clientId, clientId), eq(schema.petPolicies.version, 1)),
  });
  if (row) return toPolicy(row, client.name);
  const p = POLICIES.find((x) => x.clientId === clientId)!;
  return { ...p, id: 0, version: 1, clientName: client.name };
}

/** Saving settings = a new version. The old row stays, so past answers stay explainable. */
export async function savePolicy(clientId: string, patch: Partial<PetPolicy>, changedBy: string, changeNote?: string) {
  const current = await activePolicy(clientId);
  return db.transaction(async (tx) => {
    await tx.update(schema.petPolicies).set({ active: false }).where(eq(schema.petPolicies.clientId, clientId));
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- drop the old row's id and the joined client name
    const { id: _id, clientName: _n, version, ...rest } = { ...current, ...patch, clientId };
    const [row] = await tx
      .insert(schema.petPolicies)
      .values({ ...rest, version: version + 1, active: true, changedBy, changeNote })
      .returning();
    return row;
  });
}
