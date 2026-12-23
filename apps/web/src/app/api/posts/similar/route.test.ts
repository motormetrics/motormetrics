import { GET } from "@web/app/api/posts/similar/route";
import { getSimilarPostIds } from "@web/queries/posts";
import { NextRequest } from "next/server";

vi.mock("@web/queries/posts", () => ({
  getSimilarPostIds: vi.fn(async () => ["a", "b"]),
}));

const request = (query: string) =>
  new NextRequest(
    `https://example.com/api/posts/similar?${new URLSearchParams({ q: query })}`,
  );

describe("GET /api/posts/similar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return the ids of similar posts", async () => {
    const response = await GET(request(" battery trends "));

    await expect(response.json()).resolves.toEqual(["a", "b"]);
    expect(getSimilarPostIds).toHaveBeenCalledWith("battery trends");
  });

  it("should not search for an empty query", async () => {
    const response = await GET(request("  "));

    await expect(response.json()).resolves.toEqual([]);
    expect(getSimilarPostIds).not.toHaveBeenCalled();
  });

  it("should cut a very long query", async () => {
    await GET(request("a".repeat(5000)));

    expect(getSimilarPostIds).toHaveBeenCalledWith("a".repeat(200));
  });
});
