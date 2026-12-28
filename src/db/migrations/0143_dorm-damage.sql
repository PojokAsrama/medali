CREATE TYPE "public"."dorm_damage_level" AS ENUM('minor', 'moderate', 'severe');--> statement-breakpoint
CREATE TYPE "public"."dorm_damage_photo_side" AS ENUM('damage', 'repair');--> statement-breakpoint
CREATE TYPE "public"."dorm_damage_place_kind" AS ENUM('room', 'in_front', 'shared', 'outside');--> statement-breakpoint
CREATE TYPE "public"."dorm_damage_status" AS ENUM('open', 'repaired', 'cancelled');--> statement-breakpoint
ALTER TYPE "public"."role" ADD VALUE 'bam_asset' BEFORE 'upk_staff';--> statement-breakpoint
CREATE TABLE "dorm_damage_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"side" "dorm_damage_photo_side" NOT NULL,
	"sent_by" uuid NOT NULL,
	"photo_key" text,
	"file_removed_at" timestamp with time zone,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_damage_photos_photoKey_unique" UNIQUE("photo_key")
);
--> statement-breakpoint
CREATE TABLE "dorm_damage_reports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"dorm" "dorm" NOT NULL,
	"floor" smallint,
	"place_kind" "dorm_damage_place_kind" NOT NULL,
	"place_name" text NOT NULL,
	"place_key" text NOT NULL,
	"asset" text NOT NULL,
	"asset_key" text NOT NULL,
	"level" "dorm_damage_level" NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"status" "dorm_damage_status" DEFAULT 'open' NOT NULL,
	"reported_by" uuid NOT NULL,
	"receiver_id" uuid,
	"reported_at" timestamp with time zone NOT NULL,
	"cancelled_by" uuid,
	"cancelled_at" timestamp with time zone,
	CONSTRAINT "dorm_damage_reports_floor_in_range" CHECK ("dorm_damage_reports"."floor" between 1 and 8),
	CONSTRAINT "dorm_damage_reports_receiver_when_outside" CHECK (("dorm_damage_reports"."place_kind" = 'outside') = ("dorm_damage_reports"."receiver_id" is not null)),
	CONSTRAINT "dorm_damage_reports_outside_without_floor" CHECK (("dorm_damage_reports"."place_kind" = 'outside') = ("dorm_damage_reports"."floor" is null))
);
--> statement-breakpoint
ALTER TABLE "proof_file_removals" ADD COLUMN "damage_photos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_damage_photos" ADD CONSTRAINT "dorm_damage_photos_report_id_dorm_damage_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."dorm_damage_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_damage_photos" ADD CONSTRAINT "dorm_damage_photos_sent_by_students_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_damage_reports" ADD CONSTRAINT "dorm_damage_reports_reported_by_students_id_fk" FOREIGN KEY ("reported_by") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_damage_reports" ADD CONSTRAINT "dorm_damage_reports_receiver_id_students_id_fk" FOREIGN KEY ("receiver_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_damage_reports" ADD CONSTRAINT "dorm_damage_reports_cancelled_by_accounts_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_damage_photos_one_per_side" ON "dorm_damage_photos" USING btree ("report_id","side");--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_damage_reports_one_open" ON "dorm_damage_reports" USING btree ("dorm",coalesce("floor", 0),"place_kind","place_key","asset_key") WHERE "dorm_damage_reports"."status" = 'open';--> statement-breakpoint
CREATE INDEX "dorm_damage_reports_dorm" ON "dorm_damage_reports" USING btree ("dorm","reported_at");