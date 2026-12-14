import {
  changePost,
  cleanUpMedia,
  deletePost,
  disconnectInstagram,
  unpublishInstagram,
} from "@web/app/admin/actions/social";
import { requireSocial } from "@web/lib/social/auth";
import {
  changeSocialPost,
  deleteSocialPost,
  disconnectInstagram as disconnectAccount,
  liveInstagramRevisions,
  unpublishFromInstagram,
} from "@web/lib/social/content";
import { cleanUpMedia as removeUnusedMedia } from "@web/lib/social/media-server";
import { SocialError } from "@web/lib/social/validation";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@web/lib/social/auth", () => ({ requireSocial: vi.fn() }));
vi.mock("@web/lib/social/content", () => ({
  changeSocialPost: vi.fn(),
  createSocialDraft: vi.fn(),
  deleteSocialPost: vi.fn(),
  disconnectInstagram: vi.fn(),
  liveInstagramRevisions: vi.fn(async () => []),
  publishToInstagram: vi.fn(),
  saveSocialDraft: vi.fn(),
  unpublishFromInstagram: vi.fn(),
}));
vi.mock("@web/lib/social/media-server", () => ({ cleanUpMedia: vi.fn() }));

const id = crypto.randomUUID();
const revisionId = crypto.randomUUID();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireSocial).mockResolvedValue("user");
});

it("should need approval to retry a publish and edit rights to discard a draft", async () => {
  vi.mocked(changeSocialPost).mockResolvedValue({ id, lockVersion: 5 });
  await changePost(id, 4, "retry_publish");
  expect(requireSocial).toHaveBeenLastCalledWith("approve");
  await changePost(id, 4, "discard", { revisionId });
  expect(requireSocial).toHaveBeenLastCalledWith("edit");
  expect(changeSocialPost).toHaveBeenLastCalledWith("user", id, 4, "discard", {
    revisionId,
  });
});

it("should check permissions before deleting, unpublishing, disconnecting or cleaning up", async () => {
  vi.mocked(deleteSocialPost).mockResolvedValue({ id, lockVersion: 4 });
  vi.mocked(unpublishFromInstagram).mockResolvedValue({ storyKept: false });
  vi.mocked(removeUnusedMedia).mockResolvedValue({ count: 1, sizeBytes: 9 });
  await expect(deletePost(id, 4)).resolves.toMatchObject({ success: true });
  expect(requireSocial).toHaveBeenLastCalledWith("archive");
  await expect(unpublishInstagram(id, revisionId)).resolves.toEqual({
    success: true,
    storyKept: false,
  });
  expect(requireSocial).toHaveBeenLastCalledWith("approve");
  await expect(disconnectInstagram()).resolves.toEqual({ success: true });
  expect(requireSocial).toHaveBeenLastCalledWith("edit");
  expect(disconnectAccount).toHaveBeenCalledOnce();
  await expect(cleanUpMedia(true)).resolves.toEqual({
    success: true,
    count: 1,
    sizeBytes: 9,
  });
  expect(requireSocial).toHaveBeenLastCalledWith("archive");
  expect(removeUnusedMedia).toHaveBeenCalledWith(true);
});

it("should stop before any change when the user lacks the permission", async () => {
  vi.mocked(requireSocial).mockRejectedValue(new SocialError("Unauthorised"));
  await expect(unpublishInstagram(id, revisionId)).resolves.toEqual({
    success: false,
    error: "Unauthorised",
  });
  await expect(cleanUpMedia(true)).resolves.toEqual({
    success: false,
    error: "Unauthorised",
  });
  await expect(disconnectInstagram()).resolves.toEqual({
    success: false,
    error: "Unauthorised",
  });
  expect(unpublishFromInstagram).not.toHaveBeenCalled();
  expect(removeUnusedMedia).not.toHaveBeenCalled();
  expect(disconnectAccount).not.toHaveBeenCalled();
});

it("should reject a malformed id before calling Meta", async () => {
  await expect(unpublishInstagram("not-a-uuid", revisionId)).resolves.toEqual(
    expect.objectContaining({ success: false }),
  );
  expect(unpublishFromInstagram).not.toHaveBeenCalled();
});

it("should need approval to delete a post that is still on Instagram", async () => {
  vi.mocked(deleteSocialPost).mockResolvedValue({ id, lockVersion: 4 });
  vi.mocked(liveInstagramRevisions).mockResolvedValueOnce([revisionId]);
  await expect(deletePost(id, 4)).resolves.toMatchObject({ success: true });
  expect(requireSocial).toHaveBeenNthCalledWith(1, "archive");
  expect(requireSocial).toHaveBeenNthCalledWith(2, "approve");
  expect(deleteSocialPost).toHaveBeenCalledWith(id, 4, "user", [revisionId]);
});
