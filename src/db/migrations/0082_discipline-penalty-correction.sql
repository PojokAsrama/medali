ALTER TYPE "public"."discipline_penalty_change_action" ADD VALUE 'corrected';--> statement-breakpoint
ALTER TABLE "discipline_penalty_changes" ADD COLUMN "correction_before" jsonb;--> statement-breakpoint
ALTER TABLE "discipline_penalty_changes" ADD COLUMN "correction_after" jsonb;--> statement-breakpoint
ALTER TABLE "discipline_penalty_changes" ADD CONSTRAINT "discipline_penalty_changes_correction_only_when_corrected" CHECK (("discipline_penalty_changes"."action"::text = 'corrected') = ("discipline_penalty_changes"."correction_before" is not null)
        and ("discipline_penalty_changes"."correction_before" is null) = ("discipline_penalty_changes"."correction_after" is null));