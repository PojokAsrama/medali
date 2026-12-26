ALTER TYPE "public"."dorm_violation_change_action" ADD VALUE 'follow_up_missed';--> statement-breakpoint
ALTER TYPE "public"."dorm_violation_change_action" ADD VALUE 'follow_up_done';--> statement-breakpoint
CREATE TABLE "dorm_follow_up_marks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"violation_id" uuid NOT NULL,
	"held_day" date NOT NULL,
	"entered_by" uuid NOT NULL,
	"entered_at" timestamp with time zone NOT NULL,
	"closed_by" uuid,
	"closed_at" timestamp with time zone,
	CONSTRAINT "dorm_follow_up_marks_violationId_unique" UNIQUE("violation_id"),
	CONSTRAINT "dorm_follow_up_marks_close_is_whole" CHECK (("dorm_follow_up_marks"."closed_by" is null) = ("dorm_follow_up_marks"."closed_at" is null)),
	CONSTRAINT "dorm_follow_up_marks_entered_from_its_day" CHECK (("dorm_follow_up_marks"."entered_at" at time zone 'Asia/Jakarta')::date >= "dorm_follow_up_marks"."held_day"),
	CONSTRAINT "dorm_follow_up_marks_closed_after_entered" CHECK ("dorm_follow_up_marks"."closed_at" is null or "dorm_follow_up_marks"."closed_at" >= "dorm_follow_up_marks"."entered_at")
);
--> statement-breakpoint
ALTER TABLE "dorm_follow_up_marks" ADD CONSTRAINT "dorm_follow_up_marks_violation_id_dorm_violations_id_fk" FOREIGN KEY ("violation_id") REFERENCES "public"."dorm_violations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_follow_up_marks" ADD CONSTRAINT "dorm_follow_up_marks_entered_by_accounts_id_fk" FOREIGN KEY ("entered_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_follow_up_marks" ADD CONSTRAINT "dorm_follow_up_marks_closed_by_accounts_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_follow_up_marks_open" ON "dorm_follow_up_marks" USING btree ("held_day") WHERE "dorm_follow_up_marks"."closed_at" is null;