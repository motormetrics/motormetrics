import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sceneDependencies } from "./render";

const app = JSON.parse(
  readFileSync(join(__dirname, "../../../package.json"), "utf8"),
);
const workspace = readFileSync(
  join(__dirname, "../../../../../pnpm-workspace.yaml"),
  "utf8",
);

// The version the app uses: from package.json, through the catalog.
// Remotion packages ship in lockstep, so one the app does not list itself
// (the bundler) follows remotion.
function appVersion(name: string): string {
  const declared = app.dependencies[name] ?? app.devDependencies[name];
  if (!declared && name.startsWith("@remotion/")) return appVersion("remotion");
  if (declared !== "catalog:") return declared;
  return workspace.match(new RegExp(`^\\s+"?${name}"?: (.+)$`, "m"))?.[1] ?? "";
}

// The Sandbox bundles generated scenes with its own install, which has to
// match the versions the app renders the race with.
describe("sceneDependencies", () => {
  it("pins the app's versions", () => {
    for (const [name, version] of Object.entries(sceneDependencies))
      expect(appVersion(name), name).toBe(version);
  });
});
