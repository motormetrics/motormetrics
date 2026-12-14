import { uploadPresigned } from "@vercel/blob/client";
import { uploadMedia } from "@web/lib/social/media-client";
import {
  decryptMedia,
  encryptedContentType,
  encryptedSize,
} from "@web/lib/social/media-encryption";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@vercel/blob/client", () => ({ uploadPresigned: vi.fn() }));

const endpoint = "/api/admin/social/media";
const file = new File([new Uint8Array(6 * 1024 * 1024)], "race.mp4", {
  type: "video/mp4",
});
const request = vi.fn<typeof fetch>();
const asset = { id: "sample", pathname: "social/sample.bin" };

beforeEach(() => {
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("document", {
    createElement: () => ({
      videoWidth: 1080,
      videoHeight: 1920,
      duration: 90,
      onloadedmetadata: () => {},
      set src(_value: string) {
        this.onloadedmetadata();
      },
    }),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("should stream only encrypted video to Blob and send the key only to MotorMetrics", async () => {
  request
    .mockResolvedValueOnce(Response.json({ ...asset, directUpload: true }))
    .mockResolvedValueOnce(Response.json(asset));
  await expect(uploadMedia(file)).resolves.toEqual(asset);
  expect(uploadPresigned).toHaveBeenCalledWith(
    asset.pathname,
    expect.any(ReadableStream),
    {
      access: "public",
      handleUploadUrl: `${endpoint}/sample`,
      contentType: encryptedContentType,
      multipart: true,
    },
  );
  expect(request).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenLastCalledWith(`${endpoint}/sample`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: expect.any(String),
  });
  const { version, key } = JSON.parse(String(request.mock.calls[1][1]?.body));
  expect(version).toBe(1);
  const stream = vi.mocked(uploadPresigned).mock.calls[0][1];
  if (!(stream instanceof ReadableStream)) throw new Error("Missing stream");
  const clear = await decryptMedia(stream, key, {
    id: asset.id,
    sizeBytes: file.size,
  });
  const result = await new Response(clear).arrayBuffer();
  expect(result.byteLength).toBe(file.size);
  expect(new Uint8Array(result).every((byte) => byte === 0)).toBe(true);
});

it("should use a single encrypted binary Blob for small files", async () => {
  const original = new File(["0000ftypisom0000"], "draft.mp4", {
    type: "video/mp4",
  });
  request
    .mockResolvedValueOnce(Response.json({ ...asset, directUpload: true }))
    .mockResolvedValueOnce(Response.json(asset));
  await uploadMedia(original);
  const [, body, options] = vi.mocked(uploadPresigned).mock.calls[0];
  expect(options.multipart).toBe(false);
  if (!(body instanceof Blob)) throw new Error("Missing Blob");
  expect(body.type).toBe(encryptedContentType);
  expect(body.size).toBe(encryptedSize(original.size));
  expect(await body.text()).not.toContain("ftypisom");
});

it("should skip verification when Blob rejects the upload", async () => {
  request.mockResolvedValueOnce(
    Response.json({ ...asset, directUpload: true }),
  );
  vi.mocked(uploadPresigned).mockRejectedValueOnce(new Error("Upload failed"));
  await expect(uploadMedia(file)).rejects.toThrow("Upload failed");
  expect(request).toHaveBeenCalledTimes(1);
});

it("should send file bytes to the local development adapter only", async () => {
  request
    .mockResolvedValueOnce(Response.json({ ...asset, directUpload: false }))
    .mockResolvedValueOnce(Response.json(asset));
  await uploadMedia(file);
  expect(uploadPresigned).not.toHaveBeenCalled();
  expect(request).toHaveBeenLastCalledWith(`${endpoint}/sample`, {
    method: "PUT",
    body: file,
  });
});
