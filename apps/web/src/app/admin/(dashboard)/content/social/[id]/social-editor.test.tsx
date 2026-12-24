import { SocialEditor } from "@web/app/admin/(dashboard)/content/social/[id]/social-editor";
import {
  changePost,
  deletePost,
  publishInstagram,
  saveDraft,
  unpublishInstagram,
} from "@web/app/admin/actions/social";
import type { SocialDetail, SocialRevision } from "@web/lib/social/types";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@web/app/admin/actions/social", () => ({
  saveDraft: vi.fn(),
  changePost: vi.fn(),
  deletePost: vi.fn(),
  publishInstagram: vi.fn(),
  unpublishInstagram: vi.fn(),
}));
afterEach(() => {
  vi.restoreAllMocks();
});
const revision: SocialRevision = {
  id: "second",
  title: "Registration race",
  format: "text",
  captions: { instagram: { body: "Top 10" }, x: { body: "Top makes" } },
  link: null,
  assets: [],
  version: 2,
  status: "in_review",
  createdAt: "2026-11-01T08:00:00Z",
  updatedAt: "2026-11-01T08:00:00Z",
  sourceData: {
    month: "2026-10",
    leaders: [
      { make: "BYD", count: 13908 },
      { make: "Toyota", count: 6787 },
    ],
  },
};
const post: SocialDetail = {
  id: "post",
  currentRevisionId: revision.id,
  lockVersion: 4,
  month: "2026-10",
  updatedAt: revision.updatedAt,
  archivedAt: null,
  revisions: [
    revision,
    {
      ...revision,
      id: "first",
      version: 1,
      title: "Previous race",
      status: "changes_requested",
    },
  ],
  events: [],
};

it("should autosave platform edits before submitting with the new lock version", async () => {
  vi.mocked(saveDraft).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 5,
  });
  vi.mocked(changePost).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 6,
  });
  const screen = await render(
    <SocialEditor
      post={{ ...post, revisions: [{ ...revision, status: "draft" }] }}
    />,
  );
  await screen
    .getByRole("textbox", { name: "Instagram caption" })
    .fill("New caption");
  const submit = screen.getByRole("button", { name: "Submit for review" });
  await expect.element(submit).toBeDisabled();
  await expect.element(submit).toBeEnabled();
  expect(saveDraft).toHaveBeenCalledWith(
    "post",
    4,
    expect.objectContaining({
      captions: {
        instagram: { body: "New caption" },
        x: { body: "Top makes" },
      },
    }),
  );
  await submit.click();
  expect(changePost).toHaveBeenCalledWith(
    "post",
    5,
    "submit",
    expect.objectContaining({ revisionId: "second" }),
  );
});

it("should save the page link and show a tracked link for each platform", async () => {
  vi.mocked(saveDraft).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 5,
  });
  const screen = await render(
    <SocialEditor
      post={{ ...post, revisions: [{ ...revision, status: "draft" }] }}
    />,
  );
  await screen.getByRole("textbox", { name: "Page link" }).fill(" /coe ");
  await expect
    .element(screen.getByRole("textbox", { name: "Instagram link" }))
    .toHaveValue(
      "https://motormetrics.app/coe?utm_source=instagram&utm_medium=social&utm_campaign=registration-race",
    );
  await expect
    .element(screen.getByText(/link sticker on a Story/))
    .toBeVisible();
  await expect
    .poll(() => vi.mocked(saveDraft).mock.lastCall?.[2].link)
    .toBe("/coe");
});

it("should display frozen figures, prevent edits and require feedback for changes", async () => {
  vi.mocked(changePost).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 5,
  });
  const screen = await render(<SocialEditor post={post} />);
  await expect.element(screen.getByText("7,121")).toBeVisible();
  await expect
    .element(screen.getByRole("textbox", { name: "Instagram caption" }))
    .toHaveAttribute("readonly");
  await screen.getByRole("button", { name: "Request changes" }).click();
  const send = screen.getByRole("button", { name: "Send feedback" });
  await expect.element(send).toBeDisabled();
  await screen
    .getByRole("textbox", { name: "What should change?" })
    .fill("Check the gap.");
  await send.click();
  expect(changePost).toHaveBeenCalledWith("post", 4, "request_changes", {
    revisionId: "second",
    comment: "Check the gap.",
  });
});

it("should restore historical content as another draft without approving an old version", async () => {
  vi.mocked(changePost).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 5,
  });
  const screen = await render(<SocialEditor post={post} />);
  await screen.getByRole("button", { name: "Version history" }).click();
  await page.getByRole("button", { name: "View version 1" }).click();
  await expect
    .element(screen.getByRole("heading", { name: "Previous race" }))
    .toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: /Approve version/ }))
    .not.toBeInTheDocument();
  await screen.getByRole("button", { name: "Restore as new draft" }).click();
  expect(changePost).toHaveBeenCalledWith(
    "post",
    4,
    "restore",
    expect.objectContaining({ revisionId: "first" }),
  );
});

it("should keep unsaved content on screen after a conflict and block submission", async () => {
  vi.mocked(saveDraft).mockResolvedValue({
    success: false,
    error: "This post changed.",
  });
  const screen = await render(
    <SocialEditor
      post={{ ...post, revisions: [{ ...revision, status: "draft" }] }}
    />,
  );
  const caption = screen.getByRole("textbox", { name: "Instagram caption" });
  await caption.fill("Keep this edit");
  await screen.getByRole("button", { name: "Save now" }).click();
  await expect
    .element(screen.getByRole("alert"))
    .toHaveTextContent("This post changed.");
  await expect.element(caption).toHaveValue("Keep this edit");
  await expect
    .element(screen.getByRole("button", { name: "Submit for review" }))
    .toBeDisabled();
});

it("should publish an approved video to Instagram once", async () => {
  vi.mocked(publishInstagram).mockResolvedValue({
    success: true,
    permalink: null,
  });
  const approved = {
    ...revision,
    format: "video" as const,
    status: "approved" as const,
  };
  const screen = await render(
    <SocialEditor post={{ ...post, revisions: [approved] }} />,
  );
  await screen.getByRole("button", { name: "Publish to Instagram" }).click();
  expect(publishInstagram).toHaveBeenCalledWith("post", "second");
  screen.rerender(
    <SocialEditor
      post={{
        ...post,
        revisions: [approved],
        events: [
          {
            id: "event",
            revisionId: "second",
            type: "published.instagram",
            actor: "Ru",
            comment: null,
            createdAt: approved.updatedAt,
          },
        ],
      }}
    />,
  );
  await expect.element(screen.getByText("On Instagram")).toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "Publish to Instagram" }))
    .not.toBeInTheDocument();
});

it("should not offer Instagram publishing for text posts", async () => {
  const screen = await render(
    <SocialEditor
      post={{ ...post, revisions: [{ ...revision, status: "approved" }] }}
    />,
  );
  await expect
    .element(screen.getByRole("button", { name: "Create new revision" }))
    .toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "Publish to Instagram" }))
    .not.toBeInTheDocument();
});

const event = (type: string, comment: string | null = null) => ({
  id: type,
  revisionId: "second",
  type,
  actor: "Ru",
  comment,
  createdAt: revision.updatedAt,
});
const approvedVideo = {
  ...revision,
  format: "video" as const,
  status: "approved" as const,
};

it("should delete a post that is not archived after confirmation", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.mocked(deletePost).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 4,
  });
  const screen = await render(<SocialEditor post={post} />);
  await screen.getByRole("button", { name: "Delete post" }).click();
  expect(deletePost).toHaveBeenCalledWith("post", 4);
});

it("should discard a later draft but not the only version", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.mocked(changePost).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 5,
  });
  const draft = { ...revision, status: "draft" as const };
  const screen = await render(
    <SocialEditor post={{ ...post, revisions: [draft] }} />,
  );
  await screen.getByRole("button", { name: "Discard draft" }).click();
  expect(changePost).toHaveBeenCalledWith(
    "post",
    4,
    "discard",
    expect.objectContaining({ revisionId: "second" }),
  );
  screen.rerender(
    <SocialEditor post={{ ...post, revisions: [{ ...draft, version: 1 }] }} />,
  );
  await expect
    .element(screen.getByRole("button", { name: "Discard draft" }))
    .not.toBeInTheDocument();
});

it("should put a failed scheduled publish back in the queue", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.mocked(changePost).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 5,
  });
  const screen = await render(
    <SocialEditor
      post={{
        ...post,
        revisions: [approvedVideo],
        events: [event("publish.failed", "Meta timed out")],
      }}
    />,
  );
  await expect.element(screen.getByText(/Meta timed out/)).toBeVisible();
  await screen.getByRole("button", { name: "Retry at 8pm" }).click();
  expect(changePost).toHaveBeenCalledWith(
    "post",
    4,
    "retry_publish",
    expect.objectContaining({ revisionId: "second" }),
  );
});

it("should remove a published version from Instagram and not offer it again", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.mocked(unpublishInstagram).mockResolvedValue({
    success: true,
    storyKept: false,
  });
  const published = {
    ...post,
    revisions: [approvedVideo],
    events: [event("published.instagram")],
  };
  const screen = await render(<SocialEditor post={published} />);
  await screen.getByRole("button", { name: "Remove from Instagram" }).click();
  expect(unpublishInstagram).toHaveBeenCalledWith("post", "second");
  screen.rerender(
    <SocialEditor
      post={{
        ...published,
        events: [event("unpublished.instagram"), ...published.events],
      }}
    />,
  );
  await expect
    .element(screen.getByText("Removed", { exact: true }))
    .toBeVisible();
  for (const name of ["Remove from Instagram", "Publish to Instagram"])
    await expect
      .element(screen.getByRole("button", { name }))
      .not.toBeInTheDocument();
});

it("should say before approval that a video goes to Instagram", async () => {
  const screen = await render(
    <SocialEditor
      post={{ ...post, revisions: [{ ...revision, format: "video" }] }}
    />,
  );
  await expect
    .element(
      screen.getByText(
        "Once approved, it is published to Instagram from the 8pm queue.",
      ),
    )
    .toBeVisible();
  screen.rerender(<SocialEditor post={post} />);
  await expect
    .element(screen.getByText("Once approved, it has to be posted by hand."))
    .toBeVisible();
  screen.rerender(
    <SocialEditor post={{ ...post, revisions: [approvedVideo] }} />,
  );
  await expect.element(screen.getByText("Queued for 8pm")).toBeVisible();
});

it("should hold a new version while an older one is on Instagram", async () => {
  const older = { ...approvedVideo, id: "first", version: 1 };
  const screen = await render(
    <SocialEditor
      post={{
        ...post,
        revisions: [approvedVideo, older],
        events: [{ ...event("published.instagram"), revisionId: "first" }],
      }}
    />,
  );
  await expect.element(screen.getByText("Older version live")).toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "Publish to Instagram" }))
    .not.toBeInTheDocument();
  await screen.getByRole("button", { name: "View version 1" }).click();
  await expect
    .element(screen.getByRole("button", { name: "Remove from Instagram" }))
    .toBeVisible();
});

it("should tell a Story failure from a Reel failure", async () => {
  const failed = event("publish.failed", "Meta timed out");
  const published = event("published.instagram");
  const live = { ...post, revisions: [approvedVideo] };
  const screen = await render(
    <SocialEditor
      post={{ ...live, events: [{ ...failed, stage: "story" }, published] }}
    />,
  );
  await expect
    .element(screen.getByText(/The Reel is live, but its Story failed/))
    .toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "Retry at 8pm" }))
    .not.toBeInTheDocument();
  // Published by hand after the 8pm run failed.
  screen.rerender(
    <SocialEditor
      post={{ ...live, events: [published, { ...failed, stage: "reel" }] }}
    />,
  );
  await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
});

it("should use the lock publishing moved on", async () => {
  vi.mocked(changePost).mockResolvedValue({
    success: true,
    id: post.id,
    lockVersion: 6,
  });
  const live = {
    ...post,
    revisions: [approvedVideo],
    events: [event("published.instagram")],
  };
  const screen = await render(<SocialEditor post={live} />);
  screen.rerender(<SocialEditor post={{ ...live, lockVersion: 5 }} />);
  await screen.getByRole("button", { name: "Create new revision" }).click();
  expect(changePost).toHaveBeenCalledWith(
    "post",
    5,
    "revise",
    expect.objectContaining({ revisionId: "second" }),
  );
});

it("should show the saved version, not an old draft, when asked to approve", async () => {
  const mine = { ...revision, status: "draft" as const };
  const theirs = {
    ...revision,
    captions: { instagram: { body: "Changed elsewhere" } },
  };
  const screen = await render(
    <SocialEditor post={{ ...post, revisions: [mine] }} />,
  );
  screen.rerender(
    <SocialEditor post={{ ...post, lockVersion: 6, revisions: [theirs] }} />,
  );
  await expect
    .element(screen.getByRole("textbox", { name: "Instagram caption" }))
    .toHaveValue("Changed elsewhere");
});
