ALTER TABLE "cohort_assignment_groups" DROP CONSTRAINT "cohort_assignment_groups_number_in_cohort";--> statement-breakpoint
DROP INDEX "mentor_groups_number_in_cohort";--> statement-breakpoint
ALTER TABLE "cohort_assignment_groups" ALTER COLUMN "cohort_year" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "mentor_groups" ALTER COLUMN "cohort_year" DROP NOT NULL;--> statement-breakpoint
-- Added by hand. The groups in force are numbered again from 1 within
-- each Tahapan, program studi and jalur, as their code now shows: the
-- oldest angkatan first, then by the number they had.
UPDATE "mentor_groups" SET "number" = "renumbered"."number"
FROM (
  SELECT "id", row_number() OVER (
    PARTITION BY "stage", "study_program_id", "entry_path"
    ORDER BY "cohort_year", "number", "id"
  ) AS "number"
  FROM "mentor_groups"
  WHERE "ended_at" IS NULL
) AS "renumbered"
WHERE "renumbered"."id" = "mentor_groups"."id";--> statement-breakpoint
-- Added by hand. A group of a penetapan by Tahapan is numbered again
-- within its penetapan, program studi and jalur. One whose kelompok is in
-- force in the Tahapan of the penetapan shows the new number of that
-- kelompok. Any other, of a penetapan not fixed, or whose kelompok ended
-- or went to another Tahapan, comes after the groups in force of that
-- Tahapan, the oldest angkatan first, so no two numbers clash. A
-- penetapan made by angkatan held one angkatan, so its numbers stay.
UPDATE "cohort_assignment_groups" SET "number" = "renumbered"."number"
FROM (
  SELECT "g"."id", CASE
    WHEN "live"."id" IS NOT NULL THEN "live"."number"
    ELSE coalesce((
      SELECT max("m"."number") FROM "mentor_groups" AS "m"
      WHERE "m"."ended_at" IS NULL
        AND "m"."stage" = "a"."stage"
        AND "m"."study_program_id" = "g"."study_program_id"
        AND "m"."entry_path" = "g"."entry_path"
    ), 0) + row_number() OVER (
      PARTITION BY "g"."assignment_id", "g"."study_program_id",
        "g"."entry_path", "live"."id" IS NULL
      ORDER BY "g"."cohort_year", "g"."number", "g"."id"
    )
  END AS "number"
  FROM "cohort_assignment_groups" AS "g"
  INNER JOIN "cohort_assignments" AS "a" ON "a"."id" = "g"."assignment_id"
  LEFT JOIN "mentor_groups" AS "live"
    ON "live"."id" = "g"."mentor_group_id"
    AND "live"."ended_at" IS NULL
    AND "live"."stage" = "a"."stage"
  WHERE "a"."stage" IS NOT NULL
) AS "renumbered"
WHERE "renumbered"."id" = "cohort_assignment_groups"."id";--> statement-breakpoint
CREATE UNIQUE INDEX "mentor_groups_number_in_stage" ON "mentor_groups" USING btree ("study_program_id","stage","entry_path","number") WHERE "mentor_groups"."ended_at" is null;--> statement-breakpoint
ALTER TABLE "cohort_assignment_groups" ADD CONSTRAINT "cohort_assignment_groups_number_in_program" UNIQUE("assignment_id","study_program_id","entry_path","number");
