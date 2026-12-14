import { createHash } from "node:crypto";
import { mkdir, open, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { get, head } from "@vercel/blob";
import { mediaExtension, validateMediaFile } from "@web/lib/social/media";
import { z } from "zod";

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

interface MediaObject {
  id: string;
  pathname: string;
  mimeType: string;
  sizeBytes: number;
}

export function mediaStore() {
  const token = process.env.SOCIAL_BLOB_READ_WRITE_TOKEN;
  if (token) return { id: "social-private", token } as const;
  if (process.env.NODE_ENV === "development")
    return { id: "local", token: null } as const;
  return null;
}

export function mediaPath(id: string, mimeType: string) {
  return `social/${id}.${mediaExtension(mimeType)}`;
}

// Never derive a filesystem path or an arbitrary URL from an upload name.
function localFile(id: string) {
  return join(process.cwd(), ".vercel", "social-media", id);
}

export async function mediaAvailable(asset: MediaObject & { storeId: string }) {
  const store = mediaStore();
  if (
    !store ||
    store.id !== asset.storeId ||
    asset.pathname !== mediaPath(asset.id, asset.mimeType) ||
    validateMediaFile({ type: asset.mimeType, size: asset.sizeBytes })
  )
    return false;
  try {
    if (store.token) {
      const blob = await head(asset.pathname, { token: store.token });
      return (
        blob.size === asset.sizeBytes && blob.contentType === asset.mimeType
      );
    }
    const file = await stat(localFile(asset.id));
    return file.isFile() && file.size === asset.sizeBytes;
  } catch {
    return false;
  }
}

export class InvalidMedia extends Error {}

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
  token: string | null,
  body: ReadableStream<Uint8Array> | null,
) {
  let stream = body;
  if (token) {
    const result = await get(asset.pathname, {
      access: "private",
      token,
      useCache: false,
    });
    if (!result?.stream) throw new InvalidMedia();
    if (result.blob.contentType !== asset.mimeType) {
      await result.stream.cancel();
      throw new InvalidMedia();
    }
    stream = result.stream;
  }
  if (!stream) throw new InvalidMedia();
  if (!token) await mkdir(localFile(""), { recursive: true, mode: 0o700 });
  const file = token ? null : await open(localFile(asset.id), "wx", 0o600);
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

interface ByteRange {
  start: number;
  end: number;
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
  token: string | null,
  range: ByteRange | null,
  signal: AbortSignal,
) {
  if (!token) {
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
  const result = await get(asset.pathname, {
    access: "private",
    token,
    abortSignal: signal,
    headers: range ? { Range: `bytes=${range.start}-${range.end}` } : undefined,
  });
  if (!result?.stream) return null;
  // Blob SDK normalises 206 to 200, but preserves the origin headers.
  if (
    range &&
    result.headers.get("content-range") !==
      `bytes ${range.start}-${range.end}/${asset.sizeBytes}`
  ) {
    await result.stream.cancel();
    throw new Error("Unexpected Blob byte range.");
  }
  return result.stream;
}
