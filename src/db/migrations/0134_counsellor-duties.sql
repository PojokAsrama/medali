CREATE TABLE "counsellor_duties" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"days" smallint[] NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "counsellor_duties_senin_to_jumat" CHECK ("counsellor_duties"."days" <@ array[1, 2, 3, 4, 5]::smallint[])
);
--> statement-breakpoint
ALTER TABLE "counsellor_duties" ADD CONSTRAINT "counsellor_duties_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counsellor_duties" ADD CONSTRAINT "counsellor_duties_changed_by_accounts_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;