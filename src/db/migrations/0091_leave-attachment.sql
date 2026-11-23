ALTER TABLE "dorm_leaves" ADD COLUMN "file_key" text;--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD COLUMN "file_name" text;--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD COLUMN "file_content_type" text;--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD COLUMN "file_size" integer;--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD CONSTRAINT "dorm_leaves_fileKey_unique" UNIQUE("file_key");--> statement-breakpoint
ALTER TABLE "dorm_leaves" ADD CONSTRAINT "dorm_leaves_attachment_is_whole" CHECK (("dorm_leaves"."file_name" is null) = ("dorm_leaves"."file_content_type" is null) and ("dorm_leaves"."file_name" is null) = ("dorm_leaves"."file_size" is null) and ("dorm_leaves"."file_key" is null or "dorm_leaves"."file_name" is not null));