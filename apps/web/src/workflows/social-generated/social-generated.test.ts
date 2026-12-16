import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("workflow", () => ({
  FatalError: class FatalError extends Error {},
  // Resolves at once, as if the Sandbox had already posted.
  createWebhook: () =>
    Object.assign(Promise.resolve(new Request("https://hook.test")), {
      url: "https://hook.test",
      [Symbol.dispose]: () => {},
    }),
}));

vi.mock("node:fs/promises", () => ({
  readFile: vi.fn(async () => Buffer.from("font")),
}));

vi.mock("@web/lib/social/content", () => ({
  createSocialDraft: vi.fn(async () => ({ id: "post" })),
  hasTemplateDraft: vi.fn(async () => false),
}));

vi.mock("@web/lib/social/media-server", () => ({
  storeRenderedImage: vi.fn(async (_image, name: string) => `asset:${name}`),
  storeRenderedVideo: vi.fn(async (_video, name: string) => `asset:${name}`),
}));

vi.mock("@web/lib/social/render", () => ({
  fontWeights: ["Medium"],
  sceneRenderResult: vi.fn(),
  startSceneRender: vi.fn(async () => "sandbox"),
  stopRender: vi.fn(),
}));

vi.mock("@web/lib/social/rolling-race", () => ({
  loadRaceFrames: vi.fn(async () => [
    {
      month: "2026-10",
      leaders: [
        { make: "AUDI", count: 7200, rank: 1 },
        { make: "BMW", count: 7010, rank: 2 },
      ],
      passes: [],
    },
  ]),
}));

vi.mock("@web/lib/social/scene", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@web/lib/social/scene")>()),
  readHouseModule: vi.fn(async (name: string) => `// ${name}`),
  scenePrompt: vi.fn(async () => "brief"),
  writeScene: vi.fn(),
}));

import { createSocialDraft, hasTemplateDraft } from "@web/lib/social/content";
import {
  sceneRenderResult,
  startSceneRender,
  stopRender,
} from "@web/lib/social/render";
import { writeScene } from "@web/lib/social/scene";
import { socialGeneratedWorkflow } from "@web/workflows/social-generated";

const scene = `import { AbsoluteFill } from "remotion";
import { Text } from "./typography";

export const durationInFrames = 1200;

export function Scene() {
  return <AbsoluteFill><Text level="title">Audi</Text></AbsoluteFill>;
}
`;
const reply = (body: string) =>
  `\`\`\`tsx\n${scene}\`\`\`\n\n\`\`\`json\n${JSON.stringify({ title: "Audi leads", body, hashtags: ["Singapore"] })}\n\`\`\``;
const good = reply("Audi leads with 7,200 registrations. Source: LTA.");
const usage = { inputTokens: 1, outputTokens: 1 };

describe("socialGeneratedWorkflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(writeScene).mockResolvedValue({ text: good, usage } as never);
    vi.mocked(sceneRenderResult).mockResolvedValue({
      videos: [Buffer.from("reel"), Buffer.from("story")],
      cover: Buffer.from("cover"),
    });
  });

  it("should skip a month that already has a generated draft", async () => {
    vi.mocked(hasTemplateDraft).mockResolvedValueOnce(true);
    expect(await socialGeneratedWorkflow()).toEqual({
      message: "The latest month already has a draft.",
    });
    expect(writeScene).not.toHaveBeenCalled();
  });

  it("should render a passing reply and save it as a draft", async () => {
    expect(await socialGeneratedWorkflow()).toEqual({
      message: "Generated post saved as a draft.",
      postId: "post",
    });
    expect(startSceneRender).toHaveBeenCalledWith(
      expect.objectContaining({ scene }),
      { Medium: Buffer.from("font") },
      Buffer.from("font"),
      30,
      "https://hook.test",
    );
    expect(createSocialDraft).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        title: "Audi leads · Opus 5.5",
        month: "2026-10",
        captions: {
          instagram: {
            body: "Audi leads with 7,200 registrations. Source: LTA.",
            hashtags: ["Singapore"],
          },
        },
        assets: [
          { assetId: "asset:generated-2026-10.mp4", role: "primary" },
          { assetId: "asset:generated-2026-10-cover.jpg", role: "thumbnail" },
        ],
      }),
      "generated",
      { model: "anthropic/claude-opus-5.5", scene },
    );
    expect(stopRender).toHaveBeenCalledWith("sandbox");
  });

  it("should file a PARF post with no month and link the calculator", async () => {
    vi.mocked(writeScene).mockResolvedValueOnce({
      text: reply("From 75% to 30% of ARF. Source: LTA."),
      usage,
    } as never);
    await socialGeneratedWorkflow("parf");
    expect(hasTemplateDraft).toHaveBeenCalledWith(null, "generated-parf");
    expect(createSocialDraft).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        month: null,
        link: "/cars/parf",
        assets: [
          { assetId: "asset:generated-parf.mp4", role: "primary" },
          { assetId: "asset:generated-parf-cover.jpg", role: "thumbnail" },
        ],
      }),
      "generated-parf",
      expect.anything(),
    );
  });

  it("should skip PARF while an earlier draft is not archived", async () => {
    vi.mocked(hasTemplateDraft).mockResolvedValueOnce(true);
    expect(await socialGeneratedWorkflow("parf")).toEqual({
      message: "This topic already has a draft.",
    });
  });

  it("should send failed checks back for a repair before rendering", async () => {
    vi.mocked(writeScene)
      .mockResolvedValueOnce({ text: reply("Up 12%."), usage } as never)
      .mockResolvedValueOnce({ text: good, usage } as never);
    await socialGeneratedWorkflow();
    expect(startSceneRender).toHaveBeenCalledTimes(1);
    // The workflow keeps adding to the same history after each call.
    const [messages] = vi.mocked(writeScene).mock.calls[1];
    expect(JSON.stringify(messages)).toContain(
      "The caption does not credit LTA.",
    );
  });

  it("should send a failed render back and give up after three attempts", async () => {
    vi.mocked(sceneRenderResult).mockResolvedValue({ error: "Bundle failed" });
    await expect(socialGeneratedWorkflow()).rejects.toThrow(
      "No usable post after 3 attempts",
    );
    expect(writeScene).toHaveBeenCalledTimes(3);
    const [messages] = vi.mocked(writeScene).mock.calls[2];
    expect(JSON.stringify(messages)).toContain(
      "The render failed: Bundle failed",
    );
    expect(createSocialDraft).not.toHaveBeenCalled();
  });

  it("should stop without retrying when the model call fails", async () => {
    vi.mocked(writeScene).mockRejectedValueOnce(new Error("timeout"));
    await expect(socialGeneratedWorkflow()).rejects.toThrow(
      "anthropic/claude-opus-5.5 failed: Error: timeout",
    );
    expect(writeScene).toHaveBeenCalledTimes(1);
  });

  it("should repair a reply with no code blocks", async () => {
    vi.mocked(writeScene)
      .mockResolvedValueOnce({ text: "Sorry.", usage } as never)
      .mockResolvedValueOnce({ text: good, usage } as never);
    expect((await socialGeneratedWorkflow()).message).toBe(
      "Generated post saved as a draft.",
    );
  });
});
