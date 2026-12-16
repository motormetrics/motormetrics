import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RaceFrame } from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import {
  AGE_BRACKETS,
  calculateParf,
  NEW_CAP,
  OLD_CAP,
} from "@web/app/(main)/(dashboard)/cars/parf/components/parf-rates";
import { gateway, type ModelMessage, streamText } from "ai";

export const sceneModel = "anthropic/claude-opus-5.5";
export const sceneModelName = "Opus 5.5";
export const sceneFps = 30;
// 30 to 45 seconds: long enough for a story, short enough to finish.
const minFrames = 30 * sceneFps;
const maxFrames = 45 * sceneFps;
const months = 24;

export interface SceneBrief {
  kind: "race";
  metric: string;
  source: string;
  latestMonth: string;
  months: {
    month: string;
    top: { make: string; rolling12: number }[];
    // Leader minus second, worked out here so the caption never derives it.
    leadGap: number;
  }[];
  overtakes: {
    month: string;
    make: string;
    passed: string;
    gap: number;
  }[];
}

// An evergreen topic: LTA's rules rather than a month of data, so it can be
// posted again whenever the slot is free.
export interface ParfBrief {
  kind: "parf";
  topic: string;
  source: string;
  // Which cars each schedule covers, in LTA's words.
  before: { label: string; covers: string; cap: number };
  after: { label: string; covers: string; cap: number };
  // A worked example, so the rates turn into dollars.
  exampleArf: number;
  ages: {
    age: string;
    // Whole percentages of the ARF paid.
    beforeRate: number;
    afterRate: number;
    beforeRebate: number;
    afterRebate: number;
  }[];
  // Percentage points every rate fell by.
  rateCut: number;
}

export type Brief = SceneBrief | ParfBrief;

export interface SceneReply {
  scene: string;
  title: string;
  body: string;
  hashtags: string[];
}

// The last two years of rolling 12-month registrations, frozen as the one
// source of every figure in the scene and the caption.
export function sceneBrief(frames: RaceFrame[]): SceneBrief {
  const shown = frames.slice(-months);
  const latest = shown.at(-1);
  if (!latest) throw new Error("No registration months for a brief.");
  return {
    kind: "race",
    metric: "Rolling 12-month new car registrations by make, Singapore",
    source: "Land Transport Authority (LTA)",
    latestMonth: latest.month,
    months: shown.map(({ month, leaders }) => ({
      month,
      top: leaders.map(({ make, count }) => ({ make, rolling12: count })),
      leadGap: (leaders[0]?.count ?? 0) - (leaders[1]?.count ?? 0),
    })),
    overtakes: shown.flatMap(({ month, passes }) =>
      passes.map((pass) => ({ month, ...pass })),
    ),
  };
}

const exampleArf = 40_000;

// The PARF rebate by car age before and after Budget 2026, from the same
// schedule as the /cars/parf calculator.
export function parfBrief(): ParfBrief {
  const percent = (rate: number) => Math.round(rate * 100);
  return {
    kind: "parf",
    topic: "PARF rebate by car age, before and after Budget 2026, Singapore",
    source: "Land Transport Authority (LTA)",
    before: {
      label: "Before Budget 2026",
      covers: "COEs up to the 1st bidding exercise of February 2026",
      cap: OLD_CAP,
    },
    after: {
      label: "After Budget 2026",
      covers: "COEs from the 2nd bidding exercise of February 2026 onwards",
      cap: NEW_CAP,
    },
    exampleArf,
    ages: AGE_BRACKETS.map((bracket) => {
      const { oldRebate, newRebate } = calculateParf(exampleArf, bracket);
      return {
        age: bracket.label,
        beforeRate: percent(bracket.oldRate),
        afterRate: percent(bracket.newRate),
        beforeRebate: oldRebate,
        afterRebate: newRebate,
      };
    }),
    rateCut: percent(AGE_BRACKETS[0].oldRate - AGE_BRACKETS[0].newRate),
  };
}

// Every number a caption may quote: the figures, gaps and month parts, or
// for PARF the rates, rebates, caps and the year.
function briefNumbers(brief: Brief) {
  const numbers = new Set<number>();
  if (brief.kind === "parf") {
    for (const age of brief.ages)
      for (const value of Object.values(age))
        if (typeof value === "number") numbers.add(value);
    for (const value of [
      brief.before.cap,
      brief.after.cap,
      brief.exampleArf,
      brief.rateCut,
      2026,
    ])
      numbers.add(value);
    return numbers;
  }
  for (const { month, top, leadGap } of brief.months) {
    for (const part of month.split("-")) numbers.add(Number(part));
    for (const { rolling12 } of top) numbers.add(rolling12);
    numbers.add(leadGap);
  }
  for (const { gap } of brief.overtakes) numbers.add(gap);
  return numbers;
}

const allowedImports = new Set([
  "react",
  "remotion",
  "./typography",
  "./motion",
  "./data.json",
]);

// Checks the scene before it costs a render. Generated code only ever runs
// inside the Sandbox, so these are about the house rules, not safety.
export function checkScene(scene: string) {
  const problems: string[] = [];
  for (const [, source] of scene.matchAll(
    /(?:import|export)[^"';]*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']/g,
  )) {
    if (source && !allowedImports.has(source))
      problems.push(
        `Imports "${source}"; only ${[...allowedImports].join(", ")} are allowed.`,
      );
  }
  if (/\bimport\s*\(|\brequire\s*\(/.test(scene))
    problems.push("Uses a dynamic import or require.");
  if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource|staticFile)\b/.test(scene))
    problems.push("Reaches the network or public files; use data.json only.");
  if (/\bfont(Size|Family)\b/.test(scene))
    problems.push(
      "Sets fontSize or fontFamily; use <Text level> from ./typography.",
    );
  if (/\b(animation|transition)\s*:/.test(scene))
    problems.push(
      "Uses CSS animation or transition; animate with useCurrentFrame.",
    );
  if (!/export\s+(function|const)\s+Scene\b/.test(scene))
    problems.push("Does not export Scene.");
  const length = scene.match(
    /export\s+const\s+durationInFrames\s*=\s*(\d+)\s*;/,
  );
  if (!length)
    problems.push("Does not export durationInFrames as a number literal.");
  else if (Number(length[1]) < minFrames || Number(length[1]) > maxFrames)
    problems.push(
      `durationInFrames is ${length[1]}; it must be ${minFrames} to ${maxFrames}.`,
    );
  return problems;
}

// Every number in the caption must be in the brief; small counts such as
// "top 10" are allowed, decimals are not, and percentages only where the
// brief itself is in percentages (the PARF rates).
export function checkCaption(reply: SceneReply, brief: Brief) {
  const problems: string[] = [];
  const caption = `${reply.body}\n\n${reply.hashtags.map((tag) => `#${tag}`).join(" ")}`;
  if (caption.length > 600)
    problems.push(
      `The caption with hashtags is ${caption.length} characters; keep it under 600.`,
    );
  if (reply.hashtags.length > 5)
    problems.push(`${reply.hashtags.length} hashtags; use at most 5.`);
  if (!/\bLTA\b/.test(reply.body))
    problems.push("The caption does not credit LTA.");
  const numbers = briefNumbers(brief);
  for (const [token] of reply.body.matchAll(/\d[\d,]*(?:\.\d+)?%?/g)) {
    const value = Number(token.replaceAll(/[,%]/g, ""));
    if (
      token.includes(".") ||
      (token.endsWith("%") && !(brief.kind === "parf" && numbers.has(value)))
    )
      problems.push(
        `"${token}" is derived; quote figures from the brief only.`,
      );
    else if (value >= 100 && !numbers.has(value))
      problems.push(`"${token}" is not in the brief.`);
  }
  return problems;
}

export function parseReply(text: string): SceneReply {
  const scene = text.match(/```(?:tsx|typescript|ts)\n([\s\S]*?)```/)?.[1];
  const json = text.match(/```json\n([\s\S]*?)```/)?.[1];
  if (!scene) throw new Error("The reply has no ```tsx block.");
  if (!json) throw new Error("The reply has no ```json block.");
  const { title, body, hashtags } = JSON.parse(json);
  if (typeof title !== "string" || typeof body !== "string")
    throw new Error("The ```json block needs a title and a body.");
  return {
    scene,
    title,
    body,
    hashtags: Array.isArray(hashtags)
      ? hashtags.map((tag) => String(tag).replace(/^#/, ""))
      : [],
  };
}

// The files the scene builds on. Traced into the workflow function; see
// next.config.ts.
export const houseModules = ["typography.tsx", "motion.tsx"];
export const readHouseModule = (name: string) =>
  readFile(join(process.cwd(), "src/remotion", name), "utf8");

// What changes between topics: the task, the data notes and the caption's
// figure rules. The house modules and the technical contract are shared.
function topicPrompt(brief: Brief) {
  if (brief.kind === "parf")
    return {
      task: `Make one Instagram Reel from data.json: a vertical video and its caption. It is an evergreen post on how a car's PARF rebate falls with its age, and how Budget 2026 cut it. You choose the angle and the visual (for example the two schedules stepping down side by side, the gap between them, the worked example in dollars). Each scene should be readable on a phone in about two seconds.`,
      data: `data.json holds LTA's PARF rebate schedule by car age at deregistration, before and after Budget 2026. \`before\` and \`after\` give each schedule's label, the COEs it covers and its cap in dollars. \`ages\` lists each age bracket with \`beforeRate\` and \`afterRate\` (whole percentages of the ARF paid) and \`beforeRebate\` and \`afterRebate\` (the rebate in dollars on an ARF of \`exampleArf\`). \`rateCut\` is the percentage points every rate fell by.`,
      figures: `Every figure shown comes from data.json unchanged: dollars with a "$" and commas (the helpers use en-SG), rates as whole percentages with "%".`,
      terms: `Use LTA's terms (PARF rebate, ARF, COE, deregistration, bidding exercise). Say which COEs each schedule covers, as in data.json. Present the example as an example ("on an ARF of $40,000"), not as anyone's car.`,
      caption: `Caption: hook in the first line, credits LTA for the rules, under 600 characters including hashtags, at most 5 hashtags (without the #), ends by pointing to the link in bio to work out a car's own rebate. Quote only whole figures and percentages that appear in data.json: no sums or differences of your own other than \`rateCut\`.`,
    };
  return {
    task: `Make one Instagram Reel from data.json: a vertical video and its caption. You choose the angle and the story the data tells (who is rising, the leader's margin, the overtakes). Each scene should be readable on a phone in about two seconds.`,
    data: `data.json holds rolling 12-month new car registrations by make for the ${months} months to ${brief.latestMonth}. Each entry in \`months\` has \`month\` ("YYYY-MM"), \`top\` (the leading makes in rank order with \`rolling12\`, registrations in the 12 months ending that month) and \`leadGap\` (leader minus second). \`overtakes\` lists months where a make passed another, with the \`gap\` after passing.`,
    figures: `Every figure shown comes from data.json unchanged, thousands with commas (the helpers use en-SG). Make names may be title-cased (BYD, BMW and MG stay upper case; "MERCEDES BENZ" is "Mercedes-Benz").`,
    terms: "Use LTA's terms (registrations, make).",
    caption: `Caption: hook in the first line, credits LTA, under 600 characters including hashtags, at most 5 hashtags (without the #), ends by pointing to the link in bio for the full makes ranking. Quote only whole figures that appear in data.json: no percentages, no decimals, no sums or differences other than \`leadGap\` and overtake \`gap\`.`,
  };
}

export async function scenePrompt(brief: Brief) {
  const [typography, motion] = await Promise.all(
    houseModules.map(readHouseModule),
  );
  const topic = topicPrompt(brief);
  return `You are the motion designer and Remotion developer for MotorMetrics (motormetrics.app, Instagram @motormetricsapp), a Singapore car-market data site.

${topic.task}

## Data

${topic.data}

\`\`\`json
${JSON.stringify(brief)}
\`\`\`

## House modules

The scene sits beside these two files and must take every size, colour and move from them. Layout and story are yours; type sizes, colours and easing are not.

\`./typography.tsx\`:

\`\`\`tsx
${typography}
\`\`\`

\`./motion.tsx\`:

\`\`\`tsx
${motion}
\`\`\`

## Technical contract (must follow exactly)

- Reply with exactly two fenced code blocks: first a \`\`\`tsx block holding the whole of \`scene.tsx\`, then a \`\`\`json block: {"title": "...", "body": "...", "hashtags": ["..."]}.
- \`scene.tsx\` exports \`Scene\` (a React component with no props) and \`export const durationInFrames = <number>;\` as a plain number literal from ${minFrames} to ${maxFrames} (30 to 45 seconds at ${sceneFps} fps). The canvas is 1080×1920.
- Imports only from "react", "remotion", "./typography", "./motion" and "./data.json" (\`import data from "./data.json";\`). Never retype numbers; read them from data.
- All text goes through \`<Text level=...>\`; never set fontSize or fontFamily. Keep text inside \`reelSafe\`.
- Fill \`reelSafe\` from top to bottom on every frame, the last one included: spread the content over its whole height rather than stacking it at the top, so no band of more than a fifth of the safe area is left empty.
- Animate only with useCurrentFrame and the motion helpers or interpolate; no CSS animation or transition. No network, no images, no other files.
- The last frame is held for 6 seconds as the Story, so end on a finished, still layout that sums up the post.

## Brand and content rules

- Show the wordmark "MotorMetrics" and "motormetrics.app", and a visible "Source: LTA".
- ${topic.figures}
- ${topic.terms} British English, properly capitalised, no slang. Report what happened; no advice, no "best" or "should buy".
- ${topic.caption}`;
}

// One streamed call, so the Gateway never waits long for a first byte. No
// retries: a failed or timed-out request is billed in full.
export async function writeScene(messages: ModelMessage[]) {
  const result = streamText({
    model: gateway(sceneModel),
    messages,
    maxOutputTokens: 64000,
    reasoning: "medium",
    maxRetries: 0,
  });
  return { text: await result.text, usage: await result.usage };
}
