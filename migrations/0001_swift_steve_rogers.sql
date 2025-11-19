CREATE TABLE "safety_checks" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_item_id" varchar,
	"campaign_id" varchar,
	"check_type" text NOT NULL,
	"severity" text NOT NULL,
	"passed" boolean NOT NULL,
	"details" text,
	"checked_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "safety_checks" ADD CONSTRAINT "safety_checks_content_item_id_content_items_id_fk" FOREIGN KEY ("content_item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_checks" ADD CONSTRAINT "safety_checks_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_safety_checks_content_item_id" ON "safety_checks" USING btree ("content_item_id");--> statement-breakpoint
CREATE INDEX "idx_safety_checks_campaign_id" ON "safety_checks" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "idx_safety_checks_checked_at" ON "safety_checks" USING btree ("checked_at");