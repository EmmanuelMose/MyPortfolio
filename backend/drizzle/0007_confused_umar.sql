ALTER TABLE "visitors" ALTER COLUMN "username" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "visitors" ADD COLUMN "email" varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE "visitors" ADD COLUMN "otp_code" varchar(10);--> statement-breakpoint
ALTER TABLE "visitors" ADD COLUMN "otp_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "visitors" ADD COLUMN "otp_verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_email_unique" UNIQUE("email");