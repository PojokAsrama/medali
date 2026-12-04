CREATE TYPE "public"."dorm_mark_reason" AS ENUM('late', 'menstruation', 'ghusl');--> statement-breakpoint
ALTER TABLE "dorm_attendance_marks" ADD COLUMN "reason" "dorm_mark_reason";--> statement-breakpoint
ALTER TABLE "dorm_attendance_marks" ADD CONSTRAINT "dorm_attendance_marks_reason_not_absent" CHECK ("dorm_attendance_marks"."reason" is null or not "dorm_attendance_marks"."is_absent");