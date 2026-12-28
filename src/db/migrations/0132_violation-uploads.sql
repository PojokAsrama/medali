CREATE TABLE "dorm_violation_uploads" (
	"id" uuid PRIMARY KEY NOT NULL,
	"file_name" text NOT NULL,
	"fingerprint" text NOT NULL,
	"entered_by" uuid NOT NULL,
	"entered_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_violation_uploads_fingerprint_is_sha256" CHECK ("dorm_violation_uploads"."fingerprint" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "upload_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "bam_id" text;--> statement-breakpoint
ALTER TABLE "dorm_violation_uploads" ADD CONSTRAINT "dorm_violation_uploads_entered_by_accounts_id_fk" FOREIGN KEY ("entered_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_violation_uploads_entered" ON "dorm_violation_uploads" USING btree ("entered_at");--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_upload_id_dorm_violation_uploads_id_fk" FOREIGN KEY ("upload_id") REFERENCES "public"."dorm_violation_uploads"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_violations_upload" ON "dorm_violations" USING btree ("upload_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_violations_bam_id_in_force" ON "dorm_violations" USING btree ("bam_id") WHERE "dorm_violations"."removed_at" is null and "dorm_violations"."cancelled_at" is null;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_bam_id_only_from_file" CHECK (("dorm_violations"."upload_id" is null) = ("dorm_violations"."bam_id" is null));--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_bam_id_length" CHECK ("dorm_violations"."bam_id" is null or char_length("dorm_violations"."bam_id") between 1 and 64);