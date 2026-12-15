CREATE TABLE "counselling_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"scores" smallint[] NOT NULL,
	"suggestion" text NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "counselling_evaluations_one_per_session" UNIQUE("session_id"),
	CONSTRAINT "counselling_evaluations_a_score_for_each_statement" CHECK (cardinality("counselling_evaluations"."scores") = 9
        and array_position("counselling_evaluations"."scores", null) is null
        and 1 <= all("counselling_evaluations"."scores")
        and 5 >= all("counselling_evaluations"."scores")),
	CONSTRAINT "counselling_evaluations_suggestion_length" CHECK (btrim("counselling_evaluations"."suggestion") <> ''
        and char_length("counselling_evaluations"."suggestion") <= 6000)
);
--> statement-breakpoint
ALTER TABLE "counselling_sessions" ADD COLUMN "asks_evaluation" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "counselling_evaluations" ADD CONSTRAINT "counselling_evaluations_session_id_counselling_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."counselling_sessions"("id") ON DELETE no action ON UPDATE no action;