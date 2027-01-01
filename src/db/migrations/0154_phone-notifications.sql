CREATE TYPE "public"."notification_kind" AS ENUM('tomorrow_activities');--> statement-breakpoint
CREATE TABLE "notification_kinds_off" (
	"account_id" uuid NOT NULL,
	"kind" "notification_kind" NOT NULL,
	CONSTRAINT "notification_kinds_off_account_id_kind_pk" PRIMARY KEY("account_id","kind")
);
--> statement-breakpoint
CREATE TABLE "notification_phones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"turned_on_at" timestamp with time zone NOT NULL,
	CONSTRAINT "notification_phones_tokenHash_unique" UNIQUE("token_hash"),
	CONSTRAINT "notification_phones_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "notification_sends" (
	"kind" "notification_kind" NOT NULL,
	"day" date NOT NULL,
	"account_id" uuid NOT NULL,
	CONSTRAINT "notification_sends_kind_day_account_id_pk" PRIMARY KEY("kind","day","account_id")
);
--> statement-breakpoint
ALTER TABLE "notification_kinds_off" ADD CONSTRAINT "notification_kinds_off_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_phones" ADD CONSTRAINT "notification_phones_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_sends" ADD CONSTRAINT "notification_sends_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notification_phones_account" ON "notification_phones" USING btree ("account_id","turned_on_at");