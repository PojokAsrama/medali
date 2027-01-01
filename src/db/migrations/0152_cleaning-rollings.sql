CREATE TABLE "dorm_cleaning_rollings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dorm" "dorm" NOT NULL,
	"starts_on" date NOT NULL,
	"weekday" smallint,
	"backward" boolean NOT NULL,
	"jump" smallint,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone DEFAULT now() NOT NULL,
	"replaced_at" timestamp with time zone,
	"replaced_by" uuid,
	CONSTRAINT "dorm_cleaning_rollings_starts_on_its_weekday" CHECK ("dorm_cleaning_rollings"."weekday" is null or extract(dow from "dorm_cleaning_rollings"."starts_on") = "dorm_cleaning_rollings"."weekday"),
	CONSTRAINT "dorm_cleaning_rollings_jump_in_range" CHECK ("dorm_cleaning_rollings"."jump" between 1 and 20),
	CONSTRAINT "dorm_cleaning_rollings_replaced_mark_is_whole" CHECK (("dorm_cleaning_rollings"."replaced_at" is null) = ("dorm_cleaning_rollings"."replaced_by" is null))
);
--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" DROP CONSTRAINT "dorm_cleaning_places_starts_on_monday";--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD COLUMN "held_room_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_rollings" ADD CONSTRAINT "dorm_cleaning_rollings_set_by_accounts_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_rollings" ADD CONSTRAINT "dorm_cleaning_rollings_replaced_by_accounts_id_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_cleaning_rollings_one_per_day" ON "dorm_cleaning_rollings" USING btree ("dorm","starts_on") WHERE "dorm_cleaning_rollings"."replaced_at" is null;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_places" ADD CONSTRAINT "dorm_cleaning_places_held_room_id_dorm_rooms_id_fk" FOREIGN KEY ("held_room_id") REFERENCES "public"."dorm_rooms"("id") ON DELETE set null ON UPDATE no action;