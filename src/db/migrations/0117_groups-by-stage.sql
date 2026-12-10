ALTER TABLE "mentor_group_member_changes" ALTER COLUMN "changed_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "mentor_groups" ADD COLUMN "stage" smallint;--> statement-breakpoint
-- Added by hand. Each group takes the Tahapan most of its members are in;
-- of two with as many, the lower. A group without members, such as an
-- ended one, takes that of most of its past members, and one that never
-- had any Tahapan 1.
UPDATE "mentor_groups" SET "stage" = coalesce(
  (
    SELECT "s"."stage" FROM "mentor_group_members" AS "m"
    INNER JOIN "students" AS "s" ON "s"."id" = "m"."student_id"
    WHERE "m"."group_id" = "mentor_groups"."id"
    GROUP BY "s"."stage"
    ORDER BY count(*) DESC, "s"."stage"
    LIMIT 1
  ),
  (
    SELECT "s"."stage" FROM "mentor_group_past_members" AS "m"
    INNER JOIN "students" AS "s" ON "s"."id" = "m"."student_id"
    WHERE "m"."group_id" = "mentor_groups"."id"
    GROUP BY "s"."stage"
    ORDER BY count(*) DESC, "s"."stage"
    LIMIT 1
  ),
  1
);--> statement-breakpoint
-- Added by hand. A member of another Tahapan leaves the group and waits
-- in the penetapan of their own; the group keeps that they were in it,
-- and the move is logged as the work of nobody.
WITH "leavers" AS (
  DELETE FROM "mentor_group_members" AS "m"
  USING "mentor_groups" AS "g", "students" AS "s"
  WHERE "g"."id" = "m"."group_id"
    AND "s"."id" = "m"."student_id"
    AND "s"."stage" <> "g"."stage"
  RETURNING "m"."group_id", "m"."student_id"
), "kept" AS (
  INSERT INTO "mentor_group_past_members" ("group_id", "student_id")
  SELECT "group_id", "student_id" FROM "leavers"
  ON CONFLICT DO NOTHING
)
INSERT INTO "mentor_group_member_changes"
  ("student_id", "group_before", "group_after", "changed_by")
SELECT "student_id", "group_id", NULL, NULL FROM "leavers";--> statement-breakpoint
ALTER TABLE "mentor_groups" ALTER COLUMN "stage" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "mentor_groups" ADD CONSTRAINT "mentor_groups_stage_1_to_4" CHECK ("mentor_groups"."stage" between 1 and 4);
