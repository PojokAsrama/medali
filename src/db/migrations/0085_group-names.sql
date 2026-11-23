ALTER TABLE "cohort_assignment_groups" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "mentor_groups" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "cohort_assignment_groups" ADD CONSTRAINT "cohort_assignment_groups_name_length" CHECK (char_length("cohort_assignment_groups"."name") between 1 and 40);--> statement-breakpoint
ALTER TABLE "mentor_groups" ADD CONSTRAINT "mentor_groups_name_length" CHECK (char_length("mentor_groups"."name") between 1 and 40);