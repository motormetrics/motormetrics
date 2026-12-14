const FORMATS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "video/mp4": "mp4",
} as const;

export const MEDIA_ACCEPT = Object.keys(FORMATS).join(",");

export function mediaExtension(type: string) {
  return Object.hasOwn(FORMATS, type)
    ? FORMATS[type as keyof typeof FORMATS]
    : null;
}

export function validateMediaFile(
  file: Pick<File, "size" | "type">,
): string | null {
  if (!mediaExtension(file.type))
    return "Choose a PNG, JPEG, WebP or MP4 file.";
  if (!Number.isSafeInteger(file.size) || file.size < 1)
    return "Choose a non-empty file.";
  const limit = file.type === "video/mp4" ? 250 : 20;
  return file.size > limit * 1024 * 1024
    ? `Choose a file no larger than ${limit} MiB.`
    : null;
}
