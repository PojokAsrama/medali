ALTER TABLE "academic_periods" ADD COLUMN "students_moved_on_at" timestamp with time zone;--> statement-breakpoint
-- Added by hand. Every student keeps their Semester and Tahapan of today:
-- what was entered, moved on one semester, if they are Aktif, for each
-- period that began since it was entered, up to and on today. Two
-- semesters in a Tahapan move them to the next one; Semester 8 and
-- Pematangan are the last.
UPDATE "students" SET
  "semester" = least(8, "students"."semester" + "moved"."steps"),
  "stage" = least(4, "students"."stage"
    + ("students"."semester_in_stage" - 1 + "moved"."steps") / 2),
  "semester_in_stage" = case
    when "students"."stage"
      + ("students"."semester_in_stage" - 1 + "moved"."steps") / 2 > 4
    then 2
    else ("students"."semester_in_stage" - 1 + "moved"."steps") % 2 + 1
  end,
  "semester_set_on" = (now() at time zone 'Asia/Jakarta')::date
FROM (
  SELECT "s"."id", case when "s"."status" = 'active' then (
    SELECT count(*)::int FROM "academic_periods" AS "p"
    WHERE "p"."starts_on" > "s"."semester_set_on"
      AND "p"."starts_on" <= (now() at time zone 'Asia/Jakarta')::date
  ) else 0 end AS "steps"
  FROM "students" AS "s"
) AS "moved"
WHERE "moved"."id" = "students"."id";--> statement-breakpoint
-- Added by hand. Every period that has begun has moved the students on,
-- so nobody moves twice.
UPDATE "academic_periods" SET "students_moved_on_at" = now()
WHERE "starts_on" <= (now() at time zone 'Asia/Jakarta')::date;
