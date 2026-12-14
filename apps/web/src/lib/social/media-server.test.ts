import { createHash } from "node:crypto";
import { validateMediaFile } from "@web/lib/social/media";
import {
  encryptedContentType,
  encryptedSize,
  encryptMedia,
  InvalidMedia,
} from "@web/lib/social/media-encryption";
import {
  mediaAvailable,
  mediaRequest,
  mediaStore,
  parseRange,
  readMedia,
  verifyUpload,
} from "@web/lib/social/media-server";
import { afterEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ get: vi.fn(), head: vi.fn() }));
vi.mock("@vercel/blob", () => blob);

const asset = {
  id: "sample",
  storeId: "store_logos",
  pathname: "social/sample.bin",
  mimeType: "video/mp4",
  sizeBytes: 16,
  metadata: { encryption: { version: 1, key: btoa("k".repeat(32)) } },
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("private social media", () => {
  it("should use the shared store and keep local previews development-only", () => {
    vi.stubEnv("BLOB_STORE_ID", undefined);
    vi.stubEnv("NODE_ENV", "production");
    expect(mediaStore()).toBeNull();
    vi.stubEnv("NODE_ENV", "development");
    expect(mediaStore()).toBe("local");
    vi.stubEnv("BLOB_STORE_ID", "logos");
    expect(mediaStore()).toBe("store_logos");
    expect(mediaStore("local")).toBe("local");
    vi.stubEnv("BLOB_STORE_ID", "store_logos");
    vi.stubEnv("NODE_ENV", "production");
    expect(mediaStore()).toBe("store_logos");
    expect(mediaStore("local")).toBeNull();
    expect(mediaStore("store_other")).toBeNull();
  });

  it("should check the key, store, path, type and encrypted size before review", async () => {
    vi.stubEnv("BLOB_STORE_ID", asset.storeId);
    for (const overrides of [
      { storeId: "other" },
      { metadata: {} },
      { pathname: "logos/sample.bin" },
    ]) {
      await expect(mediaAvailable({ ...asset, ...overrides })).resolves.toBe(
        false,
      );
    }
    expect(blob.head).not.toHaveBeenCalled();
    blob.head
      .mockResolvedValueOnce({ size: 16, contentType: asset.mimeType })
      .mockResolvedValueOnce({ size: 44, contentType: encryptedContentType })
      .mockRejectedValueOnce(new Error("Missing"));
    await expect(mediaAvailable(asset)).resolves.toBe(false);
    await expect(mediaAvailable(asset)).resolves.toBe(true);
    expect(blob.head).toHaveBeenCalledWith(asset.pathname);
    await expect(mediaAvailable(asset)).resolves.toBe(false);
  });

  it("should check and hash the original bytes from Blob, ignoring any client-supplied file", async () => {
    const valid = "0000ftypisom0000";
    const { stream, key } = await encryptMedia(new Blob([valid]), asset.id);
    const { stream: invalidStream, key: invalidKey } = await encryptMedia(
      new Blob([new Uint8Array(16)]),
      asset.id,
    );
    const encrypted = (key: string) => ({
      ...asset,
      metadata: { encryption: { version: 1, key } },
    });
    blob.get
      .mockResolvedValueOnce({
        stream: invalidStream,
        blob: { contentType: encryptedContentType },
      })
      .mockResolvedValueOnce({
        stream,
        blob: { contentType: encryptedContentType },
      });
    await expect(
      verifyUpload(encrypted(invalidKey), new Response(valid).body),
    ).rejects.toThrow(InvalidMedia);
    await expect(verifyUpload(encrypted(key), null)).resolves.toBe(
      createHash("sha256").update(valid).digest("hex"),
    );
    expect(blob.get).toHaveBeenCalledWith(
      asset.pathname,
      expect.objectContaining({ access: "public" }),
    );
  });

  it("should refuse a mismatched Blob video byte range", async () => {
    const signal = new AbortController().signal;
    blob.get.mockResolvedValueOnce({
      stream: new Response("abc").body,
      headers: new Headers({ "content-range": "bytes 1-3/44" }),
    });
    await expect(
      readMedia(asset, { start: 0, end: 2 }, signal),
    ).rejects.toThrow(/byte range/);
    expect(blob.get).toHaveBeenCalledWith(asset.pathname, {
      access: "public",
      abortSignal: signal,
      headers: { Range: "bytes=0-43" },
    });
  });

  it("should fetch just the final encrypted chunk for a seek near the end", async () => {
    const chunkSize = 1024 * 1024;
    const file = new Blob([new Uint8Array(chunkSize), "abcdef"]);
    const { stream, key } = await encryptMedia(file, asset.id);
    const bytes = await new Response(stream).arrayBuffer();
    const start = encryptedSize(chunkSize);
    const end = encryptedSize(file.size) - 1;
    blob.get.mockResolvedValueOnce({
      stream: new Response(bytes.slice(start)).body,
      headers: new Headers({
        "content-range": `bytes ${start}-${end}/${bytes.byteLength}`,
      }),
      blob: { contentType: encryptedContentType },
    });
    const range = { start: chunkSize + 2, end: file.size - 1 };
    const response = await readMedia(
      {
        ...asset,
        sizeBytes: file.size,
        metadata: { encryption: { version: 1, key } },
      },
      range,
    );
    expect(await new Response(response).text()).toBe("cdef");
    expect(blob.get).toHaveBeenCalledWith(
      asset.pathname,
      expect.objectContaining({
        headers: { Range: `bytes=${start}-${end}` },
      }),
    );
  });
  it.each([
    ["bytes=0-0", 0, 0],
    ["bytes=12-", 12, 99],
    ["bytes=-20", 80, 99],
    ["bytes=99-200", 99, 99],
    ["bytes=-200", 0, 99],
  ] as const)("should accept single playback range %s", (value, start, end) => {
    expect(parseRange(value, 100)).toEqual({ start, end });
  });
  it.each([
    "bytes=-",
    "bytes=-0",
    "bytes=100-",
    "bytes=2-1",
    "bytes=1-2,5-6",
    "bits=0-1",
  ])("should reject %s", (value) => {
    expect(parseRange(value, 100)).toBeNull();
  });
  it("should check upload paths, file types and limits", () => {
    expect(
      mediaRequest.safeParse({
        filename: "../race.mp4",
        mimeType: "video/mp4",
        sizeBytes: 50,
        metadata: {},
      }).success,
    ).toBe(false);
    expect(
      validateMediaFile({ type: "image/svg+xml", size: 100 }),
    ).toBeTruthy();
    expect(validateMediaFile({ type: "image/jpeg", size: 0 })).toBeTruthy();
    expect(
      validateMediaFile({ type: "image/png", size: 20 * 1024 * 1024 + 1 }),
    ).toBeTruthy();
    expect(
      validateMediaFile({ type: "video/mp4", size: 250 * 1024 * 1024 }),
    ).toBeNull();
    expect(
      validateMediaFile({ type: "video/mp4", size: 250 * 1024 * 1024 + 1 }),
    ).toBeTruthy();
  });
});
