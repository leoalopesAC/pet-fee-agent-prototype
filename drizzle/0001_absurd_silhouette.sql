CREATE TABLE "bookings" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"guest_name" text NOT NULL,
	"unit" text NOT NULL,
	"check_in" date NOT NULL,
	"check_out" date NOT NULL,
	"channel" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "booking_id" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;