CREATE TABLE "dorm_leave_extensions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"leave_id" uuid NOT NULL,
	"previous_ends_at" timestamp with time zone NOT NULL,
	"new_ends_at" timestamp with time zone NOT NULL,
	"reason" text NOT NULL,
	"extended_by" uuid NOT NULL,
	"extended_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_leave_extensions_only_later" CHECK ("dorm_leave_extensions"."new_ends_at" > "dorm_leave_extensions"."previous_ends_at"),
	CONSTRAINT "dorm_leave_extensions_reason_length" CHECK (char_length("dorm_leave_extensions"."reason") between 5 and 300)
);
--> statement-breakpoint
ALTER TABLE "dorm_leave_extensions" ADD CONSTRAINT "dorm_leave_extensions_leave_id_dorm_leaves_id_fk" FOREIGN KEY ("leave_id") REFERENCES "public"."dorm_leaves"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_leave_extensions" ADD CONSTRAINT "dorm_leave_extensions_extended_by_accounts_id_fk" FOREIGN KEY ("extended_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_leave_extensions_leave" ON "dorm_leave_extensions" USING btree ("leave_id","new_ends_at");