CREATE TABLE "dorm_floor_attendance_switches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dorm" "dorm" NOT NULL,
	"floor" smallint NOT NULL,
	"opens_on" date,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_floor_attendance_switches_dorm_has_commanders" CHECK ("dorm_floor_attendance_switches"."dorm" in ('dana_rakca', 'cipta_bakti')),
	CONSTRAINT "dorm_floor_attendance_switches_floor_in_range" CHECK ("dorm_floor_attendance_switches"."floor" between 2 and 8)
);
--> statement-breakpoint
ALTER TABLE "dorm_floor_attendance_switches" ADD CONSTRAINT "dorm_floor_attendance_switches_changed_by_accounts_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_floor_attendance_switches_floor_changed" ON "dorm_floor_attendance_switches" USING btree ("dorm","floor","changed_at");