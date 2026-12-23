import {
  getComparisonWindows,
  getMakeRegistrationStats,
} from "@web/queries/cars/makes/registration-stats";
import {
  monthLimits,
  queueSelect,
  resetDbMocks,
} from "@web/queries/test-utils";
import { beforeEach, describe, expect, it } from "vitest";

describe("getComparisonWindows", () => {
  it("should end both windows on the same month rather than running the previous year to December", () => {
    expect(getComparisonWindows("2025-08")).toEqual({
      current: { start: "2025-01", end: "2025-08" },
      previous: { start: "2024-01", end: "2024-08" },
    });
  });

  it("should zero-pad a single-digit month on both sides", () => {
    expect(getComparisonWindows("2025-03")).toEqual({
      current: { start: "2025-01", end: "2025-03" },
      previous: { start: "2024-01", end: "2024-03" },
    });
  });

  it("should span the full year once the latest month is December", () => {
    expect(getComparisonWindows("2025-12")).toEqual({
      current: { start: "2025-01", end: "2025-12" },
      previous: { start: "2024-01", end: "2024-12" },
    });
  });
});

describe("getMakeRegistrationStats", () => {
  beforeEach(() => {
    resetDbMocks();
  });

  it("should return registration stats with YoY change and trend data", async () => {
    queueSelect([
      // annual rows for 2025
      { make: "TOYOTA", count: 1000 },
      { make: "HONDA", count: 500 },
    ]);
    queueSelect([
      // rolling 12-month trend rows
      { make: "TOYOTA", month: "2024-02", count: 80 },
      { make: "TOYOTA", month: "2024-03", count: 90 },
      { make: "HONDA", month: "2024-02", count: 40 },
    ]);
    queueSelect([
      // prev year rows
      { make: "TOYOTA", count: 800 },
      { make: "HONDA", count: 600 },
    ]);

    const result = await getMakeRegistrationStats("2025-01");

    expect(result).toHaveLength(2);

    const toyota = result.find((r) => r.make === "TOYOTA");
    expect(toyota?.count).toBe(1000);
    expect(toyota?.share).toBeCloseTo((1000 / 1500) * 100, 1);
    expect(toyota?.trend).toEqual([{ value: 80 }, { value: 90 }]);
    expect(toyota?.yoyChange).toBeCloseTo(25, 1); // (1000-800)/800 * 100

    const honda = result.find((r) => r.make === "HONDA");
    expect(honda?.yoyChange).toBeCloseTo(-16.67, 1); // (500-600)/600 * 100
  });

  it("should report no change for a make whose volume is flat across the two windows", async () => {
    // January to August 2025, and the same eight months of 2024.
    queueSelect([{ make: "TOYOTA", count: 800 }]);
    queueSelect([]);
    queueSelect([{ make: "TOYOTA", count: 800 }]);

    const result = await getMakeRegistrationStats("2025-08");

    expect(result[0].yoyChange).toBeCloseTo(0, 5);
  });

  it("should return null yoyChange when make has no previous year data", async () => {
    queueSelect([{ make: "NEWMAKE", count: 200 }]);
    queueSelect([]);
    queueSelect([]); // no prev year data

    const result = await getMakeRegistrationStats("2025-01");

    expect(result[0].yoyChange).toBeNull();
  });

  it("should return null yoyChange when previous year count is zero", async () => {
    queueSelect([{ make: "TOYOTA", count: 500 }]);
    queueSelect([]);
    queueSelect([{ make: "TOYOTA", count: 0 }]);

    const result = await getMakeRegistrationStats("2025-01");

    expect(result[0].yoyChange).toBeNull();
  });

  it("should return zero share when grandTotal is zero", async () => {
    queueSelect([{ make: "TOYOTA", count: 0 }]);
    queueSelect([]);
    queueSelect([]);

    const result = await getMakeRegistrationStats("2025-01");

    expect(result[0].share).toBe(0);
  });

  it("should return empty trend array when make has no rolling monthly data", async () => {
    queueSelect([{ make: "TOYOTA", count: 100 }]);
    queueSelect([]); // no trend data
    queueSelect([{ make: "TOYOTA", count: 80 }]);

    const result = await getMakeRegistrationStats("2025-01");

    expect(result[0].trend).toEqual([]);
  });

  it("should accumulate multiple months per make in trend", async () => {
    queueSelect([
      { make: "TOYOTA", count: 100 },
      { make: "HONDA", count: 50 },
    ]);
    queueSelect([
      { make: "TOYOTA", month: "2024-11", count: 8 },
      { make: "TOYOTA", month: "2024-12", count: 10 }, // same make, second entry
      { make: "HONDA", month: "2024-12", count: 5 }, // new make entry
    ]);
    queueSelect([]);

    const result = await getMakeRegistrationStats("2025-01");

    const toyota = result.find((r) => r.make === "TOYOTA");
    expect(toyota?.trend).toHaveLength(2);

    const honda = result.find((r) => r.make === "HONDA");
    expect(honda?.trend).toHaveLength(1);
  });

  it("should keep a make registered in the rolling months but not yet this year", async () => {
    queueSelect([{ make: "TOYOTA", count: 100 }]);
    queueSelect([
      { make: "TOYOTA", month: "2024-12", count: 90 },
      { make: "SAAB", month: "2024-12", count: 7 },
      { make: "TOYOTA", month: "2025-01", count: 100 },
    ]);
    queueSelect([{ make: "TOYOTA", count: 80 }]);

    const result = await getMakeRegistrationStats("2025-01");

    expect(result).toEqual([
      {
        make: "TOYOTA",
        count: 100,
        share: 100,
        trend: [{ value: 90 }, { value: 100 }],
        yoyChange: 25,
      },
      {
        make: "SAAB",
        count: 0,
        share: 0,
        trend: [{ value: 7 }],
        yoyChange: null,
      },
    ]);
  });

  it("should stop every window at the latest month or a year before it", async () => {
    await getMakeRegistrationStats("2025-08");

    expect(monthLimits()).toEqual([["2025-08"], ["2025-08"], ["2024-08"]]);
  });
});
