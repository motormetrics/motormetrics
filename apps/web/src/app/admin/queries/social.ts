import { db } from "@motormetrics/database/client";
import {
  socialEvents as events,
  socialRevisionAssets as links,
  mediaAssets,
  socialPosts as posts,
  socialRevisions as revisions,
  type SelectMediaAsset,
  users,
} from "@motormetrics/database/schema";
import { requireSocial } from "@web/lib/social/auth";
import {
  platforms,
  type SocialAsset,
  type SocialDetail,
  type SocialRow,
} from "@web/lib/social/types";
import { captionsSchema, sourceSchema } from "@web/lib/social/validation";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

function assetDetails(asset: SelectMediaAsset): SocialAsset {
  const { id, kind, filename, mimeType, sizeBytes, metadata } = asset;
  return {
    id,
    kind,
    filename,
    mimeType,
    sizeBytes,
    width: typeof metadata.width === "number" ? metadata.width : undefined,
    height: typeof metadata.height === "number" ? metadata.height : undefined,
    durationMs:
      typeof metadata.durationMs === "number" ? metadata.durationMs : undefined,
  };
}

const postFields = {
  id: posts.id,
  month: posts.month,
  lockVersion: posts.lockVersion,
  updatedAt: posts.updatedAt,
  archivedAt: posts.archivedAt,
  currentRevisionId: posts.currentRevisionId,
};
function attachments() {
  return db
    .select({
      revisionId: links.revisionId,
      asset: mediaAssets,
      role: links.role,
      altText: links.altText,
    })
    .from(links)
    .innerJoin(mediaAssets, eq(links.assetId, mediaAssets.id))
    .orderBy(links.position, links.role);
}

export async function getSocialPosts(): Promise<SocialRow[]> {
  await requireSocial("read");
  const records = await db
    .select({
      ...postFields,
      title: revisions.title,
      format: revisions.format,
      status: revisions.status,
      version: revisions.version,
      captions: revisions.captions,
    })
    .from(posts)
    .innerJoin(revisions, eq(revisions.id, posts.currentRevisionId))
    .orderBy(desc(posts.updatedAt));
  if (!records.length) return [];
  const media = Map.groupBy(
    await attachments().where(
      inArray(
        links.revisionId,
        records.map((row) => row.currentRevisionId),
      ),
    ),
    (item) => item.revisionId,
  );
  return records.map(
    ({ captions, currentRevisionId, updatedAt, archivedAt, ...row }) => {
      const items = media.get(currentRevisionId) ?? [];
      const preview =
        items.find((item) => item.role === "thumbnail") ?? items[0];
      const channels = captionsSchema.parse(captions);
      return {
        ...row,
        platforms: platforms.filter((key) => channels[key]),
        updatedAt: updatedAt.toISOString(),
        archivedAt: archivedAt?.toISOString() ?? null,
        thumbnail: preview ? assetDetails(preview.asset) : null,
        mediaCount: items.length,
      };
    },
  );
}

export async function getSocialPost(id: string): Promise<SocialDetail | null> {
  await requireSocial("read");
  if (!z.uuid().safeParse(id).success) return null;
  const [[post], versions, media, history] = await db.batch([
    db.select(postFields).from(posts).where(eq(posts.id, id)),
    db
      .select({
        id: revisions.id,
        title: revisions.title,
        format: revisions.format,
        status: revisions.status,
        version: revisions.version,
        createdAt: revisions.createdAt,
        updatedAt: revisions.updatedAt,
        captions: revisions.captions,
        sourceData: sql<unknown>`${revisions.sourceData} - 'counts'`,
      })
      .from(revisions)
      .where(eq(revisions.postId, id))
      .orderBy(desc(revisions.version)),
    attachments().where(
      inArray(
        links.revisionId,
        db
          .select({ id: revisions.id })
          .from(revisions)
          .where(eq(revisions.postId, id)),
      ),
    ),
    db
      .select({
        id: events.id,
        revisionId: events.revisionId,
        type: events.type,
        actor: users.name,
        actorType: events.actorType,
        metadata: events.metadata,
        createdAt: events.createdAt,
      })
      .from(events)
      .leftJoin(users, eq(events.actorId, users.id))
      .where(eq(events.postId, id))
      .orderBy(desc(events.createdAt)),
  ]);
  if (!post) return null;
  return {
    ...post,
    updatedAt: post.updatedAt.toISOString(),
    archivedAt: post.archivedAt?.toISOString() ?? null,
    revisions: versions.map(
      ({ captions, sourceData, updatedAt, createdAt, ...revision }) => ({
        ...revision,
        captions: captionsSchema.parse(captions),
        updatedAt: updatedAt.toISOString(),
        createdAt: createdAt.toISOString(),
        sourceData: sourceData ? sourceSchema.parse(sourceData) : null,
        assets: media
          .filter((item) => item.revisionId === revision.id)
          .map((item) => ({
            ...assetDetails(item.asset),
            role: item.role,
            altText: item.altText ?? undefined,
          })),
      }),
    ),
    events: history.map(
      ({ actor, actorType, metadata, createdAt, ...event }) => ({
        ...event,
        actor: actor ?? (actorType === "user" ? "Deleted user" : actorType),
        comment:
          typeof metadata?.comment === "string" ? metadata.comment : null,
        createdAt: createdAt.toISOString(),
      }),
    ),
  };
}
