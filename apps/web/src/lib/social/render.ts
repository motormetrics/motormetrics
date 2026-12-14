import { addBundleToSandbox, createSandbox } from "@remotion/vercel";
import { Sandbox } from "@vercel/sandbox";

// Built by `pnpm remotion:bundle` before `next build`; see package.json.
const bundleDir = ".remotion";
const output = "/tmp/video.mp4";
const marker = "/tmp/render-result.json";

// Our own render script on Remotion's public renderer API. `@remotion/vercel`
// only offers a detached render that uploads a public, unencrypted copy with a
// long-lived Blob token; this one leaves the file in the sandbox, so the
// workflow can encrypt it before it reaches Blob. The result marker lets each
// poll return at once instead of holding a function open for the render.
// `remotion-bundle` is where addBundleToSandbox() writes the bundle.
const script = `
import { readFile, writeFile } from "node:fs/promises";
import { renderMedia, selectComposition } from "@remotion/renderer";
const [id] = process.argv.slice(2);
const inputProps = JSON.parse(await readFile("props.json", "utf8"));
const serveUrl = "/vercel/sandbox/remotion-bundle";
try {
  const composition = await selectComposition({ serveUrl, id, inputProps });
  await renderMedia({
    composition,
    serveUrl,
    inputProps,
    codec: "h264",
    outputLocation: ${JSON.stringify(output)},
  });
  await writeFile(${JSON.stringify(marker)}, JSON.stringify({ ok: true }));
} catch (error) {
  await writeFile(${JSON.stringify(marker)}, JSON.stringify({ ok: false, message: String(error) }));
  process.exitCode = 1;
}
`;

export async function startRender(
  compositionId: string,
  inputProps: Record<string, unknown>,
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
  ]);
  await sandbox.runCommand({
    cmd: "node",
    args: ["render-motormetrics.mjs", compositionId],
    detached: true,
  });
  return sandbox.sandboxId;
}

// Null while the render is still running.
export async function renderResult(sandboxId: string) {
  const sandbox = await Sandbox.get({ sandboxId });
  const result = await sandbox.readFileToBuffer({ path: marker });
  if (!result) return null;
  const { ok, message } = JSON.parse(result.toString("utf8"));
  if (!ok) {
    await sandbox.stop();
    throw new Error(`Render failed: ${message}`);
  }
  const video = await sandbox.readFileToBuffer({ path: output });
  if (!video) throw new Error("The render left no video.");
  return video;
}

// Stop only once the video is saved, so a retried save can read it again.
export async function stopRender(sandboxId: string) {
  const sandbox = await Sandbox.get({ sandboxId });
  await sandbox.stop();
}
