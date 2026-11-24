ALTER TABLE "dorm_health_status_changes" ALTER COLUMN "status_after" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD COLUMN "removed_by" uuid;--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "health_notes" ADD COLUMN "removed_by" uuid;--> statement-breakpoint
ALTER TABLE "health_notes" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD CONSTRAINT "dorm_health_statuses_removed_by_accounts_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_notes" ADD CONSTRAINT "health_notes_removed_by_accounts_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD CONSTRAINT "dorm_health_statuses_removal_is_whole" CHECK (("dorm_health_statuses"."removed_by" is null) = ("dorm_health_statuses"."removed_at" is null));--> statement-breakpoint
ALTER TABLE "health_notes" ADD CONSTRAINT "health_notes_removal_is_whole" CHECK (("health_notes"."removed_by" is null) = ("health_notes"."removed_at" is null));--> statement-breakpoint
-- Added by hand. A health note saved by mistake may now be marked
-- removed, once, with who and when; nothing else of it may change, and
-- it still cannot be deleted. Its illnesses and the readings of the
-- recap stay as they were: never changed or deleted.
DROP TRIGGER health_notes_cannot_change ON health_notes;--> statement-breakpoint
CREATE TRIGGER health_notes_cannot_be_deleted
BEFORE DELETE ON health_notes
FOR EACH ROW EXECUTE FUNCTION refuse_health_note_edit();--> statement-breakpoint
CREATE FUNCTION refuse_health_note_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.removed_at IS NULL
    AND (NEW.id, NEW.student_id, NEW.examined_on, NEW.examiner,
         NEW.other_history, NEW.medicine, NEW.advice, NEW.category,
         NEW.saved_by, NEW.saved_at)
      IS NOT DISTINCT FROM
        (OLD.id, OLD.student_id, OLD.examined_on, OLD.examiner,
         OLD.other_history, OLD.medicine, OLD.advice, OLD.category,
         OLD.saved_by, OLD.saved_at)
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'A health note cannot be changed; only marked removed, once.';
END;
$$;--> statement-breakpoint
CREATE TRIGGER health_notes_only_removed
BEFORE UPDATE ON health_notes
FOR EACH ROW EXECUTE FUNCTION refuse_health_note_change();
