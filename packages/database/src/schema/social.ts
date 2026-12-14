import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  primaryKey,
  snakeCase,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";

const actor = () => text().references(() => users.id, { onDelete: "set null" });
const instant = () => timestamp({ withTimezone: true });
const created = () => instant().defaultNow().notNull();

// The composite FK prevents another post's revision becoming the current one.
// Insert the post and its first revision together in one statement.
export const socialPosts = snakeCase.table(
  "social_posts",
  {
    id: uuid().primaryKey().defaultRandom(),
    series: text(),
    month: text(),
    origin: text({ enum: ["manual", "workflow", "agent"] })
      .notNull()
      .default("manual"),
    automationKey: text().unique(),
    currentRevisionId: uuid().notNull(),
    lockVersion: integer().notNull().default(1),
    createdBy: actor(),
    createdAt: created(),
    updatedAt: created(),
    archivedAt: instant(),
  },
  (table) => [
    foreignKey({
      columns: [table.id, table.currentRevisionId],
      foreignColumns: [socialRevisions.postId, socialRevisions.id],
      name: "social_posts_current_revision_fk",
    }),
    check(
      "social_posts_origin",
      sql`${table.origin} in ('manual','workflow','agent')`,
    ),
    check(
      "social_posts_month",
      sql`${table.month} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`,
    ),
    index().on(table.updatedAt),
  ],
);

export const socialRevisions = snakeCase.table(
  "social_revisions",
  {
    id: uuid().primaryKey().defaultRandom(),
    postId: uuid()
      .notNull()
      .references((): AnyPgColumn => socialPosts.id, { onDelete: "cascade" }),
    version: integer().notNull(),
    title: text().notNull(),
    format: text({ enum: ["video", "carousel", "image", "text"] }).notNull(),
    status: text({
      enum: ["draft", "in_review", "approved", "changes_requested"],
    })
      .notNull()
      .default("draft"),
    captions: jsonb().notNull(),
    // Site path the post sends people to, e.g. /coe. Platform links are
    // built from it with UTM tags, so only the path is stored.
    link: text(),
    sourceData: jsonb(),
    generation: jsonb(),
    basedOnRevisionId: uuid(),
    createdBy: actor(),
    approvedBy: actor(),
    approvedAt: instant(),
    createdAt: created(),
    updatedAt: created(),
  },
  (table) => [
    unique().on(table.postId, table.version),
    unique().on(table.postId, table.id),
    foreignKey({
      columns: [table.postId, table.basedOnRevisionId],
      foreignColumns: [table.postId, table.id],
      name: "social_revisions_parent_fk",
    }),
    check("social_revisions_version", sql`${table.version} > 0`),
    check(
      "social_revisions_link",
      sql`${table.link} ~ '^/([^/[:space:]][^[:space:]]*)?$'`,
    ),
    check(
      "social_revisions_format",
      sql`${table.format} in ('video','carousel','image','text')`,
    ),
    check(
      "social_revisions_status",
      sql`${table.status} in ('draft','in_review','approved','changes_requested')`,
    ),
    check(
      "social_revisions_approval",
      sql`(${table.status} = 'approved') = (${table.approvedAt} is not null) and (${table.approvedBy} is null or ${table.status} = 'approved')`,
    ),
  ],
);

export const mediaAssets = snakeCase.table(
  "media_assets",
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: text({ enum: ["image", "video"] }).notNull(),
    origin: text({ enum: ["manual", "generated", "rendered"] })
      .notNull()
      .default("manual"),
    storeId: text().notNull(),
    pathname: text().notNull(),
    filename: text().notNull(),
    mimeType: text().notNull(),
    sizeBytes: bigint({ mode: "number" }).notNull(),
    checksum: text(),
    status: text({ enum: ["uploading", "ready", "failed"] })
      .notNull()
      .default("uploading"),
    metadata: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    uploadedBy: actor(),
    createdAt: created(),
    deletedAt: instant(),
  },
  (table) => [
    unique().on(table.storeId, table.pathname),
    check("media_assets_kind", sql`${table.kind} in ('image','video')`),
    check(
      "media_assets_origin",
      sql`${table.origin} in ('manual','generated','rendered')`,
    ),
    check(
      "media_assets_status",
      sql`${table.status} in ('uploading','ready','failed') and (${table.status} <> 'ready' or ${table.checksum} is not null)`,
    ),
  ],
);

export const socialRevisionAssets = snakeCase.table(
  "social_revision_assets",
  {
    revisionId: uuid()
      .notNull()
      .references(() => socialRevisions.id, { onDelete: "cascade" }),
    assetId: uuid()
      .notNull()
      .references(() => mediaAssets.id),
    role: text({ enum: ["primary", "slide", "thumbnail"] }).notNull(),
    position: integer().notNull(),
    altText: text(),
  },
  (table) => [
    primaryKey({ columns: [table.revisionId, table.role, table.position] }),
    index().on(table.assetId),
    check(
      "social_revision_assets_role",
      sql`${table.role} in ('primary','slide','thumbnail')`,
    ),
    check(
      "social_revision_assets_position",
      sql`${table.position} >= 0 and (${table.role} = 'slide' or ${table.position} = 0)`,
    ),
  ],
);

export const socialEvents = snakeCase.table(
  "social_events",
  {
    id: uuid().primaryKey().defaultRandom(),
    postId: uuid()
      .notNull()
      .references(() => socialPosts.id, { onDelete: "cascade" }),
    revisionId: uuid(),
    type: text().notNull(),
    actorType: text({
      enum: ["user", "agent", "workflow", "system"],
    }).notNull(),
    actorId: actor(),
    metadata: jsonb().$type<Record<string, unknown>>(),
    createdAt: created(),
  },
  (table) => [
    foreignKey({
      columns: [table.postId, table.revisionId],
      foreignColumns: [socialRevisions.postId, socialRevisions.id],
      name: "social_events_revision_fk",
    }).onDelete("cascade"),
    check(
      "social_events_actor",
      sql`${table.actorType} in ('user','agent','workflow','system')`,
    ),
    index().on(table.postId, table.createdAt),
  ],
);

// One row per connected account. accessToken is encrypted with a key derived
// from the Better Auth secret and is only decrypted server side.
export const socialAccounts = snakeCase.table(
  "social_accounts",
  {
    id: uuid().primaryKey().defaultRandom(),
    platform: text({ enum: ["instagram"] }).notNull(),
    externalId: text().notNull(),
    username: text().notNull(),
    accessToken: text().notNull(),
    connectedBy: actor(),
    createdAt: created(),
    updatedAt: created(),
  },
  (table) => [
    unique().on(table.platform, table.externalId),
    check("social_accounts_platform", sql`${table.platform} in ('instagram')`),
  ],
);

export type InsertSocialPost = typeof socialPosts.$inferInsert;
export type SelectSocialPost = typeof socialPosts.$inferSelect;
export type InsertSocialRevision = typeof socialRevisions.$inferInsert;
export type SelectSocialRevision = typeof socialRevisions.$inferSelect;
export type InsertMediaAsset = typeof mediaAssets.$inferInsert;
export type SelectMediaAsset = typeof mediaAssets.$inferSelect;
export type InsertSocialRevisionAsset =
  typeof socialRevisionAssets.$inferInsert;
export type SelectSocialRevisionAsset =
  typeof socialRevisionAssets.$inferSelect;
export type InsertSocialEvent = typeof socialEvents.$inferInsert;
export type SelectSocialEvent = typeof socialEvents.$inferSelect;
