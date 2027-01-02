import type { CoeExercise } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import {
  buildFaqSections,
  highestCoeAnswer,
} from "@web/app/(main)/(site)/learn/components/faq-data";
import { describe, expect, it } from "vitest";

const exercise = (
  month: string,
  biddingNo: number,
  premium: number,
): CoeExercise => ({
  biddingNo,
  key: `${month}:${biddingNo}`,
  month,
  results: {
    "Category A": { bidsReceived: 2, bidsSuccess: 1, premium, quota: 1 },
  },
});

describe("highestCoeAnswer", () => {
  it("should name the exercise that first set the high", () => {
    expect(
      highestCoeAnswer([
        exercise("2010-01", 1, 20_000),
        exercise("2023-10", 1, 106_000),
        exercise("2023-10", 2, 106_000),
        exercise("2024-01", 1, 65_000),
      ]),
    ).toBe(
      "Since January 2010, the highest closing premiums in LTA's results are $106,000 for Category A (first bidding, October 2023).",
    );
  });
});

describe("buildFaqSections", () => {
  it("should leave out the highest price without results", () => {
    const questions = buildFaqSections([]).flatMap(({ items }) =>
      items.map(({ question }) => question),
    );

    expect(questions).not.toContain("What is the highest COE price ever?");
    expect(questions).toContain(
      "What is the difference between AC and DC charging?",
    );
  });
});
