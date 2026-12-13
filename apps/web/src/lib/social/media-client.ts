"use client";

import { put } from "@vercel/blob/client";
import { validateMediaFile } from "@web/lib/social/media";
import type { SocialAsset } from "@web/lib/social/types";

const endpoint = "/api/admin/social/media";

// These are display hints. The server verifies the bytes, MIME signature and
// checksum independently before making any uploaded content available.
async function readMetadata(file: File) {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith("image/")) {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    }
    const video = document.createElement("video");
    video.preload = "metadata";
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not read this MP4."));
      video.src = url;
    });
    return {
      width: video.videoWidth,
      height: video.videoHeight,
      durationMs: Math.round(video.duration * 1000),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Media upload failed. Please try again.");
  }
  return response.json();
}

export async function uploadMedia(file: File): Promise<SocialAsset> {
  const error = validateMediaFile(file);
  if (error) throw new Error(error);

  const upload = await request<{
    id: string;
    pathname: string;
    clientToken: string | null;
  }>(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      metadata: await readMetadata(file),
    }),
  });
  // Only the development filesystem adapter receives file bytes via Next.
  if (upload.clientToken) {
    await put(upload.pathname, file, {
      access: "private",
      token: upload.clientToken,
      contentType: file.type,
      multipart: file.size > 5 * 1024 * 1024,
    });
  }
  return request<SocialAsset>(`${endpoint}/${upload.id}`, {
    method: "PUT",
    body: upload.clientToken ? null : file,
  });
}
