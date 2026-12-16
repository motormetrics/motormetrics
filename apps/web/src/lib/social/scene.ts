import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RaceFrame } from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import { gateway, type ModelMessage, streamText } from "ai";

export const sceneModel = "anthropic/claude-opus-5.5";
export const sceneModelName = "Opus 5.5";
export const sceneFps = 30;
// 30 to 45 seconds: long enough for a story, short enough to finish.
const minFrames = 30 * sceneFps;
const maxFrames = 45 * sceneFps;
const months = 24;

export interface SceneBrief {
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

// Every number a caption may quote: the figures, gaps and month parts.
function briefNumbers(brief: SceneBrief) {
  const numbers = new Set<number>();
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
// "top 10" are allowed, decimals and percentages are not.
export function checkCaption(reply: SceneReply, brief: SceneBrief) {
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
    if (token.includes(".") || token.endsWith("%"))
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

export async function scenePrompt(brief: SceneBrief) {
  const [typography, motion] = await Promise.all(
    houseModules.map(readHouseModule),
  );
  return `You are the motion designer and Remotion developer for MotorMetrics (motormetrics.app, Instagram @motormetricsapp), a Singapore car-market data site.

Make one Instagram Reel from data.json: a vertical video and its caption. You choose the angle and the story the data tells (who is rising, the leader's margin, the overtakes). Each scene should be readable on a phone in about two seconds.

## Data

data.json holds rolling 12-month new car registrations by make for the ${months} months to ${brief.latestMonth}. Each entry in \`months\` has \`month\` ("YYYY-MM"), \`top\` (the leading makes in rank order with \`rolling12\`, registrations in the 12 months ending that month) and \`leadGap\` (leader minus second). \`overtakes\` lists months where a make passed another, with the \`gap\` after passing.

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
- Every figure shown comes from data.json unchanged, thousands with commas (the helpers use en-SG). Make names may be title-cased (BYD, BMW and MG stay upper case; "MERCEDES BENZ" is "Mercedes-Benz").
- Use LTA's terms (registrations, make). British English, properly capitalised, no slang. Report what happened; no advice, no "best" or "should buy".
- Caption: hook in the first line, credits LTA, under 600 characters including hashtags, at most 5 hashtags (without the #), ends by pointing to the link in bio for the full makes ranking. Quote only whole figures that appear in data.json: no percentages, no decimals, no sums or differences other than \`leadGap\` and overtake \`gap\`.`;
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
