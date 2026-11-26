CREATE TABLE "dorm_floor_attendances" (
	"count_id" uuid NOT NULL,
	"dorm" "dorm" NOT NULL,
	"floor" smallint NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"saved_by" uuid NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_floor_attendances_count_id_dorm_floor_pk" PRIMARY KEY("count_id","dorm","floor"),
	CONSTRAINT "dorm_floor_attendances_floor_in_range" CHECK ("dorm_floor_attendances"."floor" between 1 and 8)
);
--> statement-breakpoint
ALTER TABLE "dorm_floor_attendances" ADD CONSTRAINT "dorm_floor_attendances_count_id_dorm_attendance_counts_id_fk" FOREIGN KEY ("count_id") REFERENCES "public"."dorm_attendance_counts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_floor_attendances" ADD CONSTRAINT "dorm_floor_attendances_saved_by_accounts_id_fk" FOREIGN KEY ("saved_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;