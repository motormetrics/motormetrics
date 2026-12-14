import {
  nextInstagramPost,
  publishInstagramStory,
  publishToInstagram,
  recordPublishFailure,
} from "@web/lib/social/content";
import { InstagramError } from "@web/lib/social/instagram";
import { FatalError, RetryableError } from "workflow";

type Next = { postId: string; revisionId: string };

/**
 * Runs from the 8pm SGT schedule. Publishes the oldest approved video as a
 * Reel, then its Story. Meta errors are retried; when a step gives up, the
 * revision is flagged and leaves the line. A failed Story never undoes the
 * Reel.
 */
export async function socialPublishWorkflow() {
  "use workflow";

  const next = await pickPost();
  if (!next) return { message: "Nothing to publish today." };
  try {
    await publishReel(next);
  } catch (error) {
    await flagFailure(next, "reel", reason(error));
    return { message: "The Reel failed and the post is flagged.", ...next };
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

// Meta errors are worth another try a minute later. Anything else, such as
// a missing caption or a revoked approval, will fail the same way again.
function classify(error: unknown): never {
  if (error instanceof Error && error.cause instanceof InstagramError)
    throw new RetryableError(error.message, { retryAfter: "1m" });
  throw new FatalError(reason(error));
}

async function pickPost(): Promise<Next | null> {
  "use step";
  return nextInstagramPost();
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
  await recordPublishFailure(postId, revisionId, stage, message);
}
