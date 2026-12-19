CREATE TYPE "public"."design_viewport" AS ENUM('mobile', 'desktop');--> statement-breakpoint
CREATE TABLE "design_pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"viewport" "design_viewport" NOT NULL,
	"html_code" text NOT NULL,
	"version" integer NOT NULL,
	"change_summary" text,
	"is_current" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "design_pages" ADD CONSTRAINT "design_pages_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "design_pages_project_name_version_idx" ON "design_pages" USING btree ("project_id","name","version");--> statement-breakpoint
CREATE INDEX "design_pages_project_current_idx" ON "design_pages" USING btree ("project_id","is_current");