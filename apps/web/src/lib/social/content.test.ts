import {
  changeSocialPost,
  deleteSocialPost,
  instagramConnected,
  instagramPublished,
  instagramStoryPublished,
  instagramUnpublished,
  liveInstagramRevisions,
  publishFailed,
  publishInstagramStory,
  publishStarted,
  publishToInstagram,
  recordPublishFailure,
  saveSocialDraft,
  unpublishFromInstagram,
} from "@web/lib/social/content";
import {
  assignedAccounts,
  claimOutcome,
  deleteMedia,
  InstagramError,
  publishVideo,
} from "@web/lib/social/instagram";
import { readMedia } from "@web/lib/social/media-server";
import {
  dbMock,
  queueBatch,
  queueSelect,
  resetDbMocks,
} from "@web/queries/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@web/lib/auth", () => ({ auth: {} }));
vi.mock("@web/lib/social/instagram", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@web/lib/social/instagram")>()),
  assignedAccounts: vi.fn(async () => []),
  claimOutcome: vi.fn(),
  decryptToken: vi.fn(async () => "token"),
  deleteMedia: vi.fn(async () => undefined),
  publishVideo: vi.fn(async () => ({ mediaId: "story", permalink: null })),
}));
vi.mock("@web/lib/social/media-server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@web/lib/social/media-server")>()),
  readMedia: vi.fn(async () => new Blob(["video"]).stream()),
}));

const head = {
  id: "post",
  currentRevisionId: "current",
  lockVersion: 4,
  month: "2026-10",
  format: "text",
  status: "draft",
  archivedAt: null,
  version: 2,
};

beforeEach(() => {
  resetDbMocks();
  vi.mocked(deleteMedia).mockClear();
  vi.mocked(publishVideo).mockClear();
  vi.mocked(readMedia).mockClear();
});

it("should reject stale submissions and decisions on another revision", async () => {
  queueSelect([head], [{ ...head, status: "in_review" }]);
  await expect(
    changeSocialPost("editor", head.id, 3, "submit"),
  ).rejects.toThrow(/post changed/);
  await expect(
    changeSocialPost("editor", head.id, 4, "approve", { revisionId: "older" }),
  ).rejects.toThrow(/post changed/);
});

it("should keep the linked reporting month and format fixed", async () => {
  queueSelect([head], [head]);
  const input = {
    title: "Registrations",
    assets: [],
    captions: { instagram: { body: "Top makes" } },
  };
  await expect(
    saveSocialDraft("editor", head.id, 4, {
      ...input,
      format: "text",
      month: "2025-01",
    }),
  ).rejects.toThrow(/reporting month/);
  await expect(
    saveSocialDraft("editor", head.id, 4, {
      ...input,
      format: "video",
      month: head.month,
    }),
  ).rejects.toThrow(/format/);
});

describe("discard and retry", () => {
  it("should not discard the only version of a post", async () => {
    queueSelect([{ ...head, version: 1 }], []);
    await expect(
      changeSocialPost("editor", head.id, 4, "discard"),
    ).rejects.toThrow(/only version/);
  });

  it("should only retry an approved version that failed and is not on Instagram", async () => {
    const approved = { ...head, status: "approved" };
    queueSelect(
      [approved],
      [],
      [approved],
      [{ type: instagramPublished, metadata: { mediaId: "1" } }],
    );
    await expect(
      changeSocialPost("approver", head.id, 4, "retry_publish"),
    ).rejects.toThrow(/no failed publish/);
    await expect(
      changeSocialPost("approver", head.id, 4, "retry_publish"),
    ).rejects.toThrow(/already on Instagram/);
  });
});

describe("delete and unpublish", () => {
  it("should delete a post in any state but refuse a stale lock", async () => {
    const returning = vi.fn(async () => [{ id: head.id, lockVersion: 4 }]);
    const remove = vi.fn(() => ({ where: () => ({ returning }) }));
    Object.assign(dbMock, { delete: remove });
    queueSelect([{ lockVersion: 4 }], [{ lockVersion: 4 }]);
    await expect(deleteSocialPost(head.id, 4, "user", [])).resolves.toEqual({
      id: head.id,
      lockVersion: 4,
    });
    await expect(deleteSocialPost(head.id, 3, "user", ["rev"])).rejects.toThrow(
      /post changed/,
    );
    expect(remove).toHaveBeenCalledOnce();
    expect(deleteMedia).not.toHaveBeenCalled();
  });

  it("should find the versions still on Instagram", async () => {
    queueSelect([
      { revisionId: "a", type: instagramPublished },
      { revisionId: "b", type: instagramPublished },
      { revisionId: "b", type: instagramUnpublished },
    ]);
    await expect(liveInstagramRevisions(head.id)).resolves.toEqual(["a"]);
  });

  it("should remove live versions from Instagram before deleting", async () => {
    const returning = vi.fn(async () => [{ id: head.id, lockVersion: 4 }]);
    const remove = vi.fn(() => ({ where: () => ({ returning }) }));
    Object.assign(dbMock, {
      delete: remove,
      insert: vi.fn(() => ({ values: vi.fn(async () => []) })),
    });
    queueSelect(
      [{ lockVersion: 4 }],
      [
        {
          type: instagramPublished,
          metadata: { mediaId: "reel", accountId: "ig" },
          createdAt: new Date(),
        },
      ],
      [{ externalId: "ig", accessToken: "sealed" }],
    );
    await deleteSocialPost(head.id, 4, "user", ["rev"]);
    expect(deleteMedia).toHaveBeenCalledWith("reel", "token");
    expect(remove).toHaveBeenCalledOnce();

    vi.mocked(deleteMedia).mockRejectedValueOnce(new InstagramError("down"));
    queueSelect(
      [{ lockVersion: 4 }],
      [
        {
          type: instagramPublished,
          metadata: { mediaId: "reel", accountId: "ig" },
          createdAt: new Date(),
        },
      ],
      [{ externalId: "ig", accessToken: "sealed" }],
    );
    await expect(deleteSocialPost(head.id, 4, "user", ["rev"])).rejects.toThrow(
      /down/,
    );
    expect(remove).toHaveBeenCalledOnce();
  });

  const reel = {
    type: instagramPublished,
    metadata: { mediaId: "reel", accountId: "ig" },
    createdAt: new Date(),
  };
  const account = [{ externalId: "ig", accessToken: "sealed" }];

  it("should refuse a version that is not, or no longer, on Instagram", async () => {
    queueSelect(
      [],
      [reel, { ...reel, type: instagramUnpublished }],
      [reel],
      [{ ...account[0], externalId: "other" }],
    );
    await expect(
      unpublishFromInstagram("post", "rev", "approver"),
    ).rejects.toThrow(/not on Instagram/);
    await expect(
      unpublishFromInstagram("post", "rev", "approver"),
    ).rejects.toThrow(/already removed/);
    await expect(
      unpublishFromInstagram("post", "rev", "approver"),
    ).rejects.toThrow(/Reconnect/);
    expect(deleteMedia).not.toHaveBeenCalled();
  });

  it("should delete the Reel and a live Story, and record the removal", async () => {
    const values = vi.fn(async () => []);
    Object.assign(dbMock, { insert: vi.fn(() => ({ values })) });
    const story = {
      type: instagramStoryPublished,
      metadata: { mediaId: "story", accountId: "ig" },
      createdAt: new Date(),
    };
    queueSelect([reel, story], account);
    await expect(
      unpublishFromInstagram("post", "rev", "approver"),
    ).resolves.toEqual({ storyKept: false });
    expect(deleteMedia).toHaveBeenNthCalledWith(1, "reel", "token");
    expect(deleteMedia).toHaveBeenNthCalledWith(2, "story", "token");
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        type: instagramUnpublished,
        metadata: expect.objectContaining({
          mediaId: "reel",
          storyMediaId: "story",
        }),
      }),
    );
  });

  it("should skip an expired Story and report a Story Meta kept", async () => {
    Object.assign(dbMock, {
      insert: vi.fn(() => ({ values: vi.fn(async () => []) })),
    });
    const story = {
      type: instagramStoryPublished,
      metadata: { mediaId: "story", accountId: "ig" },
      createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
    };
    queueSelect([reel, story], account);
    await unpublishFromInstagram("post", "rev", "approver");
    expect(deleteMedia).toHaveBeenCalledTimes(1);

    vi.mocked(deleteMedia)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new InstagramError("gone"));
    queueSelect([reel, { ...story, createdAt: new Date() }], account);
    await expect(
      unpublishFromInstagram("post", "rev", "approver"),
    ).resolves.toEqual({ storyKept: true });

    queueSelect(
      [reel, { ...story, metadata: { mediaId: null }, createdAt: new Date() }],
      account,
    );
    await expect(
      unpublishFromInstagram("post", "rev", "approver"),
    ).resolves.toEqual({ storyKept: true });
  });
});

describe("publishInstagramStory", () => {
  const account = [{ externalId: "ig", accessToken: "sealed" }];
  const video = (id: string, metadata: Record<string, unknown>) => ({
    id,
    storeId: "local",
    pathname: `${id}.mp4`,
    mimeType: "video/mp4",
    sizeBytes: 5_000_000,
    metadata,
  });
  // db.batch builds its two selects first, which take two queued results.
  const batched = [[], []];
  let values: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    values = vi.fn(async () => []);
    Object.assign(dbMock, { insert: vi.fn(() => ({ values })) });
  });

  it("should post the Story rendered with the Reel", async () => {
    const story = video("story", { durationMs: 6_000 });
    queueBatch([
      [video("reel", { durationMs: 90_000, storyAssetId: "story" })],
      [],
    ]);
    queueSelect(...batched, [story], account);
    await expect(publishInstagramStory("post", "rev")).resolves.toEqual({
      mediaId: "story",
      permalink: null,
    });
    expect(readMedia).toHaveBeenCalledWith(story, null);
    expect(publishVideo).toHaveBeenCalledWith(
      expect.objectContaining({ mediaType: "STORIES", accountId: "ig" }),
    );
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        type: instagramStoryPublished,
        metadata: expect.objectContaining({ mediaId: "story" }),
      }),
    );
  });

  it("should post an uploaded Reel as its own Story", async () => {
    const reel = video("reel", { durationMs: 15_000 });
    queueBatch([[reel], []]);
    queueSelect(...batched, account);
    await publishInstagramStory("post", "rev");
    expect(readMedia).toHaveBeenCalledWith(reel, null);
    expect(publishVideo).toHaveBeenCalledWith(
      expect.objectContaining({ mediaType: "STORIES" }),
    );
  });

  it("should skip a Reel that does not fit a Story", async () => {
    queueBatch(
      [[video("reel", { durationMs: 2_000 })], []],
      [[video("reel", { durationMs: 61_000 })], []],
      [[{ ...video("reel", { durationMs: 15_000 }), sizeBytes: 150e6 }], []],
      [[video("reel", {})], []],
    );
    for (let run = 0; run < 4; run++)
      await expect(publishInstagramStory("post", "rev")).resolves.toBeNull();
    expect(publishVideo).not.toHaveBeenCalled();
  });

  it("should not post a Story twice or one whose video is gone", async () => {
    queueBatch(
      [
        [video("reel", { durationMs: 15_000 })],
        [
          {
            type: instagramStoryPublished,
            metadata: {},
            createdAt: new Date(),
          },
        ],
      ],
      [[video("reel", { durationMs: 90_000, storyAssetId: "story" })], []],
    );
    queueSelect(...batched, ...batched, []);
    await expect(publishInstagramStory("post", "rev")).resolves.toBeNull();
    await expect(publishInstagramStory("post", "rev")).rejects.toThrow(
      /Story video is missing/,
    );
    expect(publishVideo).not.toHaveBeenCalled();
  });
});

describe("publishToInstagram", () => {
  const approved = {
    status: "approved",
    format: "video",
    captions: { instagram: { body: "Top makes" } },
    currentRevisionId: "rev",
    lockVersion: 4,
    archivedAt: null,
  };
  const asset = {
    id: "reel",
    storeId: "local",
    pathname: "reel.mp4",
    mimeType: "video/mp4",
    sizeBytes: 5_000_000,
    metadata: {},
  };
  const event = (
    type: string,
    revisionId = "rev",
    metadata = {},
    createdAt = new Date("2026-12-23T12:01:00Z"),
  ) => ({ type, revisionId, metadata, createdAt });
  const batched = [[], []];
  const account = [{ externalId: "ig", accessToken: "sealed" }];

  it("should refuse while an earlier version is on Instagram", async () => {
    queueSelect([approved], ...batched);
    queueBatch([[event(instagramPublished, "older")], [asset]]);
    await expect(publishToInstagram("post", "rev", null)).rejects.toThrow(
      /earlier version is still on Instagram/,
    );
    expect(publishVideo).not.toHaveBeenCalled();
  });

  it("should ask Meta about an earlier version nobody recorded", async () => {
    const values = vi.fn(async () => []);
    Object.assign(dbMock, { insert: vi.fn(() => ({ values })) });
    const history = [
      event(publishStarted, "older", { mediaType: "REELS", accountId: "ig" }),
    ];
    const live = { mediaId: "live", permalink: null };
    vi.mocked(claimOutcome).mockResolvedValueOnce({
      status: "PUBLISHED",
      published: live,
    });
    queueSelect([approved], ...batched, account);
    queueBatch([history, [asset]]);
    await expect(publishToInstagram("post", "rev", null)).rejects.toThrow(
      /earlier version is still on Instagram/,
    );
    expect(values).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        revisionId: "older",
        type: instagramPublished,
        metadata: expect.objectContaining(live),
      }),
    );
    expect(publishVideo).not.toHaveBeenCalled();

    vi.mocked(claimOutcome).mockResolvedValueOnce({
      status: "EXPIRED",
      published: null,
    });
    queueSelect([approved], ...batched, account);
    queueBatch([history, [asset]]);
    await publishToInstagram("post", "rev", null);
    expect(publishVideo).toHaveBeenCalledOnce();
  });

  it("should publish nothing when the post changed during the upload", async () => {
    // The claim is one statement built from CTEs; an empty result means the
    // lock had moved on.
    const returning = vi.fn(() => ({}));
    const values = vi.fn(async () => []);
    Object.assign(dbMock, {
      $with: vi.fn(() => ({ as: () => ({}) })),
      insert: vi.fn(() => ({ values, select: () => ({ returning }) })),
      update: vi.fn(() => ({
        set: () => ({ where: () => ({ returning }) }),
      })),
      with: vi.fn(() => ({ select: () => ({ from: async () => [] }) })),
    });
    vi.mocked(publishVideo).mockImplementationOnce(async ({ claim }) => {
      await claim({ containerId: "c", startedAt: "2026-12-23T12:00:00Z" });
      return { mediaId: "live", permalink: null };
    });
    queueSelect([approved], ...batched, account);
    queueBatch([[], [asset]]);
    await expect(publishToInstagram("post", "rev", null)).rejects.toThrow(
      /post changed/,
    );
    expect(values).not.toHaveBeenCalled();
  });

  it("should publish once the earlier version is removed", async () => {
    const values = vi.fn(async () => []);
    Object.assign(dbMock, { insert: vi.fn(() => ({ values })) });
    queueSelect([approved], ...batched, account);
    queueBatch([
      [
        event(instagramPublished, "older"),
        event(instagramUnpublished, "older"),
        event(publishStarted, "older", { mediaType: "REELS", accountId: "ig" }),
      ],
      [asset],
    ]);
    await publishToInstagram("post", "rev", null);
    expect(publishVideo).toHaveBeenCalledWith(
      expect.objectContaining({ mediaType: "REELS", earlier: undefined }),
    );
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({ type: instagramPublished }),
    );
  });

  it("should hand over the latest unsettled attempt of this version", async () => {
    Object.assign(dbMock, {
      insert: vi.fn(() => ({ values: vi.fn(async () => []) })),
    });
    const later = new Date("2026-12-23T12:05:00Z");
    const claim = {
      mediaType: "REELS",
      accountId: "ig",
      startedAt: "2026-12-23T12:04:00Z",
    };
    queueSelect([approved], ...batched, account);
    queueBatch([
      [
        event(publishStarted, "rev", { ...claim, containerId: "first" }),
        event(publishStarted, "rev", { ...claim, containerId: "last" }, later),
        event(
          publishStarted,
          "rev",
          { ...claim, accountId: "other", containerId: "foreign" },
          new Date("2026-12-23T12:06:00Z"),
        ),
      ],
      [asset],
    ]);
    await publishToInstagram("post", "rev", null);
    expect(publishVideo).toHaveBeenCalledWith(
      expect.objectContaining({
        earlier: expect.objectContaining({
          containerId: "last",
          claimedAt: later,
        }),
      }),
    );
  });
});

describe("instagramConnected", () => {
  it("should need an account Meta still gives access to", async () => {
    const account = [{ externalId: "ig", accessToken: "sealed" }];
    queueSelect([], account, account, account);
    await expect(instagramConnected()).resolves.toBe(false);
    vi.mocked(assignedAccounts)
      .mockRejectedValueOnce(new InstagramError("expired"))
      .mockResolvedValueOnce([{ id: "other", username: "other" }])
      .mockResolvedValueOnce([{ id: "ig", username: "mm" }]);
    await expect(instagramConnected()).resolves.toBe(false);
    await expect(instagramConnected()).resolves.toBe(false);
    await expect(instagramConnected()).resolves.toBe(true);
  });
});

describe("recordPublishFailure", () => {
  it("should not flag a Reel another run got onto Instagram", async () => {
    const values = vi.fn(async () => []);
    Object.assign(dbMock, { insert: vi.fn(() => ({ values })) });
    const live = [{ revisionId: "rev", type: instagramPublished }];
    queueSelect(live, []);
    await expect(
      recordPublishFailure("post", "rev", "reel", "Changed"),
    ).resolves.toBe(false);
    expect(values).not.toHaveBeenCalled();
    await expect(
      recordPublishFailure("post", "rev", "reel", "Down"),
    ).resolves.toBe(true);
    await expect(
      recordPublishFailure("post", "rev", "story", "Down"),
    ).resolves.toBe(true);
    expect(values).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: publishFailed,
        metadata: expect.objectContaining({ stage: "story" }),
      }),
    );
  });
});
