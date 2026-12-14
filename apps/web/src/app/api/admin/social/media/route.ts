import { randomUUID } from "node:crypto";
import { db } from "@motormetrics/database/client";
import { mediaAssets } from "@motormetrics/database/schema";
import { requireSocial } from "@web/lib/social/auth";
import { validateMediaFile } from "@web/lib/social/media";
import {
  mediaPath,
  mediaRequest,
  mediaStore,
} from "@web/lib/social/media-server";

export async function POST(request: Request) {
  const uploadedBy = await requireSocial("edit").catch(() => null);
  if (!uploadedBy)
    return Response.json({ error: "Unauthorised" }, { status: 403 });
  const store = mediaStore();
  if (
    !store ||
    (store !== "local" && !process.env.BLOB_WEBHOOK_PUBLIC_KEY?.trim())
  )
    return Response.json(
      { error: "Media storage is not configured." },
      { status: 503 },
    );
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return Response.json({ error: "Expected JSON." }, { status: 415 });
  const parsed = mediaRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid file details." }, { status: 400 });
  const { mimeType, sizeBytes } = parsed.data;
  const error = validateMediaFile({ type: mimeType, size: sizeBytes });
  if (error) return Response.json({ error }, { status: 400 });
  const id = randomUUID();
  const pathname = mediaPath(id, mimeType, store);
  try {
    await db.insert(mediaAssets).values({
      ...parsed.data,
      id,
      kind: mimeType === "video/mp4" ? "video" : "image",
      storeId: store,
      pathname,
      status: "uploading",
      uploadedBy,
    });
    return Response.json(
      { id, pathname, directUpload: store !== "local" },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Could not start the media upload." },
      { status: 503 },
    );
  }
}
