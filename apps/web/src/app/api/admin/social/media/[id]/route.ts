import { db } from "@motormetrics/database/client";
import { mediaAssets } from "@motormetrics/database/schema";
import { requireSocial } from "@web/lib/social/auth";
import { validateMediaFile } from "@web/lib/social/media";
import {
  InvalidMedia,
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
    asset.pathname !== mediaPath(id, asset.mimeType) ||
    validateMediaFile({ size: asset.sizeBytes, type: asset.mimeType })
  )
    return null;
  return asset;
}

export async function PUT(request: Request, { params }: Context) {
  const user = await requireSocial("edit").catch(() => null);
  if (!user) return Response.json({ error: "Unauthorised" }, { status: 403 });
  const { id } = await params;
  const asset = await findAsset(id);
  if (!asset || asset.uploadedBy !== user || asset.status !== "uploading")
    return Response.json({ error: "No pending upload." }, { status: 404 });
  const store = mediaStore();
  if (!store || store.id !== asset.storeId)
    return Response.json(
      { error: "Private media storage is unavailable." },
      { status: 503 },
    );
  const pending = and(
    eq(mediaAssets.id, id),
    eq(mediaAssets.status, "uploading"),
    isNull(mediaAssets.deletedAt),
  );
  try {
    const checksum = await verifyUpload(asset, store.token, request.body);
    const [ready] = await db
      .update(mediaAssets)
      .set({ checksum, status: "ready" })
      .where(pending)
      .returning({ id: mediaAssets.id });
    if (!ready)
      return Response.json({ error: "Upload changed." }, { status: 409 });
    const { kind, filename, mimeType, sizeBytes, metadata } = asset;
    return Response.json({
      id,
      kind,
      filename,
      mimeType,
      sizeBytes,
      width: metadata?.width,
      height: metadata?.height,
      durationMs: metadata?.durationMs,
    });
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
  const store = mediaStore();
  if (!store || store.id !== asset.storeId)
    return new Response(null, { status: 503 });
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
    const stream = await readMedia(asset, store.token, range, request.signal);
    return stream
      ? new Response(stream, { headers, status })
      : new Response(null, { status: 404 });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export const HEAD = GET;
