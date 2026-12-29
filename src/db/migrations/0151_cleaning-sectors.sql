CREATE TABLE "dorm_cleaning_breaks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dorm" "dorm" NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"reason" text NOT NULL,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_from" date,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "dorm_cleaning_breaks_days_in_order" CHECK ("dorm_cleaning_breaks"."starts_on" <= "dorm_cleaning_breaks"."ends_on"),
	CONSTRAINT "dorm_cleaning_breaks_reason_length" CHECK (char_length("dorm_cleaning_breaks"."reason") between 3 and 100),
	CONSTRAINT "dorm_cleaning_breaks_removal_mark_is_whole" CHECK (("dorm_cleaning_breaks"."deleted_at" is null) = ("dorm_cleaning_breaks"."deleted_by" is null) and ("dorm_cleaning_breaks"."deleted_at" is null) = ("dorm_cleaning_breaks"."removed_from" is null))
);
--> statement-breakpoint
CREATE TABLE "dorm_cleaning_days" (
	"dorm" "dorm" NOT NULL,
	"day" date NOT NULL,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dorm_cleaning_days_day_dorm_pk" PRIMARY KEY("day","dorm")
);
--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" DROP CONSTRAINT "dorm_cleaning_places_name_length";--> statement-breakpoint
ALTER TABLE "dorm_cleaning_duties" ALTER COLUMN "created_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD COLUMN "floor" smallint;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD COLUMN "first_room_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD COLUMN "starts_on" date;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_breaks" ADD CONSTRAINT "dorm_cleaning_breaks_set_by_accounts_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_breaks" ADD CONSTRAINT "dorm_cleaning_breaks_deleted_by_accounts_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_cleaning_breaks_dorm_days" ON "dorm_cleaning_breaks" USING btree ("dorm","ends_on");--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_first_room_id_dorm_rooms_id_fk" FOREIGN KEY ("first_room_id") REFERENCES "public"."dorm_rooms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_floor_in_range" CHECK ("dorm_cleaning_places"."floor" between 1 and 8);--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_start_is_whole" CHECK (("dorm_cleaning_places"."floor" is null) = ("dorm_cleaning_places"."starts_on" is null) and ("dorm_cleaning_places"."first_room_id" is null or "dorm_cleaning_places"."floor" is not null));--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_starts_on_monday" CHECK (extract(isodow from "dorm_cleaning_places"."starts_on") = 1);--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_name_length" CHECK (char_length("dorm_cleaning_places"."name") between 3 and 150);