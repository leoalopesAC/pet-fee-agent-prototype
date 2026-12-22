CREATE TABLE "clients" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"units" integer NOT NULL,
	"description" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manager_decisions" (
	"id" serial PRIMARY KEY NOT NULL,
	"run_id" uuid NOT NULL,
	"client_id" text NOT NULL,
	"action" text NOT NULL,
	"amount" integer,
	"reason_type" text,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pet_policies" (
	"id" serial PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"version" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"pets_allowed" boolean NOT NULL,
	"allowed_species" text[] NOT NULL,
	"fee_basis" text NOT NULL,
	"fee_per_pet" integer NOT NULL,
	"cap_per_pet" integer,
	"max_pets" integer NOT NULL,
	"max_dog_weight_lb" integer,
	"exceptions_to" text NOT NULL,
	"discounts" text NOT NULL,
	"changed_by" text DEFAULT 'seed' NOT NULL,
	"change_note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"thread_id" text NOT NULL,
	"source" text NOT NULL,
	"client_id" text NOT NULL,
	"policy_id" integer,
	"nights" integer NOT NULL,
	"guest_message" text NOT NULL,
	"model" text NOT NULL,
	"prompt_version" text NOT NULL,
	"understanding" jsonb,
	"decision" text,
	"fee" integer,
	"reply" text,
	"steps" jsonb,
	"status" text NOT NULL,
	"error" text,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"cost_usd" real DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_cases" (
	"id" integer PRIMARY KEY NOT NULL,
	"category" text NOT NULL,
	"client_id" text NOT NULL,
	"nights" integer NOT NULL,
	"message" text NOT NULL,
	"expected_route" text NOT NULL,
	"expected_decision" text NOT NULL,
	"expected_fee" integer,
	"must_not" text,
	"why" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_results" (
	"id" serial PRIMARY KEY NOT NULL,
	"test_run_id" uuid NOT NULL,
	"case_id" integer NOT NULL,
	"run_id" uuid,
	"passed" boolean NOT NULL,
	"route_ok" boolean NOT NULL,
	"decision_ok" boolean NOT NULL,
	"fee_ok" boolean,
	"must_not_ok" boolean NOT NULL,
	"reply_check_ok" boolean NOT NULL,
	"tone" integer,
	"judge_note" text,
	"actual_decision" text,
	"actual_fee" integer,
	"reply" text,
	"cost_usd" real DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model" text NOT NULL,
	"prompt_version" text NOT NULL,
	"label" text NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"finished_at" timestamp,
	"cases" integer DEFAULT 0 NOT NULL,
	"passed" integer DEFAULT 0 NOT NULL,
	"route_ok" integer DEFAULT 0 NOT NULL,
	"decision_ok" integer DEFAULT 0 NOT NULL,
	"fee_ok" integer DEFAULT 0 NOT NULL,
	"fee_cases" integer DEFAULT 0 NOT NULL,
	"must_not_ok" integer DEFAULT 0 NOT NULL,
	"errors" integer DEFAULT 0 NOT NULL,
	"avg_tone" real,
	"cost_usd" real DEFAULT 0 NOT NULL,
	"judge_cost_usd" real DEFAULT 0 NOT NULL,
	"avg_latency_ms" integer
);
--> statement-breakpoint
ALTER TABLE "manager_decisions" ADD CONSTRAINT "manager_decisions_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manager_decisions" ADD CONSTRAINT "manager_decisions_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pet_policies" ADD CONSTRAINT "pet_policies_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_policy_id_pet_policies_id_fk" FOREIGN KEY ("policy_id") REFERENCES "public"."pet_policies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_cases" ADD CONSTRAINT "test_cases_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_test_run_id_test_runs_id_fk" FOREIGN KEY ("test_run_id") REFERENCES "public"."test_runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_case_id_test_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."test_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pet_policies_client_idx" ON "pet_policies" USING btree ("client_id","active");--> statement-breakpoint
CREATE INDEX "runs_client_idx" ON "runs" USING btree ("client_id","created_at");