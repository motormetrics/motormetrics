import { SocialLibrary } from "@web/app/admin/(dashboard)/content/social/components/social-library";
import { createDraft } from "@web/app/admin/actions/social";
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
