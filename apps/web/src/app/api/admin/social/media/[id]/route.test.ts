import { issueSignedToken } from "@vercel/blob";
import { GET, POST, PUT } from "@web/app/api/admin/social/media/[id]/route";
import { requireSocial } from "@web/lib/social/auth";
import {
  encryptedContentType,
  encryptedSize,
  encryptMedia,
} from "@web/lib/social/media-encryption";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@web/lib/social/auth", () => ({ requireSocial: vi.fn() }));
const { get, select, update } = vi.hoisted(() => ({
  get: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@motormetrics/database/client", () => ({
  db: {
    select: () => ({ from: () => ({ where: select }) }),
    update: () => ({ set: update }),
  },
}));
// Run the real SDK's presigned upload handler without accessing the store.
vi.mock("@vercel/blob", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vercel/blob")>()),
  get,
  issueSignedToken: vi.fn(),
}));

const id = crypto.randomUUID();
const asset = {
  id,
  pathname: `social/${id}.bin`,
  storeId: "store_logos",
  filename: "race.mp4",
  kind: "video",
  metadata: { width: 1920 },
  mimeType: "video/mp4",
  sizeBytes: 11_433_391,
  status: "uploading",
  uploadedBy: "editor",
};

function requestSignature(pathname = asset.pathname) {
  return POST(
    new Request(`http://localhost:3000/api/admin/social/media/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "blob.generate-presigned-url",
        payload: { pathname, clientPayload: null, multipart: true },
      }),
    }),
    { params: Promise.resolve({ id }) },
  );
}

function delegation(storeId: string) {
  const validUntil = Date.now() + 900_000;
  const encoded = Buffer.from(
    JSON.stringify({
      storeId,
      pathname: asset.pathname,
      operations: ["put"],
      validUntil,
      maximumSizeInBytes: encryptedSize(asset.sizeBytes),
      allowedContentTypes: [encryptedContentType],
    }),
  ).toString("base64url");
  return {
    validUntil,
    delegationToken: `${encoded}.test`,
    clientSigningToken: "server-only-test-key",
  };
}

beforeEach(() => {
  select.mockResolvedValue([asset]);
  update.mockReturnValue({
    where: () => ({ returning: async () => [{ id }] }),
  });
  vi.stubEnv("BLOB_STORE_ID", "store_logos");
  vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", "shared-store-public-key");
  vi.mocked(requireSocial).mockResolvedValue("editor");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("should constrain the shared store signature to the encrypted file", async () => {
  vi.mocked(issueSignedToken).mockResolvedValueOnce(delegation("logos"));
  const started = Date.now();
  const response = await requestSignature();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(requireSocial).toHaveBeenCalledWith("edit");
  expect(issueSignedToken).toHaveBeenCalledWith({
    pathname: asset.pathname,
    operations: ["put"],
    maximumSizeInBytes: encryptedSize(asset.sizeBytes),
    allowedContentTypes: [encryptedContentType],
    validUntil: expect.any(Number),
  });
  const expiry = vi.mocked(issueSignedToken).mock.calls[0][0].validUntil;
  expect(expiry).toBeGreaterThanOrEqual(started + 900_000);
  expect(expiry).toBeLessThanOrEqual(Date.now() + 900_000);
  const result = await response.json();
  expect(result.type).toBe("blob.generate-presigned-url");
  expect(result.presignedUrlPayload.signature).toEqual(expect.any(String));
  expect(JSON.stringify(result)).not.toContain("server-only-test-key");
});

it("should reject a different path, uploader or completed reservation before signing", async () => {
  select
    .mockResolvedValueOnce([asset])
    .mockResolvedValueOnce([{ ...asset, uploadedBy: "another editor" }])
    .mockResolvedValueOnce([{ ...asset, status: "ready" }]);
  expect((await requestSignature("other.mp4")).status).toBe(400);
  expect((await requestSignature()).status).toBe(404);
  expect((await requestSignature()).status).toBe(404);
  vi.mocked(requireSocial).mockRejectedValueOnce(new Error("Unauthorised"));
  expect((await requestSignature()).status).toBe(403);
  expect(issueSignedToken).not.toHaveBeenCalled();
});

it("should reject delegations for a different store", async () => {
  vi.mocked(issueSignedToken).mockResolvedValueOnce(delegation("other"));
  expect((await requestSignature()).status).toBe(503);
});

it("should require the existing store's webhook key for signing", async () => {
  vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", undefined);
  expect((await requestSignature()).status).toBe(503);
  expect(issueSignedToken).not.toHaveBeenCalled();
});

const url = `http://localhost:3000/api/admin/social/media/${id}`;
const context = { params: Promise.resolve({ id }) };

it("should only store the key after verifying Blob, then serve an authorised video range", async () => {
  const file = new Blob(["0000ftypisom0000"]);
  const pending = { ...asset, sizeBytes: file.size };
  const { key, stream } = await encryptMedia(file, id);
  const encryption = { version: 1, key };
  const bytes = await new Response(stream).arrayBuffer();
  const stored = { blob: { contentType: encryptedContentType } };
  select.mockResolvedValueOnce([pending]);
  get.mockResolvedValueOnce({ ...stored, stream: new Response(bytes).body });
  const response = await PUT(
    new Request(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(encryption),
    }),
    context,
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    id,
    kind: "video",
    filename: "race.mp4",
    mimeType: "video/mp4",
    sizeBytes: 16,
    width: 1920,
  });
  const ready = update.mock.calls[0][0];
  expect(ready).toEqual({
    status: "ready",
    checksum: expect.stringMatching(/^[a-f0-9]{64}$/),
    metadata: { ...asset.metadata, encryption },
  });
  select.mockResolvedValueOnce([{ ...pending, ...ready }]);
  get.mockResolvedValueOnce({
    ...stored,
    stream: new Response(bytes).body,
    headers: new Headers({ "content-range": "bytes 0-43/44" }),
  });
  const preview = await GET(
    new Request(url, { headers: { Range: "bytes=4-7" } }),
    context,
  );
  expect(preview.status).toBe(206);
  expect(preview.headers.get("content-type")).toBe("video/mp4");
  expect(preview.headers.get("cache-control")).toBe("private, no-store");
  expect(preview.headers.get("content-range")).toBe("bytes 4-7/16");
  expect(await preview.text()).toBe("ftyp");
  expect(get).toHaveBeenLastCalledWith(
    asset.pathname,
    expect.objectContaining({
      access: "public",
      headers: { Range: "bytes=0-43" },
    }),
  );
});

it("should reject invalid keys before reading the public store", async () => {
  const response = await PUT(
    new Request(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: 1, key: "invalid" }),
    }),
    context,
  );
  expect(response.status).toBe(400);
  expect(get).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

it("should require read permission before looking up the key or Blob", async () => {
  vi.mocked(requireSocial).mockRejectedValueOnce(new Error("Unauthorised"));
  expect((await GET(new Request(url), context)).status).toBe(403);
  expect(requireSocial).toHaveBeenCalledWith("read");
  expect(select).not.toHaveBeenCalled();
  expect(get).not.toHaveBeenCalled();
});
