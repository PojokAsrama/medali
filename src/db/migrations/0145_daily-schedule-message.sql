CREATE TABLE "dorm_day_activities" (
	"day" date NOT NULL,
	"activity_id" uuid NOT NULL,
	"start_time" time,
	"end_time" time,
	"is_cancelled" boolean DEFAULT false NOT NULL,
	"is_added" boolean DEFAULT false NOT NULL,
	"parts" jsonb DEFAULT '[]' NOT NULL,
	CONSTRAINT "dorm_day_activities_activity_id_day_pk" PRIMARY KEY("activity_id","day"),
	CONSTRAINT "dorm_day_activities_hours_unless_cancelled" CHECK ("dorm_day_activities"."is_cancelled" = ("dorm_day_activities"."start_time" is null) and "dorm_day_activities"."is_cancelled" = ("dorm_day_activities"."end_time" is null)),
	CONSTRAINT "dorm_day_activities_end_time_after_start" CHECK ("dorm_day_activities"."end_time" > "dorm_day_activities"."start_time")
);
--> statement-breakpoint
CREATE TABLE "dorm_day_schedules" (
	"day" date PRIMARY KEY NOT NULL,
	"message" text NOT NULL,
	"sent_by" uuid NOT NULL,
	"sent_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dorm_day_activities" ADD CONSTRAINT "dorm_day_activities_day_dorm_day_schedules_day_fk" FOREIGN KEY ("day") REFERENCES "public"."dorm_day_schedules"("day") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_day_activities" ADD CONSTRAINT "dorm_day_activities_activity_id_dorm_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."dorm_activities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_day_schedules" ADD CONSTRAINT "dorm_day_schedules_sent_by_accounts_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_day_activities_day" ON "dorm_day_activities" USING btree ("day");