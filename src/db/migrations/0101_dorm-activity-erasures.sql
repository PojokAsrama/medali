CREATE TABLE "dorm_activity_erasures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"activity_id" uuid NOT NULL,
	"activity_name" text NOT NULL,
	"counted_days" integer NOT NULL,
	"erased_by" uuid NOT NULL,
	"erased_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dorm_activity_erasures" ADD CONSTRAINT "dorm_activity_erasures_erased_by_accounts_id_fk" FOREIGN KEY ("erased_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Added by hand. The log of activities removed with their history must
-- always be trusted, so the database itself refuses to change or delete a
-- line of it. Row triggers do not see TRUNCATE, which would empty the log
-- in one statement, so that has a trigger of its own.
CREATE FUNCTION refuse_dorm_activity_erasure_edit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The log of dorm activities removed with their history cannot be changed or deleted.';
END;
$$;--> statement-breakpoint
CREATE TRIGGER dorm_activity_erasures_cannot_change
BEFORE UPDATE OR DELETE ON dorm_activity_erasures
FOR EACH ROW EXECUTE FUNCTION refuse_dorm_activity_erasure_edit();--> statement-breakpoint
CREATE TRIGGER dorm_activity_erasures_cannot_be_emptied
BEFORE TRUNCATE ON dorm_activity_erasures
FOR EACH STATEMENT EXECUTE FUNCTION refuse_dorm_activity_erasure_edit();--> statement-breakpoint
-- Added by hand. A line of the log of announcements, or of clarification
-- decisions, may now be deleted in one case only: its activity is removed
-- with its whole history in this same transaction, which first writes an
-- unchangeable line of dorm_activity_erasures for it. now() is the start
-- of the transaction, so that line is told by it. Every other change or
-- deletion, and any TRUNCATE, is still refused.
CREATE OR REPLACE FUNCTION refuse_dorm_attendance_change_edit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND EXISTS (
    SELECT 1
    FROM dorm_attendance_counts AS counted
    JOIN dorm_activity_erasures AS erased
      ON erased.activity_id = counted.activity_id
    WHERE counted.id = OLD.count_id AND erased.erased_at = now()
  ) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'The log of dorm attendance announcements cannot be changed or deleted.';
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION refuse_dorm_clarification_change_edit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND EXISTS (
    SELECT 1
    FROM dorm_clarifications AS clarification
    JOIN dorm_attendance_counts AS counted
      ON counted.id = clarification.count_id
    JOIN dorm_activity_erasures AS erased
      ON erased.activity_id = counted.activity_id
    WHERE clarification.id = OLD.clarification_id AND erased.erased_at = now()
  ) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'The log of dorm clarification decisions cannot be changed or deleted.';
END;
$$;
