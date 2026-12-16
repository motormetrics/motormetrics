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
  checkCaption,
  checkScene,
  houseModules,
  parseReply,
  readHouseModule,
  type SceneBrief,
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

const template = "generated";
// The first attempt plus two repairs.
const attempts = 3;

/**
 * Opus writes a Remotion scene and caption from the latest cars release,
 * Sandbox bundles and renders it, and the result is saved as a draft for
 * review. Runs daily; a month that already has a generated draft that is
 * not archived is left alone, so only the first run after new data acts.
 */
export async function socialGeneratedWorkflow() {
  "use workflow";

  const brief = await prepareBrief();
  if (!brief) return { message: "The latest month already has a draft." };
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

async function prepareBrief(): Promise<SceneBrief | null> {
  "use step";
  const brief = sceneBrief(await loadRaceFrames());
  return (await hasTemplateDraft(brief.latestMonth, template)) ? null : brief;
}

async function promptFor(brief: SceneBrief) {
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

async function check(text: string, brief: SceneBrief) {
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

async function beginRender(
  scene: string,
  brief: SceneBrief,
  callbackUrl: string,
) {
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
  // Two tracks on from the race, so the month's two posts differ.
  const music = await readFile(
    join(
      process.cwd(),
      `assets/music/track-${musicTrack(brief.latestMonth, 2)}.mp3`,
    ),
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
  brief: SceneBrief,
  reply: SceneReply,
): Promise<{ postId: string } | { error: string }> {
  "use step";
  const outcome = await sceneRenderResult(sandbox);
  if ("error" in outcome)
    return { error: `The render failed: ${outcome.error}` };
  const [video, story] = outcome.videos;
  const month = brief.latestMonth;
  const frames = Number(
    reply.scene.match(/durationInFrames\s*=\s*(\d+)/)?.[1] ?? 0,
  );
  const storyAssetId = await storeRenderedVideo(
    story,
    `generated-${month}-story.mp4`,
    { width: 1080, height: 1920, durationMs: 6000 },
  );
  const coverId = await storeRenderedImage(
    outcome.cover,
    `generated-${month}-cover.jpg`,
    { width: 1080, height: 1920 },
  );
  const assetId = await storeRenderedVideo(video, `generated-${month}.mp4`, {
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
      link: "/cars/makes",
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
