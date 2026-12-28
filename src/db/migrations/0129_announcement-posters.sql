CREATE TYPE "public"."announcement_category" AS ENUM('character_campaign', 'general');--> statement-breakpoint
CREATE TABLE "announcement_posters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"category" "announcement_category" NOT NULL,
	"description" text,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"picture_key" text,
	"added_by" uuid NOT NULL,
	"added_at" timestamp with time zone NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "announcement_posters_pictureKey_unique" UNIQUE("picture_key"),
	CONSTRAINT "announcement_posters_days_in_order" CHECK ("announcement_posters"."starts_on" <= "announcement_posters"."ends_on")
);
--> statement-breakpoint
ALTER TABLE "announcement_posters" ADD CONSTRAINT "announcement_posters_added_by_accounts_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcement_posters" ADD CONSTRAINT "announcement_posters_changed_by_accounts_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcement_posters_days" ON "announcement_posters" USING btree ("starts_on","ends_on");