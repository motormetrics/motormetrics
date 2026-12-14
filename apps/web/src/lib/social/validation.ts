import {
  type DraftInput,
  formats,
  type PostAction,
  platforms,
  type Status,
} from "@web/lib/social/types";
import { z } from "zod";

const siteOrigin = /^https?:\/\/(www\.)?motormetrics\.app(?=\/|$)/i;
// Accepts a path or a pasted motormetrics.app URL and stores the path.
export const linkSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(siteOrigin, "") || "/")
  .pipe(
    z
      .string()
      .max(500)
      .regex(
        /^\/(?!\/)\S*$/,
        "Enter a MotorMetrics page, such as /coe or https://motormetrics.app/coe.",
      ),
  );

export class SocialError extends Error {}
export const captionsSchema = z
  .partialRecord(
    z.enum(platforms),
    z.strictObject({
      body: z.string().max(10000),
      title: z.string().max(180).optional(),
      hashtags: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
    }),
  )
  .refine(
    (value) => Object.keys(value).length > 0,
    "Select at least one platform.",
  );

export const draftSchema = z
  .strictObject({
    title: z.string().trim().min(1, "Enter a title.").max(180),
    format: z.enum(formats),
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a valid month.")
      .nullable(),
    captions: captionsSchema,
    link: linkSchema.nullish(),
    assets: z
      .array(
        z.strictObject({
          assetId: z.uuid(),
          role: z.enum(["primary", "slide", "thumbnail"]),
          altText: z.string().max(1000).optional(),
        }),
      )
      .max(20),
  })
  .refine(({ assets, format }) => {
    if (new Set(assets.map((asset) => asset.assetId)).size !== assets.length)
      return false;
    if (format === "text") return !assets.length;
    if (format === "carousel")
      return assets.every((asset) => asset.role === "slide");
    if (format === "image")
      return (
        assets.length <= 1 && assets.every((asset) => asset.role === "primary")
      );
    return (
      assets.every((asset) => asset.role !== "slide") &&
      new Set(assets.map((asset) => asset.role)).size === assets.length
    );
  }, "Check the attachment types and remove duplicate files.");

export function requireComplete(input: DraftInput) {
  if (Object.values(input.captions).some((caption) => !caption?.body.trim()))
    throw new SocialError("Write a caption for each selected platform.");
  if (input.format === "carousel" && input.assets.length < 2)
    throw new SocialError("Add at least two carousel slides.");
  if (
    (input.format === "image" || input.format === "video") &&
    !input.assets.some((asset) => asset.role === "primary")
  )
    throw new SocialError(`Attach a ${input.format} before submitting.`);
}

export function allowAction(
  action: PostAction | "save",
  status: Status,
  archived: boolean,
) {
  if (archived !== (action === "unarchive"))
    throw new SocialError("Check the archive status of this post.");
  if ((action === "save" || action === "submit") && status !== "draft")
    throw new SocialError("Only a draft can be edited or submitted.");
  if (
    (action === "approve" || action === "request_changes") &&
    status !== "in_review"
  )
    throw new SocialError("This version is not awaiting review.");
  if (action === "revise" && status === "draft")
    throw new SocialError("This version is already a draft.");
  if (action === "discard" && status !== "draft")
    throw new SocialError("Only a draft can be discarded.");
  if (action === "retry_publish" && status !== "approved")
    throw new SocialError("Only an approved version can be published.");
}

export const sourceSchema = z.object({
  schemaVersion: z.literal(1),
  month: z.string(),
  leaders: z.array(z.object({ make: z.string(), count: z.number() })),
});
