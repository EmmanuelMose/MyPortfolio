CREATE TABLE "visitors" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" varchar(255) NOT NULL,
	"visitor_token" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp,
	CONSTRAINT "visitors_visitor_token_unique" UNIQUE("visitor_token")
);
--> statement-breakpoint
DROP INDEX "conversations_pair_unique";--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "participant_a_type" varchar(20) DEFAULT 'admin' NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "participant_b_type" varchar(20) DEFAULT 'admin' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_pair_unique" ON "conversations" USING btree ("participant_a_id","participant_a_type","participant_b_id","participant_b_type");