import { beforeEach, describe, expect, it, vi } from "vitest";

// Records which kind of error each step threw.
const thrown = vi.hoisted(() => [] as string[]);
vi.mock("workflow", () => ({
  FatalError: class FatalError extends Error {
    constructor(message: string) {
      super(message);
      thrown.push("fatal");
    }
  },
  RetryableError: class RetryableError extends Error {
    constructor(message: string) {
      super(message);
      thrown.push("retryable");
    }
  },
}));

vi.mock("@web/lib/social/instagram", () => ({
  InstagramError: class InstagramError extends Error {},
}));

vi.mock("@web/lib/social/content", () => ({
  nextInstagramPost: vi.fn(),
  publishToInstagram: vi.fn(),
  publishInstagramStory: vi.fn(),
  recordPublishFailure: vi.fn(),
}));

import {
  nextInstagramPost,
  publishInstagramStory,
  publishToInstagram,
  recordPublishFailure,
} from "@web/lib/social/content";
import { InstagramError } from "@web/lib/social/instagram";
import { socialPublishWorkflow } from "@web/workflows/social-publish";

const next = { postId: "post", revisionId: "revision" };
const published = { mediaId: "media", permalink: null };

describe("socialPublishWorkflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    thrown.length = 0;
    vi.mocked(nextInstagramPost).mockResolvedValue(next);
    vi.mocked(publishToInstagram).mockResolvedValue(published);
    vi.mocked(publishInstagramStory).mockResolvedValue(published);
  });

  it("should do nothing when no post is waiting", async () => {
    vi.mocked(nextInstagramPost).mockResolvedValueOnce(null);
    expect(await socialPublishWorkflow()).toEqual({
      message: "Nothing to publish today.",
    });
    expect(publishToInstagram).not.toHaveBeenCalled();
  });

  it("should publish the Reel as the schedule, then the Story", async () => {
    expect(await socialPublishWorkflow()).toEqual({
      message: "Published the Reel and the Story.",
      ...next,
    });
    expect(publishToInstagram).toHaveBeenCalledWith("post", "revision", null);
    expect(publishInstagramStory).toHaveBeenCalledWith("post", "revision");
  });

  it("should publish only the Reel when the video has no Story", async () => {
    vi.mocked(publishInstagramStory).mockResolvedValueOnce(null);
    expect(await socialPublishWorkflow()).toEqual({
      message: "Published the Reel.",
      ...next,
    });
  });

  it("should retry Meta errors and flag the post when they persist", async () => {
    const meta = new Error("Meta request failed (500).", {
      cause: new InstagramError("Meta request failed (500)."),
    });
    vi.mocked(publishToInstagram).mockRejectedValueOnce(meta);
    const result = await socialPublishWorkflow();
    expect(result.message).toBe("The Reel failed and the post is flagged.");
    expect(recordPublishFailure).toHaveBeenCalledWith(
      "post",
      "revision",
      "reel",
      "Meta request failed (500).",
    );
    expect(thrown).toEqual(["retryable"]);
    expect(publishInstagramStory).not.toHaveBeenCalled();
  });

  it("should flag a Story failure without undoing the Reel", async () => {
    vi.mocked(publishInstagramStory).mockRejectedValueOnce(
      new Error("The Story video is missing."),
    );
    const result = await socialPublishWorkflow();
    expect(result.message).toBe("Published the Reel; the Story failed.");
    expect(recordPublishFailure).toHaveBeenCalledWith(
      "post",
      "revision",
      "story",
      "The Story video is missing.",
    );
  });

  it("should not retry errors that will fail again", async () => {
    vi.mocked(publishToInstagram).mockRejectedValueOnce(
      new Error("Add an Instagram caption first."),
    );
    await socialPublishWorkflow();
    expect(thrown).toEqual(["fatal"]);
    expect(recordPublishFailure).toHaveBeenCalledWith(
      "post",
      "revision",
      "reel",
      "Add an Instagram caption first.",
    );
  });
});
