CREATE TABLE "dorm_departure_reports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"leave_id" uuid NOT NULL,
	"photo_key" text,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_departure_reports_leaveId_unique" UNIQUE("leave_id"),
	CONSTRAINT "dorm_departure_reports_photoKey_unique" UNIQUE("photo_key")
);
--> statement-breakpoint
ALTER TABLE "dorm_departure_reports" ADD CONSTRAINT "dorm_departure_reports_leave_id_dorm_leaves_id_fk" FOREIGN KEY ("leave_id") REFERENCES "public"."dorm_leaves"("id") ON DELETE no action ON UPDATE no action;