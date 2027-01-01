import type { CoeExercise } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import {
  averagePremium,
  type CoeOverviewData,
  categoryHistory,
  exerciseLabel,
  formatPercentChange,
  historyCaption,
  pqpFor,
} from "@web/app/(main)/(dashboard)/coe/components/overview-figures";
import { describe, expect, it } from "vitest";

const exercise = (
  month: string,
  biddingNo: number,
  premiumA: number,
): CoeExercise => ({
  biddingNo,
  key: `${month}:${biddingNo}`,
  month,
  results: {
    "Category A": {
      bidsReceived: 1_500,
      bidsSuccess: 1_000,
      premium: premiumA,
      quota: 1_000,
    },
    "Category D": {
      bidsReceived: 550,
      bidsSuccess: 500,
      premium: 9_000,
      quota: 500,
    },
  },
});

const history = [
  exercise("2026-09", 1, 100_000),
  exercise("2026-09", 2, 90_000),
  exercise("2026-10", 1, 110_000),
  exercise("2026-10", 2, 105_000),
];

const data: CoeOverviewData = {
  history,
  latest: history[3],
  pqp: {
    month: "2026-11",
    previousMonth: "2026-10",
    previousRates: {
      "Category A": 100_000,
      "Category B": 120_000,
      "Category C": 80_000,
      "Category D": 10_000,
    },
    rates: {
      "Category A": 102_000,
      "Category B": 120_000,
      "Category C": 80_000,
      "Category D": 10_000,
    },
  },
  previous: history[2],
};

describe("overview figures", () => {
  it("should sign changes with a true minus", () => {
    expect(formatPercentChange(0.053)).toBe("+5.3%");
    expect(formatPercentChange(-0.02)).toBe("−2.0%");
  });

  it("should label an exercise with its month, year and round", () => {
    expect(exerciseLabel({ biddingNo: 2, month: "2026-10" })).toBe(
      "Oct 2026 · 2nd",
    );
  });

  it("should average the premiums", () => {
    expect(averagePremium(categoryHistory(history, "Category A"))).toBe(
      101_250,
    );
    expect(averagePremium([])).toBe(0);
  });

  it("should give the PQP with its change, and none for Category E", () => {
    expect(pqpFor(data, "Category A")).toEqual({ change: 0.02, rate: 102_000 });
    expect(pqpFor(data, "Category E")).toBeUndefined();
  });

  it("should caption the history from its low, high and change", () => {
    expect(
      historyCaption("Category A", categoryHistory(history, "Category A")),
    ).toBe(
      "Category A premiums ranged from $90,000 (Sept 2026 · 2nd) to $110,000 (Oct 2026 · 1st) over the last 4 exercises, a change of +5.0% from start to end.",
    );
  });
});
