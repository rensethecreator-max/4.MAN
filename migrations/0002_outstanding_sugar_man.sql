CREATE TABLE "publishing_patterns" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"engine_id" varchar,
	"campaign_id" varchar,
	"time_window" text NOT NULL,
	"pattern_type" text NOT NULL,
	"job_count" integer DEFAULT 0 NOT NULL,
	"avg_interval" integer,
	"anomaly_score" integer DEFAULT 0 NOT NULL,
	"detected_at" timestamp DEFAULT now() NOT NULL,
	"metadata" jsonb
);
--> statement-breakpoint
ALTER TABLE "publishing_patterns" ADD CONSTRAINT "publishing_patterns_engine_id_engines_id_fk" FOREIGN KEY ("engine_id") REFERENCES "public"."engines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publishing_patterns" ADD CONSTRAINT "publishing_patterns_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_publishing_patterns_engine_id" ON "publishing_patterns" USING btree ("engine_id");--> statement-breakpoint
CREATE INDEX "idx_publishing_patterns_campaign_id" ON "publishing_patterns" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "idx_publishing_patterns_detected_at" ON "publishing_patterns" USING btree ("detected_at");--> statement-breakpoint
CREATE INDEX "idx_publishing_patterns_anomaly_score" ON "publishing_patterns" USING btree ("anomaly_score");