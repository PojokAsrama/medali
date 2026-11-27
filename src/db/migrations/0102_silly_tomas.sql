CREATE TYPE "public"."dorm_leave_return_note" AS ENUM('on_time', 'late', 'not_left', 'other');--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD COLUMN "return_note" "dorm_leave_return_note";--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD COLUMN "return_note_text" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD CONSTRAINT "dorm_leaves_return_note_only_when_returned" CHECK ("dorm_leaves"."return_note" is null or "dorm_leaves"."returned_at" is not null);--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD CONSTRAINT "dorm_leaves_return_note_text_only_for_other" CHECK (coalesce("dorm_leaves"."return_note"::text = 'other', false) = ("dorm_leaves"."return_note_text" <> ''));--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD CONSTRAINT "dorm_leaves_return_note_text_length" CHECK (char_length("dorm_leaves"."return_note_text") <= 200);