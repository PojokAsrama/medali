CREATE TYPE "public"."dorm_care_room_kind" AS ENUM('isolation', 'accessible');--> statement-breakpoint
CREATE TABLE "dorm_care_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"kind" "dorm_care_room_kind" NOT NULL,
	"added_by" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_by" uuid,
	"removed_at" timestamp with time zone,
	CONSTRAINT "dorm_care_rooms_name_length" CHECK (char_length("dorm_care_rooms"."name") between 1 and 40),
	CONSTRAINT "dorm_care_rooms_removal_is_whole" CHECK (("dorm_care_rooms"."removed_by" is null) = ("dorm_care_rooms"."removed_at" is null))
);
--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" DROP CONSTRAINT "dorm_health_status_changes_differs";--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" ADD COLUMN "room_before" uuid;--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" ADD COLUMN "room_after" uuid;--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD COLUMN "room_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_care_rooms" ADD CONSTRAINT "dorm_care_rooms_added_by_accounts_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_care_rooms" ADD CONSTRAINT "dorm_care_rooms_removed_by_accounts_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_care_rooms_one_name" ON "dorm_care_rooms" USING btree (lower("name")) WHERE "dorm_care_rooms"."removed_at" is null;--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" ADD CONSTRAINT "dorm_health_status_changes_room_before_dorm_care_rooms_id_fk" FOREIGN KEY ("room_before") REFERENCES "public"."dorm_care_rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" ADD CONSTRAINT "dorm_health_status_changes_room_after_dorm_care_rooms_id_fk" FOREIGN KEY ("room_after") REFERENCES "public"."dorm_care_rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD CONSTRAINT "dorm_health_statuses_room_id_dorm_care_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."dorm_care_rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" ADD CONSTRAINT "dorm_health_status_changes_rooms_are_of_isolation" CHECK (("dorm_health_status_changes"."room_before" is null or "dorm_health_status_changes"."status_before" is not distinct from 'dorm_isolation') and ("dorm_health_status_changes"."room_after" is null or "dorm_health_status_changes"."status_after" is not distinct from 'dorm_isolation'));--> statement-breakpoint
ALTER TABLE "dorm_health_status_changes" ADD CONSTRAINT "dorm_health_status_changes_differs" CHECK (("dorm_health_status_changes"."status_before", "dorm_health_status_changes"."room_before") is distinct from ("dorm_health_status_changes"."status_after", "dorm_health_status_changes"."room_after"));--> statement-breakpoint
ALTER TABLE "dorm_health_statuses" ADD CONSTRAINT "dorm_health_statuses_room_is_of_isolation" CHECK ("dorm_health_statuses"."room_id" is null or "dorm_health_statuses"."status" = 'dorm_isolation');