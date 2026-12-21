ALTER TABLE "download_requests" ADD COLUMN "requester_name" varchar(255);--> statement-breakpoint
ALTER TABLE "download_requests" ADD COLUMN "reason" text;--> statement-breakpoint
ALTER TABLE "hero_profile" ADD COLUMN "cv_original_filename" varchar(255);