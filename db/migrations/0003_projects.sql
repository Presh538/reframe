CREATE TABLE "project" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"source_gz" "bytea" NOT NULL,
	"state" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "project_name_check" CHECK (char_length("project"."name") between 1 and 120),
	CONSTRAINT "project_source_size_check" CHECK (octet_length("project"."source_gz") between 1 and 2097152),
	CONSTRAINT "project_revision_check" CHECK ("project"."revision" > 0)
);
--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_user_updated_idx" ON "project" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "project_deleted_idx" ON "project" USING btree ("deleted_at") WHERE "project"."deleted_at" is not null;