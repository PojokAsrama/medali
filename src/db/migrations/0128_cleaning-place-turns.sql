ALTER TABLE "dorm_cleaning_places" DROP CONSTRAINT "dorm_cleaning_places_name_length";--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD COLUMN "floor" smallint;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD COLUMN "first_room_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD COLUMN "starts_on" date;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_first_room_id_dorm_rooms_id_fk" FOREIGN KEY ("first_room_id") REFERENCES "public"."dorm_rooms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_floor_in_range" CHECK ("dorm_cleaning_places"."floor" between 1 and 8);--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_start_is_whole" CHECK (("dorm_cleaning_places"."floor" is null) = ("dorm_cleaning_places"."starts_on" is null) and ("dorm_cleaning_places"."first_room_id" is null or "dorm_cleaning_places"."floor" is not null));--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_starts_on_monday" CHECK (extract(isodow from "dorm_cleaning_places"."starts_on") = 1);--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_name_length" CHECK (char_length("dorm_cleaning_places"."name") between 3 and 150);