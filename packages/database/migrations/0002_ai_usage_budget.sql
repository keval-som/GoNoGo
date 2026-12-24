CREATE TABLE "ai_usage" (
	"scope" text PRIMARY KEY NOT NULL,
	"day" date NOT NULL,
	"daily_count" integer NOT NULL,
	"total_count" integer NOT NULL,
	CONSTRAINT "ai_usage_counts_valid" CHECK ("ai_usage"."daily_count" >= 0 AND "ai_usage"."total_count" >= "ai_usage"."daily_count")
);
