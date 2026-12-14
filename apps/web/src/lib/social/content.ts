import { randomUUID } from "node:crypto";
import { db } from "@motormetrics/database/client";
import {
  socialEvents as events,
  socialRevisionAssets as links,
  mediaAssets as media,
  socialPosts as posts,
  socialRevisions as revisions,
  socialAccounts,
} from "@motormetrics/database/schema";
import {
  decryptToken,
  InstagramError,
  instagramCaption,
  publishReel,
} from "@web/lib/social/instagram";
import { mediaAvailable, readMedia } from "@web/lib/social/media-server";
import { registrationSnapshot } from "@web/lib/social/snapshot";
import type {
  DraftInput,
  Format,
  PostAction,
  Status,
} from "@web/lib/social/types";
import {
  allowAction,
  captionsSchema,
  draftSchema,
  requireComplete,
  SocialError,
} from "@web/lib/social/validation";
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  notExists,
  sql,
  type WithSubquery,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

const stale = "This post changed. Refresh and review the latest version.";
type Head = {
  id: string;
  lockVersion: number;
  currentRevisionId: string;
  month: string | null;
  format: Format;
  version: number;
  status: Status;
  archivedAt: Date | null;
};
async function getHead(
  id: string,
  lockVersion: number,
  action: PostAction | "save",
): Promise<Head> {
  const [head] = await db
    .select({
      id: posts.id,
      month: posts.month,
      format: revisions.format,
      archivedAt: posts.archivedAt,
      currentRevisionId: posts.currentRevisionId,
      lockVersion: posts.lockVersion,
      status: revisions.status,
      version: revisions.version,
    })
    .from(posts)
    .innerJoin(revisions, eq(posts.currentRevisionId, revisions.id))
    .where(eq(posts.id, id));
  if (!head || head.lockVersion !== lockVersion) throw new SocialError(stale);
  allowAction(action, head.status, !!head.archivedAt);
  return head;
}

async function checkAssets(input: DraftInput, verifyStorage = false) {
  if (input.assets.length === 0) return;
  const assets = await db
    .select({
      id: media.id,
      kind: media.kind,
      storeId: media.storeId,
      pathname: media.pathname,
      mimeType: media.mimeType,
      sizeBytes: media.sizeBytes,
      metadata: media.metadata,
    })
    .from(media)
    .where(
      and(
        inArray(
          media.id,
          input.assets.map((item) => item.assetId),
        ),
        eq(media.status, "ready"),
        isNull(media.deletedAt),
      ),
    );
  for (const item of input.assets) {
    const expected =
      input.format === "video" && item.role === "primary" ? "video" : "image";
    if (
      !assets.some(
        (asset) => asset.id === item.assetId && asset.kind === expected,
      )
    )
      throw new SocialError(`Attach a ready ${expected} file.`);
  }
  if (
    verifyStorage &&
    !(await Promise.all(assets.map(mediaAvailable))).every(Boolean)
  ) {
    throw new SocialError(
      "One or more attachments are unavailable. Check media storage or replace the missing media.",
    );
  }
}

function attachments(input: DraftInput) {
  return input.assets.map((asset, index) => ({
    ...asset,
    position: asset.role === "slide" ? index : 0,
  }));
}

const headFields = {
  id: posts.id,
  lockVersion: posts.lockVersion,
  currentRevisionId: posts.currentRevisionId,
};
type Changed = ReturnType<typeof advance>;

// Drizzle only builds INSERT ... SELECT when the select lists every column
// of the table in schema order, so the inserts below that copy from an
// earlier step spell out the column defaults (gen_random_uuid(), now(),
// 'draft') and cast their nulls and parameters to the column types.
const now = (name: string) => sql<Date>`now()`.as(name);

// All writes, including the event, depend on the row returned by the
// optimistic update. A lost race produces no side effects. Neon HTTP sends
// the whole mutation as one PostgreSQL statement.
// A null actor is a workflow, such as the monthly rendered race.
async function commit(
  changed: Changed,
  steps: WithSubquery[],
  actor: string | null,
  type: string,
  comment?: string,
  details?: Record<string, unknown>,
) {
  const metadata = comment ? { ...details, comment } : details;
  const recorded = db.$with("recorded").as(
    db
      .insert(events)
      .select(
        db
          .select({
            id: sql<string>`gen_random_uuid()`.as("id"),
            postId: changed.id,
            revisionId: changed.currentRevisionId,
            type: sql<string>`${type}::text`.as("type"),
            actorType: sql<"user" | "workflow">`${
              actor ? "user" : "workflow"
            }::text`.as("actor_type"),
            actorId: sql<string | null>`${actor}::text`.as("actor_id"),
            metadata: sql<Record<string, unknown> | null>`${
              metadata ? JSON.stringify(metadata) : null
            }::jsonb`.as("metadata"),
            createdAt: now("created_at"),
          })
          .from(changed),
      )
      .returning({ id: events.id }),
  );
  const [row] = await db
    .with(changed, ...steps, recorded)
    .select({ id: changed.id, lockVersion: changed.lockVersion })
    .from(changed);
  if (!row) throw new SocialError(stale);
  return row;
}

function advance(
  head: Head,
  revisionId = head.currentRevisionId,
  archived = false,
) {
  return db.$with("changed").as(
    db
      .update(posts)
      .set({
        updatedAt: sql`now()`,
        lockVersion: sql`${posts.lockVersion} + 1`,
        currentRevisionId: revisionId,
        archivedAt: archived ? sql`now()` : null,
      })
      .where(
        and(eq(posts.id, head.id), eq(posts.lockVersion, head.lockVersion)),
      )
      .returning(headFields),
  );
}

const current = (changed: Changed) =>
  db.select({ id: changed.currentRevisionId }).from(changed);

// Delete only unused positions. Updating a slot and deleting it in separate
// data-modifying CTEs in one statement would give an unspecified result.
function replaceLinks(changed: Changed, input: DraftInput) {
  // Drizzle has no builder for a set of literal rows, so the attachments
  // arrive as JSON and jsonb_to_recordset turns them into rows.
  const incoming = db
    .$with("incoming", {
      assetId: sql<string>``.as("assetId"),
      role: sql<"primary" | "slide" | "thumbnail">``.as("role"),
      position: sql<number>``.as("position"),
      altText: sql<string | null>``.as("altText"),
    })
    .as(
      sql`select * from jsonb_to_recordset(${JSON.stringify(attachments(input))}::jsonb) as item("assetId" uuid, role text, position integer, "altText" text)`,
    );
  const removed = db.$with("removed").as(
    db
      .delete(links)
      .where(
        and(
          inArray(links.revisionId, current(changed)),
          notExists(
            db
              .select({ role: incoming.role })
              .from(incoming)
              .where(
                and(
                  eq(incoming.role, links.role),
                  eq(incoming.position, links.position),
                ),
              ),
          ),
        ),
      )
      .returning({ revisionId: links.revisionId }),
  );
  const attached = db.$with("attached").as(
    db
      .insert(links)
      .select(
        db
          .select({
            revisionId: changed.currentRevisionId,
            assetId: incoming.assetId,
            role: incoming.role,
            position: incoming.position,
            altText: incoming.altText,
          })
          .from(changed)
          .crossJoin(incoming),
      )
      .onConflictDoUpdate({
        target: [links.revisionId, links.role, links.position],
        // Drizzle has no helper for the EXCLUDED row.
        set: {
          assetId: sql`excluded.${sql.identifier(links.assetId.name)}`,
          altText: sql`excluded.${sql.identifier(links.altText.name)}`,
        },
      })
      .returning({ revisionId: links.revisionId }),
  );
  return [incoming, removed, attached];
}

export async function createSocialDraft(
  actor: string | null,
  input: DraftInput,
  template?: string,
) {
  const draft = draftSchema.parse(input);
  await checkAssets(draft);
  const snapshot = draft.month ? await registrationSnapshot(draft.month) : null;
  // A new post has no race to lose, so every row is inserted from values.
  const postId = randomUUID();
  const revisionId = randomUUID();
  const changed = db.$with("changed").as(
    db
      .insert(posts)
      .values({
        id: postId,
        currentRevisionId: revisionId,
        month: draft.month,
        createdBy: actor,
      })
      .returning(headFields),
  );
  const created = db.$with("created").as(
    db
      .insert(revisions)
      .values({
        id: revisionId,
        postId,
        version: 1,
        title: draft.title,
        format: draft.format,
        captions: draft.captions,
        link: draft.link ?? null,
        sourceData: snapshot,
        createdBy: actor,
      })
      .returning({ id: revisions.id }),
  );
  const rows = attachments(draft);
  const steps: WithSubquery[] = [created];
  if (rows.length > 0)
    steps.push(
      db.$with("attached").as(
        db
          .insert(links)
          .values(rows.map((row) => ({ ...row, revisionId })))
          .returning({ revisionId: links.revisionId }),
      ),
    );
  return commit(
    changed,
    steps,
    actor,
    "post.created",
    undefined,
    template ? { template } : undefined,
  );
}

export async function saveSocialDraft(
  actor: string,
  id: string,
  lockVersion: number,
  input: DraftInput,
) {
  const draft = draftSchema.parse(input);
  const head = await getHead(id, lockVersion, "save");
  if (head.month !== draft.month)
    throw new SocialError("A draft cannot change its reporting month.");
  if (head.format !== draft.format)
    throw new SocialError("A draft cannot change its format.");
  await checkAssets(draft);
  const changed = advance(head);
  const saved = db.$with("saved").as(
    db
      .update(revisions)
      .set({
        title: draft.title,
        captions: draft.captions,
        link: draft.link ?? null,
        updatedAt: sql`now()`,
      })
      .where(inArray(revisions.id, current(changed)))
      .returning({ id: revisions.id }),
  );
  return commit(
    changed,
    [saved, ...replaceLinks(changed, draft)],
    actor,
    "draft.saved",
  );
}

async function fork(
  actor: string,
  head: Head,
  action: "restore" | "revise" | "duplicate",
  revisionId?: string,
) {
  const source = action === "restore" ? revisionId : head.currentRevisionId;
  if (!source || (action === "restore" && source === head.currentRevisionId))
    throw new SocialError("Choose a previous revision.");
  const duplicate = action === "duplicate";
  const newId = randomUUID();
  // The source is scoped to this post. Missing versions cannot create a
  // partial copy because the current revision is a mandatory composite FK.
  const changed: Changed = duplicate
    ? db.$with("changed").as(
        db
          .insert(posts)
          .select(
            db
              .select({
                id: sql<string>`gen_random_uuid()`.as("id"),
                series: posts.series,
                month: posts.month,
                origin: sql<"manual">`'manual'`.as("origin"),
                automationKey: sql<string | null>`null::text`.as(
                  "automation_key",
                ),
                currentRevisionId: sql<string>`${newId}::uuid`.as(
                  "current_revision_id",
                ),
                lockVersion: sql<number>`1`.as("lock_version"),
                createdBy: sql<string>`${actor}::text`.as("created_by"),
                createdAt: now("created_at"),
                updatedAt: now("updated_at"),
                archivedAt: sql<Date | null>`null::timestamptz`.as(
                  "archived_at",
                ),
              })
              .from(posts)
              .where(
                and(
                  eq(posts.id, head.id),
                  eq(posts.lockVersion, head.lockVersion),
                ),
              ),
          )
          .returning(headFields),
      )
    : advance(head, newId);
  const original = alias(revisions, "original");
  const copied = db.$with("copied").as(
    db
      .insert(revisions)
      .select(
        db
          .select({
            id: changed.currentRevisionId,
            postId: changed.id,
            version:
              sql<number>`${duplicate ? 1 : head.version + 1}::integer`.as(
                "version",
              ),
            title: duplicate
              ? sql<string>`left('Copy of ' || ${original.title}, 180)`.as(
                  "title",
                )
              : original.title,
            format: original.format,
            status: sql<"draft">`'draft'`.as("status"),
            captions: original.captions,
            link: original.link,
            sourceData: original.sourceData,
            generation: sql<unknown>`null::jsonb`.as("generation"),
            basedOnRevisionId: sql<string | null>`${
              duplicate ? null : source
            }::uuid`.as("based_on_revision_id"),
            createdBy: sql<string>`${actor}::text`.as("created_by"),
            approvedBy: sql<string | null>`null::text`.as("approved_by"),
            approvedAt: sql<Date | null>`null::timestamptz`.as("approved_at"),
            createdAt: now("created_at"),
            updatedAt: now("updated_at"),
          })
          .from(changed)
          .crossJoin(original)
          .where(and(eq(original.id, source), eq(original.postId, head.id))),
      )
      .returning({ id: revisions.id }),
  );
  const attached = db.$with("attached").as(
    db
      .insert(links)
      .select(
        db
          .select({
            revisionId: copied.id,
            assetId: links.assetId,
            role: links.role,
            position: links.position,
            altText: links.altText,
          })
          .from(copied)
          .crossJoin(links)
          .where(eq(links.revisionId, source)),
      )
      .returning({ revisionId: links.revisionId }),
  );
  return commit(
    changed,
    [copied, attached],
    actor,
    duplicate
      ? "post.duplicated"
      : action === "restore"
        ? "revision.restored"
        : "revision.created",
  );
}

async function validateForReview(head: Head) {
  const [[revision], assets] = await db.batch([
    db
      .select({
        title: revisions.title,
        format: revisions.format,
        captions: revisions.captions,
      })
      .from(revisions)
      .where(eq(revisions.id, head.currentRevisionId)),
    db
      .select({ assetId: links.assetId, role: links.role })
      .from(links)
      .where(eq(links.revisionId, head.currentRevisionId)),
  ]);
  const draft = draftSchema.parse({ ...revision, assets, month: head.month });
  requireComplete(draft);
  await checkAssets(draft, true);
}

export async function changeSocialPost(
  actor: string,
  id: string,
  lockVersion: number,
  action: PostAction,
  options: { comment?: string; revisionId?: string } = {},
) {
  const head = await getHead(id, lockVersion, action);
  if (action === "archive" || action === "unarchive")
    return commit(
      advance(head, head.currentRevisionId, action === "archive"),
      [],
      actor,
      action === "archive" ? "post.archived" : "post.unarchived",
    );
  if (action === "restore" || action === "revise" || action === "duplicate")
    return fork(actor, head, action, options.revisionId);
  if (options.revisionId && options.revisionId !== head.currentRevisionId)
    throw new SocialError(stale);
  if (action === "request_changes" && !options.comment?.trim())
    throw new SocialError("Explain what needs changing.");
  if (action !== "request_changes") await validateForReview(head);
  const status = (
    {
      submit: "in_review",
      approve: "approved",
      request_changes: "changes_requested",
    } as const
  )[action];
  const event = {
    submit: "review.submitted",
    approve: "review.approved",
    request_changes: "review.changes_requested",
  }[action];
  const changed = advance(head);
  const approved = action === "approve";
  const reviewed = db.$with("reviewed").as(
    db
      .update(revisions)
      .set({
        status,
        updatedAt: sql`now()`,
        approvedAt: approved ? sql`now()` : null,
        approvedBy: approved ? actor : null,
      })
      .where(inArray(revisions.id, current(changed)))
      .returning({ id: revisions.id }),
  );
  return commit(
    changed,
    [reviewed],
    actor,
    event,
    action === "request_changes" ? options.comment : undefined,
  );
}

export const instagramPublished = "published.instagram";

// Publishes the current, approved video revision as an Instagram Reel and
// records it, so the same revision is not published twice.
export async function publishToInstagram(
  postId: string,
  revisionId: string,
  actor: string,
) {
  const [revision] = await db
    .select({
      status: revisions.status,
      format: revisions.format,
      captions: revisions.captions,
      currentRevisionId: posts.currentRevisionId,
      archivedAt: posts.archivedAt,
    })
    .from(revisions)
    .innerJoin(posts, eq(posts.id, revisions.postId))
    .where(and(eq(revisions.id, revisionId), eq(revisions.postId, postId)));
  if (
    !revision ||
    revision.currentRevisionId !== revisionId ||
    revision.archivedAt
  )
    throw new SocialError("Only the current version can be published.");
  if (revision.status !== "approved")
    throw new SocialError("Approve this version before publishing.");
  if (revision.format !== "video")
    throw new SocialError("Only video posts can be published to Instagram.");
  const caption = captionsSchema.parse(revision.captions).instagram;
  if (!caption?.body.trim())
    throw new SocialError("Add an Instagram caption first.");
  const [[published], [asset], [account]] = await db.batch([
    db
      .select({ id: events.id })
      .from(events)
      .where(
        and(
          eq(events.revisionId, revisionId),
          eq(events.type, instagramPublished),
        ),
      )
      .limit(1),
    db
      .select({
        id: media.id,
        storeId: media.storeId,
        pathname: media.pathname,
        mimeType: media.mimeType,
        sizeBytes: media.sizeBytes,
        metadata: media.metadata,
      })
      .from(links)
      .innerJoin(media, eq(media.id, links.assetId))
      .where(
        and(
          eq(links.revisionId, revisionId),
          eq(links.role, "primary"),
          eq(media.kind, "video"),
          eq(media.status, "ready"),
          isNull(media.deletedAt),
        ),
      )
      .limit(1),
    db
      .select({
        externalId: socialAccounts.externalId,
        accessToken: socialAccounts.accessToken,
      })
      .from(socialAccounts)
      .where(eq(socialAccounts.platform, "instagram"))
      .orderBy(desc(socialAccounts.updatedAt))
      .limit(1),
  ]);
  if (published) throw new SocialError("This version is already on Instagram.");
  if (!asset) throw new SocialError("Attach a video first.");
  if (!account) throw new SocialError("Connect Instagram first.");
  const stream = await readMedia(asset, null);
  if (!stream) throw new SocialError("The video file is missing.");
  try {
    const result = await publishReel({
      accountId: account.externalId,
      accessToken: await decryptToken(account.accessToken),
      caption: instagramCaption(caption),
      video: await new Response(stream).arrayBuffer(),
    });
    await db.insert(events).values({
      postId,
      revisionId,
      type: instagramPublished,
      actorType: "user",
      actorId: actor,
      metadata: {
        platform: "instagram",
        accountId: account.externalId,
        ...result,
      },
    });
    return result;
  } catch (error) {
    if (error instanceof InstagramError) throw new SocialError(error.message);
    throw error;
  }
}
