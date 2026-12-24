CREATE TABLE "email_thread_map" (
	"id" serial PRIMARY KEY NOT NULL,
	"message_id" varchar(255) NOT NULL,
	"contact_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "email_thread_map_message_id_unique" UNIQUE("message_id")
);
--> statement-breakpoint
ALTER TABLE "email_thread_map" ADD CONSTRAINT "email_thread_map_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE cascade ON UPDATE no action;