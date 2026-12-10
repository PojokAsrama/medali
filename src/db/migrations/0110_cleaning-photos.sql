CREATE TYPE "public"."dorm_cleaning_photo_side" AS ENUM('before', 'after');--> statement-breakpoint
CREATE TABLE "dorm_cleaning_photo_ticks" (
	"photo_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	CONSTRAINT "dorm_cleaning_photo_ticks_photo_id_student_id_pk" PRIMARY KEY("photo_id","student_id")
);
--> statement-breakpoint
CREATE TABLE "dorm_cleaning_photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"duty_id" uuid NOT NULL,
	"side" "dorm_cleaning_photo_side" NOT NULL,
	"sent_by" uuid NOT NULL,
	"photo_key" text,
	"file_removed_at" timestamp with time zone,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dorm_cleaning_photos_photoKey_unique" UNIQUE("photo_key")
);
--> statement-breakpoint
CREATE TABLE "dorm_cleaning_proof_hours" (
	"dorm" "dorm" NOT NULL,
	"starts_on" date NOT NULL,
	"opens_at" time NOT NULL,
	"on_time_until" time NOT NULL,
	"closes_at" time NOT NULL,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dorm_cleaning_proof_hours_dorm_starts_on_pk" PRIMARY KEY("dorm","starts_on"),
	CONSTRAINT "dorm_cleaning_proof_hours_in_order" CHECK ("dorm_cleaning_proof_hours"."opens_at" < "dorm_cleaning_proof_hours"."on_time_until" and "dorm_cleaning_proof_hours"."on_time_until" <= "dorm_cleaning_proof_hours"."closes_at")
);
--> statement-breakpoint
ALTER TABLE "proof_file_removals" ADD COLUMN "cleaning_photos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_photo_ticks" ADD CONSTRAINT "dorm_cleaning_photo_ticks_photo_id_dorm_cleaning_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."dorm_cleaning_photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_photo_ticks" ADD CONSTRAINT "dorm_cleaning_photo_ticks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_photos" ADD CONSTRAINT "dorm_cleaning_photos_duty_id_dorm_cleaning_duties_id_fk" FOREIGN KEY ("duty_id") REFERENCES "public"."dorm_cleaning_duties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_photos" ADD CONSTRAINT "dorm_cleaning_photos_sent_by_students_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_cleaning_proof_hours" ADD CONSTRAINT "dorm_cleaning_proof_hours_set_by_accounts_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_cleaning_photos_one_per_side" ON "dorm_cleaning_photos" USING btree ("duty_id","side");