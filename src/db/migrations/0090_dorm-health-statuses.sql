CREATE TYPE "public"."dorm_health_status" AS ENUM('recovered', 'self_care', 'dorm_isolation', 'clinic_isolation', 'health_centre_inpatient', 'hospital_inpatient');--> statement-breakpoint
CREATE TABLE "dorm_health_status_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"status_before" "dorm_health_status",
	"status_after" "dorm_health_status" NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_health_status_changes_differs" CHECK ("dorm_health_status_changes"."status_before" is distinct from "dorm_health_status_changes"."status_after")
);
--> statement-breakpoint
CREATE TABLE "dorm_health_statuses" (
	"student_id" uuid PRIMARY KEY NOT NULL,
	"status" "dorm_health_status" NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" ADD CONSTRAINT "dorm_health_status_changes_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" ADD CONSTRAINT "dorm_health_status_changes_changed_by_accounts_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD CONSTRAINT "dorm_health_statuses_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD CONSTRAINT "dorm_health_statuses_changed_by_accounts_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_health_status_changes_student" ON "dorm_health_status_changes" USING btree ("student_id","changed_at");--> statement-breakpoint
-- Added by hand. The log of dorm health statuses must always be trusted,
-- so the database itself refuses to change or delete a line of it, and a
-- status is never deleted: it is only changed to another one. Row
-- triggers do not see TRUNCATE, which would empty a table in one
-- statement, so that has a trigger of its own.
CREATE FUNCTION refuse_dorm_health_status_change_edit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The log of dorm health statuses cannot be changed or deleted.';
END;
$$;--> statement-breakpoint
CREATE TRIGGER dorm_health_status_changes_cannot_change
BEFORE UPDATE OR DELETE ON dorm_health_status_changes
FOR EACH ROW EXECUTE FUNCTION refuse_dorm_health_status_change_edit();--> statement-breakpoint
CREATE TRIGGER dorm_health_status_changes_cannot_be_emptied
BEFORE TRUNCATE ON dorm_health_status_changes
FOR EACH STATEMENT EXECUTE FUNCTION refuse_dorm_health_status_change_edit();--> statement-breakpoint
CREATE FUNCTION refuse_dorm_health_status_removal() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'A dorm health status cannot be deleted; change it to another status instead.';
END;
$$;--> statement-breakpoint
CREATE TRIGGER dorm_health_statuses_cannot_be_deleted
BEFORE DELETE ON dorm_health_statuses
FOR EACH ROW EXECUTE FUNCTION refuse_dorm_health_status_removal();--> statement-breakpoint
CREATE TRIGGER dorm_health_statuses_cannot_be_emptied
BEFORE TRUNCATE ON dorm_health_statuses
FOR EACH STATEMENT EXECUTE FUNCTION refuse_dorm_health_status_removal();
