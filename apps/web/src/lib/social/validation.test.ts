import type { DraftInput } from "@web/lib/social/types";
import {
  allowAction,
  draftSchema,
  requireComplete,
  SocialError,
} from "@web/lib/social/validation";
import { describe, expect, it } from "vitest";

const video: DraftInput = {
  title: "Monthly race",
  month: "2026-10",
  format: "video",
  captions: { instagram: { body: "Top makes" } },
  assets: [{ assetId: crypto.randomUUID(), role: "primary" }],
};

describe("social drafts", () => {
  it("should allow unfinished work but require all captions and media for review", () => {
    expect(() => requireComplete(draftSchema.parse(video))).not.toThrow();
    const missing = draftSchema.parse({ ...video, assets: [] });
    expect(() => requireComplete(missing)).toThrow(/Attach a video/);
    expect(() =>
      requireComplete({
        ...video,
        captions: { ...video.captions, x: { body: "  " } },
      }),
    ).toThrow(/each selected platform/);
  });
  it("should require two distinct carousel slides for review", () => {
    const slide = { assetId: crypto.randomUUID(), role: "slide" } as const;
    const carousel = draftSchema.parse({
      ...video,
      format: "carousel",
      assets: [slide],
    });
    expect(() => requireComplete(carousel)).toThrow(/two carousel/);
    expect(
      draftSchema.safeParse({ ...carousel, assets: [slide, slide] }).success,
    ).toBe(false);
    expect(() =>
      requireComplete({
        ...carousel,
        assets: [slide, { ...slide, assetId: crypto.randomUUID() }],
      }),
    ).not.toThrow();
  });
  it.each([
    { month: "2025-13" },
    { captions: {} },
    { captions: { unknown: { body: "caption" } } },
    { format: "text" },
    {
      assets: [
        ...video.assets,
        { role: "primary", assetId: crypto.randomUUID() },
      ],
    },
    { assets: [{ role: "slide", assetId: crypto.randomUUID() }] },
    {
      format: "image",
      assets: [{ role: "thumbnail", assetId: crypto.randomUUID() }],
    },
    { status: "approved" },
    { title: "   " },
  ])("should reject invalid or untrusted fields %o", (fields) => {
    expect(draftSchema.safeParse({ ...video, ...fields }).success).toBe(false);
  });
  it("should limit edits to active drafts and review decisions to submitted versions", () => {
    expect(() => allowAction("save", "draft", false)).not.toThrow();
    expect(() => allowAction("approve", "in_review", false)).not.toThrow();
    expect(() => allowAction("unarchive", "approved", true)).not.toThrow();
    for (const status of [
      "in_review",
      "changes_requested",
      "approved",
    ] as const)
      expect(() => allowAction("save", status, false)).toThrow(SocialError);
    expect(() => allowAction("approve", "draft", false)).toThrow(SocialError);
    expect(() => allowAction("approve", "in_review", true)).toThrow(
      SocialError,
    );
    expect(() => allowAction("discard", "draft", false)).not.toThrow();
    expect(() => allowAction("discard", "approved", false)).toThrow(
      /Only a draft can be discarded/,
    );
    expect(() => allowAction("retry_publish", "approved", false)).not.toThrow();
    expect(() => allowAction("retry_publish", "draft", false)).toThrow(
      /Only an approved version/,
    );
    expect(() => allowAction("retry_publish", "approved", true)).toThrow(
      /archive status/,
    );
    expect(() => allowAction("submit", "draft", true)).toThrow(SocialError);
    expect(() => allowAction("request_changes", "approved", false)).toThrow(
      SocialError,
    );
  });
});

describe("social links", () => {
  it("should store the path of a MotorMetrics page", () => {
    expect(draftSchema.parse({ ...video, link: "/coe" }).link).toBe("/coe");
    expect(
      draftSchema.parse({
        ...video,
        link: "https://motormetrics.app/cars/parf?x=1",
      }).link,
    ).toBe("/cars/parf?x=1");
    expect(
      draftSchema.parse({ ...video, link: "https://motormetrics.app" }).link,
    ).toBe("/");
    expect(draftSchema.parse({ ...video, link: null }).link).toBeNull();
  });
  it("should reject links to other sites", () => {
    for (const link of ["https://example.com/coe", "//example.com", "coe"])
      expect(draftSchema.safeParse({ ...video, link }).success).toBe(false);
  });
});
