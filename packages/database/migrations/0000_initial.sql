CREATE TYPE "public"."activity_type" AS ENUM('deal_created', 'stage_changed', 'note', 'contact', 'property_review', 'offer_updated', 'task_scheduled', 'task_rescheduled', 'task_completed');--> statement-breakpoint
CREATE TYPE "public"."deal_stage" AS ENUM('new_lead', 'evaluation', 'offer_negotiation', 'under_contract', 'closed', 'lost');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('pending', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('agent', 'manager');--> statement-breakpoint
CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "activity_type" NOT NULL,
	"description" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_id" text NOT NULL,
	"agent_id" uuid NOT NULL,
	"seller_name" text NOT NULL,
	"seller_contact" text,
	"stage" "deal_stage" DEFAULT 'new_lead' NOT NULL,
	"offer_amount" numeric(12, 2),
	"contract_amount" numeric(12, 2),
	"closing_date" date,
	"lost_reason" text,
	"stage_entered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deals_offer_required" CHECK ("deals"."stage" NOT IN ('offer_negotiation', 'under_contract', 'closed') OR ("deals"."offer_amount" IS NOT NULL AND "deals"."offer_amount" > 0)),
	CONSTRAINT "deals_contract_required" CHECK ("deals"."stage" NOT IN ('under_contract', 'closed') OR ("deals"."contract_amount" IS NOT NULL AND "deals"."contract_amount" > 0 AND "deals"."closing_date" IS NOT NULL)),
	CONSTRAINT "deals_lost_reason_required" CHECK ("deals"."stage" <> 'lost' OR ("deals"."lost_reason" IS NOT NULL AND length(trim("deals"."lost_reason")) > 0))
);
--> statement-breakpoint
CREATE TABLE "properties" (
	"id" text PRIMARY KEY NOT NULL,
	"address" text NOT NULL,
	"city" text NOT NULL,
	"state" text NOT NULL,
	"zip" text NOT NULL,
	"property_type" text NOT NULL,
	"beds" integer NOT NULL,
	"baths" numeric(3, 1) NOT NULL,
	"sqft" integer NOT NULL,
	"year_built" integer NOT NULL,
	"lot_sqft" integer NOT NULL,
	"list_price" numeric(12, 2) NOT NULL,
	"arv_estimate" numeric(12, 2) NOT NULL,
	"repair_estimate" numeric(12, 2) NOT NULL,
	"rent_estimate_monthly" numeric(12, 2) NOT NULL,
	"days_listed" integer NOT NULL,
	"listing_status" text NOT NULL,
	"source" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"title" text NOT NULL,
	"due_date" date NOT NULL,
	"status" "task_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "tasks_completion_consistent" CHECK (("tasks"."status" = 'completed') = ("tasks"."completed_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"role" "user_role" NOT NULL,
	"timezone" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_agent_id_users_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_deal_created_idx" ON "activities" USING btree ("deal_id","created_at");--> statement-breakpoint
CREATE INDEX "deals_agent_stage_idx" ON "deals" USING btree ("agent_id","stage");--> statement-breakpoint
CREATE UNIQUE INDEX "tasks_one_pending_per_deal" ON "tasks" USING btree ("deal_id") WHERE "tasks"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "tasks_status_due_date_idx" ON "tasks" USING btree ("status","due_date");