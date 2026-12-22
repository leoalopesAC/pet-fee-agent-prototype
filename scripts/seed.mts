import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { db, schema, pool } = await import("../src/db/index.ts");
const { CLIENTS, POLICIES, BOOKINGS } = await import("../src/db/seed-data.ts");
const cases = (await import("../src/evals/cases.json", { with: { type: "json" } })).default as (typeof schema.testCases.$inferInsert)[];
const { sql } = await import("drizzle-orm");

for (const c of CLIENTS) await db.insert(schema.clients).values(c).onConflictDoUpdate({ target: schema.clients.id, set: c });
for (const p of POLICIES) {
  const exists = await db.execute(sql`select 1 from pet_policies where client_id = ${p.clientId} and version = 1`);
  if (!exists.rows.length) await db.insert(schema.petPolicies).values({ ...p, version: 1, active: true, changedBy: "seed" });
}
for (const b of BOOKINGS) await db.insert(schema.bookings).values(b).onConflictDoUpdate({ target: schema.bookings.id, set: b });
for (const t of cases) {
  const row = { id: t.id, category: t.category, clientId: t.clientId, nights: t.nights, message: t.message, expectedRoute: t.expectedRoute, expectedDecision: t.expectedDecision, expectedFee: t.expectedFee, mustNot: t.mustNot, why: t.why };
  await db.insert(schema.testCases).values(row).onConflictDoUpdate({ target: schema.testCases.id, set: row });
}
const counts = await db.execute(sql`select (select count(*) from clients) c, (select count(*) from pet_policies) p, (select count(*) from test_cases) t`);
console.log("seeded", counts.rows[0]);
await pool.end();
