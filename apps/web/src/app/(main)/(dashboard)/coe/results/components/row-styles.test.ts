import { hiddenOnPhonesFor } from "@web/app/(main)/(dashboard)/coe/results/components/row-styles";
import { describe, expect, it } from "vitest";

describe("hiddenOnPhonesFor", () => {
  it("should drop Categories C and D by default", () => {
    expect(hiddenOnPhonesFor(["Category A", "Category B"])).toEqual([
      "Category C",
      "Category D",
    ]);
  });

  it("should show Category C or D once chosen", () => {
    expect(hiddenOnPhonesFor(["Category D"])).toEqual([
      "Category A",
      "Category B",
      "Category C",
      "Category E",
    ]);
  });

  it("should fall back when more are chosen than fit", () => {
    expect(
      hiddenOnPhonesFor([
        "Category A",
        "Category B",
        "Category C",
        "Category D",
      ]),
    ).toEqual(["Category C", "Category D"]);
  });
});
