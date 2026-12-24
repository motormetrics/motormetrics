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
import { FatalError, RetryableError } from "workflow";

type Next = { postId: string; revisionId: string };

// A PostHog alert on this event is how anyone hears about a failure.
const failedEvent = "social_publish_failed";
const disconnected = "Instagram is not connected, or its access has expired.";

/**
 * Runs from the 8pm SGT schedule. Publishes the oldest approved video as a
 * Reel, then its Story. Meta errors are retried; when a step gives up, the
 * revision is flagged and leaves the line. A failed Story never undoes the
 * Reel. While Instagram cannot be reached with our account, the line waits.
 */
export async function socialPublishWorkflow() {
  "use workflow";

  const next = await pickPost();
  if (!next) return { message: "Nothing to publish today." };
  if (next === "disconnected")
    return { message: `${disconnected} The queue is waiting.` };
  try {
    await publishReel(next);
  } catch (error) {
    const flagged = await flagFailure(next, "reel", reason(error));
    return {
      message: flagged
        ? "The Reel failed and the post is flagged."
        : "The Reel is already on Instagram, so this run sent no Story.",
      ...next,
    };
  }
  try {
    const story = await publishStory(next);
    if (!story) return { message: "Published the Reel.", ...next };
  } catch (error) {
    await flagFailure(next, "story", reason(error));
    return { message: "Published the Reel; the Story failed.", ...next };
  }
  return { message: "Published the Reel and the Story.", ...next };
}

function reason(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

// A refusal of our own, such as a missing caption or a revoked approval, will
// fail the same way again. Meta errors, dropped connections and anything else
// are worth another try a minute later, which first asks Meta whether this
// one got through.
function classify(error: unknown): never {
  if (error instanceof SocialError && !(error.cause instanceof InstagramError))
    throw new FatalError(error.message);
  if (!(error instanceof SocialError))
    console.error("[social-publish] Unexpected error", error);
  throw new RetryableError(
    error instanceof SocialError
      ? error.message
      : "Publishing stopped on an unexpected error.",
    { retryAfter: "1m" },
  );
}

async function pickPost(): Promise<Next | "disconnected" | null> {
  "use step";
  const next = await nextInstagramPost();
  if (!next || (await instagramConnected())) return next;
  await captureEvent(failedEvent, "social-publish", {
    stage: "connection",
    message: disconnected,
  });
  return "disconnected";
}

async function publishReel({ postId, revisionId }: Next) {
  "use step";
  try {
    return await publishToInstagram(postId, revisionId, null);
  } catch (error) {
    classify(error);
  }
}

async function publishStory({ postId, revisionId }: Next) {
  "use step";
  try {
    return await publishInstagramStory(postId, revisionId);
  } catch (error) {
    classify(error);
  }
}

async function flagFailure(
  { postId, revisionId }: Next,
  stage: "reel" | "story",
  message: string,
) {
  "use step";
  const flagged = await recordPublishFailure(
    postId,
    revisionId,
    stage,
    message,
  );
  if (flagged)
    await captureEvent(failedEvent, "social-publish", {
      stage,
      message,
      postId,
    });
  return flagged;
}
