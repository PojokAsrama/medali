CREATE TYPE "public"."dorm_leave_reviewer" AS ENUM('compliance', 'health');--> statement-breakpoint
CREATE TABLE "dorm_leave_recommendations" (
	"leave_id" uuid NOT NULL,
	"reviewer" "dorm_leave_reviewer" NOT NULL,
	"recommended_by" uuid NOT NULL,
	"recommended_at" timestamp with time zone NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	CONSTRAINT "dorm_leave_recommendations_leave_id_reviewer_pk" PRIMARY KEY("leave_id","reviewer"),
	CONSTRAINT "dorm_leave_recommendations_note_length" CHECK (char_length("dorm_leave_recommendations"."note") <= 500)
);
--> statement-breakpoint
ALTER TABLE "dorm_leave_recommendations" ADD CONSTRAINT "dorm_leave_recommendations_leave_id_dorm_leaves_id_fk" FOREIGN KEY ("leave_id") REFERENCES "public"."dorm_leaves"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_leave_recommendations" ADD CONSTRAINT "dorm_leave_recommendations_recommended_by_accounts_id_fk" FOREIGN KEY ("recommended_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;