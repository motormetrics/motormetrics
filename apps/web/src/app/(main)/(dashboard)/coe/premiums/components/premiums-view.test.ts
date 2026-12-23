import { loadPremiumsView } from "@web/app/(main)/(dashboard)/coe/premiums/components/premiums-view";
import { getExercisePair } from "@web/queries/coe";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

vi.mock("@web/queries/coe", () => ({
  getCategoryExercises: vi.fn().mockResolvedValue([]),
  getCoeMonths: vi
    .fn()
    .mockResolvedValue([
      { month: "2026-12" },
      { month: "2026-11" },
      { month: "2020-07" },
      { month: "2020-03" },
    ]),
  getExercisePair: vi.fn().mockResolvedValue({ current: null, previous: null }),
}));

describe("loadPremiumsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["a month with results", "2026-11", "2026-11"],
    ["a month without bidding", "2020-05", "2020-03"],
    ["a month after the latest", "2099-01", "2026-12"],
    ["junk text", "zzz", "2026-12"],
    ["a month before the first", "1990-01", undefined],
  ])("should only query known months for %s", async (_, month, expected) => {
    await loadPremiumsView(Promise.resolve({ month }));

    expect(getExercisePair).toHaveBeenCalledWith(expected);
  });

  it("should query the latest exercise without a month", async () => {
    await loadPremiumsView(Promise.resolve({}));

    expect(getExercisePair).toHaveBeenCalledWith(undefined);
  });
});
