CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"kind" text NOT NULL,
	"origin" text DEFAULT 'manual' NOT NULL,
	"storeId" text NOT NULL,
	"pathname" text NOT NULL,
	"filename" text NOT NULL,
	"mimeType" text NOT NULL,
	"sizeBytes" bigint NOT NULL,
	"checksum" text,
	"status" text DEFAULT 'uploading' NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"uploadedBy" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"deletedAt" timestamp with time zone,
	CONSTRAINT "media_assets_storeId_pathname_unique" UNIQUE("storeId","pathname"),
	CONSTRAINT "media_assets_kind" CHECK ("kind" in ('image','video')),
	CONSTRAINT "media_assets_origin" CHECK ("origin" in ('manual','generated','rendered')),
	CONSTRAINT "media_assets_status" CHECK ("status" in ('uploading','ready','failed') and ("status" <> 'ready' or "checksum" is not null))
);
--> statement-breakpoint
CREATE TABLE "social_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"postId" uuid NOT NULL,
	"revisionId" uuid,
	"type" text NOT NULL,
	"actorType" text NOT NULL,
	"actorId" text,
	"metadata" jsonb,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_events_actor" CHECK ("actorType" in ('user','agent','workflow','system'))
);
--> statement-breakpoint
CREATE TABLE "social_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"series" text,
	"month" text,
	"origin" text DEFAULT 'manual' NOT NULL,
	"automationKey" text UNIQUE,
	"currentRevisionId" uuid NOT NULL,
	"lockVersion" integer DEFAULT 1 NOT NULL,
	"createdBy" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"archivedAt" timestamp with time zone,
	CONSTRAINT "social_posts_origin" CHECK ("origin" in ('manual','workflow','agent')),
	CONSTRAINT "social_posts_month" CHECK ("month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);
--> statement-breakpoint
CREATE TABLE "social_revision_assets" (
	"revisionId" uuid,
	"assetId" uuid NOT NULL,
	"role" text,
	"position" integer,
	"altText" text,
	CONSTRAINT "social_revision_assets_pkey" PRIMARY KEY("revisionId","role","position"),
	CONSTRAINT "social_revision_assets_role" CHECK ("role" in ('primary','slide','thumbnail')),
	CONSTRAINT "social_revision_assets_position" CHECK ("position" >= 0 and ("role" = 'slide' or "position" = 0))
);
--> statement-breakpoint
CREATE TABLE "social_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"postId" uuid NOT NULL,
	"version" integer NOT NULL,
	"title" text NOT NULL,
	"format" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"captions" jsonb NOT NULL,
	"sourceData" jsonb,
	"generation" jsonb,
	"basedOnRevisionId" uuid,
	"createdBy" text,
	"approvedBy" text,
	"approvedAt" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_revisions_postId_version_unique" UNIQUE("postId","version"),
	CONSTRAINT "social_revisions_postId_id_unique" UNIQUE("postId","id"),
	CONSTRAINT "social_revisions_version" CHECK ("version" > 0),
	CONSTRAINT "social_revisions_format" CHECK ("format" in ('video','carousel','image','text')),
	CONSTRAINT "social_revisions_status" CHECK ("status" in ('draft','in_review','approved','changes_requested')),
	CONSTRAINT "social_revisions_approval" CHECK (("status" = 'approved') = ("approvedAt" is not null) and ("approvedBy" is null or "status" = 'approved'))
);
--> statement-breakpoint
CREATE INDEX "social_events_postId_createdAt_index" ON "social_events" ("postId","createdAt");--> statement-breakpoint
CREATE INDEX "social_posts_updatedAt_index" ON "social_posts" ("updatedAt");--> statement-breakpoint
CREATE INDEX "social_revision_assets_assetId_index" ON "social_revision_assets" ("assetId");--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploadedBy_users_id_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_events" ADD CONSTRAINT "social_events_postId_social_posts_id_fkey" FOREIGN KEY ("postId") REFERENCES "social_posts"("id");--> statement-breakpoint
ALTER TABLE "social_events" ADD CONSTRAINT "social_events_actorId_users_id_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_events" ADD CONSTRAINT "social_events_revision_fk" FOREIGN KEY ("postId","revisionId") REFERENCES "social_revisions"("postId","id");--> statement-breakpoint
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_createdBy_users_id_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_current_revision_fk" FOREIGN KEY ("id","currentRevisionId") REFERENCES "social_revisions"("postId","id");--> statement-breakpoint
ALTER TABLE "social_revision_assets" ADD CONSTRAINT "social_revision_assets_revisionId_social_revisions_id_fkey" FOREIGN KEY ("revisionId") REFERENCES "social_revisions"("id");--> statement-breakpoint
ALTER TABLE "social_revision_assets" ADD CONSTRAINT "social_revision_assets_assetId_media_assets_id_fkey" FOREIGN KEY ("assetId") REFERENCES "media_assets"("id");--> statement-breakpoint
ALTER TABLE "social_revisions" ADD CONSTRAINT "social_revisions_postId_social_posts_id_fkey" FOREIGN KEY ("postId") REFERENCES "social_posts"("id");--> statement-breakpoint
ALTER TABLE "social_revisions" ADD CONSTRAINT "social_revisions_createdBy_users_id_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_revisions" ADD CONSTRAINT "social_revisions_approvedBy_users_id_fkey" FOREIGN KEY ("approvedBy") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_revisions" ADD CONSTRAINT "social_revisions_parent_fk" FOREIGN KEY ("postId","basedOnRevisionId") REFERENCES "social_revisions"("postId","id");