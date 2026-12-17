CREATE TABLE "dorm_cleaning_days" (
	"dorm" "dorm" NOT NULL,
	"day" date NOT NULL,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dorm_cleaning_days_day_dorm_pk" PRIMARY KEY("day","dorm")
);
--> statement-breakpoint
ALTER TABLE "dorm_cleaning_duties" ALTER COLUMN "created_by" DROP NOT NULL;