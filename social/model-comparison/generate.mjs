// One-off model comparison: each model writes a Remotion post from the same
// brief; it gets up to two repair rounds with the render error.
import { execFile } from "node:child_process";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { streamText } from "ai";

const run = promisify(execFile);
const root = "/private/tmp/claude-501/s/739808238939/scratchpad/compare";
const remotion = join(root, "node_modules/.bin/remotion");
const data = await readFile(join(root, "data.json"), "utf8");
const brief = (await readFile(join(root, "brief.md"), "utf8")).replace("{{DATA}}", data);

const models = process.argv.slice(2);

// Renders are CPU-heavy, so one at a time across models.
let queue = Promise.resolve();
const serial = (task) => {
  const next = queue.then(task, task);
  queue = next.catch(() => {});
  return next;
};

function blocks(text) {
  const tsx = text.match(/```(?:tsx|typescript|ts)\n([\s\S]*?)```/);
  const json = text.match(/```json\n([\s\S]*?)```/);
  if (!tsx) throw new Error("No ```tsx block in the reply.");
  if (!json) throw new Error("No ```json block in the reply.");
  return { code: tsx[1], meta: JSON.parse(json[1]) };
}

async function render(dir) {
  const opts = { cwd: dir, maxBuffer: 64 * 1024 * 1024, timeout: 15 * 60 * 1000 };
  const pub = ["--public-dir", join(root, "public")];
  await run(remotion, ["still", "index.ts", "Infographic", "infographic.png", ...pub], opts);
  await run(remotion, ["render", "index.ts", "Video", "video.mp4", "--codec", "h264", ...pub], opts);
}

async function one(model) {
  const slug = model.replace(/[^a-z0-9.-]+/gi, "_");
  const dir = join(root, "out", slug);
  await mkdir(dir, { recursive: true });
  for (const file of ["index.ts", "root.tsx", "data.json"]) await cp(join(root, file), join(dir, file));
  const messages = [{ role: "user", content: brief }];
  const usage = [];
  for (let attempt = 1; attempt <= 3; attempt++) {
    const started = Date.now();
    const stream = streamText({ model, messages, maxOutputTokens: 64000, reasoning: "high" });
    const result = { text: await stream.text, usage: await stream.usage };
    usage.push({ attempt, seconds: Math.round((Date.now() - started) / 1000), ...result.usage });
    await writeFile(join(dir, `reply-${attempt}.md`), result.text);
    messages.push({ role: "assistant", content: result.text });
    let error;
    try {
      const { code, meta } = blocks(result.text);
      await writeFile(join(dir, "model.tsx"), code);
      await writeFile(join(dir, "meta.json"), JSON.stringify(meta, null, 2));
      await serial(() => render(dir));
      await writeFile(join(dir, "usage.json"), JSON.stringify({ model, ok: true, attempts: attempt, usage }, null, 2));
      console.log(`${model}: rendered on attempt ${attempt}`);
      return;
    } catch (caught) {
      error = String(caught.stderr || caught.message || caught).slice(-4000);
    }
    console.log(`${model}: attempt ${attempt} failed`);
    messages.push({
      role: "user",
      content: `That did not work. The error was:\n\n${error}\n\nFix it and reply again with both full code blocks.`,
    });
  }
  await writeFile(join(dir, "usage.json"), JSON.stringify({ model, ok: false, usage }, null, 2));
  console.log(`${model}: gave up after 3 attempts`);
}

await Promise.allSettled(models.map((model) => one(model).catch((error) => {
  console.log(`${model}: crashed: ${error.message}`);
})));
