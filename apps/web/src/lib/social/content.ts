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
  assignedAccounts,
  claimOutcome,
  decryptToken,
  deleteMedia,
  InstagramError,
  instagramCaption,
  type PublishClaim,
  publishVideo,
} from "@web/lib/social/instagram";
import { mediaAvailable, readMedia } from "@web/lib/social/media-server";
import { registrationSnapshot } from "@web/lib/social/snapshot";
import {
  type DraftInput,
  type Format,
  liveVersion,
  type PostAction,
  type Status,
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
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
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
  head: Pick<Head, "id" | "lockVersion" | "currentRevisionId">,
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

// Whether a month already has a draft made by a template that is not
// archived. Archiving one lets the next run make it again.
// A post with no month (an evergreen topic) matches other monthless posts.
export async function hasTemplateDraft(month: string | null, template: string) {
  const [existing] = await db
    .select({ id: posts.id })
    .from(posts)
    .innerJoin(events, eq(events.postId, posts.id))
    .where(
      and(
        month === null ? isNull(posts.month) : eq(posts.month, month),
        isNull(posts.archivedAt),
        eq(events.type, "post.created"),
        // Drizzle has no operator for a jsonb field.
        sql`${events.metadata}->>'template' = ${template}`,
      ),
    )
    .limit(1);
  return Boolean(existing);
}

export async function createSocialDraft(
  actor: string | null,
  input: DraftInput,
  template?: string,
  // Kept on the post.created event beside the template, such as the model
  // and the code that made a generated post.
  details?: Record<string, unknown>,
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
    template ? { ...details, template } : undefined,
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
  if (action === "discard") return discardDraft(actor, head);
  if (action === "retry_publish") return retryPublish(actor, head);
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

// Drops the current draft and makes the version before it current again.
// The draft's asset links and events go with it through ON DELETE CASCADE.
// Both the pointer move and the delete hang off the optimistic update, and
// PostgreSQL checks the current-revision FK at the end of the statement.
async function discardDraft(actor: string, head: Head) {
  const [previous] = await db
    .select({ id: revisions.id })
    .from(revisions)
    .where(
      and(eq(revisions.postId, head.id), lt(revisions.version, head.version)),
    )
    .orderBy(desc(revisions.version))
    .limit(1);
  if (!previous)
    throw new SocialError("This is the only version. Delete the post instead.");
  const changed = advance(head, previous.id);
  const discarded = db.$with("discarded").as(
    db
      .delete(revisions)
      .where(
        and(
          eq(revisions.id, head.currentRevisionId),
          inArray(
            revisions.postId,
            db.select({ id: changed.id }).from(changed),
          ),
        ),
      )
      .returning({ id: revisions.id }),
  );
  return commit(changed, [discarded], actor, "revision.discarded", undefined, {
    version: head.version,
  });
}

// Puts an approved version whose 8pm publish failed back in the queue by
// clearing its failure flags. The last failure is kept on the retry event.
async function retryPublish(actor: string, head: Head) {
  const flags = await db
    .select({ type: events.type, metadata: events.metadata })
    .from(events)
    .where(
      and(
        eq(events.revisionId, head.currentRevisionId),
        inArray(events.type, [instagramPublished, publishFailed]),
      ),
    )
    .orderBy(desc(events.createdAt));
  if (flags.some((flag) => flag.type === instagramPublished))
    throw new SocialError("This version is already on Instagram.");
  const failure = flags.find((flag) => flag.type === publishFailed);
  if (!failure) throw new SocialError("This version has no failed publish.");
  const changed = advance(head);
  const cleared = db.$with("cleared").as(
    db
      .delete(events)
      .where(
        and(
          inArray(events.revisionId, current(changed)),
          eq(events.type, publishFailed),
        ),
      )
      .returning({ id: events.id }),
  );
  return commit(changed, [cleared], actor, "publish.retried", undefined, {
    failure: failure.metadata?.message ?? null,
  });
}

// Revisions whose Reel is still on Instagram.
export async function liveInstagramRevisions(postId: string) {
  const history = await db
    .select({ revisionId: events.revisionId, type: events.type })
    .from(events)
    .where(
      and(
        eq(events.postId, postId),
        inArray(events.type, [instagramPublished, instagramUnpublished]),
      ),
    );
  const removed = new Set(
    history
      .filter((event) => event.type === instagramUnpublished)
      .map((event) => event.revisionId),
  );
  return [
    ...new Set(
      history
        .map((event) =>
          event.type === instagramPublished && !removed.has(event.revisionId)
            ? event.revisionId
            : null,
        )
        .filter((revisionId) => revisionId !== null),
    ),
  ];
}

// Deletes the post whatever its state, after removing every version still on
// Instagram. The lock is checked first so a stale delete touches nothing on
// Instagram; a failed removal leaves the post in place to retry. Revisions,
// their asset links and events go with it through ON DELETE CASCADE; the
// media assets stay until the media clean-up.
export async function deleteSocialPost(
  id: string,
  lockVersion: number,
  actor: string,
  live: string[],
) {
  const [current] = await db
    .select({ lockVersion: posts.lockVersion })
    .from(posts)
    .where(eq(posts.id, id))
    .limit(1);
  if (current?.lockVersion !== lockVersion) throw new SocialError(stale);
  for (const revisionId of live)
    await unpublishFromInstagram(id, revisionId, actor);
  const [deleted] = await db
    .delete(posts)
    .where(and(eq(posts.id, id), eq(posts.lockVersion, lockVersion)))
    .returning({ id: posts.id, lockVersion: posts.lockVersion });
  if (!deleted) throw new SocialError(stale);
  return deleted;
}

export const instagramPublished = "published.instagram";
export const instagramStoryPublished = "published.instagram_story";
export const instagramUnpublished = "unpublished.instagram";
// A failed scheduled publish. The revision leaves the 8pm line; revising the
// post makes a new revision, which joins it again once approved.
export const publishFailed = "publish.failed";
// Written just before Meta is asked to publish. Without a published event
// after it, the outcome is unknown and the next attempt asks Meta first.
export const publishStarted = "publish.started";

async function instagramAccount() {
  const [account] = await db
    .select({
      externalId: socialAccounts.externalId,
      accessToken: socialAccounts.accessToken,
    })
    .from(socialAccounts)
    .where(eq(socialAccounts.platform, "instagram"))
    .orderBy(desc(socialAccounts.updatedAt))
    .limit(1);
  if (!account) throw new SocialError("Connect Instagram first.");
  return {
    accountId: account.externalId,
    accessToken: await decryptToken(account.accessToken),
  };
}

const mediaFields = {
  id: media.id,
  storeId: media.storeId,
  pathname: media.pathname,
  mimeType: media.mimeType,
  sizeBytes: media.sizeBytes,
  metadata: media.metadata,
};

// Meta errors keep their InstagramError as the cause, so the scheduled
// publish can retry them and give up at once on everything else.
async function upload<T>(publish: () => Promise<T>) {
  try {
    return await publish();
  } catch (error) {
    if (error instanceof InstagramError)
      throw new SocialError(error.message, { cause: error });
    throw error;
  }
}

function recordEvent(
  postId: string,
  revisionId: string,
  type: string,
  actor: string | null,
  metadata: Record<string, unknown>,
) {
  return db.insert(events).values({
    postId,
    revisionId,
    type,
    actorType: actor ? "user" : "workflow",
    actorId: actor,
    metadata,
  });
}

// The last attempt to publish a Reel or Story from this account, whose
// outcome Meta can still be asked about.
function lastClaim(
  history: {
    type: string;
    metadata: Record<string, unknown> | null;
    createdAt: Date;
  }[],
  mediaType: "REELS" | "STORIES",
  accountId: string,
) {
  const [last] = history
    .filter(
      (event) =>
        event.type === publishStarted &&
        event.metadata?.mediaType === mediaType &&
        event.metadata.accountId === accountId,
    )
    .toSorted((left, right) => +right.createdAt - +left.createdAt);
  return last
    ? {
        ...(last.metadata as unknown as PublishClaim),
        claimedAt: last.createdAt,
      }
    : undefined;
}

// Publishes the current, approved video revision as an Instagram Reel and
// records it, so the same revision is not published twice. A post has one
// Reel at a time: an earlier version has to be removed first. A null actor is
// the 8pm schedule.
export async function publishToInstagram(
  postId: string,
  revisionId: string,
  actor: string | null,
) {
  const [revision] = await db
    .select({
      status: revisions.status,
      format: revisions.format,
      captions: revisions.captions,
      currentRevisionId: posts.currentRevisionId,
      lockVersion: posts.lockVersion,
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
  const [history, [asset]] = await db.batch([
    db
      .select({
        revisionId: events.revisionId,
        type: events.type,
        metadata: events.metadata,
        createdAt: events.createdAt,
      })
      .from(events)
      .where(
        and(
          eq(events.postId, postId),
          inArray(events.type, [
            instagramPublished,
            instagramUnpublished,
            publishStarted,
          ]),
        ),
      ),
    db
      .select(mediaFields)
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
  ]);
  const own = history.filter((event) => event.revisionId === revisionId);
  if (own.some((event) => event.type === instagramPublished))
    throw new SocialError("This version is already on Instagram.");
  const olderLive =
    "An earlier version is still on Instagram. Remove it first.";
  if (liveVersion(history)) throw new SocialError(olderLive);
  if (!asset) throw new SocialError("Attach a video first.");
  const account = await instagramAccount();
  // An earlier version whose outcome was never recorded may be live too.
  for (const [olderId, attempts] of Map.groupBy(
    history,
    (event) => event.revisionId,
  )) {
    const claim = lastClaim(attempts, "REELS", account.accountId);
    if (
      !claim ||
      !olderId ||
      olderId === revisionId ||
      attempts.some((event) => event.type === instagramPublished)
    )
      continue;
    const { published } = await upload(() =>
      claimOutcome(account, "REELS", claim),
    );
    if (!published) continue;
    await recordEvent(postId, olderId, instagramPublished, actor, {
      platform: "instagram",
      accountId: account.accountId,
      ...published,
    });
    throw new SocialError(olderLive);
  }
  const stream = await readMedia(asset, null);
  if (!stream) throw new SocialError("The video file is missing.");
  const result = await upload(async () =>
    publishVideo({
      ...account,
      mediaType: "REELS",
      caption: instagramCaption(caption),
      video: await new Response(stream).arrayBuffer(),
      earlier: lastClaim(own, "REELS", account.accountId),
      // Taken under the post's lock, so of two runs that overlap only one
      // publishes, and a post changed during the upload is not published.
      claim: (claim) =>
        commit(
          advance({
            id: postId,
            lockVersion: revision.lockVersion,
            currentRevisionId: revisionId,
          }),
          [],
          actor,
          publishStarted,
          undefined,
          {
            platform: "instagram",
            accountId: account.accountId,
            mediaType: "REELS",
            ...claim,
          },
        ),
    }),
  );
  await recordEvent(postId, revisionId, instagramPublished, actor, {
    platform: "instagram",
    accountId: account.accountId,
    ...result,
  });
  return result;
}

// Meta's limits for a Story video: 3 to 60 seconds, 100 MB at most.
function fitsStory({
  sizeBytes,
  metadata,
}: {
  sizeBytes: number;
  metadata: Record<string, unknown>;
}) {
  const { durationMs } = metadata;
  return (
    typeof durationMs === "number" &&
    durationMs >= 3_000 &&
    durationMs <= 60_000 &&
    sizeBytes <= 100_000_000
  );
}

// Publishes the revision's Story: the one rendered with its Reel (the final
// frame held for 6 seconds), or else the Reel itself, such as an upload.
// Returns null when there is nothing to post: a Reel that is too long or too
// short for a Story is skipped rather than failed.
export async function publishInstagramStory(
  postId: string,
  revisionId: string,
) {
  const [[reel], history] = await db.batch([
    db
      .select(mediaFields)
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
        type: events.type,
        metadata: events.metadata,
        createdAt: events.createdAt,
      })
      .from(events)
      .where(
        and(
          eq(events.revisionId, revisionId),
          inArray(events.type, [instagramStoryPublished, publishStarted]),
        ),
      ),
  ]);
  if (!reel || history.some((event) => event.type === instagramStoryPublished))
    return null;
  const { storyAssetId } = reel.metadata;
  let story = fitsStory(reel) ? reel : undefined;
  if (typeof storyAssetId === "string") {
    [story] = await db
      .select(mediaFields)
      .from(media)
      .where(
        and(
          eq(media.id, storyAssetId),
          eq(media.status, "ready"),
          isNull(media.deletedAt),
        ),
      );
    if (!story) throw new SocialError("The Story video is missing.");
  }
  if (!story) return null;
  const account = await instagramAccount();
  const stream = await readMedia(story, null);
  if (!stream) throw new SocialError("The Story video is missing.");
  const result = await upload(async () =>
    publishVideo({
      ...account,
      mediaType: "STORIES",
      video: await new Response(stream).arrayBuffer(),
      earlier: lastClaim(history, "STORIES", account.accountId),
      // No lock: only the run that published the Reel gets here, and the post
      // may have been edited since.
      claim: (claim) =>
        recordEvent(postId, revisionId, publishStarted, null, {
          platform: "instagram",
          accountId: account.accountId,
          mediaType: "STORIES",
          ...claim,
        }),
    }),
  );
  await recordEvent(postId, revisionId, instagramStoryPublished, null, {
    platform: "instagram",
    accountId: account.accountId,
    ...result,
  });
  return result;
}

// Whether an account is connected and Meta still accepts its token. If not,
// the 8pm schedule holds the queue, as no post in it is at fault.
export async function instagramConnected() {
  try {
    const { accountId, accessToken } = await instagramAccount();
    const accounts = await assignedAccounts(accessToken);
    return accounts.some((account) => account.id === accountId);
  } catch (error) {
    if (error instanceof SocialError || error instanceof InstagramError)
      return false;
    throw error;
  }
}

// The oldest approved video waiting for Instagram, or null. Nothing is picked
// when the schedule already published in the last 20 hours, so a repeated
// delivery of the same 8pm run cannot post twice in a day. A post whose
// earlier version is still on Instagram waits until that one is removed.
// deliveryState() in types.ts shows the same rules in the admin.
export async function nextInstagramPost() {
  const [recent] = await db
    .select({ id: events.id })
    .from(events)
    .where(
      and(
        eq(events.type, instagramPublished),
        eq(events.actorType, "workflow"),
        gt(events.createdAt, sql`now() - interval '20 hours'`),
      ),
    )
    .limit(1);
  if (recent) return null;
  const live = alias(events, "live");
  const removed = alias(events, "removed");
  const [next] = await db
    .select({ postId: posts.id, revisionId: revisions.id })
    .from(posts)
    .innerJoin(revisions, eq(posts.currentRevisionId, revisions.id))
    .where(
      and(
        isNull(posts.archivedAt),
        eq(revisions.status, "approved"),
        eq(revisions.format, "video"),
        // Drizzle has no operator for reading a key out of a jsonb column.
        sql`${revisions.captions}->'instagram'->>'body' ~ '[^[:space:]]'`,
        notExists(
          db
            .select({ id: live.id })
            .from(live)
            .where(
              and(
                eq(live.postId, posts.id),
                eq(live.type, instagramPublished),
                notExists(
                  db
                    .select({ id: removed.id })
                    .from(removed)
                    .where(
                      and(
                        eq(removed.revisionId, live.revisionId),
                        eq(removed.type, instagramUnpublished),
                      ),
                    ),
                ),
              ),
            ),
        ),
        notExists(
          db
            .select({ id: events.id })
            .from(events)
            .where(
              and(
                eq(events.revisionId, revisions.id),
                inArray(events.type, [instagramPublished, publishFailed]),
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(revisions.approvedAt))
    .limit(1);
  return next ?? null;
}

// Flags a revision whose scheduled publish failed, shown in the admin. Returns
// false, and flags nothing, when another run got its Reel onto Instagram.
export async function recordPublishFailure(
  postId: string,
  revisionId: string,
  stage: "reel" | "story",
  message: string,
) {
  if (
    stage === "reel" &&
    (await liveInstagramRevisions(postId)).includes(revisionId)
  )
    return false;
  await recordEvent(postId, revisionId, publishFailed, null, {
    platform: "instagram",
    stage,
    message,
  });
  return true;
}

// Stories disappear from Instagram on their own after a day.
const storyLifetimeMs = 24 * 60 * 60 * 1000;
const mediaIdOf = (metadata: Record<string, unknown> | null) =>
  typeof metadata?.mediaId === "string" ? metadata.mediaId : null;

// Deletes a revision's Reel from Instagram, and its Story while that is still
// up, then records it. The publish events stay, so neither the 8pm schedule
// nor a manual publish posts the same revision again.
export async function unpublishFromInstagram(
  postId: string,
  revisionId: string,
  actor: string,
) {
  const history = await db
    .select({
      type: events.type,
      metadata: events.metadata,
      createdAt: events.createdAt,
    })
    .from(events)
    .where(
      and(
        eq(events.postId, postId),
        eq(events.revisionId, revisionId),
        inArray(events.type, [
          instagramPublished,
          instagramStoryPublished,
          instagramUnpublished,
        ]),
      ),
    );
  if (history.some((event) => event.type === instagramUnpublished))
    throw new SocialError("This version was already removed from Instagram.");
  const reel = history.find((event) => event.type === instagramPublished);
  if (!reel) throw new SocialError("This version is not on Instagram.");
  const reelId = mediaIdOf(reel.metadata);
  if (!reelId)
    throw new SocialError(
      "Meta never confirmed this Reel's ID. Delete it in the Instagram app, then archive this post.",
    );
  const account = await instagramAccount();
  if (reel.metadata?.accountId !== account.accountId)
    throw new SocialError(
      "Reconnect the Instagram account that published this post first.",
    );
  await upload(() => deleteMedia(reelId, account.accessToken));
  const story = history.find((event) => event.type === instagramStoryPublished);
  const storyId = story ? mediaIdOf(story.metadata) : null;
  let storyRemoved = false;
  let storyKept = false;
  if (story && Date.now() - story.createdAt.getTime() < storyLifetimeMs) {
    // The Reel is already gone, so record that even if the Story fails.
    try {
      if (!storyId) throw new InstagramError("Meta never gave the Story's ID.");
      await deleteMedia(storyId, account.accessToken);
      storyRemoved = true;
    } catch (error) {
      if (!(error instanceof InstagramError)) throw error;
      storyKept = true;
    }
  }
  await recordEvent(postId, revisionId, instagramUnpublished, actor, {
    platform: "instagram",
    accountId: account.accountId,
    mediaId: reelId,
    ...(storyRemoved ? { storyMediaId: storyId } : {}),
  });
  return { storyKept };
}

// Removes the connected Instagram account and its encrypted token. The 8pm
// queue waits until an account is connected again.
export async function disconnectInstagram() {
  const removed = await db
    .delete(socialAccounts)
    .where(eq(socialAccounts.platform, "instagram"))
    .returning({ id: socialAccounts.id });
  if (removed.length === 0)
    throw new SocialError("No Instagram account is connected.");
}
