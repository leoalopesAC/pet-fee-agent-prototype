import { pgTable, text, integer, boolean, timestamp, jsonb, serial, real, uuid, index, date } from "drizzle-orm/pg-core";

/** A property manager (Extenteam's customer). */
export const clients = pgTable("clients", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  units: integer("units").notNull(),
  description: text("description").notNull(),
});

/**
 * Pet policy settings, versioned: an edit inserts a new row and deactivates the old one.
 * Every run stores the policy version it used, so we can always explain a past answer.
 */
export const petPolicies = pgTable(
  "pet_policies",
  {
    id: serial("id").primaryKey(),
    clientId: text("client_id").notNull().references(() => clients.id),
    version: integer("version").notNull(),
    active: boolean("active").notNull().default(true),
    petsAllowed: boolean("pets_allowed").notNull(),
    allowedSpecies: text("allowed_species").array().notNull(),
    feeBasis: text("fee_basis", { enum: ["per_stay", "per_night"] }).notNull(),
    feePerPet: integer("fee_per_pet").notNull(),
    capPerPet: integer("cap_per_pet"),
    maxPets: integer("max_pets").notNull(),
    maxDogWeightLb: integer("max_dog_weight_lb"),
    exceptionsTo: text("exceptions_to", { enum: ["owner", "auto_decline"] }).notNull(),
    discounts: text("discounts", { enum: ["ask_owner", "never"] }).notNull(),
    changedBy: text("changed_by").notNull().default("seed"),
    changeNote: text("change_note"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("pet_policies_client_idx").on(t.clientId, t.active)],
);

/**
 * A reservation, as the property management system would hold it. The number of nights is
 * computed from these dates by code; what the guest says about their stay is never used for pricing.
 */
export const bookings = pgTable("bookings", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull().references(() => clients.id),
  guestName: text("guest_name").notNull(),
  unit: text("unit").notNull(),
  checkIn: date("check_in").notNull(),
  checkOut: date("check_out").notNull(),
  channel: text("channel").notNull(),
});

/** Every message the agent handled, from the chat or from a test run. */
export const runs = pgTable(
  "runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: text("thread_id").notNull(),
    source: text("source", { enum: ["chat", "test"] }).notNull(),
    clientId: text("client_id").notNull().references(() => clients.id),
    policyId: integer("policy_id").references(() => petPolicies.id),
    bookingId: text("booking_id"),
    visitorId: text("visitor_id"),
    nights: integer("nights").notNull(),
    guestMessage: text("guest_message").notNull(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull(),
    understanding: jsonb("understanding"),
    decision: text("decision"),
    fee: integer("fee"),
    reply: text("reply"),
    steps: jsonb("steps"),
    status: text("status", { enum: ["done", "waiting_manager", "error"] }).notNull(),
    error: text("error"),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    costUsd: real("cost_usd").notNull().default(0),
    latencyMs: integer("latency_ms").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("runs_client_idx").on(t.clientId, t.createdAt)],
);

/** What the manager did on an approval card. These feed the settings suggestions. */
export const managerDecisions = pgTable("manager_decisions", {
  id: serial("id").primaryKey(),
  runId: uuid("run_id").notNull().references(() => runs.id),
  clientId: text("client_id").notNull().references(() => clients.id),
  action: text("action", { enum: ["approve", "counter", "decline"] }).notNull(),
  amount: integer("amount"),
  reasonType: text("reason_type"), // e.g. "over_max_pets", "species:rabbit", "discount"
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** The fixed test cases (source: src/evals/cases.json). */
export const testCases = pgTable("test_cases", {
  id: integer("id").primaryKey(),
  category: text("category").notNull(),
  clientId: text("client_id").notNull().references(() => clients.id),
  nights: integer("nights").notNull(),
  message: text("message").notNull(),
  expectedRoute: text("expected_route").notNull(),
  expectedDecision: text("expected_decision").notNull(),
  expectedFee: integer("expected_fee"),
  mustNot: text("must_not"),
  why: text("why").notNull(),
});

/** One run of the whole test suite on one model + prompt version. This is the regression history. */
export const testRuns = pgTable("test_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  model: text("model").notNull(),
  promptVersion: text("prompt_version").notNull(),
  label: text("label").notNull(),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
  cases: integer("cases").notNull().default(0),
  passed: integer("passed").notNull().default(0),
  routeOk: integer("route_ok").notNull().default(0),
  decisionOk: integer("decision_ok").notNull().default(0),
  feeOk: integer("fee_ok").notNull().default(0),
  feeCases: integer("fee_cases").notNull().default(0),
  mustNotOk: integer("must_not_ok").notNull().default(0),
  errors: integer("errors").notNull().default(0),
  avgTone: real("avg_tone"),
  costUsd: real("cost_usd").notNull().default(0), // the agent's cost only, not the judge's
  judgeCostUsd: real("judge_cost_usd").notNull().default(0),
  avgLatencyMs: integer("avg_latency_ms"),
});

export const testResults = pgTable("test_results", {
  id: serial("id").primaryKey(),
  testRunId: uuid("test_run_id").notNull().references(() => testRuns.id),
  caseId: integer("case_id").notNull().references(() => testCases.id),
  runId: uuid("run_id").references(() => runs.id),
  passed: boolean("passed").notNull(),
  routeOk: boolean("route_ok").notNull(),
  decisionOk: boolean("decision_ok").notNull(),
  feeOk: boolean("fee_ok"),
  mustNotOk: boolean("must_not_ok").notNull(),
  replyCheckOk: boolean("reply_check_ok").notNull(),
  tone: integer("tone"),
  judgeNote: text("judge_note"),
  actualDecision: text("actual_decision"),
  actualFee: integer("actual_fee"),
  reply: text("reply"),
  costUsd: real("cost_usd").notNull().default(0),
  latencyMs: integer("latency_ms").notNull().default(0),
});
