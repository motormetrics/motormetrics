import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { db } from "@motormetrics/database/client";
import {
  mediaAssets,
  type SelectMediaAsset,
  socialRevisionAssets,
} from "@motormetrics/database/schema";
import { del, get, head, put } from "@vercel/blob";
import { mediaExtension, validateMediaFile } from "@web/lib/social/media";
import {
  type ByteRange,
  decryptMedia,
  encryptedContentType,
  encryptedRange,
  encryptedSize,
  encryptMedia,
  InvalidMedia,
} from "@web/lib/social/media-encryption";
import type { SocialAsset } from "@web/lib/social/types";
import { and, eq, isNull, lt, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

export const mediaEncryption = z.strictObject({
  version: z.literal(1),
  key: z.base64().refine((key) => Buffer.byteLength(key, "base64") === 32),
});

export const mediaRequest = z.object({
  filename: z
    .string()
    .trim()
    .min(1)
    .max(240)
    .refine((name) => !/[\\/]/.test(name) && !/\p{Cc}/u.test(name)),
  mimeType: z.string(),
  sizeBytes: z.number().int().positive(),
  metadata: z.object({
    width: z.number().int().positive().max(65535).optional(),
    height: z.number().int().positive().max(65535).optional(),
    durationMs: z.number().int().positive().max(2_147_483_647).optional(),
  }),
});

type MediaObject = Pick<
  SelectMediaAsset,
  "id" | "storeId" | "pathname" | "mimeType" | "sizeBytes" | "metadata"
>;

// Only these fields can cross the server boundary. Raw metadata contains
// the decryption key for files stored on Blob.
export function assetDetails(
  asset: Pick<
    SelectMediaAsset,
    "id" | "kind" | "filename" | "mimeType" | "sizeBytes" | "metadata"
  >,
): SocialAsset {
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

export function mediaStore(existingStoreId?: string) {
  const storeId = process.env.BLOB_STORE_ID?.trim().replace(/^store_/, "");
  // Existing local previews stay readable after linking the development store.
  if (
    process.env.NODE_ENV === "development" &&
    (existingStoreId === "local" || (!storeId && existingStoreId === undefined))
  )
    return "local";
  if (!storeId) return null;
  const store = `store_${storeId}`;
  return existingStoreId === undefined || store === existingStoreId
    ? store
    : null;
}

export function mediaPath(id: string, mimeType: string, storeId: string) {
  const extension = storeId === "local" ? mediaExtension(mimeType) : "bin";
  return `social/${id}.${extension}`;
}

// Never derive a filesystem path or an arbitrary URL from an upload name.
function localFile(id: string) {
  return join(process.cwd(), ".vercel", "social-media", id);
}

export async function mediaAvailable(asset: MediaObject) {
  const store = mediaStore(asset.storeId);
  if (
    !store ||
    asset.pathname !== mediaPath(asset.id, asset.mimeType, asset.storeId) ||
    validateMediaFile({ type: asset.mimeType, size: asset.sizeBytes })
  )
    return false;
  try {
    if (store !== "local") {
      if (!mediaEncryption.safeParse(asset.metadata.encryption).success)
        return false;
      const blob = await head(asset.pathname);
      return (
        blob.size === encryptedSize(asset.sizeBytes) &&
        blob.contentType === encryptedContentType
      );
    }
    const file = await stat(localFile(asset.id));
    return file.isFile() && file.size === asset.sizeBytes;
  } catch {
    return false;
  }
}

function matchesType(header: Buffer, type: string) {
  switch (type) {
    case "image/png":
      return (
        header.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
        header.toString("ascii", 12, 16) === "IHDR"
      );
    case "image/jpeg":
      return header.subarray(0, 3).toString("hex") === "ffd8ff";
    case "image/webp":
      return (
        header.toString("ascii", 0, 4) === "RIFF" &&
        header.toString("ascii", 8, 12) === "WEBP"
      );
    case "video/mp4":
      return (
        header.toString("ascii", 4, 8) === "ftyp" &&
        /^(isom|iso[2-9]|mp4[12]|avc1|M4V |MSNV|dash|cmf[sc])$/.test(
          header.toString("ascii", 8, 12),
        )
      );
    default:
      return false;
  }
}

// Read the uploaded object once. Never buffer a whole video in the function.
export async function verifyUpload(
  asset: MediaObject,
  body: ReadableStream<Uint8Array> | null,
  signal?: AbortSignal,
) {
  const local = asset.storeId === "local";
  const stream = local ? body : await readMedia(asset, null, signal);
  if (!stream) throw new InvalidMedia();
  if (local) await mkdir(localFile(""), { recursive: true, mode: 0o700 });
  const file = local ? await open(localFile(asset.id), "wx", 0o600) : null;
  try {
    const hash = createHash("sha256");
    const header = Buffer.alloc(16);
    let size = 0;
    for await (const chunk of stream) {
      if (size + chunk.length > asset.sizeBytes) throw new InvalidMedia();
      if (size < header.length)
        header.set(chunk.subarray(0, header.length - size), size);
      size += chunk.length;
      hash.update(chunk);
      if (file) await file.writeFile(chunk);
    }
    if (
      size !== asset.sizeBytes ||
      size < header.length ||
      !matchesType(header, asset.mimeType)
    )
      throw new InvalidMedia();
    return hash.digest("hex");
  } catch (error) {
    if (file) await unlink(localFile(asset.id)).catch(() => undefined);
    throw error;
  } finally {
    await file?.close();
  }
}

export function parseRange(value: string, size: number): ByteRange | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const end =
    match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start > end || start >= size ? null : { start, end };
}

export async function readMedia(
  asset: MediaObject,
  range: ByteRange | null,
  signal?: AbortSignal,
) {
  if (asset.storeId === "local") {
    const file = await open(localFile(asset.id), "r").catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return null;
        throw error;
      },
    );
    if (!file) return null;
    return Readable.toWeb(
      file.createReadStream({ ...range, signal }),
    ) as ReadableStream<Uint8Array>;
  }
  const encryption = mediaEncryption.safeParse(asset.metadata.encryption);
  if (!encryption.success) throw new InvalidMedia();
  const stored = range && encryptedRange(range, asset.sizeBytes);
  const result = await get(asset.pathname, {
    access: "public",
    abortSignal: signal,
    headers: stored
      ? { Range: `bytes=${stored.start}-${stored.end}` }
      : undefined,
  });
  if (!result?.stream) return null;
  // Blob SDK normalises 206 to 200, but preserves the origin headers.
  if (
    stored &&
    result.headers.get("content-range") !==
      `bytes ${stored.start}-${stored.end}/${encryptedSize(asset.sizeBytes)}`
  ) {
    await result.stream.cancel();
    throw new Error("Unexpected Blob byte range.");
  }
  if (result.blob.contentType !== encryptedContentType) {
    await result.stream.cancel();
    throw new InvalidMedia();
  }
  return decryptMedia(
    result.stream,
    encryption.data.key,
    asset,
    range ?? undefined,
  );
}

// Store a video rendered on the server the way the uploader stores one from
// the browser: encrypted with its own key, then read back and verified.
export function storeRenderedVideo(
  video: Buffer,
  filename: string,
  // storyAssetId links a Reel to its rendered Instagram Story.
  metadata: {
    width: number;
    height: number;
    durationMs: number;
    storyAssetId?: string;
  },
) {
  return storeRendered(video, filename, "video", "video/mp4", metadata);
}

// A still rendered on the server, such as a post's cover.
export function storeRenderedImage(
  image: Buffer,
  filename: string,
  metadata: { width: number; height: number },
) {
  return storeRendered(image, filename, "image", "image/jpeg", metadata);
}

async function storeRendered(
  content: Buffer,
  filename: string,
  kind: "video" | "image",
  mimeType: string,
  metadata: Record<string, unknown>,
) {
  const store = mediaStore();
  if (!store) throw new Error("Media storage is not configured.");
  const file = new Blob([new Uint8Array(content)], { type: mimeType });
  const error = validateMediaFile(file);
  if (error) throw new Error(error);
  const id = randomUUID();
  const pathname = mediaPath(id, mimeType, store);
  const asset = {
    id,
    kind,
    origin: "rendered" as const,
    storeId: store,
    pathname,
    filename,
    mimeType,
    sizeBytes: file.size,
    metadata,
  };
  if (store !== "local") {
    const { stream, key } = await encryptMedia(file, id);
    await put(pathname, stream, {
      access: "public",
      contentType: encryptedContentType,
      addRandomSuffix: false,
      allowOverwrite: false,
      multipart: true,
    });
    asset.metadata = { ...metadata, encryption: { version: 1, key } };
  }
  await db.insert(mediaAssets).values({ ...asset, status: "uploading" });
  const checksum = await verifyUpload(asset, file.stream());
  await db
    .update(mediaAssets)
    .set({ checksum, status: "ready" })
    .where(eq(mediaAssets.id, id));
  return id;
}

// Media no revision uses: left by a deleted post or discarded draft, swapped
// out of a draft, or an upload that never finished. Anything newer than a day
// is left alone, as a fresh upload may still be waiting for its draft to save.
// A rendered Story is not linked itself, so it stays while its Reel is used.
function unused() {
  const reel = alias(mediaAssets, "reel");
  return and(
    isNull(mediaAssets.deletedAt),
    lt(mediaAssets.createdAt, sql`now() - interval '1 day'`),
    notExists(
      db
        .select({ assetId: socialRevisionAssets.assetId })
        .from(socialRevisionAssets)
        .where(eq(socialRevisionAssets.assetId, mediaAssets.id)),
    ),
    notExists(
      db
        .select({ id: reel.id })
        .from(socialRevisionAssets)
        .innerJoin(reel, eq(reel.id, socialRevisionAssets.assetId))
        // Drizzle has no operator for reading a key out of a jsonb column.
        .where(
          sql`${reel.metadata}->>'storyAssetId' = ${mediaAssets.id}::text`,
        ),
    ),
  );
}

// Counts the unused media, or with apply marks those rows deleted and then
// removes their files. Rows are marked first, re-checked in the same
// statement, so a file is never removed from under a draft saved meanwhile.
// Files in a store this deployment cannot reach, such as the one used before
// the project moved, are only marked.
export async function cleanUpMedia(apply: boolean) {
  const fields = {
    id: mediaAssets.id,
    storeId: mediaAssets.storeId,
    pathname: mediaAssets.pathname,
    sizeBytes: mediaAssets.sizeBytes,
  };
  const assets = apply
    ? await db
        .update(mediaAssets)
        .set({ deletedAt: sql`now()` })
        .where(unused())
        .returning(fields)
    : await db.select(fields).from(mediaAssets).where(unused());
  const summary = {
    count: assets.length,
    sizeBytes: assets.reduce((total, asset) => total + asset.sizeBytes, 0),
  };
  if (!apply) return summary;
  const blobs = assets.filter(
    (asset) =>
      asset.storeId !== "local" && mediaStore(asset.storeId) === asset.storeId,
  );
  if (blobs.length > 0) await del(blobs.map((asset) => asset.pathname));
  await Promise.all(
    assets
      .filter((asset) => mediaStore(asset.storeId) === "local")
      .map((asset) =>
        unlink(localFile(asset.id)).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== "ENOENT") throw error;
        }),
      ),
  );
  return summary;
}
