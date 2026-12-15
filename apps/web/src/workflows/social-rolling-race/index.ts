import { db } from "@motormetrics/database/client";
import { socialEvents, socialPosts } from "@motormetrics/database/schema";
import { createSocialDraft } from "@web/lib/social/content";
import { storeRenderedVideo } from "@web/lib/social/media-server";
import { renderResult, startRender, stopRender } from "@web/lib/social/render";
import {
  loadRollingRace,
  rollingRaceCaption,
} from "@web/lib/social/rolling-race";
import {
  fps,
  type RollingRaceProps,
  raceDuration,
  storyDuration,
} from "@web/remotion/race";
import { and, eq, isNull, sql } from "drizzle-orm";
import { createWebhook, FatalError } from "workflow";

const template = "rolling-race";
// The Reel, then its Story: the final frame held for 6 seconds.
const compositions = ["RollingRace", "RollingRaceStory"];

/**
 * Renders the rolling 12-month top 10 race for the latest month and saves it
 * as a draft for review. Runs after the cars ingest; a month that already has
 * a generated race that is not archived is left alone, so daily runs only act
 * on new data.
 */
export async function socialRollingRaceWorkflow() {
  "use workflow";

  const props = await prepareRace();
  if (!props) return { message: "The latest month already has a race." };
  // The sandbox posts here when the render ends. It stops itself after 30
  // minutes; if it dies before posting, this run waits until cancelled.
  using rendered = createWebhook();
  const sandbox = await beginRender(props, rendered.url);
  await rendered;
  const postId = await finishRender(sandbox, props);
  return { message: "Race saved as a draft.", postId };
}

async function prepareRace(): Promise<RollingRaceProps | null> {
  "use step";
  const props = await loadRollingRace();
  const month = props.months.at(-1)?.month;
  const [existing] = await db
    .select({ id: socialPosts.id })
    .from(socialPosts)
    .innerJoin(socialEvents, eq(socialEvents.postId, socialPosts.id))
    .where(
      and(
        eq(socialPosts.month, month ?? ""),
        // An archived race no longer holds the month, so archiving one
        // lets the next run render it again.
        isNull(socialPosts.archivedAt),
        eq(socialEvents.type, "post.created"),
        // Drizzle has no operator for a jsonb field.
        sql`${socialEvents.metadata}->>'template' = ${template}`,
      ),
    )
    .limit(1);
  return existing ? null : props;
}

async function beginRender(props: RollingRaceProps, callbackUrl: string) {
  "use step";
  return startRender(compositions, props, callbackUrl);
}

async function finishRender(sandbox: string, props: RollingRaceProps) {
  "use step";
  const videos = await renderResult(sandbox, compositions.length);
  // The webhook only fires once the result is written.
  if (!videos)
    throw new FatalError("The render reported back before finishing.");
  const [video, story] = videos;
  const last = props.months.at(-1);
  if (!last) throw new FatalError("The race has no months.");
  const storyAssetId = await storeRenderedVideo(
    story,
    `top-10-makes-${last.month}-story.mp4`,
    {
      width: 1080,
      height: 1920,
      durationMs: Math.round((storyDuration / fps) * 1000),
    },
  );
  const assetId = await storeRenderedVideo(
    video,
    `top-10-makes-${last.month}.mp4`,
    {
      width: 1080,
      height: 1920,
      durationMs: Math.round((raceDuration(props.months.length) / fps) * 1000),
      storyAssetId,
    },
  );
  const { title, ...instagram } = rollingRaceCaption(props);
  const { id } = await createSocialDraft(
    null,
    {
      title,
      format: "video",
      month: last.month,
      // The race is the makes ranking, so posts send people there.
      link: "/cars/makes",
      captions: { instagram },
      assets: [{ assetId, role: "primary" }],
    },
    template,
  );
  await stopRender(sandbox);
  return id;
}
