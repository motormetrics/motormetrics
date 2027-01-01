import {
  fuelCaption,
  signed,
} from "@web/app/(main)/(dashboard)/components/market-copy";
import { describe, expect, it } from "vitest";

describe("signed", () => {
  it("should prefix a plus or a true minus", () => {
    expect(signed(5.25)).toBe("+5.3%");
    expect(signed(-0.4)).toBe("−0.4%");
    expect(signed(-5.5, " pts")).toBe("−5.5 pts");
  });
});

describe("fuelCaption", () => {
  it("should compare the electric share with the month before", () => {
    expect(
      fuelCaption({
        electric: 59.6,
        month: "2026-10",
        petrol: 5.3,
        previous: { electric: 65.1, month: "2026-09" },
        total: 4202,
      }),
    ).toBe(
      "Electric cars were 59.6% of October's 4,202 registrations, down from 65.1% in September; petrol-only cars were 5.3%.",
    );
  });
});
