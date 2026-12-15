ALTER TABLE "counselling_schedules" ADD COLUMN "srq_answers" text;--> statement-breakpoint
ALTER TABLE "counselling_schedules" ADD COLUMN "srq_note" text;--> statement-breakpoint
ALTER TABLE "counselling_schedules" ADD CONSTRAINT "counselling_schedules_srq_answers" CHECK ("counselling_schedules"."srq_answers" ~ '^[YN]{20}$');--> statement-breakpoint
ALTER TABLE "counselling_schedules" ADD CONSTRAINT "counselling_schedules_srq_with_note" CHECK (("counselling_schedules"."srq_answers" is null) = ("counselling_schedules"."srq_note" is null));