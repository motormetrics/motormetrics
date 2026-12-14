CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"kind" text NOT NULL,
	"origin" text DEFAULT 'manual' NOT NULL,
	"store_id" text NOT NULL,
	"pathname" text NOT NULL,
	"filename" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"checksum" text,
	"status" text DEFAULT 'uploading' NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"uploaded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "media_assets_store_id_pathname_unique" UNIQUE("store_id","pathname"),
	CONSTRAINT "media_assets_kind" CHECK ("kind" in ('image','video')),
	CONSTRAINT "media_assets_origin" CHECK ("origin" in ('manual','generated','rendered')),
	CONSTRAINT "media_assets_status" CHECK ("status" in ('uploading','ready','failed') and ("status" <> 'ready' or "checksum" is not null))
);
--> statement-breakpoint
CREATE TABLE "social_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"post_id" uuid NOT NULL,
	"revision_id" uuid,
	"type" text NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_events_actor" CHECK ("actor_type" in ('user','agent','workflow','system'))
);
--> statement-breakpoint
CREATE TABLE "social_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"series" text,
	"month" text,
	"origin" text DEFAULT 'manual' NOT NULL,
	"automation_key" text UNIQUE,
	"current_revision_id" uuid NOT NULL,
	"lock_version" integer DEFAULT 1 NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "social_posts_origin" CHECK ("origin" in ('manual','workflow','agent')),
	CONSTRAINT "social_posts_month" CHECK ("month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);
--> statement-breakpoint
CREATE TABLE "social_revision_assets" (
	"revision_id" uuid,
	"asset_id" uuid NOT NULL,
	"role" text,
	"position" integer,
	"alt_text" text,
	CONSTRAINT "social_revision_assets_pkey" PRIMARY KEY("revision_id","role","position"),
	CONSTRAINT "social_revision_assets_role" CHECK ("role" in ('primary','slide','thumbnail')),
	CONSTRAINT "social_revision_assets_position" CHECK ("position" >= 0 and ("role" = 'slide' or "position" = 0))
);
--> statement-breakpoint
CREATE TABLE "social_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"post_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"title" text NOT NULL,
	"format" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"captions" jsonb NOT NULL,
	"source_data" jsonb,
	"generation" jsonb,
	"based_on_revision_id" uuid,
	"created_by" text,
	"approved_by" text,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_revisions_post_id_version_unique" UNIQUE("post_id","version"),
	CONSTRAINT "social_revisions_post_id_id_unique" UNIQUE("post_id","id"),
	CONSTRAINT "social_revisions_version" CHECK ("version" > 0),
	CONSTRAINT "social_revisions_format" CHECK ("format" in ('video','carousel','image','text')),
	CONSTRAINT "social_revisions_status" CHECK ("status" in ('draft','in_review','approved','changes_requested')),
	CONSTRAINT "social_revisions_approval" CHECK (("status" = 'approved') = ("approved_at" is not null) and ("approved_by" is null or "status" = 'approved'))
);
--> statement-breakpoint
CREATE INDEX "social_events_post_id_created_at_index" ON "social_events" ("post_id","created_at");--> statement-breakpoint
CREATE INDEX "social_posts_updated_at_index" ON "social_posts" ("updated_at");--> statement-breakpoint
CREATE INDEX "social_revision_assets_asset_id_index" ON "social_revision_assets" ("asset_id");--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaded_by_users_id_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_events" ADD CONSTRAINT "social_events_post_id_social_posts_id_fkey" FOREIGN KEY ("post_id") REFERENCES "social_posts"("id");--> statement-breakpoint
ALTER TABLE "social_events" ADD CONSTRAINT "social_events_actor_id_users_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_events" ADD CONSTRAINT "social_events_revision_fk" FOREIGN KEY ("post_id","revision_id") REFERENCES "social_revisions"("post_id","id");--> statement-breakpoint
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_created_by_users_id_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_current_revision_fk" FOREIGN KEY ("id","current_revision_id") REFERENCES "social_revisions"("post_id","id");--> statement-breakpoint
ALTER TABLE "social_revision_assets" ADD CONSTRAINT "social_revision_assets_revision_id_social_revisions_id_fkey" FOREIGN KEY ("revision_id") REFERENCES "social_revisions"("id");--> statement-breakpoint
ALTER TABLE "social_revision_assets" ADD CONSTRAINT "social_revision_assets_asset_id_media_assets_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "media_assets"("id");--> statement-breakpoint
ALTER TABLE "social_revisions" ADD CONSTRAINT "social_revisions_post_id_social_posts_id_fkey" FOREIGN KEY ("post_id") REFERENCES "social_posts"("id");--> statement-breakpoint
ALTER TABLE "social_revisions" ADD CONSTRAINT "social_revisions_created_by_users_id_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_revisions" ADD CONSTRAINT "social_revisions_approved_by_users_id_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_revisions" ADD CONSTRAINT "social_revisions_parent_fk" FOREIGN KEY ("post_id","based_on_revision_id") REFERENCES "social_revisions"("post_id","id");