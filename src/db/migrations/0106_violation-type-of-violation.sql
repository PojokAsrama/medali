ALTER TYPE "public"."dorm_violation_change_action" ADD VALUE 'typed';--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD COLUMN "type_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD COLUMN "points" integer;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "type_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD CONSTRAINT "dorm_violation_changes_type_id_dorm_violation_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."dorm_violation_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_type_id_dorm_violation_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."dorm_violation_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD CONSTRAINT "dorm_violation_changes_type_only_when_typed" CHECK (("dorm_violation_changes"."action"::text = 'typed') = ("dorm_violation_changes"."type_id" is not null) and ("dorm_violation_changes"."type_id" is null) = ("dorm_violation_changes"."points" is null));--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_points_of_type" CHECK (("dorm_violations"."type_id" is null and "dorm_violations"."points" = 0) or ("dorm_violations"."type_id" is not null and "dorm_violations"."points" between 1 and 1000));