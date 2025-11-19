CREATE TABLE "rss_pings" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"publish_job_id" varchar NOT NULL,
	"service" text NOT NULL,
	"feed_url" text NOT NULL,
	"status" text DEFAULT 'failed' NOT NULL,
	"response_data" jsonb,
	"error_message" text,
	"pinged_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rss_pings" ADD CONSTRAINT "rss_pings_publish_job_id_publish_jobs_id_fk" FOREIGN KEY ("publish_job_id") REFERENCES "public"."publish_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_rss_pings_publish_job_id" ON "rss_pings" USING btree ("publish_job_id");--> statement-breakpoint
CREATE INDEX "idx_rss_pings_service" ON "rss_pings" USING btree ("service");--> statement-breakpoint
CREATE INDEX "idx_rss_pings_pinged_at" ON "rss_pings" USING btree ("pinged_at");