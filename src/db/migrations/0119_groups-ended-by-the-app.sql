ALTER TABLE "mentor_groups" DROP CONSTRAINT "mentor_groups_ended_with_who_and_when";--> statement-breakpoint
ALTER TABLE "mentor_replacements" DROP CONSTRAINT "mentor_replacements_cancelled_with_who_and_when";--> statement-breakpoint
ALTER TABLE "mentor_group_member_changes" ALTER COLUMN "changed_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "mentor_groups" ADD CONSTRAINT "mentor_groups_ended_with_when" CHECK ("mentor_groups"."ended_by" is null or "mentor_groups"."ended_at" is not null);--> statement-breakpoint
ALTER TABLE "mentor_replacements" ADD CONSTRAINT "mentor_replacements_cancelled_with_when" CHECK ("mentor_replacements"."cancelled_by" is null or "mentor_replacements"."cancelled_at" is not null);