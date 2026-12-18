CREATE TYPE "public"."counselling_case_status" AS ENUM('open', 'closed');--> statement-breakpoint
CREATE TABLE "counselling_case_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	"status_before" "counselling_case_status" NOT NULL,
	"status_after" "counselling_case_status" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "counselling_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"status" "counselling_case_status" NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "counselling_cases_one_per_student" UNIQUE("student_id")
);
--> statement-breakpoint
ALTER TABLE "counselling_case_changes" ADD CONSTRAINT "counselling_case_changes_case_id_counselling_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."counselling_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counselling_case_changes" ADD CONSTRAINT "counselling_case_changes_changed_by_accounts_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counselling_cases" ADD CONSTRAINT "counselling_cases_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counselling_cases" ADD CONSTRAINT "counselling_cases_changed_by_accounts_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "counselling_case_changes_case" ON "counselling_case_changes" USING btree ("case_id");--> statement-breakpoint
-- Added by hand. The log of counselling statuses is a record that must
-- always be trusted, so the database itself refuses to change or delete
-- a line of it. Row triggers do not see TRUNCATE, which would empty the
-- log in one statement, so that has a trigger of its own. A status is
-- held by its log lines, so it cannot be deleted either.
CREATE FUNCTION refuse_counselling_case_change_edit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The log of counselling statuses cannot be changed or deleted.';
END;
$$;--> statement-breakpoint
CREATE TRIGGER counselling_case_changes_cannot_change
BEFORE UPDATE OR DELETE ON counselling_case_changes
FOR EACH ROW EXECUTE FUNCTION refuse_counselling_case_change_edit();--> statement-breakpoint
CREATE TRIGGER counselling_case_changes_cannot_be_emptied
BEFORE TRUNCATE ON counselling_case_changes
FOR EACH STATEMENT EXECUTE FUNCTION refuse_counselling_case_change_edit();
