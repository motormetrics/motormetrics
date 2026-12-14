import { db } from "@motormetrics/database/client";
import { mediaAssets } from "@motormetrics/database/schema";
import {
  issueSignedToken,
  parseStoreIdFromDelegationToken,
} from "@vercel/blob";
import { handleUploadPresigned } from "@vercel/blob/client";
import { requireSocial } from "@web/lib/social/auth";
import { validateMediaFile } from "@web/lib/social/media";
import {
  encryptedContentType,
  encryptedSize,
  InvalidMedia,
} from "@web/lib/social/media-encryption";
import {
  assetDetails,
  mediaEncryption,
  mediaPath,
  mediaStore,
  parseRange,
  readMedia,
  verifyUpload,
} from "@web/lib/social/media-server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

type Context = { params: Promise<{ id: string }> };

async function findAsset(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, id), isNull(mediaAssets.deletedAt)));
  if (
    !asset ||
    asset.pathname !== mediaPath(id, asset.mimeType, asset.storeId) ||
    validateMediaFile({ size: asset.sizeBytes, type: asset.mimeType })
  )
    return null;
  return asset;
}

async function pendingUpload({ params }: Context) {
  const user = await requireSocial("edit").catch(() => null);
  if (!user) return Response.json({ error: "Unauthorised" }, { status: 403 });
  const { id } = await params;
  const asset = await findAsset(id);
  if (!asset || asset.uploadedBy !== user || asset.status !== "uploading")
    return Response.json({ error: "No pending upload." }, { status: 404 });
  const store = mediaStore(asset.storeId);
  if (!store)
    return Response.json(
      { error: "Media storage is unavailable." },
      { status: 503 },
    );
  return { asset, store };
}

const signRequest = z.strictObject({
  type: z.literal("blob.generate-presigned-url"),
  payload: z.strictObject({
    pathname: z.string(),
    multipart: z.boolean(),
    clientPayload: z.null(),
  }),
});

// The SDK requests a signature after the editor reserves an upload. Only
// sign the server-generated path and limits on that editor's pending row.
export async function POST(request: Request, context: Context) {
  const pending = await pendingUpload(context);
  if (pending instanceof Response) return pending;
  const { asset, store } = pending;
  if (store === "local" || !process.env.BLOB_WEBHOOK_PUBLIC_KEY?.trim())
    return Response.json(
      { error: "Blob uploads are unavailable." },
      { status: 503 },
    );
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return Response.json({ error: "Expected JSON." }, { status: 415 });
  const event = signRequest.safeParse(await request.json().catch(() => null));
  if (!event.success || event.data.payload.pathname !== asset.pathname)
    return Response.json({ error: "Invalid upload request." }, { status: 400 });
  try {
    const result = await handleUploadPresigned({
      request,
      body: event.data,
      async getSignedToken() {
        const token = await issueSignedToken({
          pathname: asset.pathname,
          operations: ["put"],
          allowedContentTypes: [encryptedContentType],
          maximumSizeInBytes: encryptedSize(asset.sizeBytes),
          validUntil: Date.now() + 15 * 60 * 1000,
        });
        // A legacy credential in the environment can target another store.
        if (
          parseStoreIdFromDelegationToken(token.delegationToken) !==
          store.replace(/^store_/, "")
        )
          throw new Error("Unexpected Blob store.");
        return {
          token,
          urlOptions: { addRandomSuffix: false, allowOverwrite: false },
        };
      },
    });
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json(
      { error: "Could not authorise the media upload." },
      { status: 503 },
    );
  }
}

export async function PUT(request: Request, context: Context) {
  const upload = await pendingUpload(context);
  if (upload instanceof Response) return upload;
  const { asset, store } = upload;
  const { id } = asset;
  let metadata = asset.metadata;
  if (store !== "local") {
    if (
      request.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return Response.json({ error: "Expected JSON." }, { status: 415 });
    const encryption = mediaEncryption.safeParse(
      await request.json().catch(() => null),
    );
    if (!encryption.success)
      return Response.json(
        { error: "Invalid encryption details." },
        { status: 400 },
      );
    metadata = { ...metadata, encryption: encryption.data };
  }
  const pending = and(
    eq(mediaAssets.id, id),
    eq(mediaAssets.status, "uploading"),
    isNull(mediaAssets.deletedAt),
  );
  try {
    const checksum = await verifyUpload(
      { ...asset, metadata },
      request.body,
      request.signal,
    );
    const [ready] = await db
      .update(mediaAssets)
      .set({ checksum, metadata, status: "ready" })
      .where(pending)
      .returning({ id: mediaAssets.id });
    if (!ready)
      return Response.json({ error: "Upload changed." }, { status: 409 });
    return Response.json(assetDetails(asset));
  } catch (error) {
    if (error instanceof InvalidMedia) {
      await db.update(mediaAssets).set({ status: "failed" }).where(pending);
      return Response.json(
        { error: "Uploaded bytes do not match the file details." },
        { status: 422 },
      );
    }
    return Response.json(
      { error: "Could not verify this upload." },
      { status: 503 },
    );
  }
}

export async function GET(request: Request, { params }: Context) {
  if (!(await requireSocial("read").catch(() => null)))
    return new Response(null, { status: 403 });
  const asset = await findAsset((await params).id);
  if (!asset || asset.status !== "ready")
    return new Response(null, { status: 404 });
  if (!mediaStore(asset.storeId)) return new Response(null, { status: 503 });
  const { sizeBytes } = asset;
  const requested = request.headers.get("range");
  const range = requested ? parseRange(requested, sizeBytes) : null;
  if (requested && !range)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${sizeBytes}` },
    });
  const disposition =
    new URL(request.url).searchParams.get("download") === "1"
      ? "attachment"
      : "inline";
  const filename = encodeURIComponent(asset.filename).replaceAll("'", "%27");
  const headers = new Headers({
    "Content-Type": asset.mimeType,
    "Content-Length": String(range ? range.end - range.start + 1 : sizeBytes),
    "Content-Disposition": `${disposition}; filename*=UTF-8''${filename}`,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  if (range)
    headers.set(
      "Content-Range",
      `bytes ${range.start}-${range.end}/${sizeBytes}`,
    );
  const status = range ? 206 : 200;
  if (request.method === "HEAD") return new Response(null, { headers, status });
  try {
    const stream = await readMedia(asset, range, request.signal);
    return stream
      ? new Response(stream, { headers, status })
      : new Response(null, { status: 404 });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export const HEAD = GET;
