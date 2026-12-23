import { queueSelect, resetDbMocks } from "@web/queries/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { generateQueryEmbeddingMock } = vi.hoisted(() => ({
  generateQueryEmbeddingMock: vi.fn(),
}));

vi.mock("@motormetrics/ai/embedding", () => ({
  generateQueryEmbedding: generateQueryEmbeddingMock,
}));

import { getSimilarPostIds } from ".";

describe("getSimilarPostIds", () => {
  beforeEach(() => {
    resetDbMocks();
    generateQueryEmbeddingMock.mockReset();
    generateQueryEmbeddingMock.mockResolvedValue([0.1, 0.2, 0.3]);
  });

  it("should return the ids in the order the database ranks them", async () => {
    queueSelect([{ id: "closest" }, { id: "next" }]);

    await expect(getSimilarPostIds("battery vehicle trends")).resolves.toEqual([
      "closest",
      "next",
    ]);
    expect(generateQueryEmbeddingMock).toHaveBeenCalledWith(
      "battery vehicle trends",
    );
  });

  it("should return nothing when the embedding fails", async () => {
    generateQueryEmbeddingMock.mockRejectedValue(
      new Error("Gateway unavailable"),
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    await expect(getSimilarPostIds("battery vehicle trends")).resolves.toEqual(
      [],
    );
    expect(consoleError).toHaveBeenCalledWith(
      "[POST_SEARCH] Semantic search unavailable:",
      "Gateway unavailable",
    );
    consoleError.mockRestore();
  });
});
