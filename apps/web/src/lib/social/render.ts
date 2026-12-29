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
// Writes the outcome where renderResult() reads it, then posts it to the
// workflow's webhook.
const report = `
const body = JSON.stringify(result);
await writeFile(${JSON.stringify(marker)}, body);
const callbackUrl = (await readFile("callback-url", "utf8")).trim();
const bypass = (await readFile("callback-bypass", "utf8")).trim();
// The webhook URL is the deployment's own, which Deployment Protection
// covers; without the bypass header the POST lands on the login page.
const response = await fetch(callbackUrl, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    ...(bypass && { "x-vercel-protection-bypass": bypass }),
  },
  body,
  redirect: "manual",
});
if (!response.ok) {
  console.error(\`Callback failed: \${response.status}\`);
  process.exitCode = 1;
}
`;

// Written beside callback-url so the render script can reach a protected
// deployment.
const callbackBypass = () => ({
  path: "callback-bypass",
  content: Buffer.from(process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? ""),
});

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
${report}`;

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
    callbackBypass(),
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
    await sandbox.delete({ deleteOrphanSnapshots: true });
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

// Only once the video is saved, so a retried save can read it again. Deletes
// rather than stops: a stopped sandbox leaves a snapshot of its whole disk,
// about 1 GB, billed for 30 days.
export async function stopRender(name: string) {
  const sandbox = await Sandbox.get({ name });
  await sandbox.delete({ deleteOrphanSnapshots: true });
}

// A generated scene is bundled inside the Sandbox, so its project needs the
// bundler too. Pinned to the versions in package.json; render.test.ts checks.
// No @remotion/renderer: render.mjs resolves the one createSandbox() installs
// in /vercel/sandbox, with its patched compositor.
export const sceneDependencies = {
  "@remotion/bundler": "4.0.549",
  "@remotion/fonts": "4.0.549",
  react: "19.3.0",
  "react-dom": "19.3.0",
  remotion: "4.0.549",
};
const sceneDir = "generated";
export const fontWeights = ["Medium", "SemiBold", "Bold", "ExtraBold"];

// Reel plays the scene; Story holds its last frame for 6 seconds. Story is
// as long as the Reel because <Freeze> renders nothing when the frozen frame
// lies past its composition's end; sceneScript renders only its first 6 s.
// Both carry one of the brand tracks (assets/music, 95 to 100 s, so it
// outlasts the 45 s cap), faded out over the last second of what is
// rendered. The Story's
// track sits outside <Freeze>, which would hold it on one frame.
const sceneEntry = (
  fps: number,
) => `import { Audio, Composition, Freeze, interpolate, registerRoot, staticFile } from "remotion";
import { durationInFrames, Scene } from "./scene";

function Music({ end }: { end: number }) {
  return (
    <Audio
      src={staticFile("music.mp3")}
      volume={(frame) =>
        interpolate(frame, [end - ${fps}, end], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      }
    />
  );
}

function Reel() {
  return (
    <>
      <Scene />
      <Music end={durationInFrames} />
    </>
  );
}

function Story() {
  return (
    <>
      <Freeze frame={durationInFrames - 1}>
        <Scene />
      </Freeze>
      <Music end={${6 * fps}} />
    </>
  );
}

registerRoot(() => (
  <>
    <Composition id="Reel" component={Reel} width={1080} height={1920} fps={${fps}} durationInFrames={durationInFrames} />
    <Composition id="Story" component={Story} width={1080} height={1920} fps={${fps}} durationInFrames={durationInFrames} />
  </>
));
`;

const sceneScript = `
import { readFile, writeFile } from "node:fs/promises";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
let result;
try {
  const serveUrl = await bundle({ entryPoint: "./src/remotion/entry.tsx" });
  for (const [index, id] of ["Reel", "Story"].entries()) {
    const composition = await selectComposition({ serveUrl, id });
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      outputLocation: \`/tmp/video-\${index}.mp4\`,
      ...(id === "Story" && { frameRange: [0, composition.fps * 6 - 1] }),
    });
    // The Story holds the closing frame, which makes the cover.
    if (id === "Story")
      await renderStill({
        composition,
        serveUrl,
        output: ${JSON.stringify("/tmp/cover.jpg")},
        imageFormat: "jpeg",
      });
  }
  result = { ok: true };
} catch (error) {
  result = { ok: false, message: String(error?.stack ?? error).slice(0, 4000) };
  process.exitCode = 1;
}
${report}`;

// Bundles and renders a generated scene beside the house modules. Installs
// first and waits for it, so a failed install throws here instead of leaving
// the workflow waiting on a webhook that never comes.
// Remotion looks for Chrome in node_modules/.remotion under the working
// directory, so the link reuses the copy createSandbox() already downloaded
// instead of fetching 100 MB again.
export async function startSceneRender(
  files: { scene: string; data: unknown; modules: Record<string, string> },
  fonts: Record<string, Buffer>,
  music: Buffer,
  fps: number,
  callbackUrl: string,
) {
  const sandbox = await createSandbox();
  await sandbox.extendTimeout(30 * 60 * 1000);
  const text = (path: string, content: string) => ({
    path: `${sceneDir}/${path}`,
    content: Buffer.from(content),
  });
  await sandbox.writeFiles([
    text(
      "package.json",
      JSON.stringify({ type: "module", dependencies: sceneDependencies }),
    ),
    text("src/remotion/scene.tsx", files.scene),
    text("src/remotion/data.json", JSON.stringify(files.data)),
    text("src/remotion/entry.tsx", sceneEntry(fps)),
    ...Object.entries(files.modules).map(([name, content]) =>
      text(`src/remotion/${name}`, content),
    ),
    ...fontWeights.map((weight) => ({
      path: `${sceneDir}/assets/fonts/Geist-${weight}.ttf`,
      content: fonts[weight],
    })),
    // bundle() copies public/ into the bundle, where staticFile() finds it.
    { path: `${sceneDir}/public/music.mp3`, content: music },
    text("render.mjs", sceneScript),
    text("callback-url", callbackUrl),
    { ...callbackBypass(), path: `${sceneDir}/callback-bypass` },
  ]);
  const install = await sandbox.runCommand({
    cmd: "bash",
    args: [
      "-lc",
      `mkdir -p /tmp/bin && corepack enable --install-directory /tmp/bin pnpm && cd ${sceneDir} && /tmp/bin/pnpm install --reporter=silent --allow-build=esbuild && ln -s ../../node_modules/.remotion node_modules/.remotion`,
    ],
    env: { COREPACK_ENABLE_DOWNLOAD_PROMPT: "0" },
  });
  if (install.exitCode !== 0) {
    const error = await install.stderr();
    await sandbox.delete({ deleteOrphanSnapshots: true });
    throw new Error(`Installing the scene's packages failed: ${error}`);
  }
  await sandbox.runCommand({
    cmd: "node",
    args: ["render.mjs"],
    cwd: `/vercel/sandbox/${sceneDir}`,
    detached: true,
  });
  return sandbox.name;
}

// The outcome of a scene render without throwing: a failed bundle or render
// goes back to the model to repair, not to the step's retries.
export async function sceneRenderResult(name: string) {
  const sandbox = await Sandbox.get({ name });
  const result = await sandbox.readFileToBuffer({ path: marker });
  if (!result) throw new Error("The render reported back before finishing.");
  const { ok, message } = JSON.parse(result.toString("utf8"));
  if (!ok) {
    await sandbox.delete({ deleteOrphanSnapshots: true });
    return { error: String(message) };
  }
  const videos = await renderResult(name, 2);
  if (!videos) throw new Error("The render left no video.");
  const cover = await sandbox.readFileToBuffer({ path: "/tmp/cover.jpg" });
  if (!cover) throw new Error("The render left no cover.");
  return { videos, cover };
}
