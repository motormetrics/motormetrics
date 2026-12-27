import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@motormetrics/utils/redis", () => ({
  redis: {
    set: vi.fn(),
  },
}));

vi.mock("@web/workflows/coe/steps/process-data", () => ({
  updateCoe: vi.fn(),
  updatePqp: vi.fn(),
}));

vi.mock("@web/workflows/coe/steps/evict-interim-results", () => ({
  evictInterimResults: vi.fn(),
}));

vi.mock("@web/queries/coe/latest-month", () => ({
  getCOELatestRecord: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

vi.mock("workflow", () => ({
  getStepMetadata: vi.fn(() => ({ attempt: 1 })),
  getWritable: vi.fn(() => ({
    getWriter: () => ({
      write: vi.fn().mockResolvedValue(undefined),
      releaseLock: vi.fn(),
    }),
  })),
  FatalError: class FatalError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "FatalError";
    }
  },
  RetryableError: class RetryableError extends Error {
    constructor(
      message: string,
      public options?: { retryAfter?: number | string },
    ) {
      super(message);
      this.name = "RetryableError";
    }
  },
}));

import { redis } from "@motormetrics/utils/redis";
import { getCOELatestRecord } from "@web/queries/coe/latest-month";
import { coeWorkflow } from "@web/workflows/coe";
import { evictInterimResults } from "@web/workflows/coe/steps/evict-interim-results";
import { updateCoe, updatePqp } from "@web/workflows/coe/steps/process-data";
import { revalidateTag } from "next/cache";

describe("coeWorkflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(evictInterimResults).mockResolvedValue(0);
    vi.mocked(updatePqp).mockResolvedValue({
      recordsProcessed: 0,
      periods: [],
      table: "pqp",
      message: "",
      timestamp: "",
    });
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("should return early when no records are processed", async () => {
    vi.mocked(updateCoe).mockResolvedValueOnce({
      recordsProcessed: 0,
      periods: [],
      table: "coe",
      message: "",
      timestamp: "",
    });

    const result = await coeWorkflow();

    expect(result.message).toBe("No COE records processed.");
    expect(getCOELatestRecord).not.toHaveBeenCalled();
  });

  it("should evict interim results even when no records are processed", async () => {
    vi.mocked(updateCoe).mockResolvedValueOnce({
      recordsProcessed: 0,
      periods: [],
      table: "coe",
      message: "",
      timestamp: "",
    });
    vi.mocked(evictInterimResults).mockResolvedValueOnce(5);
    vi.mocked(getCOELatestRecord).mockResolvedValueOnce({
      id: "test-id",
      month: "2026-11",
      biddingNo: 2,
      vehicleClass: "Category A",
      quota: 1193,
      bidsSuccess: 1130,
      bidsReceived: 1464,
      premium: 130100,
    });

    const result = await coeWorkflow();

    expect(evictInterimResults).toHaveBeenCalledOnce();
    expect(result.message).toBe(
      "[COE] Data processed and cache revalidated successfully",
    );
    expect(revalidateTag).toHaveBeenCalledWith("coe:month:2026-11", "max");
    expect(redis.set).not.toHaveBeenCalled();
  });

  it("should revalidate cache after the first bidding exercise", async () => {
    vi.mocked(updateCoe).mockResolvedValueOnce({
      recordsProcessed: 10,
      periods: ["2024-01"],
      table: "coe",
      message: "",
      timestamp: "",
    });

    const result = await coeWorkflow();

    expect(result.message).toBe(
      "[COE] Data processed and cache revalidated successfully",
    );
    expect(revalidateTag).toHaveBeenCalledWith("coe:month:2024-01", "max");
    expect(revalidateTag).toHaveBeenCalledWith("coe:year:2024", "max");
    expect(getCOELatestRecord).not.toHaveBeenCalled();
  });

  it("should update redis timestamp when records are processed", async () => {
    vi.mocked(updateCoe).mockResolvedValueOnce({
      recordsProcessed: 5,
      periods: ["2024-01"],
      table: "coe",
      message: "",
      timestamp: "",
    });

    await coeWorkflow();

    expect(redis.set).toHaveBeenCalledWith(
      "last_updated:coe",
      expect.any(Number),
    );
  });

  it("should refresh the pages when only PQP changed", async () => {
    vi.mocked(updateCoe).mockResolvedValueOnce({
      recordsProcessed: 0,
      periods: [],
      table: "coe",
      message: "",
      timestamp: "",
    });
    vi.mocked(updatePqp).mockResolvedValueOnce({
      recordsProcessed: 4,
      periods: ["2027-01"],
      table: "pqp",
      message: "",
      timestamp: "",
    });

    await coeWorkflow();

    expect(revalidateTag).toHaveBeenCalledWith("coe:month:2027-01", "max");
    expect(revalidateTag).toHaveBeenCalledWith("coe:pqp", "max");
    expect(redis.set).toHaveBeenCalledOnce();
  });

  it("should refresh the bidding results before a failing PQP import", async () => {
    vi.mocked(updateCoe).mockResolvedValueOnce({
      recordsProcessed: 5,
      periods: ["2026-12"],
      table: "coe",
      message: "",
      timestamp: "",
    });
    vi.mocked(updatePqp).mockRejectedValueOnce(new Error("bad PQP file"));

    await expect(coeWorkflow()).rejects.toThrow("bad PQP file");
    expect(revalidateTag).toHaveBeenCalledWith("coe:month:2026-12", "max");
  });
});
