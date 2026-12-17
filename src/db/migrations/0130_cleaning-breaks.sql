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
ALTER TABLE "dorm_cleaning_breaks" ADD CONSTRAINT "dorm_cleaning_breaks_set_by_accounts_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_breaks" ADD CONSTRAINT "dorm_cleaning_breaks_deleted_by_accounts_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_cleaning_breaks_dorm_days" ON "dorm_cleaning_breaks" USING btree ("dorm","ends_on");