CREATE TYPE "public"."dorm_mark_reason" AS ENUM('late', 'menstruation', 'ghusl');--> statement-breakpoint
ALTER TABLE "dorm_activity_versions" ADD COLUMN "allows_menstruation" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_activity_versions" ADD COLUMN "allows_ghusl" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_attendance_marks" ADD COLUMN "reason" "dorm_mark_reason";--> statement-breakpoint
ALTER TABLE "dorm_attendance_marks" ADD CONSTRAINT "dorm_attendance_marks_reason_not_absent" CHECK ("dorm_attendance_marks"."reason" is null or not "dorm_attendance_marks"."is_absent");--> statement-breakpoint
-- Added by hand. The prayer activities whose attendance the floor
-- commanders already fill allow Haid; Ibadah pagi, named by "pagi" or
-- "Subuh" among those for Islam, also allows Mandi wajib.
UPDATE "dorm_activity_versions" SET "allows_menstruation" = true WHERE "by_floor_commanders" AND "category" = 'worship';--> statement-breakpoint
UPDATE "dorm_activity_versions" SET "allows_ghusl" = true WHERE "by_floor_commanders" AND "category" = 'worship' AND 'islam' = ANY("religions") AND ("name" ILIKE '%pagi%' OR "name" ILIKE '%subuh%');
