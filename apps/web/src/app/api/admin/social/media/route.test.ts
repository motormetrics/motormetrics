import { POST } from "@web/app/api/admin/social/media/route";
import { afterEach, expect, it, vi } from "vitest";

const insert = vi.hoisted(() => vi.fn());
vi.mock("@motormetrics/database/client", () => ({
  db: { insert: () => ({ values: insert }) },
}));
vi.mock("@web/lib/social/auth", () => ({
  requireSocial: async () => "editor",
}));

function reserve() {
  return POST(
    new Request("http://localhost:3000/api/admin/social/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "unreleased.png",
        mimeType: "image/png",
        sizeBytes: 1234,
        metadata: { width: 1080, encryption: { key: "unverified" } },
      }),
    }),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("should reserve an opaque path in the existing store without accepting client keys at reservation", async () => {
  vi.stubEnv("BLOB_STORE_ID", "store_logos");
  vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", "shared-key");
  const response = await reserve();
  expect(response.status).toBe(201);
  const { id, pathname, directUpload } = await response.json();
  expect(pathname).toBe(`social/${id}.bin`);
  expect(directUpload).toBe(true);
  expect(insert).toHaveBeenCalledWith(
    expect.objectContaining({
      storeId: "store_logos",
      pathname,
      metadata: { width: 1080 },
      status: "uploading",
    }),
  );
});

it("should never fall back to local file storage in production", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("BLOB_STORE_ID", undefined);
  expect((await reserve()).status).toBe(503);
  expect(insert).not.toHaveBeenCalled();
});
