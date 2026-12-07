CREATE TYPE "public"."activity_file_removal" AS ENUM('validated', 'clarification_closed', 'clarification_decided', 'schedule_removed');--> statement-breakpoint
ALTER TABLE "activity_attendances" ADD COLUMN "file_removed_for" "activity_file_removal";--> statement-breakpoint
ALTER TABLE "activity_clarifications" ADD COLUMN "file_removed_for" "activity_file_removal";