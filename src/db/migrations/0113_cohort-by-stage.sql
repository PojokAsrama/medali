ALTER TABLE "cohort_assignment_groups" DROP CONSTRAINT "cohort_assignment_groups_number_in_program";--> statement-breakpoint
ALTER TABLE "cohort_assignments" ALTER COLUMN "cohort_year" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cohort_assignment_groups" ADD COLUMN "cohort_year" smallint;--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD COLUMN "stage" smallint;--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD COLUMN "period_id" uuid;--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD CONSTRAINT "cohort_assignments_period_id_academic_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."academic_periods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cohort_assignment_groups" ADD CONSTRAINT "cohort_assignment_groups_number_in_cohort" UNIQUE("assignment_id","study_program_id","cohort_year","entry_path","number");--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD CONSTRAINT "cohort_assignments_one_per_stage_and_period" UNIQUE("stage","period_id");--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD CONSTRAINT "cohort_assignments_by_cohort_or_by_stage" CHECK (("cohort_assignments"."cohort_year" is null) = ("cohort_assignments"."stage" is not null) and ("cohort_assignments"."stage" is null) = ("cohort_assignments"."period_id" is null));--> statement-breakpoint
ALTER TABLE "cohort_assignments" ADD CONSTRAINT "cohort_assignments_stage_1_to_4" CHECK ("cohort_assignments"."stage" between 1 and 4);--> statement-breakpoint
-- Added by hand. Every group kept so far is of a penetapan made by
-- angkatan, and its code shows that angkatan.
UPDATE "cohort_assignment_groups" SET "cohort_year" = "cohort_assignments"."cohort_year"
FROM "cohort_assignments"
WHERE "cohort_assignments"."id" = "cohort_assignment_groups"."assignment_id";
