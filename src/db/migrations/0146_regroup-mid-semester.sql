ALTER TYPE "public"."cohort_assignment_change_action" ADD VALUE 'old_groups_chosen';--> statement-breakpoint
CREATE TABLE "cohort_assignment_old_groups" (
	"assignment_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"last_meeting" smallint NOT NULL,
	CONSTRAINT "cohort_assignment_old_groups_assignment_id_group_id_pk" PRIMARY KEY("assignment_id","group_id"),
	CONSTRAINT "cohort_assignment_old_groups_last_meeting_in_range" CHECK ("cohort_assignment_old_groups"."last_meeting" between 0 and 4)
);
--> statement-breakpoint
ALTER TABLE "cohort_assignments" DROP CONSTRAINT "cohort_assignments_one_per_stage_and_period";--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD COLUMN "round" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD COLUMN "reason" text;--> statement-breakpoint
ALTER TABLE "mentor_group_past_members" ADD COLUMN "regrouped_in" uuid;--> statement-breakpoint
ALTER TABLE "mentor_groups" ADD COLUMN "formed_in" uuid;--> statement-breakpoint
ALTER TABLE "cohort_assignment_old_groups" ADD CONSTRAINT "cohort_assignment_old_groups_assignment_id_cohort_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."cohort_assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cohort_assignment_old_groups" ADD CONSTRAINT "cohort_assignment_old_groups_group_id_mentor_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."mentor_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cohort_assignment_old_groups_group" ON "cohort_assignment_old_groups" USING btree ("group_id");--> statement-breakpoint
ALTER TABLE "mentor_group_past_members" ADD CONSTRAINT "mentor_group_past_members_regrouped_in_cohort_assignments_id_fk" FOREIGN KEY ("regrouped_in") REFERENCES "public"."cohort_assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mentor_groups" ADD CONSTRAINT "mentor_groups_formed_in_cohort_assignments_id_fk" FOREIGN KEY ("formed_in") REFERENCES "public"."cohort_assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mentor_group_past_members_student" ON "mentor_group_past_members" USING btree ("student_id");--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD CONSTRAINT "cohort_assignments_one_per_round" UNIQUE("stage","period_id","round");--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD CONSTRAINT "cohort_assignments_round_from_0" CHECK ("cohort_assignments"."round" >= 0);--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD CONSTRAINT "cohort_assignments_regrouping_fixed_with_reason" CHECK ("cohort_assignments"."status" <> 'fixed' or "cohort_assignments"."round" = 0 or "cohort_assignments"."reason" is not null);