CREATE TYPE "public"."kaping_group" AS ENUM('a', 'b', 'c', 'd', 'e', 'ki');--> statement-breakpoint
CREATE TABLE "dorm_kaping_day_teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"team" "kaping_group" NOT NULL,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_by" uuid,
	"removed_at" timestamp with time zone,
	CONSTRAINT "dorm_kaping_day_teams_is_a_team" CHECK ("dorm_kaping_day_teams"."team" <> 'ki')
);
--> statement-breakpoint
CREATE TABLE "dorm_kaping_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"starts_on" date NOT NULL,
	"group" "kaping_group",
	"weekdays" smallint[],
	"set_by" uuid,
	"set_at" timestamp with time zone DEFAULT now() NOT NULL,
	"replaced_by" uuid,
	"replaced_at" timestamp with time zone,
	CONSTRAINT "dorm_kaping_memberships_weekdays_only_for_ki" CHECK (("dorm_kaping_memberships"."group" is not distinct from 'ki') = ("dorm_kaping_memberships"."weekdays" is not null)),
	CONSTRAINT "dorm_kaping_memberships_weekdays_real" CHECK (cardinality("dorm_kaping_memberships"."weekdays") > 0 and "dorm_kaping_memberships"."weekdays" <@ '{0,1,2,3,4,5,6}'::smallint[])
);
--> statement-breakpoint
ALTER TABLE "dorm_kaping_day_teams" ADD CONSTRAINT "dorm_kaping_day_teams_set_by_accounts_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_kaping_day_teams" ADD CONSTRAINT "dorm_kaping_day_teams_removed_by_accounts_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_kaping_memberships" ADD CONSTRAINT "dorm_kaping_memberships_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_kaping_memberships" ADD CONSTRAINT "dorm_kaping_memberships_set_by_accounts_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_kaping_memberships" ADD CONSTRAINT "dorm_kaping_memberships_replaced_by_accounts_id_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_kaping_day_teams_one_per_day" ON "dorm_kaping_day_teams" USING btree ("day") WHERE "dorm_kaping_day_teams"."removed_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_kaping_memberships_one_per_day" ON "dorm_kaping_memberships" USING btree ("student_id","starts_on") WHERE "dorm_kaping_memberships"."replaced_at" is null;