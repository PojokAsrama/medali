ALTER TYPE "public"."dorm_violation_change_action" ADD VALUE 'cleared';--> statement-breakpoint
ALTER TYPE "public"."dorm_violation_change_action" ADD VALUE 'clearing_undone';--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD COLUMN "clearing_reason" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "cleared_by" uuid;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "cleared_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "clearing_reason" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_cleared_by_accounts_id_fk" FOREIGN KEY ("cleared_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_clearing_is_whole" CHECK (("dorm_violations"."cleared_by" is null) = ("dorm_violations"."cleared_at" is null) and ("dorm_violations"."cleared_at" is null) = ("dorm_violations"."clearing_reason" = ''));--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_clearing_reason_length" CHECK ("dorm_violations"."clearing_reason" = '' or char_length("dorm_violations"."clearing_reason") between 5 and 500);--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_cleared_only_from_file_announced_and_in_force" CHECK ("dorm_violations"."cleared_at" is null or ("dorm_violations"."upload_id" is not null and "dorm_violations"."cleared_at" >= "dorm_violations"."announced_at" and "dorm_violations"."cancelled_at" is null and "dorm_violations"."reduced_at" is null and "dorm_violations"."removed_at" is null));