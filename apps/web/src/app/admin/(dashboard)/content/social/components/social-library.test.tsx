import { SocialLibrary } from "@web/app/admin/(dashboard)/content/social/components/social-library";
import {
  cleanUpMedia,
  createDraft,
  deletePost,
  disconnectInstagram,
} from "@web/app/admin/actions/social";
import type { SocialRow } from "@web/lib/social/types";
import { expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
}));
vi.mock("@web/app/admin/actions/social", () => ({
  createDraft: vi.fn(),
  changePost: vi.fn(),
  deletePost: vi.fn(),
  cleanUpMedia: vi.fn(),
  disconnectInstagram: vi.fn(),
}));
const row: SocialRow = {
  id: "post",
  lockVersion: 1,
  month: "2026-10",
  title: "October registrations",
  updatedAt: "2026-11-01T08:00:00Z",
  archivedAt: null,
  format: "video",
  platforms: ["instagram", "youtube"],
  version: 1,
  status: "in_review",
  delivery: null,
  thumbnail: null,
  mediaCount: 1,
};

it("should show archived posts only in the archive", async () => {
  const screen = await render(
    <SocialLibrary
      posts={[
        row,
        { ...row, id: "old", title: "Old post", archivedAt: row.updatedAt },
      ]}
      instagram={null}
    />,
  );
  await expect
    .element(
      screen.getByRole("link", { name: /October registrations/ }).first(),
    )
    .toBeVisible();
  await expect
    .element(screen.getByRole("link", { name: /Old post/ }))
    .not.toBeInTheDocument();
  await screen.getByRole("tab", { name: /Archived/ }).click();
  await expect
    .element(screen.getByRole("link", { name: /Old post/ }).first())
    .toBeVisible();
  await expect
    .element(screen.getByRole("link", { name: /October registrations/ }))
    .not.toBeInTheDocument();
});

it("should open the new draft drawer and create a private post for the chosen platforms", async () => {
  vi.mocked(createDraft).mockResolvedValue({
    success: true,
    id: "created",
    lockVersion: 1,
  });
  const screen = await render(<SocialLibrary posts={[]} instagram={null} />);
  await screen.getByRole("button", { name: "New draft" }).click();
  const submit = page.getByRole("button", { name: "Create draft" });
  await expect.element(submit).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Post title" })
    .fill("Registration race");
  await page
    .getByRole("textbox", { name: "Starting caption" })
    .fill("Top 10 makes");
  const youtube = page.getByRole("checkbox", { name: "YouTube" });
  youtube.element().focus();
  await userEvent.keyboard(" ");
  await expect.element(youtube).toBeChecked();
  await submit.click();
  expect(createDraft).toHaveBeenCalledWith({
    title: "Registration race",
    format: "video",
    month: null,
    assets: [],
    captions: {
      instagram: { body: "Top 10 makes" },
      youtube: { body: "Top 10 makes" },
    },
  });
  expect(push).toHaveBeenCalledWith("/admin/content/social/created");
});

it("should offer Instagram connection until an account is connected", async () => {
  const screen = await render(<SocialLibrary posts={[]} instagram={null} />);
  await expect
    .element(screen.getByRole("link", { name: "Connect Instagram" }))
    .toHaveAttribute("href", "/api/admin/social/instagram/connect");
  screen.rerender(<SocialLibrary posts={[]} instagram="motormetricsapp" />);
  await expect.element(screen.getByText("@motormetricsapp")).toBeVisible();
  await expect
    .element(screen.getByRole("link", { name: "Connect Instagram" }))
    .not.toBeInTheDocument();
});

it("should delete a post that is not archived from its menu", async () => {
  vi.spyOn(window, "confirm").mockReturnValueOnce(true);
  vi.mocked(deletePost).mockResolvedValue({
    success: true,
    id: row.id,
    lockVersion: 1,
  });
  const screen = await render(<SocialLibrary posts={[row]} instagram={null} />);
  await screen
    .getByRole("button", { name: "Actions for October registrations" })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect.poll(() => deletePost).toHaveBeenCalledWith("post", 1);
});

it("should show what a media clean-up deletes before deleting it", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(true);
  vi.mocked(cleanUpMedia)
    .mockResolvedValueOnce({ success: true, count: 3, sizeBytes: 4_500_000 })
    .mockResolvedValueOnce({ success: true, count: 3, sizeBytes: 4_500_000 });
  const screen = await render(<SocialLibrary posts={[]} instagram="mm" />);
  await screen
    .getByRole("button", { name: "More social media actions" })
    .click();
  await page.getByRole("menuitem", { name: "Clean up unused media" }).click();
  await expect.poll(() => cleanUpMedia).toHaveBeenCalledWith(true);
  expect(cleanUpMedia).toHaveBeenNthCalledWith(1, false);
  expect(confirm).toHaveBeenCalledWith(
    expect.stringContaining("3 unused media files (4.5 MB)"),
  );
});

it("should disconnect Instagram only after confirmation", async () => {
  vi.spyOn(window, "confirm").mockReturnValueOnce(false);
  const screen = await render(<SocialLibrary posts={[]} instagram="mm" />);
  await screen
    .getByRole("button", { name: "More social media actions" })
    .click();
  await page.getByRole("menuitem", { name: "Disconnect Instagram" }).click();
  expect(disconnectInstagram).not.toHaveBeenCalled();
});

it("should tell queued, live and failed posts apart", async () => {
  const approved = { ...row, status: "approved" as const };
  const posts: SocialRow[] = [
    { ...approved, id: "a", delivery: "queued" },
    { ...approved, id: "b", delivery: "live" },
    { ...approved, id: "c", delivery: "failed" },
  ];
  const screen = await render(<SocialLibrary posts={posts} instagram={null} />);
  for (const label of ["Queued for 8pm", "On Instagram", "Publish failed"])
    await expect.element(screen.getByText(label).first()).toBeVisible();
  await expect
    .element(screen.getByText(/1 approved post is waiting/))
    .toBeVisible();
  screen.rerender(<SocialLibrary posts={posts} instagram="mm" />);
  await expect
    .element(screen.getByText(/approved post is waiting/))
    .not.toBeInTheDocument();
});
