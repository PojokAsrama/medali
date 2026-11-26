CREATE TABLE "dorm_floor_commander_choices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dorm" "dorm" NOT NULL,
	"floor" smallint NOT NULL,
	"day" date NOT NULL,
	"room" text NOT NULL,
	"chosen_by" uuid NOT NULL,
	"chosen_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_floor_commander_choices_dorm_has_commanders" CHECK ("dorm_floor_commander_choices"."dorm" in ('dana_rakca', 'cipta_bakti')),
	CONSTRAINT "dorm_floor_commander_choices_floor_in_range" CHECK ("dorm_floor_commander_choices"."floor" between 2 and 8)
);
--> statement-breakpoint
ALTER TABLE "dorm_floor_commander_choices" ADD CONSTRAINT "dorm_floor_commander_choices_chosen_by_accounts_id_fk" FOREIGN KEY ("chosen_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_floor_commander_choices_floor_day" ON "dorm_floor_commander_choices" USING btree ("dorm","floor","day");