import { getDateRangeFromPeriod } from "@web/lib/coe/calculations";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("getDateRangeFromPeriod", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["12m", "2026-01"],
    ["5y", "2022-01"],
    ["10y", "2017-01"],
    ["all", "2002-04"],
  ] as const)("should start %s at %s, counting the latest month", (period, start) => {
    expect(getDateRangeFromPeriod(period, "2026-12", "2002-04")).toEqual({
      start,
      end: "2026-12",
    });
  });

  it("should keep year to date on the latest results' year in early January", () => {
    vi.setSystemTime(new Date("2027-01-02T00:00:00+08:00"));

    expect(getDateRangeFromPeriod("ytd", "2026-12", "2002-04")).toEqual({
      start: "2026-01",
      end: "2026-12",
    });
  });
});
