CREATE TABLE "dorm_schedule_uploads" (
	"id" uuid PRIMARY KEY NOT NULL,
	"file_name" text NOT NULL,
	"fingerprint" text NOT NULL,
	"entered_by" uuid NOT NULL,
	"entered_at" timestamp with time zone NOT NULL,
	"added" integer NOT NULL,
	"changed" integer NOT NULL,
	CONSTRAINT "dorm_schedule_uploads_saved_something" CHECK ("dorm_schedule_uploads"."added" >= 0 and "dorm_schedule_uploads"."changed" >= 0 and "dorm_schedule_uploads"."added" + "dorm_schedule_uploads"."changed" > 0),
	CONSTRAINT "dorm_schedule_uploads_fingerprint_is_sha256" CHECK ("dorm_schedule_uploads"."fingerprint" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "dorm_activities" ADD COLUMN "bam_code" text;--> statement-breakpoint
ALTER TABLE "dorm_schedule_uploads" ADD CONSTRAINT "dorm_schedule_uploads_entered_by_accounts_id_fk" FOREIGN KEY ("entered_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_schedule_uploads_entered" ON "dorm_schedule_uploads" USING btree ("entered_at");--> statement-breakpoint
ALTER TABLE "dorm_activities" ADD CONSTRAINT "dorm_activities_bam_code" UNIQUE("bam_code");