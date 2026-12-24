import { db } from "@motormetrics/database/client";
import {
  socialEvents as events,
  socialRevisionAssets as links,
  mediaAssets,
  socialPosts as posts,
  socialRevisions as revisions,
  socialAccounts,
  users,
} from "@motormetrics/database/schema";
import { requireSocial } from "@web/lib/social/auth";
import { assetDetails } from "@web/lib/social/media-server";
import {
  deliveryState,
  platforms,
  type SocialDetail,
  type SocialRow,
} from "@web/lib/social/types";
import { captionsSchema, sourceSchema } from "@web/lib/social/validation";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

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
      asset: {
        id: mediaAssets.id,
        kind: mediaAssets.kind,
        filename: mediaAssets.filename,
        mimeType: mediaAssets.mimeType,
        sizeBytes: mediaAssets.sizeBytes,
        metadata: sql<
          Record<string, unknown>
        >`${mediaAssets.metadata} - 'encryption'`,
      },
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
  const [attached, history] = await db.batch([
    attachments().where(
      inArray(
        links.revisionId,
        records.map((row) => row.currentRevisionId),
      ),
    ),
    db
      .select({
        postId: events.postId,
        revisionId: events.revisionId,
        type: events.type,
      })
      .from(events)
      .where(
        inArray(events.type, [
          "published.instagram",
          "unpublished.instagram",
          "publish.failed",
        ]),
      ),
  ]);
  const media = Map.groupBy(attached, (item) => item.revisionId);
  const deliveries = Map.groupBy(history, (event) => event.postId);
  return records.map(
    ({ captions, currentRevisionId, updatedAt, archivedAt, ...row }) => {
      const items = media.get(currentRevisionId) ?? [];
      const preview =
        items.find((item) => item.role === "thumbnail") ?? items[0];
      const channels = captionsSchema.parse(captions);
      return {
        ...row,
        delivery: deliveryState(
          { ...row, id: currentRevisionId, captions: channels },
          deliveries.get(row.id) ?? [],
          !archivedAt,
        ),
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
        link: revisions.link,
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
        // A review comment, or why a scheduled publish failed.
        comment:
          typeof metadata?.comment === "string"
            ? metadata.comment
            : typeof metadata?.message === "string"
              ? metadata.message
              : null,
        stage:
          metadata?.stage === "reel" || metadata?.stage === "story"
            ? metadata.stage
            : undefined,
        createdAt: createdAt.toISOString(),
      }),
    ),
  };
}

export async function getInstagramAccount() {
  await requireSocial("read");
  const [account] = await db
    .select({ username: socialAccounts.username })
    .from(socialAccounts)
    .where(eq(socialAccounts.platform, "instagram"))
    .orderBy(desc(socialAccounts.updatedAt))
    .limit(1);
  return account?.username ?? null;
}
