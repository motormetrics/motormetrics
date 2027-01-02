import {
  formatSignedCurrency,
  formatSignedPercent,
  rangePosition,
} from "@web/app/(main)/(dashboard)/coe/premiums/components/premiums-shared";
import { describe, expect, it } from "vitest";

describe("formatSignedPercent and formatSignedCurrency", () => {
  it("should use a true minus for a fall and a plus for a rise", () => {
    expect(formatSignedPercent(-0.0123)).toBe("−1.2%");
    expect(formatSignedPercent(0.05)).toBe("+5.0%");
    expect(formatSignedCurrency(-1500)).toBe("−$1,500");
    expect(formatSignedCurrency(2000)).toBe("+$2,000");
  });
});

describe("rangePosition", () => {
  it("should name the high and the low", () => {
    expect(rangePosition(100, 200, 200, "24 exercises")).toBe(
      "Highest in 24 exercises",
    );
    expect(rangePosition(100, 200, 100, "12 months")).toBe(
      "Lowest in 12 months",
    );
  });

  it("should give the distance below the high in between", () => {
    expect(rangePosition(100, 200, 150, "24 exercises")).toBe(
      "25.0% below the high",
    );
  });
});
