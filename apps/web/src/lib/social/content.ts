import { randomUUID } from "node:crypto";
import { db } from "@motormetrics/database/client";
import {
  socialEvents as events,
  socialRevisionAssets as links,
  mediaAssets as media,
  socialPosts as posts,
  socialRevisions as revisions,
} from "@motormetrics/database/schema";
import { mediaAvailable } from "@web/lib/social/media-server";
import { registrationSnapshot } from "@web/lib/social/snapshot";
import type {
  DraftInput,
  Format,
  PostAction,
  Status,
} from "@web/lib/social/types";
import {
  allowAction,
  draftSchema,
  requireComplete,
  SocialError,
} from "@web/lib/social/validation";
import { and, eq, inArray, isNull, type SQL, sql } from "drizzle-orm";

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
  return JSON.stringify(
    input.assets.map((asset, index) => ({
      ...asset,
      position: asset.role === "slide" ? index : 0,
    })),
  );
}

// All writes, including the event, depend on the row returned by the
// optimistic update. A lost race produces no side effects. Neon HTTP sends
// the whole mutation as one PostgreSQL statement.
async function commit(
  mutation: SQL,
  actor: string,
  type: string,
  comment?: string,
) {
  const result = await db.execute<{ id: string; lockVersion: number }>(sql`
 with ${mutation},
 recorded as (
  insert into ${events} (post_id,revision_id,type,actor_type,actor_id,metadata)
  select id,"currentRevisionId",${type},'user',${actor},${comment ? JSON.stringify({ comment }) : null}::jsonb from changed
 )
 select id,"lockVersion" from changed`);
  const row = result.rows[0];
  if (!row) throw new SocialError(stale);
  return row;
}

function advance(
  head: Head,
  revisionId = head.currentRevisionId,
  archived = false,
) {
  return sql`changed as (
 update ${posts} set updated_at=now(),lock_version=lock_version+1,current_revision_id=${revisionId},archived_at=${archived ? sql`now()` : sql`null`}
 where id=${head.id} and lock_version=${head.lockVersion}
 returning id,lock_version as "lockVersion",current_revision_id as "currentRevisionId")`;
}

// Delete only unused positions. Updating a slot and deleting it in separate
// data-modifying CTEs in one statement would give an unspecified result.
function replaceLinks(input: DraftInput) {
  return sql`incoming as (
 select * from jsonb_to_recordset(${attachments(input)}::jsonb)
 as item("assetId" uuid,role text,position integer,"altText" text)
 ), removed as (
 delete from ${links} existing using changed
 where existing.revision_id=changed."currentRevisionId"
 and not exists (select 1 from incoming where incoming.role=existing.role and incoming.position=existing.position)
 ), attached as (
 insert into ${links} (revision_id,asset_id,role,position,alt_text)
 select changed."currentRevisionId",incoming.* from changed cross join incoming
 on conflict (revision_id,role,position) do update set asset_id=excluded.asset_id,alt_text=excluded.alt_text
 )`;
}

export async function createSocialDraft(actor: string, input: DraftInput) {
  const draft = draftSchema.parse(input);
  await checkAssets(draft);
  const snapshot = draft.month ? await registrationSnapshot(draft.month) : null;
  return commit(
    sql`changed as (
 insert into ${posts} (current_revision_id,month,created_by)
 values (${randomUUID()},${draft.month},${actor})
 returning id,current_revision_id as "currentRevisionId",lock_version as "lockVersion"
 ), created as (
 insert into ${revisions} (id,post_id,version,title,format,captions,source_data,created_by)
 select "currentRevisionId",id,1,${draft.title},${draft.format},${JSON.stringify(draft.captions)}::jsonb,${snapshot ? JSON.stringify(snapshot) : null}::jsonb,${actor} from changed
 ), ${replaceLinks(draft)}`,
    actor,
    "post.created",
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
  return commit(
    sql`${advance(head)}, saved as (
 update ${revisions} set title=${draft.title},captions=${JSON.stringify(draft.captions)}::jsonb,updated_at=now()
 from changed where ${revisions.id}=changed."currentRevisionId"
 ), ${replaceLinks(draft)}`,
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
  const parent = duplicate
    ? sql`changed as (
 insert into ${posts} (current_revision_id,month,series,created_by)
 select ${newId},month,series,${actor} from ${posts}
 where id=${head.id} and lock_version=${head.lockVersion}
 returning id,current_revision_id as "currentRevisionId",lock_version as "lockVersion")`
    : advance(head, newId);
  return commit(
    sql`${parent}, copied as (
 insert into ${revisions} (id,post_id,version,title,format,captions,source_data,created_by,based_on_revision_id)
 select changed."currentRevisionId",changed.id,${duplicate ? 1 : head.version + 1},
 ${duplicate ? sql`left('Copy of ' || original.title,180)` : sql`original.title`},original.format,original.captions,original.source_data,${actor},${duplicate ? null : source}::uuid
 from changed cross join ${revisions} original where original.id=${source} and original.post_id=${head.id}
 returning id
 ), attached as (
 insert into ${links} (revision_id,asset_id,role,position,alt_text)
 select copied.id,asset_id,role,position,alt_text from copied cross join ${links} where revision_id=${source}
 )`,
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
  const status = {
    submit: "in_review",
    approve: "approved",
    request_changes: "changes_requested",
  }[action];
  const event = {
    submit: "review.submitted",
    approve: "review.approved",
    request_changes: "review.changes_requested",
  }[action];
  return commit(
    sql`${advance(head)}, reviewed as (
 update ${revisions} set status=${status},updated_at=now(),
 approved_at=${action === "approve" ? sql`now()` : sql`null`},
 approved_by=${action === "approve" ? actor : null} from changed where ${revisions.id}=changed."currentRevisionId"
 )`,
    actor,
    event,
    action === "request_changes" ? options.comment : undefined,
  );
}
