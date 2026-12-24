CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"report_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"email" text NOT NULL,
	"company_name" text,
	"role" text,
	"monthly_spend_band" text,
	"intent" text NOT NULL,
	"email_status" text DEFAULT 'pending' NOT NULL,
	"email_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leads_report_email_intent_unique" UNIQUE("report_id","email","intent"),
	CONSTRAINT "leads_monthly_spend_band_check" CHECK ("leads"."monthly_spend_band" IN ('under_100', '100_1k', '1k_10k', '10k_50k', 'over_50k')),
	CONSTRAINT "leads_intent_check" CHECK ("leads"."intent" IN ('save_report', 'book_call', 'price_alert')),
	CONSTRAINT "leads_email_status_check" CHECK ("leads"."email_status" IN ('pending', 'sent', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "llm_budget_days" (
	"day" date PRIMARY KEY NOT NULL,
	"committed_micro_usd" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "llm_budget_days_committed_check" CHECK ("llm_budget_days"."committed_micro_usd" >= 0)
);
--> statement-breakpoint
CREATE TABLE "llm_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"model" text NOT NULL,
	"prompt_version" text NOT NULL,
	"reserved_micro_usd" bigint NOT NULL,
	"actual_micro_usd" bigint,
	"input_tokens" integer,
	"output_tokens" integer,
	"latency_ms" integer,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_calls_status_check" CHECK ("llm_calls"."status" IN ('reserved', 'ok', 'invalid', 'timeout', 'error'))
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"bucket" text NOT NULL,
	"subject_hash" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "rate_limits_bucket_subject_hash_window_start_pk" PRIMARY KEY("bucket","subject_hash","window_start")
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"workload" jsonb NOT NULL,
	"result" jsonb NOT NULL,
	"current_monthly_usd" numeric(20, 4) NOT NULL,
	"optimized_monthly_usd" numeric(20, 4) NOT NULL,
	"savings_monthly_usd" numeric(20, 4) NOT NULL,
	"status" text NOT NULL,
	"intake_method" text NOT NULL,
	"engine_version" text NOT NULL,
	"catalog_version" text NOT NULL,
	"referrer_slug" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_slug_unique" UNIQUE("slug"),
	CONSTRAINT "reports_status_check" CHECK ("reports"."status" IN ('efficient', 'standard', 'high')),
	CONSTRAINT "reports_intake_method_check" CHECK ("reports"."intake_method" IN ('ai', 'manual'))
);
--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_name_time_idx" ON "events" USING btree ("name","created_at");--> statement-breakpoint
CREATE INDEX "leads_email_idx" ON "leads" USING btree ("email");--> statement-breakpoint
CREATE INDEX "rate_limits_window_idx" ON "rate_limits" USING btree ("window_start");