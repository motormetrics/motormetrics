import { addBundleToSandbox, createSandbox } from "@remotion/vercel";
import { Sandbox } from "@vercel/sandbox";

// Built by `pnpm remotion:bundle` before `next build`; see package.json.
const bundleDir = ".remotion";
// One file per composition, in the order they were asked for.
const output = (index: number) => `/tmp/video-${index}.mp4`;
const marker = "/tmp/render-result.json";

// Our own render script on Remotion's public renderer API. `@remotion/vercel`
// only offers a detached render that uploads a public, unencrypted copy with a
// long-lived Blob token; this one leaves the file in the sandbox, so the
// workflow can encrypt it before it reaches Blob. When the render ends, the
// script posts the result to the workflow's webhook, so the workflow waits
// without holding a function open or polling. The marker stays in the
// sandbox for the workflow to read. `remotion-bundle` is where
// addBundleToSandbox() writes the bundle.
const script = `
import { readFile, writeFile } from "node:fs/promises";
import { renderMedia, selectComposition } from "@remotion/renderer";
const ids = process.argv.slice(2);
const inputProps = JSON.parse(await readFile("props.json", "utf8"));
const serveUrl = "/vercel/sandbox/remotion-bundle";
let result;
try {
  for (const [index, id] of ids.entries()) {
    const composition = await selectComposition({ serveUrl, id, inputProps });
    await renderMedia({
      composition,
      serveUrl,
      inputProps,
      codec: "h264",
      outputLocation: \`/tmp/video-\${index}.mp4\`,
    });
  }
  result = { ok: true };
} catch (error) {
  result = { ok: false, message: String(error) };
  process.exitCode = 1;
}
const body = JSON.stringify(result);
await writeFile(${JSON.stringify(marker)}, body);
const callbackUrl = (await readFile("callback-url", "utf8")).trim();
await fetch(callbackUrl, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body,
});
`;

// `callbackUrl` receives a POST when the render ends, whether it worked or
// not; renderResult() then reads the outcome from the sandbox.
export async function startRender(
  compositionIds: string[],
  inputProps: Record<string, unknown>,
  callbackUrl: string,
) {
  const sandbox = await createSandbox();
  // Creation allows five minutes; a 90-second video at 60 fps needs longer.
  await sandbox.extendTimeout(30 * 60 * 1000);
  // addBundleToSandbox() (4.0.549) creates every folder inside the bundle but
  // not the bundle folder itself, so the first mkdir fails without this.
  await sandbox.mkDir("remotion-bundle");
  await addBundleToSandbox({ sandbox, bundleDir });
  await sandbox.writeFiles([
    { path: "props.json", content: Buffer.from(JSON.stringify(inputProps)) },
    { path: "render-motormetrics.mjs", content: Buffer.from(script) },
    { path: "callback-url", content: Buffer.from(callbackUrl) },
  ]);
  await sandbox.runCommand({
    cmd: "node",
    args: ["render-motormetrics.mjs", ...compositionIds],
    detached: true,
  });
  return sandbox.name;
}

// Null while the render is still running; otherwise one video for each
// composition passed to startRender.
export async function renderResult(name: string, count: number) {
  const sandbox = await Sandbox.get({ name });
  const result = await sandbox.readFileToBuffer({ path: marker });
  if (!result) return null;
  const { ok, message } = JSON.parse(result.toString("utf8"));
  if (!ok) {
    await sandbox.stop();
    throw new Error(`Render failed: ${message}`);
  }
  const videos: Buffer[] = [];
  for (let index = 0; index < count; index++) {
    const video = await sandbox.readFileToBuffer({ path: output(index) });
    if (!video) throw new Error("The render left no video.");
    videos.push(video);
  }
  return videos;
}

// Stop only once the video is saved, so a retried save can read it again.
export async function stopRender(name: string) {
  const sandbox = await Sandbox.get({ name });
  await sandbox.stop();
}
