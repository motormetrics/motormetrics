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

vi.mock("@web/workflows/coe-interim-results/steps/report", () => ({
  captureEvent: vi.fn(),
}));

vi.mock("@web/lib/social/content", () => ({
  instagramConnected: vi.fn(),
  nextInstagramPost: vi.fn(),
  publishToInstagram: vi.fn(),
  publishInstagramStory: vi.fn(),
  recordPublishFailure: vi.fn(),
}));

import {
  instagramConnected,
  nextInstagramPost,
  publishInstagramStory,
  publishToInstagram,
  recordPublishFailure,
} from "@web/lib/social/content";
import { InstagramError } from "@web/lib/social/instagram";
import { SocialError } from "@web/lib/social/validation";
import { captureEvent } from "@web/workflows/coe-interim-results/steps/report";
import { socialPublishWorkflow } from "@web/workflows/social-publish";

const next = { postId: "post", revisionId: "revision" };
const published = { mediaId: "media", permalink: null };

describe("socialPublishWorkflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    thrown.length = 0;
    vi.mocked(nextInstagramPost).mockResolvedValue(next);
    vi.mocked(instagramConnected).mockResolvedValue(true);
    vi.mocked(recordPublishFailure).mockResolvedValue(true);
    vi.mocked(publishToInstagram).mockResolvedValue(published);
    vi.mocked(publishInstagramStory).mockResolvedValue(published);
  });

  it("should do nothing when no post is waiting", async () => {
    vi.mocked(nextInstagramPost).mockResolvedValueOnce(null);
    expect(await socialPublishWorkflow()).toEqual({
      message: "Nothing to publish today.",
    });
    expect(publishToInstagram).not.toHaveBeenCalled();
    expect(captureEvent).not.toHaveBeenCalled();
  });

  it("should hold the queue and report it while Instagram is disconnected", async () => {
    vi.mocked(instagramConnected).mockResolvedValueOnce(false);
    expect(await socialPublishWorkflow()).toEqual({
      message:
        "Instagram is not connected, or its access has expired. The queue is waiting.",
    });
    expect(publishToInstagram).not.toHaveBeenCalled();
    expect(recordPublishFailure).not.toHaveBeenCalled();
    expect(captureEvent).toHaveBeenCalledWith(
      "social_publish_failed",
      "social-publish",
      expect.objectContaining({ stage: "connection" }),
    );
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
    const meta = new SocialError("Meta request failed (500).", {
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
    expect(captureEvent).toHaveBeenCalledExactlyOnceWith(
      "social_publish_failed",
      "social-publish",
      { stage: "reel", message: "Meta request failed (500).", postId: "post" },
    );
  });

  it("should retry a dropped connection without repeating its details", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    vi.mocked(publishToInstagram).mockRejectedValueOnce(
      new TypeError("fetch failed"),
    );
    await socialPublishWorkflow();
    expect(thrown).toEqual(["retryable"]);
    expect(recordPublishFailure).toHaveBeenCalledWith(
      "post",
      "revision",
      "reel",
      "Publishing stopped on an unexpected error.",
    );
  });

  it("should not report a failure when the Reel is live after all", async () => {
    vi.mocked(publishToInstagram).mockRejectedValueOnce(
      new SocialError("This version is already on Instagram."),
    );
    vi.mocked(recordPublishFailure).mockResolvedValueOnce(false);
    const { message } = await socialPublishWorkflow();
    expect(message).toMatch(/already on Instagram/);
    expect(captureEvent).not.toHaveBeenCalled();
  });

  it("should flag a Story failure without undoing the Reel", async () => {
    vi.mocked(publishInstagramStory).mockRejectedValueOnce(
      new SocialError("The Story video is missing."),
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
      new SocialError("Add an Instagram caption first."),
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
