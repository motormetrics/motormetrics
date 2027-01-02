import { BlogResults } from "@web/app/(main)/(site)/blog/components/blog-results";
import type { PostSummary } from "@web/app/(main)/(site)/blog/components/post/utils";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import posthog from "posthog-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

// The real module imports reading-time, which needs Node's `util` and so
// cannot load in the browser runner.
vi.mock("@web/app/(main)/(site)/blog/components/post/utils", () => ({
  getCategoryConfig: () => ({ label: "COE" }),
  POST_CATEGORIES: { coe: { label: "COE" } },
}));

vi.mock("posthog-js", () => ({
  default: { capture: vi.fn() },
}));

const makePost = (id: string, title: string, excerpt: string | null) =>
  ({
    createdAt: new Date(2026, 0, 1),
    dataType: "coe",
    excerpt,
    heroImage: null,
    highlights: null,
    id,
    kind: "monthly",
    metadata: null,
    modifiedAt: new Date(2026, 0, 1),
    month: null,
    publishedAt: new Date(2026, 0, 1),
    readingMinutes: 2,
    slug: id,
    status: "published",
    tags: null,
    title,
  }) satisfies PostSummary;

const posts = [
  makePost("premiums", "COE premiums rise", null),
  makePost("electric", "Electric cars in 2026", "BYD leads the market"),
  makePost("parf", "PARF rebates explained", "What a car is worth"),
];

const fetchMock = vi.fn<typeof fetch>();

const renderResults = (q: string) =>
  render(<BlogResults categories={["coe"]} posts={posts} trends={{}} />, {
    wrapper: withNuqsTestingAdapter({ searchParams: q ? { q } : {} }),
  });

type Screen = Awaited<ReturnType<typeof renderResults>>;

const titles = (screen: Screen) =>
  screen
    .getByRole("heading", { level: 3 })
    .all()
    .map((heading) => heading.element().textContent);

describe("BlogResults", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.mocked(posthog.capture).mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should list every post without a search", async () => {
    const screen = await renderResults("");

    await expect.element(screen.getByText("3 posts")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("should match titles and excerpts without asking the server", async () => {
    const byTitle = await renderResults("coe PREMIUMS");
    await expect.poll(() => titles(byTitle)).toEqual(["COE premiums rise"]);
    await byTitle.unmount();

    const byExcerpt = await renderResults("byd");
    await expect
      .poll(() => titles(byExcerpt))
      .toEqual(["Electric cars in 2026"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("should show similar posts, best first, when nothing matches", async () => {
    fetchMock.mockResolvedValue(Response.json(["parf", "premiums"]));
    const screen = await renderResults("scrap value");

    await expect.element(screen.getByText("Searching…")).toBeInTheDocument();
    await expect
      .poll(() => titles(screen))
      .toEqual(["PARF rebates explained", "COE premiums rise"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "/api/posts/similar?q=scrap+value",
    );
  });

  it("should not ask again for a search it already has", async () => {
    fetchMock.mockResolvedValue(Response.json(["parf"]));
    const screen = await renderResults("scrap value");
    await expect.poll(() => titles(screen)).toEqual(["PARF rebates explained"]);

    // Longer than the pause before a request, so a repeat would show up.
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("should say nothing matched when the server fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    const screen = await renderResults("scrap value");

    await expect
      .element(screen.getByText("No posts match “scrap value”."))
      .toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("should record a settled search once, with its result count", async () => {
    await renderResults("byd");

    await expect
      .poll(() => vi.mocked(posthog.capture).mock.calls, { timeout: 3000 })
      .toEqual([
        ["blog_searched", { match: "text", query: "byd", result_count: 1 }],
      ]);
  });

  it("should record a search that fell back to similar posts", async () => {
    fetchMock.mockResolvedValue(Response.json(["parf", "premiums"]));
    await renderResults("scrap value");

    await expect
      .poll(() => vi.mocked(posthog.capture).mock.calls, { timeout: 4000 })
      .toEqual([
        [
          "blog_searched",
          { match: "similar", query: "scrap value", result_count: 2 },
        ],
      ]);
  });

  it("should record a slow similar search as soon as its posts arrive", async () => {
    // Answers after the search has already settled.
    fetchMock.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return Response.json(["parf"]);
    });
    const screen = await renderResults("scrap value");

    await expect
      .poll(() => titles(screen), { timeout: 4000 })
      .toEqual(["PARF rebates explained"]);
    await expect
      .poll(() => vi.mocked(posthog.capture).mock.calls.length, {
        timeout: 500,
      })
      .toBe(1);
  });
});
