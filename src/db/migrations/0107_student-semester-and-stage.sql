ALTER TABLE "students" ADD COLUMN "semester" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "stage" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "semester_in_stage" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "semester_set_on" date DEFAULT (now() at time zone 'Asia/Jakarta')::date NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_semester_1_to_8" CHECK ("students"."semester" between 1 and 8);--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_stage_1_to_4" CHECK ("students"."stage" between 1 and 4);--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_semester_in_stage_1_or_2" CHECK ("students"."semester_in_stage" in (1, 2));--> statement-breakpoint
-- Added by hand. Every student already kept gets the semester their
-- angkatan is in during the period running today, or the last one when
-- none runs: two for each year since, then the first or second of the
-- year, never below 1 or above 8. With no period yet they keep Semester 1.
UPDATE "students" SET "semester" = least(8, greatest(1,
  ("running"."start_year" - "students"."cohort_year") * 2
  + case when "running"."term" = 'odd' then 1 else 2 end))
FROM (
  SELECT "start_year", "term" FROM "academic_periods"
  WHERE "starts_on" <= (now() at time zone 'Asia/Jakarta')::date
  ORDER BY "starts_on" DESC LIMIT 1
) AS "running";--> statement-breakpoint
-- Added by hand. The tahap of that semester, in which an odd semester is
-- the first and an even one the second.
UPDATE "students" SET "stage" = ("semester" + 1) / 2,
  "semester_in_stage" = 2 - "semester" % 2;
