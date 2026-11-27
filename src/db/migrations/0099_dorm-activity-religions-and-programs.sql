ALTER TABLE "dorm_activity_versions" ADD COLUMN "religions" "religion"[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_activity_versions" ADD COLUMN "study_program_ids" integer[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_activity_versions" ADD CONSTRAINT "dorm_activity_versions_religions_without_empty" CHECK (array_position("dorm_activity_versions"."religions", null) is null);--> statement-breakpoint
ALTER TABLE "dorm_activity_versions" ADD CONSTRAINT "dorm_activity_versions_study_programs_without_empty" CHECK (array_position("dorm_activity_versions"."study_program_ids", null) is null);--> statement-breakpoint
-- Added by hand. An activity whose attendance the floor commanders fill
-- was for the Muslim residents by itself; it now follows Agama peserta,
-- so those already kept are for Islam, and nothing counted changes.
UPDATE "dorm_activity_versions" SET "religions" = '{islam}' WHERE "by_floor_commanders";
