CREATE TYPE "public"."worship_group" AS ENUM('islam', 'protestant', 'catholic', 'hindu_buddha');--> statement-breakpoint
CREATE TABLE "dorm_worship_duties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group" "worship_group" NOT NULL,
	"day" date NOT NULL,
	"student_id" uuid NOT NULL,
	"added_by" uuid NOT NULL,
	"added_at" timestamp with time zone NOT NULL,
	"removed_by" uuid,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "dorm_worship_staff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group" "worship_group" NOT NULL,
	"student_id" uuid NOT NULL,
	"added_by" uuid NOT NULL,
	"added_at" timestamp with time zone NOT NULL,
	"removed_by" uuid,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "dorm_worship_duties" ADD CONSTRAINT "dorm_worship_duties_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_worship_duties" ADD CONSTRAINT "dorm_worship_duties_added_by_accounts_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_worship_duties" ADD CONSTRAINT "dorm_worship_duties_removed_by_accounts_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_worship_staff" ADD CONSTRAINT "dorm_worship_staff_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_worship_staff" ADD CONSTRAINT "dorm_worship_staff_added_by_accounts_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_worship_staff" ADD CONSTRAINT "dorm_worship_staff_removed_by_accounts_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_worship_duties_one_active" ON "dorm_worship_duties" USING btree ("group","day","student_id") WHERE "dorm_worship_duties"."removed_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_worship_staff_one_active" ON "dorm_worship_staff" USING btree ("group","student_id") WHERE "dorm_worship_staff"."removed_at" is null;