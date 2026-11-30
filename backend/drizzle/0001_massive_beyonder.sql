ALTER TABLE "hero_profile" ALTER COLUMN "cv_cloudinary_url" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "hero_profile" ALTER COLUMN "cv_upload_url" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "resume" ALTER COLUMN "file_cloudinary_url" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "resume" ALTER COLUMN "file_url" SET NOT NULL;