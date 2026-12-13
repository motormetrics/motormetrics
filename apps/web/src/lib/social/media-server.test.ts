import { validateMediaFile } from "@web/lib/social/media";
import {
  InvalidMedia,
  mediaAvailable,
  mediaRequest,
  parseRange,
  readMedia,
  verifyUpload,
} from "@web/lib/social/media-server";
import { afterEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ get: vi.fn(), head: vi.fn() }));
vi.mock("@vercel/blob", () => blob);

const asset = {
  id: "sample",
  storeId: "social-private",
  pathname: "social/sample.mp4",
  mimeType: "video/mp4",
  sizeBytes: 16,
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("private social media", () => {
  it("should verify private storage availability before review", async () => {
    vi.stubEnv("SOCIAL_BLOB_READ_WRITE_TOKEN", "test");
    await expect(mediaAvailable({ ...asset, storeId: "local" })).resolves.toBe(
      false,
    );
    expect(blob.head).not.toHaveBeenCalled();
    blob.head
      .mockResolvedValueOnce({ size: 16, contentType: "video/mp4" })
      .mockRejectedValueOnce(new Error("Missing"));
    await expect(mediaAvailable(asset)).resolves.toBe(true);
    await expect(mediaAvailable(asset)).resolves.toBe(false);
  });
  it("should check the stored bytes even when the client supplies other bytes", async () => {
    const valid = new TextEncoder().encode("0000ftypisom0000");
    const stored = (bytes: Uint8Array<ArrayBuffer>) => ({
      stream: new Response(bytes).body,
      blob: { contentType: asset.mimeType },
    });
    blob.get
      .mockResolvedValueOnce(stored(new Uint8Array(16)))
      .mockResolvedValueOnce(stored(valid));
    await expect(
      verifyUpload(asset, "test", new Response(valid).body),
    ).rejects.toThrow(InvalidMedia);
    await expect(verifyUpload(asset, "test", null)).resolves.toMatch(
      /^[a-f0-9]{64}$/,
    );
    expect(blob.get).toHaveBeenCalledWith(asset.pathname, {
      token: "test",
      access: "private",
      useCache: false,
    });
  });
  it("should refuse a mismatched private video byte range", async () => {
    const signal = new AbortController().signal;
    blob.get.mockResolvedValueOnce({
      stream: new Response("abc").body,
      headers: new Headers({ "content-range": "bytes 1-3/16" }),
    });
    await expect(
      readMedia(asset, "test", { start: 0, end: 2 }, signal),
    ).rejects.toThrow(/byte range/);
    expect(blob.get).toHaveBeenCalledWith(
      asset.pathname,
      expect.objectContaining({
        access: "private",
        headers: { Range: "bytes=0-2" },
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
