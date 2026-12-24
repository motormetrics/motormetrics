export const platforms = [
  "instagram",
  "tiktok",
  "youtube",
  "x",
  "linkedin",
  "threads",
  "facebook",
] as const;
export type Platform = (typeof platforms)[number];
export const platformLabels: Record<Platform, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X",
  linkedin: "LinkedIn",
  threads: "Threads",
  facebook: "Facebook",
};
export const formats = ["video", "carousel", "image", "text"] as const;
export type Format = (typeof formats)[number];
export type Status = "draft" | "in_review" | "approved" | "changes_requested";
export type Captions = Partial<
  Record<Platform, { body: string; title?: string; hashtags?: string[] }>
>;
export interface SocialAsset {
  id: string;
  kind: "image" | "video";
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationMs?: number;
  width?: number;
  height?: number;
}
export type AssetRole = "primary" | "slide" | "thumbnail";
export interface DraftInput {
  title: string;
  format: Format;
  month: string | null;
  captions: Captions;
  link?: string | null;
  assets: { assetId: string; role: AssetRole; altText?: string }[];
}
interface Post {
  id: string;
  month: string | null;
  lockVersion: number;
  archivedAt: string | null;
  updatedAt: string;
}
// Where an approved version stands with Instagram, worked out from its events.
export type Delivery = "queued" | "blocked" | "live" | "failed" | "removed";
export interface SocialRow extends Post {
  title: string;
  format: Format;
  platforms: Platform[];
  status: Status;
  delivery: Delivery | null;
  version: number;
  thumbnail: SocialAsset | null;
  mediaCount: number;
}
export interface SocialDetail extends Post {
  currentRevisionId: string;
  revisions: SocialRevision[];
  events: SocialEvent[];
}
export interface SocialRevision {
  id: string;
  title: string;
  format: Format;
  captions: Captions;
  link: string | null;
  assets: (SocialAsset & { role: AssetRole; altText?: string })[];
  version: number;
  status: Status;
  createdAt: string;
  updatedAt: string;
  sourceData: {
    month: string;
    leaders: { make: string; count: number }[];
  } | null;
}
export interface SocialEvent {
  id: string;
  revisionId: string | null;
  type: string;
  actor: string;
  comment: string | null;
  // Which part of a scheduled publish failed.
  stage?: "reel" | "story";
  createdAt: string;
}

// Only a video with an Instagram caption is published by the app. Anything
// else is posted by hand.
export function publishesToInstagram({
  format,
  captions,
}: Pick<SocialRevision, "format" | "captions">) {
  return format === "video" && Boolean(captions.instagram?.body.trim());
}

// The same rules as nextInstagramPost(), which picks the 8pm post. Null when
// the review status already says it all. Only the current version of a post
// that is not archived can be in the queue.
export function deliveryState(
  revision: Pick<SocialRevision, "id" | "status" | "format" | "captions">,
  events: Pick<SocialEvent, "revisionId" | "type">[],
  current: boolean,
): Delivery | null {
  if (revision.status !== "approved") return null;
  const has = (id: string | null, type: string) =>
    events.some((event) => event.revisionId === id && event.type === type);
  if (has(revision.id, "unpublished.instagram")) return "removed";
  if (has(revision.id, "published.instagram")) return "live";
  if (has(revision.id, "publish.failed")) return "failed";
  if (!current || !publishesToInstagram(revision)) return null;
  return liveVersion(events) ? "blocked" : "queued";
}

// The version of a post whose Reel is on Instagram, if any.
export function liveVersion(
  events: Pick<SocialEvent, "revisionId" | "type">[],
) {
  return (
    events.find(
      ({ revisionId, type }) =>
        type === "published.instagram" &&
        !events.some(
          (event) =>
            event.revisionId === revisionId &&
            event.type === "unpublished.instagram",
        ),
    )?.revisionId ?? null
  );
}

export const postActions = [
  "submit",
  "approve",
  "request_changes",
  "archive",
  "unarchive",
  "duplicate",
  "restore",
  "revise",
  "discard",
  "retry_publish",
] as const;
export type PostAction = (typeof postActions)[number];
export type SocialResult =
  | { success: true; id: string; lockVersion: number }
  | { success: false; error: string };
