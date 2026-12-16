import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createSocialDraft, hasTemplateDraft } from "@web/lib/social/content";
import {
  storeRenderedImage,
  storeRenderedVideo,
} from "@web/lib/social/media-server";
import {
  fontWeights,
  sceneRenderResult,
  startSceneRender,
  stopRender,
} from "@web/lib/social/render";
import { loadRaceFrames } from "@web/lib/social/rolling-race";
import {
  type Brief,
  checkCaption,
  checkScene,
  houseModules,
  parfBrief,
  parseReply,
  readHouseModule,
  type SceneReply,
  sceneBrief,
  sceneFps,
  sceneModel,
  sceneModelName,
  scenePrompt,
  writeScene,
} from "@web/lib/social/scene";
import { musicTrack } from "@web/remotion/race";
import type { ModelMessage } from "ai";
import { createWebhook, FatalError } from "workflow";

// The first attempt plus two repairs.
const attempts = 3;

export type Topic = Brief["kind"];

// How a topic's draft is filed. The race belongs to a month and comes once a
// month; an evergreen topic has no month and one draft at a time.
function filing(brief: Brief) {
  if (brief.kind === "parf")
    return {
      template: "generated-parf",
      month: null,
      slug: "parf",
      link: "/cars/parf",
    };
  return {
    template: "generated",
    month: brief.latestMonth,
    slug: brief.latestMonth,
    link: "/cars/makes",
  };
}

/**
 * Opus writes a Remotion scene and caption from a brief, Sandbox bundles and
 * renders it, and the result is saved as a draft for review. The "race"
 * topic is the latest cars release: it runs daily, and a month that already
 * has a generated draft that is not archived is left alone, so only the
 * first run after new data acts. "parf" is evergreen: LTA's PARF rebate
 * schedule, skipped while an earlier draft of it is not archived.
 */
export async function socialGeneratedWorkflow(topic: Topic = "race") {
  "use workflow";

  const brief = await prepareBrief(topic);
  if (!brief)
    return {
      message:
        topic === "race"
          ? "The latest month already has a draft."
          : "This topic already has a draft.",
    };
  const messages: ModelMessage[] = [
    { role: "user", content: await promptFor(brief) },
  ];
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const text = await write(messages);
    messages.push({ role: "assistant", content: text });
    const checked = await check(text, brief);
    let problems = checked.problems;
    if (checked.reply) {
      // The sandbox posts here when the render ends. It stops itself after
      // 30 minutes; if it dies before posting, this run waits until
      // cancelled.
      using rendered = createWebhook();
      const sandbox = await beginRender(
        checked.reply.scene,
        brief,
        rendered.url,
      );
      await rendered;
      const saved = await finishRender(sandbox, brief, checked.reply);
      if ("postId" in saved)
        return {
          message: "Generated post saved as a draft.",
          postId: saved.postId,
        };
      problems = [saved.error];
    }
    messages.push({
      role: "user",
      content: `That did not work:\n\n${problems.map((problem) => `- ${problem}`).join("\n")}\n\nFix it and reply again with both full code blocks.`,
    });
  }
  throw new FatalError(
    `No usable post after ${attempts} attempts: ${messages.at(-1)?.content}`,
  );
}

async function prepareBrief(topic: Topic): Promise<Brief | null> {
  "use step";
  const brief =
    topic === "parf" ? parfBrief() : sceneBrief(await loadRaceFrames());
  const { month, template } = filing(brief);
  return (await hasTemplateDraft(month, template)) ? null : brief;
}

async function promptFor(brief: Brief) {
  "use step";
  return scenePrompt(brief);
}

async function write(messages: ModelMessage[]) {
  "use step";
  try {
    const { text, usage } = await writeScene(messages);
    console.log("[social-generated] usage", JSON.stringify(usage));
    return text;
  } catch (error) {
    // A retried call is billed again, so a failure stops the run instead.
    throw new FatalError(`${sceneModel} failed: ${String(error)}`);
  }
}

async function check(text: string, brief: Brief) {
  "use step";
  let reply: SceneReply;
  try {
    reply = parseReply(text);
  } catch (error) {
    return { reply: null, problems: [String(error)] };
  }
  const problems = [...checkScene(reply.scene), ...checkCaption(reply, brief)];
  return { reply: problems.length ? null : reply, problems };
}

async function beginRender(scene: string, brief: Brief, callbackUrl: string) {
  "use step";
  const modules = Object.fromEntries(
    await Promise.all(
      houseModules.map(async (name) => [name, await readHouseModule(name)]),
    ),
  );
  const fonts = Object.fromEntries(
    await Promise.all(
      fontWeights.map(async (weight) => [
        weight,
        await readFile(join(process.cwd(), `assets/fonts/Geist-${weight}.ttf`)),
      ]),
    ),
  );
  // Two tracks on from the race, so the month's two posts differ; an
  // evergreen post takes this month's track four on.
  const track =
    brief.kind === "race"
      ? musicTrack(brief.latestMonth, 2)
      : musicTrack(new Date().toISOString().slice(0, 7), 4);
  const music = await readFile(
    join(process.cwd(), `assets/music/track-${track}.mp3`),
  );
  return startSceneRender(
    { scene, data: brief, modules },
    fonts,
    music,
    sceneFps,
    callbackUrl,
  );
}

async function finishRender(
  sandbox: string,
  brief: Brief,
  reply: SceneReply,
): Promise<{ postId: string } | { error: string }> {
  "use step";
  const outcome = await sceneRenderResult(sandbox);
  if ("error" in outcome)
    return { error: `The render failed: ${outcome.error}` };
  const [video, story] = outcome.videos;
  const { template, month, slug, link } = filing(brief);
  const frames = Number(
    reply.scene.match(/durationInFrames\s*=\s*(\d+)/)?.[1] ?? 0,
  );
  const storyAssetId = await storeRenderedVideo(
    story,
    `generated-${slug}-story.mp4`,
    { width: 1080, height: 1920, durationMs: 6000 },
  );
  const coverId = await storeRenderedImage(
    outcome.cover,
    `generated-${slug}-cover.jpg`,
    { width: 1080, height: 1920 },
  );
  const assetId = await storeRenderedVideo(video, `generated-${slug}.mp4`, {
    width: 1080,
    height: 1920,
    durationMs: Math.round((frames / sceneFps) * 1000),
    storyAssetId,
  });
  const { id } = await createSocialDraft(
    null,
    {
      title: `${reply.title} · ${sceneModelName}`,
      format: "video",
      month,
      link,
      captions: {
        instagram: { body: reply.body, hashtags: reply.hashtags },
      },
      assets: [
        { assetId, role: "primary" },
        { assetId: coverId, role: "thumbnail" },
      ],
    },
    template,
    { model: sceneModel, scene: reply.scene },
  );
  await stopRender(sandbox);
  return { postId: id };
}
