import {
  changeSocialPost,
  deleteSocialPost,
  instagramPublished,
  instagramStoryPublished,
  instagramUnpublished,
  liveInstagramRevisions,
  saveSocialDraft,
  unpublishFromInstagram,
} from "@web/lib/social/content";
import { deleteMedia, InstagramError } from "@web/lib/social/instagram";
import { dbMock, queueSelect, resetDbMocks } from "@web/queries/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@web/lib/auth", () => ({ auth: {} }));
vi.mock("@web/lib/social/instagram", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@web/lib/social/instagram")>()),
  decryptToken: vi.fn(async () => "token"),
  deleteMedia: vi.fn(async () => undefined),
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
  });
});
