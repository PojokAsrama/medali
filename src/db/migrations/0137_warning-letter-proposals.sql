ALTER TABLE "dorm_warning_letters" DROP CONSTRAINT "dorm_warning_letters_proposal_only_on_issued_sp2";--> statement-breakpoint
ALTER TABLE "dorm_warning_letters" DROP CONSTRAINT "dorm_warning_letters_handling_only_on_issued_sp2";--> statement-breakpoint
ALTER TABLE "dorm_warning_letters" ADD COLUMN "has_proposal" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Added by hand. Every SP 2 issued until now came with a proposal, which
-- stays. The trigger refuses any change of an issued letter, so it is
-- off for this one change.
ALTER TABLE dorm_warning_letters DISABLE TRIGGER dorm_warning_letters_issued_cannot_change;--> statement-breakpoint
UPDATE dorm_warning_letters SET has_proposal = true WHERE level = 2 AND issued_at IS NOT NULL;--> statement-breakpoint
ALTER TABLE dorm_warning_letters ENABLE TRIGGER dorm_warning_letters_issued_cannot_change;--> statement-breakpoint
ALTER TABLE "dorm_warning_letters" ADD CONSTRAINT "dorm_warning_letters_proposal_only_on_issued_sp2_or_sp3" CHECK (not "dorm_warning_letters"."has_proposal" or ("dorm_warning_letters"."level" in (2, 3) and "dorm_warning_letters"."issued_at" is not null));--> statement-breakpoint
ALTER TABLE "dorm_warning_letters" ADD CONSTRAINT "dorm_warning_letters_proposal_on_every_issued_sp3" CHECK ("dorm_warning_letters"."level" <> 3 or "dorm_warning_letters"."issued_at" is null or "dorm_warning_letters"."has_proposal");--> statement-breakpoint
ALTER TABLE "dorm_warning_letters" ADD CONSTRAINT "dorm_warning_letters_proposal_note_only_with_proposal" CHECK ("dorm_warning_letters"."proposal_note" = '' or "dorm_warning_letters"."has_proposal");--> statement-breakpoint
ALTER TABLE "dorm_warning_letters" ADD CONSTRAINT "dorm_warning_letters_handling_only_with_proposal" CHECK ("dorm_warning_letters"."handled_at" is null or "dorm_warning_letters"."has_proposal");--> statement-breakpoint
-- Added by hand. As before, and whether there is a proposal cannot change
-- either.
CREATE OR REPLACE FUNCTION refuse_issued_dorm_warning_letter_edit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.handled_at IS NULL
    AND NEW.handled_at IS NOT NULL
    AND (NEW.id, NEW.student_id, NEW.period_id, NEW.level, NEW.call_day,
      NEW.call_time, NEW.call_place, NEW.result, NEW.has_proposal,
      NEW.proposal_note, NEW.issued_by, NEW.issued_at)
      IS NOT DISTINCT FROM
      (OLD.id, OLD.student_id, OLD.period_id, OLD.level, OLD.call_day,
      OLD.call_time, OLD.call_place, OLD.result, OLD.has_proposal,
      OLD.proposal_note, OLD.issued_by, OLD.issued_at)
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'An issued dorm warning letter cannot be changed.';
END;
$$;
