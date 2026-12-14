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
export interface SocialRow extends Post {
  title: string;
  format: Format;
  platforms: Platform[];
  status: Status;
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
  createdAt: string;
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
