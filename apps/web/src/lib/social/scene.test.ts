import type { RaceFrame } from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import { describe, expect, it } from "vitest";
import {
  checkCaption,
  checkScene,
  parfBrief,
  parseReply,
  type SceneReply,
  sceneBrief,
} from "./scene";

const frames: RaceFrame[] = [
  {
    month: "2026-09",
    leaders: [
      { make: "BMW", count: 6900, rank: 1 },
      { make: "AUDI", count: 6100, rank: 2 },
    ],
    passes: [],
  },
  {
    month: "2026-10",
    leaders: [
      { make: "AUDI", count: 7200, rank: 1 },
      { make: "BMW", count: 7010, rank: 2 },
    ],
    passes: [{ make: "AUDI", passed: "BMW", gap: 190 }],
  },
];
const brief = sceneBrief(frames);

const scene = `import { AbsoluteFill } from "remotion";
import data from "./data.json";
import { Text } from "./typography";
import { Rise } from "./motion";

export const durationInFrames = 1200;

export function Scene() {
  return <AbsoluteFill><Rise><Text level="title">{data.latestMonth}</Text></Rise></AbsoluteFill>;
}
`;

const reply = (body: string, hashtags = ["Singapore"]): SceneReply => ({
  scene,
  title: "Audi passes BMW",
  body,
  hashtags,
});

describe("sceneBrief", () => {
  it("keeps figures, the lead gap and overtakes with their month", () => {
    expect(brief.latestMonth).toBe("2026-10");
    expect(brief.months[1]).toEqual({
      month: "2026-10",
      top: [
        { make: "AUDI", rolling12: 7200 },
        { make: "BMW", rolling12: 7010 },
      ],
      leadGap: 190,
    });
    expect(brief.overtakes).toEqual([
      { month: "2026-10", make: "AUDI", passed: "BMW", gap: 190 },
    ]);
  });
});

describe("checkScene", () => {
  it("passes a scene that keeps to the house rules", () => {
    expect(checkScene(scene)).toEqual([]);
  });

  it("names every broken rule", () => {
    const broken = `import { Chart } from "recharts";
export const durationInFrames = 300;
export function Other() {
  fetch("https://example.com");
  return <div style={{ fontSize: 40, transition: "all 1s" }} />;
}`;
    expect(checkScene(broken)).toEqual([
      expect.stringContaining('Imports "recharts"'),
      expect.stringContaining("network"),
      expect.stringContaining("fontSize"),
      expect.stringContaining("CSS animation"),
      "Does not export Scene.",
      expect.stringContaining("durationInFrames is 300"),
    ]);
  });

  it("wants durationInFrames as a literal", () => {
    expect(checkScene(scene.replace("= 1200;", "= 40 * 30;"))).toEqual([
      "Does not export durationInFrames as a number literal.",
    ]);
  });
});

describe("checkCaption", () => {
  it("passes figures quoted from the brief", () => {
    expect(
      checkCaption(
        reply(
          "Audi passes BMW with 7,200 registrations, 190 ahead, top 10 in 2026. Source: LTA.",
        ),
        brief,
      ),
    ).toEqual([]);
  });

  it("rejects figures not in the brief, derived figures and missing credit", () => {
    expect(
      checkCaption(
        reply("Audi has 7,201 registrations, up 3.5% or 12%."),
        brief,
      ),
    ).toEqual([
      "The caption does not credit LTA.",
      '"7,201" is not in the brief.',
      '"3.5%" is derived; quote figures from the brief only.',
      '"12%" is derived; quote figures from the brief only.',
    ]);
  });

  it("limits length and hashtags", () => {
    const problems = checkCaption(
      reply(`${"a".repeat(600)} LTA`, ["a", "b", "c", "d", "e", "f"]),
      brief,
    );
    expect(problems).toEqual([
      expect.stringContaining("keep it under 600"),
      "6 hashtags; use at most 5.",
    ]);
  });
});

describe("parseReply", () => {
  it("reads the scene and the caption", () => {
    const text = `Here it is.\n\n\`\`\`tsx\n${scene}\`\`\`\n\n\`\`\`json\n{"title": "T", "body": "B", "hashtags": ["#SG", "Cars"]}\n\`\`\``;
    expect(parseReply(text)).toEqual({
      scene,
      title: "T",
      body: "B",
      hashtags: ["SG", "Cars"],
    });
  });

  it("explains a missing block", () => {
    expect(() => parseReply("```tsx\nx\n```")).toThrow("no ```json block");
  });
});

describe("parfBrief", () => {
  const parf = parfBrief();

  it("gives each age's rates in whole percent and the rebate on the example ARF", () => {
    expect(parf.exampleArf).toBe(40000);
    expect(parf.ages[0]).toEqual({
      age: "5 years or younger",
      beforeRate: 75,
      afterRate: 30,
      beforeRebate: 30000,
      afterRebate: 12000,
      lessBack: 18000,
    });
    expect(parf.ages.at(-1)).toMatchObject({ beforeRate: 0, afterRate: 0 });
    expect(parf.rateCut).toBe(45);
    expect([parf.before.cap, parf.after.cap]).toEqual([60000, 30000]);
  });

  it("allows the brief's percentages and dollars in the caption", () => {
    expect(
      checkCaption(
        reply(
          "PARF fell from 75% to 30% of ARF: $30,000 to $12,000. Source: LTA.",
        ),
        parf,
      ),
    ).toEqual([]);
  });

  it("flags a percentage or figure that is not in the brief", () => {
    expect(
      checkCaption(reply("A 40% rebate on $25,000. Source: LTA."), parf),
    ).toEqual([
      '"40%" is derived; quote figures from the brief only.',
      '"25,000" is not in the brief.',
    ]);
  });
});
