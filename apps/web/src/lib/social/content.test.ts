import { changeSocialPost, saveSocialDraft } from "@web/lib/social/content";
import { queueSelect, resetDbMocks } from "@web/queries/test-utils";
import { beforeEach, expect, it } from "vitest";

const head = {
  id: "post",
  currentRevisionId: "current",
  lockVersion: 4,
  month: "2026-10",
  format: "text",
  status: "draft",
  archivedAt: null,
  version: 2,
};

beforeEach(() => resetDbMocks());

it("should reject stale submissions and decisions on another revision", async () => {
  queueSelect([head], [{ ...head, status: "in_review" }]);
  await expect(
    changeSocialPost("editor", head.id, 3, "submit"),
  ).rejects.toThrow(/post changed/);
  await expect(
    changeSocialPost("editor", head.id, 4, "approve", { revisionId: "older" }),
  ).rejects.toThrow(/post changed/);
});

it("should keep the linked reporting month and format fixed", async () => {
  queueSelect([head], [head]);
  const input = {
    title: "Registrations",
    assets: [],
    captions: { instagram: { body: "Top makes" } },
  };
  await expect(
    saveSocialDraft("editor", head.id, 4, {
      ...input,
      format: "text",
      month: "2025-01",
    }),
  ).rejects.toThrow(/reporting month/);
  await expect(
    saveSocialDraft("editor", head.id, 4, {
      ...input,
      format: "video",
      month: head.month,
    }),
  ).rejects.toThrow(/format/);
});
