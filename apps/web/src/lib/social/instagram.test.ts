import {
  decodeState,
  deleteMedia,
  encodeState,
  instagramCaption,
  loginUrl,
  originCallbackUrl,
  proxyCallbackUrl,
  publicUrl,
  publishVideo,
} from "@web/lib/social/instagram";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@web/lib/auth", () => ({ auth: {} }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("instagram oauth proxy", () => {
  it("should round-trip the nonce and origin through the state", () => {
    const state = encodeState("nonce", "https://dev.motormetrics.localhost");
    expect(decodeState(state)).toEqual({
      nonce: "nonce",
      origin: "https://dev.motormetrics.localhost",
    });
  });

  it("should reject a missing or tampered state", () => {
    expect(decodeState(null)).toBeNull();
    expect(decodeState("not-base64-json")).toBeNull();
    expect(
      decodeState(Buffer.from('{"nonce":"n"}').toString("base64url")),
    ).toBeNull();
  });

  it("should always send Meta to the production callback", () => {
    vi.stubEnv("META_APP_ID", "app");
    vi.stubEnv("META_APP_SECRET", "secret");
    vi.stubEnv("META_INSTAGRAM_CONFIG_ID", "config");
    const url = new URL(loginUrl(proxyCallbackUrl(), "state"));
    expect(url.searchParams.get("redirect_uri")).toBe(
      "https://motormetrics.app/api/admin/social/instagram/callback",
    );
    expect(url.searchParams.get("config_id")).toBe("config");
  });

  it("should forward the code and state to the origin callback", () => {
    const url = originCallbackUrl(
      "https://dev.motormetrics.localhost",
      new URLSearchParams({ code: "abc", state: "xyz" }),
    );
    expect(url.toString()).toBe(
      "https://dev.motormetrics.localhost/api/admin/social/instagram/callback?code=abc&state=xyz",
    );
  });

  it("should use the forwarded host behind a proxy", () => {
    const request = new Request("https://localhost:4825/x", {
      headers: {
        "x-forwarded-host": "dev.motormetrics.localhost",
        "x-forwarded-proto": "https",
      },
    });
    expect(publicUrl(request, "/").origin).toBe(
      "https://dev.motormetrics.localhost",
    );
  });
});

describe("instagram publishing", () => {
  const claim = vi.fn(async () => undefined);
  beforeEach(() => claim.mockReset());

  it("should join the caption and hashtags with a hash on each tag", () => {
    expect(
      instagramCaption({ body: " Top makes ", hashtags: ["cars", "#sg"] }),
    ).toBe("Top makes\n\n#cars #sg");
    expect(instagramCaption({ body: "Top makes" })).toBe("Top makes");
  });

  it("should upload, wait for processing and then publish the reel", async () => {
    const replies = [
      { id: "container" },
      { success: true },
      { status_code: "IN_PROGRESS" },
      { status_code: "FINISHED" },
      { id: "media" },
      { permalink: "https://www.instagram.com/reel/abc/" },
    ];
    const fetch = vi.fn(async (_url: string | URL) =>
      Response.json(replies.shift()),
    );
    vi.stubGlobal("fetch", fetch);
    const result = await publishVideo({
      accountId: "ig",
      accessToken: "token",
      mediaType: "REELS",
      caption: "Top makes",
      video: new ArrayBuffer(8),
      claim,
      pollMs: 0,
    });
    expect(result).toEqual({
      mediaId: "media",
      permalink: "https://www.instagram.com/reel/abc/",
    });
    const urls = fetch.mock.calls.map(([url]) => String(url));
    expect(urls[1]).toBe(
      "https://rupload.facebook.com/ig-api-upload/v27.0/container",
    );
    expect(urls[4]).toContain("/ig/media_publish");
    expect(claim).toHaveBeenCalledExactlyOnceWith({
      containerId: "container",
      startedAt: expect.any(String),
    });
  });

  it("should not publish a video it could not claim", async () => {
    const replies = [
      { id: "container" },
      { success: true },
      { status_code: "FINISHED" },
    ];
    const fetch = vi.fn(async (_url: string | URL) =>
      Response.json(replies.shift()),
    );
    vi.stubGlobal("fetch", fetch);
    claim.mockRejectedValueOnce(new Error("This post changed."));
    await expect(
      publishVideo({
        accountId: "ig",
        accessToken: "token",
        mediaType: "REELS",
        video: new ArrayBuffer(8),
        claim,
        pollMs: 0,
      }),
    ).rejects.toThrow("This post changed.");
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  describe("after an attempt with no recorded outcome", () => {
    const startedAt = "2026-12-23T12:00:00.000Z";
    const retry = (mediaType: "REELS" | "STORIES" = "REELS") =>
      publishVideo({
        accountId: "ig",
        accessToken: "token",
        mediaType,
        video: new ArrayBuffer(8),
        earlier: {
          containerId: "first",
          startedAt,
          claimedAt: new Date("2026-12-23T12:01:00Z"),
        },
        claim,
        pollMs: 0,
      });
    const reply = (...replies: unknown[]) => {
      const fetch = vi.fn(async (_url: string | URL, _init?: RequestInit) =>
        Response.json(replies.shift()),
      );
      vi.stubGlobal("fetch", fetch);
      return () => fetch.mock.calls.map(([url]) => String(url));
    };
    // Meta writes its offsets without a colon.
    const listed = (id: string, timestamp: string, type = "REELS") => ({
      id,
      permalink: `https://www.instagram.com/reel/${id}/`,
      timestamp,
      media_product_type: type,
    });

    it("should find the live Reel instead of posting it again", async () => {
      const urls = reply(
        { status_code: "PUBLISHED" },
        {
          data: [
            listed("feed", "2026-12-23T12:01:05+0000", "FEED"),
            listed("live", "2026-12-23T12:01:05+0000"),
            listed("yesterday", "2026-12-22T12:01:05+0000"),
          ],
        },
      );
      await expect(retry()).resolves.toEqual({
        mediaId: "live",
        permalink: "https://www.instagram.com/reel/live/",
      });
      expect(urls()).toHaveLength(2);
      expect(claim).not.toHaveBeenCalled();
    });

    it("should look for a Story among the Stories", async () => {
      const urls = reply(
        { status_code: "PUBLISHED" },
        { data: [listed("story", "2026-12-23T12:01:05+0000", "STORY")] },
      );
      await expect(retry("STORIES")).resolves.toMatchObject({
        mediaId: "story",
      });
      expect(urls()[1]).toContain("/ig/stories");
    });

    it("should not guess which Reel is live", async () => {
      reply(
        { status_code: "PUBLISHED" },
        {
          data: [
            listed("one", "2026-12-23T12:01:05+0000"),
            listed("two", "2026-12-23T12:02:05+0000"),
          ],
        },
      );
      await expect(retry()).resolves.toEqual({
        mediaId: null,
        permalink: null,
      });
      reply({ status_code: "PUBLISHED" }, { error: { message: "denied" } });
      await expect(retry()).resolves.toEqual({
        mediaId: null,
        permalink: null,
      });
    });

    it("should publish the video already uploaded when it never went live", async () => {
      const urls = reply({ status_code: "FINISHED" }, { id: "media" }, {});
      await expect(retry()).resolves.toMatchObject({ mediaId: "media" });
      expect(urls()).toHaveLength(3);
      expect(urls()[1]).toContain("/ig/media_publish");
      expect(claim).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ containerId: "first" }),
      );
    });

    it("should start again only when the first upload can never go live", async () => {
      reply(
        { status_code: "EXPIRED" },
        { id: "second" },
        { success: true },
        { status_code: "FINISHED" },
        { id: "media" },
        {},
      );
      await expect(retry()).resolves.toMatchObject({ mediaId: "media" });
      expect(claim).toHaveBeenCalledWith(
        expect.objectContaining({ containerId: "second" }),
      );
    });

    it("should wait when Meta cannot say what happened", async () => {
      const urls = reply({ status_code: "IN_PROGRESS" });
      await expect(retry()).rejects.toThrow("still publishing");
      expect(urls()).toHaveLength(1);
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json({}, { status: 500 })),
      );
      await expect(retry()).rejects.toThrow("failed (500)");
      expect(claim).not.toHaveBeenCalled();
    });
  });

  it("should publish a Story without a caption", async () => {
    const replies = [
      { id: "container" },
      { success: true },
      { status_code: "FINISHED" },
      { id: "story" },
      {},
    ];
    const fetch = vi.fn(async (_url: string | URL, _init?: RequestInit) =>
      Response.json(replies.shift()),
    );
    vi.stubGlobal("fetch", fetch);
    const result = await publishVideo({
      accountId: "ig",
      accessToken: "token",
      mediaType: "STORIES",
      video: new ArrayBuffer(8),
      claim,
      pollMs: 0,
    });
    expect(result).toEqual({ mediaId: "story", permalink: null });
    const body = new URLSearchParams(String(fetch.mock.calls[0][1]?.body));
    expect(body.get("media_type")).toBe("STORIES");
    expect(body.has("caption")).toBe(false);
  });

  it("should include Meta's reason when the upload is rejected", async () => {
    const replies = [
      Response.json({ id: "container" }),
      Response.json(
        { debug_info: { message: "Invalid file_size header" } },
        { status: 400 },
      ),
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => replies.shift()),
    );
    await expect(
      publishVideo({
        accountId: "ig",
        accessToken: "token",
        mediaType: "REELS",
        video: new ArrayBuffer(8),
        claim,
        pollMs: 0,
      }),
    ).rejects.toThrow(
      'Meta video upload failed (400): {"debug_info":{"message":"Invalid file_size header"}}',
    );
  });

  it("should stop when Meta cannot process the video", async () => {
    const replies = [{ id: "container" }, {}, { status_code: "ERROR" }];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(replies.shift())),
    );
    await expect(
      publishVideo({
        accountId: "ig",
        accessToken: "token",
        mediaType: "REELS",
        caption: "Top makes",
        video: new ArrayBuffer(8),
        claim,
        pollMs: 0,
      }),
    ).rejects.toThrow("Meta could not process the video (ERROR).");
  });
});

describe("instagram media delete", () => {
  it("should send a DELETE for the media and accept Meta's success reply", async () => {
    const fetch = vi.fn(async () =>
      Response.json({ success: true, deleted_id: "17900" }),
    );
    vi.stubGlobal("fetch", fetch);
    await expect(deleteMedia("17900", "token")).resolves.toBeUndefined();
    const [url, init] = fetch.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.pathname).toBe("/v27.0/17900");
    expect(url.searchParams.get("access_token")).toBe("token");
    expect(init.method).toBe("DELETE");
  });

  it("should pass on Meta's reason when the delete is refused", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { message: "(#10) Application does not have permission" } },
          { status: 403 },
        ),
      ),
    );
    await expect(deleteMedia("17900", "token")).rejects.toThrow(
      "Meta could not delete the post (403): (#10) Application does not have permission",
    );
  });
});
